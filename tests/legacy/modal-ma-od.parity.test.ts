// MA and OD pop-ups are React now (src/ui/modals.tsx: maOffer/maWon/maLost, odOffer/odWon/odLost,
// with the shared Options and Advisor parts). Today's maOffer/maChoose/odOffer/odChoose and the
// new modal() run against the build before the port (legacy/index.v10.html) in the same jsdom
// realm: same pop-up markup (React's #mboxR wrapper unwrapped) and same state afterwards.
import { describe, expect, it } from 'vitest';
import { buildOracle, clashPrelude, fnSource, reactInRealm } from './oracle-build';
import * as ENGINE from '../../src/engine';
import { mulberry32, pick } from '../../src/engine/rng';

const NEW_SRC = [fnSource('08-modal.js', 'modal'), fnSource('15-ma.js', 'maOffer'), fnSource('15-ma.js', 'maChoose'), fnSource('16-od-bank-credit.js', 'odOffer'), fnSource('16-od-bank-credit.js', 'odChoose')].join('\n');
type Side = Record<'maOffer' | 'maChoose' | 'odOffer' | 'odChoose', (...a: any[]) => any>;

describe('MA and OD pop-ups match the v10 build', async () => {
  const L = await buildOracle('v10');
  const { sync, mbox: box, errors } = await reactInRealm(L);
  (L.ev('window') as any).__E = ENGINE;
  const NEW = L.ev<Side>(`(()=>{const ENGINE=window.__E,UI=window.__UI;${clashPrelude(Object.keys(ENGINE))}\n\n${NEW_SRC}\n;return {maOffer,maChoose,odOffer,odChoose}})()`);
  const OLD = L.ev<Side>('({maOffer,maChoose,odOffer,odChoose})');
  // a fixed deposit covers its own amount only (audit 2026-12-24 FN-15; tests/engine/audit-law.test.ts)
  const noFd = (h: string) => h.replace(/ได้วงเงิน[^<]*(เงินสดหายไปทันที)[^<]*/g, '$1');
  const noLim = ({ odLim, log, ...S }: any) => { void odLim; return { ...S, log: (log ?? []).map((x: any) => (JSON.stringify(x).includes('เปิด OD') ? 'od' : x)) }; };
  // care follows the size of the system now, and the offer shows what it costs (audit 2026-12-25 PH2-05; tests/engine/audit2-balance.test.ts)
  const noPts = (h: string) => h.replace(/กันคน [\d.]+ แต้มงาน.*?(?=<|มี DevOps)/g, 'กันคน ');
  const run = (side: Side, s: any, seed: number, f: (x: Side) => void) => {
    L.setS(JSON.parse(JSON.stringify(s))); sync();
    L.ev('document.getElementById("modal").classList.remove("open");document.getElementById("mbox").innerHTML=""');
    L.seed(seed); f(side);
    expect(errors).toEqual([]);
    return { html: noPts(noFd(box())), S: noLim(JSON.parse(JSON.stringify(L.getS()))) };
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
  }, 60_000); // hundreds of legacy calls: too slow for the 5 s default under load

  it('offer pop-ups', () => {
    for (const s of states) {
      for (const f of [(x: Side) => x.maOffer('clinic'), (x: Side) => x.odOffer()]) {
        expect(run(NEW, s, 1, f)).toEqual(run(OLD, s, 1, f));
      }
    }
  }, 60_000); // hundreds of legacy calls: too slow for the 5 s default under load

  it('every answer and its result pop-up', () => {
    let n = 0;
    for (const [i, s] of states.entries()) {
      for (const [f, v] of [['maChoose', 'basic'], ['maChoose', 'sla'], ['maChoose', 'none'], ['odChoose', 'fd'], ['odChoose', 'tcg']] as const) {
        const a = run(NEW, s, i, (x) => x[f](v)), b = run(OLD, s, i, (x) => x[f](v));
        // 12 payments as sold, v10 paid 13 (audit 2026-12-24 FN-03)
        for (const d of b.S.ma ?? []) if (d.until === s.month + 12) d.until--;
        for (const x of [a, b]) for (const d of x.S.ma ?? []) delete d.pts;
        expect(a, `${f} ${v} #${i}`).toEqual(b);
        if (a.html.includes('ptitle')) n++;
      }
    }
    expect(n).toBeGreaterThan(50); // result pop-ups were really drawn
  }, 60_000); // hundreds of legacy calls: too slow for the 5 s default under load
});
