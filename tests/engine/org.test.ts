import { describe, expect, it } from 'vitest';
import { newClose } from '../../src/engine/finance';
import { gainExperience, rollInbound } from '../../src/engine/month';
import { contractNeed, projectKnown, projectV, runProjects, wipLimit, type Deal, type ProjectEnv } from '../../src/engine/projects';
import {
  ADOPTION_LOSS, LEVEL_NEEDS, ORG_TEXT, PROCESSES, PROVEN, adoptionGain, dropProcess, experimentChance, followed, levelCheck, orgEffects, orgLevel, orgMonth, orgPace,
  ownerless, possibleOwners, provenBonus, quarterId, setOwner, setSplit, splitCost, splitPace, startProcess, type Org, type Prio, type ProcessId,
} from '../../src/engine/org';
import { fresh, type GameState } from '../../src/engine/state';
import { CARDS } from '../../src/content/cards';

const who = (id: string, x: object = {}) => ({ id, n: id, r: 'Senior Developer', k: 3, s: 50000, m: 75, tr: '', h: -9, as: 'a', ...x });
const project = (id = 'a', x: object = {}, p: object = {}): Deal => ({ id, stage: 'won', price: 900_000, wonM: 1, term: '30/40/30', ko: {}, facts: [], ...x, proj: { done: 10, effort: 100, q: 70, start: 1, planM: 6, ms: [], rec: 0, ...p } }) as unknown as Deal;
const co = (x: object = {}): GameState => ({ ...fresh(), month: 3, team: [who('p1'), who('p2'), who('p3'), who('p4')], deals: [project()], ...x }) as unknown as GameState;
const env = (roll = 0.99, on: string[] = []) => { const logs: string[] = []; let n = 0; return { rng: () => (n++, roll), dirOn: (k: string) => on.includes(k), log: (t: string) => { logs.push(t); }, logs, draws: () => n }; };
const org = (lv: number, a: Partial<Record<ProcessId, number>> = {}): Org => ({ lv, hist: [], p: Object.fromEntries(Object.entries(a).map(([k, v], i) => [k, { m: 1, own: 'p' + (1 + (i >> 1)), a: v }])) });
const act = (s: GameState) => s.deals as unknown as Deal[];

describe('a company that uses neither', () => {
  it('plays exactly as before: no effect, no state, no random number', () => {
    const s = co(), before = JSON.stringify(s), e = env(), c = newClose(s);
    orgMonth(s, c, act(s), e);
    expect(JSON.stringify(s)).toBe(before);
    expect([e.draws(), c.lines.length, orgPace(s), orgLevel(s), provenBonus(s, 'sme')]).toEqual([0, 0, 1, 1, 0]);
    expect(orgEffects(s)).toEqual({ accept: 0, q: 0, newcomer: 0.5, teaching: 0.9, known: false, wip: 0, speed: 1, gov: 0 });
  });
});

