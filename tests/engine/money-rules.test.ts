// Rules fixed after the review of 2026-12-22, round 7 (LG-08, LG-09, LG-11 to LG-18, LG-20 to LG-22).
import { describe, expect, it } from 'vitest';
import { balanceSheet } from '../../src/engine/balance';
import { cal } from '../../src/engine/calendar';
import { CFG } from '../../src/engine/config';
import { deliveredProjects, xevTable, type EventEnv } from '../../src/engine/events';
import { BOND_HOLD, calendarItems, forecast, newClose, onSubcontract, releaseBonds, type Receivable } from '../../src/engine/finance';
import { growthMonth, SCHOOL, topSegment } from '../../src/engine/growth';
import { drawEvent, GOV_START, phase2Offers, rollInbound, salesPower, startupBust } from '../../src/engine/month';
import { closeOut, PRIVATE, runProjects, type Client, type Deal, type ProjectEnv } from '../../src/engine/projects';
import { mulberry32 } from '../../src/engine/rng';
import { evaluateBids, JV_SHARE, jvShare } from '../../src/engine/sales';
import { content } from '../../src/content/side';
import * as SM from '../../src/engine/sim';
import { fresh, type GameState } from '../../src/engine/state';

const CL: Record<string, Client> = Object.fromEntries((['clinic', 'startup', 'gov', 'district'] as const).map((id) => [id, { name: id, who: 'คุณ ' + id, type: id === 'gov' ? 'gov' : id === 'district' ? 'govs' : 'sme', budget: 1_000_000, pay: 1 } as unknown as Client]));
const client = (id: string) => CL[id];
const co = (month = 5): GameState => Object.assign(fresh(), { month, cash: 1_000_000, profile: { name: 'T', office: 'cowork', ceo: 'dev' } }) as GameState;
const won = (id: string, o: Partial<Deal> = {}): Deal => ({ id, stage: 'won', price: 1_000_000, wonM: 1, term: '30/40/30', facts: [], ko: { scope: '', acc: '' }, proj: { done: 20, effort: 40, q: 80, start: 1, ms: [0], rec: 500_000 }, ...o }) as unknown as Deal;
const put = (s: GameState, ...d: Deal[]) => { s.deals = d as never; };
const person = (id: string, as = '') => ({ id, n: id, r: 'Senior Developer', k: 4, s: 50_000, m: 70, tr: '', as, tm: 9 }) as never;
const bill = (id: string, a: number, no?: number) => ({ id, l: 'งวด', a, v: a * 0.07, wht: 0, m: 9, no }) as unknown as Receivable;
const pend = (s: GameState) => ((s.pend as [string, number][] | undefined) ?? []).reduce((a, x) => a + x[1], 0);
const env = (rng: () => number = () => 0.5): EventEnv & { xc: [string, number][]; bills: [number, number][] } => {
  const xc: [string, number][] = [], bills: [number, number][] = [];
  return { rng, client, projName: (id: string) => id, money: (n: number) => String(Math.round(n)), rp() {}, repAdj() {}, xcost: (l: string, a: number) => xc.push([l, a]), learn() {}, addRecv: (_d: Deal, p: number, _l: string, m: number) => bills.push([p, m]), genClient() {}, addLead() {}, blkSet() {}, invPaid() {}, abandon() {}, repAll: () => 50, xc, bills } as never;
};
const penv = (rng: () => number): ProjectEnv => ({ rng, client, projName: (id: string) => id, dirOn: () => false, repAdj() {}, portAdd() {}, outc() {} }) as unknown as ProjectEnv;

describe('e-Bidding above the budget (LG-08)', () => {
  const bid = (price: number) => evaluateBids({ price, budget: 1_000_000, nComp: 0, w: 1, q0: 95, sme: false } as never, mulberry32(3));
  it('up to 10% over is negotiated down to the budget, more cannot be accepted', () => {
    expect(bid(950_000)).toMatchObject({ over: false, price: 950_000, won: true });
    expect(bid(1_080_000)).toMatchObject({ over: false, price: 1_000_000, won: true });
    expect(bid(1_120_000)).toMatchObject({ over: true, won: false });
  });
});

