// Month-end steps (src/engine/month.ts). Parity with the game as played is covered by the
// bot games in e2e/parity.spec.ts: the port left all five baselines unchanged, and those
// games run every step here each month (MA, morale, leavers, inbound leads, events).
import { describe, expect, it } from 'vitest';
import { billMaintenance, drawEvent, dropLeavers, gainExperience, inboundChance, nextMonth, releaseFinished, resetMonth, rollInbound, salesPower, scoreOutcomes, teamMonth, tenderDue, type MonthEnv } from '../../src/engine/month';
import { newClose } from '../../src/engine/finance';
import { fresh, type Employee, type GameState } from '../../src/engine/state';
import type { Deal } from '../../src/engine/projects';
import { CFG } from '../../src/engine/config';

const person = (id: string, o: Partial<Employee> = {}): Employee => ({ id, n: id, r: 'Junior Developer', k: 3, s: 30000, m: 70, as: '', tr: '', ...o });
const seq = (...xs: number[]) => { let i = 0; return () => xs[i++ % xs.length]!; };
const env = (o: Partial<MonthEnv> = {}): MonthEnv & { logs: string[]; rep: number[]; out: Record<string, number> } => {
  const logs: string[] = [], rep: number[] = [], out: Record<string, number> = {};
  return { rng: () => 0.5, client: (id) => ({ name: id, who: 'ลูกค้า ' + id, type: id === 'gov' ? 'gov' : 'sme', budget: 500000 }), dirOn: () => false, repAdj: (x) => rep.push(x), outc: (k, v) => { out[k] = v; }, log: (m) => logs.push(m), logs, rep, out, ...o };
};
const company = (): GameState => { const s = fresh(); s.profile = { name: 'T', office: 'cowork', ceo: 'dev' }; return s; };

describe('maintenance billing', () => {
  it('bills the fee next month with VAT and WHT, and an SLA miss costs 10% without DevOps', () => {
    const s = company(); s.month = 30;
    s.ma = [{ id: 'clinic', fee: 20000, pts: 1, until: 40, sla: true }, { id: 'factory', fee: 0, pts: 1, until: 40 }];
    const c = newClose(s), e = env({ rng: () => 0.1 });
    billMaintenance(s, c, e);
    expect(c.rev).toBe(20000);
    const r = (s.recv as { a: number; v: number; wht: number; m: number }[])[0]!;
    expect(r).toMatchObject({ v: 20000 * CFG.VAT, m: 31 });
    expect(r.a + r.wht).toBeCloseTo(20000, 6);
    expect(s.recv).toHaveLength(1);
    expect(c.cost).toBe(2000);
    expect(e.rep).toEqual([-1]);
    s.team = [person('d', { r: 'DevOps Engineer' })];
    const c2 = newClose(s); billMaintenance(s, c2, e);
    expect(c2.cost).toBe(0);
  });
});

describe('team month', () => {
  it('moves morale by assignment and office, counts utilization, frees people from done projects', () => {
    const s = company();
    const proj = { id: 'clinic', stage: 'won', price: 1, proj: { done: 10, effort: 10, q: 70, ot: true } } as Deal;
    s.deals = [proj as never];
    s.team = [person('a', { as: 'clinic' }), person('b', { as: 'train' }), person('c', { as: 'sales' }), person('d')];
    const { busy, util } = teamMonth(s, [proj]);
    expect([busy, util]).toEqual([1, 25]);
    expect(s.team.map((p) => p.m)).toEqual([62, 73, 70, 68]);
    expect(s.team[0]!.bm).toBe(1);
    releaseFinished(s, [proj]);
    expect(proj.proj!.ot).toBe(false);
    expect(s.team[0]!.as).toBe('');
  });

  it('turns 10 months of real work into +1 skill', () => {
    const s = company(); s.deals = [{ id: 'clinic', stage: 'won' }];
    s.team = [person('a', { as: 'clinic', xp: 9, k: 4 })];
    const e = env(); gainExperience(s, e);
    expect(s.team[0]).toMatchObject({ k: 5, xp: 0 });
    expect(s.grown).toBe(1);
    expect(e.logs).toHaveLength(1);
  });

  it('drops people whose last day has come', () => {
    const s = company(); s.month = 5;
    s.team = [person('a', { leaving: 5 }), person('b', { leaving: 6 }), person('c')];
    dropLeavers(s, env());
    expect(s.team.map((p) => p.id)).toEqual(['b', 'c']);
  });
});

describe('next month', () => {
  it('resets AP (one less when diversifying) and month flags', () => {
    const s = company(); s.month = 4; s.growth = { k: 'div' } as never; s.managed = ['x']; s.rest = true;
    s.team = [person('a', { as: 'clinic' })];
    nextMonth(s); resetMonth(s);
    expect([s.month, s.ap]).toEqual([5, CFG.AP - 1]);
    expect(s.managed).toEqual([]);
    expect(s.asSnap).toEqual({ a: 'clinic' });
  });

  it('schedules two tenders every October and opens them on time', () => {
    const s = company(); s.month = 10;
    expect(tenderDue(s, seq(0, 0))).toBe(false);
    expect(s.tsched).toEqual([11, 15]);
    s.month = 11;
    expect(tenderDue(s, () => 0)).toBe(true);
    expect(s.tsched).toEqual([15]);
  });

  it('inbound leads need month 3+, fewer than 4 open deals, and the roll', () => {
    const s = company(); s.month = 3;
    s.team = [person('a', { as: 'sales', r: 'Account Manager' }), person('b', { as: 'sales' })];
    expect(salesPower(s)).toBe(3);
    const pr = inboundChance(s, () => false);
    expect(pr).toBeCloseTo(0.12 + (50 - 40) / 200 + 0.3, 6); // new company: client reputation 50
    rollInbound(s, { rng: () => pr - 0.01, dirOn: () => false });
    expect(s.inbound).toBe(true);
    const s2 = company(); s2.month = 2; rollInbound(s2, { rng: () => 0, dirOn: () => false });
    expect(s2.inbound).toBeUndefined();
  });

  it('scores runway, utilization and morale', () => {
    const s = company(); s.cash = 0; s.team = [person('a')];
    const e = env(); scoreOutcomes(s, 75, e.outc);
    expect(e.out).toEqual({ fin: 20, ops: 80, people: 70 });
    expect(s.lowRw).toBe(1);
  });
});

describe('monthly event', () => {
  it('investor meeting comes first in months 7 and 12 with equity', () => {
    const s = company(); s.month = 7; s.equity = 0.2;
    drawEvent(s, env(), {});
    expect(s.event).toEqual({ k: 'investor' });
  });

  it('draws from the pool, marks it seen, and sets poach flags', () => {
    const s = company(); s.month = 5;
    s.team = [person('a', { k: 2 }), person('b', { k: 5 })];
    drawEvent(s, env({ rng: seq(0.1, 0) }), { rain: { c: () => false } });
    expect(s.event).toEqual({ k: 'poach' });
    expect(s).toMatchObject({ poached: true, poachM: 5, poachId: 'b', evSeen: { poach: 5 } });
  });

  it('skips events seen in the last 10 months and keeps an event already set', () => {
    const s = company(); s.month = 8; s.evSeen = { flood: 2 };
    drawEvent(s, env({ rng: () => 0 }), { flood: { c: () => true, t: () => 'x' } });
    expect(s.event).toBeNull();
    s.event = { k: 'burnout' }; s.month = 20;
    drawEvent(s, env({ rng: () => 0 }), { flood: { c: () => true } });
    expect(s.event).toEqual({ k: 'burnout' });
  });
});
