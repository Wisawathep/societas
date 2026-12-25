// Client negotiation after a proposal is accepted in principle (BATNA, ZOPA, trading
// concessions) and the start of a won contract. Ported from legacy batna / negModal options /
// negotiate / win, in the same order and with the same RNG draws. Text: src/content/negotiation.json.
import { clamp, type Rng } from './rng';
import { addCost, burn, outflow } from './finance';
import { activeDeals, netPrice, projectV, testedV, segment, teamV, type Client, type Deal } from './projects';
import { LIB, libStale } from './library';
import { domainStart } from './domain';
import { closeChance, weightedPipeline } from './sales';
import type { Employee, GameState } from './state';
import negJson from '../content/negotiation.json';
import termsJson from '../content/legacy/TERMS.json';

type Opt = [string, string, string, string];
export const NEG = negJson as unknown as {
  ask: Record<'startup' | 'govs' | 'other', string>;
  startup: Opt[]; other: Opt[];
  startupFirm: Record<'known' | 'unknown', [string, string]>; otherFirm: Record<'known' | 'unknown', [string, string]>;
  result: Record<string, string>; batna: Record<'strong' | 'mid' | 'weak', string>;
  contract: Record<'won' | 'news' | 'bigNews' | 'deposit' | 'pilot' | 'fee' | 'feePaid', string>;
};
const TERMS = termsJson as Record<string, { d: number; m: number; f: number }>;
const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
const isGov = (c: Client) => String(c.type).startsWith('gov');

export interface Batna { rw: number; others: number; sc: number; lv: string; adj: number }

/**
 * Best alternative to this deal: weighted value of the other open deals against 3 months of
 * payroll, plus cash runway. Strong walks away more easily and holds price better.
 */
export function batna(s: GameState, d: Deal, clients: Readonly<Record<string, Client | undefined>>): Batna {
  const o = outflow(s), rw = o ? s.cash / o : 9;
  const others = Math.max(0, weightedPipeline(s.deals as never, clients as never) - closeChance(d) * d.price);
  const sc = others / Math.max(1, burn(s) * 3) + rw / 6;
  return { rw, others, sc, lv: sc >= 1.3 ? NEG.batna.strong : sc >= 0.7 ? NEG.batna.mid : NEG.batna.weak, adj: sc >= 1.3 ? 0.08 : sc >= 0.7 ? 0 : -0.08 };
}

/** What the client asks for, as the client says it. */
export const negotiationAsk = (d: Deal, c: Client) => {
  const pct = Math.round(Number(d.ask) * 100);
  return fill(d.id === 'startup' ? NEG.ask.startup : c.type === 'govs' ? NEG.ask.govs : NEG.ask.other, { pct });
};

/** Clients from this budget up never pay more than 30% before work starts (audit 2026-12-24 SG-01). */
const BIG_CLIENT = 900_000;
/** The payment terms a 5% discount can buy; null when the offer already has that deposit. */
export function tradeTerm(d: Deal, c: Client): string | null {
  const t = c.budget >= BIG_CLIENT ? '30/40/30' : '50/50';
  return (TERMS[String(d.term)]?.d ?? 0) < TERMS[t]!.d ? t : null;
}
/**
 * Chance the client takes a trade. After a refusal the client gets the discount it asked for and we
 * get nothing, or it leaves (audit 2026-12-25 SG2-02: a refusal cost 10% at most, so a trade always
 * beat giving the discount).
 */
export const TRADE_CHANCE = 0.75, TRADE_LOST = 0.4;

/** The CEO's options [key, label, risk, hint]; government buyers cannot trade a discount for a deposit. */
export function negotiationOptions(s: GameState, d: Deal, c: Client, b: Batna): Opt[] {
  const known = (d.facts ?? []).includes('value') ? 'known' : 'unknown';
  if (d.id === 'startup') {
    const [fr, fh] = NEG.startupFirm[known];
    return NEG.startup.map((o) => o.map((x) => fill(x, { firmRisk: fr, firmHint: fh })) as Opt);
  }
  const [fr, fh] = NEG.otherFirm[known], dep = tradeTerm(d, c);
  const pct = Math.round(Number(d.ask) * 100);
  return NEG.other
    .filter(([k]) => !(k === 'trade' && (isGov(c) || !dep)))
    .map((o) => o.map((x) => fill(x, { pct, dep: dep ? TERMS[dep]!.d * 100 : 0, firmRisk: fr, firmHint: fh, walkRisk: b.lv === NEG.batna.strong ? 'กลาง' : 'สูง' })) as Opt);
}