describe('a contract that ends early (LG-11, LG-13)', () => {
  it('writes off what cannot be collected, once, and frees the team', () => {
    const s = co(), d = won('clinic');
    put(s, d); s.team = [person('a', 'clinic'), person('b', 'gov')];
    s.recv = [bill('clinic', 400_000, 7), bill('gov', 100_000, 8)] as never; s.inv = [{ no: 7, st: 'open' }, { no: 8, st: 'open' }] as never;
    // earned 500,000, billed deposit 30% + milestone 40% = 700,000, of which 400,000 is still open: 300,000 was paid
    closeOut(s, d, CL.clinic!, 'ตัดหนี้สูญ');
    expect(pend(s)).toBeCloseTo(200_000, 0);
    expect((s.recv as Receivable[]).map((r) => r.id)).toEqual(['gov']);
    expect((s.inv as { st: string }[]).map((x) => x.st)).toEqual(['bad', 'open']);
    expect(s.team.map((p) => p.as)).toEqual(['', 'gov']);
    expect(balanceSheet(s, client).A.find((r) => r[0].includes('ยังไม่วางบิล'))![1]).toBe(0);
  });
  it('government work abandoned: revenue booked so far is written off, prices net of VAT', () => {
    const s = co(), d = won('gov', { price: 1_070_000 });
    d.proj!.ms = []; put(s, d);
    closeOut(s, d, CL.gov!, 'ตัดหนี้สูญ');
    expect(pend(s)).toBeCloseTo(500_000, 0);
  });
  it('is not a delivery: no phase 2 and not in the delivered list', () => {
    const s = co(12), d = won('clinic'); put(s, d);
    closeOut(s, d, CL.clinic!, 'x');
    expect(deliveredProjects(s)).toEqual([]);
    let n = 0; phase2Offers(s, { rng: () => 0, dirOn: () => false }, () => n++);
    expect(n).toBe(0);
    s.month += 5;
    const c = newClose(s); runProjects(s, c, penv(() => 0));
    expect(c.rev).toBe(0);
  });
  it('stopping a project from the event frees the people on it', () => {
    const s = co(), d = won('clinic'); put(s, d); s.team = [person('a', 'clinic')];
    s.inv = [{ no: 1, id: 'clinic', st: 'paid', base: 300_000 }]; // what was paid can be given back (audit 2026-12-24 EV-22)
    const e = env();
    xevTable(() => s, e).sunk!.fx.stop!({ k: 'sunk', t: 'clinic' } as never);
    expect(s.team[0]!.as).toBe('');
    expect(d.termd).toBe(1);
    expect(e.xc[0]![1]).toBeCloseTo(100_000, 6);
  });
});

describe('balance sheet (LG-12)', () => {
  it('shows a tax refund due and half-year tax paid in advance as assets', () => {
    const s = co(), a = balanceSheet(s, client);
    s.citRef = { a: 40_000, m: 17 } as never; s.p51Paid = 25_000 as never;
    const b = balanceSheet(s, client);
    expect(b.tA - a.tA).toBe(65_000);
    expect(b.eq - a.eq).toBe(65_000);
  });
  it('paying the half-year tax does not change equity', () => {
    const s = co(8); s.pnd51 = { a: 30_000, m: 8 } as never;
    const before = balanceSheet(s, client).eq;
    calendarItems(s, newClose(s), 0);
    expect(s.cash).toBe(970_000);
    expect(balanceSheet(s, client).eq).toBeCloseTo(before, 6);
  });
});

describe('subcontract (LG-14)', () => {
  it('its people are locked until it ends, then free', () => {
    const s = co(5); s.team = [person('a', 'sales'), person('b', 'sales')];
    s.sub = { fee: 90_000, until: 6, ids: ['a'] } as never;
    expect([onSubcontract(s, 'a'), onSubcontract(s, 'b')]).toEqual([true, false]);
    expect(salesPower(s)).toBe(1);
    s.month = 7; calendarItems(s, newClose(s), 0);
    expect(s.sub).toBeNull();
    expect(s.team.map((p) => p.as)).toEqual(['', 'sales']);
    expect(onSubcontract(s, 'a')).toBe(false);
  });
});

describe('a paused project (LG-15)', () => {
  it('starts again when the client owes nothing, two months later at the earliest', () => {
    const s = co(5), d = won('startup', { paused: true, pausedM: 5 } as never); d.proj!.planM = 3; put(s, d);
    s.team = [person('a', 'startup')]; s.recv = [bill('startup', 1000)] as never;
    const month = () => { runProjects(s, newClose(s), penv(() => 0.5)); s.month++; };
    month(); s.recv = []; month();
    expect([d.paused, d.proj!.done]).toEqual([true, 20]);
    month();
    expect(d.paused).toBe(false);
    expect(d.proj!.done).toBeGreaterThan(20);
    expect(d.proj!.planM).toBe(6);
  });
  it('a pause from an old save (no month noted) can start again too', () => {
    const s = co(5), d = won('startup', { paused: true }); put(s, d); s.recv = [];
    runProjects(s, newClose(s), penv(() => 0.5));
    expect(d.paused).toBe(false);
  });
});

