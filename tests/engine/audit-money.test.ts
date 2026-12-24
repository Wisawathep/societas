// Rules fixed after the whole-game audit of 2026-12-24, round 1 (tax and money). Ids: FN, TX, R09.
import { describe, expect, it } from 'vitest';
import { adoptOwed, calendarItems, closeFilings, controlCode, forecast, fresh, funds, lockCash, newClose, openFilings, openOdDeposit, openReturns, outflow, payReturn, plannedCash,
  runProjects, setFiler, startTaxDesk, startupBust, submitReturn, taxYear, type Client, type Deal, type GameState } from '../../src/engine';

const person = (id: string, s = 50000, as = '') => ({ id, n: id, r: 'Senior Developer', s, k: 4, m: 80, tr: '', h: 0, as });
const co = (o: object = {}): GameState => ({ ...fresh(), month: 5, cash: 1_000_000, profile: { name: 'T', office: 'wfh', ceo: 'dev', fund: 'save' }, ...o }) as GameState;
const client: Client = { type: 'priv', name: 'ลูกค้า: ระบบ', who: 'คุณเอ', budget: 500000, pay: 1 } as never;

describe('tax desk', () => {
  it('PND.50 is worked out in whole baht and can be paid at the bank (TX-01)', () => {
    const hist = Array.from({ length: 12 }, (_, i) => ({ m: i + 1, cash: 0, rev: 467289.7196, cost: 200000, cin: 0, dc: 0 }));
    const s = co({ month: 12, hist, whtCredit: 56074.766355 });
    startTaxDesk(s);
    taxYear(s, newClose(s), false);
    const due = s.citDue as { a: number; m: number };
    expect(Number.isInteger(due.a)).toBe(true);
    const f = s.cit50 as { tax: number; wht: number; p51: number };
    expect(due.a).toBe(f.tax - f.wht - f.p51); // the boxes of the form add up
    s.month = 16; openFilings(s); s.month = 17;
    const r = openReturns(s).find((x) => x.k === 'pnd50')!;
    submitReturn(s, r.id, r.f);
    expect(payReturn(s, r.id, { agency: 'rd', code: controlCode(r), amount: due.a })).toBeNull();
  });

  it('a return saved with a fraction can be paid after loading (TX-01)', () => {
    const s = co({ month: 17 }), d = startTaxDesk(s);
    d.list.push({ id: 't1', k: 'pnd50', m: 16, due: 17, amt: 128373.2336, f: { tax: 128373 }, st: 'filed', late: 0, code: controlCode({ id: 't1', k: 'pnd50', m: 16 }) });
    adoptOwed(s);
    expect(payReturn(s, 't1', { agency: 'rd', code: controlCode(d.list[0]!), amount: 128373 })).toBeNull();
  });

  it.each([[8, 'pnd51', 'pnd51'], [17, 'citDue', 'pnd50']] as const)('hiring the accounting office in an old save in month %i pays what was owed (TX-02)', (month, key, form) => {
    const s = co({ month, vatPrev: 31500, [key]: { a: 95850, m: month } });
    setFiler(s, 'office');
    expect(openReturns(s).map((f) => [f.k, f.amt, f.due])).toEqual([['pp30', 31500, month], [form, 95850, month]]);
    const cash = s.cash;
    closeFilings(s, newClose(s));
    expect([cash - s.cash, s.vatPrev, s[key], openReturns(s).length]).toEqual([31500 + 95850 + 5000, 0, null, 0]);
    adoptOwed(s); setFiler(s, 'self');
    expect(openReturns(s)).toEqual([]); // never twice
  });
});

