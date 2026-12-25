// Event rules: when each event can happen, who it is about, and what every choice does.
// Ported from legacy XEV (long-play events), XEV.govterm and the eight base events in
// evChoose, in the same order and with the same RNG draws. All text (headline, body,
// options, results, ledger labels) is in src/content/events.json.
//
// Mail, the decision modal, process scores (EVQ / cx swaps) and reputation context stay in
// the legacy event screen for now; they reach these rules through EventEnv.
import { CFG } from './config';
import { clamp, pick, placeOf, type Rng } from './rng';
import { closeOut, costPerPoint, isMilestone, isTerminated, type Client, type Deal, type Ma } from './projects';
import { repInit } from './reputation';
import { addIncome, canFactor, factorInvoice, paidUpCapital, type HistRow, type Receivable } from './finance';
import { balanceSheet } from './balance';
import { noPath, titled } from './careers';
import { marketSalary } from './people';
import type { Employee, GameState } from './state';
import eventsJson from '../content/events.json';
import { whtRate } from './tax';

type Opt = [string, string, string, string];
export interface EventText { card: string[] | string; q: [string, Record<string, number>] | null; o: Opt[]; h?: string; b?: string; r: Record<string, string>; w?: Record<string, string> }
export const EVENTS = eventsJson as unknown as { xev: Record<string, EventText>; base: Record<string, EventText> };

export interface EventEnv {
  rng: Rng;
  client(id: string): Client | undefined;
  projName(id: string): string;
  /** Money for messages (legacy B). */
  money(n: number): string;
  /** Reputation change in the event's own context (legacy rp). */
  rp(x: number): void;
  repAdj(x: number, who: string, why: string, sev?: number): void;
  /** A cost paid now, booked in this month's P&L (legacy xcost). */
  xcost(label: string, a: number, paid?: number): void;
  learn(k: string): void;
  addRecv(d: Deal, pct: number, label: string, m: number): void;
  genClient(inbound: boolean, kind?: string): void;
  addLead(id: string): void;
  blkSet(why: string): void;
  invPaid(r: Receivable): void;
  abandon(d: Deal, why: string): void;
  repAll(): number;
}

/** Fill {name} placeholders. */
export const fill = (t: string, v: Record<string, string | number> = {}) => t.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

const deals = (s: GameState) => s.deals as unknown as Deal[];
const deal = (s: GameState, id: string) => deals(s).find((d) => d.id === id);
const num = (x: unknown) => (typeof x === 'number' ? x : 0);
const isGov = (c: Client | undefined) => !!c && c.type.startsWith('gov');
const recv = (s: GameState) => s.recv as Receivable[];
const mor = (p: Employee, x: number) => { p.m = clamp(p.m + x, 0, 100); };
const TP_NONE = (): Employee => ({ id: '', n: 'พนักงาน', r: '', k: 0, s: 0, m: 50 });

export const activeProjects = (s: GameState) => deals(s).filter((d) => d.stage === 'won' && d.proj && d.proj.done < d.proj.effort);
export const deliveredProjects = (s: GameState) => deals(s).filter((d) => d.stage === 'won' && d.proj && d.proj.done >= d.proj.effort && !isTerminated(d) && !d.bust);
const person = (s: GameState, id: string) => s.team.find((p) => p.id === id) ?? TP_NONE();

/** One long-play event: condition, target, text variables and the effect of each choice. */
interface Def {
  c(s: GameState, e: EventEnv): unknown;
  t?(s: GameState, e: EventEnv): string;
  v?(s: GameState, ev: Ev, e: EventEnv): Record<string, string | number>;
  /** Text variables for the body only (may update state, like the acquisition offer). */
  bv?(s: GameState, ev: Ev, e: EventEnv): Record<string, string | number>;
  fx: Record<string, (s: GameState, ev: Ev, e: EventEnv) => [string, Record<string, string | number>?] | string>;
}
export interface Ev { k: string; t?: string; [x: string]: unknown }

/**
 * Whose opinion an event changes (legacy repCtxOf): the client it is about, everyone, job seekers,
 * banks or agencies. `from` is the sender of the mail, which is not always the audience: an outage
 * or a leak is reported by the team, but it is the clients who remember it (audit 2026-12-24 EV-01).
 */
export function eventAudience(k: string, from: string | undefined, client: string | undefined): string {
  if (['outage', 'leak', 'undercut'].includes(k) || !['team', 'inv', 'gov'].includes(from ?? '')) return client || 'all';
  return from === 'team' ? 'talent' : from === 'inv' ? 'bank' : 'govs';
}

