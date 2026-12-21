// Reputation v9: no single score. Each audience (government, corporates, SMEs, job seekers,
// banks) has a hidden base plus a memory of events that fade with a half-life: good news
// fades in 8 months, bad news in 18, severe news in 30, blacklisting-level news in 60.
// Ported from legacy rep.js (repInit, repSeg, repAdj, repAll, blk, rLv).
import { clamp } from './rng';
import { outflow } from './finance';
import type { GameState } from './state';
import repText from '../content/reputation.json';

export const SEGMENTS = ['govs', 'corp', 'sme', 'talent', 'bank'] as const;
export type Segment = (typeof SEGMENTS)[number];
/** Client segments (the company-wide reputation is their average). */
export const CLIENT_SEGMENTS = ['govs', 'corp', 'sme'] as const;
const BASE: Record<Segment, number> = { govs: -10, corp: -5, sme: 0, talent: 0, bank: -5 };

/** One remembered event: month, segment ('all' = everyone), effect, reason, severity. */
export interface RepEvent { m: number; s: Segment | 'all'; x: number; w: string; sev: number }

const isSeg = (x: string): x is Segment => (SEGMENTS as readonly string[]).includes(x);
const isClientSeg = (x: string) => (CLIENT_SEGMENTS as readonly string[]).includes(x);

/** Create the per-segment bases from the old single score on first use (legacy repInit). */
export function repInit(s: GameState) {
  if (s.rb) return;
  const b = typeof s.rep === 'number' ? s.rep : 50;
  s.rb = Object.fromEntries(SEGMENTS.map((k) => [k, clamp(b + BASE[k], 0, 100)]));
  s.rm ??= []; s.port ??= []; s.news ??= []; s.sig ??= {};
}

export const halfLife = (e: Pick<RepEvent, 'sev' | 'x'>) => (e.sev >= 2 ? 60 : e.x < 0 ? (e.sev ? 30 : 18) : 8);
export const decay = (month: number, e: RepEvent) => Math.pow(0.5, Math.max(0, month - e.m) / halfLife(e));
/** How much an event about segment e.s counts for segment s. */
export function spill(e: Pick<RepEvent, 's'>, s: string) {
  if (e.s === s) return 1;
  if (e.s === 'all') return isClientSeg(s) ? 1 : 0.5;
  if (isClientSeg(s) && isClientSeg(e.s)) return 0.3;
  return 0;
}

/** Blacklisted as a contract abandoner (24 months). */
export const blacklisted = (s: GameState) => { const b = s.blk as { until: number } | null | undefined; return !!(b && s.month < b.until); };

const avgMorale = (s: GameState) => (s.team.length ? s.team.reduce((a, p) => a + p.m, 0) / s.team.length : 0);

/** What one audience thinks of the company now, 0..100 (legacy repSeg). */
export function repSegment(s: GameState, seg: string): number {
  repInit(s);
  let v = (s.rb as Record<string, number>)[seg] ?? 50;
  for (const e of (s.rm as RepEvent[]) ?? []) { const w = spill(e, seg); if (w) v += e.x * w * decay(s.month, e); }
  if (seg === 'talent' && s.team.length) v += (avgMorale(s) - 65) / 3;
  if (seg === 'bank') { const o = outflow(s), r = o ? s.cash / o : 6; v += clamp((r - 3) * 2.5, -12, 10); if (blacklisted(s)) v -= 5; }
  if (seg === 'govs' && blacklisted(s)) v = Math.min(v, 20);
  return clamp(Math.round(v), 0, 100);
}

/** Average of the client segments, kept in state.rep for old screens (legacy repAll). */
export const repOverall = (s: GameState) => Math.round(CLIENT_SEGMENTS.reduce((a, k) => a + repSegment(s, k), 0) / CLIENT_SEGMENTS.length);

/** 0..4 band used for the "voice" quotes. */
export const repLevel = (v: number) => (v < 30 ? 0 : v < 45 ? 1 : v < 60 ? 2 : v < 75 ? 3 : 4);

/**
 * Remember an event (legacy repAdj, after the target is resolved to a segment). Returns what
 * follows from it so the caller can unlock cards and post news.
 */
export function remember(s: GameState, x: number, seg: Segment | 'all', why: string, sev?: number): { negbias: boolean; news: boolean } {
  if (!x) return { negbias: false, news: false };
  repInit(s);
  const sv = sev || (Math.abs(x) >= 10 ? 1 : 0);
  let rm = s.rm as RepEvent[];
  rm.push({ m: s.month, s: seg, x, w: why.slice(0, 120), sev: sv });
  if (rm.length > 160) s.rm = rm = rm.filter((e) => Math.abs(e.x * decay(s.month, e)) >= 0.4).slice(-160);
  s.rep = repOverall(s);
  return { negbias: x <= -5, news: x <= -10 };
}

export const asSegment = (x: string): Segment | 'all' => (isSeg(x) ? x : 'all');

/** Delivered projects with a usable reference letter (legacy `portN`). */
export const portfolioCount = (s: GameState) => ((s.port as { ok?: boolean }[] | undefined) ?? []).filter((p) => p.ok).length;

/** Audience names and what each says at reputation level 0..4 (content/reputation.json). */
export const REP_SEG_NAMES: Record<Segment, string> = repText.segments;
export const REP_VOICES: Record<Segment, string[]> = repText.voices;

type Signal = [m: number, v: number];
const signals = (s: GameState, k: string) => ((s.sig as Record<string, Signal[]> | undefined) || {})[k] || [];
/** Sum of a market signal (inbound leads, referrals, complaints...) over the last n months (legacy sigSum). */
export const sigSum = (s: GameState, k: string, n: number) => signals(s, k).filter((x) => x[0] > s.month - n).reduce((a, x) => a + x[1], 0);
/** Latest [month, value] of a signal (legacy sigLast). */
export const sigLast = (s: GameState, k: string): Signal | null => { const a = signals(s, k); return a.length ? a[a.length - 1]! : null; };

/** Largest single reference a government tender accepts (legacy refMax). */
export function refMax(s: GameState): number {
  let v = (s.govRef as number) || 0;
  for (const p of (s.port as { ok?: boolean; trust?: boolean; v: number }[] | undefined) || []) if (p.ok && p.trust) v = Math.max(v, p.v);
  return v;
}

/** Up to 3 remembered events an audience still talks about, newest first (legacy repEvid). */
export function repEvidence(s: GameState, seg: string): { e: RepEvent; w: number }[] {
  return ((s.rm as RepEvent[] | undefined) || []).filter((e) => spill(e, seg) >= 0.5)
    .map((e) => ({ e, w: spill(e, seg) * Math.abs(e.x) * decay(s.month, e) })).filter((o) => o.w >= 0.5)
    .sort((a, b) => b.e.m - a.e.m || b.w - a.w).slice(0, 3);
}
