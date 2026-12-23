// Side Story role stories: each role's story is a read-only prologue, four playable chapters
// (the Side Story chapter rules in ./side.ts) and a read-only ending. A chapter opens once the one
// before it has been played; the ending opens after all four and is good / mid / bad from the
// average outcome of the four chapters (best runs). Pure rules: progress is the Side Story save.
import { outOf } from './side';

export type Ending = 'good' | 'mid' | 'bad';
export interface StoryDef {
  t: string; project: string; cast: string; inspo: string;
  prologue: { t: string; p: string[] }; ending: { t: string; p: string[]; end: Record<Ending, string> };
  chapters: string[];
}
type Best = Record<string, { out: number; outBest?: number } | undefined>;

/** Chapter i (0-3) can be played once chapter i-1 has been finished at least once. */
export const unlocked = (best: Best, D: StoryDef, i: number) => i === 0 || !!best[D.chapters[i - 1]!];
/** Number of the story's chapters finished at least once. */
export const done = (best: Best, D: StoryDef) => D.chapters.filter((id) => best[id]).length;
export const complete = (best: Best, D: StoryDef) => done(best, D) === D.chapters.length;

/** Average outcome of the four chapters (the best outcome of each), or null while the story is not complete. */
export function outcome(best: Best, D: StoryDef): number | null {
  if (!complete(best, D)) return null;
  return Math.round(D.chapters.reduce((a, id) => a + outOf(best[id]!), 0) / D.chapters.length);
}

/** The ending, with the same bands as a chapter's own ending (out < 45 bad, < 65 mid). */
export function ending(best: Best, D: StoryDef): Ending | null {
  const o = outcome(best, D);
  return o === null ? null : o < 45 ? 'bad' : o < 65 ? 'mid' : 'good';
}
