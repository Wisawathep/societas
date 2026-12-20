// MA and OD pop-ups are React now (src/ui/modals.tsx: maOffer/maWon/maLost, odOffer/odWon/odLost,
// with the shared Options and Advisor parts). Today's maOffer/maChoose/odOffer/odChoose and the
// new modal() run against the build before the port (legacy/index.v10.html) in the same jsdom
// realm: same pop-up markup (React's #mboxR wrapper unwrapped) and same state afterwards.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildOracle, clashPrelude } from './oracle-build';
import * as ENGINE from '../../src/engine';
import type { LegacyHelpers } from '../../src/store/bridge';
import { mulberry32, pick } from '../../src/engine/rng';

const GAME = new URL('../../src/legacy/game/', import.meta.url);
const file = (f: string) => readFileSync(new URL(f, GAME), 'utf8');
function fnSource(src: string, name: string): string {
  const a = src.indexOf(`function ${name}(`);
  if (a < 0) throw new Error(name);
  let i = src.indexOf('{', a), depth = 0;
  for (; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}' && --depth === 0) break; }
  return src.slice(a, i + 1);
}
const NEW_SRC = [fnSource(file('08-modal.js'), 'modal'), ...['maOffer', 'maChoose'].map((n) => fnSource(file('15-ma.js'), n)), ...['odOffer', 'odChoose'].map((n) => fnSource(file('16-od-bank-credit.js'), n))].join('\n');
type Side = Record<'maOffer' | 'maChoose' | 'odOffer' | 'odChoose', (...a: any[]) => any>;

describe('MA and OD pop-ups match the v10 build', async () => {
  const L = await buildOracle('v10');
  const W = L.ev<any>('window');
  // react-dom's client needs a window: give it the oracle's, then load the React modules
  Object.assign(globalThis, { window: W, document: W.document });
  const UI = await import('../../src/ui/modals');
  const { provide, useLegacy } = await import('../../src/store/bridge');
  W.__E = ENGINE; W.__UI = UI;
  provide({ mode: () => L.ev('mode()'), probeShown: (k: string) => L.ev<(k: string) => boolean>('(k)=>!!probeBtn(k)')(k) } as unknown as LegacyHelpers);
  const NEW = L.ev<Side>(`(()=>{const ENGINE=window.__E,UI=window.__UI;${clashPrelude(Object.keys(ENGINE))}\n\n${NEW_SRC}\n;return {maOffer,maChoose,odOffer,odChoose}})()`);
  const OLD = L.ev<Side>('({maOffer,maChoose,odOffer,odChoose})');
  const box = () => {
    const d = L.ev<any>('document').createElement('div');
    d.innerHTML = L.ev<string>('document.getElementById("mbox").innerHTML');
    const r = d.querySelector('#mboxR'); if (r) r.replaceWith(...r.childNodes);
    // legacy templates had line breaks around block parts (option buttons are display:block,
    // advice is a div), where whitespace renders as nothing: drop whitespace-only text next to
    // a block element, nothing else
    const block = (n: any) => n?.nodeType === 1 && n.matches('.opt,div,p,h2,h3,table');
    for (const t of [...d.childNodes] as any[]) {
      if (t.nodeType === 3 && !t.textContent.trim() && (block(t.nextSibling) || block(t.previousSibling))) t.remove();
    }
    return d.innerHTML as string;
  };
  const run = (side: Side, s: any, seed: number, f: (x: Side) => void) => {
    L.setS(JSON.parse(JSON.stringify(s))); useLegacy.setState({ s: L.getS() });
    L.ev('document.getElementById("modal").classList.remove("open");document.getElementById("mbox").innerHTML=""');
    L.seed(seed); f(side);
    return { html: box(), S: JSON.parse(JSON.stringify(L.getS())) };
  };
  const base = L.getS();
  const r = mulberry32(48);
  const states = Array.from({ length: 60 }, (_, i) => {
    const s = JSON.parse(JSON.stringify(base));
    s.month = 1 + Math.floor(r() * 12); s.ap = pick(r, [0, 3]); s.cash = 900000;
    s.profile = { name: 'ParityCo', color: '#e0001b', office: 'cowork', ceo: pick(r, ['dev', 'fin', 'sales']), fund: 'save', len: 0, focus: 'gov', mode: pick(r, ['guided', 'real', 'blind']) };
    s.plans = [{ strat: 'diff', gm: 40, rev: 400000, swot: {}, v: 1, m: 1 }];
    s.deals = [{ id: 'clinic', stage: 'won', price: 300000 + Math.floor(r() * 9) * 100000, maOffer: true, proj: { q: Math.floor(r() * 100), done: 10, effort: 10 } }];
    s.rep = s.rep || {}; s.bonds = 0; s.seed = i;
    return s;
  });

  it('offer pop-ups', () => {
    for (const s of states) {
      for (const f of [(x: Side) => x.maOffer('clinic'), (x: Side) => x.odOffer()]) {
        expect(run(NEW, s, 1, f)).toEqual(run(OLD, s, 1, f));
      }
    }
  });

  it('every answer and its result pop-up', () => {
    let n = 0;
    for (const [i, s] of states.entries()) {
      for (const [f, v] of [['maChoose', 'basic'], ['maChoose', 'sla'], ['maChoose', 'none'], ['odChoose', 'fd'], ['odChoose', 'tcg']] as const) {
        const a = run(NEW, s, i, (x) => x[f](v)), b = run(OLD, s, i, (x) => x[f](v));
        expect(a, `${f} ${v} #${i}`).toEqual(b);
        if (a.html.includes('ptitle')) n++;
      }
    }
    expect(n).toBeGreaterThan(50); // result pop-ups were really drawn
  });
});
