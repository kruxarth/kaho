// Writes sw.js with the list of files every visitor gets offline on first load.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const list = (dir, re) => readdirSync(join(root, dir)).filter((f) => re.test(f)).map((f) => `${dir}/${f}`);
const shell = [
  './', 'index.html', 'manifest.webmanifest', 'styles/app.css', 'styles/fonts.css',
  ...list('src', /\.js$/), ...list('assets/fonts', /\.woff2$/), ...list('assets/picto', /\.webp$/),
  'assets/picto/map.json', 'assets/clips/index.json', 'assets/icon.svg', 'assets/icon-192.png',
];
const h = createHash('sha1');
for (const f of shell) { try { h.update(f + statSync(join(root, f === './' ? 'index.html' : f)).mtimeMs); } catch { /* */ } }
const version = `kaho-${h.digest('hex').slice(0, 10)}`;
const tpl = readFileSync(join(root, 'tools/sw.template.js'), 'utf8');
writeFileSync(join(root, 'sw.js'), tpl.replace('__VERSION__', version).replace('__SHELL__', JSON.stringify(shell, null, 1)));
console.log(version, shell.length, 'files');
