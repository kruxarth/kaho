// Finds an ARASAAC pictogram for every card and starter and downloads it.
// ARASAAC pictograms: Sergio Palao, Government of Aragón, CC BY-NC-SA 4.0.
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { FRAMES } from '../src/vocab.js';
import { ALL_CARDS } from '../src/grammar.js';

const OUT = new URL('../raw/picto/', import.meta.url); // PNG originals; tools/pictos-to-webp.py makes the app's WebP files
await mkdir(OUT, { recursive: true });
const mapUrl = new URL('../assets/picto/map.json', import.meta.url);
const map = existsSync(mapUrl) ? JSON.parse(await readFile(mapUrl, 'utf8')) : {};
const overrides = existsSync(new URL('./picto-overrides.json', import.meta.url))
  ? JSON.parse(await readFile(new URL('./picto-overrides.json', import.meta.url), 'utf8')) : {};

async function search(kw) {
  for (const path of ['bestsearch', 'search']) {
    const r = await fetch(`https://api.arasaac.org/v1/pictograms/en/${path}/${encodeURIComponent(kw)}`);
    if (!r.ok) continue;
    const d = await r.json();
    if (Array.isArray(d) && d.length) {
      const ok = d.filter((p) => !p.violence && !p.sex);
      return (ok.find((p) => !p.schematic) || ok[0] || d[0])._id;
    }
  }
  return null;
}

const items = [...FRAMES.map((f) => ({ id: `frame-${f.id}`, kw: f.kw })), ...ALL_CARDS.filter((c) => !c.baseId).map((c) => ({ id: c.id, kw: c.kw }))];
for (const it of items) {
  let pid = overrides[it.id] ?? map[it.id];
  if (!pid) {
    pid = await search(it.kw);
    if (!pid && it.kw.includes(' ')) pid = await search(it.kw.split(' ').pop());
  }
  if (!pid) { console.log('MISSING', it.id, it.kw); continue; }
  map[it.id] = pid;
  const file = new URL(`${pid}.png`, OUT);
  if (!existsSync(file)) {
    const r = await fetch(`https://static.arasaac.org/pictograms/${pid}/${pid}_300.png`);
    if (!r.ok) { console.log('DL FAIL', it.id, pid, r.status); continue; }
    await writeFile(file, Buffer.from(await r.arrayBuffer()));
  }
  console.log(it.id.padEnd(16), String(pid).padStart(6), it.kw);
}
await writeFile(mapUrl, JSON.stringify(map, null, 1));
