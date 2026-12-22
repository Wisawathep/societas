// Side Story chapter rules (legacy ssStart/ssProbe/ssPick/ssNext/ssScore/ssFinish, file 30).
// A chapter is a brief, limited investigation time (probes reveal facts), a list of scenes
// with options, outcome meters and process dimensions. This state is separate from the CEO
// game: nothing here reads or writes GameState.

import { mulberry32 } from './rng';

export type Delta = Record<string, number>;
export interface Branch { d?: Delta; m?: Delta; r?: string; k?: string }
export interface SceneOption extends Branch { l: string; show?: string; need?: string; y?: Branch; n?: Branch }
export interface Scene { o: SceneOption[]; [k: string]: unknown }
export interface Probe { id: string; c: number; [k: string]: unknown }
export interface Chapter { role: string; time: number; m: [string, string, number][]; dims: [string, string][]; probes: Probe[]; sc: Scene[]; cards: Record<string, unknown>; [k: string]: unknown }

export interface Pick { i: number; l: string; r?: string; used: string | null }
export interface Last { l: string; r?: string; dm: Delta; k: string | null; kn: boolean | null; sh: boolean }
export interface Run {
  ch: string; t: number; f: string[]; m: Record<string, number>; d: Record<string, [number, number]>;
  i: number; ph: 'brief' | 'scene' | 'res' | 'end'; picks: Pick[]; last: Last | null; newF?: string | null; sc?: Score;
}
export interface Score { ds: [string, number][]; proc: number; out: number }
export interface SideSave { v: number; best: Record<string, { proc: number; out: number; g: string; at: number }>; cards: string[]; cur: Run | null; runs?: number; last?: Run; [k: string]: unknown }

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

/** Options shown in a scene: hidden ones (show) appear only once their fact is known. */
export const visibleOptions = (S0: Scene, R: Run): SceneOption[] => S0.o.filter((o) => !o.show || R.f.includes(o.show));

/**
 * The visible options in the order the screen shows them; n is the index pick() takes. The content
 * files list the best option first most of the time, so each run (SideSave.runs) shuffles every
 * scene. The place of an option depends only on the run and the scene: it survives a reload, and
 * an option revealed by a probe does not reorder the others.
 */
export function shownOptions(S0: Scene, R: Run, run: number): { o: SceneOption; n: number }[] {
  const place = (o: SceneOption) => {
    let h = 2166136261;
    for (const c of `${R.ch}|${run}|${R.i}|${S0.o.indexOf(o)}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return mulberry32(h)();
  };
  return visibleOptions(S0, R).map((o, n) => ({ o, n, at: place(o) })).sort((a, b) => a.at - b.at).map(({ o, n }) => ({ o, n }));
}

/**
 * Choose the n-th visible option. Process points per dimension are scored against the best any
 * option of the scene could give; meters move and stay within 0-100. Returns the card unlocked.
 */
export function pick(R: Run, C: Chapter, n: number): { ok: boolean; card: string | null } {
  const S0 = C.sc[R.i]!, o = visibleOptions(S0, R)[n];
  if (!o) return { ok: false, card: null };
  const known = o.need ? R.f.includes(o.need) : null;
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

/** End the run: unlock the chapter's cards, keep the best process score, archive the run. */
export function finish(SS: SideSave, C: Chapter, now: number): Score {
  const R = SS.cur!, sc = score(R);
  R.ph = 'end'; R.sc = sc;
  Object.keys(C.cards).forEach((k) => { if (!SS.cards.includes(k)) SS.cards.push(k); });
  const b = SS.best[R.ch];
  if (!b || sc.proc > b.proc) SS.best[R.ch] = { proc: sc.proc, out: sc.out, g: grade(sc.proc), at: now };
  SS.last = JSON.parse(JSON.stringify(R)) as Run; SS.cur = null;
  return sc;
}
