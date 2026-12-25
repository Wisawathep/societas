// How systematic the company is (levels 1-5) and how each quarter's capacity is split between
// signed work, building the company and trying new markets.
//
// The level is judged from evidence at every quarter end, not from staff skill: the CEO puts work
// processes in place, each with an owner, and a process takes hold only in months when the company
// really worked that way. Capacity for improving comes from the split, so the two rules feed each
// other: work not spent on contracts slows projects now and pays back later.
//
// Nothing here changes a company that uses neither (`state.org` and `state.prio` stay undefined, and
// no random number is drawn), so older saves play on as before.
import { cal, yr } from './calendar';
import { clamp, type Rng } from './rng';
import type { MonthClose } from './finance';
import { careLoad, personV, type Deal } from './projects';
import { aiOf, effectivePlan } from './work';
import type { Employee, GameState } from './state';
import textJson from '../content/org.json';

export type ProcessId = 'kickoff' | 'quality' | 'numbers' | 'people' | 'goals';
export type Market = 'sme' | 'corp' | 'govs';
/** A process in use: since month m, owner (employee id), adoption 0-100, last month's evidence. */
export interface Process { m: number; own: string; a: number; ok?: boolean | null }
export interface Org { lv: number; p: Partial<Record<ProcessId, Process>>; hist: { m: number; lv: number }[] }
/** The split in %, signed work gets the rest. q = quarter it was last decided in, exp = experiment progress. */
export interface Split { i: number; e: number; seg: Market }
export interface Prio extends Split {
  q: string; exp: number;
  tries: Partial<Record<Market, number>>;
  /** Month a market experiment last succeeded. */
  proven: Partial<Record<Market, number>>;
  hist: { q: string; i: number; e: number; seg: Market; won?: boolean }[];
}

export const ORG_TEXT = textJson as {
  levels: Record<string, { t: string; d: string }>;
  processes: Record<ProcessId, { t: string; d: string }>;
  markets: Record<Market, string>;
};
export const PROCESSES = Object.keys(ORG_TEXT.processes) as ProcessId[];

/** Quarter label, the same text legacy OKRs are saved with. */
export const quarterId = (month: number) => `Q${Math.ceil(cal(month) / 3)} ปี ${yr(month)}`;

const orgOf = (s: GameState) => s.org as Org | undefined;
const prioOf = (s: GameState) => s.prio as Prio | undefined;
export const orgLevel = (s: GameState) => orgOf(s)?.lv ?? 1;
const used = (s: GameState) => Object.entries(orgOf(s)?.p ?? {}) as [ProcessId, Process][];

// ---------- what a level gives ----------

export interface OrgEffects {
  /** Points added in the acceptance test. */ accept: number;
  /** Project quality gained per month. */ q: number;
  /** Share of speed a newcomer keeps in the first month, and that the rest of the team keeps. */ newcomer: number; teaching: number;
  /** True project numbers without a PM or an audit. */ known: boolean;
  /** Extra projects at once. */ wip: number;
  speed: number;
  /** Points in a government technical score. */ gov: number;
}
export function orgEffects(s: GameState): OrgEffects {
  const lv = orgLevel(s);
  return {
    accept: 5 * (lv - 1), q: lv >= 3 ? 2 : lv - 1, newcomer: lv >= 3 ? 0.7 : 0.5, teaching: lv >= 3 ? 0.95 : 0.9,
    known: lv >= 4, wip: lv >= 4 ? 1 : 0, speed: 1 + 0.03 * (lv - 1), gov: lv >= 3 ? 4 : 0,
  };
}

// ---------- processes ----------

