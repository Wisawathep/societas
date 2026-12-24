// The low-priority findings of the whole-game audit of 2026-12-24, round 6. Ids: BL, FN, PH, EV, SG, TX.
import { describe, expect, it } from 'vitest';
import { EVENTS, baseEvent, bidQuality, careLeft, careTeam, checkForm, candidate, closeChance, deliveredLate, fresh, hireFreelancer, kickOff, lossCarried, meddpicc, monthlyCosts, mulberry32, nextMonth,
  projectV, readTor, resetMonth, scoreOutcomes, standing, startTaxDesk, taxOwed, taxYear, newClose, tenure, weightedPipeline, xevTable,
  type Client, type Deal, type EventEnv, type GameState } from '../../src/engine';

const person = (id: string, o: object = {}) => ({ id, n: id, r: 'Senior Developer', s: 60000, k: 4, m: 80, tr: '', h: 0, as: '', ...o });
const co = (o: object = {}): GameState => ({ ...fresh(), month: 6, cash: 2_000_000, profile: { name: 'T', office: 'wfh', ceo: 'fin', fund: 'save' }, team: [person('a')], ma: [], ...o }) as unknown as GameState;
const C: Record<string, Client> = { clinic: { type: 'priv', name: 'คลินิก: ระบบ', who: 'คุณเอ', budget: 500000, pay: 1 } as never };
const won = (o: object = {}, p: object = {}): Deal => ({ id: 'clinic', stage: 'won', price: 500000, term: '50/50', wonM: 5, ko: { acc: 1 }, facts: [], ...o, proj: { done: 0, effort: 40, q: 80, start: 5, planM: 3, rec: 0, ms: [], cost: 0, ...p } }) as unknown as Deal;
const env = (r = 0, xc: [string, number][] = []): EventEnv => ({ rng: () => r, client: (id: string) => C[id], projName: (id: string) => id, money: (n: number) => String(Math.round(n)), rp() {}, repAdj() {}, xcost: (l: string, a: number) => { xc.push([l, a]); }, learn() {}, addRecv() {}, genClient() {}, addLead() {}, blkSet() {}, invPaid() {}, abandon() {}, repAll: () => 60 }) as never;
const put = (s: GameState, ...d: Deal[]) => { s.deals = d as never; return s; };

describe('figures that did not match', () => {
  it('the year in review counts the team after the last month (BL-05)', () => {
    const s = co({ month: 12, team: [person('a'), person('b')], hist: [{ m: 12, cash: 0, rev: 9, cost: 5, cin: 0, dc: 0 }] });
    taxYear(s, newClose(s), false); s.team.pop(); s.rep = 61; nextMonth(s); resetMonth(s);
    expect((s.years as object[]).at(-1)).toMatchObject({ y: 1, team: 1, rep: 61 });
    s.team.pop(); resetMonth({ ...s, month: 14 } as never);
    expect((s.years as object[]).at(-1)).toMatchObject({ team: 1 });
  });

  it('an invoice made while closing a month carries that month (FN-07)', () => {
    const s = co({ recv: [{ id: 'x', l: 'l', a: 1, m: 8 }, { id: 'y', l: 'l', a: 1, m: 8, no: 3 }] }); nextMonth(s);
    expect((s.recv as { im?: number }[]).map((r) => r.im)).toEqual([6, undefined]);
  });

  it('the monthly costs name every fixed bill (FN-13)', () => {
    const s = co({ month: 14, growth: { k: 'div', m: 13 }, team: Array.from({ length: 10 }, (_, i) => person('p' + i, { as: i ? '' : 'train' })) });
    startTaxDesk(s).by = 'office';
    const m = Object.fromEntries(monthlyCosts(s));
    expect(m).toMatchObject({ เงินเดือน: 600_000, กองทุนสงเคราะห์ลูกจ้าง: 1500, สำนักงานบัญชี: 5000, ค่าคอร์สฝึกอบรม: 8000, สถาบันอบรม: 70_000 });
    s.month = 20;
    expect(Object.fromEntries(monthlyCosts(s)).สถาบันอบรม).toBe(30_000);
  });

  it('founders count from month 1 everywhere (PH-23)', () => expect(tenure(co({ month: 15 }), person('a') as never)).toBe(14));

  it('one rule for on time: a government job in the month it is due, private work a month past the plan (EV-19)', () => {
    const g = won({ due: 8 });
    expect([deliveredLate(g, 8, true), deliveredLate(g, 9, true)]).toEqual([false, true]);
    expect([deliveredLate(won(), 8, false), deliveredLate(won(), 9, false)]).toEqual([false, true]);
  });
});

