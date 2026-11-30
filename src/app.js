import { FRAMES, PAGES } from './vocab.js';
import { ALL_CARDS, cardById, frameById, label, canFill, compose, sayAlone, sayFrame } from './grammar.js';
import { speak, stop, unlockAudio, loadClipIndex, prefetch, clipUrls } from './speech.js';
import { createScanner } from './scan.js';
import { detect, loadModel, SAMPLE_SCENES } from './scene.js';

// ---------------------------------------------------------------------------
// Settings (kept on this device only)
const KEY = 'kaho:v1';
const DEFAULTS = { lang: 'en', voice: 'kaho', scan: false, scanSpeed: 1.6, speakOnTap: true, showEnglish: true, big: false, seenWelcome: false, page: 'talk' };
const S = (() => {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } };

const params = new URLSearchParams(location.search);
if (['en', 'hi', 'mr'].includes(params.get('lang'))) S.lang = params.get('lang');
if (params.has('page') && PAGES.some((p) => p.id === params.get('page'))) S.page = params.get('page');
const DEMO = params.has('demo');

// ---------------------------------------------------------------------------
// Interface words
const T = {
  hint: { en: 'Tap a picture to talk', hi: 'बोलने के लिए तस्वीर दबाओ', mr: 'बोलण्यासाठी चित्र दाबा' },
  speak: { en: 'Speak', hi: 'बोलो', mr: 'बोल' },
  inPhoto: { en: 'Things in this photo', hi: 'इस फ़ोटो में', mr: 'या फोटोमध्ये' },
  take: { en: 'Take a photo', hi: 'फ़ोटो लो', mr: 'फोटो काढा' },
  choose: { en: 'Choose a photo', hi: 'फ़ोटो चुनो', mr: 'फोटो निवडा' },
  loadingModel: { en: 'Getting the picture reader ready. This happens once, then it works offline.', hi: 'तस्वीर पढ़ने वाला तैयार हो रहा है। यह एक बार होता है, फिर बिना इंटरनेट चलता है।', mr: 'चित्र वाचणारा तयार होत आहे. हे एकदाच होतं, मग इंटरनेटशिवाय चालतं.' },
  finding: { en: 'Looking for things in the photo…', hi: 'फ़ोटो में चीज़ें ढूँढ रहे हैं…', mr: 'फोटोतील वस्तू शोधत आहे…' },
  found: { en: (n) => `Found ${n} ${n === 1 ? 'thing' : 'things'}. Tap one to talk about it.`, hi: (n) => `${n} चीज़ें मिलीं। किसी पर दबाकर बोलो।`, mr: (n) => `${n} वस्तू सापडल्या. बोलण्यासाठी दाबा.` },
  none: { en: 'Nothing Kaho knows yet. Try a photo with food, toys, animals or furniture.', hi: 'इसमें कुछ पहचाना नहीं। खाना, खिलौने, जानवर या फ़र्नीचर वाली फ़ोटो लो।', mr: 'यात ओळखीचं काही नाही. खाणं, खेळणी, प्राणी किंवा फर्निचरचा फोटो घ्या.' },
  failed: { en: 'The picture reader could not start on this device. The sample photos still work.', hi: 'इस डिवाइस पर तस्वीर पढ़ने वाला शुरू नहीं हुआ।', mr: 'या डिव्हाइसवर चित्र वाचणारा सुरू झाला नाही.' },
  privacy: { en: 'Photos are read on this device and never uploaded.', hi: 'फ़ोटो इसी फ़ोन पर पढ़ी जाती है, कहीं भेजी नहीं जाती।', mr: 'फोटो याच फोनवर वाचला जातो, कुठेही पाठवला जात नाही.' },
};
const t = (k, ...a) => { const v = T[k][S.lang]; return typeof v === 'function' ? v(...a) : v; };