/** Speed lost to forms and meetings per new process, down to a fifth once it is a habit; double in a team this small (audit 2026-12-25 BL2-06). */
export const OVERHEAD = 0.01, SMALL_TEAM = 3;
export const processOverhead = (s: GameState) => used(s).reduce((a, [, p]) => a + OVERHEAD * (1 - 0.8 * Math.min(100, p.a) / 100), 0) * (s.team.length <= SMALL_TEAM ? 2 : 1);
/** Processes one person can own. */
export const MAX_OWNED = 2;
const owned = (s: GameState, id: string, except?: ProcessId) => used(s).filter(([k, p]) => p.own === id && k !== except).length;
/** People who can own this process, most skilled first. */
export const possibleOwners = (s: GameState, k: ProcessId): Employee[] =>
  s.team.filter((p) => owned(s, p.id, k) < MAX_OWNED).sort((a, b) => b.k - a.k);

/** Put a process in place (1 time point). False when it cannot be done. */
export function startProcess(s: GameState, k: ProcessId, own: string): boolean {
  if (s.over || s.ap < 1 || orgOf(s)?.p[k] || !possibleOwners(s, k).some((p) => p.id === own)) return false;
  s.ap--;
  const o = ((s.org as Org | undefined) ??= { lv: 1, p: {}, hist: [] });
  o.p[k] = { m: s.month, own, a: 0 };
  return true;
}
export function setOwner(s: GameState, k: ProcessId, own: string): boolean {
  const p = orgOf(s)?.p[k];
  if (s.over || !p || !possibleOwners(s, k).some((x) => x.id === own)) return false;
  p.own = own;
  return true;
}
export function dropProcess(s: GameState, k: ProcessId): boolean {
  if (s.over || !orgOf(s)?.p[k]) return false;
  delete orgOf(s)!.p[k];
  return true;
}
/** Processes whose owner has left the company. */
export const ownerless = (s: GameState): ProcessId[] => used(s).filter(([, p]) => !s.team.some((x) => x.id === p.own)).map(([k]) => k);

const num = (x: unknown) => (typeof x === 'number' ? x : 0);
/** Did the company work this way this month? null = there was nothing to use the process on. */
export function followed(s: GameState, k: ProcessId, act: readonly Deal[], dirOn: (k: string) => boolean): boolean | null {
  const on = (d: Deal, r: string) => s.team.some((p) => p.as === d.id && p.r === r);
  const each = (f: (d: Deal) => boolean) => (act.length ? act.every(f) : null);
  switch (k) {
    case 'kickoff': return each((d) => !!d.ko);
    case 'quality': return each((d) => !(aiOf(d) && d.proj!.ship) // shipping AI output unreviewed is the opposite of this process
      && (on(d, 'QA Engineer') || (!!d.uat && s.month - d.uat <= 2) || dirOn('review') || effectivePlan(s, d)[2] === 2));
    case 'numbers': return each((d) => on(d, 'Project Manager (PM)') || d.audit === s.month || orgEffects(s).known); // from level 4 the numbers come by themselves (audit 2026-12-25 BL2-06)
    case 'people': return s.team.length ? s.team.filter((p) => num(p.oo) > 0 && s.month - num(p.oo) < 3).length * 2 >= s.team.length : null;
    case 'goals': return (s.okr as { q?: string } | null | undefined)?.q === quarterId(s.month);
  }
}

/** Adoption gained in a month the process was followed: the split's investment and the owner's skill speed it up. */
export const adoptionGain = (invest: number, ownerSkill: number) => (10 + 0.5 * invest) * (0.7 + 0.1 * ownerSkill);
export const ADOPTION_LOSS = 10;

// ---------- levels ----------

/** Evidence a level needs: n processes with adoption a, delivered projects, and margins as quoted. */
export const LEVEL_NEEDS: Readonly<Record<number, { n: number; a: number; done: number; gm?: boolean; must?: ProcessId }>> = {
  2: { n: 2, a: 40, done: 0 }, 3: { n: 3, a: 60, done: 0 }, 4: { n: 4, a: 75, done: 1, must: 'numbers' }, 5: { n: 5, a: 90, done: 2, gm: true },
};
/** A level is kept until adoption falls this far below what it needed. */
export const LEVEL_SLACK = 15;

