// The month-end summary is a React view now (src/ui/modals.tsx month, e-Bidding results from
// src/ui/GovResult.tsx). Today's endMonth / govResult with the new modal() run against the build
// before the port (legacy/index.v10.html) in the same jsdom realm on random companies, several
// months in a row: same summary, same state (including the e-GP mail text), and no React errors.
import { describe, expect, it } from 'vitest';
import { buildOracle, clashPrelude, fnSource, reactInRealm } from './oracle-build';
import * as ENGINE from '../../src/engine';
import { mulberry32, pick, type Rng } from '../../src/engine/rng';
import { renderToStaticMarkup } from 'react-dom/server';
import { GovResults, govText } from '../../src/ui/GovResult';

const NEW_SRC = [fnSource('08-modal.js', 'modal'), fnSource('23-month-end.js', 'endMonth'), fnSource('11-government.js', 'govResult')].join('\n');
type Side = { endMonth: () => void; govResult: (d: any, lines: [string, number][]) => any };
const ROLES = ['Project Manager (PM)', 'System Analyst (SA)', 'Business Analyst (BA)', 'Junior Developer', 'Senior Developer', 'QA Engineer', 'UX/UI Designer'];
const PRIV = ['clinic', 'factory', 'startup', 'district'];

function company(r: Rng, base: any) {
  const s = JSON.parse(JSON.stringify(base));
  const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  s.month = ri(1, 30); s.cash = ri(-300000, 3000000); s.ap = ri(0, 6);
  s.profile = { name: 'ParityCo', color: '#e0001b', office: 'cowork', ceo: 'dev', fund: 'save', len: pick(r, [0, 12, 36]), focus: pick(r, ['priv', 'priv', 'st']), mode: pick(r, ['guided', 'real', 'blind']) };
  s.plans = [{ strat: 'diff', gm: 40, rev: 400000, swot: {}, v: 1, m: 1 }];
  s.team = Array.from({ length: ri(1, 7) }, (_, i) => ({ id: 'p' + i, n: 'คน' + i, r: pick(r, ROLES), k: ri(1, 5), s: ri(20, 90) * 1000, m: ri(30, 95), tr: '', h: 1, tm: 3, as: '' }));
  for (const p of s.team) if (p.r === 'Junior Developer') p.k = Math.min(p.k, 2); // no beginner's bonus for a skilled Junior (audit 2026-12-24 PH-03)
  s.govRef = pick(r, [0, 1500000, 1500000]); // self bids only: joint ventures share the work now (LG-28)
  s.deals = [];
  for (const id of PRIV) if (r() < 0.5) {
    const st = pick(r, ['lead', 'won']);
    s.deals.push({ id, stage: st, wonM: s.month - ri(0, 4), price: ri(3, 20) * 100000, facts: [], meet: 0, term: '30/40/30', proj: { done: ri(0, 30), effort: ri(20, 60), q: ri(40, 90), start: s.month - 1, planM: 3, ms: [], rec: 0 } });
    if (st === 'won') for (const p of s.team) if (r() < 0.4) p.as = id;
  }
  for (const d of s.deals) {
    // Rules changed on purpose (review 2026-12-22): private milestones (LG-09), the startup closing
    // down (LG-22) and change requests of agencies (LG-16) are tested in tests/engine/money-rules.test.ts
    if (d.stage === 'won') { d.proj.effort += 400; if (d.id === 'startup' || d.id === 'district') d.stage = 'lead'; }
  }
  for (const p of s.team) if (p.as === 'startup' || p.as === 'district') p.as = '';
  if (r() < 0.6) s.deals.push({ gcrEv: 1, id: 'gov', stage: 'bid', decide: s.month, way: pick(r, ['self', 'self']), price: pick(r, [1600000, 2000000, 2300000]), qual: ri(1, 1), /* SG2-06 */ facts: ['req', 'crit', 'ref', 'pay', 'fine', 'bond', 'mig'].filter(() => r() < 0.6), meet: 0 });
  if (r() < 0.1) s.blk = { until: s.month + 2 };
  s.evSeen = { resign: s.month + 5 }; // who resigns depends on the person now, with its own chance (audit 2026-12-24 PH-04)
  return s;
}

