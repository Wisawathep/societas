// AI-assisted work, checks by risk level and the code library (work.ts, library.ts).
import { describe, expect, it } from 'vitest';
import { newClose } from '../../src/engine/finance';
import { LIB, libAdd, libCondition, libFactor, libStale, libraryMonth, retireLib, setLibOwner } from '../../src/engine/library';
import { startContract, type ContractEnv } from '../../src/engine/negotiation';
import { personV, projectV, runProjects, type Client, type Deal, type ProjectEnv } from '../../src/engine/projects';
import { fresh, type GameState } from '../../src/engine/state';
import { AI_WORK, aiMonth, deliveryV, planLeak, planNeed, planSpeed, projectRisk, setAi, setCheck, setShip, type Plan } from '../../src/engine/work';

const sme = { name: 'ร้านค้า', who: 'เจ้าของ', type: 'priv', budget: 500_000, facts: {} } as unknown as Client;
const P = (id: string, r: string, k: number) => ({ id, n: id, r, k, s: 50_000, m: 75, as: 'x', h: 1 });
const small = () => [P('sr', 'Senior Developer', 4), P('j1', 'Junior Developer', 2), P('j2', 'Junior Developer', 2)];
const checked = () => [P('sr', 'Senior Developer', 4), P('s2', 'Senior Developer', 4), P('sa', 'System Analyst (SA)', 4), P('qa', 'QA Engineer', 4)];
const game = (team = small(), effort = 200) => {
  const s = fresh();
  s.month = 5; s.cash = 5e6; s.team = team as never;
  const d = { id: 'x', stage: 'won', price: 900_000, wonM: 1, term: '30/40/30', ko: {}, facts: [], proj: { done: 0, effort, q: 80, start: 1, rec: 0, planM: 99 } } as unknown as Deal;
  s.deals = [d] as never;
  return { s, d };
};
const env = (roll = 0.5, client = sme) => ({ rng: () => roll, client: () => client, projName: () => 'X', dirOn: () => false, repAdj() {}, portAdd() {}, outc() {} }) as unknown as ProjectEnv;
const run = (s: GameState, months: number, e = env()) => { let c = newClose(s); for (let i = 0; i < months; i++) { c = newClose(s); runProjects(s, c, e); s.month++; } return c; };

describe('project risk', () => {
  it('comes from the contract, the data and the size, with the reason', () => {
    const d = game().d, r = (x: Partial<Client>) => projectRisk(d, { ...sme, ...x }).level;
    expect([r({}), r({ budget: 900_000 }), r({ type: 'govs' }), r({ type: 'gov' }), r({ name: 'คลินิกทันตกรรม' })]).toEqual([0, 1, 1, 2, 2]);
  });
});

describe('checks by risk level', () => {
  const byRisk: Plan = [0, 1, 2], light: Plan = [0, 0, 0], strict: Plan = [2, 2, 2];
  it('standard checks are the 1.0 of both speed and harm', () => {
    for (const l of [0, 1, 2]) { expect(planSpeed([1, 1, 1], l)).toBeCloseTo(1, 9); expect(planLeak([1, 1, 1], l)).toBeCloseTo(1, 9); }
  });
  it('light is fast and harmful, strict is slow and safe, by risk is safer at about the same speed', () => {
    for (const l of [0, 1, 2]) {
      expect(planSpeed(light, l)).toBeGreaterThan(1.05); expect(planLeak(light, l)).toBeGreaterThan(1.7);
      expect(planSpeed(strict, l)).toBeLessThan(0.9); expect(planLeak(strict, l)).toBeLessThan(0.3);
      expect(Math.abs(planSpeed(byRisk, l) - 1)).toBeLessThan(0.05); expect(planLeak(byRisk, l)).toBeLessThan(l ? 0.8 : 1);
    }
    expect(planNeed(byRisk, 0)).toBeLessThan(1);
  });
  it('changes speed and defects; back to standard leaves no trace', () => {
    const { s, d } = game(), v = projectV(s, d);
    for (const i of [0, 1, 2] as const) setCheck(d, sme, i, 0);
    expect(projectV(s, d)).toBeCloseTo(v * planSpeed(light, 0), 9);
    const std = game(); run(s, 3); run(std.s, 3);
    expect(d.proj!.debt).toBeGreaterThan(std.d.proj!.debt! * 1.5);
    for (const i of [0, 1, 2] as const) setCheck(d, sme, i, 1);
    expect(d.proj!.ctl).toBeUndefined();
  });
  it('an independent check needs a second person', () => {
    const { s, d } = game([P('sr', 'Senior Developer', 4)]), v = projectV(s, d);
    for (const i of [0, 1, 2] as const) setCheck(d, sme, i, 2);
    expect(projectV(s, d)).toBeCloseTo(v, 9);
  });
  it('decides who passes the acceptance test', () => {
    const fails = (tier?: 0 | 2) => {
      const { s, d } = game(small(), 20);
      d.proj!.done = 9.9;
      if (tier !== undefined) for (const i of [0, 1, 2] as const) setCheck(d, sme, i, tier);
      const c = newClose(s); runProjects(s, c, env(0.65)); // quality 80 - 15 = 65 is the edge
      return c.lines.some(([l]) => /ตรวจรับงวด \d ไม่ผ่าน/.test(l));
    };
    expect(fails(0)).toBe(true); expect(fails(2)).toBe(false);
  });
});