export type NegResult = { out: 'win'; msg: string } | { out: 'walk'; b: Batna } | { out: 'lost' };

/** Apply the CEO's answer to the client's ask. */
export function negotiate(s: GameState, d: Deal, c: Client, v: string, rng: Rng, b: () => Batna): NegResult {
  const R = NEG.result;
  let msg = '';
  if (v === 'give') { const cut = Number(d.ask) || 0.15; d.price *= 1 - cut; msg = fill(R.give!, { pct: Math.round(cut * 100) }); }
  if (v === 'equity') { d.equity = d.price * 0.3; d.price *= 0.7; msg = R.equity!; }
  const dep = tradeTerm(d, c);
  if ((v === 'trade' && !isGov(c)) || v === 'scope') {
    if (rng() >= clamp(TRADE_CHANCE + b().adj, 0.1, 0.95)) {
      if (rng() < TRADE_LOST) { d.stage = 'lost'; return { out: 'lost' }; }
      const cut = Number(d.ask) || 0.15; d.price *= 1 - cut; msg = fill(R['trade.no']!, { pct: Math.round(cut * 100) });
    }
    else if (v === 'scope') { d.price *= 0.9; d.scopeCut = 0.1; msg = R.scope!; }
    else { d.price *= 0.95; if (dep) d.term = dep; msg = fill(R.trade!, { dep: TERMS[String(d.term)]!.d * 100 }); }
  }
  if (v === 'walk') { const bb = b(); d.stage = 'lost'; d.walk = true; return { out: 'walk', b: bb }; }
  if (v === 'firm') {
    const ok = rng() < clamp(((d.facts ?? []).includes('value') ? 0.9 : 0.4) + b().adj, 0.1, 0.95);
    if (ok) msg = R.firm!;
    else if (rng() < 0.5) { d.stage = 'lost'; return { out: 'lost' }; }
    else { d.price *= 0.9; msg = R['firm.cut']!; }
  }
  return { out: 'win', msg };
}

export interface ContractEnv {
  repAdj(x: number, who: string, why: string): void;
  news(k: string, t: string): void;
  learn(k: string): void;
  addRecv(d: Deal, pct: number, label: string, m: number): void;
  money(n: number): string;
  /** The company log. */
  log?(t: string): void;
  /** Effort left after reusing the company code library for this client (legacy libF). */
  lib: number;
  /** Direct cost per work point (legacy dcPt). */
  dcPt: number;
  strategy: string;
  ewhtOn: boolean;
}

/**
 * A won deal becomes a project: effort (less scope cut and code reuse), quality by strategy,
 * budgeted cost and estimated GM, e-WHT for some private clients, deposit, people on the bench
 * join, planned months. Returns the bench people assigned (for the log).
 */
/** Referral fee and pilot discount promised in an event for the lead that came next (audit 2026-12-24 EV-13). */
export const PROMISE = { fee: 0.05, pilot: 150_000 };
function keepPromises(s: GameState, d: Deal, c: Client, e: ContractEnv) {
  const all = (s.promise as { k: 'fee' | 'pilot'; have: string[] }[] | undefined) ?? [];
  // the promised lead is the first one that was not there yet
  const due = all.filter((p) => (s.deals as unknown as Deal[]).find((x) => !p.have.includes(x.id))?.id === d.id);
  if (!due.length) return;
  s.promise = all.filter((p) => !due.includes(p));
  for (const p of due) {
    if (p.k === 'pilot') { d.price = Math.max(0, d.price - PROMISE.pilot); e.log?.(fill(NEG.contract.pilot, { a: e.money(PROMISE.pilot) })); continue; }
    const a = Math.round(netPrice(d.price, c) * PROMISE.fee);
    s.cash -= a; addCost(s, NEG.contract.fee, a); e.log?.(fill(NEG.contract.feePaid, { a: e.money(a) }));
  }
}

