// Side Story project sim (legacy file 31: simStart/simAct/simItem/simAns/simEndWeek/simScore/
// simFinish). One project in weekly turns: the player spends time points to find hidden needs,
// keep stakeholders on side and write stories; from devStart the dev team builds the backlog in
// queue order. Prototype scenario: BA, clinic booking (src/content/side/SIMS.json ba_p1, texts in
// its `tx`). The sim keeps its own LCG seed in the state, so runs replay exactly. This state is
// separate from the CEO game: nothing here reads or writes GameState.

import type { SideSave } from './side';
import { grade } from './side';

export interface SimNeed { id: string; t: string; val: number; eff: number; by: string[]; f: string }
export interface SimWant { id: string; t: string; eff: number; own: string }
export interface SimStake { id: string; n: string; r: string; look: string; inf: number; sup: number; con: string }
export interface SimAction { l: string; c: number; k: string; h: string }
export type SimOpt = [string, string, number];
interface MailTx { from: string; subj: string; body: string; k: string; it?: string; opts?: SimOpt[]; demo?: SimOpt }
export interface SimText {
  start: { mail: MailTx; log: string }; noAp: string; found: string;
  iv: { h: string; con: string; new: string; shy: string; none: string };
  act: Record<'observe' | 'doc' | 'survey' | 'workshop' | 'proto' | 'prior', [string, string]> & { refine: string; refineRes: string };
  item: { story: string; ac: string; noPrior: string; ownerKeeps: string; cut: string; uncut: string };
  ev: {
    q: { talk: string; ac: string; guess: string };
    cr: { free: string; procPriv: string; proc: string; rej: string };
    fear: { co: string; coNew: string; order: string; no: string };
    late: { now: string; later: string };
    status: { demo: string; true: string; trueOk: string; trueBad: string; fine: string };
  };
  week: {
    h: string; wait: string; built: string; bug: string; qRep: string; idle: string; notYet: string; qLateRes: string; qLate: string; silent: string; silentRep: string; lateRep: string; notFine: string;
    qMail: { from: string; subj: string; bodyAc: string; body: string; opts: SimOpt[] };
  };
  mails: Record<'cr' | 'fear' | 'n8' | 'n9' | 'status', MailTx>;
  dims: Record<string, string>; end: [string, string, string]; endCore?: { id: string; t: string };
}
export interface SimDef {
  role: string; id: string; t: string; client: string; weeks: number; ap: number; cap: number; devStart: number; brief: string;
  st: SimStake[]; needs: SimNeed[]; wants: SimWant[]; cards: Record<string, { t: string; [k: string]: unknown }>; tx: SimText;
}

export interface SimItem {
  k: 'need' | 'want'; disc: number; story: boolean; ac: boolean; ref: boolean; cut: boolean; built: number; done: number;
  def: boolean; q: boolean; rw: number; late?: number; guess?: boolean; top?: boolean; qa?: number;
}
export interface SimMail {
  id: string; w: number; done: boolean; read: boolean; from: string; subj: string; body: string; k: string;
  it?: string; opts?: SimOpt[]; res?: string;
}
export interface SimScore {
  ds: [string, number][]; proc: number; value: number; trust: number; qual: number; defs: number; waste: number; out: number; idle: number;
}
export interface SimState {
  id: string; w: number; ap: number; rs: number;
  st: Record<string, { sup: number; talk: number[]; con: boolean }>;
  items: Record<string, SimItem>; order: string[]; mail: SimMail[]; mn: number; log: { w: number; t: string }[];
  tech: Record<string, number>; prior: number; priv?: number; proto: number; idle: number; cr: { free: number; proc: number; rej: number; /** Requests left without an answer. */ none?: number };
  late: string[]; honest: number | null; wr: { w: number; rep: string[] }[]; fired: Record<string, number>;
  end?: SimScore; done?: number;
}
/** What a step shows in the result box (legacy SIMR). */
export interface SimResult { h: string; t: string; g: SimNeed[]; rep?: string[] }
export interface SimHooks { learn(k: string): void; toast(msg: string): void }

/** Ordered `{key}` replacement for the texts in SIMS.json `tx`. */
export const fmt = (s: string, v: Record<string, string | number> = {}): string => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

