// Team velocity and the monthly project step: MA renewals, work done per project, QA
// bottleneck, tech debt, quality, revenue by percentage of completion, milestones and
// invoices, delivery, late penalties. Ported from legacy `projV`/`qaCap`/`wipF` and the
// project block at the top of `endMonth`, in the same order (including RNG draws).
//
// Things that live in systems not yet ported (reputation, portfolio, outcome scores,
// directives, client catalogue) come in through ProjectEnv, so the legacy game passes its
// own functions and tests can pass fakes.
import { CFG } from './config';
import { cal } from './calendar';
import { clamp, type Rng } from './rng';
import { whtRate } from './tax';
import { addCost, addIncome, burn, employerSso, expense, type MonthClose, type Receivable } from './finance';
import { FIT_OK } from './sales';
import { ownFactor, togetherFactor } from './careers';
import { orgEffects, orgPace, splitPace } from './org';
import { LIB, libAdd, libraryMonth } from './library';
import { WORK, acceptanceShift, aiFee, aiMonth, aiOf, effectivePlan, newDefects, planLeak, planSpeed, projectRisk } from './work';
import type { Employee, GameState } from './state';
import rolesJson from '../content/legacy/ROLES.json';
import ceoJson from '../content/legacy/CEO_BG.json';
import termsJson from '../content/legacy/TERMS.json';

const ROLES = rolesJson as { r: string; w: number }[];
const CEO_BG = ceoJson as Record<string, { v: number }>;
const TERMS = termsJson as Record<string, { d: number; m: number; f: number }>;

export interface Client { name: string; who: string; type: string; budget: number; pay?: number; [k: string]: unknown }
export interface Project {
  done: number; effort: number; q: number; start?: number; planM?: number; ot?: boolean;
  wait?: number; cost?: number; debt?: number; rec?: number; ms?: number[]; msM?: Record<number, number>;
  /** Instalments that failed the client's acceptance test once: billed when the rework is done. */
  fix?: number[];
  /** Work that only repairs our own mistakes: never billed on a T&M contract. */
  rework?: number;
  hd?: number[]; bc?: number; ds?: number; [k: string]: unknown;
}
export interface Deal {
  id: string; stage: string; price: number; proj?: Project; term?: string; type?: string; facts?: string[];
  ko?: { acc?: unknown; scope?: unknown } | null; uat?: number; wonM?: number; due?: number; paused?: boolean; ewht?: boolean;
  pbond?: number; pbRet?: number; ip?: string; estGM?: number; actGM?: number; doneM?: number; maOffer?: boolean; fineT?: number;
  /** How well the sold scope fits the client's real pain (deals signed since 2026-12-22). */
  fit?: number;
  [k: string]: unknown;
}
export interface Ma { id: string; fee: number; pts: number; until: number; /** First month, when it waits for a free period to end. */ from?: number; w?: boolean; rn?: number; bug?: boolean; sla?: boolean; /** Share of this month's care nobody did, and the sum of it. */ miss?: number; bad?: number }

export interface ProjectEnv {
  rng: Rng;
  client(id: string): Client | undefined;
  /** Short project name for messages (legacy `projName`). */
  projName(id: string): string;
  /** Directive switched on this month (legacy `dirOn`). */
  dirOn(k: string): boolean;
  repAdj(x: number, who: string, why: string): void;
  portAdd(d: Deal, c: Client, p: Project): void;
  outc(k: string, v: number): void;
  /** Unlock a learning card right away (keeps the legacy order); without it keys go to MonthClose.learn. */
  learn?(k: string): void;
}

const learnOf = (c: MonthClose, e: ProjectEnv) => (k: string) => (e.learn ? e.learn(k) : c.learn.push(k));

const has = (s: GameState, r: string) => s.team.some((p) => p.r === r);
const n = (x: unknown) => (typeof x === 'number' ? x : 0);
const deals = (s: GameState) => s.deals as unknown as Deal[];
const ceoV = (s: GameState) => (s.profile ? CEO_BG[String(s.profile.ceo)]?.v ?? 0 : 0);
const managed = (s: GameState) => (s.managed as string[]).includes.bind(s.managed as string[]);

