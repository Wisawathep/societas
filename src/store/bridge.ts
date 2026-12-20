// Bridge between the legacy game (which owns the state object S and re-renders with
// innerHTML) and React screens. Legacy render() calls publish(S); React components read the
// state through useLegacy and re-render. The state object is shared, not copied, so React
// must treat it as read-only and change the game only through legacy actions (buttons with
// data-act / data-go and selects with data-as are handled by legacy listeners on document).
import { create } from 'zustand';
import { flushSync } from 'react-dom';
import type { GameState } from '../engine/state';

interface LegacyStore { s: GameState | null; v: number }

export const useLegacy = create<LegacyStore>(() => ({ s: null, v: 0 }));

/**
 * Called by legacy render() after every state change. Flushed synchronously so React screens
 * show the state as of this render(), like the innerHTML they replace: legacy code sometimes
 * changes S and opens a modal without rendering again, and the screen must not show that yet.
 */
export function publish(s: GameState) {
  flushSync(() => useLegacy.setState((x) => ({ s, v: x.v + 1 })));
}

/** Legacy view helpers React still needs until they are ported (portraits are big SVG strings). */
/** One risk register row: likelihood, impact, score, title, detail, mitigation, card id. */
export interface Risk { l: number; i: number; s: number; t: string; d: string; m: string; c: string }