const newItem = (k: 'need' | 'want', disc: number): SimItem => ({ k, disc, story: false, ac: false, ref: false, cut: false, built: 0, done: 0, def: false, q: false, rw: 0 });
const clampUp = (n: number) => Math.min(100, n);

/** The sim's own LCG (legacy simR): the seed lives in the state. */
export function rand(S: SimState): number { S.rs = (S.rs * 1664525 + 1013904223) % 4294967296; return S.rs / 4294967296; }
const def = (D: SimDef, id: string) => D.needs.find((x) => x.id === id) || D.wants.find((x) => x.id === id);
export const name = (D: SimDef, id: string): string => def(D, id)?.t || id;
export const effort = (S: SimState, D: SimDef, id: string): number => def(D, id)!.eff + (S.items[id]!.rw || 0);
function log(S: SimState, t: string) { S.log.unshift({ w: S.w, t }); if (S.log.length > 80) S.log.length = 80; }
function mail(S: SimState, o: MailTx & { w?: number }, extra: Partial<SimMail> = {}) {
  const { demo: _demo, opts, ...rest } = o;
  const m: SimMail = Object.assign({ id: 'm' + (++S.mn), w: S.w, done: false, read: false }, rest, opts ? { opts: opts.map((x) => [...x] as SimOpt) } : {}, extra);
  S.mail.unshift(m);
}
function spend(S: SimState, D: SimDef, n: number, H: SimHooks) { if (S.ap < n) { H.toast(D.tx.noAp); return false; } S.ap -= n; return true; }

export function start(D: SimDef, seed: number): SimState {
  const st: SimState['st'] = {};
  D.st.forEach((s) => { st[s.id] = { sup: s.sup, talk: [], con: false }; });
  const S: SimState = { id: D.id, w: 1, ap: D.ap, rs: seed, st, items: {}, order: [], mail: [], mn: 0, log: [], tech: {}, prior: 0, proto: 0, idle: 0, cr: { free: 0, proc: 0, rej: 0 }, late: [], honest: null, wr: [], fired: {} };
  const add = (id: string, k: 'need' | 'want') => { S.items[id] = newItem(k, 1); S.order.push(id); };
  add('n3', 'need'); D.wants.forEach((w) => add(w.id, 'want'));
  mail(S, D.tx.start.mail);
  log(S, D.tx.start.log);
  return S;
}

/** Try to find up to `max` undiscovered needs revealed by `tag`, each with chance p. */
function discover(S: SimState, D: SimDef, tag: string, max: number, p: number): SimNeed[] {
  const got: SimNeed[] = [];
  for (const n of D.needs) {
    if (got.length >= max) break;
    if (S.items[n.id] || !n.by.includes(tag)) continue;
    if (rand(S) < p) { S.items[n.id] = newItem('need', S.w); S.order.push(n.id); got.push(n); }
  }
  got.forEach((n) => log(S, fmt(D.tx.found, { t: n.t })));
  return got;
}