/** Role weight: how much of a developer's output the role adds to delivery. */
export const roleWeight = (r: string) => (ROLES.find((x) => x.r === r) ?? { w: 0.5 }).w;
/** Effective skill (legacy `ke`): new hires work at half speed in their first month. */
export const effSkill = (s: GameState, p: Employee) => (p.k + (p.tr === 'สายเร็ว' ? 0.5 : 0)) * (p.h === s.month ? 0.5 : 1) * (s.libOwn === p.id ? 1 - LIB.time : 1) * roleWeight(p.r) * ownFactor(s, p);
/** Work points per month for one person (legacy `pv`). */
export const personV = (s: GameState, p: Employee) => effSkill(s, p) * (0.6 + p.m / 250) * 1.6;
/** Whole team's work points incl. the CEO's own (legacy `teamV`). */
export const teamV = (s: GameState) => s.team.reduce((a, p) => a + effSkill(s, p) * (0.6 + p.m / 250), 0) * 1.6 + ceoV(s);
/** Average team morale, 0 with no team (legacy `avgM`). */
export const avgMorale = (s: GameState) => (s.team.length ? s.team.reduce((a, p) => a + p.m, 0) / s.team.length : 0);
/** Fixed cost per work point at target utilization (legacy `costPt`). */
export const costPerPoint = (s: GameState) => burn(s) / Math.max(1, teamV(s) * CFG.UTIL_T);
/** Won projects still in progress (legacy `actDeals`). */
export const activeDeals = (s: GameState) => deals(s).filter((d) => d.stage === 'won' && d.proj && d.proj.done < d.proj.effort);
/** Those the team works on now: a paused project takes nobody's attention (audit 2026-12-25 PH2-14). */
export const runningDeals = (s: GameState) => activeDeals(s).filter((d) => !d.paused);
/** Projects a team can run at once: 2 + one per PM (legacy `wipLim`). */
export const wipLimit = (s: GameState) => 2 + s.team.filter((p) => p.r === 'Project Manager (PM)').length + orgEffects(s).wip;
/** The CEO sees this project's true numbers: a PM on it, an audit this month, or a company run by numbers (legacy `knownP`). */
export const projectKnown = (s: GameState, d: Deal) => d.audit === s.month || s.team.some((x) => x.as === d.id && x.r === 'Project Manager (PM)') || orgEffects(s).known;
/** Little's Law slowdown when running more projects than the limit (legacy `wipF`). */
export const wipFactor = (s: GameState) => { const k = runningDeals(s).length, l = wipLimit(s); return k > l ? Math.max(0.75, 1 - 0.07 * (k - l)) : 1; };
/** Moved into a running project this month (Brooks's law, legacy `nc`). */
export const newcomer = (s: GameState, p: Employee, d: Deal) => {
  const snap = s.asSnap as Record<string, string> | undefined;
  return !!(snap && d.proj && d.proj.done > 0 && snap[p.id] !== undefined && snap[p.id] !== d.id && p.h !== s.month);
};
/** QA testing capacity on a project (legacy `qaCap`). */
export const qaCapacity = (s: GameState, d: Deal) =>
  s.team.filter((x) => x.as === d.id && x.r === 'QA Engineer').reduce((a, x) => a + x.k * (0.6 + x.m / 250) * 1.6 * (x.h === s.month ? 0.5 : 1), 0) * 3 * (d.proj?.ot ? 1.25 : 1); // testers do overtime too (audit 2026-12-25 PH2-08)
/** Of `v` points of work, what is really finished: with a QA on the project it has to be tested first. */
export const testedV = (s: GameState, d: Deal, v: number) => (s.team.some((x) => x.as === d.id && x.r === 'QA Engineer') ? Math.min(v, qaCapacity(s, d)) : v);

/**
 * Work points a project gets this month (legacy `projV`), including the speed of its checks when the
 * player chose them. AI output comes on top: `deliveryV` in work.ts.
 */
export function projectV(s: GameState, d: Deal): number {
  const fx = orgEffects(s);
  // the founder codes on the first project that is not paused (audit 2026-12-24 PH-23)
  const first = activeDeals(s).find((x) => !x.paused)?.id === d.id, mem = s.team.filter((p) => p.as === d.id);
  const sen = mem.some((p) => p.r === 'Senior Developer'), pm = mem.some((p) => p.r === 'Project Manager (PM)'), sa = mem.some((p) => p.r === 'System Analyst (SA)');
  let v = mem.reduce((x, p) => x + personV(s, p) * (sen && p.r === 'Junior Developer' && p.k <= 2 ? 1.25 : 1) * (newcomer(s, p, d) ? fx.newcomer : 1), 0)
    * (mem.some((p) => newcomer(s, p, d)) ? fx.teaching : 1) + (first ? ceoV(s) : 0);
  if (mem.length >= 3 && !pm) v *= 0.85;
  if (sa) v *= 1.1;
  return v * togetherFactor(s, mem) * wipFactor(s) * orgPace(s) * (d.proj?.ot ? 1.25 : 1) * (managed(s)(d.id) ? 1.15 : 1) * (s.rest ? 0.85 : 1)
    * (d.proj?.ctl ? planSpeed(effectivePlan(s, d), n(d.proj.risk)) : 1) + (s.freeTo === d.id ? s.free : 0);
}

/**
 * Share of the project teams' full speed that signed work needs to finish on time (1 = all of it),
 * before the quarter's split slows anything down; null without running projects.
 */
export function contractNeed(s: GameState, speed: (d: Deal) => number = (d) => testedV(s, d, projectV(s, d))): number | null {
  const act = activeDeals(s).filter((d) => !d.paused);
  if (!act.length) return null;
  const left = (d: Deal) => Math.max(1, d.due ? d.due - s.month : (d.proj!.planM ?? 3) - (s.month - (d.proj!.start ?? s.month)));
  const need = act.reduce((a, d) => a + (d.proj!.effort - d.proj!.done) / left(d), 0), full = act.reduce((a, d) => a + speed(d), 0) / splitPace(s);
  return full > 0 ? need / full : Infinity;
}

