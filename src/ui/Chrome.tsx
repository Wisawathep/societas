// App chrome: the CEO status bar in the sidebar (legacy sbarRender text parts) and the mail
// popover under the envelope icon (legacy renderMailPop). The CEO portrait and the time-point
// "bump" animation stay in legacy sbarRender because they are imperative DOM effects.
import { legacyHelpers, useGame } from '../store/bridge';
import { cal, yr } from '../engine/calendar';
import { CFG } from '../engine/config';
import { MTAG } from './Docs';

const THF = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

const useCo = () => { const s = useGame(); return s?.profile ? s : null; };

export function SbCompany() { const s = useCo(); return s ? <>{(s.profile as { name?: string }).name || ''}</> : null; }
/** The month on the CEO bar: after the game ends the last month played, not the next one (review flows #16). */
const shownMonth = (s: { month: unknown; over?: unknown }) => Math.max(1, (s.month as number) - (s.over ? 1 : 0));
export function SbYearMonth() { const s = useCo(); return s ? <>ปีที่ {yr(shownMonth(s))} เดือนที่ {cal(shownMonth(s))}</> : null; }
export function SbMonth() { const s = useCo(); return s ? <>{THF[cal(shownMonth(s)) - 1]}</> : null; }
export function SbPips() {
  const s = useCo();
  if (!s || s.over) return null;
  const ap = s.ap as number, mx = Math.max(CFG.AP, ap);
  return <>{Array.from({ length: mx }, (_, i) => <i key={i} className={i < ap ? '' : 'used'} />)}</>;
}
export function SbApN() { const s = useCo(); return s && !s.over ? <>{s.ap as number}/{CFG.AP}</> : null; }
export function SbProgress() {
  const s = useCo();
  if (!s) return null;
  const L = legacyHelpers().titleInfo().len;
  return <>{s.over ? 'จบเกมแล้ว' : L ? `ผ่านไป ${s.month as number} จาก ${L} เดือน` : ''}</>;
}

interface Mail { id: string; read?: boolean; need?: boolean; done?: boolean; tag: string; subj: string; from: string; m: number }

export function MailPop() {
  const s = useGame();
  if (!s) return null;
  const M = (s.mail as unknown as Mail[]) || [], rk = (x: Mail) => (x.need && !x.done ? 0 : x.read ? 2 : 1);
  const L = M.map((x, i) => [x, i] as const).sort((a, b) => rk(a[0]) - rk(b[0]) || a[1] - b[1]).slice(0, 6).map((a) => a[0]);
  const un = M.filter((x) => !x.read).length, nd = M.filter((x) => x.need && !x.done).length;
  return (
    <>
      <div className="mph"><b>อีเมล</b><span className="note">{un} ยังไม่อ่าน · {nd} รอตัดสินใจ</span></div>
      <div className="mlist">
        {L.length ? L.map((x) => (
          <button key={x.id} className={`mrow${x.read ? '' : ' unread'}`} data-act="mopen" data-id={x.id}>
            <span className="mtag">{MTAG[x.tag] || x.tag}</span><b>{x.subj}</b>
            <span className="note">{x.from} · เดือน {x.m}{x.need && !x.done ? <span className="need">รอตัดสินใจ</span> : null}</span>
          </button>
        )) : <p className="note">ยังไม่มีอีเมล</p>}
      </div>
      <div className="acts">
        <button className="sm pri" data-go="inbox">เปิดกล่องอีเมลทั้งหมด</button>
        {un ? <button className="sm" data-act="mallread">อ่านทั้งหมดแล้ว</button> : null}
      </div>
    </>
  );
}

/** Unread count on the envelope (called from legacy render(), after the open mail is marked read: review U17). */
export function mailBadge(s: { mail?: unknown }) {
  const n = ((s.mail as Mail[] | undefined) || []).filter((x) => !x.read).length;
  const b = document.getElementById('nMail');
  if (b) b.textContent = n ? String(n) : '';
  document.getElementById('bMail')?.setAttribute('aria-label', 'อีเมล' + (n ? ` ${n} ฉบับยังไม่อ่าน` : ''));
}
