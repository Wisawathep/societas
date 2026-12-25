// Rules fixed after the whole-game audit of 2026-12-24, round 2 (events and projects). Ids: PH, EV, R10-R12.
import { describe, expect, it } from 'vitest';
import { EVENTS, baseEvent, burnoutDue, calendarItems, drawEvent, dueProposal, eventAudience, fresh, GIVE_UP, newClose, releaseFinished, runProjects, startContract, xevTable, askQuestion, QUIZ,
  type Client, type Deal, type EventEnv, type GameState } from '../../src/engine';

const person = (id: string, m = 80, as = '') => ({ id, n: id, r: 'Senior Developer', s: 50000, k: 4, m, tr: '', h: 0, as });
const co = (o: object = {}): GameState => ({ ...fresh(), month: 6, cash: 2_000_000, profile: { name: 'T', office: 'wfh', ceo: 'dev', fund: 'save' }, team: [person('a')], ...o }) as GameState;
const C: Record<string, Client> = {
  clinic: { type: 'priv', name: 'คลินิก: ระบบ', who: 'คุณเอ', budget: 500000, pay: 1 } as never, factory: { type: 'priv', name: 'โรงงาน: ระบบ', who: 'คุณบี', budget: 900000, pay: 1 } as never,
  startup: { type: 'priv', name: 'สตาร์ทอัพ: แอป', who: 'คุณแพร', budget: 500000, pay: 1 } as never, district: { type: 'govs', name: 'เขต: ระบบ', who: 'เขต', budget: 400000, pay: 2 } as never, gov: { type: 'gov', name: 'เทศบาล: ระบบ', who: 'เทศบาล', budget: 2000000, pay: 2, months: 6 } as never,
};
const won = (id: string, o: Partial<Deal> = {}): Deal => ({ id, stage: 'won', price: 500000, term: '50/50', wonM: 1, ko: { acc: 1 }, facts: [], ...o, proj: { done: 5, effort: 40, q: 80, start: 1, planM: 4, rec: 0, ms: [], cost: 0, ...(o.proj ?? {}) } }) as Deal;
const costs: [string, number][] = [];
const env = (r = 0): EventEnv => ({ rng: () => r, client: (id: string) => C[id], projName: (id: string) => id, money: String, rp() {}, repAdj() {}, xcost: (l: string, a: number) => { costs.push([l, a]); }, learn() {}, addRecv() {}, genClient() {}, addLead() {}, blkSet() {}, invPaid() {}, abandon() {}, repAll: () => 60 }) as never;
const penv = (reps: [number, string][] = []) => ({ rng: () => 0, client: (id: string) => C[id], projName: (id: string) => id, dirOn: () => false, repAdj: (x: number, w: string) => { reps.push([x, w]); }, portAdd() {}, outc() {}, learn() {} }) as never;

