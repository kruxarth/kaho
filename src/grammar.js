// Kaho grammar: turns "starter + card" into a sentence that is correct in
// English, Hindi and Marathi.
//
// Hindi and Marathi are verb-final and Marathi agrees with the gender of the
// thing you want (मला आंबा हवा / मला पोळी हवी / मला पाणी हवं). A board that just
// glues words together in English order produces broken sentences, so every
// starter knows how to place its slot and which ending to use.
//
// compose() returns { parts, text }:
//   parts – the pieces Kaho speaks, each one a pre-recorded clip
//   text  – the sentence shown in the message bar

import { CARDS, FRAMES } from './vocab.js';

const byId = new Map(CARDS.filter((c) => !c.ref).map((c) => [c.id, c]));
export const frameById = new Map(FRAMES.map((f) => [f.id, f]));

/** Cards may point at another card (the same word shown on two pages). */
export function resolve(card) {
  if (!card.ref) return card;
  const base = byId.get(card.ref);
  return { ...base, id: card.id, page: card.page, baseId: base.id };
}

export const ALL_CARDS = CARDS.map(resolve);
export const cardById = new Map(ALL_CARDS.map((c) => [c.id, c]));

/** Text shown on the card face. */
export function label(card, lang) {
  if (card.kind === 'action' && lang === 'mr') return card.mrWant;
  return card[lang];
}

/** Which slot a card can fill: thing | person | action | body (statements fill nothing). */
export function slotKind(card) {
  return card.kind === 'statement' ? null : card.kind;
}

export function canFill(frame, card) {
  const k = slotKind(card);
  return !!k && frame.accepts.includes(k);
}

/** What Kaho says when a card is tapped with no starter selected. */
export function sayAlone(card, lang) {
  const text = card.say ? card.say[lang] : label(card, lang);
  return { parts: [text], text };
}

/** What Kaho says when a starter is tapped and nothing fills it. */
export function sayFrame(frame, lang) {
  const text = frame.alone[lang];
  return { parts: [text], text };
}

const enNoun = (c) => c.enSlot || c.en;

function composeEn(frame, c) {
  const k = c.kind;
  const X = enNoun(c);
  const art = c.art || '';
  switch (frame.id) {
    case 'want':
      if (k === 'action') return { parts: ['I want to', X], end: '' };
      if (k === 'person') return { parts: ['I want', X], end: '' };
      return { parts: [art ? `I want ${art}` : 'I want', X], end: '' };
    case 'dontwant':
      if (k === 'action') return { parts: ["I don't want to", X], end: '' };
      if (k === 'person' || !art) return { parts: ["I don't want", X], end: '' };
      return { parts: [art === 'my' ? "I don't want my" : "I don't want the", X], end: '' };
    case 'like':
      if (k === 'action') return { parts: ['I like to', X], end: '' };
      if (k === 'person' || !art) return { parts: ['I like', X], end: '' };
      return { parts: [art === 'my' ? 'I like my' : 'I like the', X], end: '' };
    case 'where':
      if (k === 'person') return { parts: ['Where is', X], end: '?' };
      return { parts: [art === 'my' ? 'Where is my' : 'Where is the', X], end: '?' };
    case 'give':
      if (!art) return { parts: ['Give me', X], end: '' };
      return { parts: [`Give me ${art}`, X], end: '' };
    case 'hurts':
      return { parts: ['My', X, 'hurts'], end: '' };
    case 'look':
      return { parts: [art === 'my' ? 'Look at my' : 'Look at the', X], end: '!' };
    default:
      return { parts: [X], end: '' };
  }
}

function composeHi(frame, c) {
  const k = c.kind;
  const X = c.hi;
  switch (frame.id) {
    case 'want':
      return { parts: k === 'action' ? ['मुझे', X, 'है'] : ['मुझे', X, 'चाहिए'], end: '' };
    case 'dontwant':
      return { parts: k === 'action' ? ['मुझे', X, 'नहीं है'] : ['मुझे', X, 'नहीं चाहिए'], end: '' };
    case 'like':
      return { parts: ['मुझे', X, c.hpl ? 'पसंद हैं' : 'पसंद है'], end: '' };
    case 'where':
      return { parts: [X, c.hpl ? 'कहाँ हैं?' : 'कहाँ है?'], end: '' };
    case 'give':
      return { parts: ['मुझे', X, 'दो'], end: '' };
    case 'hurts':
      return { parts: [c.hg === 'f' ? 'मेरी' : 'मेरे', c.hiObl || X, 'में दर्द है'], end: '' };
    case 'look':
      return { parts: ['देखो,', X], end: '!' };
    default:
      return { parts: [X], end: '' };
  }
}

const MR_WANT = { m: 'हवा', f: 'हवी', n: 'हवं', pl: 'हवेत' };
const MR_LIKE = { m: 'आवडतो', f: 'आवडते', n: 'आवडतं', pl: 'आवडतात' };
const MR_MY = { m: 'माझा', f: 'माझी', n: 'माझं', pl: 'माझे' };

function composeMr(frame, c) {
  const k = c.kind;
  const X = k === 'action' ? (frame.id === 'like' ? c.mrLike : c.mrWant) : c.mr;
  const g = c.mg || 'n';
  switch (frame.id) {
    case 'want':
      return { parts: k === 'action' ? ['मला', X, 'आहे'] : ['मला', X, MR_WANT[g]], end: '' };
    case 'dontwant':
      return { parts: k === 'action' ? ['मला', X, 'नाही'] : ['मला', X, 'नको'], end: '' };
    case 'like':
      return { parts: ['मला', X, k === 'action' ? 'आवडतं' : MR_LIKE[g]], end: '' };
    case 'where':
      return { parts: [X, g === 'pl' ? 'कुठे आहेत?' : 'कुठे आहे?'], end: '' };
    case 'give':
      return { parts: ['मला', X, 'दे'], end: '' };
    case 'hurts':
      return { parts: [MR_MY[g], X, 'दुखत आहे'], end: '' };
    case 'look':
      return { parts: ['बघ,', X], end: '!' };
    default:
      return { parts: [X], end: '' };
  }
}

/** Starter + card → sentence in the chosen language. */
export function compose(frame, card, lang) {
  const r = lang === 'en' ? composeEn(frame, card) : lang === 'hi' ? composeHi(frame, card) : composeMr(frame, card);
  let text = r.parts.join(' ') + r.end;
  if (lang === 'en') text = text.charAt(0).toUpperCase() + text.slice(1);
  return { parts: r.parts, text };
}

/** Stable short hash used to name audio clips: same in Node and the browser. */
export function clipId(lang, text) {
  let h = 0x811c9dc5;
  const s = `${lang}|${text}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}