/** What is still missing for a level: [requirement, have, need, ok]. */
export function levelCheck(s: GameState, lv: number, slack = 0): { t: string; ok: boolean }[] {
  const need = LEVEL_NEEDS[lv];
  if (!need) return [];
  const at = need.a - slack, P = used(s), ok = P.filter(([, p]) => p.a >= at).length;
  const R = [{ t: `ระบบงานที่ทีมใช้จริง ${at}% ขึ้นไป ${ok}/${need.n} ระบบ`, ok: ok >= need.n }];
  if (need.must) R.push({ t: `ระบบ "${ORG_TEXT.processes[need.must].t}" ใช้จริง ${at}% ขึ้นไป`, ok: P.some(([k, p]) => k === need.must && p.a >= at) });
  if (slack) return R; // delivered projects do not go away
  const D = (s.deals as unknown as Deal[]).filter((d) => d.doneM && !d.termd).sort((a, b) => a.doneM! - b.doneM!);
  if (need.done) R.push({ t: `ส่งมอบโครงการแล้ว ${Math.min(D.length, need.done)}/${need.done} โครงการ`, ok: D.length >= need.done });
  if (need.gm) {
    const L = D.filter((d) => d.actGM !== undefined).slice(-2);
    R.push({ t: 'กำไรขั้นต้นจริงของ 2 โครงการล่าสุดต่ำกว่าที่เสนอไม่เกิน 5 จุด', ok: L.length === 2 && L.reduce((a, d) => a + d.actGM! - num(d.estGM), 0) / 2 >= -0.05 });
  }
  return R;
}
const meets = (s: GameState, lv: number, slack = 0) => levelCheck(s, lv, slack).every((x) => x.ok);

// ---------- the quarter's split ----------

export const SPLIT = { step: 10, maxInvest: 40, maxExplore: 30, minProtect: 40 };
export const validSplit = (x: Split) =>
  [x.i, x.e].every((v) => v >= 0 && v % SPLIT.step === 0) && x.i <= SPLIT.maxInvest && x.e <= SPLIT.maxExplore && 100 - x.i - x.e >= SPLIT.minProtect && x.seg in ORG_TEXT.markets;
/** The first decision of a quarter is free; changing it later costs a time point. */
export const splitCost = (s: GameState) => (prioOf(s)?.q === quarterId(s.month) ? 1 : 0);

export function setSplit(s: GameState, x: Split): boolean {
  const cost = splitCost(s);
  if (s.over || !validSplit(x) || s.ap < cost) return false;
  s.ap -= cost;
  const p = ((s.prio as Prio | undefined) ??= { ...x, q: '', exp: 0, tries: {}, proven: {}, hist: [] });
  if (p.seg !== x.seg) p.exp = 0; // what was learned about one market says nothing about another
  p.i = x.i; p.e = x.e; p.seg = x.seg; p.q = quarterId(s.month);
  return true;
}

/** People with nothing to do take the non-contract work first; only the rest slows projects down. Time they already give to delivered systems is gone (audit 2026-12-25 PH2-14). */
export function splitPace(s: GameState, x: Pick<Split, 'i' | 'e'> | undefined = prioOf(s)): number {
  if (!x || !s.team.length) return 1;
  const sub = (s.sub as { ids?: string[] } | null | undefined)?.ids ?? [];
  const free = s.team.filter((p) => !p.as && !sub.includes(p.id)), v = free.reduce((a, p) => a + personV(s, p), 0);
  const idle = (free.length / s.team.length) * (v ? Math.max(0, 1 - careLoad(s) / v) : 1);
  return 1 - Math.max(0, (x.i + x.e) / 100 - idle);
}
/** Multiplier on every project's speed: the split, the overhead of processes, the level. */
export const orgPace = (s: GameState) => splitPace(s) * (1 - processOverhead(s)) * orgEffects(s).speed;