/** The invoice the "client pays late" event is about; a startup's may not be sold (audit R10). */
export const lateInvoice = (s: GameState) => recv(s).find((r) => r.m <= s.month + 1 && canFactor(r));
const isPriv = (e: EventEnv, id: string) => !!e.client(id) && !isGov(e.client(id));
const sunkOf = (s: GameState, e: EventEnv) => activeProjects(s).find((d) => num(d.proj!.cost) > d.price * 0.8 && !d.sunkEv && isPriv(e, d.id));
/** Private work only: a government deadline moves by a contract amendment, not by telling the client (EV-08). */
const underOf = (s: GameState, e: EventEnv) => activeProjects(s).find((d) => s.month - num(d.proj!.start) <= 2 && !d.estEv && isPriv(e, d.id));
/** An instalment waiting for acceptance, not a deposit or MA fee (EV-10). */
const uatInvoice = (s: GameState, e: EventEnv, id?: string) => recv(s).find((r) => r.m > s.month && isMilestone(r) && isPriv(e, r.id) && (!id || r.id === id));
const offerOf = (s: GameState, e: EventEnv) => deals(s).find((d) => d.stage === 'proposed' && num(d.decide) >= s.month && isPriv(e, d.id));
/** A promise about the lead that comes next, kept when it is signed (negotiation.ts keepPromises). */
const promise = (s: GameState, k: 'fee' | 'pilot') => { s.promise = [...((s.promise as unknown[]) ?? []), { k, have: deals(s).map((d) => d.id) }]; };

const who = (e: EventEnv, id?: string) => e.client(String(id))?.who || 'ลูกค้า';
const gtDue = (s: GameState, e: EventEnv) => activeProjects(s).find((d) => isGov(e.client(d.id)) && num(d.fineT) >= d.price * 0.1 && !d.gtEv);
const govCrOf = (s: GameState, e: EventEnv) => activeProjects(s).find((d) => isGov(e.client(d.id)) && !d.gcrEv && s.month > num(d.wonM));
const hasBa = (s: GameState, d: Deal) => s.team.some((x) => x.as === d.id && x.r === 'Business Analyst (BA)');
/** Work points a change request adds: 15% of the project (3-12 points), half with an analyst on the team, half again with the scope agreed at kick-off. */
const crEffort = (s: GameState, d: Deal) => Math.max(1, Math.round(clamp(d.proj!.effort * 0.15, 3, 12) * (hasBa(s, d) ? 0.5 : 1) * (d.ko && d.ko.scope ? 0.5 : 1)));
/** Why the extra work is smaller than usual, for the result text (M4). */
const crWhy = (s: GameState, d: Deal, w: Record<string, string>) => { const ba = hasBa(s, d), sc = !!(d.ko && d.ko.scope); return ba && sc ? w.whyBoth! : ba ? w.whyBa! : sc ? w.whyScope! : ''; };
/** Add the work to a government project and return its price, VAT included as in every government price. */
function extraWork(s: GameState, d: Deal, v: string): number {
  const x = crEffort(s, d);
  ((d.crs as unknown[]) ??= []).push({ m: s.month, v, e: x });
  d.proj!.effort += x;
  return Math.round(x * costPerPoint(s) * 1.4 * (1 + CFG.VAT));
}
function billExtra(s: GameState, d: Deal, a: number, e: EventEnv, after: number) {
  e.addRecv(d, a / d.price, EVENTS.xev.govcr!.w!.recv!, s.month + after); d.crV = num(d.crV) + a;
}
/** Months in the company; founders count from month 1. */
const served = (s: GameState, p: Employee) => s.month - Math.max(1, num(p.h));
/** A senior who has been here half a year asks to lead; the yearly leave starts after one year (audit 2026-12-24 EV-20). */
const wantsLead = (s: GameState) => s.team.find((p) => p.r === 'Senior Developer' && p.k >= 4 && !p.lead && !p.leaving && served(s, p) >= 6);
const hasLeave = (s: GameState) => s.team.filter((p) => !p.leaving && served(s, p) >= 12);
/** What a client has paid so far, before VAT. */
const paidBy = (s: GameState, id: string) => ((s.inv as { id: string; st: string; base: number }[] | undefined) ?? []).filter((v) => v.id === id && v.st === 'paid').reduce((a, v) => a + v.base, 0);
/**
 * A project well behind its plan whose team was not asked, or paid, for overtime: they came in on
 * Saturdays by themselves. A month of paid OT is settled already (audit 2026-12-25 EV2-02, PH2-13).
 */
const behindOf = (s: GameState) => activeProjects(s).find((d) => {
  const p = d.proj!, gone = s.month - num(p.start);
  return !d.paused && !p.ot && d.otM !== s.month - 1 && gone >= 2 && !!p.planM && p.done / p.effort < 0.8 * Math.min(1, gone / p.planM) && s.team.some((x) => x.as === d.id);
});
const crewPay = (s: GameState, id: string) => s.team.filter((p) => p.as === id).reduce((a, p) => a + p.s, 0);
const idle = (s: GameState) => s.team.filter((p) => !p.as);
/** The integrator asks for developers, not for a PM or a designer (audit 2026-12-25 EV2-03). */
const idleDevs = (s: GameState) => idle(s).filter((p) => p.r === 'Senior Developer' || p.r === 'Junior Developer');
const pctDone = (d: Deal) => Math.round((d.proj!.done / d.proj!.effort) * 100);

