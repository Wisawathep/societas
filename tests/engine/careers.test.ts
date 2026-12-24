// Careers, development plans and the six-month review (src/engine/careers.ts).
import { describe, expect, it } from 'vitest';
import {
  CAREERS, COURSE_FEE, NO_PATH_AFTER, assess, calibrate, careerMonth, careerTodo, giveTitle, hrd, mentorsFor, noPath, ownFactor, planGain, planOf,
  ratingMorale, reviewDue, reviewees, setPlan, setWeight, startCareers, submitReview, togetherFactor, wants, type Band, type Evidence,
} from '../../src/engine/careers';
import { newClose } from '../../src/engine/finance';
import { concerns } from '../../src/engine/hr';
import { flightRisk } from '../../src/engine/people';
import { effSkill, projectV, type Deal } from '../../src/engine/projects';
import { CARDS } from '../../src/content/cards';
import type { Employee, GameState } from '../../src/engine/state';

const p = (id: string, x: object = {}): Employee => ({ id, n: id, r: 'Business Analyst (BA)', k: 3, s: 50000, m: 70, tr: '', h: 1, as: 'clinic', ...x });
const deal = (x: object = {}) => ({ id: 'clinic', stage: 'won', price: 1e6, wonM: 1, proj: { done: 1, effort: 500, q: 75, start: 1, ...x } }) as unknown as Deal;
const co = (team: Employee[], x: object = {}): GameState => ({ month: 2, cash: 1e6, ap: 10, over: false, profile: { office: 'cowork' }, team, deals: [deal()], recv: [], managed: [], cards: [], queue: [], fin: { rev: 0, cost: 0 }, hrd: { at: 1, from: 2, w: 'mix' }, ...x }) as unknown as GameState;
const names = Array.from({ length: 40 }, (_, i) => 'คน' + i);
/** A person who wants this track. */
const who = (tr: 'spec' | 'mgmt', skip = 0) => names.filter((n) => wants(p(n)) === tr)[skip]!;
/** Close months; returns the last close. */
function run(s: GameState, n = 1) {
  let c = newClose(s);
  for (let i = 0; i < n; i++) { c = newClose(s); careerMonth(s, c, s.deals as unknown as Deal[]); s.month++; }
  return c;
}

describe('without the career system nothing changes (parity with the legacy build)', () => {
  it('no factor, no concern line, no month step', () => {
    const s = co([p('a', { trk: 'spec' }), p('b')], { hrd: undefined, month: 30 }), before = JSON.stringify(s);
    expect([ownFactor(s, s.team[0]!), togetherFactor(s, s.team), noPath(s, s.team[1]!)]).toEqual([1, 1, false]);
    expect(concerns(s, s.team[1]!, String).join()).not.toContain('ถ้าได้เลือก');
    expect(concerns({ ...s, hrd: { at: 1, from: 2, w: 'mix' } } as GameState, s.team[1]!, String).join()).toContain('ถ้าได้เลือก');
    careerMonth(s, newClose(s), [deal()]);
    expect(JSON.stringify(s)).toBe(before);
    startCareers(s);
    expect(hrd(s)).toEqual({ at: 30, from: 31, w: 'mix' });
  });
});

