// Reading the TOR and the e-Bidding form are React views now (src/ui/modals.tsx tor, bidPrep).
// Today's readTor / bidPrep / bid with the new modal() run against the build before the port
// (legacy/index.v10.html) in the same jsdom realm: same pop-ups, same live hint while the player
// changes the way of bidding and the price, same state after bidding, and no React errors.
import { describe, expect, it } from 'vitest';
import { buildOracle, clashPrelude, fnSource, reactInRealm } from './oracle-build';
import * as ENGINE from '../../src/engine';
import { mulberry32, pick, type Rng } from '../../src/engine/rng';

const G = '11-government.js';
const NEW_SRC = [fnSource('08-modal.js', 'modal'), fnSource(G, 'readTor'), fnSource(G, 'bidPrep'), fnSource(G, 'bid'), 'const smeGov=p=>ENGINE.smeGpAllowed(govYear(),p);'].join('\n');
const NAMES = ['readTor', 'bidPrep', 'bid'] as const;
type Side = Record<(typeof NAMES)[number], (...a: any[]) => any>;
const ROLES = ['Project Manager (PM)', 'System Analyst (SA)', 'Junior Developer', 'Senior Developer', 'UX/UI Designer'];
const TOR = ['req', 'crit', 'ref', 'pay', 'fine', 'bond', 'mig'];

function company(r: Rng, base: any) {
  const s = JSON.parse(JSON.stringify(base));
  const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  s.month = ri(1, 30); s.cash = ri(-100000, 3000000); s.ap = ri(1, 6);
  s.profile = { name: 'ParityCo', color: '#e0001b', office: 'cowork', ceo: 'dev', fund: 'save', len: 0, focus: pick(r, ['gov', 'priv', 'st']), mode: pick(r, ['guided', 'real', 'blind']) };
  s.plans = [{ strat: 'diff', gm: 40, rev: 400000, swot: {}, v: 1, m: 1 }];
  s.team = Array.from({ length: ri(1, 6) }, (_, i) => ({ id: 'p' + i, n: 'คน' + i, r: pick(r, ROLES), k: ri(1, 5), s: ri(20, 90) * 1000, m: ri(30, 95), tr: '', h: 1, tm: 3, as: '' }));
  s.govRef = pick(r, [0, 0, 500000, 1500000]);
  s.hist = Array.from({ length: ri(0, 14) }, () => ({ rev: ri(0, 8) * 100000 }));
  s.deals = [{ id: 'gov', stage: pick(r, ['tor', 'prep']), price: 0, facts: TOR.filter(() => r() < 0.4), qs: [], meet: 0 }];
  if (r() < 0.4) s.deals.push({ id: 'district', stage: 'won', wonM: s.month, price: ri(5, 30) * 100000, facts: [] });
  if (r() < 0.2) s.blk = { until: s.month + 2 };
  s.brokerSeen = r() < 0.5 ? 1 : 0;
  return s;
}