/** Experience everyone gains per month from the investment share, on top of project work. */
export const investXp = (s: GameState) => (prioOf(s)?.i ?? 0) / 40;

/** Chance the quarter's market experiment succeeds; every failed try in the same market taught something. */
export const experimentChance = (exp: number, tries: number) => (exp > 0 ? clamp(exp / 100 + 0.1 * tries, 0, 0.75) : 0);
/** A market proven by an experiment helps proposals there for a year. */
export const PROVEN = { months: 12, bonus: 0.08 };
export const provenBonus = (s: GameState, seg: string): number => {
  const m = prioOf(s)?.proven[seg as Market];
  return m !== undefined && s.month - m <= PROVEN.months ? PROVEN.bonus : 0;
};

// ---------- month end ----------

export interface OrgEnv { rng: Rng; dirOn(k: string): boolean; log(msg: string): void }

/** Month-end step, before people leave finished projects. `act` = the projects worked on this month. */
export function orgMonth(s: GameState, c: MonthClose, act: readonly Deal[], e: OrgEnv) {
  const o = orgOf(s), p = prioOf(s), end = cal(s.month) % 3 === 0;
  const say = (t: string) => c.lines.push([t, 0]);
  if (o) {
    const skipped: string[] = [];
    for (const [k, x] of used(s)) {
      const own = s.team.find((m) => m.id === x.own);
      x.ok = own ? followed(s, k, act, e.dirOn) : false;
      if (x.ok) x.a = Math.min(100, x.a + adoptionGain(s.team.length ? p?.i ?? 0 : 0, own!.k));
      else if (x.ok === false) { x.a = Math.max(0, x.a - ADOPTION_LOSS); skipped.push(ORG_TEXT.processes[k].t + (own ? '' : ' (ไม่มีเจ้าของ)')); }
    }
    if (skipped.length) say(`ระบบงานที่เดือนนี้ไม่ได้ทำตาม: ${skipped.join(', ')}`);
    if (end) {
      const to = meets(s, o.lv + 1) && o.lv < 5 ? o.lv + 1 : o.lv > 1 && !meets(s, o.lv, LEVEL_SLACK) ? o.lv - 1 : o.lv;
      if (to !== o.lv) {
        const t = `ระดับองค์กร${to > o.lv ? 'ขึ้นเป็น' : 'ลดลงเหลือ'}ระดับ ${to}: ${ORG_TEXT.levels[to]!.t}`;
        if (to >= 3 && to > o.lv) c.learn.push('iso29110');
        o.lv = to; o.hist.push({ m: s.month, lv: to });
        say(t); e.log(t);
      }
    }
  }
  if (p) {
    if (s.team.length) p.exp += p.e;
    if (end) {
      let won: boolean | undefined;
      if (p.exp > 0) {
        const tries = p.tries[p.seg] ?? 0, name = ORG_TEXT.markets[p.seg];
        won = e.rng() < experimentChance(p.exp, tries);
        p.exp = 0; p.tries[p.seg] = won ? 0 : tries + 1;
        if (won) { p.proven[p.seg] = s.month; s.inbound = p.seg; }
        const t = won ? `ทดลองตลาด${name}ได้ผล มีลูกค้าติดต่อเข้ามา และโอกาสชนะข้อเสนอกลุ่มนี้เพิ่ม ${PROVEN.bonus * 100}% นาน ${PROVEN.months} เดือน`
          : `ทดลองตลาด${name}ยังไม่ได้ผล แต่รู้แล้วว่าวิธีไหนใช้ไม่ได้ ลองซ้ำตลาดเดิมมีโอกาสสำเร็จเพิ่ม 10%`;
        say(t); e.log(t);
      }
      p.hist.push({ q: quarterId(s.month), i: p.i, e: p.e, seg: p.seg, ...(won === undefined ? {} : { won }) });
    }
  }
}