/** Invoice a milestone: amount net of WHT, VAT on top (legacy `addRecv`). */
/** Government prices include VAT (e-GP bid documents); private prices exclude it (review logic.md H1). */
export const vatIncluded = (c: { type: string }) => String(c.type).startsWith('gov');
/** Contract price before VAT: what the company earns as revenue. */
export const netPrice = (price: number, c: { type: string }) => (vatIncluded(c) ? price / (1 + CFG.VAT) : price);

export function addReceivable(s: GameState, d: Deal, c: Client, pct: number, label: string, m: number) {
  const w = whtRate(c.type, !!d.ewht, s.month), base = netPrice(d.price, c) * pct;
  (s.recv as Receivable[]).push({ id: d.id, l: `${c.who}: ${label}`, a: base * (1 - w), v: base * CFG.VAT, wht: base * w, m });
}

/** An instalment the client pays after its acceptance test. */
export const isMilestone = (r: Receivable) => r.l.includes(': งวดที่ ');

/** Payment milestones after the deposit: [share of the work, share of the price]. */
export const milestones = (d: Deal, c: Client): [number, number][] => {
  const t = TERMS[d.term ?? ''] ?? { d: 0, m: 0.4, f: 0.3 };
  return c.type === 'gov' ? [[0.33, 0.3], [0.66, 0.4], [1, 0.3]] : [[0.5, t.m], [1, t.f]];
};
/** Everything billed on the project so far, before VAT (change requests are billed when agreed). */
export function billedSoFar(d: Deal, c: Client): number {
  const dep = vatIncluded(c) ? 0 : TERMS[d.term ?? '']?.d ?? 0, mile = milestones(d, c);
  return netPrice(d.price, c) * (dep + (d.proj?.ms ?? []).reduce((a, i) => a + (mile[i]?.[1] ?? 0), 0)) + netPrice(n(d.crV), c);
}

export const isTerminated = (d: Deal) => !!d.termd;
/**
 * A contract ends early (stopped, abandoned, or the client went out of business): what was earned
 * but will never be paid is written off, open invoices turn bad and the team is free at once. The
 * same rule for private and government work (review 2026-12-22 LG-11, LG-13, LG-22).
 */
export function closeOut(s: GameState, d: Deal, c: Client, label: string) {
  const p = d.proj!, open = (s.recv as Receivable[]).filter((r) => r.id === d.id);
  const loss = n(p.rec) - billedSoFar(d, c) + open.reduce((a, r) => a + r.a + (r.wht || 0), 0);
  if (loss > 0) addCost(s, label, loss);
  else if (loss < -0.5) addIncome(s, 'เงินรับล่วงหน้าจากสัญญาที่ยุติ', -loss);
  for (const r of open) {
    const inv = ((s.inv as { no: number; st: string; pm?: number }[] | undefined) ?? []).find((x) => x.no === r.no);
    if (inv) { inv.st = 'bad'; inv.pm = s.month; }
  }
  s.recv = (s.recv as Receivable[]).filter((r) => r.id !== d.id);
  for (const x of s.team) if (x.as === d.id) x.as = '';
  if (p.done < p.effort) { d.termd = 1; p.done = p.effort; }
  p.ot = false; d.paused = false;
}

/**
 * Months past the plan the client was told before a private client warns the company, and before it
 * ends the contract and takes the unearned money back (audit 2026-12-24 PH-02: a parked project
 * used to keep its deposit for ever).
 */
export const GIVE_UP = { warn: 3, end: 6 };
/** Months a project is behind the plan the client was told. */
export const monthsLate = (s: GameState, d: Deal) => (d.proj?.planM ? s.month - n(d.proj.start) + 1 - d.proj.planM : 0);

/** The client ends the contract: money it paid for work that was not done goes back. */
function clientEnds(s: GameState, c: MonthClose, e: ProjectEnv, d: Deal, cl: Client) {
  const open = (s.recv as Receivable[]).filter((r) => r.id === d.id).reduce((a, r) => a + r.a + (r.wht || 0), 0);
  const back = Math.max(0, billedSoFar(d, cl) - open - n(d.proj!.rec));
  closeOut(s, d, cl, 'ตัดรายได้ที่จะเก็บไม่ได้จากสัญญาที่ลูกค้าบอกเลิก (หนี้สูญ)');
  if (back > 0) expense(s, c, `คืนเงินที่รับล่วงหน้าให้ลูกค้า (${e.projName(d.id)})`, back);
  e.repAdj(-12, d.id, 'ส่งงานช้าเกิน ' + GIVE_UP.end + ' เดือนจนลูกค้าบอกเลิกสัญญา: ' + cl.name);
  c.lines.push([`${e.projName(d.id)}: ลูกค้าบอกเลิกสัญญาเพราะงานช้ากว่าแผนเกิน ${GIVE_UP.end} เดือน ทีมกลับมาว่าง`, 0]);
}