const delay = (s: GameState, ev: Ev, e: EventEnv, m: number) => { const r = uatInvoice(s, e, ev.t); if (r) r.m += m; };

/** Who recommends us: a private client. A fee to a government officer would be a bribe (audit 2026-12-25 EV2-04). */
const happyClient = (s: GameState, e: EventEnv) => deliveredProjects(s).find((d) => d.proj!.q >= 75 && !e.client(d.id)?.type.startsWith('gov'));

const XDEF: Record<string, Def> = {
  outage: {
    c: (s) => deliveredProjects(s).length > 0, t: (s, e) => pick(e.rng, deliveredProjects(s)).id,
    v: (s, ev, e) => ({ proj: e.projName(ev.t!), who: who(e, ev.t) }),
    fx: {
      war: (s, ev, e) => { activeProjects(s).forEach((d) => (d.proj!.done = Math.max(0, d.proj!.done - 1.5))); e.rp(3); return 'war'; },
      queue: (s, ev, e) => { e.rp(-6); return 'queue'; },
      blame: (s, ev, e) => { e.rp(-10); s.ma = ((s.ma as Ma[]) || []).filter((m) => !(m.id === ev.t && m.fee > 0 && e.rng() < 0.5)); // the free warranty stays our duty (audit 2026-12-24 EV-22)
        return 'blame'; },
    },
  },
  ipask: {
    c: (s, e) => activeProjects(s).filter((d) => e.client(d.id) && !isGov(e.client(d.id))).length > 0,
    t: (s, e) => pick(e.rng, activeProjects(s).filter((d) => e.client(d.id) && !isGov(e.client(d.id)))).id,
    v: (s, ev, e) => ({ who: who(e, ev.t) }),
    fx: {
      sell: (s, ev, e) => { const d = deal(s, ev.t!); if (d && e.rng() < 0.65) { e.addRecv(d, 0.1, EVENTS.xev.ipask!.w!.recv!, s.month + 1); d.crV = num(d.crV) + d.price * 0.1; return 'sell'; } e.rp(-2); return 'sell.no'; },
      give: (s, ev, e) => { const d = deal(s, ev.t!); if (d) d.ip = 'client'; e.rp(2); return 'give'; },
      refuse: (s, ev, e) => { e.rp(-3); return 'refuse'; },
    },
  },
  undercut: {
    c: offerOf, t: (s, e) => offerOf(s, e)!.id,
    v: (s, ev, e) => ({ who: who(e, ev.t) }),
    fx: {
      match: (s, ev, e) => { const d = deal(s, ev.t!)!; d.price = Math.round((d.price * 0.7) / 1000) * 1000; d.vc = 0.1; return ['match', { price: e.money(d.price) }]; },
      value: (s, ev) => { const d = deal(s, ev.t!)!; const rich = (d.facts ?? []).length >= 4; d.vc = rich ? 0.12 : 0.04; return rich ? 'value' : 'value.thin'; },
      bundle: (s, ev) => { const d = deal(s, ev.t!)!; d.vc = 0.07; d.freeMa = 3; return 'bundle'; },
    },
  },
  conflict: {
    c: (s) => s.team.filter((p) => /Developer/.test(p.r)).length >= 2 && s.team.length >= 3,
    fx: {
      facilitate: (s) => { s.ap = Math.max(0, s.ap - 1); s.team.forEach((p) => mor(p, 4)); return 'facilitate'; },
      ceo: (s) => { const d = s.team.filter((p) => /Developer/.test(p.r)); if (d[1]) mor(d[1], -10); return 'ceo'; },
      ignore: (s) => { s.team.forEach((p) => mor(p, -6)); return 'ignore'; },
    },
  },
  promote: {
    c: (s) => s.team.length >= 4 && !!wantsLead(s),
    t: (s) => wantsLead(s)!.id,
    v: (s, ev) => ({ name: person(s, ev.t!).n }),
    fx: {
      trial: (s, ev) => { const p = person(s, ev.t!); p.lead = 1; titled(s, p, 'mgmt'); mor(p, 8); p.s = Math.round(p.s * 1.05); return ['trial', { name: p.n }]; },
      promote: (s, ev, e) => { const p = person(s, ev.t!); p.lead = 1; titled(s, p, 'mgmt'); p.s = Math.round(p.s * 1.15); if (e.rng() < 0.4) { mor(p, -15); return ['promote.peter', { name: p.n }]; } mor(p, 10); return ['promote', { name: p.n }]; },
      ladder: (s, ev) => { const p = person(s, ev.t!); p.lead = 1; titled(s, p, 'spec'); p.s = Math.round(p.s * 1.1); mor(p, 6); return ['ladder', { name: p.n }]; },
      no: (s, ev) => { const p = person(s, ev.t!); mor(p, -15); s.poachM = -99; return ['no', { name: p.n }]; },
    },
  },
  leavereq: {
    c: (s) => activeProjects(s).length > 0 && s.team.length >= 2 && hasLeave(s).length > 0, t: (s, e) => pick(e.rng, hasLeave(s)).id,
    v: (s, ev) => ({ name: person(s, ev.t!).n }),
    fx: {
      approve: (s, ev) => { const p = person(s, ev.t!), d = activeProjects(s).find((x) => x.id === p.as); if (d) d.proj!.done = Math.max(0, d.proj!.done - 1); mor(p, 6); return d ? 'approve' : 'approve.idle'; },
      shift: (s, ev, e) => { e.xcost(EVENTS.xev.leavereq!.w!.ticket!, 3000); mor(person(s, ev.t!), -2); return 'shift'; },
      deny: (s, ev) => { mor(person(s, ev.t!), -14); s.team.forEach((x) => mor(x, -3)); return 'deny'; },
    },
  },
  weekend: {
    c: (s) => !!behindOf(s), t: (s) => behindOf(s)!.id,
    v: (s, ev, e) => ({ proj: e.projName(ev.t!) }),
    fx: {
      pay: (s, ev, e) => { const a = Math.round(crewPay(s, ev.t!) * 0.12); e.xcost(EVENTS.xev.weekend!.w!.pay!, a); return ['pay', { a: e.money(a) }]; },
      comp: (s, ev) => { const d = deal(s, ev.t!); if (d?.proj) d.proj.done = Math.max(0, d.proj.done - 1); return 'comp'; },
      none: (s, ev, e) => {
        s.team.filter((p) => p.as === ev.t).forEach((p) => mor(p, -10));
        if (e.rng() < 0.35) { const a = Math.round(crewPay(s, ev.t!) * 0.2); e.xcost(EVENTS.xev.weekend!.w!.caught!, a); return ['none.caught', { a: e.money(a) }]; }
        return 'none';
      },
    },
  },
  pocask: {
    c: (s) => s.month >= 6,
    fx: {
      paid: (s, ev, e) => {
        if (e.rng() < 0.5) { recv(s).push({ id: 'pilot', l: EVENTS.xev.pocask!.w!.recv!, a: 150000 * 0.97, v: 150000 * CFG.VAT, wht: 4500, m: s.month + 2 }); addIncome(s, EVENTS.xev.pocask!.w!.recv!, 150000); activeProjects(s).forEach((d) => (d.proj!.done = Math.max(0, d.proj!.done - 2))); promise(s, 'pilot'); e.genClient(true, 'corp'); return 'paid'; }
        return 'paid.no';
      },
      free: (s, ev, e) => { activeProjects(s).forEach((d) => (d.proj!.done = Math.max(0, d.proj!.done - 2))); if (e.rng() < 0.35) { e.genClient(true, 'corp'); return 'free'; } return 'free.no'; },
      decline: () => 'decline',
    },
  },
  leak: {
    c: (s) => s.month >= 4 && s.team.length >= 3 && deals(s).some((d) => d.stage === 'won'),
    fx: {
      full: (s, ev, e) => { s.ap = Math.max(0, s.ap - 1); e.rp(2); return 'full'; },
      quiet: (s, ev, e) => { if (e.rng() < 0.4) { e.rp(-15); return 'quiet.caught'; } return 'quiet'; },
      ignore: (s, ev, e) => { if (e.rng() < 0.6) { e.rp(-20); e.xcost(EVENTS.xev.leak!.w!.cost!, 100000); return 'ignore.bad'; } e.rp(-5); return 'ignore'; },
    },
  },
  subcon: {
    c: (s) => idleDevs(s).length >= 2,
    fx: {
      accept: (s, ev, e) => {
        const ps = idleDevs(s).slice(0, 2);
        const sub = { until: s.month + 2, fee: Math.round(ps.reduce((a, p) => a + p.s, 0) * 1.2), ids: ps.map((p) => p.id) };
        s.sub = sub; ps.forEach((p) => { p.as = 'sales'; mor(p, -3); });
        return ['accept', { a: e.money(sub.fee) }];
      },
      nego: (s, ev, e) => {
        if (e.rng() < 0.6) {
          const ps = idleDevs(s).slice(0, 2);
          const sub = { until: s.month + 2, fee: Math.round(ps.reduce((a, p) => a + p.s, 0) * 1.4), ids: ps.map((p) => p.id) };
          s.sub = sub; ps.forEach((p) => (p.as = 'sales')); e.rp(2);
          // the name in the portfolio; a tender does not accept subcontract work as a reference (EV2-03)
          repInit(s);
          (s.port as unknown[]).push({ id: 'sub', n: EVENTS.xev.subcon!.w!.ref!, who: EVENTS.xev.subcon!.w!.who!, seg: 'corp', v: sub.fee * 3, m: s.month, q: 70, ok: true, late: false, sat: 'ok', trust: false, wom: 0 });
          return ['nego', { a: e.money(sub.fee) }];
        }
        return 'nego.no';
      },
      decline: () => 'decline',
    },
  },
  resign: {
    c: (s) => s.month >= 6 && s.team.length >= 1, // a team of two loses people too (audit 2026-12-25 PH2-07)
    t: (s, e) => { const lo = s.team.filter((p) => p.m < 65 || noPath(s, p)); return pick(e.rng, lo.length ? lo : s.team).id; },
    v: (s, ev) => ({ name: person(s, ev.t!).n }),
    fx: {
      kt: (s, ev) => { const p = person(s, ev.t!); p.leaving = s.month + 1; return ['kt', { name: p.n }]; },
      counter: (s, ev, e) => { const p = person(s, ev.t!); if (e.rng() < counterChance(s, p)) { p.s = Math.round(p.s * 1.2); mor(p, 10); return ['counter', { name: p.n }]; } p.leaving = s.month + 1; return ['counter.no', { name: p.n }]; },
      let: (s, ev, e) => {
        const p = person(s, ev.t!), pd = deal(s, String(p.as));
        s.team = s.team.filter((x) => x.id !== p.id);
        if (pd && pd.proj) pd.proj.done = Math.max(0, pd.proj.done - 3);
        e.xcost(EVENTS.xev.resign!.w!.pay!, p.s); // the notice was 30 days: pay runs to that day (audit 2026-12-24 PH-25)
        return ['let', { name: p.n, a: e.money(p.s) }];
      },
    },
  },
  estimate: {
    c: underOf,
    t: (s, e) => { const d = underOf(s, e)!; d.estEv = 1; return d.id; },
    v: (s, ev, e) => ({ proj: e.projName(ev.t!) }),
    fx: {
      tell: (s, ev, e) => { const p = deal(s, ev.t!)!.proj!; p.effort = Math.round(p.effort * 1.1); p.planM = (p.planM || 1) + 1; e.rp(1); return 'tell'; },
      absorb: (s, ev) => { const p = deal(s, ev.t!)!.proj!; const was = p.effort; p.effort = Math.round(was * 1.2); p.rework = num(p.rework) + p.effort - was; p.ot = true; s.team.filter((x) => x.as === ev.t).forEach((x) => mor(x, -8)); return 'absorb'; },
      cut: (s, ev) => { const p = deal(s, ev.t!)!.proj!; p.effort = Math.round(p.effort * 1.1); p.debt = num(p.debt) + 6; return 'cut'; },
    },
  },
  uatdelay: {
    c: (s, e) => uatInvoice(s, e), t: (s, e) => uatInvoice(s, e)!.id,
    v: (s, ev, e) => ({ who: who(e, ev.t) }),
    fx: {
      push: (s, ev, e) => { if (e.rng() < 0.7) return 'push'; delay(s, ev, e, 1); return 'push.late'; },
      clause: (s, ev, e) => { const d = deal(s, ev.t!); if (d && d.ko && d.ko.acc) return 'clause'; delay(s, ev, e, 2); e.rp(-2); return 'clause.no'; },
      wait: (s, ev, e) => { delay(s, ev, e, 2); return 'wait'; },
    },
  },
  sunk: {
    c: sunkOf,
    t: (s, e) => { const d = sunkOf(s, e)!; d.sunkEv = 1; return d.id; },
    v: (s, ev, e) => ({ proj: e.projName(ev.t!) }),
    bv: (s, ev, e) => { const d = deal(s, ev.t!)!; return { cost: e.money(num(d.proj!.cost)), price: e.money(d.price), pct: pctDone(d) }; },
    fx: {
      nego: (s, ev, e) => {
        const d = deal(s, ev.t!)!;
        if (e.rng() < (d.ko && d.ko.scope ? 0.75 : 0.4)) { e.addRecv(d, 0.15, EVENTS.xev.sunk!.w!.recv!, s.month + 1); d.crV = num(d.crV) + d.price * 0.15; return 'nego'; }
        e.rp(-1); return 'nego.no';
      },
      finish: (s, ev, e) => { e.rp(2); return 'finish'; },
      stop: (s, ev, e) => {
        const d = deal(s, ev.t!)!, w = EVENTS.xev.sunk!.w!;
        // money the client never paid cannot be given back (audit 2026-12-24 EV-22)
        const back = Math.round(Math.min(d.price * 0.1, paidBy(s, d.id)));
        d.proj!.q = 30; e.rp(-15); if (back) e.xcost(w.refund!, back);
        // review logic.md M3: revenue already booked that will never be paid is written off
        closeOut(s, d, e.client(d.id)!, w.writeoff!); e.learn('baddebt');
        return back ? ['stop', { a: e.money(back) }] : 'stop.none';
      },
    },
  },
  referral: {
    c: (s, e) => e.repAll() >= 55 && !!happyClient(s, e), t: (s, e) => happyClient(s, e)!.id,
    v: (s, ev, e) => ({ who: who(e, ev.t) }),
    fx: {
      ask: (s, ev, e) => { e.rp(3); e.genClient(true); return 'ask'; },
      fee: (s, ev, e) => { promise(s, 'fee'); e.genClient(true); return 'fee'; },
      thanks: (s, ev, e) => { if (e.rng() < 0.5) { e.genClient(true); return 'thanks'; } return 'thanks.no'; },
    },
  },
  acquire: {
    c: (s, e) => s.month >= 24 && e.repAll() >= 55 && !s.acqEv, t: (s) => { s.acqEv = 1; return 'x'; },
    bv: (s, ev, e) => {
      const Y = ((s.years as { pf: number }[]) || []).slice(-1)[0], pf = Y ? Math.max(0, Y.pf) : 0;
      const mrr = ((s.ma as Ma[]) || []).reduce((a, m) => a + m.fee, 0), pre = Math.max(3000000, pf * 6 + mrr * 24, balanceSheet(s, e.client).eq);
      s.acqPre = pre;
      return { inv: e.money(pre * 0.43), pf: e.money(pf), mrr: e.money(mrr) };
    },
    fx: {
      calc: (s, ev, e) => { s.ap = Math.max(0, s.ap - 1); const pre = num(s.acqPre) || 3000000, inv = Math.round(pre * 0.5); invest(s, inv); return ['calc', { pre: e.money(pre * 1.17), a: e.money(inv) }]; },
      quick: (s, ev, e) => { const inv = Math.round((num(s.acqPre) || 3000000) * 0.43); invest(s, inv); return ['quick', { a: e.money(inv) }]; },
      decline: () => 'decline',
    },
  },
  // Extra work on a government contract needs a signed amendment first (review 2026-12-22 LG-16)
  govcr: {
    c: (s, e) => !!govCrOf(s, e), t: (s, e) => { const d = govCrOf(s, e)!; d.gcrEv = 1; return d.id; },
    v: (s, ev, e) => ({ proj: e.projName(ev.t!) }),
    fx: {
      amend: (s, ev, e) => {
        const d = deal(s, ev.t!)!;
        s.ap = Math.max(0, s.ap - 1);
        if (e.rng() >= (d.ko && d.ko.scope ? 0.85 : 0.6)) return 'amend.no';
        const a = extraWork(s, d, 'crq'); billExtra(s, d, a, e, num(e.client(d.id)?.pay) || 2);
        if (d.due) d.due += 1;
        if (d.proj!.planM) d.proj!.planM! += 1;
        return ['amend', { a: e.money(a) }];
      },
      verbal: (s, ev, e) => {
        const d = deal(s, ev.t!)!, a = extraWork(s, d, 'free');
        if (e.rng() < 0.25) { billExtra(s, d, a, e, 5); return ['verbal', { a: e.money(a) }]; }
        return 'verbal.no';
      },
      keep: (s, ev, e) => { e.repAdj(-1, 'govs', EVENTS.xev.govcr!.w!.keep!); return 'keep'; },
    },
  },
  govterm: {
    c: (s, e) => !!gtDue(s, e), t: (s, e) => { const d = gtDue(s, e)!; d.gtEv = 1; return d.id; },
    v: (s, ev, e) => ({ proj: e.projName(ev.t!) }),
    bv: (s, ev, e) => { const d = deal(s, ev.t!)!; return { fine: e.money(num(d.fineT)), price: e.money(d.price), pct: pctDone(d) }; },
    fx: {
      plan: (s, ev, e) => {
        const d = deal(s, ev.t!)!, w = EVENTS.xev.govterm!.w!;
        d.proj!.ot = true; s.team.filter((p) => p.as === ev.t).forEach((p) => mor(p, -5));
        if (e.rng() < 0.8) { e.repAdj(-2, 'govs', w.late!); return 'plan'; }
        e.abandon(d, w.planNo!); return 'plan.no';
      },
      ext: (s, ev, e) => {
        const d = deal(s, ev.t!)!;
        if ((((d.crs as unknown[]) || []).length || (d.ko && d.ko.acc)) && e.rng() < 0.65) { d.due = (d.due || s.month) + 2; return 'ext'; }
        e.repAdj(-3, 'govs', EVENTS.xev.govterm!.w!.extNo!); return 'ext.no';
      },
      quit: (s, ev, e) => { e.abandon(deal(s, ev.t!)!, EVENTS.xev.govterm!.w!.quit!); return 'quit'; },
    },
  },
};

