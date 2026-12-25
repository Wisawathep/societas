// Careers and performance reviews (CEO game): a specialist or a management track, individual
// development plans (IDP), and a review of the team every six months whose split between team
// results and own work is agreed beforehand. Texts: src/content/careers.json.
// state.hrd is created at the first month end; without it nothing here changes the game, which is
// what the parity tests with the legacy build rely on. No random draws.
import { cal } from './calendar';
import { clamp } from './rng';
import { expense, type MonthClose } from './finance';
import { performance } from './people';
import type { Deal } from './projects';
import type { Employee, GameState } from './state';
import json from '../content/careers.json';
import rolesJson from '../content/legacy/ROLES.json';

export type CareerTrack = 'spec' | 'mgmt';
export type ReviewWeight = 'solo' | 'mix' | 'team';
export type Band = 'low' | 'meet' | 'high' | 'ne';
export const CAREERS = json as unknown as {
  tracks: Record<CareerTrack, { t: string; title: string; want: string; d: string }>;
  weights: Record<ReviewWeight, { t: string; d: string }>;
  bands: Record<Band, { t: string; d: string }>;
  feelings: [text: string, bias: string][];
  say: Record<'planDone' | 'planReady' | 'waiting' | 'noPath' | 'missed' | 'open' | 'course' | 'concern', string>;
};

/** Share of the team result in the score. */
export const TEAM_SHARE: Readonly<Record<ReviewWeight, number>> = { solo: 0.1, mix: 0.3, team: 0.7 };
/** Points a plan needs; a month of real project work is 1, a coach 0.5, a course 0.25 (70-20-10). */
export const PLAN_NEED = 4;
export const COURSE_FEE = 5000;
export const MAX_MENTEES = 2;
/** Skill needed for a title; below it a finished plan gives experience. */
export const TITLE_SKILL = 3;
/** Months without a plan or a title before someone sees no future here. */
export const NO_PATH_AFTER = 9;
export const RAISE: Readonly<Record<CareerTrack, number>> = { spec: 0.1, mgmt: 0.12 };

export interface CareerPlan { tr: CareerTrack; m: number; pts: number; mentor?: string; course?: boolean; /** Month the plan was completed and waits for a title. */ done?: number }
/** What a person did in a round: months, months on projects, sum of project quality, late months, months as a coach. */
export interface Evidence { m: number; b: number; q: number; l: number; h: number }
export interface ReviewRow { id: string; n: string; pick: Band; fair: Band; dm: number; bias: string }
export interface Hrd {
  /** Month the system started, and the first month of the current round. */
  at: number; from: number;
  w: ReviewWeight; next?: ReviewWeight;
  /** Month in which the finished round is to be reviewed, and the split that was agreed for it. */
  due?: number; dueW?: ReviewWeight;
  /** Result of calibrating this review: ids whose rating does not match the evidence. */
  cal?: string[];
  last?: { m: number; rows: ReviewRow[] };
}

