// Cut-ins for big moments (legacy cutin / nextCut / watchCut): a full-screen band with the CEO
// portrait after a deal is won or lost, a project is delivered, someone is hired or cash runs out.
// watchCut() diffs the state after every legacy render(); at most 3 cut-ins wait in the queue,
// each shows for 2.1 s (1.3 s with reduced motion) and a click skips to the next.
import { onCutin } from './audio/scene';
import { useSyncExternalStore } from 'react';
import { ceoLook, type Look } from './portrait';
import { Portrait } from './Portraits';

export type CutKind = 'win' | 'gov' | 'lose' | 'deliver' | 'hire' | 'broke';
export type Cut = [kind: CutKind, title: string, sub: string];

interface DealLike { id: string; stage: string; doneM?: unknown; nogo?: unknown }
interface StateLike { profile?: unknown; deals: DealLike[]; team: { id: unknown; n: string }[]; over?: unknown; cash: number; month: number }
export interface CutSnap { d: Record<string, string>; t: string; o: unknown }

/** Cut-ins caused by the change from `prev` to `s`, and the new snapshot (null before a game starts). */
export function cutDiff(prev: CutSnap | null, s: StateLike, clientType: (id: string) => unknown, projName: (id: string) => string): { snap: CutSnap | null; cuts: Cut[] } {
  if (!s.profile) return { snap: null, cuts: [] };
  const cur: Record<string, string> = {};
  s.deals.forEach((d) => { cur[d.id] = d.stage + '|' + (d.doneM || ''); });
  const team = s.team.map((p) => p.id).join(',');
  const snap = { d: cur, t: team, o: s.over };
  if (!prev) return { snap, cuts: [] };
  const cuts: Cut[] = [];
  s.deals.forEach((d) => {
    const was = prev.d[d.id];
    if (was === undefined) return;
    const [ws, wm] = was.split('|'), gov = String(clientType(d.id)).startsWith('gov');
    if (d.stage === 'won' && ws !== 'won') cuts.push([gov ? 'gov' : 'win', gov ? 'ชนะประมูล!' : 'ปิดดีลได้!', projName(d.id)]);
    else if (d.stage === 'lost' && ws !== 'lost' && !d.nogo) cuts.push(['lose', 'ไม่ได้งาน', projName(d.id)]);
    if (d.doneM && !wm) cuts.push(['deliver', 'ส่งมอบครบ!', projName(d.id)]);
  });
  const nt = s.team.filter((p) => !prev.t.split(',').includes(String(p.id)));
  if (nt.length && s.month > 1) cuts.push(['hire', 'ยินดีต้อนรับ', nt.map((p) => p.n).join(', ')]);
  if (s.over && !prev.o && s.cash < 0) cuts.push(['broke', 'เงินสดหมด', 'บริษัทจ่ายเงินเดือนไม่ได้']);
  return { snap, cuts };
}

// ---- queue ----
const CQ: Cut[] = [];
let shown: { cut: Cut; n: number } | null = null, seq = 0, timer: ReturnType<typeof setTimeout> | null = null, snap: CutSnap | null = null, tie = 'var(--hot)';
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

function next() {
  const x = CQ.shift();
  if (!x) { shown = null; timer = null; emit(); return; }
  shown = { cut: x, n: ++seq };
  onCutin(x[0]);
  emit();
  timer = setTimeout(next, matchMedia('(prefers-reduced-motion: reduce)').matches ? 1300 : 2100);
}
export function cutin(kind: CutKind, title: string, sub: string) {
  if (CQ.length >= 3) return;
  CQ.push([kind, title, sub]);
  if (!timer) next();
}
export function cutSkip() { if (timer) clearTimeout(timer); next(); }
/** Legacy render(): queue the cut-ins for what changed since the last render. */
export function watchCut(s: StateLike, clientType: (id: string) => unknown, projName: (id: string) => string, ceoTie: string) {
  tie = ceoTie;
  const r = cutDiff(snap, s, clientType, projName);
  snap = r.snap;
  r.cuts.forEach((c) => cutin(...c));
}
/** Switching save slot starts a fresh diff. */
export function cutReset() { snap = null; }

const ARM: Record<string, Look> = { win: { arm: 'fist' }, gov: { arm: 'fist' }, deliver: { arm: 'thumb' }, lose: { arm: 'facepalm', tilt: 8 }, broke: { tilt: 20, anim: 'sad' }, hire: { arm: 'shake' } };

/** The band inside #cutin. */
export function CutBand({ k, t, s, tie }: { k: string; t: string; s: string; tie: string }) {
  return (
    <div className="cband">
      <div className="cfig">
        <Portrait o={Object.assign({ anim: 'none' }, ceoLook(tie), ARM[k] || {})} />
        {k === 'hire' ? <span className="cfig2"><Portrait o={{ hair: 'bob', bacc: ['collar'], arm: 'shake', flip: 1, anim: 'none' }} /></span> : null}
      </div>
      <div className="ctext"><b>{t}</b>{s ? <span>{s}</span> : null}</div>
    </div>
  );
}

export function CutIn() {
  const cur = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => shown);
  return (
    <div id="cutin" className={'cutin' + (cur ? ' ' + cur.cut[0] : '')} hidden={!cur} aria-hidden="true" onClick={cutSkip}>
      {cur ? <CutBand key={cur.n} k={cur.cut[0]} t={cur.cut[1]} s={cur.cut[2]} tie={tie} /> : null}
    </div>
  );
}