/** Equity investment: cash and paid-in capital up, the investor gets 30% of what is left. */
function invest(s: GameState, inv: number) {
  s.cash += inv; s.capIn = num(s.capIn) + inv;
  s.equity = Math.min(0.9, (s.equity || 0) + (1 - (s.equity || 0)) * 0.3);
}

/**
 * An event's choices in the order the pop-up shows them (review 2026-12-22 H2, LG-19: the content
 * file lists the best one first most of the time). The place of a choice depends only on the
 * company, the month and the event, so a postponed or reloaded event keeps its order, and the
 * game's own random numbers are not used.
 */
export const shownChoices = (s: GameState, k: string, opts: readonly Opt[]): Opt[] =>
  opts.map((o) => ({ o, at: placeOf(`${s.profile?.name ?? ''}|${s.month}|${k}|${o[0]}`) })).sort((a, b) => a.at - b.at).map((x) => x.o);

const result = (txt: EventText, r: ReturnType<Def['fx'][string]>) => { const [k, v] = typeof r === 'string' ? [r] : r; return fill(txt.r[k]!, v); };

/** Legacy XEV shape (c, t, h, b, o, card, q, fx), with closures over the live state. */
export interface LegacyXev { card: string[]; q: [string, Record<string, number>]; o: Opt[]; c(): unknown; t?(): string; h(ev: Ev): string; b(ev: Ev): string; fx: Record<string, (ev: Ev) => string> }