describe('cash', () => {
  it('money that is not there cannot be locked away (FN-05, R09)', () => {
    const s = co({ cash: 50000 });
    expect([lockCash(s, 295000), openOdDeposit(s), s.cash, s.bonds, s.od]).toEqual([false, false, 50000, 0, false]);
    const t = co({ cash: 50000, od: true, odUsed: 100000 });
    expect([funds(t), lockCash(t, 295000), t.cash, t.odUsed, t.bonds]).toEqual([450000, true, 0, 345000, 295000]);
    const u = co({ cash: 260000 });
    expect([openOdDeposit(u), u.cash, u.odCollat]).toEqual([true, 10000, 250000]);
  });

  it('a subcontract pays only for the people who are still there (FN-10)', () => {
    const run = (team: object[]) => { const s = co({ team, sub: { until: 7, fee: 120000, ids: ['a', 'b'] } }), c = newClose(s); calendarItems(s, c, 0); return [c.rev, !!s.sub]; };
    expect(run([person('a', 50000, 'sales'), person('b', 50000, 'sales')])).toEqual([120000, true]);
    expect(run([person('a', 50000, 'sales')])).toEqual([60000, true]);
    expect(run([])).toEqual([0, false]);
  });

  it('the forecast knows committed costs, the accounting office and the end of the family loan (FN-08, TX-04)', () => {
    const base = co({ team: [person('a')] }), end = (s: GameState) => forecast(s, 6, [], plannedCash(s, 6, () => 0)).at(-1)!.end, diff = (o: object) => { const s = co({ team: [person('a')], ...o }); return Math.round(end(s) - end(base)); };
    expect(diff({ growth: { k: 'pdev', m: 5 } })).toBe(-480000);
    expect(diff({ freeUsed: true })).toBeLessThanOrEqual(-60000 + 3000);
    expect(diff({ loan: 45000 })).toBe(-45000);
    const o = co({ team: [person('a')] }), before = outflow(o);
    startTaxDesk(o).by = 'office';
    expect(outflow(o) - before).toBe(5000);
    expect(diff({ sub: { until: 7, fee: 100000, ids: ['a'] } })).toBe(291000);
  });

  it('a startup that closes after its contract was stopped is not written off again (FN-02)', () => {
    const d = { id: 'startup', stage: 'won', price: 500000, term: '30/40/30', wonM: 1, bust: true, termd: 1, proj: { done: 40, effort: 40, q: 70, rec: 225000 } };
    const s = co({ deals: [d], pend: [] });
    startupBust(s, { rng: () => 0, client: () => client }, []);
    expect(s.pend).toEqual([]);
  });
});

describe('projects', () => {
  const env = (rng: () => number) => ({ rng, client: () => client, projName: () => 'งาน', dirOn: () => false, repAdj: () => {}, portAdd: () => {}, outc: () => {}, learn: () => {} }) as never;
  const setup = (o: Partial<Deal> = {}) => {
    const d = { id: 'x', stage: 'won', price: 500000, term: '50/50', wonM: 1, ko: { acc: 0 }, facts: [], ...o, proj: { done: 29, effort: 30, q: 60, start: 1, planM: 9, bc: 200000, ms: [0], cost: 0, ...(o.proj ?? {}) } } as Deal;
    return { d, s: co({ deals: [d], team: [person('a', 50000, 'x')] }) };
  };
  it('a failed acceptance test holds the invoice and the revenue until the rework is done (FN-11)', () => {
    const { d, s } = setup(), c = newClose(s);
    runProjects(s, c, env(() => 0.999));
    expect([d.proj!.effort, s.recv.length, d.doneM]).toEqual([36, 0, undefined]);
    expect(Math.round(c.rev)).toBe(Math.round((500000 * d.proj!.done) / 36));
    for (let i = 0; i < 6 && !d.doneM; i++) { s.month++; runProjects(s, newClose(s), env(() => 0.999)); }
    expect([s.recv.length, Math.round(d.proj!.rec!), d.proj!.effort]).toEqual([1, 500000, 36]);
  });
  it('the real margin counts change-request income (FN-12)', () => {
    const { d, s } = setup({ crV: 100000, proj: { cost: 350000 } as never });
    runProjects(s, newClose(s), env(() => 0));
    expect(d.actGM).toBeCloseTo((600000 - d.proj!.cost!) / 600000, 6);
  });
});
