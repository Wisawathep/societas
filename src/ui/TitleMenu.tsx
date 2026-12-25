// Title screen menu (legacy renderTitle): continue (from a save slot or the current game),
// new company, Side Story, how to play, codex.
import { legacyHelpers, useGame } from '../store/bridge';
import { mLab } from '../engine/calendar';
import { baht } from './format';

export function TitleMenu() {
  const s = useGame();
  if (!s) return null;
  const H = legacyHelpers(), T = H.titleInfo();
  const P = s.profile as { name: string } | null, month = s.month as number;
  const where = P ? `${P.name} · ${mLab(Math.min(month, T.len || month))} · เงินสด ${baht(s.cash as number)}` : '';
  const cards = (s.cards as unknown[]).length;
  // until the save slots are read, starting or continuing could write over a save (review bugs #6)
  if (!T.booted) return <button disabled>กำลังโหลดเซฟ...<span>รอสักครู่ ระบบกำลังอ่านสล็อตเซฟ</span></button>;
  return (
    <>
      {T.unread ? <button data-act="slotretry">โหลดเซฟอีกครั้ง<span>อ่านเซฟไม่สำเร็จ {T.unread} ช่อง เกมจะไม่เขียนทับช่องที่ยังอ่านไม่ได้</span></button> : null}
      {T.db && (P || T.slots) ? (
        <button data-act="slots">เล่นต่อ<span>{P ? where + ' · ' : ''}เลือกจากสล็อตเซฟ {T.slots}/{T.nSlot} ช่อง</span></button>
      ) : P ? (
        <button data-go={s.over ? 'company' : 'hq'}>{s.over ? 'ดูผลบริษัท' : 'เล่นต่อ'}<span>{where}</span></button>
      ) : null}
      <button data-act="newgame">{P ? 'ก่อตั้งบริษัทใหม่' : 'เริ่มเกม'}<span>{P ? T.slots >= T.nSlot ? 'ครบทุกช่องแล้ว ต้องเลือกช่องที่จะเขียนทับ' : 'เลือกช่องว่างเพื่อเก็บบริษัทเดิมไว้' : 'ตั้งชื่อ เลือกเงินทุน และทีมแรก'}</span></button>
      <button data-ss="open">Side Story<span>8 ตำแหน่ง เล่นแยกจากเกม CEO ไม่มีผลต่อกัน</span></button>
      <button data-act="howto">วิธีเล่น<span>อ่าน 1 นาทีก่อนเริ่ม</span></button>
      <button data-go="codex">คลังความรู้<span>ปลดล็อกแล้ว {cards}/{T.nCards} ใบ</span></button>
    </>
  );
}
