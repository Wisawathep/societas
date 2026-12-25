// Month-end finance parity: for each month, take the legacy game's state, run the ported
// finance close on a copy, run the legacy endMonth on the original, and compare every
// finance field. States have no active projects (ported in step 3), so the legacy project
// block is a no-op and the remaining differences can only come from the finance port.
import { describe, expect, it } from 'vitest';
import { legacy } from './oracle';
import { closeFinance, forecast, burn, monthlyCosts, outflow, type HistRow } from '../../src/engine/finance';
import { fresh, type GameState } from '../../src/engine/state';
import { mulberry32, type Rng } from '../../src/engine/rng';

const L = legacy();
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

const FIELDS = ['cash', 'vatPrev', 'vatIn', 'vatDue', 'whtCredit', 'whtUsed', 'odUsed', 'loan', 'citDue', 'pnd51', 'citRef', 'p51Paid', 'fin', 'years', 'over', 'broke', 'recv', 'annual', 'otM', 'grown', 'sub'] as const;
const pickFin = (s: any) => {
  const o: Record<string, unknown> = {};
  for (const k of FIELDS) o[k] = s[k] ?? null;
  o.cash = Math.round(s.cash * 100) / 100;
  o.fin = Object.fromEntries(Object.entries(s.fin).map(([k, v]) => [k, Math.round((v as number) * 100) / 100]));
  o.hist = (s.hist as HistRow[]).map(({ lg: _lg, ...h }) => h);
  o.team = s.team.map((p: any) => ({ id: p.id, k: p.k, tp: p.tp ?? 0, train: p.as === 'train' }));
  o.inv = (s.inv ?? []).map((v: any) => ({ no: v.no, st: v.st, pm: v.pm ?? null }));
  return clone(o);
};

const person = (i: number, s: number, as: string, k = 3) => ({ id: 'p' + i, n: 'คน' + i, r: i === 0 ? 'DevOps Engineer' : 'Junior Developer', k, s, m: 70, as, tr: '', h: 0, tm: 6 });

function start(opts: { office: string; ceo: string; cash: number; od: boolean; loan: number; len: number }): GameState {
  const s = fresh();
  s.profile = { name: 'ParityCo', color: '#e0001b', office: opts.office, ceo: opts.ceo, fund: opts.loan ? 'loan' : 'save', len: opts.len, focus: 'gov' };
  (s as any).plans = [{ strat: 'diff', gm: 40, rev: 400000, swot: {}, v: 1, m: 1 }];
  s.cash = opts.cash; s.od = opts.od; s.loan = opts.loan;
  // a won startup deal (no project) so startup receivables can go bad from month 20
  s.deals = [{ id: 'startup', stage: 'won', wonM: 1, term: '50/50', evented: true, facts: [], qs: [], price: 0 }];
  s.team = [person(0, 70000, ''), person(1, 45000, 'sales'), person(2, 30000, 'train', 2), person(3, 26000, '')] as never;
  return s;
}

/** Per-month inputs that make every finance branch happen over a few years. */
function inject(s: any, r: Rng, sub = true, shock = 2_500_000) {
  const m = s.month;
  if (r() < 0.7) {
    const base = Math.round(100000 + r() * 900000), id = r() < 0.15 ? 'startup' : 'clinic';
    // review logic.md L2 writes off a lost startup receivable incl. WHT; give those no WHT here so
    // legacy and engine agree (the WHT case: tests/engine/finance.test.ts)
    const w = id === 'startup' ? 0 : r() < 0.3 ? 0.01 : 0.03;
    s.recv.push({ id, l: 'งวดทดสอบ ' + m, a: base * (1 - w), v: base * 0.07, wht: base * w, m: m + Math.floor(r() * 3) });
  }
  // big one-off payments push OD scenarios into overdraft, then receivables pay it back
  if (s.od && r() < 0.2) s.cash -= Math.round(r() * shock);
  if (r() < 0.1) s.freeUsed = true;
  // subcontract income is booked as revenue, so some years make a profit and owe CIT
  if (sub && m === 3) s.sub = { fee: 450000, until: 30, ids: ['p3'] };
  if (r() < 0.2) for (const p of s.team) if (!p.as && r() < 0.5) p.as = 'train';
  if (m === 20) s.deals[0].bust = true;
}

