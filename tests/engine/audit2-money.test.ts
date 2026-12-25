// Fixes of the second logic audit (2026-12-25), round 1: money for nothing, and money counted wrong.
import { describe, expect, it } from 'vitest';
import {
  AI_WORK, CFG, annualPay, baseEvent, baseText, bugHarm, burn, cashForecast, counterChance, drawEvent, forecast, fresh, investorOffer, gainExperience, monthlyCosts, newDefects,
  odGuarantee, outflow, payNow, pickLeaver, plannedCash, runProjects, xevTable, type Client, type Deal, type EventEnv, type GameState,
} from '../../src/engine';
import { mulberry32 } from '../../src/engine/rng';

const person = (id: string, o: object = {}) => ({ id, n: id, r: 'Senior Developer', s: 90000, k: 4, m: 80, tr: '', h: 0, as: '', ...o });
const co = (o: object = {}): GameState => ({ ...fresh(), month: 7, cash: 2_000_000, profile: { name: 'T', office: 'wfh', ceo: 'fin', fund: 'save' }, team: [person('a')], ma: [], ...o }) as unknown as GameState;
const C: Record<string, Client> = {
  clinic: { type: 'priv', name: 'คลินิก: ระบบ', who: 'คุณเอ', budget: 500000, pay: 1 } as never,
  factory: { type: 'priv', name: 'โรงงาน: ระบบ', who: 'คุณบี', budget: 900000, pay: 1 } as never,
};
const client = (id: string) => C[id]!;
const won = (id: string, o: Partial<Deal> = {}): Deal => ({ id, stage: 'won', price: 500000, term: '30/40/30', wonM: 6, ko: { acc: 1 }, facts: [], ...o, proj: { done: 0, effort: 60, q: 80, start: 6, planM: 9, rec: 0, ms: [], cost: 0, debt: 0, ...(o.proj ?? {}) } }) as Deal;
const costs: [string, number][] = [];
const env = (r = 0) => ({ rng: () => r, client, projName: (id: string) => id, money: String, rp() {}, repAdj() {}, xcost: (l: string, a: number) => { costs.push([l, a]); }, learn() {}, addRecv() {}, log() {}, dirOn: () => false, portAdd() {}, outc() {} }) as unknown as EventEnv & Parameters<typeof runProjects>[2];
const close = () => ({ lines: [] as [string, number][], rev: 0, cost: 0, cin: 0, dc: 0, cout: 0, learn: [] as string[] });
const hist = (n: number, rev: number, cost: number) => Array.from({ length: n }, (_, i) => ({ m: i + 1, cash: 0, rev, cost, cin: 0, dc: 0 }));

describe('the investor (FN2-01)', () => {
  it('puts in more money only for results, once a year, at a price that follows them', () => {
    const losing = co({ equity: 0.2, hist: hist(6, 100_000, 300_000) }), none = co({ equity: 0.2 });
    for (const s of [losing, none]) {
      const cash = s.cash;
      expect(baseText(s, 'investor', client)!.o!.map((o) => o[0])).toEqual(['honest', 'spin']);
      baseEvent(s, 'investor', 'raise', env()); expect([s.cash, s.equity]).toEqual([cash, 0.2]);
    }
    const good = co({ equity: 0.2, hist: hist(6, 500_000, 400_000) }), x = investorOffer(good, client);
    expect(x.ok).toBe(true);
    expect(x.share).toBeCloseTo(1e6 / (x.pre + 1e6), 9); expect(x.share).toBeLessThan(0.1);
    expect(baseText(good, 'investor', client)!.o!.some((o) => o[0] === 'raise')).toBe(true);
    baseEvent(good, 'investor', 'raise', env());
    expect(good.cash).toBe(3_000_000); expect(good.equity).toBeCloseTo(0.2 + 0.8 * x.share, 9);
    good.month += 6; expect(investorOffer(good, client)).toMatchObject({ ok: false, why: 'recent' });
    good.month += 6; expect(investorOffer(good, client).ok).toBe(true);
  });
  it('a loss is fine while the revenue grows, and the 5M capital line is named', () => {
    const s = co({ month: 12, equity: 0.2, hist: [...hist(6, 200_000, 400_000), ...hist(6, 300_000, 400_000)], capIn: 4_500_000 });
    expect(investorOffer(s, client).ok).toBe(true);
    expect(baseText(s, 'investor', client)!.o!.find((o) => o[0] === 'raise')![3]).toContain('SME');
  });
});

