// Side Story arcs: one continuous 6-chapter story per role (prologue, 4 decision chapters, ending).
// Each decision moves the role's three meters; the ending (good / mid / bad) comes from the two
// key meters. Pure rules: the save lives in the Side Story save (SS.story), never in the CEO game.
export type Meters = Record<string, number>;
export interface StoryOption { l: string; m: Meters; r: string; alt?: { if: [number, number]; m: Meters; r: string } }
export interface StoryChapter { n: number; t: string; kind?: string; p: string[]; o?: StoryOption[]; k?: string; scene?: string; ref?: string; links?: string[]; end?: Record<Ending, string> }
export interface StoryDef { t: string; project: string; cast: string; inspo: string; m: [string, string, number][]; key: [string, string]; bad?: [number, number]; ch: StoryChapter[]; cards: Record<string, unknown> }
export type Ending = 'good' | 'mid' | 'bad';
/** Progress of one role's story: chapter index i, meters, picks[i] = option index (or null). */
export interface StoryRun { i: number; m: Meters; picks: (number | null)[]; end: Ending | null; done?: boolean; best?: Ending; plays?: number }
export interface StoryPick { l: string; r: string; dm: Meters; k: string | null }

const clamp = (v: number) => Math.max(0, Math.min(100, v));
const RANK: Record<Ending, number> = { bad: 0, mid: 1, good: 2 };

export function start(D: StoryDef, prev?: StoryRun | null): StoryRun {
  const R: StoryRun = { i: 0, m: Object.fromEntries(D.m.map(([k, , v]) => [k, v])), picks: D.ch.map(() => null), end: null };
  if (prev?.best) R.best = prev.best;
  R.plays = (prev?.plays || 0) + (prev ? 1 : 0);
  return R;
}

/** The option index picked in the chapter numbered n (doc numbering, prologue = 1). */
const pickedIn = (R: StoryRun, D: StoryDef, n: number) => { const i = D.ch.findIndex((c) => c.n === n); return i < 0 ? null : R.picks[i] ?? null; };

/** The effect an option has now (some options change with an earlier choice). */
export function effect(R: StoryRun, D: StoryDef, o: StoryOption): { m: Meters; r: string; alt: boolean } {
  if (o.alt && pickedIn(R, D, o.alt.if[0]) === o.alt.if[1]) return { m: o.alt.m, r: o.alt.r, alt: true };
  return { m: o.m, r: o.r, alt: false };
}

export const needsPick = (R: StoryRun, D: StoryDef) => !!D.ch[R.i]?.o && R.picks[R.i] == null;

/** Choose option n in the current chapter. Returns null if the chapter has no open decision. */
export function pick(R: StoryRun, D: StoryDef, n: number): StoryPick | null {
  const C = D.ch[R.i];
  if (!C?.o || R.picks[R.i] != null || !C.o[n]) return null;
  const o = C.o[n]!, e = effect(R, D, o), dm: Meters = {};
  for (const [k, v] of Object.entries(e.m)) { const b = R.m[k] ?? 50; R.m[k] = clamp(b + v); dm[k] = R.m[k]! - b; }
  R.picks[R.i] = n;
  return { l: o.l, r: e.r, dm, k: C.k || null };
}

/** The result of the pick already made in chapter index i (for showing it again). */
export function result(R: StoryRun, D: StoryDef, i: number): { l: string; r: string; m: Meters } | null {
  const C = D.ch[i], n = R.picks[i];
  if (!C?.o || n == null) return null;
  const o = C.o[n]!, past: StoryRun = { ...R, picks: R.picks.map((p, j) => (j < i ? p : null)) }, e = effect(past, D, o);
  return { l: o.l, r: e.r, m: e.m };
}

export function ending(R: StoryRun, D: StoryDef): Ending {
  if (D.bad && pickedIn(R, D, D.bad[0]) === D.bad[1]) return 'bad';
  const [a, b] = D.key.map((k) => R.m[k] ?? 0) as [number, number], avg = (a + b) / 2;
  return avg >= 65 && Math.min(a, b) >= 55 ? 'good' : avg < 45 ? 'bad' : 'mid';
}

/** Move to the next chapter. Reaching the last chapter fixes the ending and records the best one. */
export function next(R: StoryRun, D: StoryDef): 'ok' | 'pick' | 'end' {
  if (needsPick(R, D)) return 'pick';
  if (R.i >= D.ch.length - 1) return 'end';
  R.i++;
  if (R.i === D.ch.length - 1) {
    R.end = ending(R, D); R.done = true;
    if (!R.best || RANK[R.end] > RANK[R.best]) R.best = R.end;
  }
  return 'ok';
}