describe('people and projects', () => {
  it('nobody asks for more than the role pays (PH-24)', () => {
    const r = mulberry32(2), max: Record<string, number> = {};
    for (let i = 0; i < 4000; i++) { const c = candidate(r, [], String); max[c.r] = Math.max(max[c.r] ?? 0, c.s); }
    expect(max['Junior Developer']).toBeLessThanOrEqual(42_000);
    expect(max['Project Manager (PM)']).toBeGreaterThan(125_000);
  });

  it('a freelancer kept on from last month works at full speed (PH-22)', () => {
    const s = put(co(), won());
    expect(hireFreelancer(s)).toBe(false); expect(s.free).toBe(3);
    nextMonth(s); resetMonth(s);
    expect(hireFreelancer(s)).toBe(true); expect(s.free).toBe(6);
    nextMonth(s); resetMonth(s); nextMonth(s); resetMonth(s);
    expect(hireFreelancer(s)).toBe(false); expect(s.free).toBe(3);
  });

  it('a developer CEO does not code on a paused project (PH-23)', () => {
    const p = won({ paused: true }), d = won({ id: 'b' }), s = put(co({ profile: { name: 'T', office: 'wfh', ceo: 'dev', fund: 'save' }, team: [] }), p, d);
    expect(projectV(s, d)).toBeGreaterThan(0); expect(projectV(s, p)).toBe(0);
  });

  it('a small team that is fully booked without overtime scores well (PH-20)', () => {
    const ops = (n: number, ot: boolean) => { let v = 0; scoreOutcomes(put(co({ team: Array.from({ length: n }, (_, i) => person('p' + i)) }), won({}, { ot })), 100, (k, x) => { if (k === 'ops') v = x; }); return v; };
    expect([ops(3, false), ops(3, true), ops(6, false)]).toEqual([80, 55, 55]);
  });

  it('looking after the team works twice a month (PH-25)', () => {
    const s = co({ team: [person('a', { m: 50 })] });
    careTeam(s); careTeam(s);
    expect([s.team[0]!.m, careLeft(s)]).toEqual([64, 0]);
    s.month++; expect(careLeft(s)).toBe(2);
  });

  it('kick-off topics keep their effect after the move to the engine', () => {
    const d = won({ ko: null }, { done: 10 }); kickOff(d, ['risk', 'pre']);
    expect(d.ko).toEqual({ risk: true, pre: true }); expect(d.proj).toMatchObject({ q: 85, effort: 10 + 30 * 0.97 });
  });
});

describe('events say and do what fits the moment', () => {
  const X = (s: GameState, e = env()) => xevTable(() => s, e);
  it('a senior asks to lead after half a year, leave starts after one year (EV-20)', () => {
    const T = (h: number) => Array.from({ length: 4 }, (_, i) => person('p' + i, { h }));
    const P = (h: number, m: number) => !!X(co({ month: m, team: T(h) })).promote!.c();
    expect([P(1, 2), P(1, 7), P(5, 7)]).toEqual([false, true, false]);
    const s = put(co({ month: 14, team: [person('new', { h: 10 }), person('old', { h: 1 })] }), won());
    expect(X(s).leavereq!.t!()).toBe('old');
    s.team.pop(); s.team.push(person('n2', { h: 9 }) as never);
    expect(!!X(s).leavereq!.c()).toBe(false);
  });

  it('only the project of the one on leave slows down (EV-20)', () => {
    const a = won({}, { done: 6 }), b = won({ id: 'b' }, { done: 6 }), s = put(co({ month: 14, team: [person('x', { as: 'b' }), person('y')] }), a, b);
    X(s).leavereq!.fx.approve!({ k: 'leavereq', t: 'x' } as never); expect([a.proj!.done, b.proj!.done]).toEqual([6, 5]);
    X(s).leavereq!.fx.approve!({ k: 'leavereq', t: 'y' } as never); expect([a.proj!.done, b.proj!.done]).toEqual([6, 5]);
  });

  it('someone happy who leaves anyway is not called worn out (EV-20)', () => {
    const go = (m: number) => baseEvent(co({ team: [person('a', { m })], poachId: 'a' }), 'poach', 'counter', env(0.99));
    expect(go(75)).not.toContain('ตกมานาน'); expect(go(30)).toContain('ตกมานาน');
  });

  it('blaming the client can cost the paid contract, never the free warranty (EV-22)', () => {
    const s = co({ ma: [{ id: 'clinic', fee: 0, pts: 1, until: 20 }, { id: 'clinic', fee: 9000, pts: 1, until: 20 }] });
    X(s).outage!.fx.blame!({ k: 'outage', t: 'clinic' } as never);
    expect((s.ma as { fee: number }[]).map((m) => m.fee)).toEqual([0]);
  });

  it('stopping a contract gives back no more than was paid (EV-22)', () => {
    const stop = (base: number) => { const xc: [string, number][] = [], s = put(co({ inv: [{ no: 1, id: 'clinic', st: 'paid', base }] }), won()); X(s, env(0, xc)).sunk!.fx.stop!({ k: 'sunk', t: 'clinic' } as never); return xc.find(([l]) => l === EVENTS.xev.sunk!.w!.refund)?.[1] ?? 0; };
    expect([stop(0), stop(20_000), stop(250_000)]).toEqual([0, 20_000, 50_000]);
  });

  it('sending a leaver home today still pays the 30 days of notice (PH-25)', () => {
    const xc: [string, number][] = [], s = co({ team: [person('a'), person('b')] });
    X(s, env(0, xc)).resign!.fx.let!({ k: 'resign', t: 'a' } as never);
    expect(xc.map((x) => x[1])).toEqual([60_000]);
  });
});

