import { expect, it } from 'vitest';
import { mulberry32 } from '../../src/engine/rng';

it('seeded rng is reproducible and in [0,1)', () => {
  const a = mulberry32(42), b = mulberry32(42);
  const xs = Array.from({ length: 1000 }, a);
  expect(xs).toEqual(Array.from({ length: 1000 }, b));
  expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
});
