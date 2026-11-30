// Snap: turn a photo into a talking "visual scene display".
//
// The photo is read on the device with TensorFlow.js + COCO-SSD (self-hosted,
// cached for offline use). Each object Kaho knows becomes a hotspot on the
// photo and a card beside it, so a child can talk about their own kitchen,
// their own dog, their own toys. Nothing is uploaded anywhere.

import { ALL_CARDS } from './grammar.js';

const COCO_TO_CARD = new Map();
for (const c of ALL_CARDS) for (const k of c.coco || []) if (!COCO_TO_CARD.has(k)) COCO_TO_CARD.set(k, c);

// Small objects score low even when right; look-alikes (phones, umbrellas) score high when wrong.
const MIN_SCORE = { 'sports ball': 0.18, kite: 0.2, banana: 0.25, apple: 0.28, orange: 0.28, 'teddy bear': 0.3, 'cell phone': 0.6, umbrella: 0.45, 'dining table': 0.36, remote: 0.45, clock: 0.4 };

let modelPromise = null;

function loadScript(src) {
  return new Promise((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) return res();
    const s = document.createElement('script');
    s.src = src;
    s.onload = res;
    s.onerror = () => rej(new Error(`Could not load ${src}`));
    document.head.appendChild(s);
  });
}

export function loadModel() {
  if (!modelPromise) {
    modelPromise = (async () => {
      await loadScript('assets/vendor/tf.min.js');
      await loadScript('assets/vendor/coco-ssd.min.js');
      try { await window.tf.setBackend('webgl'); } catch { /* cpu fallback */ }
      await window.tf.ready();
      return window.cocoSsd.load({ base: 'lite_mobilenet_v2', modelUrl: 'assets/models/ssdlite_mobilenet_v2/model.json' });
    })();
    modelPromise.catch(() => { modelPromise = null; });
  }
  return modelPromise;
}

/** Draws the image to a canvas no larger than `max` px and returns it. */
function toCanvas(img, max = 800) {
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * s);
  c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/**
 * Detect known objects. Returns [{card, box:{x,y,w,h} in 0..1, score}],
 * strongest first, one hotspot per object instance.
 */
export async function detect(img) {
  const model = await loadModel();
  const canvas = toCanvas(img);
  const preds = await model.detect(canvas, 30, 0.16);
  const out = [];
  for (const p of preds) {
    const card = COCO_TO_CARD.get(p.class);
    if (!card || p.score < (MIN_SCORE[p.class] ?? 0.3)) continue;
    const [x, y, w, h] = p.bbox;
    out.push({
      card,
      score: p.score,
      box: { x: x / canvas.width, y: y / canvas.height, w: w / canvas.width, h: h / canvas.height },
    });
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}

export const SAMPLE_SCENES = [
  { id: 'outside', src: 'assets/scenes/outside.jpg', en: 'Outside', hi: 'बाहर', mr: 'बाहेर' },
  { id: 'play', src: 'assets/scenes/play.jpg', en: 'Playtime', hi: 'खेल', mr: 'खेळ' },
  { id: 'breakfast', src: 'assets/scenes/breakfast.jpg', en: 'Breakfast', hi: 'नाश्ता', mr: 'नाश्ता' },
  { id: 'living', src: 'assets/scenes/living.jpg', en: 'Living room', hi: 'कमरा', mr: 'खोली' },
];
