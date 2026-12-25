// Fixed rules behind the screens from the 2026-12-25 audit (findings UI2-*, PH2-06, BL2-07).
import { describe, expect, it } from 'vitest';
import * as E from '../../src/engine';
import { share, shareOut } from '../../src/ui/format';
import offline from '../../src/content/offline-clients.json';

describe('utilization counts people whose project moves (UI2-02)', () => {
  const p = (id: string, r: string, as: string) => ({ id, n: id, r, as, k: 3, m: 70, s: 50000 }), d = (id: string) => ({ id, stage: 'won', proj: { done: 0, effort: 20, q: 70 } });
  it('an account manager alone on a project does not count', () => {
    const s = { month: 3, managed: [], team: [p('a', 'Senior Developer', 'x'), p('b', 'Junior Developer', 'x'), p('c', 'Account Manager', 'y')], deals: [d('x'), d('y')], profile: {} } as unknown as E.GameState;
    expect(E.billable(s, s.deals as never)).toEqual({ busy: 2, util: 67 });
    s.team[2]!.as = 'x'; expect(E.billable(s, s.deals as never)).toEqual({ busy: 3, util: 100 });
  });
});

describe('leaning on one client (UI2-03)', () => {
  const s = { month: 12, hist: [{ m: 5, rev: 720_000 }, { m: 8, rev: 982_800 }], deals: [{ id: 'clinic', doneM: 6, proj: { rec: 720_000 } }, { id: 'lost' }] };
  it('counts all income of the last 12 months', () => {
    expect(E.topClient(s)!.id).toBe('clinic'); expect(E.topClient(s)!.share).toBeCloseTo(0.423, 3);
    expect(E.topClient({ ...s, month: 20 })).toBeNull();
    expect(E.topClient({ month: 2, hist: [], deals: [] })).toBeNull();
  });
});

describe('why a proposal lost (UI2-17)', () => {
  const x = { fit: 0.95, price: 800_000, budget: 800_000, facts: 6, factsTotal: 6, knowsValue: true, trust: 60 };
  it('names only what really pulled it down', () => {
    expect(E.lossReasons(x)).toEqual([]);
    expect(E.lossReasons({ ...x, fit: 0.45 })).toEqual([expect.stringContaining('Pain')]);
    expect(E.lossReasons({ ...x, price: 960_000 })).toEqual(['ราคาเกินงบ 20%']);
    expect(E.lossReasons({ ...x, price: 400_000, facts: 2, trust: 20 })).toHaveLength(3);
  });
});

describe('a new client does not repeat the name of an open project (UI2-04)', () => {
  const all = Object.keys(offline.groups.corp.sectors);
  it('keeps the drawn business unless it is taken', () => {
    expect(E.freshSector(all[0]!, all, [])).toBe(all[0]);
    expect(E.freshSector(all[0]!, all, [`${all[0]}: ระบบนัดหมาย`])).toBe(all[1]);
    expect(E.freshSector(all.at(-1)!, all, [`${all.at(-1)}: ระบบ`])).toBe(all[0]);
    const n = E.freshSector(all[0]!, all, all.map((x) => `${x}: ระบบ`));
    expect(n).toBe(`${all[0]} (2)`);
    expect(E.offlineClient('corp', n, 1e6).facts).toEqual(E.offlineClient('corp', all[0]!, 1e6).facts);
  });
});

describe('numbers on screen add up (UI2-10, UI2-18)', () => {
  it('shares keep a decimal, WBS days add up to the total', () => {
    expect([share(0.325), share(1 - 0.325), share(1)]).toEqual(['32.5%', '67.5%', '100%']);
    for (const t of [110, 55, 87, 3]) expect(shareOut(t, [0.15, 0.1, 0.5, 0.15, 0.1]).reduce((a, x) => a + x, 0)).toBe(t);
  });
});