const FRAME_LABEL = {
  want: { en: 'I want …', hi: 'मुझे … चाहिए', mr: 'मला … हवं' },
  dontwant: { en: "I don't want …", hi: 'मुझे … नहीं चाहिए', mr: 'मला … नको' },
  like: { en: 'I like …', hi: 'मुझे … पसंद है', mr: 'मला … आवडतं' },
  where: { en: 'Where is …?', hi: '… कहाँ है?', mr: '… कुठे आहे?' },
  give: { en: 'Give me …', hi: 'मुझे … दो', mr: 'मला … दे' },
  hurts: { en: 'My … hurts', hi: '… में दर्द है', mr: '… दुखतंय' },
  look: { en: 'Look at …', hi: 'देखो, …', mr: 'बघ, …' },
};
const PAGE_PICTO = { talk: 'hello', food: 'meal', do: 'play', people: 'mom', feel: 'happy', body: 'tummy', things: 'ball' };

// ---------------------------------------------------------------------------
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const strip = $('#strip');
const grid = $('#grid');
const startersEl = $('#starters');
const pagesEl = $('#pages');
const sceneEl = $('#scene');
const sceneGrid = $('#sceneGrid');
const btnSpeak = $('#btnSpeak');

let PICTO = {};
const pic = (id) => (PICTO[id] ? `assets/picto/${PICTO[id]}.webp` : 'assets/icon.svg');
const cardPic = (c) => pic(c.baseId || c.id);

// The message: cards and starters, a starter may be waiting for its slot.
const msg = [];
let pending = -1;

function uttOf(item) {
  if (item.kind === 'card') return sayAlone(cardById.get(item.id), S.lang);
  const f = frameById.get(item.frame);
  return item.id ? compose(f, cardById.get(item.id), S.lang) : sayFrame(f, S.lang);
}

// ---------------------------------------------------------------------------
// Speaking with visible feedback
let speakingEl = null;
async function say(utts, el) {
  speakingEl?.classList.remove('speaking');
  speakingEl = el || null;
  el?.classList.add('speaking');
  btnSpeak.classList.add('is-speaking');
  document.body.dataset.speaking = 'true';
  try {
    await speak(utts, S.lang, { voice: S.voice });
  } finally {
    if (speakingEl === (el || null)) {
      el?.classList.remove('speaking');
      btnSpeak.classList.remove('is-speaking');
      delete document.body.dataset.speaking;
      speakingEl = null;
    }
  }
}