describe('development plans', () => {
  it('real work moves a plan most, a course alone hardly moves it', () => {
    const a = who('spec'), s = co([p(a), p('ครู', { k: 5 })]);
    expect(setPlan(s, a, { tr: 'spec', mentor: 'ครู', course: true })).toBe('new');
    expect(s.ap).toBe(9);
    expect(planGain(s, s.team[0]!, [deal()])).toBe(1.75);
    expect(planGain(s, s.team[0]!, [deal({ ot: true })])).toBe(1.25);
    s.team[0]!.as = '';
    expect(planGain(s, s.team[0]!, [deal()])).toBe(0.75);
    s.team[1]!.leaving = 3;
    expect(planGain(s, s.team[0]!, [deal()])).toBe(0.25);
  });
  it('finishes after 3 months, costs the course each month, and waits for a decision', () => {
    const a = who('spec'), s = co([p(a), p('ครู', { k: 5 })]), pay = s.team[0]!.s;
    setPlan(s, a, { tr: 'spec', mentor: 'ครู', course: true });
    expect(ownFactor(s, s.team[1]!)).toBeCloseTo(0.9);
    const c = run(s, 3);
    expect(s.cash).toBe(1e6 - 3 * COURSE_FEE);
    expect(c.cost).toBe(COURSE_FEE);
    expect(planOf(s.team[0]!)!.done).toBe(4);
    expect(ownFactor(s, s.team[1]!)).toBe(1); // coaching is over
    expect(careerTodo(s).some(([, t]) => t.includes(a))).toBe(true);
    const m = s.team[0]!.m, r = giveTitle(s, a, true)!;
    expect([r.fit, r.dm, s.team[0]!.s, s.team[0]!.m]).toEqual([true, 10, Math.round(pay * 1.1), Math.min(100, m + 10)]);
    expect(ownFactor(s, s.team[0]!)).toBeCloseTo(1.1);
    expect(setPlan(s, a, { tr: 'mgmt' })).toBeNull();
  });
  it('a title against the wish, or without the raise, costs morale', () => {
    const a = who('spec'), done = { idp: { tr: 'mgmt', m: 1, pts: 4, done: 1 } };
    for (const [raise, dm] of [[true, -8], [false, -20]] as const) expect(giveTitle(co([p(a, done)]), a, raise)!.dm).toBe(dm);
    const s = co([p(a, done)]); run(s, 3);
    expect(s.team[0]!.m).toBeLessThan(70); // no answer for months
  });
  it('below skill 3 a finished plan gives experience, and the wrong track takes twice as long', () => {
    const a = who('mgmt'), s = co([p(a, { k: 2, xp: 1 })]);
    setPlan(s, a, { tr: 'spec' }); run(s, 7);
    expect(planOf(s.team[0]!)).toBeTruthy();
    run(s);
    expect([planOf(s.team[0]!), s.team[0]!.xp]).toEqual([undefined, 6]);
  });
  it('changing is free, a new track keeps half the progress, and nobody coaches three people', () => {
    const s = co([p('a'), p('b'), p('c'), p('ครู', { k: 5 })]);
    for (const id of ['a', 'b', 'c']) setPlan(s, id, { tr: 'spec', mentor: 'ครู' });
    expect([planOf(s.team[1]!)!.mentor, planOf(s.team[2]!)!.mentor]).toEqual(['ครู', undefined]);
    expect(mentorsFor(s, s.team[2]!)).toEqual([]);
    planOf(s.team[0]!)!.pts = 3; const ap = s.ap;
    expect(setPlan(s, 'a', { tr: 'mgmt', mentor: 'ครู' })).toBe('changed');
    expect([planOf(s.team[0]!)!.pts, s.ap]).toEqual([1.5, ap]);
    s.ap = 0; s.team.push(p('d'));
    expect(setPlan(s, 'd', { tr: 'spec' })).toBeNull();
  });
  it('no path for 9 months: morale falls and the flight risk rises; a plan ends it', () => {
    const s = co([p('a', { h: 1 })], { month: NO_PATH_AFTER }), risk = flightRisk(s, s.team[0]!);
    expect(noPath(s, s.team[0]!)).toBe(false);
    s.month++;
    expect(noPath(s, s.team[0]!)).toBe(true);
    expect(flightRisk(s, s.team[0]!)).toBe(risk + 1);
    const c = run(s);
    expect(s.team[0]!.m).toBe(68); expect(c.learn).toContain('idp');
    setPlan(s, 'a', { tr: 'spec' });
    expect(noPath(s, s.team[0]!)).toBe(false);
    // a save from before this system: nobody is upset the day it starts
    expect(noPath(co([p('a')], { month: 40, hrd: { at: 39, from: 40, w: 'mix' } }), p('a'))).toBe(false);
  });
});

describe('the review split changes how people work together', () => {
  const pair = (w: string, x: object = {}) => co([p('a', x), p('b')], { hrd: { at: 1, from: 2, w } });
  it('own work only slows shared projects, one person alone is not touched', () => {
    const v = (w: string) => { const s = pair(w); return projectV(s, s.deals[0] as unknown as Deal); };
    expect(v('solo') / v('mix')).toBeCloseTo(0.93);
    expect(v('team') / v('mix')).toBeCloseTo(1.03);
    expect(togetherFactor(pair('solo'), [p('a')])).toBe(1);
  });
  it('a lead helps the project only when they want to lead', () => {
    const f = (tr: 'spec' | 'mgmt') => { const s = pair('mix'); s.team[0] = p(who(tr), { trk: 'mgmt' }); expect(effSkill(s, s.team[0]!)).toBeLessThan(effSkill(s, s.team[1]!)); return togetherFactor(s, s.team); };
    expect([f('mgmt'), f('spec')]).toEqual([1.08, 1]);
  });
  it('the best people like own work to count, and dislike carrying others', () => {
    const m = (w: string) => { const s = pair(w, { k: 5 }); run(s); return s.team[0]!.m; };
    expect([m('solo'), m('mix'), m('team')]).toEqual([71, 70, 69]);
  });
  it('a change waits for the next round once this one has begun', () => {
    const s = co([p('a')]);
    expect(setWeight(s, 'team')).toBe('now');
    run(s);
    expect(setWeight(s, 'solo')).toBe('next');
    expect(hrd(s)).toMatchObject({ w: 'team', next: 'solo' });
    run(s, 4); // to the end of June
    expect(hrd(s)).toMatchObject({ w: 'solo', due: 7, dueW: 'team', from: 7 });
    expect(hrd(s)!.next).toBeUndefined();
  });
});