describe('AI-assisted work', () => {
  it('without AI a month is the same as before', () => {
    const { s, d } = game();
    expect(aiMonth(s, d, 0, 12)).toMatchObject({ out: 12, wait: 0 });
    run(s, 1);
    expect(d.proj).not.toHaveProperty('aiq'); expect(d.proj).not.toHaveProperty('raw');
  });
  const speed = (team: ReturnType<typeof small>, use: 0 | 1 | 2) => { const { s, d } = game(team); setAi(s, d, use); d.proj!.aiS = 1; return aiMonth(s, d, projectRisk(d, sme).level, projectV(s, d)).out / projectV(s, d); };
  it('helps a small team a little, but a lot of AI with one reviewer is slower than none', () => {
    expect(speed(small(), 1)).toBeGreaterThan(1.05); expect(speed(small(), 1)).toBeLessThan(1.25);
    expect(speed(small(), 2)).toBeLessThan(1);
  });
  it('pays off when there are enough reviewers', () => expect(speed(checked(), 2)).toBeGreaterThan(1.2));
  it('reviewing by risk frees reviewers', () => {
    const { s, d } = game(); setAi(s, d, 2); d.proj!.aiS = 1;
    const before = deliveryV(s, d, sme);
    setCheck(d, sme, 0, 0); setCheck(d, sme, 2, 2);
    expect(deliveryV(s, d, sme)).toBeGreaterThan(before);
  });
  it('output over the review capacity waits, or goes to the client with its defects', () => {
    const a = game(), b = game();
    for (const { s, d } of [a, b]) setAi(s, d, 2);
    setShip(b.d, true);
    const c = run(a.s, 3); run(b.s, 3);
    expect(a.d.proj!.aiq).toBeGreaterThan(5); expect(a.d.proj!.raw).toBe(0);
    expect(c.lines.some(([l]) => l.includes('รอคนตรวจ'))).toBe(true); expect(c.learn).toContain('aireview');
    expect(b.d.proj!.aiq).toBe(0); expect(b.d.proj!.done).toBeGreaterThan(a.d.proj!.done);
    expect(b.d.proj!.debt).toBeGreaterThan(a.d.proj!.debt! + 2);
  });
  it('the queue always empties, so the project ends, also after switching AI off', () => {
    for (const stop of [false, true]) {
      const { s, d } = game(small(), 40); setAi(s, d, 2);
      run(s, 2); if (stop) setAi(s, d, 0);
      run(s, 10);
      expect(d.proj!.done).toBe(d.proj!.effort); expect(d.proj!.aiq).toBeCloseTo(0, 6); expect(d.doneM).toBeGreaterThan(0);
    }
  });
  it('the tools cost money per person, counted in the project', () => {
    const { s, d } = game(), cash = s.cash; setAi(s, d, 2);
    const c = run(s, 1), fee = AI_WORK.fee[2]! * 3;
    expect(cash - s.cash).toBe(fee); expect(c.cost).toBe(fee);
    expect(c.lines).toContainEqual(['ค่าเครื่องมือ AI (X)', -fee]);
  });
});

describe('code library', () => {
  const lib = (q?: number) => { const s = fresh(); s.month = 5; s.lib = { sme: 2 }; if (q !== undefined) s.libQ = { sme: q }; s.team = small() as never; return s; };
  it('old saves keep their full saving', () => { expect(libFactor(lib(), 'sme')).toBeCloseTo(0.84, 9); expect(libFactor(lib(), 'corp')).toBe(1); });
  it('ages without an owner, and recovers with one who has less time for projects', () => {
    const s = lib(), lines: [string, number][] = [], got: string[] = [];
    for (let i = 0; i < 16; i++) libraryMonth(s, lines, { sme: 'A' }, (k) => got.push(k));
    expect(libCondition(s, 'sme')).toBe(36); expect(libStale(s, 'sme')).toBe(true); expect(libFactor(s, 'sme')).toBe(1);
    expect(lines).toHaveLength(2); expect(got).toContain('reuse');
    const v = personV(s, s.team[0]!); setLibOwner(s, 'sr');
    expect(personV(s, s.team[0]!)).toBeCloseTo(v * (1 - LIB.time), 9);
    libraryMonth(s, lines, {}, () => {});
    expect(libCondition(s, 'sme')).toBe(36 + LIB.care * 4);
    s.team = []; libraryMonth(s, lines, {}, () => {});
    expect(s.libOwn).toBe('');
  });
  it('a new module refreshes it, retiring removes it', () => {
    const s = lib(40); libAdd(s, 'sme');
    expect(s.lib).toEqual({ sme: 3 }); expect(libCondition(s, 'sme')).toBe(60);
    retireLib(s, 'sme'); expect(libFactor(s, 'sme')).toBe(1);
  });
  it('a stale library brings old bugs into the next project', () => {
    const start = (s: GameState) => {
      const d = { id: 'n', stage: 'proposed', price: 500_000, term: '30/40/30', effort: 30 } as unknown as Deal;
      startContract(s, d, sme as never, () => 0.99, { repAdj() {}, news() {}, learn() {}, addRecv() {}, money: String, lib: libFactor(s, 'sme'), dcPt: 5000, strategy: 'cost', ewhtOn: false } as ContractEnv);
      return d.proj!;
    };
    expect(start(lib(20))).toMatchObject({ effort: 30, debt: LIB.bugs });
    expect(start(lib(90)).debt).toBeUndefined();
  });
});