// ---------------------------------------------------------------------------
// Rendering
function renderChrome() {
  document.documentElement.lang = S.lang;
  document.documentElement.dataset.lang = S.lang;
  document.body.classList.toggle('big', !!S.big);
  document.querySelectorAll('.langs button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.lang === S.lang)));
  $('.speak-label').textContent = t('speak');
  $('#sceneHeading').textContent = t('inPhoto');
  $('#privacyText').textContent = t('privacy');
}

function renderStarters() {
  const onScene = S.page === 'scene';
  const list = FRAMES.filter((f) => (onScene ? ['want', 'like', 'where', 'give', 'look'].includes(f.id) : !f.sceneOnly));
  const active = pending >= 0 ? msg[pending].frame : null;
  startersEl.innerHTML = list
    .map((f) => `<button type="button" class="starter k-${f.cls}${active === f.id ? ' on' : ''}" data-frame="${f.id}" aria-pressed="${active === f.id}">
      <span class="pic"><img src="${pic(`frame-${f.id}`)}" alt="" decoding="async"></span>
      <span class="lbl">${esc(FRAME_LABEL[f.id][S.lang])}</span></button>`)
    .join('');
}

function renderPages() {
  pagesEl.innerHTML = PAGES.map((p) => {
    const icon = p.id === 'scene'
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H8l1.4-2h5.2L16 6h1.5A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-8Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="12.5" r="3.4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>'
      : `<img src="${pic(PAGE_PICTO[p.id])}" alt="" decoding="async">`;
    return `<button type="button" class="page-tab${S.page === p.id ? ' on' : ''}" data-page="${p.id}" aria-current="${S.page === p.id ? 'page' : 'false'}"><span class="tab-ic">${icon}</span><span class="tab-lbl">${esc(p[S.lang])}</span></button>`;
  }).join('');
}

function cardHTML(c, extraClass = '') {
  const l = label(c, S.lang);
  const en = c.say ? c.en : c.kind === 'action' ? c.en : c.en;
  const sub = S.lang !== 'en' && S.showEnglish ? `<span class="sub" lang="en">${esc(en)}</span>` : '';
  return `<button type="button" class="card k-${c.cls}${extraClass}" data-card="${c.id}"><span class="pic"><img src="${cardPic(c)}" alt="" decoding="async"></span><span class="lbl">${esc(l)}</span>${sub}</button>`;
}

function renderGrid() {
  const onScene = S.page === 'scene';
  grid.hidden = onScene;
  sceneEl.hidden = !onScene;
  if (onScene) return renderScene();
  const cards = ALL_CARDS.filter((c) => c.page === S.page);
  grid.dataset.count = cards.length;
  grid.setAttribute('aria-label', PAGES.find((p) => p.id === S.page)[S.lang]);
  grid.innerHTML = cards.map((c) => cardHTML(c)).join('');
  markFits();
  prefetch(S.lang, cards.map((c) => sayAlone(c, S.lang).text));
}

function chipHTML(item, i) {
  const u = uttOf(item);
  let img;
  if (item.kind === 'card') img = cardPic(cardById.get(item.id));
  else img = item.id ? cardPic(cardById.get(item.id)) : pic(`frame-${item.frame}`);
  const waiting = i === pending;
  const text = waiting ? FRAME_LABEL[item.frame][S.lang] : u.text;
  return `<button type="button" class="chip${waiting ? ' waiting' : ''}${item.kind === 'frame' && item.id ? ' sentence' : ''}" data-chip="${i}" aria-label="Say: ${esc(u.text)}"><img src="${img}" alt=""><span>${esc(text)}</span></button>`;
}

function renderStrip() {
  if (!msg.length) {
    strip.innerHTML = `<span class="bar-hint">${esc(t('hint'))}</span>`;
  } else {
    strip.innerHTML = msg.map(chipHTML).join('');
    // Show the newest chip; if it is wider than the bar (long sentence on a phone), show its start.
    const last = strip.lastElementChild;
    if (last.offsetWidth > strip.clientWidth) strip.scrollLeft += last.getBoundingClientRect().left - strip.getBoundingClientRect().left - 4;
    else strip.scrollLeft = strip.scrollWidth;
  }
  btnSpeak.disabled = !msg.length;
}

function markFits() {
  const f = pending >= 0 ? frameById.get(msg[pending].frame) : null;
  document.querySelectorAll('[data-card]').forEach((el) => {
    const c = cardById.get(el.dataset.card);
    el.classList.toggle('fits', !!f && canFill(f, c));
    el.classList.toggle('dim', !!f && !canFill(f, c));
  });
  document.body.classList.toggle('framing', !!f);
}

function renderAll() {
  renderChrome();
  renderStarters();
  renderPages();
  renderGrid();
  renderStrip();
  scanner?.refresh();
}

// ---------------------------------------------------------------------------
// Actions
function setPage(id) {
  if (S.page === id) return;
  S.page = id;
  save();
  renderStarters();
  renderPages();
  renderGrid();
  scanner?.refresh();
}

function tapCard(card, el) {
  unlockAudio();
  if (pending >= 0) {
    const item = msg[pending];
    const f = frameById.get(item.frame);
    if (canFill(f, card)) {
      item.id = card.id;
      pending = -1;
      renderStrip();
      renderStarters();
      markFits();
      if (S.speakOnTap) say([uttOf(item)], el);
      return;
    }
    pending = -1;
  }
  msg.push({ kind: 'card', id: card.id });
  renderStrip();
  renderStarters();
  markFits();
  if (S.speakOnTap) say([sayAlone(card, S.lang)], el);
}

function tapFrame(f, el) {
  unlockAudio();
  if (pending >= 0) {
    const was = msg[pending].frame;
    msg.splice(pending, 1);
    pending = -1;
    if (was === f.id) { // tapping the active starter again cancels it
      renderStrip(); renderStarters(); markFits();
      return;
    }
  }
  msg.push({ kind: 'frame', frame: f.id });
  pending = msg.length - 1;
  renderStrip();
  renderStarters();
  if (S.page !== 'scene' && !ALL_CARDS.some((c) => c.page === S.page && canFill(f, c))) setPage(f.home);
  markFits();
  if (S.speakOnTap) say([sayFrame(f, S.lang)], el);
  prefetch(S.lang, ALL_CARDS.filter((c) => canFill(f, c) && (c.page === S.page || S.page === 'scene')).map((c) => compose(f, c, S.lang).parts.join(' ')));
}

function speakAll() {
  unlockAudio();
  if (!msg.length) return;
  say(msg.map(uttOf), btnSpeak);
}

function backspace() {
  stop();
  if (!msg.length) return;
  const last = msg[msg.length - 1];
  if (last.kind === 'frame' && last.id) { // un-fill the slot first
    last.id = undefined;
    pending = msg.length - 1;
  } else {
    msg.pop();
    if (pending >= msg.length) pending = -1;
  }
  renderStrip(); renderStarters(); markFits();
}

function clearAll() {
  stop();
  msg.length = 0;
  pending = -1;
  renderStrip(); renderStarters(); markFits();
}

function setLang(l) {
  if (S.lang === l) return;
  stop();
  S.lang = l;
  save();
  renderAll();
  if (S.page === 'scene') renderHotspots();
  warmOffline();
}

/** Ask the service worker to keep this language's voice clips for offline use. */
function warmOffline() {
  if (!('serviceWorker' in navigator) || DEMO) return;
  const urls = clipUrls(S.lang);
  if (!urls.length) return;
  navigator.serviceWorker.getRegistration().then((reg) => reg?.active?.postMessage({ type: 'warm', urls })).catch(() => {});
}

// ---------------------------------------------------------------------------
// Snap
const sceneImg = $('#sceneImg');
const stage = $('#sceneStage');
const hotspots = $('#hotspots');
const sceneStatus = $('#sceneStatus');
let sceneFound = [];
let sceneSrc = null;
let sceneKey = null;
let objectURL = null;

function renderScene() {
  $('#scenePicks').innerHTML =
    SAMPLE_SCENES.map((s) => `<button type="button" class="pick${sceneKey === s.id ? ' on' : ''}" data-scene="${s.id}"><img src="${s.src}" alt=""><span>${esc(s[S.lang])}</span></button>`).join('') +
    `<button type="button" class="pick act" data-act="camera"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H8l1.4-2h5.2L16 6h1.5A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-8Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="12.5" r="3.4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span>${esc(t('take'))}</span></button>` +
    `<button type="button" class="pick act" data-act="upload"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m4 16 5-5 4 4 2.5-2.5L20 17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="15.5" cy="9.5" r="1.5" fill="currentColor"/></svg><span>${esc(t('choose'))}</span></button>`;
  if (!sceneSrc) return useScene(SAMPLE_SCENES[0].src, SAMPLE_SCENES[0].id);
  renderHotspots();
}

function renderHotspots() {
  // Big boxes first so smaller objects sit on top and stay tappable.
  const order = [...sceneFound].sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h);
  hotspots.innerHTML = order
    .map((d, i) => `<button type="button" class="hot${d.box.y < 0.09 ? ' low' : ''}" data-card="${d.card.id}" style="left:${(d.box.x * 100).toFixed(2)}%;top:${(d.box.y * 100).toFixed(2)}%;width:${(d.box.w * 100).toFixed(2)}%;height:${(d.box.h * 100).toFixed(2)}%;--i:${i}"><span class="hot-tag"><img src="${cardPic(d.card)}" alt=""><b>${esc(label(d.card, S.lang))}</b></span></button>`)
    .join('');
  const uniq = [...new Map(sceneFound.map((d) => [d.card.id, d.card])).values()];
  sceneGrid.innerHTML = uniq.map((c) => cardHTML(c)).join('');
  markFits();
  if (sceneFound.length || stage.classList.contains('scanning')) {
    if (!stage.classList.contains('scanning')) sceneStatus.textContent = t('found', uniq.length);
  }
}