describe('underpaid people (PH2-01, PH2-07)', () => {
  it('far under the market, a happy person leaves too, and 20% more pay seldom keeps them', () => {
    const s = co({ team: [person('low', { s: 30_000 }), person('ok')] }), r = mulberry32(3); let n = 0;
    for (let i = 0; i < 3000; i++) if (pickLeaver(s, r)?.id === 'low') n++;
    expect(n / 3000).toBeGreaterThan(0.14); expect(n / 3000).toBeLessThan(0.22);
    expect(counterChance(s, s.team[0]!)).toBeLessThan(counterChance(s, s.team[1]!) * 0.6);
  });
  it('one month gives at most 3 points of experience', () => {
    const s = co({ team: [person('a', { r: 'Junior Developer', k: 2, wk: 7, xp: 0 }), person('b', { r: 'Junior Developer', k: 2, wk: 7, xp: 0, xpC: 7 })], deals: [] });
    gainExperience(s, { log() {} } as never);
    expect(s.team.every((p) => Number(p.xp) <= 3)).toBe(true); expect(s.team[1]!.xp).toBe(1);
  });
  it('a team of two loses people too', () => {
    const s = co({ team: [person('a'), person('b')], deals: [] });
    expect(xevTable(() => s, env()).resign!.c()).toBeTruthy();
  });
});

describe('unreviewed AI work (PH2-02)', () => {
  it('bugs past what a client expects cost quality, reputation and repair time', () => {
    expect(bugHarm(40, 3)).toEqual({ q: 0, rep: 3, pts: 1.75 });
    expect(bugHarm(40, 36)).toEqual({ q: 64, rep: 15, pts: 9 });
    const s = co({ team: [person('a', { as: 'clinic', k: 5 })], deals: [won('clinic', { proj: { done: 59, debt: 36 } as never })], recv: [], sched: {} });
    runProjects(s, close() as never, env(0.5));
    const d = s.deals[0] as unknown as Deal; expect(d.doneM).toBe(7); expect(d.proj!.q).toBeLessThan(50);
  });
  it('AI work read only by its author leaks more than work a colleague reviewed', () => {
    const d = won('clinic'), s = co({ team: [person('a', { as: 'clinic' }), person('b', { as: 'clinic' })], deals: [d] }), ai = { out: 10, made: 10, cap: 10, reviewed: 10, raw: 0, wait: 0 };
    const at = (ctl: number[]) => { d.proj!.ctl = ctl; return newDefects(s, d, 0, 0, ai, false); };
    expect(at([1, 1, 1])).toBeCloseTo(10 * AI_WORK.leak[1]! * 0.7, 9);
    expect(at([0, 0, 0]) / at([1, 1, 1])).toBeGreaterThan(3); expect(at([2, 2, 2])).toBeLessThan(at([1, 1, 1]));
  });
});

describe('Time & Material bills the client for work, not for mistakes (FN2-04, SG2-05)', () => {
  const share = (o: object, crs: object[] = []) => {
    const d = won('clinic', { type: 'tm', crs, proj: { done: 59, effort: 60, e0: 50, q: 100, ms: [0], ...o } as never } as never), s = co({ team: [person('a', { as: 'clinic', k: 5 })], deals: [d], recv: [], sched: {} });
    runProjects(s, close() as never, env(0.99)); return Number(d.crV ?? 0) / d.price;
  };
  it('subtracts rework and ignores a change request put off', () => {
    expect(share({})).toBeCloseTo(0.15, 9);
    expect(share({ rework: 6 })).toBeCloseTo(0.08, 9);
    expect(share({ rework: 10 })).toBe(0);
    expect(share({ rework: 6 }, [{ m: 6, v: 'later', e: 4 }])).toBeCloseTo(0.08, 9);
    expect(share({ rework: 4 }, [{ m: 6, v: 'free', e: 4 }])).toBeCloseTo(0.04, 9);
  });
  it('a failed acceptance test and absorbed estimate errors count as rework', () => {
    const d = won('clinic', { type: 'tm', ko: null, proj: { done: 29, effort: 60, e0: 60, q: 20 } as never }), s = co({ team: [person('a', { as: 'clinic', k: 5 })], deals: [d], recv: [], sched: {} });
    runProjects(s, close() as never, env(0.99)); expect(d.proj!.rework).toBe(12);
    xevTable(() => s, env()).estimate!.fx.absorb!({ k: 'estimate', t: 'clinic' }); expect(d.proj!.rework).toBe(26);
  });
});

describe('paying between month ends (FN2-05)', () => {
  it('draws the OD for what the cash does not cover', () => {
    const s = co({ cash: 100_000, od: true, odLim: 250_000 }); payNow(s, 'x', 180_000);
    expect([s.cash, s.odUsed, s.pend]).toEqual([0, 80_000, [['x', 180_000]]]);
    payNow(s, 'y', 200_000); expect([s.cash, s.odUsed]).toEqual([-30_000, 250_000]);
    payNow(s, 'z', 9_000, 1); expect(s.cash).toBe(-30_000);
  });
  it('gives no bonus the company cannot pay', () => {
    const s = co({ cash: 50_000 }); costs.length = 0;
    annualPay(s, 3, 1, (l, a) => costs.push([l, a]), () => {}); expect(costs).toEqual([]);
    s.cash = 5_000_000; annualPay(s, 3, 1, (l, a) => costs.push([l, a]), () => {}); expect(costs.length).toBe(1);
  });
});

