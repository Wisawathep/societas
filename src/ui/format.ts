/** 1234 -> "1,234 ฿", with a no-break space so the sign never wraps onto its own line. */
export const baht = (n: number) => `${(Math.round(n) || 0).toLocaleString('th-TH')}\u00a0฿`;
/** 0.325 -> "32.5%": shares keep one decimal, so both sides add up to 100 (audit 2026-12-25 UI2-10). */
export const share = (x: number) => `${+(x * 100).toFixed(1)}%`;
/** Whole numbers for parts of `total` that add up to it: the largest fractions are rounded up (UI2-18). */
export function shareOut(total: number, parts: readonly number[]): number[] {
  const raw = parts.map((f) => total * f), out = raw.map(Math.floor), left = total - out.reduce((a, x) => a + x, 0);
  raw.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0]).slice(0, Math.max(0, left)).forEach(([, i]) => { out[i]!++; });
  return out;
}
