// Extracts static game content and config from the legacy single-file build (v9.x index.html)
// into typed JSON under src/content/. Runs the legacy script inside jsdom, then reads the
// fully built objects (some are augmented after their declaration), so the JSON matches what
// the live game actually uses. Functions inside objects are dropped and reported.
import { JSDOM } from 'jsdom';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const src = process.argv[2] ?? '/mnt/project-files/ceo-sim/index.html';
const outDir = new URL('../src/content/legacy/', import.meta.url);
mkdirSync(outDir, { recursive: true });
const sideDir = new URL('../src/content/side/', import.meta.url);
mkdirSync(sideDir, { recursive: true });

const SIDE_NAMES = ['SSR', 'SSORDER', 'SSCH', 'SIMS', 'SACT']; // -> src/content/side/
const NAMES = [...SIDE_NAMES, 'CFG', 'CARDS', 'CGN', 'ROLES', 'ROLE_MAP', 'CLIENTS', 'TRAITS', 'LENS', 'THM', 'ACG', 'ARANK', 'OFFICE', 'FUND', 'TERMS', 'CEO_BG'];

let html = readFileSync(src, 'utf8');
const end = html.lastIndexOf('}\n</script>');
if (end < 0) throw new Error('legacy script block end not found');
const hook = `\nwindow.__LEGACY={${NAMES.map((n) => `${n}:typeof ${n}!=='undefined'?${n}:undefined`).join(',')}};\n`;
html = html.slice(0, end) + hook + html.slice(end);
html = html.replace(/<link[^>]+fonts\.googleapis[^>]*>/g, '');

const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://example.invalid/' });
const L = dom.window.__LEGACY;
if (!L) throw new Error('legacy script did not run to the hook');

const report = {};
const strip = (v, path) => {
  if (typeof v === 'function') { (report[path.split('.')[0]] ??= new Set()).add(path.replace(/^[^.]+\.[^.]+\./, '*.')); return undefined; }
  if (Array.isArray(v)) return v.map((x, i) => strip(x, `${path}.${i}`));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, strip(x, `${path}.${k}`)]).filter(([, x]) => x !== undefined));
  return v;
};
for (const n of NAMES) {
  if (L[n] === undefined) { console.warn(`skip ${n}: not defined`); continue; }
  const data = strip(JSON.parse(JSON.stringify(L[n], (k, v) => (typeof v === 'function' ? `__fn__` : v))), n);
  const clean = JSON.parse(JSON.stringify(data, (k, v) => (v === '__fn__' ? undefined : v)));
  writeFileSync(new URL(`${n}.json`, SIDE_NAMES.includes(n) ? sideDir : outDir), JSON.stringify(clean, null, 1) + '\n');
  const size = Array.isArray(clean) ? clean.length : Object.keys(clean).length;
  console.log(`${n}: ${size} entries`);
}
const fnKeys = {};
for (const n of NAMES) {
  if (L[n] === undefined) continue;
  const s = new Set();
  const walk = (v, p) => { if (typeof v === 'function') s.add(p); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, Array.isArray(v) || n === 'CARDS' || n === 'CLIENTS' ? `*.${k}`.replace(/^\*\.\d+$/, '*') : `${p ? p + '.' : ''}${k}`); };
  for (const x of Object.values(L[n])) if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) walk(y, k);
  if (s.size) fnKeys[n] = [...s];
}
if (Object.keys(fnKeys).length) console.log('functions dropped (port to engine code):', JSON.stringify(fnKeys));
dom.window.close();