/** A BA activity ('iv' = interview stakeholder `arg`). Null = nothing happened (no save). */
export function act(S: SimState, D: SimDef, ACT: Record<string, SimAction>, a: string, arg: string | undefined, H: SimHooks): SimResult | null {
  const T = D.tx, A = ACT[a], st = (id: string) => S.st[id]!;
  if (a === 'iv') {
    const s = st(arg!), sd = D.st.find((x) => x.id === arg)!;
    if (!spend(S, D, 1, H)) return null;
    S.tech.iv = (S.tech.iv || 0) + 1; s.talk.push(S.w);
    let msg = '';
    if (!s.con) { s.con = true; msg += fmt(T.iv.con, { n: sd.n, c: sd.con }); }
    const g = discover(S, D, 'i:' + arg, 1, s.sup >= 40 ? 0.8 : 0.3);
    msg += g.length ? fmt(T.iv.new, { t: g[0]!.t }) : s.sup < 40 ? fmt(T.iv.shy, { n: sd.n }) : T.iv.none;
    s.sup = Math.min(100, s.sup + (s.talk.length <= 2 ? 6 : 2));
    H.learn('ba_stake');
    return { h: fmt(T.iv.h, { n: sd.n }), t: msg, g };
  }
  if (!A || !spend(S, D, A.c, H)) return null;
  S.tech[a] = (S.tech[a] || 0) + 1; H.learn(A.k);
  let t = '', g: SimNeed[] = [];
  const two = (k: keyof SimText['act'] & ('observe' | 'doc' | 'survey' | 'workshop' | 'proto' | 'prior'), ok: boolean) => T.act[k][ok ? 0 : 1];
  if (a === 'observe') { g = discover(S, D, 'observe', 2, 0.85); t = two('observe', g.length > 0); const s = st('cnt'); s.sup = clampUp(s.sup + 4); }
  if (a === 'doc') { g = discover(S, D, 'doc', 1, 0.9); t = two('doc', g.length > 0); }
  if (a === 'survey') { g = discover(S, D, 'survey', 1, 0.9); t = two('survey', g.length > 0); }
  if (a === 'workshop') {
    const ready = Object.values(S.st).filter((s) => s.sup >= 40).length;
    if (ready >= 3) { g = discover(S, D, 'workshop', 1, 0.9); Object.values(S.st).forEach((s) => { s.sup = clampUp(s.sup + 5); }); t = two('workshop', true); }
    else { t = two('workshop', false); st('cnt').sup -= 3; }
  }
  if (a === 'proto') { S.proto++; g = discover(S, D, 'proto', 1, 0.95); ['own', 'dau', 'den'].forEach((i) => { st(i).sup = clampUp(st(i).sup + 5); }); t = two('proto', g.length > 0); }
  if (a === 'prior') { const own = st('own'); S.prior = S.w; if (own.sup >= 50) { S.priv = 1; t = two('prior', true); } else { S.priv = 0; t = two('prior', false); } }
  if (a === 'refine') {
    let n = 0;
    S.order.forEach((id) => { const x = S.items[id]!; if (x.story && !x.ref && !x.cut && !x.built && n < 4) { x.ref = true; n++; } });
    S.mail.filter((m) => m.k === 'q' && !m.done).forEach((m) => { m.done = true; m.res = T.act.refineRes; S.items[m.it!]!.q = false; });
    t = fmt(T.act.refine, { n });
  }
  return { h: A.l, t, g };
}

/** Backlog item actions: story, ac (acceptance criteria), cut (move to phase 2 / back). false = no change (no save). */
export function item(S: SimState, D: SimDef, a: string, id: string, H: SimHooks): boolean {
  const x = S.items[id], T = D.tx.item;
  if (!x) return false;
  if (a === 'story') { if (x.story) return false; if (!spend(S, D, 1, H)) return false; x.story = true; log(S, fmt(T.story, { t: name(D, id) })); H.learn('ba_ac'); }
  if (a === 'ac') { if (!x.story || x.ac) return false; if (!spend(S, D, 1, H)) return false; x.ac = true; log(S, fmt(T.ac, { t: name(D, id) })); H.learn('ba_ac'); }
  if (a === 'cut') {
    if (x.built) return false;
    if (!S.prior) { H.toast(T.noPrior); return false; }
    if (!S.priv && x.k === 'want') { H.toast(T.ownerKeeps); return false; }
    x.cut = !x.cut;
    const w = D.wants.find((q) => q.id === id);
    if (x.cut && w) S.st[w.own]!.sup -= 5;
    log(S, fmt(x.cut ? T.cut : T.uncut, { t: name(D, id) }));
    H.learn('ba_value');
  }
  return true;
}

/** Share of the needs' business value that is built (bugs count half), in %. */
export function value(S: SimState, D: SimDef): number {
  const tot = D.needs.reduce((a, n) => a + n.val, 0);
  const got = D.needs.reduce((a, n) => { const x = S.items[n.id]; return a + (x && x.built ? (x.def ? n.val * 0.5 : n.val) : 0); }, 0);
  return Math.round(got / tot * 100);
}