describe('change requests on government work (LG-16)', () => {
  const xev = (s: GameState, e: EventEnv) => xevTable(() => s, e).govcr!;
  it('the private change request event is never drawn for an agency', () => {
    for (const id of ['gov', 'district']) for (let i = 0; i < 60; i++) {
      const s = co(5); put(s, won(id, { evented: true } as never));
      drawEvent(s, { rng: mulberry32(i), client }, {});
      expect((s.event as { k: string } | null)?.k).not.toBe('cr');
    }
  });
  it('money comes only with a signed amendment', () => {
    const run = (v: string, roll: number) => {
      const s = co(5), d = won('gov', { due: 8 }); put(s, d); s.team = [person('a', 'gov')]; s.ap = 5;
      const e = env(() => roll); expect(xev(s, e).c()).toBe(true);
      const ev = { k: 'govcr', t: xev(s, e).t!() as string }; expect(xev(s, e).c()).toBe(false);
      xev(s, e).fx[v]!(ev as never);
      return { effort: d.proj!.effort, bills: e.bills.length, due: d.due, crV: Number(d.crV) || 0, ap: s.ap };
    };
    expect(run('amend', 0.1)).toMatchObject({ effort: 46, bills: 1, due: 9, ap: 4 });
    expect(run('amend', 0.99)).toMatchObject({ effort: 40, bills: 0, due: 8, crV: 0 });
    expect(run('verbal', 0.99)).toMatchObject({ effort: 46, bills: 0, crV: 0 });
    expect(run('verbal', 0.1).bills).toBe(1);
    expect(run('keep', 0.5)).toMatchObject({ effort: 40, bills: 0 });
  });
});

describe('quiz on the market (LG-17)', () => {
  const keys = ['govs', 'corp', 'sme'];
  it('knows a clear leader, a flat market and a tie', () => {
    expect(topSegment({ govs: 1, corp: 1.2, sme: 1 }, keys)).toBe('corp');
    expect(topSegment({ govs: 1, corp: 1, sme: 1 }, keys)).toBe('same');
    expect(topSegment(undefined, keys)).toBe('same');
    expect(topSegment({ govs: 1.2, corp: 1.2, sme: 1 }, keys)).toBeNull();
  });
});

describe('BA project score (LG-18)', () => {
  it('doing nothing earns no quality, and little value caps the grade at B', () => {
    const D = (content() as unknown as { SIMS: Record<string, SM.SimDef> }).SIMS.ba_p1!, S = SM.start(D, 7);
    while (!SM.endWeek(S, D).finished);
    expect(SM.score(S, D)).toMatchObject({ qual: 0, value: 0 });
    expect(['S', 'A']).not.toContain(SM.simGrade({ proc: 95, value: 49 }));
    expect(SM.simGrade({ proc: 95, value: 50 })).toBe('S');
  });
});

describe('performance bond (LG-20)', () => {
  it('stays locked 12 months after delivery, then comes back once; the forecast knows', () => {
    const s = co(10), d = won('gov', { pbond: 50_000, doneM: 10 } as never); d.proj!.done = 40; put(s, d); s.bonds = 50_000;
    s.month = 10 + BOND_HOLD - 1; releaseBonds(s, newClose(s));
    expect(s.cash).toBe(1_000_000);
    const month = 10 + BOND_HOLD, withBond = forecast(s, 3).find((r) => r.m === month)!.rin;
    d.pbond = 0; expect(withBond - forecast(s, 3).find((r) => r.m === month)!.rin).toBe(50_000); d.pbond = 50_000;
    s.month++; releaseBonds(s, newClose(s)); releaseBonds(s, newClose(s));
    expect([s.cash, s.bonds]).toEqual([1_050_000, 0]);
  });
});

