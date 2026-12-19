// Loads the legacy single-file build in jsdom and exposes its internal functions, so the new
// TypeScript engine can be checked against the game James actually plays (parity tests).
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync } from 'node:fs';

const FILE = new URL('../../legacy/index.v9.1.html', import.meta.url);
const EXPOSE = ['cit', 'bidBond', 'sevM', 'ssoCap', 'whtR', 'ewhtOn', 'cal', 'yr', 'mLab', 'fresh', 'migrate', 'slotSum'] as const;

type Fn = (...a: any[]) => any;
export type Legacy = Record<(typeof EXPOSE)[number], Fn> & { setS(s: unknown): void };

let cached: Legacy | null = null;
export function legacy(): Legacy {
  if (cached) return cached;
  let html = readFileSync(FILE, 'utf8').replace(/<link[^>]+fonts\.googleapis[^>]*>/g, '');
  const end = html.lastIndexOf('}\n</script>');
  const hook = `\nwindow.__L={${EXPOSE.map((n) => `${n}`).join(',')},setS:x=>{S=x}};\n`;
  html = html.slice(0, end) + hook + html.slice(end);
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://example.invalid/', virtualConsole: new VirtualConsole() });
  cached = (dom.window as unknown as { __L: Legacy }).__L;
  return cached;
}
