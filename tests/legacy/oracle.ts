// Loads the legacy single-file build in jsdom and exposes its internal functions, so the new
// TypeScript engine can be checked against the game James actually plays (parity tests).
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync } from 'node:fs';
import { mulberry32 } from '../../src/engine/rng';

/**
 * The legacy builds mixed two words for "project". The CEO game now says โครงการ and Side Story says
 * โปรเจค (review 2026-12-22 L11), so the oracles load with one word, and Side Story tests pass their
 * own side through oneWord() too. tests/engine/content-rules.test.ts checks which word goes where.
 */
export const oneWord = (text: string): string => text.replaceAll('โปรเจค', 'โครงการ');
/** oneWord() for any JSON-like value. */
export const oneWordIn = <T>(x: T): T => (x === undefined ? x : JSON.parse(oneWord(JSON.stringify(x))));

const FILE = new URL('../../legacy/index.v9.1.html', import.meta.url);
const EXPOSE = ['cit', 'bidBond', 'sevM', 'ssoCap', 'whtR', 'ewhtOn', 'cal', 'yr', 'mLab', 'fresh', 'migrate', 'slotSum', 'endMonth', 'forecast', 'burn', 'outflow', 'projV', 'teamV', 'qaCap', 'wipF', 'nc', 'actDeals', 'govResult', 'resolveProp', 'smeGov', 'CLIENTS', 'repAdj', 'repSeg', 'repAll', 'costPt', 'wPipe', 'avgM', 'portN', 'CARDS', 'CGN', 'mktSal', 'flight', 'perf', 'pit', 'SSR', 'SSORDER', 'SSCH', 'SIMS', 'SACT', 'ssStart', 'ssProbe', 'ssPick', 'ssNext', 'ssOpts'] as const;

type Fn = (...a: any[]) => any;
export type Legacy = Record<Exclude<(typeof EXPOSE)[number], 'CLIENTS' | 'CARDS' | 'CGN' | 'SSR' | 'SSORDER' | 'SSCH' | 'SIMS' | 'SACT'>, Fn> & { CLIENTS: Record<string, any>; CARDS: Record<string, any>; CGN: Record<string, string>; SSR: any; SSORDER: any; SSCH: any; SIMS: any; SACT: any } & { setS(s: unknown): void; getS(): any; setSS(s: unknown): void; getSS(): any; seed(n: number): void };

let cached: Legacy | null = null;
let rng = mulberry32(1);
export function legacy(): Legacy {
  if (cached) return cached;
  let html = oneWord(readFileSync(FILE, 'utf8')).replace(/<link[^>]+fonts\.googleapis[^>]*>/g, '');
  const end = html.lastIndexOf('}\n</script>');
  const hook = `\nwindow.__L={${EXPOSE.map((n) => `${n}`).join(',')},setS:x=>{S=x},getS:()=>S,setSS:x=>{SS=x},getSS:()=>SS};\n`;
  html = html.slice(0, end) + hook + html.slice(end);
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://example.invalid/legacy.html', virtualConsole: new VirtualConsole(),
    // Legacy captures Math.random once (rnd=Math.random); route it through a reseedable RNG.
    beforeParse(w) { w.Math.random = () => rng(); },
  });
  cached = (dom.window as unknown as { __L: Legacy }).__L;
  cached.seed = (n: number) => { rng = mulberry32(n); };
  return cached;
}
