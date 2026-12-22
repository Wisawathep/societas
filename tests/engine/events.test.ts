// Event choices cannot be guessed from their place, length or risk tag (review 2026-12-22 H2, LG-19).
import { describe, expect, it } from 'vitest';
import { EVENTS, shownChoices } from '../../src/engine/events';
import { fresh, type GameState } from '../../src/engine/state';

const all = Object.entries({ ...EVENTS.xev, ...EVENTS.base }).map(([k, e]) => ({ k, o: e.o, best: e.o.filter(([v]) => e.q![1][v] === 2).map(([v]) => v) }));
const share = (f: (e: (typeof all)[number]) => boolean) => all.filter(f).length / all.length;
const co = (name: string, month: number) => ({ ...fresh(), month, profile: { name } }) as unknown as GameState;

describe('event choices do not give the answer away', () => {
  it('every event has at least one best choice and a known risk level on each', () => {
    expect(all).toHaveLength(25);
    for (const e of all) {
      expect(e.best.length, e.k).toBeGreaterThan(0);
      for (const [, l, r, h] of e.o) { expect(l && h, e.k).toBeTruthy(); expect(['ต่ำ', 'กลาง', 'สูง'], e.k).toContain(r); }
    }
  });
  it('the best choice is the longest, or the shortest, about as often as chance (with and without the hint)', () => {
    for (const text of [([, l]: string[]) => l!, ([, l, , h]: string[]) => l! + h!]) for (const end of [Math.max, Math.min]) {
      const s = share((e) => { const L = end(...e.o.map((o) => text(o).length)); return e.o.some((o) => text(o).length === L && e.best.includes(o[0])); });
      expect(s).toBeGreaterThan(0.2);
      expect(s).toBeLessThanOrEqual(0.45);
    }
  });
  it('a low risk tag does not mean best: some safe choices give up an opportunity, some best ones carry risk', () => {
    const low = all.flatMap((e) => e.o.filter((o) => o[2] === 'ต่ำ').map((o) => e.best.includes(o[0])));
    expect(low.filter(Boolean).length / low.length).toBeLessThanOrEqual(0.6);
    expect(share((e) => e.o.some((o) => o[2] === 'ต่ำ' && e.best.includes(o[0])))).toBeLessThanOrEqual(0.5);
    expect(all.some((e) => e.o.some((o) => o[2] === 'สูง' && e.best.includes(o[0])))).toBe(true);
  });
  it('choices are shuffled: the first one is best about as often as chance', () => {
    let first = 0, n = 0, chance = 0;
    for (const e of all) for (let m = 1; m <= 36; m++) for (const name of ['A', 'NewGent', 'บริษัททดสอบ']) {
      const o = shownChoices(co(name, m), e.k, e.o);
      expect(o.map((x) => x[0]).sort()).toEqual(e.o.map((x) => x[0]).sort());
      n++; chance += e.best.length / e.o.length;
      if (e.best.includes(o[0]![0])) first++;
    }
    expect(Math.abs(first - chance) / n).toBeLessThan(0.05);
  });
  it('a postponed event keeps its order, and the content is not changed', () => {
    const e = EVENTS.xev.outage!, before = JSON.stringify(e.o), s = co('A', 5);
    expect(shownChoices(s, 'outage', e.o)).toEqual(shownChoices(structuredClone(s), 'outage', e.o));
    expect(JSON.stringify(e.o)).toBe(before);
  });
});
