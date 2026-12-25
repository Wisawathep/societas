// Business domain research: what the company knows about each client's line of business. A domain
// file has three sections (work flow, law and terms, money and figures) that stay with the company
// for the next client in the same business. Knowing them helps a lot with the client; not knowing
// them costs a little extra work (James, 2026-12-24). Content: src/content/domains.json.
import json from '../content/domains.json';
import { clamp, placeOf } from './rng';
import { BRIEF, wrongGuesses, type BriefDeal } from './brief';
import { isTerminated, type Client, type Deal } from './projects';
import type { Employee, GameState } from './state';

export type Section = 'flow' | 'law' | 'kpi';
export interface SectionInfo { t: string; l: string; tech: string; d: string }
export interface Domain {
  /** Name, and words that identify the business in a client's name. */
  n: string; keys: string[];
  /** The usual work flow, the step that usually goes wrong, and why. */
  steps: string[]; weak: number; why: string;
  terms: string[][];
  /** [title, text, source] */
  law: string[][];
  earn: string;
  /** [name, text, source?] */
  kpi: string[][];
  /** A question that only somebody who studied the section would ask. */
  ask: Record<Section, string>;
}
export const SECTIONS: readonly Section[] = ['flow', 'law', 'kpi'];
export const SECTION_INFO = json.sections as Record<Section, SectionInfo>;
export const DOMAINS = json.domains as unknown as Readonly<Record<string, Domain>>;

/** `s`: known sections; `n`: projects delivered in this business. */
export interface DomainFile { s: Section[]; n: number }
export interface DomainState {
  f: Record<string, DomainFile>;
  /** Month each analyst last did research, by employee id. */
  ba: Record<string, number>;
  /** The market of a business is slow until the end of month `until`. */
  slump?: { k: string; until: number };
  /** Last month the "one market" warning was given. */
  warn?: number;
}
export type DomainClient = Partial<Client> & { dom?: unknown; persona?: unknown; opening?: unknown };

const state = (s: GameState) => s.dom as DomainState | undefined;
const open = (s: GameState): DomainState => (s.dom ??= { f: {}, ba: {} }) as DomainState;
const deals = (s: GameState) => s.deals as unknown as (Deal & { dk?: number; dx?: number; da?: number })[];

const byWords = (t: string): string | undefined => {
  const x = t.toLowerCase();
  return Object.keys(DOMAINS).find((k) => DOMAINS[k]!.keys.some((w) => x.includes(w)));
};
/**
 * The business a client is in. New AI clients carry it (`dom`); others are recognised by name, then
 * by what they say. null: unknown (some clients of older saves), so nothing here applies to them.
 */
export function domainOf(c: DomainClient | undefined): string | null {
  if (!c) return null;
  if (typeof c.dom === 'string' && DOMAINS[c.dom]) return c.dom;
  const name = String(c.name ?? '');
  return byWords(name.split(':')[0]!) ?? byWords(name) ?? (String(c.type ?? '').startsWith('gov') ? 'gov' : byWords(`${c.persona ?? ''} ${c.opening ?? ''}`) ?? null);
}

const fileOf = (s: GameState, k: string | null): DomainFile => (k ? state(s)?.f[k] : undefined) ?? { s: [], n: 0 };
/** What the company knows about a business. */
export const domainFile = fileOf;
/** Sections known about this client's business. */
export const homework = (s: GameState, c: DomainClient | undefined): Section[] => fileOf(s, domainOf(c)).s;

export const LEVELS = ['ยังไม่เคยทำ', 'เคยทำ', 'ถนัด', 'เชี่ยวชาญ'] as const;
/** Expertise by projects delivered: 1, 2-3, 4 or more. */
export const levelOf = (n: number): number => (n >= 4 ? 3 : n >= 2 ? 2 : n >= 1 ? 1 : 0);
export const domainLevel = (s: GameState, c: DomainClient | undefined): number => levelOf(fileOf(s, domainOf(c)).n);

/** Effects of knowledge and expertise. */
export const DOMAIN = {
  /** Win chance per known section, per expertise level, and in a slow market. */
  win: 0.05, winLevel: [0, 0.03, 0.06, 0.1], slump: 0.1,
  /** Technical score of a bid per known section and per level. */
  bid: 2.5, bidLevel: 2,
  /** Work saved by experience, by level. */
  save: [0, 0.03, 0.06, 0.1],
  /** Project quality at the start per known section. */
  quality: 2,
  /** Extra work per section nobody studied, found out when this share of the work is done. */
  miss: 0.015, missAt: 0.3,
  /** One business making up this share of at least this many contracts in a year is a risk. */
  share: 0.6, contracts: 3, slumpChance: 0.12, slumpMonths: 3,
} as const;