export function xevTable(state: () => GameState, env: EventEnv): Record<string, LegacyXev> {
  const out: Record<string, LegacyXev> = {};
  for (const [k, D] of Object.entries(XDEF)) {
    const txt = EVENTS.xev[k]!;
    const x: LegacyXev = {
      card: txt.card as string[], q: txt.q as [string, Record<string, number>], o: txt.o,
      c: () => D.c(state(), env),
      h: (ev) => fill(txt.h!, D.v?.(state(), ev, env)),
      b: (ev) => fill(txt.b!, { ...D.v?.(state(), ev, env), ...D.bv?.(state(), ev, env) }),
      fx: Object.fromEntries(Object.entries(D.fx).map(([o, f]) => [o, (ev: Ev) => result(txt, f(state(), ev, env))])),
    };
    if (D.t) x.t = () => D.t!(state(), env);
    out[k] = x;
  }
  return out;
}

// ---------- the eight base events ----------

/** The team is worn out: needs a team, an empty company has no morale (review 2026-12-22 LG-26). Not again for 3 months (PH-01). */
export const burnoutDue = (s: GameState): boolean => s.month - ((s.evSeen as Record<string, number> | undefined)?.burnout ?? -9) >= 3 && s.team.length > 0 && s.team.reduce((a, p) => a + p.m, 0) / s.team.length < 50;

