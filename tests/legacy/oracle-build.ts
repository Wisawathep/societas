// Loads a recorded build of the game (legacy/index.<name>.html, made by scripts/record-oracle.sh)
// in jsdom and gives eval access to its legacy scope. Used for phase-2 parity: the legacy code
// as it was right before a system moved into src/engine, including the step-10 fixes that the
// v9.1 oracle (oracle.ts) predates.
import { JSDOM, VirtualConsole } from 'jsdom';
import { readdirSync, readFileSync } from 'node:fs';
import { mulberry32 } from '../../src/engine/rng';
import { oneWord } from './oracle';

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
  let html = oneWord(readFileSync(new URL(`../../legacy/index.${name}.html`, import.meta.url), 'utf8')).replace(/<link[^>]+fonts\.googleapis[^>]*>/g, '');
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

/**
 * The bundle renames legacy top-level names that clash with engine exports (outflow, burn,
 * ewhtOn, ...), so eval inside the legacy scope finds the engine function instead. This returns
 * today's legacy definitions of those names, to put in front of code evaluated in the realm
 * (inside a block that also defines `const ENGINE=window.__E`).
 */
export function clashPrelude(engineExports: readonly string[]): string {
  const dir = new URL('../../src/legacy/game/', import.meta.url);
  const src = readdirSync(dir).filter((f) => f.endsWith('.js')).sort().map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');
  const out: string[] = [];
  for (const n of engineExports) {
    const c = src.indexOf(`\nconst ${n}=`);
    if (c >= 0) { out.push(src.slice(c + 1, src.indexOf('\n', c + 1))); continue; }
    const f = src.indexOf(`\nfunction ${n}(`);
    if (f >= 0) {
      let i = src.indexOf('{', f), depth = 0;
      for (; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}' && --depth === 0) break; }
      out.push(src.slice(f + 1, i + 1));
    }
  }
  return out.join('\n');
}

/** Today's source of one top-level legacy function, by name, from a src/legacy/game file. */
export function fnSource(file: string, name: string): string {
  const src = readFileSync(new URL(`../../src/legacy/game/${file}`, import.meta.url), 'utf8');
  let a = src.indexOf(`function ${name}(`);
  if (a < 0) throw new Error(`${name} not in ${file}`);
  if (src.slice(a - 6, a) === 'async ') a -= 6;
  let i = src.indexOf('{', a), depth = 0;
  for (; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}' && --depth === 0) break; }
  return src.slice(a, i + 1);
}

/**
 * Lets today's legacy code draw React pop-ups (src/ui/modals.tsx) inside the oracle realm:
 * react-dom gets the realm's window, the realm gets `window.__UI` (put `UI=window.__UI` in the
 * eval prelude together with today's `modal` from 08-modal.js), and the bridge helpers the views
 * read are wired to the realm. Call `sync()` after setS so views read the current state, and
 * compare pop-ups with `mbox()`.
 */
export async function reactInRealm(L: BuildOracle) {
  const W = L.ev<any>('window');
  // Errors our React raises while rendering or committing (e.g. a pop-up whose DOM legacy code
  // edited) go to reportError: collect them (set before react-dom loads; tests expect none)
  const errors: string[] = [];
  Object.assign(globalThis, { window: W, document: W.document, reportError: (e: unknown) => errors.push(String(e)) });
  const UI = await import('../../src/ui/modals');
  const B = await import('../../src/store/bridge');
  W.__UI = UI;
  B.provide({ mode: () => L.ev('mode()'), probeShown: (k: string) => L.ev<(k: string) => boolean>('(k)=>!!probeBtn(k)')(k), client: (id: string) => L.ev<(k: string) => unknown>('(k)=>CLIENTS[k]')(id), planGm: () => L.ev('plan().gm') } as unknown as import('../../src/store/bridge').LegacyHelpers);
  return {
    /** Errors React raised in the realm so far (tests expect none). */
    errors,
    sync: () => B.useLegacy.setState({ s: L.getS() }),
    /**
     * #mbox markup with React's #mboxR wrapper unwrapped. Legacy templates had line breaks next
     * to block parts (option buttons are display:block, advice/messages are divs), where
     * whitespace renders as nothing: whitespace-only text next to a block element is dropped (at any depth).
     */
    mbox: () => {
      const d = W.document.createElement('div');
      d.innerHTML = W.document.getElementById('mbox').innerHTML;
      const r = d.querySelector('#mboxR'); if (r) r.replaceWith(...r.childNodes);
      for (const e of d.querySelectorAll('[style]')) e.setAttribute('style', e.style.cssText); // React writes "a: b;"
      // legacy HTML that React still embeds (src/ui/Html.tsx) sits in a box-less span: unwrap it
      for (const e of d.querySelectorAll('span[style="display: contents;"]')) if (e.attributes.length === 1) e.replaceWith(...e.childNodes);
      for (const e of d.querySelectorAll('*')) { // attribute order differs (React writes type first)
        const at = [...e.attributes].map((x: any) => [x.name, x.value]).sort();
        for (const [n] of at) e.removeAttribute(n);
        for (const [n, v] of at) e.setAttribute(n, v);
      }
      const block = (n: any) => n?.nodeType === 1 && n.matches('.opt,div,p,h2,h3,table');
      const walk = (e: any) => {
        for (const t of [...e.childNodes] as any[]) {
          if (t.nodeType === 3 && !t.textContent.trim() && (block(t.nextSibling) || block(t.previousSibling))) t.remove();
          else if (t.nodeType === 1) walk(t);
        }
      };
      walk(d);
      // on purpose different from the old build (review 2026-12-22): a no-break space before the baht
      // sign (U11), the margin box of guided mode (U8), and where the month summary says the game is over (U13)
      d.querySelector('.gmbox')?.remove();
      return (d.innerHTML as string).replace(/&nbsp;/g, ' ');
    },
  };
}

/** Leaves out the two negotiation options whose terms changed on purpose (audit 2026-12-24 SG-01), and the price after the discount, which is the one asked for now (SG-07). */
export const noTrade = (h: string) => h.replace(/ · ถ้าลด .*?(?=<\/div>)/gs, '').replace(/<button(?=[^>]*data-act="neg")(?=[^>]*data-v="(?:trade|scope)")[^>]*>.*?<\/button>/gs, '');
