// Kaho speech engine.
//
// 1. Kaho child voice: pre-recorded clips (OmniVoice, generated offline) played
//    through Web Audio. A whole-sentence clip is used when one exists, else the
//    sentence pieces are scheduled back to back.
// 2. Fallback / "device voice": the browser's speechSynthesis.

import { clipId } from './grammar.js';

const LOCALE = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' };
let ctx = null;
let have = { en: new Set(), hi: new Set(), mr: new Set() };
const buffers = new Map();
let playing = [];
let token = 0;

export async function loadClipIndex() {
  try {
    const r = await fetch('assets/clips/index.json', { cache: 'no-cache' });
    const j = await r.json();
    have = { en: new Set(j.en || []), hi: new Set(j.hi || []), mr: new Set(j.mr || []) };
  } catch {
    /* offline before first cache: device voice only */
  }
}

/** Must run inside a user gesture at least once (mobile autoplay rules). */
export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC({ latencyHint: 'interactive' });
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

const hasClip = (lang, text) => have[lang]?.has(clipId(lang, text));

/** Every clip URL for a language (used to keep them for offline use). */
export const clipUrls = (lang) => [...(have[lang] || [])].map((id) => `assets/clips/${lang}/${id}.mp3`);

function getBuffer(lang, text) {
  const key = `${lang}/${clipId(lang, text)}`;
  if (!buffers.has(key)) {
    const p = fetch(`assets/clips/${key}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('clip missing'))))
      .then((b) => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej)));
    p.catch(() => buffers.delete(key));
    buffers.set(key, p);
  }
  return buffers.get(key);
}

/** Warm the cache for clips we are likely to need next. */
export function prefetch(lang, texts) {
  if (!ctx) return;
  for (const t of texts) if (hasClip(lang, t)) getBuffer(lang, t).catch(() => {});
}

/** Plan which clips speak an utterance: whole sentence, else its pieces. */
function plan(utt, lang) {
  const whole = utt.parts.join(' ');
  if (hasClip(lang, whole)) return [whole];
  if (utt.parts.every((p) => hasClip(lang, p))) return utt.parts;
  return null;
}

export function stop() {
  token++;
  for (const s of playing) {
    try { s.stop(); } catch { /* already stopped */ }
  }
  playing = [];
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

function pickVoice(lang) {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const want = LOCALE[lang].toLowerCase();
  const base = lang;
  return (
    voices.find((v) => v.lang.toLowerCase() === want) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(base)) ||
    null
  );
}

function ttsSay(text, lang, my) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve(false);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LOCALE[lang];
    const v = pickVoice(lang);
    if (v) u.voice = v;
    u.rate = 0.95;
    u.pitch = 1.15;
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    if (my !== token) return resolve(false);
    window.speechSynthesis.speak(u);
  });
}

/**
 * Speak a list of utterances ({parts, text}) in order.
 * Resolves when finished (or when interrupted by another call to speak/stop).
 */
export async function speak(utts, lang, { voice = 'kaho', gap = 0.32 } = {}) {
  stop();
  const my = token;
  const list = Array.isArray(utts) ? utts : [utts];
  if (voice === 'kaho' && ctx) {
    const plans = list.map((u) => plan(u, lang));
    if (plans.every(Boolean)) {
      try {
        const bufs = await Promise.all(plans.map((pl) => Promise.all(pl.map((t) => getBuffer(lang, t)))));
        if (my !== token) return;
        if (ctx.state === 'suspended') await ctx.resume();
        let t = ctx.currentTime + 0.03;
        let last = null;
        // Lets the demo recorder (and screen readers' logs) know exactly what is being said.
        window.dispatchEvent(new CustomEvent('kaho:speak', { detail: { lang, clips: plans.map((pl) => pl.map((x) => clipId(lang, x))), at: performance.now() + 30 } }));
        bufs.forEach((seq, i) => {
          seq.forEach((buf, j) => {
            const src = ctx.createBufferSource();
            src.buffer = buf;
            src.connect(ctx.destination);
            src.start(t);
            playing.push(src);
            last = src;
            t += buf.duration + (j < seq.length - 1 ? 0.07 : 0);
          });
          if (i < bufs.length - 1) t += gap;
        });
        await new Promise((res) => { if (last) last.onended = res; else res(); });
        return;
      } catch {
        /* fall through to device voice */
      }
    }
  }
  for (const u of list) {
    if (my !== token) return;
    await ttsSay(u.text, lang, my);
  }
}

if ('speechSynthesis' in window) {
  // Some browsers load voices lazily.
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}