function eventFx(S: SimState, D: SimDef, m: SimMail, v: string): string {
  const E = D.tx.ev, st = (id: string) => S.st[id]!;
  if (m.k === 'q') {
    const x = S.items[m.it!]!; x.q = false;
    if (v === 'talk') { x.ac = true; return fmt(E.q.talk, { t: name(D, m.it!) }); }
    if (x.ac) return E.q.ac;
    x.guess = true; return fmt(E.q.guess, { t: name(D, m.it!) });
  }
  if (m.k === 'cr') {
    const x = S.items.f1!, d = st('dau');
    if (v === 'free') { S.cr.free++; x.story = true; x.cut = false; x.top = true; d.sup += 10; return E.cr.free; }
    if (v === 'proc') { S.cr.proc++; if (S.priv) { x.cut = true; return E.cr.procPriv; } x.story = true; x.cut = false; st('own').sup += 3; return E.cr.proc; }
    S.cr.rej++; d.sup -= 15; return E.cr.rej;
  }
  if (m.k === 'fear') {
    const s = st('cnt');
    if (v === 'co') { s.sup += 20; s.con = true; const g = discover(S, D, 'i:cnt', 2, 1); return E.fear.co + (g.length ? fmt(E.fear.coNew, { t: g.map((n) => n.t).join(', ') }) : ''); }
    if (v === 'order') { s.sup -= 15; return E.fear.order; }
    s.sup -= 8; return E.fear.no;
  }
  if (m.k === 'late') {
    const x = S.items[m.it!]!;
    if (v === 'now') { x.story = true; return fmt(E.late.now, { t: name(D, m.it!) }); }
    return E.late.later;
  }
  if (m.k === 'status') {
    const o = st('own');
    if (v === 'demo') { o.sup += 10; S.honest = 1; return E.status.demo; }
    if (v === 'true') { S.honest = 1; const p = value(S, D); o.sup += p >= 35 ? 5 : -3; return fmt(E.status.true, { p, f: p >= 35 ? E.status.trueOk : E.status.trueBad }); }
    S.honest = 0; o.sup += 3; return E.status.fine;
  }
  return '';
}

/** Answer a mail option. Null = nothing happened (no save). */
export function answer(S: SimState, D: SimDef, mid: string, v: string, H: SimHooks): SimResult | null {
  const m = S.mail.find((q) => q.id === mid);
  if (!m || m.done) return null;
  const o = (m.opts || []).find((q) => q[0] === v);
  if (!o) return null;
  if (o[2] && !spend(S, D, o[2], H)) return null;
  m.done = true;
  const r = eventFx(S, D, m, v) || '';
  m.res = r; log(S, r);
  return { h: m.subj, t: r, g: [] };
}

/** Build order: stories not cut or built; after prioritising, by value (or wants first if the owner insists). */
export function queue(S: SimState, D: SimDef): string[] {
  let q = S.order.filter((id) => { const x = S.items[id]!; return x.story && !x.cut && !x.built; });
  const v = (id: string) => D.needs.find((z) => z.id === id)?.val ?? 0;
  if (S.prior) {
    q = q.slice().sort((a, b) => {
      const xa = S.items[a]!, xb = S.items[b]!;
      if (xa.top !== xb.top) return xa.top ? -1 : 1;
      if (!S.priv) { const wa = xa.k === 'want', wb = xb.k === 'want'; if (wa !== wb) return wa ? -1 : 1; }
      return v(b) - v(a);
    });
  } else q = q.slice().sort((a, b) => (S.items[b]!.top ? 1 : 0) - (S.items[a]!.top ? 1 : 0));
  return q;
}

/** Who loses trust when a mail of this kind is left unanswered ('' = depends on the late need). */
const SENDER = { cr: 'dau', fear: 'cnt', status: 'own', late: '' } as const;
const LATE_FROM: Record<string, string> = { n8: 'den', n9: 'acc' };