async function useScene(src, key) {
  sceneSrc = src;
  sceneKey = key || null;
  sceneFound = [];
  hotspots.innerHTML = '';
  sceneGrid.innerHTML = '';
  document.querySelectorAll('.pick').forEach((b) => b.classList.toggle('on', b.dataset.scene === key));
  sceneImg.src = src;
  try { await sceneImg.decode(); } catch { /* still try */ }
  if (sceneSrc !== src) return;
  stage.style.aspectRatio = `${sceneImg.naturalWidth} / ${sceneImg.naturalHeight}`;
  stage.classList.add('scanning');
  const slow = setTimeout(() => { sceneStatus.textContent = t('loadingModel'); }, 600);
  sceneStatus.textContent = t('finding');
  try {
    const found = await detect(sceneImg);
    if (sceneSrc !== src) return;
    sceneFound = found;
    clearTimeout(slow);
    stage.classList.remove('scanning');
    renderHotspots();
    sceneStatus.textContent = found.length ? t('found', new Set(found.map((d) => d.card.id)).size) : t('none');
  } catch (e) {
    clearTimeout(slow);
    stage.classList.remove('scanning');
    // Fall back to the detections saved with the sample photos.
    try {
      const saved = key ? await (await fetch(`assets/scenes/${key}.json`)).json() : null;
      if (saved) {
        sceneFound = saved.map((d) => ({ ...d, card: cardById.get(d.card) })).filter((d) => d.card);
        renderHotspots();
        return;
      }
    } catch { /* ignore */ }
    sceneStatus.textContent = t('failed');
  }
  scanner?.refresh();
}

