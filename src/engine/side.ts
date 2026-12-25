// Side Story chapter rules (legacy ssStart/ssProbe/ssPick/ssNext/ssScore/ssFinish, file 30).
// A chapter is a brief, limited investigation time (probes reveal facts), a list of scenes
// with options, outcome meters and process dimensions. This state is separate from the CEO
// game: nothing here reads or writes GameState.

import { placeOf } from './rng';

export type Delta = Record<string, number>;
export interface Branch { d?: Delta; m?: Delta; r?: string; k?: string }
export interface SceneOption extends Branch { l: string; show?: string; need?: string; /** What choosing it gets done: later scenes can `need` or `show` it like a probed fact. */ gets?: string; y?: Branch; n?: Branch }
/** An earlier choice: one of `opts` (indexes in the content) in that scene. */
export type After = [scene: number, opts: number[]];
/** Another opening line for a scene, used when the earlier choice (or every one of a list) was made; `known` as in EndIf. */
export interface AltSay { after: After | After[]; known?: boolean; say: string }
/** A sentence added to a chapter's ending when every condition holds; `known` also asks if the last choice was made knowing its `need` fact. */
export interface EndIf { after: After[]; known?: boolean; t: string }
/** Another main sentence for the outcome bands in `at` (0 bad, 1 mid, 2 good) when the usual one would contradict the choices; the first that holds is used. */
export interface EndAlt extends EndIf { at: number[] }
export interface Scene { say?: string; alt?: AltSay[]; o: SceneOption[]; [k: string]: unknown }
export interface Probe { id: string; c: number; [k: string]: unknown }
/** The client's work flow today (AS-IS), drawn by the player before writing requirements. */
export interface FlowMap {
  /** Steps in the right order, the step where the work goes wrong, and why. */
  steps: string[]; weak: number; why: string;
  /** Probes that show how the work is really done: one of them is needed before drawing. */
  from: string[];
  /** Meters and process points for a map that is right the first time (later: half). */
  m: Delta; d: Delta;
}
export interface Chapter { map?: FlowMap; role: string; time: number; m: [string, string, number][]; dims: [string, string][]; probes: Probe[]; sc: Scene[]; end?: string[]; endAlt?: EndAlt[]; endIf?: EndIf[]; cards: Record<string, unknown>; [k: string]: unknown }

export interface Pick { i: number; l: string; r?: string; used: string | null }
export interface Last { l: string; r?: string; dm: Delta; k: string | null; kn: boolean | null; sh: boolean }
export interface Run {
  ch: string; t: number; f: string[]; m: Record<string, number>; d: Record<string, [number, number]>;
  /** What earlier choices got done (SceneOption.gets). */ got?: string[];
  /** The work flow map: tries so far, and what the last one got wrong ('' = the map is right). */ map?: { n: number; bad: '' | 'order' | 'weak' };
  i: number; ph: 'brief' | 'scene' | 'res' | 'end'; picks: Pick[]; last: Last | null; newF?: string | null; sc?: Score;
}
export interface Score { ds: [string, number][]; proc: number; out: number }
/** Best run of a chapter by process score; outBest is set only when another run had a better outcome. */
export interface Best { proc: number; out: number; g: string; at: number; outBest?: number }
export interface SideSave { v: number; best: Record<string, Best>; cards: string[]; cur: Run | null; runs?: number; last?: Run; [k: string]: unknown }

export const grade = (s: number): 'S' | 'A' | 'B' | 'C' => (s >= 85 ? 'S' : s >= 70 ? 'A' : s >= 50 ? 'B' : 'C');

export function startRun(id: string, C: Chapter): Run {
  const m: Record<string, number> = {}, d: Record<string, [number, number]> = {};
  C.m.forEach(([k, , v]) => { m[k] = v; });
  C.dims.forEach(([k]) => { d[k] = [0, 0]; });
  return { ch: id, t: C.time, f: [], m, d, i: 0, ph: 'brief', picks: [], last: null };
}

/** Spend investigation time on a probe. 'time' = not enough hours left; 'skip' = unknown or done. */
export function probe(R: Run, C: Chapter, pid: string): 'ok' | 'time' | 'skip' {
  const p = C.probes.find((x) => x.id === pid);
  if (!p || R.f.includes(pid)) return 'skip';
  if (R.t < p.c) return 'time';
  R.t -= p.c; R.f.push(pid); R.newF = pid;
  return 'ok';
}

/** Can the work flow be drawn yet? Only from what was read or seen, and only before the first scene. */
export const canDraw = (R: Run, C: Chapter): boolean => !!C.map && R.ph === 'brief' && R.map?.bad !== '' && C.map.from.some((id) => R.f.includes(id));
/** The steps in the order the screen offers them (indexes into the right order). */
export const mapPlaces = (R: Run, C: Chapter, run: number): number[] =>
  C.map!.steps.map((_, i) => i).sort((a, b) => placeOf(`${R.ch}|${run}|map|${a}`) - placeOf(`${R.ch}|${run}|map|${b}`));