describe('month-end summary matches the v10 build', async () => {
  const L = await buildOracle('v10');
  const realm = await reactInRealm(L);
  // the tax desk (taxfile.ts) is new: without it the close still files and pays by itself, as v10 did;
  // the same goes for careers and reviews (careers.ts)
  Object.assign(L.ev('window'), { __E: { ...ENGINE, startTaxDesk: () => null, startCareers: () => null } });
  const NEW = L.ev<Side>(`(()=>{const ENGINE=window.__E,UI=window.__UI;${clashPrelude(Object.keys(ENGINE))}\n\n${NEW_SRC}\n;return {endMonth,govResult}})()`);
  const OLD = L.ev<Side>('({endMonth,govResult})');
  // v10 with today's longer list of names; names of people who did not join are free again (audit 2026-12-24 PH-14)
  { const names = L.ev<string[]>('NAMES'); names.splice(0, names.length, ...ENGINE.HR.names); }
  const base = L.getS();
  const r = mulberry32(55);
  const states = Array.from({ length: 30 }, () => company(r, base));

  it('three months in a row on random companies', () => {
    let gov = 0, fixed = 0, over = 0, bonds = 0, rested = 0;
    const HID = L.ev<number>('CLIENTS.gov.hid');
    for (const [i, s] of states.entries()) {
      const play = (x: Side) => {
        L.setS(JSON.parse(JSON.stringify(s))); realm.sync();
        L.ev('Date.now=()=>1767225600000;VIEW="title";CHAIN=false;CANDN=0');
        L.seed(i);
        const shown: string[] = [];
        for (let m = 0; m < 3 && !L.getS().over; m++) {
          delete L.getS().evSeen?.burnout; // v10 repeated it every month (audit 2026-12-24 PH-01)
          L.ev('document.getElementById("modal").classList.remove("open");document.getElementById("mbox").innerHTML=""');
          x.endMonth(); shown.push(realm.mbox());
          expect(realm.errors).toEqual([]);
        }
        return { shown, S: JSON.parse(JSON.stringify(L.getS())) };
      };
      const a0 = play(OLD), b = play(NEW);
      // Fixes a bug, not in the review: the note about the unread TOR annex showed a literal
      // "${c.hid}" (in the summary and the e-GP mail) instead of the extra work points
      const raw = JSON.stringify(a0), a = JSON.parse(raw.replaceAll('${c.hid}', String(HID)));
      if (raw.includes('${c.hid}')) fixed++;
      // the news that the company is bankrupt moved from the foot of the summary to its top (review 2026-12-22 U13)
      const noOver = (h: string) => h.replace(/<p class="bad big">เกมจบ[^<]*<\/p><p>[^<]*<\/p>/, '').replace(/>(ดูผล|ดูสรุปจบเกม)</, '>ดูผล<');
      // bonds paid and returned have their own line now (review 2026-12-22 LG-23; money: money-rules.test.ts)
      const noBond = (h: string) => h.replace(/<tr><td>(ได้หลักประกันซองคืน|วางหลักประกันสัญญา 5%)[^]*?<\/tr>/g, () => { bonds++; return ''; });
      for (const h of b.shown.filter((x) => x.includes('เกมจบ'))) { over++; expect(h.indexOf('เกมจบ')).toBeLessThan(h.indexOf('<table')); }
      // the CFO looks ahead from the new month now; v10 counted the month just closed twice (audit 2026-12-24 FN-01)
      const noCfo = (h: string) => h.replace(/<tr><td>CFO เตือน[^]*?<\/tr>/g, '');
      expect(b.shown.map(noBond).map(noOver).map(noCfo), `summary ${i}`).toEqual(a.shown.map(noOver).map(noCfo));
      delete b.S.dom; for (const d of b.S.deals) { delete d.dk; delete d.dx; delete d.da; } // business domain files are new (tests/engine/domain.test.ts)
      // the team is asked about after the month turned, so an average close to 50 can recover first (audit 2026-12-24 PH-01)
      if (a.S.event?.k === 'burnout' && b.S.event?.k !== 'burnout') { rested++; continue; }
      // the CFO warning also sends a mail and counts the month: see noCfo
      for (const S of [a.S, b.S]) {
        S.mail = (S.mail ?? []).filter((x: { from: string }) => x.from !== 'CFO').map((x: object) => ({ ...x, id: '' }));
        for (const k of ['cards', 'unread', 'queue', 'chist']) if (S[k]) S[k] = S[k].filter((x: string) => x !== 'scenario');
        delete S.fneg; delete S.mailN;
        if (S.team.length <= 4) delete S.outc?.ops; // a small team fully booked is no waste (audit 2026-12-24 PH-20)
        delete S.used; for (const c of S.market) c.n = ''; delete S.evSeen; // a worn-out team is remembered for 3 months now (audit 2026-12-24 PH-01)
      }
      expect(b.S, `state ${i}`).toEqual(a.S);
      if (a.shown.some((h: string) => h.includes('e-Bidding') || h.includes('คะแนนคุณ') || h.includes('ไม่ผ่าน'))) gov++;
    }
    expect(rested).toBeLessThan(4);
    expect(gov).toBeGreaterThan(5);
    expect(fixed).toBeGreaterThan(0);
    expect(over).toBeGreaterThan(0);
    expect(bonds).toBeGreaterThan(0);
  }, 120_000);

  it('each e-Bidding result: same text in the summary and the mail, same state', () => {
    const seen = new Set<string>();
    const w0 = L.ev<number>('CLIENTS.gov.w');
    // the SME-GP ceiling is 500M THB of contracts now, not the company's own revenue (review 2026-12-22 H3)
    const cap = (h: string) => h.replace('เพราะงานรัฐปีนี้รวมจะเกินรายได้ต่อปี', 'เพราะสัญญารัฐสะสมปีนี้จะเกิน 500 ล้านบาท');
    const html = (h: string) => { const d = L.ev<any>('document.createElement("div")'); d.innerHTML = h; return (d.innerHTML as string).replace(/&nbsp;/g, ' '); };
    for (let i = 0; i < 300; i++) {
      const s = company(r, base);
      s.deals = [{ id: 'gov', stage: 'bid', decide: s.month, way: pick(r, ['self', 'self']), price: pick(r, [900000, 1600000, 2000000, 2300000]), qual: pick(r, [1, 1]), // a bid without the extra effort scores 6 less now (audit 2026-12-25 SG2-06)
        facts: ['req', 'crit', 'ref', 'pay', 'fine', 'bond', 'mig'].filter(() => i % 10 && r() < 0.6), meet: 0 }];
      s.hist = [{ rev: pick(r, [0, 500000, 5000000]) }];
      if (r() < 0.3) s.deals.push({ id: 'district', stage: 'won', wonM: s.month, price: 3000000, facts: [] });
      L.ev(`CLIENTS.gov.w=${pick(r, [0.5, 1, 1])}`);
      const run = (x: Side) => { L.setS(JSON.parse(JSON.stringify(s))); realm.sync(); L.ev('CANDN=0'); L.seed(i); const out = x.govResult(L.getS().deals[0], []); return { out, S: JSON.parse(JSON.stringify(L.getS())) }; };
      const a = run(OLD), b = run(NEW);
      expect(b.S, `state ${i}`).toEqual(a.S);
      const old = cap(String(a.out).replaceAll('${c.hid}', String(L.ev('CLIENTS.gov.hid')))); // the legacy bug fixed above
      expect(html(renderToStaticMarkup(GovResults({ rs: [b.out] }))), `html ${i}`).toBe(html(old));
      expect(govText([b.out]), `mail ${i}`).toBe(old.replace(/<br>/g, '\n').replace(/<[^>]+>/g, ''));
      seen.add(b.out.k + (b.out.smeMiss ? '+sme' : '') + (b.out.mig ? '+mig' : '') + (b.out.sme ? '+smewin' : ''));
    }
    L.ev(`CLIENTS.gov.w=${w0}`);
    expect([...seen].sort()).toEqual(expect.arrayContaining(['blk', 'noref', 'tech', 'lost', 'lost+sme', 'won', 'won+mig']));
  }, 60_000);

  it('a joint venture won gives our share of the price, the work and the bond (review 2026-12-22 LG-09, LG-28)', () => {
    let won = 0;
    for (let i = 0; i < 40 && !won; i++) {
      const s = company(r, base); delete s.blk;
      s.deals = [{ id: 'gov', stage: 'bid', decide: s.month, way: 'jv', price: 1_800_000, qual: 1, facts: ['req', 'crit', 'ref', 'pay', 'fine', 'bond', 'mig'], meet: 0 }];
      L.setS(s); realm.sync(); L.seed(i);
      const bonds = L.getS().bonds, g = NEW.govResult(L.getS().deals[0], []);
      if (g.k !== 'won') continue;
      const d = L.getS().deals[0] as any, k = ENGINE.JV_SHARE, c = L.ev<any>('CLIENTS.gov');
      expect(d.price).toBeCloseTo(1_800_000 * k, 6);
      expect(d.proj.effort).toBeCloseTo((c.eff + c.hid) * k, -1);
      expect(L.getS().bonds - bonds).toBeCloseTo(1_800_000 * k * 0.05, 6);
      won++;
    }
    expect(won).toBe(1);
  });
});