/** Chance that 20% more pay keeps someone who resigned: morale, and how close the new pay is to the market (audit 2026-12-25 PH2-01). */
export const counterChance = (s: GameState, p: Employee): number => clamp(0.2 + p.m / 160, 0.25, 0.8) * Math.min(1, (p.s * 1.2) / marketSalary(p, s.month));

/** Chance that a poached employee stays: a raise works more often than a talk, both depend on morale (M16). */
export const stayChance = (v: 'counter' | 'talk', morale: number): number =>
  v === 'counter' ? clamp(0.5 + morale / 200, 0.55, 0.95) : clamp(0.3 + morale / 200, 0.35, 0.8);

/** What the investor puts in per round, and the paid-up capital above which SME tax rates end. */
export const INVEST = 1_000_000;
const SME_CAPITAL = 5_000_000;
/**
 * More money from the investor depends on the last half year: a profit, or revenue up by a fifth on
 * the half year before, and at most one round a year. The price follows what the company earns
 * (audit 2026-12-25 FN2-01: it was 1M for 10% at every meeting, whatever the results).
 */
export function investorOffer(s: GameState, client: EventEnv['client']): { ok: boolean; why: 'weak' | 'recent'; pre: number; share: number } {
  const H = s.hist as HistRow[], sum = (h: HistRow[], f: (x: HistRow) => number) => h.reduce((a, x) => a + f(x), 0);
  const now = H.slice(-6), before = H.slice(-12, -6), rev = sum(now, (x) => x.rev), pf = rev - sum(now, (x) => x.cost), old = sum(before, (x) => x.rev);
  const recent = s.month - (num(s.raiseM) || -99) < 12, year = 12 / Math.max(1, now.length);
  const pre = Math.max(3_000_000, rev * year + Math.max(0, pf) * year * 4, balanceSheet(s, client).eq);
  return { ok: !recent && rev > 0 && (pf > 0 || (before.length >= 6 && old > 0 && rev >= old * 1.2)), why: recent ? 'recent' : 'weak', pre, share: INVEST / (pre + INVEST) };
}