/** End the week: dev builds, unanswered questions, trust decay, scheduled mails. */
export function endWeek(S: SimState, D: SimDef): { res: SimResult; finished: boolean } {
  const W = D.tx.week, M = D.tx.mails, rep: string[] = [];
  if (S.w >= D.devStart) {
    let cap = D.cap;
    for (const id of queue(S, D)) {
      if (cap <= 0) break;
      const x = S.items[id]!;
      if (x.q) { rep.push(fmt(W.wait, { t: name(D, id) })); x.rw = (x.rw || 0) + 0; continue; }
      const need = effort(S, D, id) - x.done, use = Math.min(cap, need);
      x.done += use; cap -= use;
      if (x.done >= effort(S, D, id)) {
        x.built = S.w;
        const pd = (x.ac ? 0.08 : 0.4) + (x.ref ? 0 : 0.12) + (x.guess ? 0.25 : 0);
        x.def = rand(S) < pd;
        rep.push(fmt(W.built, { t: name(D, id) }) + (x.def ? W.bug : ''));
      } else if (!x.ac && !x.ref && !x.qa && rand(S) < 0.6) {
        x.q = true; x.qa = 1;
        const Q = W.qMail;
        mail(S, { from: Q.from, subj: fmt(Q.subj, { t: name(D, id) }), body: x.ac ? Q.bodyAc : Q.body, k: 'q', it: id, opts: Q.opts });
        rep.push(fmt(W.qRep, { t: name(D, id) }));
      }
    }
    if (cap > 0) { S.idle += cap; rep.push(fmt(W.idle, { n: cap })); }
  } else rep.push(fmt(W.notYet, { w: D.devStart }));
  S.mail.filter((m) => !m.done && m.k === 'q' && m.w < S.w).forEach((m) => {
    m.done = true; m.res = W.qLateRes;
    const x = S.items[m.it!]!; x.q = false; x.guess = true; x.rw = (x.rw || 0) + 1;
    rep.push(fmt(W.qLate, { t: name(D, m.it!) }));
  });
  // a mail nobody answered within its week is an answer too (audit 2026-12-24 SS-09)
  S.mail.filter((m) => !m.done && m.k in SENDER && m.w <= S.w).forEach((m) => {
    m.done = true; m.res = W.silent;
    S.st[SENDER[m.k as keyof typeof SENDER] || LATE_FROM[m.it!]!]!.sup -= m.k === 'cr' ? 15 : 8; // leaving a request open is no better than refusing it
    if (m.k === 'cr') S.cr.none = (S.cr.none || 0) + 1;
    rep.push(fmt(W.silentRep, { n: m.from, s: m.subj }));
  });
  Object.values(S.st).forEach((s) => {
    const lt = s.talk.length ? s.talk[s.talk.length - 1]! : 0;
    if (S.w - lt >= 3) s.sup = Math.max(0, s.sup - 3);
    s.sup = Math.max(0, Math.min(100, s.sup));
  });
  const w = S.w + 1, F = S.fired, st = (id: string) => S.st[id]!;
  if (w === 3 && !F.cr && !S.items.f1!.cut) { F.cr = 1; mail(S, { ...M.cr, w }); }
  if (w === 4 && !F.fear && st('cnt').sup < 50) { F.fear = 1; mail(S, { ...M.fear, w }); }
  const lateNeed = (id: 'n8' | 'n9', who: string, drop: number) => {
    F[id] = 1; S.items[id] = { ...newItem('need', w), late: 1, rw: 1 }; S.order.push(id); S.late.push(id); st(who).sup -= drop; mail(S, { ...M[id], w }); rep.push(fmt(W.lateRep, { t: name(D, id) }));
  };
  if (w === 6 && !F.n8 && !S.items.n8) lateNeed('n8', 'den', 10);
  if (w === 7 && !F.n9 && !S.items.n9) lateNeed('n9', 'acc', 5);
  if (w === 8 && !F.st) { F.st = 1; mail(S, { ...M.status, w, opts: [...(S.proto ? [M.status.demo!] : []), ...M.status.opts!] }); }
  // "all on plan" is found out on delivery day when much of the value is missing (SS-14)
  if (S.w >= D.weeks && S.honest === 0 && value(S, D) < 60) { const o = st('own'); o.sup = Math.max(0, o.sup - 15); rep.push(W.notFine); }
  S.wr.push({ w: S.w, rep });
  const res: SimResult = { h: fmt(W.h, { w: S.w }), t: '', rep, g: [] };
  if (S.w >= D.weeks) return { res, finished: true };
  S.w = w; S.ap = D.ap;
  return { res, finished: false };
}