/**
 * Hand in a work flow: the steps in order and the step that goes wrong. A right map moves the meters
 * and adds process points, half of them after a wrong try. Skipping the map costs nothing.
 */
export function drawMap(R: Run, C: Chapter, order: number[], weak: number): 'ok' | 'order' | 'weak' | 'skip' {
  const M = C.map;
  if (!M || !canDraw(R, C)) return 'skip';
  const n = (R.map?.n ?? 0) + 1, bad = order.length !== M.steps.length || order.some((x, i) => x !== i) ? 'order' : weak !== M.weak ? 'weak' : '';
  R.map = { n, bad };
  if (bad) return bad;
  const part = (v: number) => (n === 1 ? v : Math.ceil(v / 2));
  Object.entries(M.m).forEach(([k, v]) => { R.m[k] = Math.max(0, Math.min(100, R.m[k]! + part(v))); });
  Object.entries(M.d).forEach(([k, v]) => { const x = part(v), cur = (R.d[k] ??= [0, 0]); cur[0] += x; cur[1] += x; });
  return 'ok';
}

/** The choice made in scene s, if it was one of `opts` (indexes in the content). */
const chose = (C: Chapter, R: Run, s: number, opts: number[]): Pick | undefined => R.picks.find((p) => p.i === s && opts.some((o) => C.sc[s]!.o[o]?.l === p.l));

/** Were all these earlier choices made (and the last one with or without its `need` fact)? */
const held = (C: Chapter, R: Run, after: After[], known?: boolean): boolean => {
  const ps = after.map(([s, opts]) => chose(C, R, s, opts));
  return ps.every(Boolean) && (known === undefined || known === !!ps[ps.length - 1]!.used);
};

/**
 * The ending of a finished run: the overall outcome, then what the player's own choices left behind
 * (audit 2026-12-24 SS-01: the ending used to tell things the player had not done; audit 2026-12-25
 * SS2-01/02: the outcome's sentence could contradict a choice, so `endAlt` replaces it there).
 */
export function endText(C: Chapter, R: Run): string {
  const out = R.sc!.out, at = out < 45 ? 0 : out < 65 ? 1 : 2;
  const main = C.endAlt?.find((e) => e.at.includes(at) && held(C, R, e.after, e.known))?.t ?? C.end![at]!;
  return [main, ...(C.endIf ?? []).filter((e) => held(C, R, e.after, e.known)).map((e) => e.t)].join(' ');
}

/** The conditions of an opening line as a list. */
export const afters = ({ after }: AltSay): After[] => (Array.isArray(after[0]) ? after as After[] : [after as After]);

/** The scene's opening line, following what the player chose earlier (review finding S5). */
export function sceneSay(C: Chapter, R: Run): string {
  const S0 = C.sc[R.i]!;
  const hit = S0.alt?.find((a) => held(C, R, afters(a), a.known));
  return hit?.say ?? S0.say ?? '';
}

/** Has the player done anything in the chapter in progress that a new start would throw away? */
export const inProgress = (R: Run | null | undefined): R is Run => !!R && R.ph !== 'end' && (R.ph !== 'brief' || R.f.length > 0);

/** Is a fact known from a probe, or a thing done by an earlier choice? */
const has = (R: Run, k: string) => R.f.includes(k) || !!R.got?.includes(k);

/** Options shown in a scene: hidden ones (show) appear only once their fact is known. */
export const visibleOptions = (S0: Scene, R: Run): SceneOption[] => S0.o.filter((o) => !o.show || has(R, o.show));

/**
 * The visible options in the order the screen shows them; n is the index pick() takes. The content
 * files list the best option first most of the time, so each run (SideSave.runs) shuffles every
 * scene. The place of an option depends only on the run and the scene: it survives a reload, and
 * an option revealed by a probe does not reorder the others.
 */
export function shownOptions(S0: Scene, R: Run, run: number): { o: SceneOption; n: number }[] {
  const place = (o: SceneOption) => placeOf(`${R.ch}|${run}|${R.i}|${S0.o.indexOf(o)}`);
  return visibleOptions(S0, R).map((o, n) => ({ o, n, at: place(o) })).sort((a, b) => a.at - b.at).map(({ o, n }) => ({ o, n }));
}

/**
 * Choose the n-th visible option. Process points per dimension are scored against the best any
 * option of the scene could give; meters move and stay within 0-100. Returns the card unlocked.
 */