describe('events', () => {
  it('a worn-out team comes up at most every 3 months and never hides a government or investor meeting (PH-01)', () => {
    const s = co({ team: [person('a', 20)] }), months: number[] = [];
    for (; s.month < 15; s.month++) { s.event = null; drawEvent(s, { rng: () => 0.99, client: () => undefined } as never, {}); if ((s.event as { k: string } | null)?.k === 'burnout') months.push(s.month); }
    expect(months).toEqual([6, 9, 12]);
    const g = co({ team: [person('a', 20)], equity: 0.2, month: 7 });
    expect(burnoutDue(g)).toBe(true);
    drawEvent(g, { rng: () => 0, client: () => undefined } as never, {});
    expect((g.event as unknown as { k: string }).k).toBe('investor');
  });

  it('clients remember an outage, a leak and a price war; the team remembers team matters (EV-01)', () => {
    expect([eventAudience('outage', 'team', 'clinic'), eventAudience('leak', 'team', ''), eventAudience('undercut', 'team', 'factory')]).toEqual(['clinic', 'all', 'factory']);
    expect([eventAudience('conflict', 'team', ''), eventAudience('govcr', 'gov', 'gov'), eventAudience('acquire', 'inv', ''), eventAudience('cr', 'client', 'clinic')]).toEqual(['talent', 'govs', 'bank', 'clinic']);
  });

  it('weekend work is asked about only without OT, and a rival while the client still decides (EV-03)', () => {
    const d = won('clinic', { proj: { ot: true } as never }), s = co({ deals: [d] }), x = xevTable(() => s, env());
    s.team[0]!.as = 'clinic'; expect(!!x.weekend!.c()).toBe(false); // late, but this month's OT is paid
    releaseFinished(s, [d]); s.month++;
    expect([d.proj!.ot, !!x.weekend!.c()]).toEqual([false, false]); // paid at the close
    s.month++; expect(x.weekend!.c() && x.weekend!.t!()).toBe('clinic'); // still late, nobody asked for OT (audit 2026-12-25 EV2-02)
    const p = { id: 'factory', stage: 'proposed', decide: 6, price: 900000, facts: [] } as unknown as Deal, t = co({ deals: [p] }), y = xevTable(() => t, env());
    expect([!!y.undercut!.c(), y.undercut!.t!()]).toEqual([true, 'factory']);
    // the client answers only after our reply
    t.event = { k: 'undercut', t: 'factory' }; expect(dueProposal(t, C)).toBeUndefined();
    t.event = null; t.evPend = { k: 'undercut', t: 'factory' }; expect(dueProposal(t, C)).toBeUndefined();
    t.evPend = null; expect(dueProposal(t, C)?.id).toBe('factory');
  });

  it('pick the right project and invoice (EV-08, EV-10, R10, R11)', () => {
    const gov = won('gov', { proj: { start: 5, cost: 490000 } as never }), priv = won('clinic', { proj: { start: 5, cost: 490000 } as never });
    const s = co({ deals: [gov, priv], recv: [{ id: 'clinic', l: 'คุณเอ: มัดจำ', a: 1, v: 0, m: 8 }] }), x = xevTable(() => s, env());
    expect([x.estimate!.t!(), x.sunk!.t!(), !!x.uatdelay!.c()]).toEqual(['clinic', 'clinic', false]);
    expect([!!x.estimate!.c(), !!x.sunk!.c()]).toEqual([false, false]); // only the government project is left
    s.recv.push({ id: 'clinic', l: 'คุณเอ: งวดที่ 1', a: 1, v: 0, m: 8 } as never, { id: 'clinic', l: 'คุณเอ: ค่า MA', a: 1, v: 0, m: 8 } as never);
    expect(x.uatdelay!.t!()).toBe('clinic');
    x.uatdelay!.fx.wait!({ k: 'uatdelay', t: 'clinic' });
    expect((s.recv as { m: number }[]).map((r) => r.m)).toEqual([8, 10, 8]);
    const t = co({ recv: [{ id: 'startup', l: 'x', a: 100000, v: 7000, m: 6 }, { id: 'clinic', l: 'y', a: 50000, v: 3500, m: 6 }] });
    baseEvent(t, 'late', 'fact', env());
    expect((t.recv as { id: string; fac?: number }[]).map((r) => [r.id, !!r.fac])).toEqual([['startup', false], ['clinic', true]]); // 20% waits for the client (EV-21)
  });

  it('what a choice says is what it does (EV-13)', () => {
    const d = won('clinic', { ip: 'keep' } as never), s = co({ deals: [d], team: [person('a', 80, 'clinic')] }), x = xevTable(() => s, env());
    x.ipask!.fx.give!({ k: 'ipask', t: 'clinic' }); expect(d.ip).toBe('client');
    x.leavereq!.fx.shift!({ k: 'leavereq', t: 'a' }); expect(costs.at(-1)).toEqual([EVENTS.xev.leavereq!.w!.ticket, 3000]);
    d.freeMa = 3; d.proj!.done = 39.9; runProjects(s, newClose(s), penv());
    expect((s.ma as { until: number; fee: number }[]).map((m) => [m.fee, m.until])).toContainEqual([0, 9]);
    const v = won('district', { proj: { done: 10 } as never }), t = co({ deals: [v] });
    baseEvent(t, 'pdpa', 'fix', env()); expect(v.proj!.done).toBe(8);
  });

  it('a referral fee is paid and a pilot is taken off the price when that lead signs (EV-13)', () => {
    const sign = (ev: 'referral' | 'pocask', v: string) => {
      const s = co({ deals: [{ id: 'clinic', stage: 'lead', facts: [] }] });
      xevTable(() => s, env())[ev]!.fx[v]!({ k: ev, t: 'clinic' });
      const add = (id: string) => { const d = { id, stage: 'proposed', price: 1000000, term: '50/50', effort: 40, facts: [] } as unknown as Deal; (s.deals as unknown as Deal[]).push(d); return d; };
      const lead = add('factory'), other = add('startup'), cash = s.cash;
      const e = { repAdj() {}, news() {}, learn() {}, addRecv() {}, money: String, lib: 1, dcPt: 10000, strategy: 'diff', ewhtOn: false };
      startContract(s, other, C.startup as never, () => 0.99, e);
      const before = s.cash; startContract(s, lead, C.factory as never, () => 0.99, e);
      return [before - cash, cash - s.cash, lead.price, other.price, (s.promise as unknown[]).length];
    };
    expect(sign('referral', 'fee')).toEqual([0, 50000, 1000000, 1000000, 0]);
    expect(sign('pocask', 'paid')).toEqual([0, 0, 850000, 1000000, 0]);
  });
});

