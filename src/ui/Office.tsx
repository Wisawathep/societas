// HQ office roster (legacy renderOffice): who is doing what, and a portrait card per employee.
// Cards are legacy pcard() HTML; React only rewrites a card when its HTML changes, so the
// breathing animation keeps running between renders (legacy used a signature cache for that).
import { legacyHelpers, useGame } from '../store/bridge';
import { Html } from './Html';

const ORDER = ['work', 'ot', 'train', 'sales', 'idle', 'sad'];
const MAX = 8;
interface P { id: string }

export function Office() {
  const s = useGame();
  const H = legacyHelpers();
  if (!s?.profile) return null; // no side effects; kept drawn on other views so cards are not remounted
  const T = s.team as unknown as P[], c: Record<string, number> = {};
  T.forEach((p) => { const k = H.pState(p); c[k] = (c[k] || 0) + 1; });
  const lab = ORDER.filter((k) => c[k]);
  return (
    <>
      <div className="ohead">
        <b>ทีมของคุณ</b>
        <span className="ocs">{lab.length ? lab.map((k) => <span className={`oc ${k}`} key={k}>{H.pstLabel(k)} {c[k]}</span>) : <span className="oc">ยังไม่มีพนักงาน</span>}</span>
        <button className="sm" data-go="team">จัดทีม</button>
      </div>
      <div className="roster">
        {T.slice(0, MAX).map((p, i) => <Html key={p.id} html={H.pcard(p, i)} />)}
        {T.length > MAX ? <button className="pcard more" data-go="team"><b>+{T.length - MAX}</b><span>ดูทั้งทีม</span></button> : null}
        {T.length ? null : <p className="note">จ้างพนักงานที่หน้าบุคลากร</p>}
      </div>
    </>
  );
}
