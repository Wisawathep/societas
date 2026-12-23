// Real-world numbers used by the engine. Values come from the legacy build (extracted to
// src/content/legacy/CFG.json) and must be re-verified before trusting them; see the
// knowledge-base doc for sources. Keep the legacy key names so saves and content line up.
import raw from '../content/legacy/CFG.json';

export interface Config {
  SSO_RATE: number; SSO_CAP: number;
  OFFICE: number; TOOLS: number;
  WHT_PRIVATE: number; WHT_GOV: number; WHT_E: number;
  TECH_PASS: number; SME_PREF: number; UTIL_T: number; CARD_CAP: number; FACTOR: number;
  BID_BOND: number; PERF_BOND: number;
  OD_LIMIT: number; OD_RATE: number;
  FREELANCE: number; MONTHS: number; AP: number;
  GOV_FINE_MONTH: number; BID_BOND_MIN: number; VAT: number; MA_RATE: number;
  /** Employee welfare fund: smallest team that must join, employer share of pay until 2031. */
  WELFARE_MIN: number; WELFARE_RATE: number;
}

export const CFG: Readonly<Config> = Object.freeze(raw as Config);
