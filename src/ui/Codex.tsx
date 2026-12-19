// Knowledge codex: every learning card by group, locked ones as ??? (legacy renderCodex()).
import { useGame } from '../store/bridge';
import { CARDS, CARD_GROUPS } from '../content/cards';

export function Codex() {
  const s = useGame();
  if (!s) return null;
  const ids = Object.keys(CARDS), all = ids.length;
  const un = (s.unread as string[] | undefined) || [];
  const has = (k: string) => s.cards.includes(k);
  return (
    <section className="pan">
      <h2><span className="ptitle">คลังความรู้</span> <span className="note">ปลดล็อกแล้ว {s.cards.length} จาก {all} ใบ{un.length ? ` · ยังไม่ได้อ่าน ${un.length}` : ''}</span></h2>
      <div className="prog"><i style={{ width: `${s.cards.length / all * 100}%` }} /></div>
      <p className="note">ปลดล็อกการ์ดได้จากเหตุการณ์ การตัดสินใจ และการเรียนกับเมนเทอร์ที่สำนักงาน การ์ดบางใบจะเปิดเมื่อบริษัทอยู่มาหลายปี</p>
      {Object.entries(CARD_GROUPS).map(([g, gn]) => {
        const ks = ids.filter((k) => CARDS[k]!.g === g);
        return (
          <div className="cgroup" key={g}>
            <h3 style={{ marginBottom: 10 }}>{gn} <span className="note">{ks.filter(has).length}/{ks.length}</span></h3>
            <div className="cgrid">
              {ks.map((k) => has(k) ? (
                <button key={k} className={`tile${un.includes(k) ? ' newc' : ''}`} data-act="card" data-id={k}>{CARDS[k]!.t}<small>{un.includes(k) ? 'ใหม่ · ยังไม่ได้อ่าน' : 'อ่านการ์ด'}</small></button>
              ) : (
                <button key={k} className="tile" disabled>???<small>{(CARDS[k]!.lv ?? 0) > 1 ? 'เปิดได้ตั้งแต่ปีที่ ' + CARDS[k]!.lv : 'ยังไม่ปลดล็อก'}</small></button>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
