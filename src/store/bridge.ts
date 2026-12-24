// Bridge between the legacy game (which owns the state object S and re-renders with
// innerHTML) and React screens. Legacy render() calls publish(S); React components read the
// state through useLegacy and re-render. The state object is shared, not copied, so React
// must treat it as read-only and change the game only through legacy actions (buttons with
// data-act / data-go and selects with data-as are handled by legacy listeners on document).
import { create } from 'zustand';
import { flushSync } from 'react-dom';
import type { GameState } from '../engine/state';
import type { ExecAnswer } from '../ai';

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
export interface Risk { l: number; i: number; s: number; t: string; d: string; m: string; c: string; /** Deal id when the risk is about one project. */ p?: string }

/** An achievement rule (legacy ACH): progress f() returns [have, need]. */
export interface AchDef { id: string; g: string; tr: string; t: string; d: string; c: string; sec?: string; f(): [number, number] }

export interface LegacyHelpers {
  /** After a React screen changed the state through an engine function: log it, unlock a card, redraw and save. */
  commit(log: string, card?: string): void;
  /** Short client name for a deal id (legacy `projName`). */
  projName(id: string): string;
  /** Current screen id (legacy `VIEW`); screens with render side effects draw only when shown. */
  view(): string;
  /** Profile option labels and company colours (legacy `FOCUS`, `COLORS`). */
  focus(id: string): { t: string };
  color(id: string): string;
  /** Achievement rules (legacy ACH) and points. */
  achs(): AchDef[];
  achPts(): number;
  /** CEO competencies [key, label, score or null] (legacy COMP + compV). */
  competencies(): [string, string, number | null][];
  /** 6-month cash-flow forecast rows (legacy `forecast()`, ENGINE.forecast) and the current plan's GM target %. */
  forecast(): { m: string; rin: number; ein: number; out: number; end: number }[];
  planGm(): number;
  /** Selected mail id on the inbox screen (legacy `MSEL`). */
  mailSel(): string | null;
  /** Achievement filter on the achievements screen (legacy `AFILT`). */
  achFilter(): string;
  /** Learning-screen scores from legacy scoring (3 goals, acumen, financial literacy, blind spots, quiz %). */
  learnScores(): { lg: (number | null)[]; acumen: number | null; finlit: number | null; blind: [string, string, string][]; quizAcc: number | null };
  /** Business-outcome score 0-100 or null (legacy `outcV`), and the learning-progress chart (legacy HTML). */
  outcV(k: string): number | null;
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
  /** Weighted pipeline value (legacy `wPipe`, ENGINE.weightedPipeline). */
  wPipe(): number;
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
  /** Executive directives [role, label, hint, card] and this month's picks (legacy DIRS, dirSel). */
  directives(): { dirs: Record<string, [string, string, string, string]>; sel: string[] };
  /** Ask an executive through the AI sample capability (legacy `askExec`): the checked answer, null
   *  when the AI could not answer, 'gone' when another company was loaded meanwhile, undefined without AI. */
  askExec(role: string, q: string): Promise<ExecAnswer | null | 'gone' | undefined>;
  /** Mentor chat: this month's tips (legacy advise, filtered by mode), open it (marks tips seen),
   *  ask the AI mentor, take the monthly lesson (1 time point). */
  advTips(): [number, string, string, string][];
  /** Saved client meetings of this game, newest first (legacy loadMeets); null without a database. */
  meetHistory(): Promise<import('../ui/MeetingHistory').SavedMeeting[] | null>;
  advOpen(): void;
  askAdvisor(q: string): Promise<void>;
  mentor(): void;
  /** Whether the AI sample capability is available. */
  ai(): boolean;
  /** Title menu facts: DB available, filled save slots, slot count, game length, card count. */
  titleInfo(): { booted: boolean; db: boolean; slots: number; unread: number; nSlot: number; len: number; nCards: number };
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