describe('TOR and e-Bidding pop-ups match the v10 build', async () => {
  const L = await buildOracle('v10');
  const realm = await reactInRealm(L);
  Object.assign(L.ev('window'), { __E: ENGINE });
  const NEW = L.ev<Side>(`(()=>{const ENGINE=window.__E,UI=window.__UI;${clashPrelude(Object.keys(ENGINE))}\n\n${NEW_SRC}\n;return {${NAMES.join(',')}}})()`);
  const OLD = L.ev<Side>(`({${NAMES.join(',')}})`);
  // set a form field the way a player does: React tracks values, so go through the prototype setter
  const set = L.ev<(id: string, v: string) => void>(`(id,v)=>{const e=document.getElementById(id),P=Object.getPrototypeOf(e);Object.getOwnPropertyDescriptor(P,'value').set.call(e,v);
    e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}`);
  const run = (side: Side, s: any, seed: number, f: (x: Side) => any) => {
    L.setS(JSON.parse(JSON.stringify(s))); realm.sync();
    L.ev('document.getElementById("modal").classList.remove("open");document.getElementById("mbox").innerHTML=""');
    L.seed(seed); const out = f(side);
    expect(realm.errors).toEqual([]);
    return { out, html: realm.mbox(), S: JSON.parse(JSON.stringify(L.getS())) };
  };
  // the SME line follows the SME-GP rules of 1 Oct 2026 now (review 2026-12-22 H3)
  const noSme = (h: string) => h.replace(/สถานะ SME: [^]*? · ข้อเสนอเทคนิค/, 'สถานะ SME · ข้อเสนอเทคนิค');
  // new notes: price above the budget, working capital, when the bond comes back (LG-08, LG-09, LG-20), our own technical score (audit 2026-12-24 SG-06)
  const noNew = (h: string) => noSme(h).replace(/<p[^>]*id="g(Over|Cash|Time|Jv|Tech)"[^>]*>.*?<\/p>/g, '').replace(/<option value="jv">.*?<\/option>/, '').replace(' และได้คืนหลังส่งมอบ 12 เดือน', '');
  const base = L.getS();
  const r = mulberry32(54);
  const states = Array.from({ length: 50 }, () => company(r, base));

  it('reading the TOR', () => {
    for (const [i, s0] of states.entries()) {
      // hidden work can be found on the first reading now (audit 2026-12-24 SG-14; tests/engine/audit-low.test.ts)
      const s = { ...s0, deals: s0.deals.map((d: any) => (d.id === 'gov' ? { ...d, facts: [...new Set([...d.facts, 'mig'])] } : d)) };
      const a = run(OLD, s, i, (x) => x.readTor('gov')), b = run(NEW, s, i, (x) => x.readTor('gov'));
      const note = /<p class="note">เกมนับเวลาเป็นเดือนเต็ม[^<]*<\/p>/; // LG-27
      if (a.html !== '') expect(note.test(b.html), `tor ${i}`).toBe(a.html.includes('อ่าน TOR'));
      expect({ ...b, html: b.html.replace(note, '') }, `tor ${i}`).toEqual(a);
    }
  }, 60_000); // ~100 legacy renders: too slow for the 5 s default under load

  it('the bid form, its live hint, then bidding', () => {
    let shown = 0;
    const w0 = L.ev<number>('CLIENTS.gov.w');
    for (const [i, s] of states.entries()) {
      const w = pick(r, [0.5, 0.7, 1]), way = 'self', price = String(pick(r, [50000, 1800000, 2200000, 2600000]));
      const q = pick(r, ['0', '1']), why = pick(r, ['', 'สั้น', 'ร่วมค้าเพื่อผ่านคุณสมบัติ ราคาต่ำกว่างบ 8% ยังมีกำไร']);
      L.ev(`CLIENTS.gov.w=${w}`);
      const f = (x: Side) => {
        x.bidPrep('gov');
        if (!L.ev('document.getElementById("gWay")')) return [realm.mbox()];
        // a joint venture shares money and work differently now (LG-09, LG-28; money-rules.test.ts)
        const out: string[] = [];
        set('gWay', way); out.push(realm.mbox());
        set('gPrice', price); out.push(realm.mbox());
        set('gQ', q); set('gWhy', why);
        x.bid('gov');
        return out;
      };
      const a = run(OLD, s, i, f), b = run(NEW, s, i, f), n = a.out.length;
      if (b.out.some((h: string) => h.includes('id="gStand"'))) continue; // not sound enough to bid alone (audit 2026-12-24 SG-17)
      expect(b.out.map(noNew), `form ${i}`).toEqual(a.out.map(noNew));
      if (b.out.length > 1) expect(b.out[0]).toContain('SME-GP 10%');
      a.out = b.out = [];
      a.html = noNew(a.html); b.html = noNew(b.html); // still open when there was too little time to bid
      // the profit in the review is before VAT and on direct cost, like the form (audit 2026-12-24 SG-10)
      for (const o of [a, b]) { if (o.html.includes('สะท้อนการตัดสินใจ')) o.html = ''; delete o.S.comp; delete o.S.dlog; for (const d of o.S.deals) if (d.bidEval) d.bidEval = 1; }
      expect(b, `bid ${i}`).toEqual(a);
      if (n > 1) shown++;
    }
    L.ev(`CLIENTS.gov.w=${w0}`);
    expect(shown).toBeGreaterThan(20);
  }, 60_000);

  it('the review of a self bid counts the same references as the form (review 2026-12-22 H1)', () => {
    const s = JSON.parse(JSON.stringify(states[0]));
    // the reference comes from delivered corporate work: S.govRef alone would say "no reference"
    Object.assign(s, { month: 10, ap: 6, cash: 9_000_000, govRef: 0, port: [{ id: 'old', v: 5_000_000, m: 5, ok: true, trust: true, seg: 'corp', q: 80 }] });
    s.profile.mode = 'guided';
    delete s.blk;
    s.deals = [{ id: 'gov', stage: 'prep', price: 0, facts: [...TOR], qs: [], meet: 0 }];
    const risk = (x: Side) => run(x, s, 1, (y) => { y.bidPrep('gov'); set('gWay', 'self'); set('gPrice', '2000000'); set('gWhy', 'x'); y.bid('gov'); }).S.dlog[0].dims[3];
    expect(risk(OLD)[1]).toBeLessThan(2);
    expect(risk(NEW)[1]).toBe(2);
    expect(risk(NEW)[2]).toContain('ใช้ผลงานรัฐของบริษัทยื่นเอง');
  });
});