describe('the six-month review', () => {
  const june = (team: Employee[]) => { const s = co(team); run(s, 5); return s; };
  it('collects evidence from the work and opens in July', () => {
    const s = june([p('a', { k: 5 }), p('b', { k: 2 }), p('c', { as: '' })]);
    expect([s.month, reviewDue(s)]).toEqual([7, true]);
    const [a, b, c] = s.team.map((x) => assess(s, x));
    expect(a).toMatchObject({ team: 4, own: 4.8, score: 4.6, fair: 'high' });
    expect(b).toMatchObject({ team: 4, own: 1.2, score: 2, fair: 'low' });
    expect(c!.fair).toBe('ne'); // no work was given: not a low score
  });
  it('the shown numbers give the same band at the edges', () => {
    const s = co([p('a')], { month: 7, hrd: { at: 1, from: 7, w: 'mix', due: 7, dueW: 'mix' } });
    for (const w of ['solo', 'mix', 'team'] as const) for (let k = 1; k <= 5; k++) for (let q = 20; q <= 100; q++) {
      hrd(s)!.dueW = w;
      const x = assess(s, p('a', { k, rv: { m: 6, b: 6, q: q * 6, l: 0, h: 0 } satisfies Evidence }));
      const share = { solo: 1, mix: 3, team: 7 }[w], exact = (Math.round(x.team * 10) * share + Math.round(x.own * 10) * (10 - share)) / 100;
      expect(Math.abs(x.score - exact)).toBeLessThanOrEqual(0.05 + 1e-9);
      expect(x.fair).toBe(x.score < 2.5 ? 'low' : x.score < 3.5 ? 'meet' : 'high');
    }
  });
  it('fair ratings are accepted; too low hurts most; too kind costs the others', () => {
    expect([ratingMorale('low', 'high'), ratingMorale('low', 'ne'), ratingMorale('meet', 'meet'), ratingMorale('ne', 'meet')]).toEqual([-10, -12, 2, -5]);
    const fair: Record<string, Band> = { a: 'high', b: 'low', c: 'ne' }, team = () => [p('a', { k: 5 }), p('b', { k: 2 }), p('c', { as: '' })];
    const s = june(team()), rows = submitReview(s, fair)!;
    expect(rows.map((x) => x.dm)).toEqual([5, -2, 2]);
    expect(rows.every((x) => !x.bias)).toBe(true);
    expect([s.ap, reviewDue(s), s.team.some((x) => x.rv)]).toEqual([9, false, false]);
    const t = june(team()), kind = submitReview(t, { ...fair, b: 'high' })!;
    expect(kind.map((x) => x.dm)).toEqual([3, 2, 0]);
    expect(kind[1]!.bias).toBeTruthy();
  });
  it('needs a rating for everyone, and calibration points at the wrong ones', () => {
    const s = june([p('a', { k: 5 }), p('b', { k: 2 })]);
    expect(submitReview(s, { a: 'high' })).toBeNull();
    expect(calibrate(s, { a: 'low', b: 'low' })).toEqual(['a']);
    expect(s.ap).toBe(9);
    s.ap = 0;
    expect(submitReview(s, { a: 'high', b: 'low' })).toBeNull();
  });
  it('a review nobody gave costs the team morale, and newcomers are not reviewed', () => {
    const s = june([p('a')]); s.team.push(p('new', { h: 7 }));
    expect(reviewees(s).map((x) => x.id)).toEqual(['a']);
    const m = s.team[0]!.m; run(s);
    expect(s.team[0]!.m).toBe(m - 5);
    expect(hrd(s)!.due).toBeUndefined();
  });
});

it('every card this system unlocks exists, and the state survives a save', () => {
  for (const k of ['dualladder', 'idp', 'fairreview', 'teamreward', 'train']) expect(CARDS[k], k).toBeTruthy();
  expect(CAREERS.feelings.every(([a, b]) => a && b)).toBe(true);
  const s = co([p('a')]); setPlan(s, 'a', { tr: 'spec' }); run(s, 5);
  expect(JSON.parse(JSON.stringify(s))).toEqual(s);
});