export function pick(R: Run, C: Chapter, n: number): { ok: boolean; card: string | null } {
  const S0 = C.sc[R.i]!, o = visibleOptions(S0, R)[n];
  if (!o) return { ok: false, card: null };
  const known = o.need ? has(R, o.need) : null;
  const X: SceneOption = { ...o, ...(o.need ? (known ? o.y : o.n) : {}) };
  const mx: Delta = {};
  S0.o.forEach((q) => [q, q.y || {}, q.n || {}].forEach((z) => Object.entries(z.d || {}).forEach(([k, v]) => { mx[k] = Math.max(mx[k] || 0, v); })));
  Object.entries(mx).forEach(([k, v]) => {
    if (!v) return;
    const cur = (R.d[k] ??= [0, 0]);
    cur[1] += v; cur[0] += Math.min((X.d || {})[k] || 0, v);
  });
  const dm: Delta = {};
  Object.entries(X.m || {}).forEach(([k, v]) => { const b0 = R.m[k]!; R.m[k] = Math.max(0, Math.min(100, b0 + v)); dm[k] = R.m[k]! - b0; });
  R.picks.push({ i: R.i, l: o.l, r: X.r, used: o.need && known ? o.need : o.show || null });
  R.last = { l: o.l, r: X.r, dm, k: X.k || null, kn: known, sh: !!o.show };
  if (o.gets) (R.got ??= []).push(o.gets);
  R.ph = 'res';
  return { ok: true, card: X.k || null };
}

/** Move to the next scene; 'end' when the chapter is over (call finish). */
export function next(R: Run, C: Chapter): 'scene' | 'end' {
  R.i++; R.last = null; R.newF = null;
  if (R.i >= C.sc.length) return 'end';
  R.ph = 'scene';
  return 'scene';
}

/** Process score = average % per dimension that had points at stake; outcome = average meter. */
export function score(R: Run): Score {
  const ds = Object.entries(R.d).filter(([, v]) => v[1] > 0).map(([k, v]) => [k, Math.round(v[0] / v[1] * 100)] as [string, number]);
  const proc = ds.length ? Math.round(ds.reduce((a, [, v]) => a + v, 0) / ds.length) : 0;
  const ms = Object.values(R.m), out = Math.round(ms.reduce((a, v) => a + v, 0) / ms.length);
  return { ds, proc, out };
}

/** Best outcome of a chapter over all its runs (saves from before outBest only have out). */
export const outOf = (b: { out: number; outBest?: number }) => b.outBest ?? b.out;

/**
 * End the run: unlock the chapter's cards, keep the run with the best process score and, apart from
 * it, the best outcome (so a replay never makes the story's ending worse: S6), archive the run.
 */
export function finish(SS: SideSave, C: Chapter, now: number): Score {
  const R = SS.cur!, sc = score(R);
  R.ph = 'end'; R.sc = sc;
  Object.keys(C.cards).forEach((k) => { if (!SS.cards.includes(k)) SS.cards.push(k); });
  const b = SS.best[R.ch];
  const top = b ? Math.max(outOf(b), sc.out) : sc.out;
  if (!b || sc.proc > b.proc) SS.best[R.ch] = { proc: sc.proc, out: sc.out, g: grade(sc.proc), at: now };
  const kept = SS.best[R.ch]!;
  if (top > kept.out) kept.outBest = top;
  SS.last = JSON.parse(JSON.stringify(R)) as Run; SS.cur = null;
  return sc;
}

/** Can this chapter run still be played with today's content? */
function runFits(R: Run, C: Chapter | undefined): boolean {
  if (!C || !R.m || !R.d || !Array.isArray(R.picks)) return false;
  return C.m.every(([k]) => typeof R.m[k] === 'number') && Object.keys(R.m).length === C.m.length
    && R.f.every((id) => C.probes.some((p) => p.id === id)) && R.i <= C.sc.length - (R.ph === 'end' ? 0 : 1) && R.picks.every((p) => !!C.sc[p.i]);
}
interface SimLike { id: string; st: Record<string, unknown>; items: Record<string, unknown> }
interface SimDefLike { st: { id: string }[]; needs: { id: string }[]; wants: { id: string }[] }
const simFits = (S: SimLike, D: SimDefLike | undefined): boolean => !!D && D.st.every((s) => !!S.st?.[s.id])
  && Object.keys(S.items ?? {}).every((id) => [...D.needs, ...D.wants].some((x) => x.id === id));

/**
 * Read a stored Side Story save. A run left half-way in a chapter or project whose content has
 * changed since is dropped, because its screens cannot be drawn (audit 2026-12-24 SS-11); grades and cards stay.
 */
export function openSave(L: SideSave | null, chapters: Record<string, Chapter>, sims: Record<string, SimDefLike>): { SS: SideSave; dropped: boolean } | null {
  if (!L || L.v !== 1) return null;
  const SS = L as SideSave & { sim?: SimLike | null; simLast?: SimLike };
  SS.cards = SS.cards || []; SS.best = SS.best || {};
  let dropped = false;
  if (SS.cur && !runFits(SS.cur, chapters[SS.cur.ch])) { SS.cur = null; dropped = true; }
  if (SS.sim && !simFits(SS.sim, sims[SS.sim.id])) { SS.sim = null; dropped = true; }
  if (SS.last && !runFits(SS.last, chapters[SS.last.ch])) delete SS.last;
  if (SS.simLast && !simFits(SS.simLast, sims[SS.simLast.id])) delete SS.simLast;
  return { SS, dropped };
}
