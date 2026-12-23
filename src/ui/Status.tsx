// CEO time points panel and the game-over bar on HQ (were innerHTML in legacy render()).
import { useGame } from '../store/bridge';
import { CFG } from '../engine/config';
import { gameLength } from '../engine/calendar';
import { activeDeals, costPerPoint, teamV } from '../engine/projects';
import { baht } from './format';

/** Time points left this month, team capacity and cost per work point. */
export function TimePoints() {
  const s = useGame();
  if (!s) return null;
  const act = activeDeals(s);
  const busy = s.team.filter((p) => act.some((d) => d.id === p.as)).length;
  return (
    <>
      <div className="apbox">{Array.from({ length: CFG.AP }, (_, i) => <i key={i} className={i < s.ap ? '' : 'used'} />)}</div>
      <div className="note">เหลือ {s.ap} แต้ม · กำลังทีมรวม {teamV(s).toFixed(1)} แต้มงาน/เดือน · ลงโครงการอยู่ {busy}/{s.team.length} คน · ต้นทุนต่อแต้มงาน ≈ {baht(costPerPoint(s))}</div>
    </>
  );
}

/** Shown when the game has ended (legacy keeps toggling the bar's `hidden`). */
export function OverBar() {
  const s = useGame();
  if (!s?.over) return null;
  const broke = !!s.broke || s.cash < 0;
  return (
    <>
      <b>{broke ? 'เกมจบ: เงินสดติดลบ จ่ายเงินเดือนไม่ได้' : `ครบ ${gameLength(s.profile?.len, CFG.MONTHS)} เดือนแล้ว`}</b>
      <span>{broke ? 'ดูว่าเงินหายไปไหน และมีอะไรเตือนไว้ก่อนบ้าง' : 'ดูสรุปผลงานและความสำเร็จได้ที่หน้าบริษัท'}</span>
      <button data-go="company">{broke ? 'ดูสรุปจบเกม' : 'ดูโปรไฟล์บริษัท'}</button>
      {broke ? null : <button data-act="extend">เล่นต่อแบบไม่จำกัด</button>}
      <button data-act="newgame">ก่อตั้งบริษัทใหม่</button>
    </>
  );
}
