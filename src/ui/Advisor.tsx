// Mentor chat (legacy advFab / renderAdvChat / openAdv / closeAdv): คุณอรุณี, the advisor and the
// monthly mentor in one character, opened from a floating button. The tips (legacy advise), the
// monthly lesson (legacy mentor) and the AI answer (legacy askAdvisor) stay legacy for now; they
// change the state and publish, and this chat redraws from it.
import { Fragment, useEffect, useLayoutEffect, useRef, useSyncExternalStore, type FormEvent } from 'react';
import { legacyHelpers, useGame } from '../store/bridge';
import { mLab } from '../engine/calendar';
import { CARDS } from '../content/cards';
import LOOKS from '../content/portraits.json';
import { Portrait } from './Portraits';
import type { Look } from './portrait';

const MENTOR = LOOKS.mentor as Look;
const RISK: Record<string, string> = { ต่ำ: 'lo', กลาง: 'md', สูง: 'hi' };
const QUICK = ['เดือนนี้ควรโฟกัสอะไร', 'เงินสดของเราพอไหม', 'ควรจ้างคนเพิ่มไหม'];

export type Tip = [level: number, title: string, why: string, card: string];
export interface AdvMsg { m: number; r: 'me' | 'her'; t: string; k?: string; ai?: number; opts?: { name?: string; risk?: string; why?: string }[]; pick?: string; cards?: string[] }

// ---- open / busy state ----
let open = false, busy = false, force = 0;
const subs = new Set<() => void>();
const emit = () => { force++; subs.forEach((f) => f()); };
const useAdv = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => force);
export const advIsOpen = () => open;
export function advOpen() { open = true; emit(); }
export function advClose() { if (!open) return; open = false; emit(); queueMicrotask(() => { const f = document.getElementById('advFab'); if (f && !f.hidden) f.focus(); }); }
/** The AI is typing (legacy ADVBUSY). */
export function advBusy(b: boolean) { busy = b; emit(); }
export const advIsBusy = () => busy;

function Msg({ x }: { x: AdvMsg }) {
  if (x.r === 'me') return <div className="advm me"><p>{x.t}</p></div>;
  const card = x.k ? CARDS[x.k] : undefined;
  return (
    <div className="advm her">
      <p>{x.t}</p>
      {card ? <>
        <div className="advcard"><small>บทเรียนเดือนนี้</small><b>{card.t}</b><span>{String(card.use || '')}</span><button className="sm" data-act="card" data-id={x.k}>อ่านการ์ดเต็ม</button></div>
        <p className="note">ลองคิดต่อ: เรื่องนี้ใช้กับบริษัทของคุณเดือนนี้ได้ตรงไหน</p>
      </> : null}
      {Array.isArray(x.opts) && x.opts.length ? x.opts.map((o, i) => (
        <p className="advopt" key={i}>• <b>{o.name || ''}</b> <span className={`risk ${RISK[o.risk!] || 'md'}`}>ความเสี่ยง{o.risk || 'กลาง'}</span><br /><span className="note">{o.why || ''}</span></p>
      )) : null}
      {x.pick ? <p><b>ถ้าเป็นฉัน:</b> {x.pick}</p> : null}
      {Array.isArray(x.cards) && x.cards.length ? <div className="advbtns">{x.cards.filter((k) => CARDS[k]).map((k) => <button key={k} className="sm" data-act="card" data-id={k}>{CARDS[k]!.t}</button>)}</div> : null}
      {x.ai ? <p className="note">คำแนะนำจาก AI อิงข้อมูลบริษัทและกติกาในเกม ตรวจสอบกับผู้เชี่ยวชาญก่อนใช้กับธุรกิจจริง</p> : null}
    </div>
  );
}

export function TipList({ tips }: { tips: Tip[] }) {
  return <>{tips.map(([l, t, w, c], i) => (
    <div className={`advtip l${l}`} key={i}><b>{t}</b><span>{w}</span>{c && CARDS[c] ? <button className="sm" data-act="card" data-id={c}>หลักคิด</button> : null}</div>
  ))}</>;
}

/** The messages: earlier months with day headers, this month's tips, this month's talk. */
export function ChatBody({ L, month, mode, tips, busy }: { L: AdvMsg[]; month: number; mode: string; tips: Tip[]; busy: boolean }) {
  const old = L.filter((m) => m.m < month), now = L.filter((m) => m.m === month);
  let lm: number | null = null;
  return (
    <>
      {old.map((m, i) => {
        const day = m.m !== lm ? <p className="advday">{mLab(m.m)}</p> : null;
        lm = m.m;
        return <Fragment key={i}>{day}<Msg x={m} /></Fragment>;
      })}
      <p className="advday">{mLab(month)} · เดือนนี้</p>
      {mode === 'blind' ? <div className="advm her"><p>โหมด Blind CEO: ฉันจะไม่เตือนหรือตอบคำถามล่วงหน้า คุณต้องตัดสินใจเอง แต่ยังมาเรียนกับฉันได้เดือนละครั้งนะ</p></div>
        : tips.length ? <div className="advm her"><p>เรื่องที่ฉันว่าควรคิดเดือนนี้{mode === 'real' ? ' (โหมด Realistic ฉันบอกเฉพาะเรื่องใหญ่)' : ''}</p><TipList tips={tips} /></div>
          : <div className="advm her"><p>เดือนนี้ยังไม่เห็นเรื่องเร่งด่วน มีอะไรอยากปรึกษาก็พิมพ์มาได้เลย</p></div>}
      {now.map((m, i) => <Msg key={'n' + i} x={m} />)}
      {busy ? <div className="advm her typing" aria-label="กำลังพิมพ์"><i /><i /><i /></div> : null}
    </>
  );
}