describe('training school (LG-21)', () => {
  const run = (rng: () => number, months: number) => {
    const s = co(2); s.growth = { k: 'div', m: 2 } as never;
    const closes = Array.from({ length: months }, () => { const c = newClose(s); growthMonth(s, c, rng); s.month++; return c; });
    return { s, closes };
  };
  it('costs money for three months, then has VAT and running costs', () => {
    const { closes, s } = run(() => 0.5, 5);
    expect(closes.slice(0, SCHOOL.months).map((c) => [c.rev, c.cost])).toEqual([[0, SCHOOL.setup], [0, SCHOOL.setup], [0, SCHOOL.setup]]);
    expect(closes[3]!.rev).toBe(SCHOOL.start);
    expect(closes[3]!.cost).toBe(SCHOOL.fixed + SCHOOL.start * SCHOOL.trainers);
    expect(Number(s.vatDue)).toBeCloseTo((closes[3]!.rev + closes[4]!.rev) * CFG.VAT, 0);
  });
  it('may have to close', () => {
    expect(run(() => 0, 5).s.growth).toBeNull();
    let shut = 0; for (let i = 0; i < 300; i++) if (!run(mulberry32(i), 34).s.growth) shut++;
    expect(shut / 300).toBeGreaterThan(0.4); expect(shut / 300).toBeLessThan(0.8);
  });
});

describe('the startup goes out of business (LG-22)', () => {
  it('its project, invoices and MA end the same month, and only once', () => {
    const s = co(5), d = won('startup'); put(s, d);
    s.team = [person('a', 'startup')]; s.recv = [bill('startup', 400_000)] as never; s.ma = [{ id: 'startup', fee: 9, pts: 1, until: 20 }, { id: 'clinic', fee: 9, pts: 1, until: 20 }];
    const e = { rng: () => 0, client };
    expect(startupBust(s, e, [])).toBe(true);
    expect([(s.recv as unknown[]).length, s.team[0]!.as, (s.ma as { id: string }[]).map((m) => m.id)]).toEqual([0, '', ['clinic']]);
    const lost = pend(s); expect(lost).toBeGreaterThan(0);
    s.month++; expect(startupBust(s, e, [])).toBe(false);
    expect(pend(s)).toBe(lost);
  });
  it('an old save with a bust startup is closed too; long after delivery it is safe', () => {
    const s = co(9); put(s, won('startup', { bust: true }));
    expect(startupBust(s, { rng: () => 0.99, client }, [])).toBe(true);
    const s2 = co(20), d = won('startup', { doneM: 10 }); d.proj!.done = 40; put(s2, d);
    expect(startupBust(s2, { rng: () => 0, client }, [])).toBe(false);
  });
});

describe('risk of private work, and a start for government companies (LG-09)', () => {
  const milestone = (id: string, d: Partial<Deal>, rolls: number[]) => {
    const s = co(4), x = won(id, d); x.proj!.ms = []; x.proj!.done = 19.9; put(s, x); s.team = [person('a', id)];
    let i = 0; runProjects(s, newClose(s), penv(() => rolls[i++ % rolls.length]!));
    return { effort: x.proj!.effort, m: (s.recv as Receivable[])[0]?.m };
  };
  it('a failed acceptance costs unpaid work before the invoice, and the client may pay late', () => {
    expect(milestone('clinic', {}, [0.9, 0.99])).toEqual({ effort: 40 + 40 * PRIVATE.rework, m: undefined }); // no invoice yet (audit 2026-12-24 FN-11)
    expect(milestone('clinic', {}, [0.1, 0.1, 0.9])).toEqual({ effort: 40, m: 7 });
    expect(milestone('clinic', {}, [0.1, 0.99])).toEqual({ effort: 40, m: 5 });
  });
  it('acceptance criteria agreed at kick-off lower both risks', () => {
    const ko = { ko: { acc: 'x' } } as never;
    expect(milestone('clinic', ko, [0.75, PRIVATE.late * 0.75])).toEqual({ effort: 40, m: 5 });
    expect(milestone('clinic', {}, [0.75, PRIVATE.late * 0.75])).toEqual({ effort: 40 + 40 * PRIVATE.rework, m: undefined });
    expect(milestone('clinic', {}, [0.1, PRIVATE.late * 0.75]).m).toBeGreaterThan(5);
  });
  it('a government-focused company gets direct-award leads in its first year', () => {
    const lead = (focus: string, m: number) => { const s = co(m); s.profile!.focus = focus; rollInbound(s, { rng: () => 0.99, dirOn: () => false }); return s.inbound; };
    for (const m of GOV_START) { expect(lead('gov', m)).toBe('govs'); expect(lead('priv', m)).toBeFalsy(); }
    expect(GOV_START.filter((m) => m <= 12 && cal(m) !== 10)).toEqual(GOV_START);
  });
});

describe('joint venture (round 8: LG-09, LG-28)', () => {
  it('we hold the smaller part, of the money and of the work', () => {
    expect(JV_SHARE).toBeLessThan(0.5);
    expect([jvShare('jv'), jvShare('self'), jvShare(undefined)]).toEqual([JV_SHARE, 1, 1]);
  });
});