describe('weekend work (EV2-02, PH2-13)', () => {
  it('is the late project without overtime, and only its people are paid', () => {
    const d = won('clinic', { proj: { done: 2, start: 3, planM: 4 } as never }), s = co({ team: [person('a', { as: 'clinic' }), person('b'), person('c', { as: 'factory' })], deals: [won('factory'), d] }), x = xevTable(() => s, env(0.99)).weekend!;
    expect(x.c() && x.t!()).toBe('clinic');
    costs.length = 0; x.fx.pay!({ k: 'weekend', t: 'clinic' }); expect(costs[0]![1]).toBe(10_800);
    x.fx.none!({ k: 'weekend', t: 'clinic' }); expect(s.team.map((p) => p.m)).toEqual([expect.any(Number), 80, 80]); expect(s.team[0]!.m).toBeLessThan(80);
    d.proj!.ot = true; expect(!!x.c()).toBe(false);
  });
});

describe('runway and cash forecast (FN2-02, FN2-03, PH2-12)', () => {
  it('the runway counts everything the dashboard lists', () => {
    const s = co({ odUsed: 100_000, od: true, team: [person('a', { as: 'train' }), person('b', { idp: { tr: 'tech', m: 7, pts: 0, course: true } }), person('c', { as: 'clinic' })], deals: [won('clinic', { proj: { ai: 2 } as never })] });
    expect(outflow(s)).toBeCloseTo(monthlyCosts(s).reduce((a, x) => a + x[1], 0), 6);
    expect(outflow(s) - burn(s)).toBeGreaterThan(8_000 + 5_000 + 4_000 + 1);
  });
  it('the forecast does not count a course twice', () => {
    const s = co({ team: [person('a', { as: 'train' })] }), end = (x: GameState) => forecast(x, 1, [], plannedCash(x, 1, () => 0))[0]!.end;
    expect(end({ ...s, team: [person('a')] } as never) - end(s)).toBeCloseTo(8_000, 6);
  });
  it('overtime, courses, directives and the yearly OD guarantee are planned', () => {
    const d = won('clinic', { proj: { ot: true } as never }), base = co({ team: [person('a', { as: 'clinic' })], deals: [d] }), at = (o: object, i = 0) => plannedCash({ ...base, ...o } as GameState, 6, () => 0).filter((x) => x.m === 7 + i).reduce((a, x) => a + x.a, 0);
    expect(at({})).toBeCloseTo(90_000 * 0.375, 6); expect(at({}, 1)).toBe(0);
    expect(at({ dir: { m: 7, ks: ['crunch'] } }) - at({})).toBeCloseTo(13_500, 6); expect(at({ dir: { m: 6, ks: ['crunch'] } })).toBe(at({}));
    const tcg = { od: true, tcgM: 1 }; expect(at(tcg, 5)).toBe(0);
    expect(odGuarantee({ ...base, ...tcg } as GameState, 13)).toBe(Math.round(CFG.OD_LIMIT * 0.0175));
    expect(at({ team: [person('a', { idp: { tr: 'tech', m: 7, pts: 0, course: true } })] }, 1)).toBe(5_000);
  });
  it('a VAT credit is used, a paused project earns nothing, and overtime does not speed up later months', () => {
    const recv = [{ id: 'clinic', l: 'x', a: 485_000, v: 35_000, wht: 15_000, m: 7 }], s = co({ recv });
    expect(forecast({ ...s, vatIn: 20_000 } as never, 2)[1]!.end - forecast(s, 2)[1]!.end).toBeCloseTo(20_000, 6);
    const run = (o: object, p: object = {}) => cashForecast(co({ month: 7, team: [person('a', { as: 'clinic' })], deals: [won('clinic', { ...o, proj: { done: 20, effort: 60, ...p } as never })] }), 6, client).map((r) => r.ein);
    expect(run({ paused: true }).every((x) => x === 0)).toBe(true);
    const plain = run({}), ot = run({}, { ot: true }); expect(plain.some((x) => x > 0)).toBe(true); expect(ot.findIndex((x) => x > 0)).toBeGreaterThanOrEqual(plain.findIndex((x) => x > 0) - 1);
  });
});

it('drawEvent still opens the investor meeting in month 7', () => {
  const s = co({ equity: 0.2, team: [] }); drawEvent(s, env(0.99) as never, {}); expect((s.event as { k: string } | null)?.k).toBe('investor');
});