/** Market segment of a client (legacy `mseg`). */
export const segment = (c: Client): string => (c.type.startsWith('gov') ? 'govs' : typeof c.seg === 'string' ? c.seg : c.budget >= 900000 ? 'corp' : 'sme');

/** Is this client in the group the company chose? Small businesses count for a startup-focused company (audit 2026-12-24 SG-13). */
export const inFocus = (focus: string | undefined, c: Client): boolean => (focus === 'st' ? c.type === 'st' || c.type === 'priv' && segment(c) === 'sme' : focus === (c.type.startsWith('gov') ? 'gov' : c.type));

/** A quarter more hours at 1.5 times the hourly wage (LPA s.61; it was paid at the normal rate, audit 2026-12-24 FN-14). */
export const OT_COST = 0.25 * 1.5;
/** Time & Material: work added after signing is billed at the contract's rate, up to this share of the price (audit 2026-12-24 SG-11, PH-17). */
export const TM_CAP = 0.15;
function billTimeAndMaterial(s: GameState, d: Deal, cl: Client, lines: MonthClose['lines']) {
  const p = d.proj!, e0 = n(p.e0);
  if (d.type !== 'tm' || !e0 || p.tm || vatIncluded(cl)) return;
  p.tm = 1;
  // change requests have their own price (one put off added no work), and the client does not pay
  // for our own mistakes (audit 2026-12-25 FN2-04)
  const crs = ((d.crs as { e?: number; v?: string }[] | undefined) ?? []).reduce((a, x) => a + (x.v === 'later' ? 0 : n(x.e)), 0);
  const share = Math.min(TM_CAP, (p.effort - e0 - crs - n(p.rework)) / e0);
  if (share <= 0.005) return;
  addReceivable(s, d, cl, share, 'งานเพิ่มตามเวลาจริง (T&M)', s.month + (cl.pay || 1));
  d.crV = n(d.crV) + d.price * share;
  lines.push([`${cl.who}: สัญญาแบบ T&M วางบิลงานที่เพิ่มได้ ${Math.round(share * 100)}% ของราคา (เพดาน ${TM_CAP * 100}%)`, 0]);
}

/** Topics agreed at the kick-off: a risk review and a pre-mortem raise quality, the pre-mortem saves 3% of the work left. */
export function kickOff(d: Deal, topics: readonly string[]) {
  const p = d.proj!, ko: Record<string, true> = {};
  for (const k of topics) ko[k] = true;
  d.ko = ko;
  if (ko.risk) p.q = clamp(p.q + 3, 20, 100);
  if (ko.pre) { p.q = clamp(p.q + 2, 20, 100); p.effort = p.done + (p.effort - p.done) * 0.97; }
}

/** A government job is late once the month it is due has closed without it; private work, one month past the plan (audit 2026-12-24 EV-19). */
export const deliveredLate = (d: Deal, m: number, gov: boolean): boolean =>
  gov ? !!(d.due && m > d.due) : !!(d.proj?.planM && m > (n(d.proj.start) || n(d.wonM)) + d.proj.planM);

/** Hire a freelancer for the month, on the project furthest behind. Kept on from last month they know the work: 6 points instead of 3 (audit 2026-12-24 PH-22). */
export function hireFreelancer(s: GameState): boolean {
  const f = s.freeRun as { m: number; id: string } | undefined, act = activeDeals(s).filter((d) => !d.paused);
  const pool = act.length ? act : activeDeals(s), kept = f?.m === s.month - 1 ? pool.find((d) => d.id === f.id) : undefined;
  const d = kept ?? pool.slice().sort((x, y) => x.proj!.done / x.proj!.effort - y.proj!.done / y.proj!.effort)[0]!;
  s.freeUsed = true; s.freeTo = d.id; s.free = kept ? 6 : 3; s.freeRun = { m: s.month, id: d.id };
  return !!kept;
}

/** Directive multipliers (legacy `dirVel`, `dirDebt`). */
const dirVel = (e: ProjectEnv) => (e.dirOn('crunch') ? 1.1 : 1) * (e.dirOn('debt') ? 0.85 : 1) * (e.dirOn('review') ? 0.95 : 1);
const dirDebt = (e: ProjectEnv) => (e.dirOn('review') ? 0.5 : 1) * (e.dirOn('crunch') ? 1.3 : 1);

/** Work paused until the client pays starts again once nothing is owed (review 2026-12-22 LG-15). */
function resumePaused(s: GameState, lines: MonthClose['lines'], e: ProjectEnv) {
  for (const d of deals(s).filter((x) => x.paused && x.stage === 'won')) {
    if (d.proj?.planM) d.proj.planM++; // the pause was the client's doing: the plan moves with it
    if ((s.recv as Receivable[]).some((r) => r.id === d.id) || s.month < n(d.pausedM) + 2) continue;
    d.paused = false;
    lines.push([`${e.projName(d.id)}: ลูกค้าไม่มียอดค้างแล้ว เปิดงานต่อ`, 0]);
  }
}

