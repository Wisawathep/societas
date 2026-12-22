// Toasts and the sidebar CEO portrait (legacy logToast / logToastShow, showToast, sbarRender's
// portrait). The log toast collects lines for 60 ms, shows up to 3; a click hides it at once.
// The achievement toast shows one unlock at a time for 4.2 s. Neither may cover a pop-up (review
// flows #12, 2026-12-22 U1): both wait while one is open, and one that opens hides what is showing.
// Notices (ui) answer something the player just did, so they still show, below (src/index.css).
import { useSyncExternalStore } from 'react';
import { mLab } from '../engine/calendar';
import { legacyHelpers, useGame } from '../store/bridge';
import { ceoLook } from './portrait';
import { Portrait } from './Portraits';

function store<T>(initial: T) {
  let v = initial;
  const subs = new Set<() => void>();
  return {
    get: () => v,
    set: (x: T) => { v = x; subs.forEach((f) => f()); },
    use: () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => v),
  };
}

// ---- log toast ----
export interface LogLine { t: string; m: number; ui: boolean }
interface LogShown { q: LogLine[]; n: number; out: boolean }
const LOG = store<LogShown | null>(null);
let LTQ: LogLine[] = [], LTT: ReturnType<typeof setTimeout> | null = null, LTH: ReturnType<typeof setTimeout> | undefined, seq = 0, logAt = 0;
const modalOpen = () => !!document.getElementById('modal')?.classList.contains('open');

/** Toasts shown for less than this when a pop-up hides them come back after it closes. */
const SEEN = 2000;
let watching = false;
function watchModal() {
  const m = document.getElementById('modal');
  if (watching || !m) return;
  watching = true;
  let was = modalOpen();
  new MutationObserver(() => {
    const now = modalOpen();
    if (now && !was) { logCovered(); achCovered(); }
    was = now;
  }).observe(m, { attributes: true, attributeFilter: ['class'] });
}

/** Queue a log line (ui = a notice, not a log entry: no link to the log page). */
export function logToast(t: string, m: number, ui: boolean) {
  watchModal();
  LTQ.push({ t, m, ui });
  if (!LTT) LTT = setTimeout(logToastShow, 60);
}
function logToastShow() {
  LTT = null;
  const open = modalOpen(), q = open ? LTQ.filter((x) => x.ui) : LTQ;
  LTQ = open ? LTQ.filter((x) => !x.ui) : [];
  if (LTQ.length) LTT = setTimeout(logToastShow, 700);
  if (!q.length) return;
  LOG.set({ q, n: ++seq, out: false });
  logAt = Date.now();
  clearTimeout(LTH);
  LTH = setTimeout(() => { LOG.set({ ...LOG.get()!, out: true }); LTH = setTimeout(() => LOG.set(null), 320); }, Math.min(7000, 3600 + q.length * 700));
}
function logHide() { clearTimeout(LTH); LOG.set(null); }
/** A pop-up opened over the log toast: hide it, and queue it again if there was no time to read it. */
function logCovered() {
  const v = LOG.get();
  if (!v || v.q.every((x) => x.ui)) return;
  logHide();
  if (Date.now() - logAt >= SEEN) return;
  LTQ = [...v.q.filter((x) => !x.ui), ...LTQ];
  if (!LTT) LTT = setTimeout(logToastShow, 700);
}

export function LogToast() {
  const v = LOG.use();
  if (!v) return <button className="logtoast" id="logToast" data-go="log" hidden />;
  return <LogToastView key={v.n} q={v.q} out={v.out} onClick={logHide} />;
}
export function LogToastView({ q, out, onClick }: { q: LogLine[]; out: boolean; onClick?: () => void }) {
  const sh = q.slice(0, 3), more = q.length - sh.length, ui = q.every((x) => x.ui);
  const label = (ui ? 'แจ้งเตือน: ' : 'บันทึกใหม่: ') + q.map((x) => x.t).join(' · ') + (ui ? '' : ' (กดเพื่อดูบันทึก)');
  return (
    <button className={`logtoast in${out ? ' out' : ''}`} id="logToast" {...(ui ? {} : { 'data-go': 'log' })} aria-label={label} onClick={onClick}>
      <span className="ltk">{ui ? 'แจ้งเตือน' : 'บันทึก'}<em>{mLab(q[0]!.m)}</em></span>
      <span className="ltb">{sh.map((x, i) => <span key={i}>{x.t}</span>)}{more > 0 ? <small>และอีก {more} รายการ</small> : null}</span>
      {ui ? null : <span className="ltgo">ดูบันทึก</span>}
    </button>
  );
}

// ---- achievement toast ----
export interface AchToastItem { t: string; tr: string; tier: string; pts: number }
const ACH = store<AchToastItem | null>(null);
const ATQ: AchToastItem[] = [];
let ATT: ReturnType<typeof setTimeout> | null = null, achAt = 0;
export function achToast(a: AchToastItem) { watchModal(); ATQ.push(a); showAch(); }
function showAch() {
  if (ATT || !ATQ.length) return;
  if (modalOpen()) { ATT = setTimeout(() => { ATT = null; showAch(); }, 700); return; }
  ACH.set(ATQ.shift()!);
  achAt = Date.now();
  ATT = setTimeout(() => { ACH.set(null); ATT = null; showAch(); }, 4200);
}
function achCovered() {
  const a = ACH.get();
  if (!a) return;
  if (ATT) clearTimeout(ATT);
  ATT = null; ACH.set(null);
  if (Date.now() - achAt < SEEN) ATQ.unshift(a);
  showAch();
}
/** Switching save slot drops unlocks still waiting. */
export function achToastReset() { ATQ.length = 0; }

export function AchToast() {
  return <AchToastView a={ACH.use()} />;
}
export function AchToastView({ a }: { a: AchToastItem | null }) {
  return (
    <button className="achtoast" id="achToast" data-go="achieve" hidden={!a}>
      {a ? <><span className={`medal ${a.tr}`} aria-hidden="true" /><span><small>ปลดล็อกความสำเร็จ · {a.tier} +{a.pts}</small><b>{a.t}</b></span></> : null}
    </button>
  );
}

// ---- sidebar CEO portrait ----
export function CeoPortrait() {
  const s = useGame();
  const P = s?.profile as { color?: string } | null | undefined;
  if (!P) return null;
  const tie = (P.color && legacyHelpers().color(P.color)) || 'var(--hot)';
  return <Portrait o={Object.assign({ anim: 'idle', d: '-2s' }, ceoLook(tie))} />;
}