describe('the quarter split', () => {
  it('is free once a quarter, then costs a time point', () => {
    const s = co({ month: 4, ap: 1 });
    expect(quarterId(4)).toBe('Q2 ปี 1');
    expect([splitCost(s), setSplit(s, { i: 20, e: 10, seg: 'corp' }), s.ap]).toEqual([0, true, 1]);
    expect([splitCost(s), setSplit(s, { i: 10, e: 10, seg: 'corp' }), s.ap]).toEqual([1, true, 0]);
    expect(setSplit(s, { i: 0, e: 0, seg: 'corp' })).toBe(false);
    s.month = 7;
    expect(setSplit(s, { i: 0, e: 0, seg: 'corp' })).toBe(true);
  });
  it('refuses shares outside the rules', () => {
    for (const x of [{ i: 50, e: 0 }, { i: 0, e: 40 }, { i: 40, e: 30 }, { i: -10, e: 0 }, { i: 15, e: 0 }]) expect(setSplit(co(), { ...x, seg: 'sme' }), JSON.stringify(x)).toBe(false);
    expect(setSplit(co(), { i: 0, e: 10, seg: 'moon' as never })).toBe(false);
    expect(setSplit(co({ over: true }), { i: 10, e: 0, seg: 'sme' })).toBe(false);
  });
  it('slows projects, unless idle people can do that work', () => {
    const s = co(), full = projectV(s, act(s)[0]!);
    setSplit(s, { i: 20, e: 10, seg: 'sme' });
    expect(projectV(s, act(s)[0]!)).toBeCloseTo(full * 0.7);
    s.team[3]!.as = '';
    expect(splitPace(s)).toBeCloseTo(0.95); // one of four people is free
    s.team[2]!.as = '';
    expect(splitPace(s)).toBe(1);
  });
  it('tells how much of the speed signed work needs', () => {
    const s = co({ month: 1 });
    act(s)[0]!.proj!.effort = 10 + projectV(s, act(s)[0]!) * 6 * 0.8; // 80% of six months
    expect(contractNeed(s)).toBeCloseTo(0.8);
    setSplit(s, { i: 30, e: 0, seg: 'sme' });
    expect(contractNeed(s)).toBeCloseTo(0.8); // the need does not move with the split
    for (const p of s.team) p.as = '';
    expect(contractNeed(s)).toBe(Infinity);
    expect(contractNeed(co({ deals: [] }))).toBeNull();
  });
  it('investing gives everyone experience, also without a project', () => {
    const s = co({ deals: [] });
    gainExperience(s, env());
    expect(s.team[0]!.xp).toBeUndefined();
    setSplit(s, { i: 40, e: 0, seg: 'sme' });
    for (let i = 0; i < 10; i++) gainExperience(s, env());
    expect(s.team.every((p) => p.k === 4)).toBe(true);
  });
});

describe('market experiments', () => {
  const quarter = (roll: number, x: object = {}) => {
    const s = co({ month: 4, ...x }), e = env(roll);
    setSplit(s, { i: 0, e: 20, seg: 'corp' });
    for (; s.month <= 6; s.month++) orgMonth(s, newClose(s), act(s), e);
    s.month = 6;
    return { s, e, p: s.prio as Prio };
  };
  it('are decided once, at the end of the quarter', () => {
    const { s, e, p } = quarter(0.59);
    expect(e.draws()).toBe(1);
    expect(s.inbound).toBe('corp');
    expect(p.hist).toEqual([{ q: 'Q2 ปี 1', i: 0, e: 20, seg: 'corp', won: true }]);
    expect([provenBonus(s, 'corp'), provenBonus(s, 'sme')]).toEqual([PROVEN.bonus, 0]);
    s.month += PROVEN.months + 1;
    expect(provenBonus(s, 'corp')).toBe(0);
  });
  it('a failed try makes the next one in the same market likelier; another market starts over', () => {
    const { s, p } = quarter(0.61);
    expect([s.inbound, p.tries.corp, p.exp]).toEqual([undefined, 1, 0]);
    expect(experimentChance(60, 1)).toBeCloseTo(experimentChance(60, 0) + 0.1);
    expect([experimentChance(90, 5), experimentChance(0, 5)]).toEqual([0.75, 0]);
    s.month = 7; orgMonth(s, newClose(s), act(s), env());
    expect(p.exp).toBe(20);
    setSplit(s, { i: 0, e: 20, seg: 'govs' });
    expect(p.exp).toBe(0);
  });
  it('need people', () => { expect((quarter(0, { team: [] }).s.prio as Prio).hist[0]!.won).toBeUndefined(); });
  it('the lead keeps its market when another lead comes in the same month', () => {
    const s = co({ month: 7, inbound: 'corp', deals: [], profile: { name: 'x', focus: 'gov' } });
    rollInbound(s, { rng: () => 0, dirOn: () => false });
    expect(s.inbound).toBe('corp');
  });
});