const num = (x: unknown) => (typeof x === 'number' ? x : 0);
const say = (k: keyof typeof CAREERS.say, v: Record<string, string> = {}) => CAREERS.say[k].replace(/\{(\w+)\}/g, (m, x: string) => v[x] ?? m);
const mor = (p: Employee, x: number) => { p.m = clamp(p.m + x, 0, 100); };
const r1 = (x: number) => Math.round(x * 10) / 10;
/** Stable number from a person's name and role: the same person always wants and seems the same. */
const seedOf = (p: Employee) => [...(p.n + p.r)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

export const hrd = (s: GameState) => s.hrd as Hrd | undefined;
export const idpOf = (p: Employee) => p.idp as CareerPlan | undefined;
export const trackOf = (p: Employee) => p.trk as CareerTrack | undefined;
/** The track this person would choose; the CEO learns it in a 1:1. */
export const wants = (p: Employee): CareerTrack => (p.want as CareerTrack | undefined) ?? (seedOf(p) % 5 < 3 ? 'spec' : 'mgmt');
/** A Junior becomes a Senior and still wants the same career (audit 2026-12-25 PH2-09: the new title changed the wish). */
export function toSenior(p: Employee) { p.want = wants(p); p.r = 'Senior Developer'; }
export const wantKnown = (p: Employee) => typeof p.oo === 'number';
export const careerTitle = (p: Employee) => { const t = trackOf(p); return t ? CAREERS.tracks[t].title : ''; };
/** What a person says about it in a 1:1. */
export const wantLine = (s: GameState, p: Employee) => (hrd(s) && !trackOf(p) ? say('concern', { want: CAREERS.tracks[wants(p)].want }) : '');

export function startCareers(s: GameState) {
  if (!s.hrd) s.hrd = { at: s.month, from: s.month + 1, w: 'mix' } satisfies Hrd;
}

/** Long enough here, and neither a plan nor a title in sight. */
export function noPath(s: GameState, p: Employee): boolean {
  const h = hrd(s);
  return !!h && !p.idp && !p.trk && !p.lead && s.month - Math.max(num(p.h), h.at, num(p.pathM)) >= NO_PATH_AFTER;
}

// ---------- effect on the work ----------

const mentees = (s: GameState, id: string) => s.team.filter((x) => { const i = idpOf(x); return i && !i.done && i.mentor === id; });

/** Own output: a specialist title +10% (+5% against their wish), a lead −10%, −10% per person coached. */
export function ownFactor(s: GameState, p: Employee): number {
  if (!hrd(s)) return 1;
  const t = trackOf(p);
  return (t === 'spec' ? (wants(p) === 'spec' ? 1.1 : 1.05) : t === 'mgmt' ? 0.9 : 1) * (1 - 0.1 * mentees(s, p.id).length);
}

/** Projects of two or more people: a lead who wants the job +8%, and what the review rewards. */
export function togetherFactor(s: GameState, mem: readonly Employee[]): number {
  const h = hrd(s);
  if (!h || mem.length < 2) return 1;
  return (mem.some((p) => trackOf(p) === 'mgmt' && wants(p) === 'mgmt') ? 1.08 : 1) * (h.w === 'solo' ? 0.93 : h.w === 'team' ? 1.03 : 1);
}

// ---------- development plans ----------

/** Who can coach this person: more skilled, or titled and at least as skilled, and not coaching two others. */
export const mentorsFor = (s: GameState, p: Employee) => s.team.filter((x) =>
  x.id !== p.id && !x.leaving && (x.k > p.k || (!!(x.trk || x.lead) && x.k >= p.k)) && mentees(s, x.id).filter((y) => y.id !== p.id).length < MAX_MENTEES);

/** Agree a plan (1 time point). Changing it later is free; a new direction keeps half the progress. */
export function setPlan(s: GameState, id: string, x: { tr: CareerTrack; mentor?: string; course?: boolean }): 'new' | 'changed' | null {
  const p = s.team.find((y) => y.id === id), h = hrd(s);
  if (!p || !h || s.over || p.leaving || p.trk) return null;
  const old = idpOf(p), mentor = mentorsFor(s, p).some((y) => y.id === x.mentor) ? x.mentor : undefined;
  if (old?.done) return null;
  if (!old) { if (s.ap < 1) return null; s.ap--; mor(p, 3); }
  p.idp = { tr: x.tr, m: old?.m ?? s.month, pts: old ? (old.tr === x.tr ? old.pts : old.pts / 2) : 0, ...(mentor ? { mentor } : {}), ...(x.course ? { course: true } : {}) } satisfies CareerPlan;
  return old ? 'changed' : 'new';
}

/** Points the plan gains in a month as things stand. */
export function planGain(s: GameState, p: Employee, act: readonly Deal[]): number {
  const i = idpOf(p);
  if (!i || i.done) return 0;
  const d = act.find((x) => x.id === p.as);
  const coach = i.mentor && mentorsFor(s, p).some((x) => x.id === i.mentor) ? (hrd(s)?.w === 'solo' ? 0.25 : 0.5) : 0;
  return ((d ? (d.proj!.ot ? 0.5 : 1) : 0) + coach + (i.course || p.as === 'train' ? 0.25 : 0)) * (i.tr === wants(p) ? 1 : 0.5);
}

/** Give the title: with or without the raise. Against the person's wish it costs morale. */
export function giveTitle(s: GameState, id: string, raise: boolean): { p: Employee; dm: number; fit: boolean } | null {
  const p = s.team.find((x) => x.id === id), i = p && idpOf(p);
  if (!p || !i?.done || s.over) return null;
  const fit = i.tr === wants(p), dm = (fit ? 10 : -8) + (raise ? 0 : -12);
  if (raise) p.s = Math.round((p.s * (1 + RAISE[i.tr])) / 100) * 100;
  mor(p, dm); titled(s, p, i.tr);
  return { p, dm, fit };
}

/** The title itself; also used by the event where a senior developer asks to lead. */
export function titled(s: GameState, p: Employee, tr: CareerTrack) {
  if (!hrd(s)) return;
  p.trk = tr; p.lead = 1; delete p.idp;
}

// ---------- the review ----------

export const SHARE_ORDER: readonly ReviewWeight[] = ['solo', 'mix', 'team'];

/** Choose the split. Once a round has begun the new split waits for the next one. */
export function setWeight(s: GameState, w: ReviewWeight): 'now' | 'next' | null {
  const h = hrd(s);
  if (!h || s.over) return null;
  if (h.from >= s.month) { h.w = w; delete h.next; return 'now'; }
  if (w === h.w) delete h.next; else h.next = w;
  return 'next';
}

export const reviewDue = (s: GameState) => hrd(s)?.due === s.month && !s.over;
/** People with at least three months of evidence in the finished round. */
export const reviewees = (s: GameState) => (reviewDue(s) ? s.team.filter((p) => num((p.rv as Evidence | undefined)?.m) >= 3) : []);

const expected = (p: Employee) => { const r = (rolesJson as { r: string; k: number[] }[]).find((x) => x.r === p.r); return r ? (r.k[0]! + r.k[1]!) / 2 : 3; };

export interface Assessment { team: number; own: number; share: number; score: number; fair: Band; e: Evidence; feeling: string; bias: string }

/**
 * The evidence of one person: team result (project quality and delivery) and own work (skill against
 * the role, and coaching), 1-5 each. Too little project work is "not enough evidence", never a low score.
 */
export function assess(s: GameState, p: Employee): Assessment {
  const e = (p.rv as Evidence | undefined) ?? { m: 0, b: 0, q: 0, l: 0, h: 0 }, share = TEAM_SHARE[hrd(s)?.dueW ?? 'mix'];
  const team = e.b ? r1(clamp(1 + e.q / e.b / 25 - e.l / e.b, 1, 5)) : 0;
  const own = r1(clamp(3 + (p.k - expected(p)) * 1.2 + Math.min(1, e.h * 0.2), 1, 5));
  // in whole hundredths, so that a score shown as 2.5 is never compared as 2.4999
  const score = Math.round((Math.round(team * 10) * Math.round(share * 10) + Math.round(own * 10) * Math.round((1 - share) * 10)) / 10) / 10;
  const [feeling, bias] = CAREERS.feelings[(seedOf(p) + s.month) % CAREERS.feelings.length]!;
  return { team, own, share, score, fair: e.b < 2 ? 'ne' : score < 2.5 ? 'low' : score < 3.5 ? 'meet' : 'high', e, feeling, bias };
}

const complete = (s: GameState, picks: Readonly<Record<string, Band>>) => { const R = reviewees(s); return R.length > 0 && R.every((p) => picks[p.id]); };

/** Calibration (1 time point): compare the ratings with the evidence before anyone hears them. */
export function calibrate(s: GameState, picks: Readonly<Record<string, Band>>): string[] | null {
  if (!complete(s, picks) || s.ap < 1) return null;
  s.ap--;
  return (hrd(s)!.cal = reviewees(s).filter((p) => picks[p.id] !== assess(s, p).fair).map((p) => p.id));
}

const RANK: Record<Band, number> = { low: 0, meet: 1, high: 2, ne: 1 };
/** Morale after hearing a rating: fair is accepted, too low hurts most, no evidence must not be a low score. */
export function ratingMorale(pick: Band, fair: Band): number {
  if (pick === fair) return pick === 'high' ? 5 : pick === 'low' ? -2 : 2;
  if (fair === 'ne') return pick === 'low' ? -12 : 0;
  if (pick === 'ne') return -5;
  return RANK[pick] < RANK[fair] ? -10 : 2;
}

/** Tell everyone their result (1 time point). Each rating that is too kind costs the others 2 morale, 4 at most. */
export function submitReview(s: GameState, picks: Readonly<Record<string, Band>>): ReviewRow[] | null {
  if (!complete(s, picks) || s.ap < 1) return null;
  s.ap--;
  const h = hrd(s)!, rows = reviewees(s).map((p): ReviewRow => {
    const a = assess(s, p), pick = picks[p.id]!;
    return { id: p.id, n: p.n, pick, fair: a.fair, dm: ratingMorale(pick, a.fair), bias: pick === a.fair ? '' : a.bias };
  });
  const kind = rows.filter((x) => x.pick !== x.fair && x.pick !== 'ne' && x.pick !== 'low' && (x.fair === 'ne' || RANK[x.pick] > RANK[x.fair]));
  for (const x of rows) {
    x.dm -= Math.min(4, 2 * kind.filter((y) => y !== x).length);
    mor(s.team.find((p) => p.id === x.id)!, x.dm);
  }
  const ok = rows.filter((x) => x.pick === x.fair).length, comp = (s.comp ??= {}) as Record<string, [number, number]>, c = comp.people ?? [0, 0];
  comp.people = [c[0] + Math.round(30 + (60 * ok) / rows.length), c[1] + 1];
  h.last = { m: s.month, rows }; endReview(s);
  return rows;
}

function endReview(s: GameState) {
  const h = hrd(s)!;
  delete h.due; delete h.dueW; delete h.cal;
  for (const p of s.team) delete p.rv;
}

// ---------- month end ----------

const late = (s: GameState, d: Deal) => { const p = d.proj!; return p.done < p.effort && ((!!d.due && s.month >= d.due) || (!!p.planM && s.month - num(p.start) + 1 > p.planM + 1)); };

/** Evidence, plans, people without a future here, and the round itself. Runs before finished projects release their people. */
export function careerMonth(s: GameState, c: MonthClose, act: readonly Deal[]) {
  const h = hrd(s);
  if (!h || h.from > s.month) return;
  if (h.due === s.month) {
    if (reviewees(s).length) { s.team.forEach((p) => mor(p, -5)); c.lines.push([say('missed'), 0]); }
    endReview(s);
  }
  const gains = new Map(s.team.map((p) => [p, planGain(s, p, act)]));
  let fee = 0;
  for (const p of s.team) {
    const d = act.find((x) => x.id === p.as), e = ((p.ev as Evidence | undefined) ?? { m: 0, b: 0, q: 0, l: 0, h: 0 });
    p.ev = { m: e.m + 1, b: e.b + (d ? 1 : 0), q: e.q + (d ? d.proj!.q : 0), l: e.l + (d && late(s, d) ? 1 : 0), h: e.h + (mentees(s, p.id).length ? 1 : 0) } satisfies Evidence;
    if (h.w !== 'mix' && performance(p) >= 75) mor(p, h.w === 'solo' ? 1 : -1);
  }
  for (const p of s.team) {
    const i = idpOf(p);
    if (!i) continue;
    if (i.done) {
      if (s.month - i.done >= 2) { mor(p, -4); c.lines.push([say('waiting', { name: p.n }), 0]); }
      continue;
    }
    if (i.course) fee += COURSE_FEE;
    i.pts += gains.get(p)!;
    if (i.pts < PLAN_NEED) continue;
    if (p.k >= TITLE_SKILL && !p.trk) { i.done = s.month; c.lines.push([say('planReady', { name: p.n, track: CAREERS.tracks[i.tr].t }), 0]); }
    else { p.xp = num(p.xp) + 5; mor(p, 6); p.pathM = s.month; delete p.idp; c.lines.push([say('planDone', { name: p.n }), 0]); }
  }
  if (fee) expense(s, c, say('course'), fee);
  const lost = s.team.filter((p) => noPath(s, p));
  if (lost.length) { lost.forEach((p) => mor(p, -2)); c.lines.push([say('noPath', { names: lost.map((p) => p.n).join(', ') }), 0]); c.learn.push('idp'); }
  if (cal(s.month) % 6 === 0) {
    for (const p of s.team) { p.rv = p.ev; delete p.ev; }
    h.due = s.month + 1; h.dueW = h.w; h.from = s.month + 1;
    if (h.next) { h.w = h.next; delete h.next; }
    if (s.team.some((p) => num((p.rv as Evidence).m) >= 3)) { c.lines.push([say('open'), 0]); c.learn.push('fairreview'); }
  }
}

/** To-do lines for the dashboard: [urgency, title, detail]. */
export function careerTodo(s: GameState): [number, string, string][] {
  if (!hrd(s) || s.over) return [];
  const ready = s.team.filter((p) => idpOf(p)?.done), lost = s.team.filter((p) => noPath(s, p)), names = (x: Employee[]) => x.map((p) => p.n).join(', '), out: [number, string, string][] = [];
  if (reviewees(s).length) out.push([3, 'แจ้งผลประเมิน 6 เดือน', `ทีม ${reviewees(s).length} คนรอผล ถ้าเลยเดือนนี้ขวัญจะลด`]);
  if (ready.length) out.push([2, `ตัดสินใจเรื่องตำแหน่ง: ${names(ready)}`, 'ทำแผนพัฒนาครบแล้ว รอคำตอบจากคุณ']);
  if (lost.length) out.push([2, `มองไม่เห็นทางโต: ${names(lost)}`, 'ยังไม่มีแผนพัฒนา ขวัญลดทุกเดือนและเสี่ยงลาออก']);
  return out;
}
