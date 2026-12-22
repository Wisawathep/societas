/** 1234 -> "1,234 ฿", with a no-break space so the sign never wraps onto its own line. */
export const baht = (n: number) => `${(Math.round(n) || 0).toLocaleString('th-TH')}\u00a0฿`;