/** Change to the chance that a client accepts a proposal. */
export function domainWin(s: GameState, c: DomainClient | undefined): number {
  const k = domainOf(c), x = state(s)?.slump;
  return DOMAIN.win * homework(s, c).length + DOMAIN.winLevel[domainLevel(s, c)]! - (k && x?.k === k && x.until >= s.month ? DOMAIN.slump : 0);
}
/** Technical points added to an e-Bidding offer. */
export const domainBid = (s: GameState, c: DomainClient | undefined): number => DOMAIN.bid * homework(s, c).length + DOMAIN.bidLevel * domainLevel(s, c);

const STAGES = ['lead', 'qual', 'met', 'tor', 'prep'];
/** Research helps until the proposal or the bid is sent. */
export const canStudy = (d: { stage: string }): boolean => STAGES.includes(d.stage);
const study = (s: GameState, k: string, xs: readonly Section[]) => {
  const f = (open(s).f[k] ??= { s: [], n: 0 });
  f.s = SECTIONS.filter((x) => f.s.includes(x) || xs.includes(x));
};

/** The CEO studies one section: 1 time point. */
export function research(s: GameState, d: { stage: string }, c: DomainClient, x: Section): boolean {
  const k = domainOf(c);
  if (!k || s.over || s.ap < 1 || !canStudy(d) || fileOf(s, k).s.includes(x)) return false;
  s.ap -= 1;
  study(s, k, [x]);
  return true;
}
/** An analyst who is free (or helping sales) and has not done research this month. */
export const freeAnalyst = (s: GameState): Employee | undefined =>
  s.team.find((p) => p.r === 'Business Analyst (BA)' && (!p.as || p.as === 'sales') && state(s)?.ba[p.id] !== s.month);
/** An analyst studies everything that is missing: 1 time point to brief them, one client a month. */
export function sendAnalyst(s: GameState, d: { stage: string }, c: DomainClient): Employee | null {
  const k = domainOf(c), p = freeAnalyst(s);
  if (!k || !p || s.over || s.ap < 1 || !canStudy(d) || fileOf(s, k).s.length === SECTIONS.length) return null;
  s.ap -= 1;
  study(s, k, SECTIONS);
  open(s).ba[p.id] = s.month;
  return p;
}

/** Client facts a well-prepared question can bring out, most useful first. The last list takes what is left. */
const BRINGS: Record<Section, string[]> = { flow: ['pain', 'process', 'change'], kpi: ['value', 'impact', 'money'], law: ['dm', 'accept', 'method', 'pdpa', 'quote', 'credit', 'deadline', 'extra'] };
export interface DeepAsk { x: Section; q: string; keys: string[] }
/** Questions from the homework, each worth up to two facts the client has not told yet. */
export function deepAsks(s: GameState, c: DomainClient & { facts?: object }, known: readonly string[]): DeepAsk[] {
  const k = domainOf(c), left = Object.keys(c.facts ?? {}).filter((f) => !known.includes(f)), named = Object.values(BRINGS).flat();
  if (!k) return [];
  return homework(s, c).map((x) => ({
    x, q: DOMAINS[k]!.ask[x],
    keys: [...BRINGS[x].filter((f) => left.includes(f)), ...(x === 'law' ? left.filter((f) => !named.includes(f)) : [])].slice(0, 2),
  })).filter((a) => a.keys.length);
}

/** Start of a contract: experience saves work, homework gives a better start (startContract calls it). */
export function domainStart(s: GameState, c: DomainClient, p: { effort: number; q: number }) {
  const save = DOMAIN.save[domainLevel(s, c)]!;
  if (save) p.effort = Math.round(p.effort * (1 - save) * 10) / 10;
  p.q = clamp(p.q + DOMAIN.quality * homework(s, c).length, 20, 100);
}

/** Share of the contract value signed in the last 12 months, by business, largest first. */
export function domainMix(s: GameState, client: (id: string) => DomainClient | undefined): { k: string; share: number; contracts: number }[] {
  const v: Record<string, { a: number; n: number }> = {};
  let all = 0;
  for (const d of deals(s)) {
    const k = d.stage === 'won' && Number(d.wonM) > s.month - 12 ? domainOf(client(d.id)) : null;
    if (!k) continue;
    const x = (v[k] ??= { a: 0, n: 0 });
    x.a += d.price; x.n++; all += d.price;
  }
  return Object.entries(v).map(([k, x]) => ({ k, share: all ? x.a / all : 0, contracts: x.n })).sort((a, b) => b.share - a.share);
}
/** The business the company depends on too much, if any. */
export const oneMarket = (mix: ReturnType<typeof domainMix>) => {
  const n = mix.reduce((a, x) => a + x.contracts, 0);
  return n >= DOMAIN.contracts && mix[0]!.share >= DOMAIN.share ? mix[0] : undefined;
};