describe('projects', () => {
  it('a client warns, then ends a parked contract and takes the deposit back (PH-02)', () => {
    const d = won('clinic', { proj: { done: 0, rec: 0 } as never }), s = co({ month: 1, deals: [d], profile: { name: 'T', office: 'wfh', ceo: 'sales', fund: 'save' } }), reps: [number, string][] = [], said: string[] = [];
    let back = 0;
    for (; s.month <= 12; s.month++) { const c = newClose(s), cash = s.cash; runProjects(s, c, penv(reps)); back += cash - s.cash; said.push(...c.lines.map((l) => `${s.month} ${l[0]}`)); }
    expect(back).toBe(250000); // the 50% deposit
    expect([d.termd, said.some((x) => /^8 .*เตือนเป็นหนังสือ/.test(x)), said.some((x) => /^11 .*บอกเลิกสัญญาเพราะ/.test(x)), reps.at(-1)![0]]).toEqual([1, true, true, -12]);
    expect(GIVE_UP).toEqual({ warn: 3, end: 6 });
  });

  it('direct awards have a deadline and the same late fine (PH-02)', () => {
    const d = won('district', { proj: { done: 0, start: 1, planM: 4 } as never }), s = co({ month: 5, deals: [d], team: [person('a')] });
    runProjects(s, newClose(s), penv()); expect([d.due, d.fineT ?? 0]).toEqual([6, 0]);
    s.month = 6; runProjects(s, newClose(s), penv()); expect(d.fineT).toBe(15000);
  });

  it('leaving a subcontract half-way costs reputation (PH-15)', () => {
    const s = co({ team: [], sub: { until: 8, fee: 1, ids: ['x'] } }); calendarItems(s, newClose(s), 0);
    expect((s.rm as { x: number }[]).map((r) => r.x)).toEqual([-5]);
  });

  it('break-even does not count project salaries twice (EV-06)', () => {
    const at = (as: string) => Number(askQuestion(co({ deals: [won('clinic')], team: [person('a', 80, as)] }), QUIZ.find((q) => q.k === 'f5')!, { gm: 40, costPt: 1, seg: {} } as never, () => 0)!.a.replace(/\D/g, ''));
    expect(at('') - at('clinic')).toBeGreaterThan(120000);
  });
});