/** Headline and body of a base event (poach names the person being poached, burnout the most worn out one). */
export function baseText(s: GameState, k: string, client?: EventEnv['client']): { h: string; b: string; o?: Opt[] } | null {
  const t = EVENTS.base[k];
  if (!t) return null;
  if (k === 'investor' && client) {
    const x = investorOffer(s, client), v = { pct: Math.round(x.share * 100), pre: Math.round(x.pre / 1e5) / 10 };
    const hint = (o: Opt): Opt => (o[0] !== 'raise' ? o : [o[0], fill(o[1], v), o[2], o[3] + (paidUpCapital(s) + INVEST > SME_CAPITAL ? t.w!.cap! : '')]);
    return { h: t.h!, b: x.ok ? fill(t.b!, v) : t.w![x.why]!, o: t.o.filter((o) => x.ok || o[0] !== 'raise').map(hint) };
  }
  const p = k === 'burnout' ? s.team.reduce<Employee | undefined>((lo, x) => (!lo || x.m < lo.m ? x : lo), undefined) : s.team.find((x) => x.id === s.poachId);
  const name = p?.n ?? t.w?.anon ?? '';
  return { h: fill(t.h!, { name }), b: fill(t.b!, { name }) };
}

/** What choice v of base event k does; returns the result text ('' when nothing applies). */
export function baseEvent(s: GameState, k: string, v: string, e: EventEnv): string {
  const t = EVENTS.base[k];
  if (!t) return '';
  const R = (key: string, vars?: Record<string, string | number>) => fill(t.r[key]!, vars), w = t.w ?? {};
  const lead = s.team.find((p) => p.id === s.poachId);
  const pd = deals(s).find((d) => d.stage === 'won' && d.proj && d.proj.done < d.proj.effort && !isGov(e.client(d.id)));
  const all = (x: number) => s.team.forEach((p) => mor(p, x));
  switch (k) {
    case 'broker':
      e.learn('collusion');
      if (v === 'accept') { deal(s, String(s.brokerId || 'gov'))!.cheat = true; const out = R('accept'); e.blkSet(w.blk!); return out; }
      s.clean = true; return R('refuse');
    case 'poach':
      if (!lead) return '';
      if ((v === 'counter' || v === 'talk') && e.rng() < stayChance(v, lead.m)) {
        if (v === 'counter') { lead.s = Math.round(lead.s * 1.2); lead.m = Math.max(lead.m, 80); } else lead.m = Math.max(lead.m, 88);
        return R(v, { name: lead.n });
      }
      s.team = s.team.filter((p) => p !== lead); all(-8); return R(v === 'let' ? 'let' : v === 'counter' && lead.m >= 60 ? 'counter.no.fine' : v + '.no', { name: lead.n });
    case 'investor':
      e.learn('dilution');
      if (v === 'honest') { e.repAdj(3, 'bank', w.honest!); if (!s.leads.length) return R('honest.no'); e.addLead(String(s.leads[0])); return R('honest'); }
      if (v === 'raise') {
        const x = investorOffer(s, e.client);
        if (!x.ok) return w[x.why]!;
        s.cash += INVEST; s.capIn = num(s.capIn) + INVEST; s.raiseM = s.month; s.equity = Math.min(0.9, s.equity + (1 - s.equity) * x.share);
        return R('raise', { pct: Math.round(x.share * 100) });
      }
      e.repAdj(-8, 'bank', w.spin!); return R('spin');
    case 'pdpa':
      e.learn('pdpa');
      if (v === 'fix') { const d = deal(s, 'district'); if (d?.proj && d.proj.done < d.proj.effort) d.proj.done = Math.max(0, d.proj.done - 2); e.repAdj(4, 'govs', w.fix!); return R('fix'); }
      e.repAdj(-15, 'all', w.quiet!, 1); return R('quiet');
    case 'cr': {
      if (!pd) return '';
      e.learn('scope');
      const crE = crEffort(s, pd);
      // the client can say no, and does once changes reach 30% of the contract (audit 2026-12-24 EV-07)
      if (v === 'crq' && (num(pd.crV) >= pd.price * 0.3 || e.rng() < (pd.ko?.scope ? 0.15 : 0.3))) return R('crq.no');
      ((pd.crs as unknown[]) ??= []).push({ m: s.month, v, e: crE });
      if (v === 'free') { pd.proj!.effort += crE; e.repAdj(2, pd.id, w.free!); return R('free', { n: crE, why: crWhy(s, pd, w) }); }
      if (v === 'crq') {
        const cl = e.client(pd.id)!, a = (crE * (pd.price + num(pd.crV)) * 1.1) / Math.max(1, pd.proj!.effort), wht = a * whtRate(cl.type, !!pd.ewht, s.month);
        pd.proj!.effort += crE; pd.crV = num(pd.crV) + a;
        recv(s).push({ id: pd.id, l: fill(w.recv!, { who: cl.who }), a: a - wht, v: a * CFG.VAT, wht, m: s.month + 2 });
        return R('crq');
      }
      return R('later');
    }
    case 'late': {
      e.learn('cashcycle');
      const r = lateInvoice(s);
      if (!r) return '';
      if (v === 'wait' || v === 'call') {
        if (v === 'call' && e.rng() < 0.6) return R('call');
        r.m += 1;
        return R(v === 'wait' ? 'wait' : 'call.no', { a: e.money(r.a + (r.v || 0)), m: r.m });
      }
      const x = factorInvoice(s, r);
      return R('fact', { a: e.money(x.now), fee: e.money(x.fee), rest: e.money(x.rest) });
    }
    case 'burnout':
      if (v === 'rest') { all(12); s.rest = true; return R('rest'); }
      if (v === 'bonus') { e.xcost(w.bonus!, 5000 * s.team.length); all(5); return R('bonus'); }
      all(-8); return R('push');
    case 'startupcash': {
      e.learn('tm');
      const d = deal(s, 'startup')!;
      if (v === 'pause') { d.paused = true; d.pausedM = s.month; return R('pause'); }
      recv(s).filter((r) => r.id === 'startup').forEach((r) => (r.m += 3)); return R('cont');
    }
  }
  return '';
}
