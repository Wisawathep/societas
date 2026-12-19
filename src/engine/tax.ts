// Thai tax, labour and procurement rules as pure functions. Each mirrors a legacy helper
// (name in the comment) and is checked against the legacy build in tests/legacy/parity.test.ts.
import { CFG } from './config';
import { yr } from './calendar';

/** Bid bond is required only for e-Bidding above 5M THB (legacy `bidBond`). */
export const bidBond = (budget: number): number => (budget > CFG.BID_BOND_MIN ? budget * CFG.BID_BOND : 0);

/**
 * SME corporate income tax estimate (legacy `cit`): 0% up to 300k, 15% to 3M, 20% above.
 * Note: like the legacy build this ignores the SME eligibility test (paid-up ≤5M, revenue ≤30M).
 */
export const cit = (profit: number): number => {
  if (profit <= 0) return 0;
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
