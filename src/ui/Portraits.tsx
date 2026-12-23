// Portrait components (legacy avatar / clientAv / execAv / pcard / meetScene). The SVG art comes
// from portrait.ts; React renders the <svg> element and sets its inside once per look, so the
// breathing animation keeps running while the screen re-renders.
import type { CSSProperties } from 'react';
import type { GameState } from '../engine/state';
import { avatarLook, ceoLook, clientAvLook, cLook, EXL, hsh, pLook, portraitInner, type ClientLike, type Look, type Person } from './portrait';

export function Portrait({ o }: { o: Look }) {
  const size = o.w ? { width: o.w, height: o.h } : {};
  return (
    <svg className={`por p-${o.anim || 'idle'}`} viewBox="0 0 200 240" {...size} aria-hidden="true" focusable="false"
      style={{ '--d': o.d || '0s' } as CSSProperties} dangerouslySetInnerHTML={{ __html: portraitInner(o) }} />
  );
}

export function Avatar({ p, w, h }: { p: Person; w?: number; h?: number }) {
  return <span className="av"><Portrait o={avatarLook(p, w, h)} /></span>;
}

export function ClientAvatar({ c, id, w, h }: { c: ClientLike | undefined; id: string; w?: number; h?: number }) {
  const o = clientAvLook(c, id, w, h);
  return <span className="av cl" title={o.lab}><Portrait o={o} /></span>;
}

export function ExecAvatar({ r }: { r: string }) {
  return <span className="av xp"><Portrait o={{ w: 96, h: 115, anim: r === 'CTO' ? 'talk' : 'idle', d: -(r.length * 0.4) + 's', ...(EXL[r] || {}) }} /></span>;
}

interface Emp extends Person { n: string; r: string; k: number; m: number; h?: number; as?: string; leaving?: unknown }
interface DealLike { id: string; proj?: { ot?: unknown } }

/** What an employee is doing now: work, ot, train, sales, idle, sad. */
export function pState(s: GameState, p: Emp): string {
  const d = p.as && (s.deals as unknown as DealLike[]).find((x) => x.id === p.as);
  if (p.m < 45 || p.leaving) return 'sad';
  if (p.as === 'train') return 'train';
  if (p.as === 'sales') return 'sales';
  if (d) return d.proj && d.proj.ot ? 'ot' : 'work';
  return 'idle';
}
export const PST: Record<string, [label: string, anim: string]> = {
  work: ['ทำโครงการ', 'type'], ot: ['ทำ OT', 'ot'], train: ['ฝึกทักษะ', 'read'], sales: ['ไปพบลูกค้า', 'talk'], idle: ['ว่างงาน', 'phone'], sad: ['ขวัญเสีย', 'sad'],
};

/** Office roster card with the animated portrait. */
export function PersonCard({ s, p, i }: { s: GameState; p: Emp; i: number }) {
  const st = pState(s, p), [lab, an] = PST[st]!;
  const o: Look = Object.assign({ anim: an, d: -((hsh(p.n) + i * 7) % 30) / 10 + 's', sweat: st === 'ot' }, pLook(p), st === 'sad' ? { tilt: 14, arm: '', lean: -3 } : {});
  return (
    <figure className={`pcard st-${st}`} title={`${p.n} · ${p.r}`}>
      <span className="pst">{lab}</span>
      {p.h === s.month ? <span className="pnew">ใหม่</span> : null}
      <Portrait o={o} />
      <figcaption>
        <b>{String(p.n).split(' ')[0]}</b><span>{p.r.replace(/ \(.+\)/, '')} · ทักษะ {p.k}/5</span>
        <i className="pm" style={{ '--m': p.m + '%' } as CSSProperties} role="meter" aria-valuenow={p.m} aria-valuemin={0} aria-valuemax={100} aria-label="ขวัญกำลังใจ" />
      </figcaption>
    </figure>
  );
}

/** Client meeting, visual-novel layout: the CEO on the left, the client on the right with a mood. */
export interface MeetSceneData { id: string; c: ClientLike; mood: string; tie: string }
export function MeetScene({ id, c, mood, tie }: MeetSceneData) {
  const L = cLook(c, id);
  const arm = ({ think: 'chin', cross: 'cross' } as Record<string, string>)[mood];
  const anim = ({ think: 'idle', open: 'nod', cross: 'idle', stand: 'idle' } as Record<string, string>)[mood];
  const tilt = ({ open: -4, cross: -6, think: 3 } as Record<string, number>)[mood] || 0;
  const say = ({ think: 'กำลังคิด...', open: 'ลูกค้าเปิดใจ เล่ามากขึ้น', cross: 'ลูกค้ากอดอก ยังไม่เปิดใจ', stand: 'ลูกค้ารอฟังคำถามของคุณ' } as Record<string, string>)[mood];
  return (
    <div className="vn">
      <div className="vme"><Portrait o={Object.assign({ anim: 'talk' }, ceoLook(tie), { g: 'idea' })} /><b>คุณ (CEO)</b></div>
      <div className="vcl">
        <Portrait o={Object.assign({ anim, tie: '#fff' }, L, { flip: L.flip ? 0 : 1 }, arm ? { arm } : {}, mood === 'stand' ? {} : { tilt })} />
        <b>{String(c.who).slice(0, 30)}</b><small>{L.lab}</small>
      </div>
      <span className={`mmood ${mood}`}>{say}</span>
    </div>
  );
}
