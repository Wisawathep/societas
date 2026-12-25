// How a project's work is made and checked: AI assistance (more output, but somebody has to review
// it) and checking by risk level (low, medium and high risk work each get their own check).
// A project where the player never chose anything works exactly as before: no AI, and a colleague
// checks everything ("standard"), which is the 1.0 all numbers here are relative to.
import { clamp } from './rng';
import { projectV, testedV, type Client, type Deal, type Project } from './projects';
import type { Employee, GameState } from './state';
import workJson from '../content/work.json';

export const WORK = workJson;
/** 0 the author checks, 1 a colleague checks (standard), 2 someone independent checks and tests again. */
export type Check = 0 | 1 | 2;
export type Plan = [low: Check, mid: Check, high: Check];
export type AiUse = 0 | 1 | 2;

/** Balance numbers of the game (estimates, not measured values). */
export const CHECK = {
  /** Share of low, medium and high risk work in a low, medium and high risk project. */
  mix: [[0.6, 0.3, 0.1], [0.4, 0.4, 0.2], [0.25, 0.4, 0.35]],
  /** Harm done by a defect that slips through, per risk level of the work. */
  harm: [1, 3, 8],
  /** Share of the working time each check takes, and share of defects it misses. */
  time: [0.03, 0.1, 0.22], miss: [0.55, 0.3, 0.08],
  /** Review work per point of AI output under each check. */
  need: [0.3, 1, 1.6],
  /** How much worse defects are for the client, per project risk. */
  severity: [0.7, 1, 1.4],
};
export const AI_WORK = {
  /** More output, and the part of the output that AI wrote and a person must review. */
  boost: [0, 0.25, 0.6], share: [0, 0.35, 0.7],
  /** Tools per person and month: a ~$20 seat, or a ~$125 seat (list prices, November 2026). */
  fee: [0, 700, 4_000],
  /** Defects per point of AI output: read by its author only, by a colleague, by an independent tester, or shipped without review (audit 2026-12-25 PH2-02). Of what ships unreviewed only `rawYield` counts as progress: the rest is written again later (BL2-02). */
  leak: [0.1, 0.03, 0.008], raw: 0.4, rawYield: 0.4,
  /** Points reviewed per month and skill level, by role. */
  review: {
    'Senior Developer': 0.6, 'QA Engineer': 0.5, 'System Analyst (SA)': 0.4, 'Business Analyst (BA)': 0.2, 'DevOps Engineer': 0.2, 'Junior Developer': 0.1, 'UX/UI Designer': 0.1,
  } as Readonly<Record<string, number>>,
};

const STANDARD: Plan = [1, 1, 1];
const n = (x: unknown) => (typeof x === 'number' ? x : 0);
const members = (s: GameState, d: Deal) => s.team.filter((p) => p.as === d.id);
export const planOf = (d: Deal): Plan => (d.proj?.ctl as Plan | undefined) ?? STANDARD;
export const aiOf = (d: Deal): AiUse => (n(d.proj?.ai) as AiUse);

/** Risk of the whole project (0 low, 1 medium, 2 high) and why. */
export function projectRisk(d: Deal, c: Pick<Client, 'type' | 'name' | 'budget'> & { options?: unknown }): { level: 0 | 1 | 2; why: string } {
  const opt = (c.options as { id: string; name?: string }[] | undefined)?.find((o) => o.id === d.opt)?.name ?? '';
  const R = WORK.reasons;
  if (c.type === 'gov') return { level: 2, why: R.gov };
  if (WORK.sensitive.some((w) => `${c.name} ${opt}`.includes(w))) return { level: 2, why: R.data };
  if (c.type.startsWith('gov')) return { level: 1, why: R.agency };
  if (c.budget >= 900_000) return { level: 1, why: R.big };
  return { level: 0, why: R.small };
}

/** An independent check needs a second person on the project; alone it is only the standard one. */
export const effectivePlan = (s: GameState, d: Deal): Plan => {
  const alone = members(s, d).length < 2;
  return planOf(d).map((x) => (alone && x === 2 ? 1 : x)) as Plan;
};

const mixSum = (level: number, f: (tier: number) => number) => CHECK.mix[level]!.reduce((a, m, i) => a + m * f(i), 0);
/** Team speed under a plan, 1 = standard checks. */
export const planSpeed = (plan: Plan, level: number) => (1 - mixSum(level, (i) => CHECK.time[plan[i]!]!)) / (1 - CHECK.time[1]!);
/** Harm that slips through under a plan, 1 = standard checks. */
export const planLeak = (plan: Plan, level: number) => mixSum(level, (i) => CHECK.harm[i]! * CHECK.miss[plan[i]!]!) / mixSum(level, (i) => CHECK.harm[i]! * CHECK.miss[1]!);
/** Defects per reviewed point of AI output under a plan, weighted by the harm they do. */
export const aiLeak = (plan: Plan, level: number) => mixSum(level, (i) => CHECK.harm[i]! * AI_WORK.leak[plan[i]!]!) / mixSum(level, (i) => CHECK.harm[i]!);
/** Review work per point of AI output under a plan. */
export const planNeed = (plan: Plan, level: number) => mixSum(level, (i) => CHECK.need[plan[i]!]!);