export interface LegacyHelpers {
  /** Portrait avatar HTML for a person (legacy `avatar`). */
  avatar(p: object): string;
  /** Short client name for a deal id (legacy `projName`). */
  projName(id: string): string;
  /** Client portrait HTML (legacy `clientAv`), optionally at a size. */
  clientAv(id: string, w?: number, h?: number): string;
  /** Current screen id (legacy `VIEW`); screens with render side effects draw only when shown. */
  view(): string;
  /** Profile option labels and company colours (legacy `FOCUS`, `COLORS`). */
  focus(id: string): { t: string };
  color(id: string): string;
  /** Reputation panel, CEO competency bars, achievement card, achievement list and points. */
  repHTML(): string;
  achCard(a: object): string;
  achs(): { id: string }[];
  achPts(): number;
  /** CEO competencies [key, label, score or null] (legacy COMP + compV). */
  competencies(): [string, string, number | null][];
  /** 6-month cash-flow forecast rows (legacy `forecast()`, ENGINE.forecast) and the current plan's GM target %. */
  forecast(): { m: string; rin: number; ein: number; out: number; end: number }[];
  planGm(): number;
  /** Selected mail id on the inbox screen (legacy `MSEL`) and its PESTEL/Cynefin tags. */
  mailSel(): string | null;
  pcHTML(mail: object): string;
  /** Achievement filter on the achievements screen (legacy `AFILT`). */
  achFilter(): string;
  /** Learning-screen scores from legacy scoring (3 goals, acumen, financial literacy, blind spots, quiz %). */
  learnScores(): { lg: (number | null)[]; acumen: number | null; finlit: number | null; blind: [string, string, string][]; quizAcc: number | null };
  /** Business-outcome score 0-100 or null (legacy `outcV`), and the learning-progress chart (legacy HTML). */
  outcV(k: string): number | null;
  lgSVG(): string;
  /** Current strategic plan (legacy `plan()`), strategy names and the learning-mode label. */
  plan(): object;
  strat(id: string): string;
  modeLabel(): string;
  /** Learning mode id (legacy `mode()`), BI content tables and the VRIO panel. */
  mode(): string;
  /** Whether the Cynefin "probe first" button shows for this choice set (legacy `probeBtn`). */
  probeShown(k: string): boolean;
  bi(): { SEGN: Record<string, string>; RIVALS: object[]; FF: [string, string][]; GROWTH: Record<string, [string, string, string]> };
  vrioRows(): [string, boolean, boolean, boolean, boolean][];
  /** Balance sheet + cash conversion cycle (legacy `bsData`; unlocks the balance/CCC cards). */
  bsData(): { m: string; A: [string, number][]; L: [string, number][]; cap: number; tA: number; tL: number; eq: number; ccc: { dso: number; duo: number; ccc: number; need: number } | null };
  /** SPIN facts + MEDDPICC card for a deal in discovery (legacy `reqHTML`). */
  reqHTML(d: object): string;
  /** Weighted pipeline value (legacy `wPipe`, ENGINE.weightedPipeline). */
  wPipe(): number;
  /** Sum of a reputation signal over the last n months (legacy `sigSum`). */
  sigSum(k: string, n: number): number;
  /** Project velocity with its current staff (legacy `projV`). */
  projV(d: object): number;
  /** True numbers known this month: a PM on the project or a deep audit (legacy `knownP`). */
  knownP(d: object): boolean;
  /** CPI and current gross margin when known, else null (legacy `cpiK`, `gmK`). */
  cpiK(d: object): number | null;
  gmK(d: object): number | null;
  /** A QA engineer works on the project (legacy `hasQA`). */
  hasQA(d: object): boolean;
  /** Team velocity in work points per month (legacy `teamV`). */
  teamV(): number;
  /** Direct cost per work point (legacy `costPt`). */
  costPt(): number;
  /** Dashboard to-do list [urgency, title, detail, action, id, label] (legacy `decisions`). */
  decisions(): [number, string, string, string, string, string][];
  /** Risk register rows, highest score first (legacy `risks`). */
  risks(): Risk[];
  /** This month's bottleneck [score, label, why, loop, view, button label] (legacy `bottleneck`; unlocks the ToC cards). */
  bottleneck(): [number, string, string, string[], string, string] | null;
  /** Response chosen for a risk in the last 2 months, and whether it can be transferred (legacy `rrDone`, `RRT`). */
  rrDone(c: string): { k: string; m: string } | null;
  rrTransfer(c: string): boolean;
  /** Dashboard finance numbers (legacy `dashFinData`). */
  dashFin(): { last: { rev: number; cost: number; dc?: number }; yv: number; yc: number; ydc: number; ex: [string, number][]; rev: number };
  /** Whether a learning card id exists (legacy `CARDS[id]`, incl. cards added at runtime). */
  hasCard(id: string): boolean;
  /** Monthly executive reports: [role, area, lines] (legacy `execReports`). */
  execReports(): [string, string, string[]][];
  /** Executive portrait (legacy `execAv`). */
  execAv(role: string): string;
  /** Executive directives [role, label, hint, card] and this month's picks (legacy DIRS, dirSel). */
  directives(): { dirs: Record<string, [string, string, string, string]>; sel: string[] };
  /** Ask an executive through the AI sample capability; writes the answer into #exa (legacy `askExec`). */
  askExec(role: string, q: string): Promise<void>;
  /** Whether the AI sample capability is available. */
  ai(): boolean;
  /** What an employee is doing now: work, ot, train, sales, idle, sad (legacy `pState`). */
  pState(p: object): string;
  /** Thai label of a pState value (legacy `PST[k][0]`). */
  pstLabel(k: string): string;
  /** Office roster card with the animated portrait (legacy `pcard`). */
  pcard(p: object, i: number): string;
  /** Title menu facts: DB available, filled save slots, slot count, game length, card count. */
  titleInfo(): { booted: boolean; db: boolean; slots: number; nSlot: number; len: number; nCards: number };
  /** Client record incl. AI-made clients added at runtime (legacy `CLIENTS[id]`). */
  client(id: string): any; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** Project as the CEO sees it: team-reported progress unless a PM or audit (legacy `viewP`). */
  viewP(d: object): any; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** Schedule status label (legacy `pstat`). */
  pstat(d: object): { s: string; c: string; spi?: number | null; known?: boolean };
}

let helpers: LegacyHelpers | null = null;

/** Called once by the legacy game before its first render. */
export function provide(h: LegacyHelpers) {
  helpers = h;
}

export function legacyHelpers(): LegacyHelpers {
  if (!helpers) throw new Error('legacy helpers not provided yet');
  return helpers;
}

/** Subscribe a component to every legacy render and return the current state. */
export function useGame(): GameState | null {
  const s = useLegacy((x) => x.s);
  useLegacy((x) => x.v);
  return s;
}