function onFile(e) {
  const f = e.target.files?.[0];
  if (!f) return;
  if (objectURL) URL.revokeObjectURL(objectURL);
  objectURL = URL.createObjectURL(f);
  useScene(objectURL, null);
  e.target.value = '';
}

// ---------------------------------------------------------------------------
// Events
document.addEventListener('click', (e) => {
  const cardEl = e.target.closest('[data-card]');
  if (cardEl) return tapCard(cardById.get(cardEl.dataset.card), cardEl);
  const frameEl = e.target.closest('[data-frame]');
  if (frameEl) return tapFrame(frameById.get(frameEl.dataset.frame), frameEl);
  const pageEl = e.target.closest('[data-page]');
  if (pageEl) return setPage(pageEl.dataset.page);
  const langEl = e.target.closest('.langs [data-lang]');
  if (langEl) return setLang(langEl.dataset.lang);
  const chipEl = e.target.closest('[data-chip]');
  if (chipEl) { unlockAudio(); return say([uttOf(msg[+chipEl.dataset.chip])], chipEl); }
  const sceneBtn = e.target.closest('[data-scene]');
  if (sceneBtn) { const s = SAMPLE_SCENES.find((x) => x.id === sceneBtn.dataset.scene); return useScene(s.src, s.id); }
  const act = e.target.closest('[data-act]');
  if (act) return (act.dataset.act === 'camera' ? $('#fileCamera') : $('#fileUpload')).click();
});
btnSpeak.addEventListener('click', speakAll);
$('#btnBack').addEventListener('click', backspace);
$('#btnClear').addEventListener('click', clearAll);
$('#fileCamera').addEventListener('change', onFile);
$('#fileUpload').addEventListener('change', onFile);

