// HQ office roster (legacy renderOffice): who is doing what, and a portrait card per employee.
// React keeps each card's svg and only resets its inside when the look changes, so the
// breathing animation keeps running between renders (legacy used a signature cache for that).
import { useGame } from '../store/bridge';
import type { GameState } from '../engine/state';
import { PersonCard, pState, PST } from './Portraits';

const ORDER = ['work', 'ot', 'train', 'sales', 'idle', 'sad'];
const MAX = 8;
type P = Parameters<typeof PersonCard>[0]['p'] & { id: string };

export function Office() {
  const s = useGame();
  if (!s?.profile) return null; // no side effects; kept drawn on other views so cards are not remounted
  const T = s.team as unknown as P[], c: Record<string, number> = {};
  T.forEach((p) => { const k = pState(s as GameState, p); c[k] = (c[k] || 0) + 1; });
  const lab = ORDER.filter((k) => c[k]);
  return (
    <>
      <div className="ohead">
        <b>ทีมของคุณ</b>
        <span className="ocs">{lab.length ? lab.map((k) => <span className={`oc ${k}`} key={k}>{PST[k]![0]} {c[k]}</span>) : <span className="oc">ยังไม่มีพนักงาน</span>}</span>
        <button className="sm" data-go="team">จัดทีม</button>
      </div>
      <div className="roster">
        {T.slice(0, MAX).map((p, i) => <PersonCard key={p.id} s={s as GameState} p={p} i={i} />)}
        {T.length > MAX ? <button className="pcard more" data-go="team"><b>+{T.length - MAX}</b><span>ดูทั้งทีม</span></button> : null}
        {T.length ? null : <p className="note">จ้างพนักงานที่หน้าบุคลากร</p>}
      </div>
    </>
  );
}
