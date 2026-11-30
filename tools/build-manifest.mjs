// Lists every audio clip Kaho needs, in the order they should be generated.
// Usage: node tools/build-manifest.mjs > raw/manifest.json
import { FRAMES } from '../src/vocab.js';
import { ALL_CARDS, compose, sayAlone, sayFrame, canFill, clipId, cardById, frameById } from '../src/grammar.js';

const LANGS = ['hi', 'mr', 'en'];
const seen = new Set();
const out = [];
const add = (lang, text, tier) => {
  const key = `${lang}|${text}`;
  if (seen.has(key)) return;
  seen.add(key);
  out.push({ lang, text, id: clipId(lang, text), tier });
};
const uniq = ALL_CARDS.filter((c) => !c.baseId);

// Tier 0: full sentences used in the demo video (natural prosody).
const demo = [
  ['want', 'water'], ['want', 'mango'], ['want', 'roti'], ['want', 'mom'], ['want', 'play'],
  ['hurts', 'tummy'], ['where', 'dad'], ['look', 'dog'], ['want', 'banana'], ['want', 'cup'],
  ['give', 'ball'], ['like', 'teddy'], ['where', 'mom'],
];
for (const lang of ['mr', 'hi', 'en'])
  for (const [f, c] of demo) add(lang, compose(frameById.get(f), cardById.get(c), lang).parts.join(' '), 0);

// Tier 1: every card and starter said on its own, Hindi + Marathi first.
for (const lang of LANGS) {
  for (const f of FRAMES) add(lang, sayFrame(f, lang).text, 1);
  for (const c of uniq) add(lang, sayAlone(c, lang).text, 1);
}
// Tier 2: sentence pieces (slot words and endings) so any combination can be spoken.
for (const lang of LANGS)
  for (const f of FRAMES)
    for (const c of uniq) if (canFill(f, c)) for (const p of compose(f, c, lang).parts) add(lang, p, 2);

// Tier 3: whole sentences for the most common combinations.
const common = [['want', ['food', 'do', 'people']], ['where', ['people']], ['hurts', ['body']], ['give', ['food']], ['dontwant', ['food', 'do']], ['like', ['food', 'do']]];
for (const lang of LANGS)
  for (const [fid, pages] of common) {
    const f = frameById.get(fid);
    for (const c of uniq) if (pages.includes(c.page) && canFill(f, c)) add(lang, compose(f, c, lang).parts.join(' '), 3);
  }

console.log(JSON.stringify(out, null, 0));
const counts = {};
for (const o of out) counts[`t${o.tier}`] = (counts[`t${o.tier}`] || 0) + 1;
console.error('clips:', out.length, counts);
