// Loads a recorded build of the game (legacy/index.<name>.html, made by scripts/record-oracle.sh)
// in jsdom and gives eval access to its legacy scope. Used for phase-2 parity: the legacy code
// as it was right before a system moved into src/engine, including the step-10 fixes that the
// v9.1 oracle (oracle.ts) predates.
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync } from 'node:fs';
import { mulberry32 } from '../../src/engine/rng';

export interface BuildOracle {
  /** Evaluate code inside the legacy scope (S, XEV, evChoose, ...). */
  ev<T = any>(code: string): T;
  setS(s: unknown): void;
  getS(): any;
  /** Reseed the Math.random stream the legacy code draws from (legacy `rnd`). */
  seed(n: number): void;
}

const cache = new Map<string, Promise<BuildOracle>>();

export function buildOracle(name: string): Promise<BuildOracle> {
  if (!cache.has(name)) cache.set(name, load(name));
  return cache.get(name)!;
}

async function load(name: string): Promise<BuildOracle> {
  let html = readFileSync(new URL(`../../legacy/index.${name}.html`, import.meta.url), 'utf8').replace(/<link[^>]+fonts\.googleapis[^>]*>/g, '');
  // jsdom runs no module scripts: run the bundle as a classic script after the DOM is parsed
  const open = '<script type="module" crossorigin>', a = html.indexOf(open), b = html.indexOf('</script>', a);
  const body = html.slice(a + open.length, b).replace(/import\.meta/g, '({url:location.href})');
  html = html.slice(0, a) + '<script>document.addEventListener("DOMContentLoaded",async()=>{' + body + '\n})' + html.slice(b);
  let rng = mulberry32(1);
  const dom = new JSDOM(html, {
    runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://example.invalid/oracle.html', virtualConsole: new VirtualConsole(),
    beforeParse(w) { w.Math.random = () => rng(); (w as any).structuredClone = structuredClone; w.scrollTo = () => {}; },
  });
  const w = dom.window as unknown as { __LEGACY_EVAL?: (c: string) => any };
  for (let i = 0; i < 200 && !w.__LEGACY_EVAL; i++) await new Promise((r) => setTimeout(r, 25));
  if (!w.__LEGACY_EVAL) throw new Error(`legacy/index.${name}.html has no __LEGACY_EVAL hook`);
  const ev = w.__LEGACY_EVAL;
  const box = dom.window as unknown as { __x: unknown };
  return {
    ev,
    setS(s) { box.__x = s; ev('S=window.__x'); },
    getS: () => ev('S'),
    seed(n) { rng = mulberry32(n); },
  };
}