describe('sales and government bids', () => {
  it('a sent proposal counts by a rough band, other stages as before (SG-12)', () => {
    expect([0.2, 0.55, 0.94, undefined].map((ch) => closeChance({ id: 'x', stage: 'proposed', ch }))).toEqual([0.3, 0.5, 0.8, 0.5]);
    expect(weightedPipeline([{ id: 'clinic', stage: 'proposed', price: 100, ch: 0.9 }, { id: 'clinic', stage: 'met', price: 100 }] as never, C as never)).toBeCloseTo(115, 6);
  });

  it('the first reading of a TOR can find the hidden work (SG-14)', () => {
    const tor = { req: 1, crit: 1, ref: 1, pay: 1, fine: 1, bond: 1, mig: 1 }, read = (r: number) => { const d = won({ stage: 'tor', facts: [] }); return readTor(d, tor, () => r).length + ':' + d.facts!.includes('mig'); };
    expect([read(0.2), read(0.8)]).toEqual(['7:true', '6:false']);
  });

  it('clients made by the game can reach all of MEDDPICC (SG-16)', () => {
    const c = { type: 'sme', facts: { process: 1, pain: 1, impact: 1, value: 1, dm: 1 } } as never, all = { facts: ['process', 'pain', 'impact', 'value', 'dm'], meet: 2 };
    expect(meddpicc(all, c, { sme: 1, corp: 1 })[4]).toBe(true);
    expect(meddpicc(all, { type: 'sme', facts: { dm: 1, credit: 1 } } as never, {})[4]).toBe(false);
  });

  it('a bid alone needs capital in the first year and positive equity after it (SG-17)', () => {
    const say = (o: object, budget: number, way = 'self') => standing(co(o), budget, way, (id) => C[id], String);
    expect(say({}, 3_000_000)).toBe('');
    expect(say({}, 8_000_000)).toContain('2000000');
    expect(say({ capIn: 1_000_000 }, 8_000_000)).toBe('');
    expect(say({}, 8_000_000, 'jv')).toBe('');
    expect(say({ month: 20, cash: -50_000 }, 900_000)).toContain('ติดลบ');
    expect(say({ month: 20, cash: -50_000, od: true, odLim: 500_000 }, 900_000)).toBe('');
    expect(say({ month: 20 }, 900_000)).toBe('');
  });

  it("the partner's reference counts in a joint venture (SG-18)", () => {
    const s = co(); expect(bidQuality(s, { facts: [], way: 'jv' }, undefined, 0) - bidQuality(s, { facts: [], way: 'self' }, undefined, 0)).toBe(4);
  });
});

describe('tax', () => {
  it('a loss is carried forward without the charges that are not deductible (TX-05)', () => {
    expect(lossCarried([{ y: 1, pf: -100, tx: -60 }], 2)).toBe(60);
    const s = co({ month: 12, hist: [{ m: 12, cash: 0, rev: 0, cost: 100_000, cin: 0, dc: 0, nd: 30_000 }] }); taxYear(s, newClose(s), false);
    expect((s.years as object[])[0]).toMatchObject({ pf: -100_000, tx: -70_000 });
  });

  it('a head count must be exact, amounts may be 1 baht off (TX-07)', () => {
    const f = { k: 'pnd1', f: { n: 5, pay: 100, tax: 10 } } as never;
    expect(checkForm(f, { n: 6, pay: 101, tax: 10 })).toEqual(['n']);
  });

  it('unpaid returns and their late charges are known when the game ends (TX-09)', () => {
    const s = co(); startTaxDesk(s).list.push({ id: 't1', k: 'pnd1', m: 4, due: 5, amt: 10_000, f: {}, st: 'todo', late: 1 });
    expect(taxOwed(s)).toEqual({ total: 10_350, extra: 350 });
  });
});