/**
 * The ending of a finished project. A good one claims fewer missed appointments, so it needs the
 * story that brings that (`tx.endCore`: LINE reminders) to be built and delivered (audit SS2-07).
 */
export function endText(S: SimState, D: SimDef): string {
  const out = S.end!.out, core = D.tx.endCore;
  if (out >= 65 && core && !S.items[core.id]?.built) return core.t;
  return D.tx.end[out < 45 ? 0 : out < 65 ? 1 : 2]!;
}

/** Process (elicit, stake, scope, spec) and outcome (value, trust, quality) scores. */
export function score(S: SimState, D: SimDef): SimScore {
  const I = S.items, nd = D.needs;
  // needs found before the team starts to build count in full, up to week 5 half (SS-10)
  const found = nd.reduce((a, n) => { const x = I[n.id]; return a + (!x || x.late || x.disc > 5 ? 0 : x.disc <= 3 ? 1 : 0.5); }, 0);
  const tech = ['iv', 'observe', 'doc', 'survey', 'workshop', 'proto'].filter((k) => S.tech[k]).length;
  const elicit = Math.round(Math.min(1, found / nd.length) * 70 + Math.min(1, tech / 4) * 30);
  const cov = D.st.filter((s) => S.st[s.id]!.talk.length && S.st[s.id]!.sup >= 50).length, low = Object.values(S.st).filter((s) => s.sup < 35).length;
  const stake = Math.round(cov / D.st.length * 60 + Math.max(0, 40 - low * 15));
  const wb = D.wants.filter((w) => I[w.id] && I[w.id]!.built).length;
  const scope = Math.max(0, Math.min(100, 100 - wb * 25 - S.cr.free * 15 - S.cr.rej * 10 - (S.cr.none || 0) * 10 + (S.prior && S.prior <= 4 ? 0 : -15)));
  const built = Object.values(I).filter((x) => x.built);
  // Good specs count in full only once they cover enough of the clinic's needs (review 2026-12-22 LG-18)
  const val = value(S, D);
  const spec = built.length ? Math.round(Math.min(1, val / 60) * (built.filter((x) => x.ac).length / built.length * 70 + built.filter((x) => x.ref).length / built.length * 30)) : 0;
  const ds: [string, number][] = [['elicit', elicit], ['stake', stake], ['scope', scope], ['spec', spec]];
  const proc = Math.round(ds.reduce((a, [, v]) => a + v, 0) / 4);
  const trust = Math.round(D.st.reduce((a, s) => a + S.st[s.id]!.sup * s.inf, 0) / D.st.reduce((a, s) => a + s.inf, 0));
  const defs = built.filter((x) => x.def).length, qual = built.length ? Math.round(Math.min(1, val / 60) * Math.max(0, 100 - defs * 12)) : 0; // SS-15: one clean story is not a clean product
  const waste = D.wants.filter((w) => I[w.id] && I[w.id]!.built).reduce((a, w) => a + w.eff, 0);
  const out = Math.round((val + Math.min(100, trust) + qual) / 3);
  return { ds, proc, value: val, trust: Math.min(100, trust), qual, defs, waste, out, idle: S.idle };
}

/** Grade of a finished project: the process score, but at most B while under half of the value is delivered (LG-18). */
export const simGrade = (sc: Pick<SimScore, 'proc' | 'value'>) => { const g = grade(sc.proc); return sc.value < 50 && (g === 'S' || g === 'A') ? 'B' : g; };

/** Cards every finished BA project hands out besides the scenario's own. */
export const SIM_CARDS = ['ba_stake', 'ba_moscow', 'ba_ac', 'ba_change'];

/** Finish the project: score, cards, best result; the run moves to SS.simLast. */
export function finish(SS: SideSave, S: SimState, D: SimDef, now: number, learn: (k: string) => void): SimScore {
  const sc = score(S, D);
  S.end = sc; S.done = 1;
  Object.keys(D.cards).forEach(learn); SIM_CARDS.forEach(learn);
  const b = SS.best[S.id];
  if (!b || sc.proc > b.proc) SS.best[S.id] = { proc: sc.proc, out: sc.out, g: simGrade(sc), at: now };
  SS.simLast = S; SS.sim = null;
  return sc;
}