describe('processes', () => {
  it('need a time point and an owner, who can hold two', () => {
    const s = co({ ap: 3, team: [who('p1'), who('p2', { k: 5 })] });
    expect(possibleOwners(s, 'kickoff').map((p) => p.id)).toEqual(['p2', 'p1']);
    expect([startProcess(s, 'kickoff', 'p1'), startProcess(s, 'kickoff', 'p1'), startProcess(s, 'goals', 'p1'), startProcess(s, 'people', 'p1')]).toEqual([true, false, true, false]);
    expect([s.ap, startProcess(s, 'people', 'p2'), startProcess(s, 'quality', 'p2')]).toEqual([1, true, false]);
    expect([setOwner(s, 'people', 'p1'), setOwner(s, 'goals', 'p2'), setOwner(s, 'people', 'p1')]).toEqual([false, true, true]);
    expect(dropProcess(s, 'goals')).toBe(true);
    s.team = s.team.filter((p) => p.id !== 'p1');
    expect(ownerless(s)).toEqual(['kickoff', 'people']);
  });
  it('are followed only when the company worked that way', () => {
    const s = co({ month: 5 }), A = act(s), d = A[0]!, f = (k: ProcessId, on = false) => followed(s, k, A, () => on);
    expect(PROCESSES.map((k) => f(k))).toEqual([true, false, false, false, false]);
    delete (d as { ko?: unknown }).ko; expect(f('kickoff')).toBe(false);
    expect(f('quality', true)).toBe(true);
    d.uat = 3; expect(f('quality')).toBe(true); d.uat = 2; expect(f('quality')).toBe(false);
    d.proj!.ctl = [1, 1, 2]; expect(f('quality')).toBe(true);
    d.proj!.ai = 1; d.proj!.ship = true; expect(f('quality', true)).toBe(false);
    delete d.proj!.ctl; delete d.proj!.ship;
    s.team[0]!.r = 'QA Engineer'; s.team[1]!.r = 'Project Manager (PM)';
    expect([f('quality'), f('numbers')]).toEqual([true, true]);
    s.team[0]!.oo = 3; expect(f('people')).toBe(false);
    s.team[1]!.oo = 5; expect(f('people')).toBe(true);
    s.okr = { q: 'Q1 ปี 1' }; expect(f('goals')).toBe(false);
    s.okr = { q: 'Q2 ปี 1' }; expect(f('goals')).toBe(true);
    expect(followed(s, 'kickoff', [], () => false)).toBeNull();
  });
  it('take hold when followed, fade when not or when the owner is gone, and wait without projects', () => {
    const s = co({ month: 1, org: org(1, { kickoff: 50, numbers: 50 }) }), P = (s.org as Org).p, c = newClose(s);
    orgMonth(s, c, act(s), env());
    expect([P.kickoff!.a, P.numbers!.a]).toEqual([50 + adoptionGain(0, 3), 50 - ADOPTION_LOSS]);
    expect(c.lines[0]![0]).toContain(ORG_TEXT.processes.numbers.t);
    P.kickoff!.a = 50; setSplit(s, { i: 20, e: 0, seg: 'sme' });
    orgMonth(s, newClose(s), act(s), env()); expect(P.kickoff!.a).toBeCloseTo(70);
    P.kickoff!.a = 50; orgMonth(s, newClose(s), [], env()); expect(P.kickoff!.a).toBe(50);
    P.kickoff!.own = 'gone'; orgMonth(s, newClose(s), act(s), env()); expect(P.kickoff!.a).toBe(40);
  });
  it('cost speed, twice as much in a very small team', () => {
    const s = co({ org: org(1, { kickoff: 0, numbers: 0 }) });
    expect(orgPace(s)).toBeCloseTo(0.98);
    s.team.pop(); expect(orgPace(s)).toBeCloseTo(0.96);
  });
});

