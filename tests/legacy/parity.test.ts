import { describe, expect, it } from 'vitest';
import { legacy } from './oracle';
import { bidBond, cit, ewhtOn, severanceMonths, ssoCap, whtRate } from '../../src/engine/tax';
import { cal, mLab, yr } from '../../src/engine/calendar';
import { fresh } from '../../src/engine/state';
import { parseState, summarize } from '../../src/engine/save';

const L = legacy();
const months = Array.from({ length: 120 }, (_, i) => i + 1);

describe('parity with legacy v9.1', () => {
  it('calendar', () => {
    for (const m of months) expect([cal(m), yr(m), mLab(m)]).toEqual([L.cal(m), L.yr(m), L.mLab(m)]);
  });
  it('CIT and bid bond over a range of amounts', () => {
    for (let x = -100_000; x <= 12_000_000; x += 37_337) {
      expect(cit(x)).toBeCloseTo(L.cit(x), 6);
      expect(bidBond(x)).toBeCloseTo(L.bidBond(x), 6);
    }
  });
  it('severance by tenure', () => {
    for (let t = 0; t <= 300; t++) expect(severanceMonths(t)).toBe(L.sevM(t));
  });
  it('SSO cap, e-WHT and WHT rate by month', () => {
    for (const m of months) {
      L.setS({ ...L.fresh(), month: m });
      expect(ssoCap(m)).toBe(L.ssoCap());
      expect(ewhtOn(m)).toBe(L.ewhtOn());
      for (const type of ['priv', 'gov', 'govs', 'corp'])
        for (const e of [true, false]) expect(whtRate(type, e, m)).toBe(L.whtR({ ewht: e }, { type }));
    }
  });
  it('fresh state matches', () => {
    expect(fresh()).toEqual(JSON.parse(JSON.stringify(L.fresh())));
  });
  it('save summary and role migration match', () => {
    const s = { ...fresh(), month: 7, cash: 1234.6, profile: { name: 'BotCo', color: '#e0001b', len: 36 },
      team: [{ id: 'a', n: 'A', r: 'Mid Developer', k: 4, s: 50000, m: 70 }, { id: 'b', n: 'B', r: 'QA Tester', k: 2, s: 30000, m: 70 }] };
    L.setS(JSON.parse(JSON.stringify(s)));
    const { at: _a, ...mine } = summarize(s as never);
    const { at: _b, ...theirs } = L.slotSum();
    expect(mine).toEqual(theirs);
    const parsed = parseState(JSON.stringify(s))!;
    expect(parsed.team.map((p) => p.r)).toEqual(L.migrate(JSON.parse(JSON.stringify(s))).team.map((p: { r: string }) => p.r));
  });
});