export function startContract(s: GameState, d: Deal, c: Client & { options?: { id: string; effort: number; fit?: number }[]; months?: number }, rng: Rng, e: ContractEnv): Employee[] {
  const o = c.options ? c.options.find((x) => x.id === d.opt) : null, t = TERMS[String(d.term)] || TERMS['30/40/30']!, T = NEG.contract;
  d.stage = 'won'; d.wonM = s.month;
  keepPromises(s, d, c, e);
  if (o?.fit !== undefined) d.fit = o.fit;
  e.repAdj(3, d.id, fill(T.won, { name: c.name }));
  if (d.price >= 2000000) { e.news('news', fill(T.news, { company: String(s.profile?.name), name: c.name, price: e.money(d.price) })); e.repAdj(1, 'talent', T.bigNews); }
  const cut = Number(d.scopeCut) || 0;
  d.proj = { effort: (o ? o.effort : Number(d.effort)) * (1 - cut) * e.lib, done: 0, q: e.strategy === 'diff' ? 85 : 80, paidMid: false, due: d.due, start: s.month };
  if (s.dom) domainStart(s, c, d.proj);
  if (d.type === 'tm') d.proj.e0 = d.proj.effort;
  d.proj.bc = d.estCost ? Number(d.estCost) * (1 - cut) : d.proj.effort * e.dcPt;
  d.proj.ds = 1;
  if (libStale(s, segment(c))) { d.proj.debt = LIB.bugs; e.learn('reuse'); }
  { const np = netPrice(d.price, c); d.estGM = np ? (np - d.proj.bc) / np : 0; }
  if (!isGov(c) && rng() < (c.budget >= 900000 ? 0.6 : 0.35)) { d.ewht = true; if (e.ewhtOn) e.learn('ewht'); }
  if (t.d && !isGov(c)) e.addRecv(d, t.d, T.deposit, s.month + 1);
  const bench = s.team.filter((p) => !p.as && p.r !== 'Account Manager' && p.r !== 'Business Analyst (BA)');
  bench.forEach((p) => (p.as = d.id));
  const v = testedV(s, d, projectV(s, d)) || teamV(s) * 0.5; // what QA can test counts too (audit 2026-12-25 PH2-03)
  // the date we promise leaves room for the work already signed: a missed date can now end the contract (audit 2026-12-24 PH-02)
  const queue = activeDeals(s).filter((x) => x.id !== d.id).reduce((a, x) => a + x.proj!.effort - x.proj!.done, 0);
  const months = Math.max(d.proj.effort / Math.max(1, v), (queue + d.proj.effort) / Math.max(1, teamV(s)));
  d.proj.planM = c.type === 'gov' ? c.months || 6 : Math.max(1, Math.ceil(months * PLAN_ROOM));
  if (isGov(c)) d.due ??= s.month + d.proj.planM! + 1; // direct awards have a deadline too (audit 2026-12-24 PH-02)
  return bench;
}

/** Room in the promised date for rework, sick leave and April: a plan with none is late half the time (audit 2026-12-24 BL-03). */
export const PLAN_ROOM = 1.3;

/** The client waits for our answer to a cheaper rival first (event undercut, audit 2026-12-24 EV-03). */
const rivalOffer = (s: GameState, id: string) => [s.event, s.evShown, s.evPend].some((v) => { const x = v as { k: string; t?: string } | null | undefined; return x?.k === 'undercut' && x.t === id; });
/** A proposal the client answers now (not while its negotiation is open; bids have their own result). */
export const dueProposal = (s: GameState, clients: Record<string, { type?: string } | undefined>) => (s.over ? undefined
  : (s.deals as unknown as { id: string; stage: string; decide?: number; negP?: unknown; negS?: unknown }[])
    .find((d) => d.stage === 'proposed' && d.decide! <= s.month && !rivalOffer(s, d.id) && !d.negP && !d.negS && clients[d.id]?.type !== 'gov'));
