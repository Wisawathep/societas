// Seeded RNG so engine runs are reproducible in tests and bot play. The legacy build used
// Math.random directly; new engine code takes an Rng argument instead.
export type Rng = () => number;

export const mulberry32 = (seed: number): Rng => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const pick = <T>(rng: Rng, xs: readonly T[]): T => {
  if (!xs.length) throw new Error('pick from empty list');
  return xs[Math.floor(rng() * xs.length)] as T;
};

export const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
