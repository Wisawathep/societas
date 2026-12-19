// One-time import of the legacy single-file build into the repo as editable source:
//   src/legacy/head.html   <head> extras (meta, fonts)
//   src/legacy/style.css   the legacy stylesheet
//   src/legacy/body.html   the static markup
//   src/legacy/game/NN-*.js the script, split at its section headers
// The parts are concatenated back into ONE scope at build time (see vite.config.ts), so the
// game runs exactly as before. Re-run only to re-import a newer legacy build.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';

const src = process.argv[2] ?? 'legacy/index.v9.1.html';
const out = new URL('../src/legacy/', import.meta.url);
const s = readFileSync(src, 'utf8');
const cut = (a, b, from = 0) => { const i = s.indexOf(a, from); const j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error(`missing ${a}`); return [s.slice(i + a.length, j), j]; };

const [head] = cut('<title>Societas</title>', '<style>');
const [css] = cut('<style>', '</style>');
const [body] = cut('<body>', '<script>');
let [js] = cut('<script>', '</script>');
js = js.replace(/^\s*\{\n/, '').replace(/\n\}\s*$/, '\n');

rmSync(new URL('game/', out), { recursive: true, force: true });
mkdirSync(new URL('game/', out), { recursive: true });
writeFileSync(new URL('head.html', out), head.trim() + '\n');
writeFileSync(new URL('style.css', out), css.trim() + '\n');
writeFileSync(new URL('body.html', out), body.trim() + '\n');

const lines = js.split('\n');
const heads = [];
lines.forEach((l, i) => { if (/^\/\/ (-{10}|={3,})/.test(l)) heads.push(i); });
if (heads[0] !== 0) heads.unshift(0);
const slug = (l) => l.replace(/^\/\/[\s=-]*/, '').replace(/[\s=-]*$/, '').toLowerCase().replace(/^v[\d.]+:?\s*/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'start';
heads.forEach((h, k) => {
  const part = lines.slice(h, heads[k + 1] ?? lines.length).join('\n');
  const name = `${String(k + 1).padStart(2, '0')}-${slug(lines[h])}.js`;
  writeFileSync(new URL(`game/${name}`, out), part + '\n');
});
console.log(`${heads.length} parts, ${js.length} chars`);