/** Points of AI output the people on the project can review in a month, under standard checks. */
export const reviewCapacity = (s: GameState, d: Deal) =>
  members(s, d).reduce((a, p: Employee) => a + p.k * (0.6 + p.m / 250) * 1.6 * (p.h === s.month ? 0.5 : 1) * (AI_WORK.review[p.r] ?? 0), 0);

/** An assistant helps beginners most and experts least (audit 2026-12-25 BL2-08; an estimate). */
const helpShare = (s: GameState, d: Deal) => { const m = members(s, d); return m.length ? m.reduce((a, p) => a + (p.k <= 2 ? 1 : p.k === 3 ? 0.7 : 0.4), 0) / m.length : 1; };

export interface AiMonth {
  /** Points finished: written by people, plus AI output that was reviewed or let through. */
  out: number;
  /** AI output made, the most that could be reviewed, reviewed, let through unreviewed, still waiting. */
  made: number; cap: number; reviewed: number; raw: number; wait: number;
}

/**
 * One month of AI-assisted work: `v` is what the team would finish without AI. AI output joins the
 * review queue; what is over the reviewers' capacity waits, or goes through unreviewed when the
 * player said so. Pure: the project screen uses it to show what to expect.
 */
export function aiMonth(s: GameState, d: Deal, level: number, v: number): AiMonth {
  const p = d.proj!, use = aiOf(d), queue = n(p.aiq);
  if (!use && !queue) return { out: v, made: 0, cap: 0, reviewed: 0, raw: 0, wait: 0 };
  const boost = AI_WORK.boost[use]! * (p.aiS === s.month ? 0.5 : 1); // the first month goes to learning the tools
  const want = v * (1 + boost * (use === 1 ? helpShare(s, d) : 1)), left = Math.max(0, p.effort - p.done - n(p.wait) - queue), total = Math.min(want, left);
  const made = total * AI_WORK.share[use]!;
  // time not spent making more goes to reviewing, so the queue always empties at the end
  const spare = want > 0 ? 1 - total / want : 0;
  const cap = v > 0 ? Math.max(1, reviewCapacity(s, d) * (1 + spare)) / planNeed(effectivePlan(s, d), level) : 0;
  const all = queue + made, reviewed = Math.min(all, cap), rest = all - reviewed;
  const raw = p.ship && v > 0 ? rest : 0;
  return { out: total - made + reviewed + raw * AI_WORK.rawYield, made, cap, reviewed, raw, wait: rest - raw };
}

/** Work points the project is expected to finish this month, with AI and its reviews. */
export const deliveryV = (s: GameState, d: Deal, c: Client) => {
  // with a QA on the team, work is only done once it is tested (audit 2026-12-24 PH-08)
  return testedV(s, d, aiMonth(s, d, projectRisk(d, c).level, projectV(s, d)).out);
};

/** The project's speed with AI and its reviews in an ordinary month, however little work is left. */
export const fullV = (s: GameState, d: Deal, c: Client) => testedV(s, d, aiMonth(s, { ...d, proj: { ...d.proj!, effort: 1e9 } }, projectRisk(d, c).level, projectV(s, d)).out);

/** Points taken off (or added to) the quality an acceptance test looks at: weak or strong checks, and unreviewed AI output. */
export function acceptanceShift(s: GameState, d: Deal, level: number): number {
  const p = d.proj!;
  return (p.ctl ? clamp((1 - planLeak(effectivePlan(s, d), level)) * 12, -12, 12) : 0) - Math.min(20, (n(p.raw) / p.effort) * 40);
}

/** Defects per point of people's own work for every 100% of extra leak (audit 2026-12-25 BL2-08: at 0.04 not checking paid better than checking). */
const OWN_LEAK = 0.08;
/** Defects added this month by weak checks and by AI output (people's own untested work is counted in runProjects). */
export function newDefects(s: GameState, d: Deal, level: number, done: number, ai: AiMonth, tested: boolean): number {
  const leak = planLeak(effectivePlan(s, d), level);
  return (done * OWN_LEAK * Math.max(0, leak - 1) + ai.reviewed * aiLeak(effectivePlan(s, d), level) + ai.raw * AI_WORK.raw) * CHECK.severity[level]! * (tested ? 0.5 : 1);
}

/** Monthly tool bill of a project. */
export const aiFee = (s: GameState, d: Deal) => AI_WORK.fee[aiOf(d)]! * members(s, d).length;

// ---------- player choices ----------

export function setAi(s: GameState, d: Deal, use: AiUse) {
  const p = d.proj!;
  if (use && use !== aiOf(d)) p.aiS = s.month;
  p.ai = use;
}
export const setShip = (d: Deal, on: boolean) => { d.proj!.ship = on; };
export function setCheck(d: Deal, c: Client, tier: 0 | 1 | 2, level: Check) {
  const plan = [...planOf(d)] as Plan;
  plan[tier] = level;
  const p = d.proj as Project & { ctl?: Plan };
  if (plan.every((x) => x === 1)) delete p.ctl; else { p.ctl = plan; p.risk = projectRisk(d, c).level; } // projectV knows no client
}