// Keyboard: arrows move between cards like a grid (when not scanning).
grid.addEventListener('keydown', (e) => {
  const cards = [...grid.querySelectorAll('.card')];
  const i = cards.indexOf(document.activeElement);
  if (i < 0) return;
  const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
  const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
  if (!d) return;
  e.preventDefault();
  cards[Math.max(0, Math.min(cards.length - 1, i + d))]?.focus();
});

// ---------------------------------------------------------------------------
// Settings
const dlg = $('#settings');
const form = dlg.querySelector('form');
$('#btnSettings').addEventListener('click', () => {
  form.voice.value = S.voice;
  form.scan.checked = S.scan;
  form.scanSpeed.value = S.scanSpeed;
  form.speakOnTap.checked = S.speakOnTap;
  form.showEnglish.checked = S.showEnglish;
  form.big.checked = S.big;
  $('#scanSpeedOut').textContent = `${S.scanSpeed} seconds per step`;
  dlg.showModal();
});
form.addEventListener('input', () => {
  S.voice = form.voice.value || 'kaho';
  S.scanSpeed = +form.scanSpeed.value;
  S.speakOnTap = form.speakOnTap.checked;
  S.showEnglish = form.showEnglish.checked;
  S.big = form.big.checked;
  $('#scanSpeedOut').textContent = `${S.scanSpeed} seconds per step`;
  const wantScan = form.scan.checked;
  save();
  renderAll();
  if (wantScan !== S.scan) {
    S.scan = wantScan;
    save();
    if (wantScan) dlg.close();
    applyScan();
  } else scanner.speed(S.scanSpeed);
});

// ---------------------------------------------------------------------------
// Switch scanning
let scanner = null;
function rowsOf(container) {
  const rows = new Map();
  container.querySelectorAll(':scope > button:not([hidden])').forEach((el) => {
    const top = Math.round(el.getBoundingClientRect().top / 8);
    if (!rows.has(top)) rows.set(top, []);
    rows.get(top).push(el);
  });
  return [...rows.values()];
}
scanner = createScanner({
  getGroups: () => {
    const groups = [[...document.querySelectorAll('.bar-actions button:not(:disabled)')]];
    groups.push([...startersEl.querySelectorAll('button')]);
    if (S.page === 'scene') groups.push(...rowsOf(sceneGrid));
    else groups.push(...rowsOf(grid));
    groups.push([...pagesEl.querySelectorAll('button')]);
    return groups;
  },
  onSelect: (el) => { window.__kahoScan = true; el.click(); window.__kahoScan = false; },
  isExempt: (target) => window.__kahoScan || !!target.closest?.('#scanBanner, dialog'),
});
function applyScan() {
  $('#scanBanner').hidden = !S.scan;
  document.body.classList.toggle('scanning-on', !!S.scan);
  scanner.set(S.scan, S.scanSpeed);
}
$('#btnScanOff').addEventListener('click', () => { S.scan = false; save(); applyScan(); });

// ---------------------------------------------------------------------------
// Welcome
const welcome = $('#welcome');
welcome.addEventListener('close', () => { S.seenWelcome = true; save(); unlockAudio(); });

// ---------------------------------------------------------------------------
// Boot
(async function boot() {
  try { PICTO = await (await fetch('assets/picto/map.json')).json(); } catch { PICTO = {}; }
  await loadClipIndex();
  renderAll();
  applyScan();
  if (!S.seenWelcome && !DEMO) welcome.showModal();
  if ('serviceWorker' in navigator && !DEMO && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(warmOffline).catch(() => {});
  }
  // Warm the picture reader in the background once the board is up.
  if (S.page === 'scene') loadModel().catch(() => {});
})();

// For the demo recorder and for debugging in the console.
window.kaho = { S, msg, setLang, setPage, tapCard: (id) => tapCard(cardById.get(id), document.querySelector(`[data-card="${id}"]`)), tapFrame: (id) => tapFrame(frameById.get(id), document.querySelector(`[data-frame="${id}"]`)), speakAll, clearAll };