describe('levels', () => {
  const close = (s: GameState) => { const e = env(), c = newClose(s); orgMonth(s, c, [], e); return { lv: orgLevel(s), c, e }; };
  it('move at quarter ends only, one step at a time', () => {
    const all = { kickoff: 100, quality: 100, numbers: 100 };
    expect(close(co({ month: 2, org: org(1, all) })).lv).toBe(1);
    const s = co({ month: 3, org: org(1, all) }), r = close(s);
    expect([r.lv, r.e.logs.length]).toEqual([2, 1]);
    s.month = 6; const r2 = close(s);
    expect([r2.lv, r2.c.learn]).toEqual([3, ['iso29110']]);
    s.month = 9; expect(close(s).lv).toBe(3); // three processes are not enough for level 4
  });
  it('fall when the company stops working that way, with some slack', () => {
    const at = (a: number) => close(co({ org: org(3, { kickoff: a, quality: a, numbers: a }) })).lv;
    expect([at(46), at(44)]).toEqual([3, 2]);
  });
  it('levels 4 and 5 need delivered projects, and margins close to the quote', () => {
    const P = { kickoff: 100, quality: 100, numbers: 100, people: 100, goals: 100 }, done = (id: string, actGM: number) => project(id, { doneM: 2, estGM: 0.4, actGM });
    const at = (lv: number, deals: Deal[], p: object = P) => close(co({ org: org(lv, p), deals })).lv;
    expect([at(3, []), at(3, [done('a', 0.1)])]).toEqual([3, 4]);
    expect(at(3, [done('a', 0.4)], { kickoff: 95, quality: 95, people: 95, goals: 95 })).toBe(3);
    expect([at(4, [done('a', 0.4)]), at(4, [done('a', 0.4), done('b', 0.2)]), at(4, [done('a', 0.4), done('b', 0.35)])]).toEqual([4, 4, 5]);
    expect(at(5, [])).toBe(5); // kept without checking deliveries again
  });
  it('give more at every level', () => {
    const at = (lv: number) => co({ org: org(lv) });
    expect([1, 2, 3, 4, 5].map((l) => orgEffects(at(l)).accept)).toEqual([0, 5, 10, 15, 20]);
    expect([1, 2, 3].map((l) => orgEffects(at(l)).q)).toEqual([0, 1, 2]);
    expect([projectKnown(at(3), project()), projectKnown(at(4), project())]).toEqual([false, true]);
    expect(wipLimit(at(4))).toBe(wipLimit(at(3)) + 1);
    expect(orgPace(at(5))).toBeCloseTo(1.12); // audit 2026-12-25 BL2-06
    const moved = (lv: number) => { const s = at(lv); s.asSnap = { p1: '', p2: 'a', p3: 'a', p4: 'a' }; return projectV(s, act(s)[0]!); };
    expect(moved(3)).toBeGreaterThan(moved(2));
  });
  it('a higher level fails acceptance less often', () => {
    const fails = (lv: number) => {
      const s = co({ month: 4, org: org(lv) }), d = act(s)[0]!; d.proj!.done = 49; d.proj!.ms = [];
      runProjects(s, newClose(s), { rng: () => 0.62, client: () => ({ name: 'ก', who: 'ก', type: 'sme', budget: 9e5, facts: {} }), projName: () => 'ก', dirOn: () => false, repAdj() {}, portAdd() {}, outc() {} } as unknown as ProjectEnv);
      return d.proj!.effort > 100;
    };
    expect([fails(1), fails(3)]).toEqual([true, false]);
  });
  it('every level and requirement has its text and card', () => {
    expect(Object.keys(ORG_TEXT.levels)).toEqual(['1', '2', '3', '4', '5']);
    for (const lv of Object.keys(LEVEL_NEEDS)) for (const x of levelCheck(co(), +lv)) expect(x.t).not.toMatch(/undefined|NaN/);
    for (const k of ['cmmi', 'iso29110', 'split702010']) expect(CARDS[k]?.src).toMatch(/^https:/);
  });
});