const scenarios: { name: string; seed: number; sub?: boolean; shock?: number; min?: number; o: Parameters<typeof start>[0] }[] = [
  // no subcontract here: billing it next month (logic.md L3) changes when this OD is drawn
  { name: 'cowork, OD open, family loan, 36 months', seed: 7, sub: false, shock: 600_000, o: { office: 'cowork', ceo: 'fin', cash: 1_600_000, od: true, loan: 600000, len: 36 } },
  { name: 'own office, no OD, endless', seed: 21, o: { office: 'office', ceo: 'dev', cash: 2_500_000, od: false, loan: 0, len: 0 } },
  { name: 'work from home, OD, 12 months', seed: 99, o: { office: 'wfh', ceo: 'sales', cash: 1_000_000, od: true, loan: 0, len: 12 } },
  { name: 'thin cash living on OD until it runs out', seed: 5, sub: false, shock: 300_000, o: { office: 'wfh', ceo: 'fin', cash: 150_000, od: true, loan: 0, len: 36 } },
  { name: 'thin cash without OD goes bankrupt', seed: 3, sub: false, min: 1, o: { office: 'cowork', ceo: 'dev', cash: 150_000, od: false, loan: 0, len: 36 } },
];

describe('finance month close matches legacy endMonth', () => {
  for (const sc of scenarios) {
    it(sc.name, () => {
      L.seed(sc.seed);
      // review logic.md M6 changed input VAT for wfh and own-office rent on purpose; the month close
      // is compared on co-working, where the rule is unchanged (other offices: tests/engine/finance.test.ts)
      L.setS(clone(start({ ...sc.o, office: 'cowork' })));
      const r = mulberry32(sc.seed);
      let months = 0;
      for (let i = 0; i < 40; i++) {
        const S = L.getS();
        if (S.over) break;
        inject(S, r, sc.sub ?? true, sc.shock);
        S.deals = S.deals.filter((d: any) => d.id === 'startup');
        S.event = null; S.evPend = null; S.annual = false; S.annualPend = null;
        const pre = clone(S);
        // legacy syncV6 numbers receivables into invoices first; do the same on our copy
        const mine: GameState = clone(pre);
        L.endMonth();
        const post = L.getS();
        // review logic.md L3: subcontract income is now billed (VAT, WHT, paid next month) instead of
        // arriving as cash; apply that to the legacy result for the month being compared
        const sub = pre.sub as { fee: number; until: number } | null;
        if (sub && sub.until >= pre.month && !pre.over) {
          post.cash -= sub.fee; post.fin.cin -= sub.fee;
          const h = post.hist[post.hist.length - 1]; h.cin -= sub.fee; h.cash -= sub.fee;
          const y = post.years?.[post.years.length - 1]; if (y && pre.month % 12 === 0 && y.y === Math.ceil(pre.month / 12)) y.cash -= sub.fee;
          post.recv.push({ id: 'sub', l: 'ผู้รับเหมาหลัก: ค่างานช่วง', a: sub.fee * 0.97, v: sub.fee * 0.07, wht: sub.fee * 0.03, m: pre.month + 1 });
        }
        // invoices are created by syncV6 before the close (not finance); copy them across
        (mine as any).inv = clone(post.inv ?? []).map((v: any) => ({ ...v, st: 'open', pm: undefined }));
        (mine as any).recv = (mine as any).recv.map((x: any) => ({ ...x, no: (post.inv ?? []).find((v: any) => v.l === x.l && Math.round(x.a) === v.net)?.no ?? x.no }));
        for (const v of (mine as any).inv) { const was = (pre.inv ?? []).find((x: any) => x.no === v.no); if (was) Object.assign(v, { st: was.st, pm: was.pm }); }
        closeFinance(mine, sc.o.len);
        const a = pickFin(mine), b = pickFin(post);
        expect(a, `month ${pre.month}`).toEqual(b);
        months++;
      }
      expect(months).toBeGreaterThanOrEqual(sc.min ?? 10);
    });
  }

  it('burn and outflow match', () => {
    for (const sc of scenarios) {
      const s: any = start(sc.o);
      s.month = 13; s.vatPrev = 21000; s.recv = [{ id: 'clinic', l: 'x', a: 485000, v: 35000, wht: 15000, m: 13 }, { id: 'gov', l: 'y', a: 990000, v: 70000, wht: 10000, m: 15 }];
      s.ma = [{ id: 'clinic', fee: 20000, pts: 1, until: 16 }];
      L.setS(clone(s));
      expect(burn(s)).toBeCloseTo(L.burn(), 6);
      // the runway also counts courses, investments, AI tools and OD interest now (audit 2026-12-25 FN2-03)
      const extra = monthlyCosts(s).filter(([l]) => ['ค่าคอร์สฝึกอบรม', 'ดอกเบี้ย OD', 'ลงทุนสินค้า', 'สถาบันอบรม'].includes(l)).reduce((a, x) => a + x[1], 0);
      expect(outflow(s)).toBeCloseTo(L.outflow() + extra, 6);
      // the forecast now also counts e-WHT, input VAT and known tax/audit/OD payments (review
      // logic.md L4), so it is checked in tests/engine/finance.test.ts instead of against legacy
    }
  });
});
