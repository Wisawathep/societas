// Thai tax, labour and procurement rules as pure functions. Each mirrors a legacy helper
// (name in the comment) and is checked against the legacy build in tests/legacy/parity.test.ts.
import { CFG } from './config';
import { yr } from './calendar';

/** Bid bond is required only for e-Bidding above 5M THB (legacy `bidBond`). */
export const bidBond = (budget: number): number => (budget > CFG.BID_BOND_MIN ? budget * CFG.BID_BOND : 0);

/** SME rates apply only with paid-up capital ≤5M and annual revenue ≤30M (Royal Decree 530). */
export const smeEligible = (paidUp: number, revenue: number): boolean => paidUp <= 5_000_000 && revenue <= 30_000_000;

/**
 * Corporate income tax estimate (legacy `cit`). SME: 0% up to 300k, 15% to 3M, 20% above.
 * A company that fails the SME test pays 20% from the first baht (review logic.md M5; the
 * legacy build always used SME rates).
 */
export const cit = (profit: number, sme = true): number => {
  if (profit <= 0) return 0;
  if (!sme) return profit * 0.2;
  const band = Math.min(profit, 3_000_000);
  return band > 300_000 ? (band - 300_000) * 0.15 + Math.max(0, profit - 3_000_000) * 0.2 : 0;
};

/** Employer social-security cap per person per month by game year (legacy `ssoCap`). */
export const ssoCap = (month: number): number => {
  const y = month ? yr(month) : 1;
  return y <= 3 ? 875 : y <= 6 ? 1000 : 1150;
};

/** Employer social-security contribution for one salary. */
export const sso = (salary: number, month: number): number => Math.min(salary * CFG.SSO_RATE, ssoCap(month));

/** e-WHT 1% applies until 31 Dec 2027 = game years 1-2 (legacy `ewhtOn`). */
export const ewhtOn = (month: number): boolean => yr(month) <= 2;

/** Withholding-tax rate the client deducts (legacy `whtR`). */
export const whtRate = (clientType: string, eWht: boolean, month: number): number =>
  String(clientType).startsWith('gov') ? CFG.WHT_GOV : eWht && ewhtOn(month) ? CFG.WHT_E : CFG.WHT_PRIVATE;

/** Severance in months of pay by tenure in months (LPA s.118, legacy `sevM`). */
export const severanceMonths = (tenure: number): number =>
  tenure >= 240 ? 400 / 30 : tenure >= 120 ? 10 : tenure >= 72 ? 8 : tenure >= 36 ? 6 : tenure >= 12 ? 3 : tenure >= 4 ? 1 : 0;

const PIT_BRACKETS: [number, number][] = [[150000, 0], [300000, 0.05], [500000, 0.1], [750000, 0.15], [1000000, 0.2], [2000000, 0.25], [5000000, 0.3], [Infinity, 0.35]];

/**
 * Estimated yearly personal income tax on a salary (legacy `pit`): 50% expense deduction capped
 * at 100,000, personal allowance 60,000 and the employee's social security; no other allowances.
 */
export function personalIncomeTax(annual: number, month: number): number {
  const net = Math.max(0, annual - Math.min(annual * 0.5, 100000) - 60000 - Math.min(annual * CFG.SSO_RATE, ssoCap(month) * 12));
  let t = 0, lo = 0;
  for (const [hi, r] of PIT_BRACKETS) { if (net > lo) t += (Math.min(net, hi) - lo) * r; lo = hi; }
  return t;
}
