// The company's own code library (deals signed with "keep the source code"): each kept module saves
// effort on the next job in the same segment. It only stays useful while somebody looks after it:
// without an owner it ages, saves less and less, and in the end brings old bugs into new projects.
import type { GameState } from './state';

export const LIB = {
  /** Effort saved per module, and at most. */
  per: 0.08, max: 0.24,
  /** Condition lost per month without an owner; gained per month and skill level with one. */
  age: 4, care: 3,
  /** Share of the owner's working time. */
  time: 0.15,
  /** Below this condition the library saves nothing and starts a new project with old bugs. */
  stale: 40, bugs: 2,
};

type Lib = Record<string, number>;
const mods = (s: GameState) => (s.lib as Lib | undefined) ?? {};
export const libCount = (s: GameState, seg: string) => mods(s)[seg] || 0;
/** 0-100; saves from before this rule start at 100. */
export const libCondition = (s: GameState, seg: string) => (s.libQ as Lib | undefined)?.[seg] ?? 100;
export const libStale = (s: GameState, seg: string) => libCount(s, seg) > 0 && libCondition(s, seg) < LIB.stale;
export const libOwner = (s: GameState) => s.team.find((p) => p.id === s.libOwn);
/** Effort left on a new job after reuse (1 = nothing saved). */
export const libFactor = (s: GameState, seg: string) =>
  (libStale(s, seg) ? 1 : 1 - Math.min(LIB.max, LIB.per * libCount(s, seg)) * (libCondition(s, seg) / 100));

/** A module of a delivered project joins the library, new and tested. */
export function libAdd(s: GameState, seg: string) {
  const lib = (s.lib ??= {}) as Lib, k = lib[seg] || 0;
  ((s.libQ ??= {}) as Lib)[seg] = Math.round((libCondition(s, seg) * k + 100) / (k + 1));
  lib[seg] = k + 1;
}

/** Month end: the library ages, or its owner brings it up to date. */
export function libraryMonth(s: GameState, lines: [string, number][], names: Readonly<Record<string, string>>, learn: (k: string) => void) {
  const segs = Object.keys(mods(s)).filter((k) => libCount(s, k) > 0);
  if (!segs.length) return;
  const own = libOwner(s), q = (s.libQ ??= {}) as Lib;
  if (s.libOwn && !own) { s.libOwn = ''; lines.push(['คนดูแลคลังงานใช้ซ้ำไม่อยู่ในทีมแล้ว ยังไม่มีคนรับช่วง', 0]); }
  for (const k of segs) {
    const was = libCondition(s, k), now = Math.max(0, Math.min(100, was + (own ? LIB.care * own.k : -LIB.age)));
    q[k] = now;
    if (was >= 70 && now < 70) { lines.push([`คลังงานใช้ซ้ำ (${names[k] ?? k}) เริ่มเก่า ช่วยลดงานได้น้อยลง ควรมีคนดูแล`, 0]); learn('reuse'); }
    if (was >= LIB.stale && now < LIB.stale) { lines.push([`คลังงานใช้ซ้ำ (${names[k] ?? k}) ล้าสมัยแล้ว ถ้านำไปใช้ โครงการใหม่จะได้บั๊กเก่าติดมาด้วย`, 0]); learn('reuse'); }
  }
}

// ---------- player choices ----------

export const setLibOwner = (s: GameState, id: string) => { s.libOwn = id; };
/** Take a segment's modules out of use. */
export function retireLib(s: GameState, seg: string) {
  delete mods(s)[seg];
  if (s.libQ) delete (s.libQ as Lib)[seg];
}