/**
 * The project step of the month close. Returns the projects worked on and OT pay, which the
 * finance close needs. Mutates the state and the MonthClose (lines, revenue, direct cost).
 */
export function runProjects(s: GameState, c: MonthClose, e: ProjectEnv): { act: Deal[]; activeProjects: number; otCost: number } {
  const lines = c.lines, learn = learnOf(c, e);
  resumePaused(s, lines, e);
  libraryMonth(s, lines, WORK.segments, learn);
  const act = deals(s).filter((d) => d.stage === 'won' && d.proj && d.proj.done < d.proj.effort && !d.paused);
  let otCost = 0;
  const ma = ((s.ma as Ma[] | undefined) ?? []);
  for (const m of ma) {
    const cl = e.client(m.id);
    if (m.until === s.month - 1 && !m.w && !m.rn && cl) {
      m.rn = 1;
      const d = deals(s).find((x) => x.id === m.id), q = d?.proj ? d.proj.q : 70;
      if (e.rng() < clamp((q - 30) / 60 + (e.dirOn('farm') ? 0.15 : 0) - 0.15 * n(m.bad), 0.05, 0.95)) {
        m.until += 12; m.rn = 0; m.bad = 0;
        lines.push([`${cl.who} ต่อสัญญา MA อีก 12 เดือน`, 0]);
        learn('mrr');
      } else lines.push([`${cl.who} ไม่ต่อสัญญา MA`, 0]);
    }
  }
  s.ma = ma.filter((m) => m.until >= s.month);
  let load = careLoad(s);
  const load0 = load, fx = orgEffects(s);
  // people without a project look after delivered systems first (audit 2026-12-24 PH-07)
  load = Math.max(0, load - s.team.filter((p) => !p.as).reduce((a, p) => a + personV(s, p), 0));
  // then every project gives the same share of its time; the first one used to carry it all and could stop for good
  const pace = (d: Deal) => projectV(s, d) * (cal(s.month) === 4 ? 0.85 : 1) * dirVel(e), full = act.reduce((a, d) => a + pace(d), 0);
  const care = full > 0 ? Math.min(1, load / full) : 0;
  load = Math.max(0, load - full);

  for (const d of act) {
    const p = d.proj!, cl = e.client(d.id)!, isMgd = managed(s)(d.id);
    const mem = s.team.filter((x) => x.as === d.id), add0 = projectV(s, d);
    const qa = (mem.some((x) => x.r === 'QA Engineer') ? 15 : 0) + (mem.some((x) => x.r === 'DevOps Engineer') ? 10 : 0);
    let add = add0 * (cal(s.month) === 4 ? 0.85 : 1) * dirVel(e);
    add *= 1 - care;
    if (!add0) lines.push([mem.length ? `${e.projName(d.id)}: มีแต่ ${[...new Set(mem.map((x) => x.r))].join(', ')} งานไม่เดินเดือนนี้` : `ไม่มีใครทำงาน ${cl.name} เดือนนี้`, 0]);
    if (mem.some((x) => newcomer(s, x, d))) {
      learn('brooks');
      lines.push([`${e.projName(d.id)}: มีคนเพิ่งย้ายเข้าโครงการที่เดินอยู่ ต้องเรียนรู้งานและคนเดิมต้องสอน เดือนนี้ช้าลง (Brooks's Law)`, 0]);
    }
    if (wipFactor(s) < 1 && d === act[0]) {
      learn('littles');
      lines.push([`ทำ ${act.length} โครงการพร้อมกัน เกินที่ทีมบริหารได้ (${wipLimit(s)}) ทุกโครงการช้าลง ${Math.round((1 - wipFactor(s)) * 100)}% (Little's Law)`, 0]);
    }
    const level = projectRisk(d, cl).level, ai = aiMonth(s, d, level, add);
    if (aiOf(d) || p.aiq) {
      add = ai.out; p.aiq = ai.wait; p.raw = n(p.raw) + ai.raw;
      const fee = aiFee(s, d);
      if (fee) { expense(s, c, `ค่าเครื่องมือ AI (${e.projName(d.id)})`, fee); p.cost = (p.cost || 0) + fee; c.dc += fee; }
      if (ai.wait > 0.5) lines.push([`${e.projName(d.id)}: งานที่ AI ทำรอคนตรวจ ${Math.round(ai.wait)} แต้ม ทีมตรวจได้เดือนละ ${Math.round(ai.cap)} แต้ม (คอขวดย้ายมาที่การตรวจ)`, 0]);
      if (ai.raw > 0.5) lines.push([`${e.projName(d.id)}: ปล่อยงาน AI ที่ยังไม่ได้ตรวจ ${Math.round(ai.raw)} แต้ม ส่วนใหญ่ใช้ไม่ได้ต้องเขียนใหม่ และอาจมีข้อผิดพลาดหลุดถึงลูกค้า`, 0]);
      if (ai.wait > 0.5 || ai.raw > 0.5) learn('aireview');
    }
    if (mem.some((x) => x.r === 'QA Engineer')) {
      const cap = qaCapacity(s, d), tot = add + (p.wait || 0), pass = Math.min(tot, cap);
      p.wait = tot - pass; add = pass;
      if (p.wait > 0.5) { learn('toc'); lines.push([`${e.projName(d.id)}: งานรอทดสอบ ${Math.round(p.wait)} แต้ม QA ตรวจไม่ทัน (คอขวด)`, 0]); }
    } else if (p.wait) { add += p.wait; p.wait = 0; }
    {
      const dc = mem.reduce((a, m) => a + m.s + employerSso(m, s.month) + (p.ot ? m.s * OT_COST : 0), 0);
      p.cost = (p.cost || 0) + dc; c.dc += dc;
    }
    if (!mem.some((x) => x.r === 'QA Engineer')) p.debt = (p.debt || 0) + add * 0.08 * (p.ot ? 1.5 : 1) * dirDebt(e) * (p.ctl ? planLeak(effectivePlan(s, d), level) : 1);
    if (p.ctl || ai.reviewed || ai.raw) p.debt = (p.debt || 0) + newDefects(s, d, level, add, ai, mem.some((x) => x.r === 'QA Engineer')) * dirDebt(e);
    if (!d.ko && s.month > (d.wonM || 0)) {
      p.q = clamp(p.q - 2, 20, 100);
      lines.push([`${e.projName(d.id)}: ยังไม่มี Kick-off ทีมกับลูกค้าเข้าใจขอบเขตไม่ตรงกัน คุณภาพลดลง`, 0]);
    }
    p.done = Math.min(p.effort, p.done + add);
    // A scope that misses the real pain may be sent back once at UAT, unpaid (review 2026-12-22 LG-03)
    if (p.done >= p.effort && misfit(d) && !p.redo) {
      p.redo = 1;
      if (e.rng() < 1 - d.fit!) {
        const was = p.effort;
        p.effort = Math.round(was * 1.4); p.rework = n(p.rework) + p.effort - was;
        lines.push([`${e.projName(d.id)}: ลูกค้าทดลองใช้แล้วยังแก้ Pain จริงไม่ได้ ขอแก้งานก่อนตรวจรับ งานเพิ่ม 40% โดยไม่ได้เงินเพิ่ม`, 0]);
        learn('jtbd');
      }
    }
    if (p.ot) { otCost += mem.reduce((x, m) => x + m.s * OT_COST, 0); learn('ot'); }
    p.q = clamp(p.q + fx.q + (isMgd ? 4 : 0) + (mem.some((x) => x.r === 'Project Manager (PM)') ? 3 : 0) + (mem.some((x) => x.r === 'Business Analyst (BA)') ? 2 : 0)
      + (mem.some((x) => x.r === 'System Analyst (SA)') ? 2 : 0) + mem.filter((x) => x.tr === 'ละเอียด').length * 2 - (p.ot ? 5 : 0)
      - (d.id === 'startup' && d.type !== 'tm' && !(d.facts ?? []).includes('change') ? 3 : 0), 20, 100);
    const mile = milestones(d, cl);
    p.ms = p.ms || [];
    mile.forEach(([th, pct], i) => {
      if (pct && !p.ms!.includes(i) && p.done >= th * p.effort) {
        const gov = vatIncluded(cl), again = !!p.fix?.includes(i), fail = !again && e.rng() * 100 > p.q + (gov ? 10 : PRIVATE.accept) + fx.accept + qa + (d.ko && d.ko.acc ? 15 : 0) + (d.uat && s.month - d.uat <= 2 ? 15 : 0) + acceptanceShift(s, d, level);
        // a private client accepts, and is billed, once the rework is done (audit 2026-12-24 FN-11)
        if (fail && !gov) {
          const x = Math.max(1, Math.round(p.effort * PRIVATE.rework));
          p.effort += x; p.rework = n(p.rework) + x; (p.fix = p.fix || []).push(i);
          lines.push([`${e.projName(d.id)}: ตรวจรับงวด ${i + 1} ไม่ผ่าน ต้องแก้ก่อนวางบิล งานเพิ่ม ${x} แต้มโดยไม่ได้เงินเพิ่ม (เกณฑ์ตรวจรับใน Kick-off, UAT และ QA ช่วยลดโอกาสนี้)`, 0]);
          learn('uat');
          return;
        }
        p.ms!.push(i); (p.msM = p.msM || {})[i] = s.month;
        const late = !gov && e.rng() < PRIVATE.late * (d.ko && d.ko.acc ? 0.5 : 1) * (has(s, 'Account Manager') ? 0.5 : 1) ? 1 + Math.floor(e.rng() * 2) : 0;
        const m = s.month + (cl.pay || 1) + (fail ? 1 : 0) + late;
        addReceivable(s, d, cl, pct, `งวดที่ ${i + 1}`, m);
        lines.push([`ส่งมอบงวด ${i + 1}: ${cl.who}${fail ? ' (ตรวจรับไม่ผ่านรอบแรก ต้องแก้ เงินเลื่อน)' : ''}`, 0]);
        if (late) { lines.push([`${cl.who} แจ้งว่ารอบวางบิลเต็ม จะจ่ายงวด ${i + 1} ช้ากว่ากำหนด ${late} เดือน`, 0]); learn('cashcycle'); }
      }
    });
    // Change Requests add contract value (d.crV) that is earned with progress (review logic.md M2);
    // after the acceptance test, which can add work
    if (p.done >= p.effort) billTimeAndMaterial(s, d, cl, lines);
    const r = Math.max(0, (netPrice(d.price + n(d.crV), cl) * p.done) / p.effort - (p.rec || 0));
    p.rec = (p.rec || 0) + r; c.rev += r;
    p.hd = (p.hd || []).concat(Math.round(p.done));
    if (p.done >= p.effort) deliver(s, c, e, d, cl, p);
    if (!cl.type.startsWith('gov') && p.done < p.effort && p.planM && s.month - n(p.start) + 1 > p.planM + 1) {
      e.repAdj(-1, d.id, 'งานช้ากว่าแผนที่บอกลูกค้า: ' + cl.name);
      const x = monthsLate(s, d);
      if (x > GIVE_UP.end) clientEnds(s, c, e, d, cl);
      else lines.push([x > GIVE_UP.warn ? `${e.projName(d.id)} ช้ากว่าแผน ${x} เดือน ลูกค้าเตือนเป็นหนังสือว่าจะบอกเลิกสัญญาและเรียกเงินคืนถ้าช้าเกิน ${GIVE_UP.end} เดือน`
        : `${e.projName(d.id)} ช้ากว่าแผนที่บอกลูกค้า ลูกค้าเริ่มไม่พอใจ`, 0]);
    }
    // every government contract has a due date and a late fine, direct awards too (audit 2026-12-24 PH-02);
    // contracts signed before that get theirs now
    if (vatIncluded(cl) && !d.due && p.planM) d.due = Math.max(s.month, n(p.start) + p.planM) + 1;
    if (vatIncluded(cl) && p.done < p.effort && d.due && s.month >= d.due) {
      expense(s, c, 'ค่าปรับส่งงานช้า (' + e.projName(d.id) + ')', d.price * CFG.GOV_FINE_MONTH);
      d.fineT = (d.fineT || 0) + d.price * CFG.GOV_FINE_MONTH;
      learn('extension');
    }
  }
  if (load0 > 0) lines.push([`ดูแลระบบหลังส่งมอบ (MA/รับประกัน) ใช้แรงทีม ${(load0 - load).toFixed(1)} แต้มงาน${load > 0.05 ? ` ขาดอีก ${load.toFixed(1)} แต้มที่ไม่มีคนทำ` : ''}`, 0]);
  for (const m of runningMa(s)) { m.miss = load0 > 0 && load > 0.05 ? load / load0 : 0; if (m.miss) m.bad = n(m.bad) + m.miss; else delete m.miss; }
  return { act, activeProjects: act.length, otCost };
}