export interface DomainEnv { client(id: string): DomainClient | undefined; projName(id: string): string; learn(k: string): void }
/** Guesses about the client that were taken for facts (brief.ts) and turn out wrong halfway: a little extra work, once. */
function guessMonth(s: GameState, d: Deal & { da?: number }, c: DomainClient, p: { done: number; effort: number }, say: (t: string) => void, e: DomainEnv) {
  if (d.wonM === s.month && d.da === undefined) d.da = wrongGuesses(s, d as unknown as BriefDeal, c as Parameters<typeof wrongGuesses>[2]);
  if (!d.da || p.done >= p.effort || p.done < p.effort * BRIEF.at) return;
  const x = Math.max(0.5, Math.round(p.effort * BRIEF.extra * d.da * 2) / 2);
  p.effort += x;
  say(`${e.projName(d.id)}: เรื่องที่ทีมเดาไว้โดยไม่ได้ถามลูกค้าไม่ตรงกับของจริง ${d.da} เรื่อง งานเพิ่ม ${x} แต้ม`);
  d.da = 0;
  e.learn('factguess');
}
/**
 * Month end: delivered projects become experience, work nobody expected turns up in projects sold
 * without research (small, once), and a company living on one business can meet a slow market.
 * Draws nothing from the game's Rng.
 */
export function domainMonth(s: GameState, lines: [string, number][], e: DomainEnv) {
  const st = open(s), say = (t: string) => { lines.push([t, 0]); };
  for (const d of deals(s)) {
    const c = e.client(d.id), k = domainOf(c), p = d.proj;
    if (c && p && d.stage === 'won') guessMonth(s, d, c, p, say, e);
    if (!k || !p || d.stage !== 'won') continue;
    if (d.wonM === s.month && d.dk === undefined) d.dk = SECTIONS.length - fileOf(s, k).s.length;
    if (p.done < p.effort) {
      if (!d.dk || p.done < p.effort * DOMAIN.missAt) continue;
      const x = Math.max(0.5, Math.round(p.effort * DOMAIN.miss * d.dk * 2) / 2);
      p.effort += x; d.dk = 0;
      say(`${e.projName(d.id)}: เพิ่งรู้เรื่องเฉพาะของธุรกิจ${DOMAINS[k]!.n} ระหว่างทำ เช่น ${DOMAINS[k]!.law[0]![0]} งานเพิ่มเล็กน้อย ${x} แต้ม`);
      e.learn('domres');
    } else if (!d.dx) {
      d.dx = 1;
      if (isTerminated(d) || d.bust) continue;
      const lv = levelOf(fileOf(s, k).n);
      study(s, k, SECTIONS);
      const f = st.f[k]!;
      f.n++;
      if (levelOf(f.n) > lv) { say(`ความเชี่ยวชาญธุรกิจ${DOMAINS[k]!.n}: ${LEVELS[levelOf(f.n)]} (ส่งมอบแล้ว ${f.n} โครงการ)`); e.learn('vertical'); }
    }
  }
  if (st.slump && st.slump.until <= s.month) delete st.slump;
  const top = oneMarket(domainMix(s, e.client));
  if (!top || st.slump) return;
  const n = DOMAINS[top.k]!.n;
  if (st.warn === undefined || s.month - st.warn >= 12) {
    st.warn = s.month;
    say(`${Math.round(top.share * 100)}% ของมูลค่างานใน 12 เดือนมาจากธุรกิจ${n} ถ้าตลาดนี้ชะลอ บริษัทจะกระทบทันที`);
    e.learn('vertical');
  } else if (placeOf(`slump|${s.profile?.name}|${top.k}|${s.month}`) < DOMAIN.slumpChance) {
    st.slump = { k: top.k, until: s.month + DOMAIN.slumpMonths };
    say(`ตลาดธุรกิจ${n}ชะลอตัว ${DOMAIN.slumpMonths} เดือน ลูกค้ากลุ่มนี้ตัดสินใจซื้อยากขึ้น`);
  }
}