export function Advisor() {
  useAdv();
  const s = useGame(), H = legacyHelpers();
  const box = useRef<HTMLDivElement>(null), q = useRef<HTMLInputElement>(null), x = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false), near = useRef(true), lastLen = useRef(0);
  const on = !!s?.profile;
  const mode = on ? H.mode() : 'guided', bl = mode === 'blind';
  const tips: Tip[] = on && !bl ? (mode === 'real' ? H.advTips().filter((t) => t[0] >= 3) : H.advTips()) : [];
  const L = ((s?.advLog as AdvMsg[] | undefined) || []), month = (s?.month as number) || 1;
  const n = s && s.advSeen === month ? 0 : tips.length;
  const shown = on && open;
  const ai = on && H.ai(), can = !bl && ai && !busy, mDone = s?.mentorM === month || !!s?.over;

  // open at the start of the latest message (the tips come most urgent first: review U18); then stay
  // at the bottom when a message arrives or when the reader is near the bottom
  useLayoutEffect(() => {
    const b = box.current;
    if (!b || !shown) { wasOpen.current = shown; return; }
    const opened = !wasOpen.current, grew = L.length !== lastLen.current;
    if (opened) {
      const last = b.querySelector<HTMLElement>('.advm:last-of-type:not(.typing)') || (b.lastElementChild as HTMLElement | null);
      if (last) b.scrollTop += last.getBoundingClientRect().top - b.getBoundingClientRect().top - 12;
    } else if (grew || near.current) b.scrollTop = b.scrollHeight;
    if (opened) { if (matchMedia('(min-width:561px)').matches && q.current && !q.current.disabled) q.current.focus(); else x.current?.focus(); }
    wasOpen.current = shown; lastLen.current = L.length;
  });
  useLayoutEffect(() => { if (on || !open) return; open = false; emit(); }, [on]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && open && !e.defaultPrevented && !document.getElementById('modal')?.classList.contains('open')) advClose(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, []);

  const toggle = () => (open ? advClose() : H.advOpen());
  const submit = (e: FormEvent) => { e.preventDefault(); const v = q.current!.value.trim(); if (!v) return; q.current!.value = ''; void H.askAdvisor(v); };
  return (
    <>
      <button className={`advfab${n && !open ? ' ping' : ''}`} id="advFab" aria-label={'แชทกับเมนเทอร์' + (n ? ` มี ${n} เรื่องที่ควรคิดเดือนนี้` : '')} aria-controls="advChat" aria-expanded={shown} hidden={!on} onClick={toggle}>
        <span className="advfp" aria-hidden="true"><Portrait o={Object.assign({ anim: 'idle', d: '-1.3s' }, MENTOR)} /></span>
        <span className="advnb" id="advNb" hidden={!n}>{n || ''}</span>
      </button>
      <section className="advchat" id="advChat" role="dialog" aria-label="แชทกับเมนเทอร์" hidden={!shown}>
        <header className="advh">
          <div className="advhp" aria-hidden="true"><Portrait o={Object.assign({ anim: 'idle' }, MENTOR)} /></div>
          <div><b>คุณอรุณี</b><small>เมนเทอร์และที่ปรึกษาของคุณ · อดีต CEO Software House 15 ปี (ตัวละครสมมติ)</small></div>
          <button className="mx" id="advX" ref={x} aria-label="ปิดแชท" title="ปิด (Esc)" onClick={advClose}>✕</button>
        </header>
        <div className="advmsgs" id="advMsgs" aria-live="polite" ref={box} onScroll={(e) => { const b = e.currentTarget; near.current = b.scrollHeight - b.scrollTop - b.clientHeight < 80; }}>
          {shown ? <ChatBody L={L} month={month} mode={mode} tips={tips} busy={busy} /> : null}
        </div>
        <div className="advchips" id="advChips">
          {shown ? <>
            <button className="sm" data-act="advmentor" disabled={mDone || (s!.ap as number) < 1} onClick={() => H.mentor()}>{mDone ? 'เดือนนี้เรียนแล้ว' : 'ขอบทเรียนเดือนนี้ (1 แต้ม)'}</button>
            {can ? QUICK.map((t) => <button key={t} className="sm" data-act="advq" data-v={t} onClick={() => void H.askAdvisor(t)}>{t}</button>) : null}
          </> : null}
        </div>
        <form className="advin" id="advForm" onSubmit={submit}>
          <input id="advQ" ref={q} autoComplete="off" aria-label="พิมพ์คำถามถึงเมนเทอร์" disabled={!can}
            placeholder={bl ? 'โหมด Blind ถามที่ปรึกษาไม่ได้' : !ai ? 'ถามได้เมื่อเปิดเกมใน claude.ai' : busy ? 'กำลังพิมพ์ตอบ...' : 'พิมพ์คำถาม เช่น ควรรับงานโรงงานไหม'} />
          <button className="pri" id="advSend" disabled={!can}>ส่ง</button>
        </form>
      </section>
    </>
  );
}