/**
 * Private clients are not risk-free (review 2026-12-22 LG-09): points added to quality in the
 * acceptance test (government: 10), unpaid rework after a failed one (share of the effort), and
 * the chance to pay an instalment 1-2 months late (halved by agreed acceptance criteria and by an
 * Account Manager).
 */
export const PRIVATE = { accept: -15, rework: 0.2, late: 0.4 };

/**
 * Work points a month to look after a delivered system: 1.5% of the work it took, 0.2 to 1 (it was 1
 * for any size, so the warranty of a small job cost more than the job; audit 2026-12-24 PH-07, BL-03).
 */
export const carePoints = (effort: number): number => Math.round(clamp(effort * 0.015, 0.2, 1) * 10) / 10;
/** A maintenance contract sold: the same care, half as much again for an SLA (audit 2026-12-25 PH2-05, BL2-05: it took 1 or 2 points whatever the size, a loss on every small system). */
export const maPoints = (effort: number, sla: boolean): number => Math.round(carePoints(effort) * (sla ? 1.5 : 1) * 10) / 10;

/** Contracts that run this month: a paid one waits for the free months given away (audit 2026-12-25 PH2-14). */
export const runningMa = (s: GameState, month = s.month) => ((s.ma as Ma[] | undefined) ?? []).filter((m) => !(m.from && m.from > month));
/** Work points of care owed this month; DevOps automates part of it. */
export const careLoad = (s: GameState) => runningMa(s).reduce((a, m) => a + m.pts, 0) * (has(s, 'DevOps Engineer') ? 0.6 : 1);
/** The client signs a maintenance contract for 12 months: 15% of the price a year, 20% with an SLA. */
export function signMa(s: GameState, d: Deal, sla: boolean): Ma {
  const ma = ((s.ma as Ma[] | undefined) ??= []), free = d.freeMa ? ma.filter((m) => m.id === d.id && m.w && !m.bug).reduce((a, m) => Math.max(a, m.until), 0) : 0;
  const from = Math.max(s.month, free + 1);
  const m: Ma = { id: d.id, fee: (d.price * (sla ? 0.2 : 0.15)) / 12, pts: maPoints(d.proj!.effort, sla), sla, until: from + 11, ...(from > s.month ? { from } : {}) };
  ma.push(m);
  return m;
}

/** The scope sold did not solve the client's real problem. */
export const misfit = (d: Deal) => d.fit !== undefined && d.fit < FIT_OK;

/**
 * Bugs a client expects in a delivery (a tenth of the work points, at least 3). Past that every bug
 * costs quality, reputation and repair time (audit 2026-12-25 PH2-02: 36 bugs still made a fan).
 */
export function bugHarm(effort: number, bug: number): { q: number; rep: number; pts: number } {
  const over = Math.max(0, bug - Math.max(3, effort * 0.1));
  return { q: over * 2, rep: Math.min(5, bug) + Math.min(10, over * 0.5), pts: Math.max(Math.min(3, 1 + bug / 4), bug * 0.25) };
}

/** Project finished: bond back, code library, actual GM, post-delivery bugs, warranty or MA offer, reputation, portfolio. */
function deliver(s: GameState, c: MonthClose, e: ProjectEnv, d: Deal, cl: Client, p: Project) {
  const lines = c.lines, learn = learnOf(c, e);
  d.doneM = s.month;
  lines.push([`ส่งมอบงานครบ: ${cl.name}`, 0]);
  if (misfit(d)) {
    // delivered to spec, but the problem is still there: caps how happy the client is (LG-03)
    p.q = Math.min(p.q, Math.round(22 + 75 * d.fit!));
    lines.push([`${e.projName(d.id)}: ส่งงานครบตามสเปก แต่ขอบเขตไม่ตรงกับ Pain จริง ลูกค้าพอใจ ${Math.round(p.q)}/100`, 0]);
    learn('jtbd');
  }
  if (d.pbond && !d.pbRet) lines.push([`หลักประกันสัญญา ${Math.round(d.pbond).toLocaleString('th-TH')} ฿ ยังล็อกอยู่จนพ้นระยะรับประกัน 12 เดือน`, 0]);
  if (d.ip === 'keep') {
    libAdd(s, segment(cl));
    lines.push(['เก็บโมดูลจากโครงการนี้เข้าคลังโค้ดของบริษัท งานกลุ่มเดียวกันครั้งหน้าจะเร็วขึ้น (ต้องมีคนดูแล ไม่อย่างนั้นจะเก่า)', 0]);
  }
  if (p.bc && d.price) {
    const np = netPrice(d.price + n(d.crV), cl); // change requests are paid work too (audit 2026-12-24 FN-12)
    d.actGM = (np - (p.cost || 0) / (p.ds || 1)) / np;
    lines.push([`${e.projName(d.id)}: กำไรขั้นต้นตอนเสนอ ${Math.round((d.estGM || 0) * 100)}% → จริง ${Math.round(d.actGM * 100)}%`, 0]);
    if (d.actGM < (d.estGM || 0) - 0.1) learn('planfall');
    e.outc('ops', d.actGM >= (d.estGM || 0) - 0.05 ? 80 : 40);
  }
  const ma = s.ma as Ma[];
  if (d.freeMa) { // promised in the price war (audit 2026-12-24 EV-13)
    ma.push({ id: d.id, fee: 0, pts: carePoints(p.effort), until: s.month + n(d.freeMa), w: true });
    lines.push([`${e.projName(d.id)}: เริ่มดูแลระบบฟรี ${d.freeMa} เดือนตามที่แถมไว้ (กันคน ${carePoints(p.effort)} แต้มงาน/เดือน)`, 0]);
  }
  const bug = Math.round(p.debt || 0), harm = bugHarm(p.effort, bug);
  if (bug > 0) {
    p.q = clamp(p.q - harm.q, 20, 100);
    ma.push({ id: d.id, fee: 0, pts: harm.pts, until: s.month + 2, w: true, bug: true });
    e.repAdj(-harm.rep, d.id, 'พบบั๊กหลังส่งมอบ: ' + cl.name);
    lines.push([`พบบั๊กหลังส่งมอบ ${bug} จุด (${p.raw ? 'มีงาน AI ที่ปล่อยโดยไม่ตรวจ' : p.ctl || p.ai ? 'การตรวจงานยังไม่พอ' : 'ทีมไม่มี QA ทดสอบ'}) ต้องแก้ฟรี 2 เดือน`, 0]);
  }
  if (cl.type.startsWith('gov')) {
    ma.push({ id: d.id, fee: 0, pts: carePoints(p.effort), until: s.month + 12, w: true });
    lines.push([`เริ่มระยะรับประกันความชำรุดบกพร่อง 12 เดือน (แก้ฟรี กันคน ${carePoints(p.effort)} แต้มงาน/เดือน)`, 0]);
    learn('ma');
  } else d.maOffer = true;
  e.repAdj(p.q > 70 ? 6 : -4, d.id, (p.q > 70 ? 'ส่งมอบงานคุณภาพดี: ' : 'ส่งมอบงานที่ลูกค้าไม่ค่อยพอใจ: ') + cl.name);
  e.portAdd(d, cl, p);
}
