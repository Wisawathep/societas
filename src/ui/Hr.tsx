// Skills, performance and people-risk table on the team screen (legacy renderHR).
import { useGame } from '../store/bridge';
import { flightLevel, flightRisk, marketSalary, performance } from '../engine/people';
import { careerTitle } from '../engine/careers';
import { tenure } from '../engine/hr';
import { Careers } from './Careers';
import { baht } from './format';

const LV = ['', 'ต่ำ', 'กลาง', 'สูง'];

export function HrTable() {
  const s = useGame();
  if (!s?.profile) return null;
  return (
    <>
    <section className="pan">
      <h2><span className="ptitle">ทักษะ ผลงาน และความเสี่ยงด้านคน</span></h2>
      <div className="scroll"><table className="fin"><tbody>
        <tr><td>พนักงาน</td><td>ทักษะ</td><td>ประสบการณ์</td><td>ขวัญ</td><td>เงินเดือน / ตลาด</td><td>ผลงาน</td><td>เสี่ยงลาออก</td></tr>
        {s.team.map((p) => {
          const ms = marketSalary(p, s.month), f = flightLevel(flightRisk(s, p)), pf = performance(p);
          const oo = p.oo as number | undefined, ooOpen = p.ooOpen as number | undefined, ten = tenure(s, p);
          const known = (oo ?? -9) >= s.month - 3;
          return (
            <tr key={p.id}>
              <td><b>{p.n}</b><br /><span className="note">{p.r}{careerTitle(p) ? ` · ${careerTitle(p)}` : ''} · อายุงาน {ten} ด.{ten < 4 ? ' · ทดลองงาน' : ''}</span><br /><button className="sm" data-act="oneone" data-id={p.id} disabled={oo === s.month && ooOpen !== s.month}>{ooOpen === s.month ? 'คุยต่อ' : 'คุย 1:1 (1)'}</button></td>
              <td aria-label={`ทักษะ ${p.k} จาก 5`}>{'■'.repeat(p.k)}{'□'.repeat(5 - p.k)}</td>
              <td>{p.k >= 5 ? 'สูงสุดแล้ว' : `${Math.floor((p.xp as number) || 0)}/10`}</td>
              <td className={p.m < 45 ? 'bad' : p.m < 60 ? 'warn' : 'ok'}>{Math.round(p.m)}</td>
              <td className={p.s < ms * 0.9 ? 'warn' : ''}>{baht(p.s)}<br /><span className="note">ตลาด ≈ {baht(ms)}</span></td>
              <td>{pf >= 75 ? 'A' : pf >= 55 ? 'B' : 'C'} <span className="note">{pf}</span></td>
              <td>{known ? <b className={f >= 3 ? 'bad' : f >= 2 ? 'warn' : 'ok'}>{LV[f]}</b> : <span className="note">? ต้องคุยก่อน</span>}</td>
            </tr>
          );
        })}
      </tbody></table></div>
      <p className="note">ผลงาน = ทักษะ 60% + สัดส่วนเวลาที่อยู่ในงานที่เก็บเงินได้ 25% + ความตั้งใจ 15% · ความเสี่ยงลาออกรู้ได้จากการคุยตัวต่อตัวเท่านั้น (ข้อมูลใช้ได้ 3 เดือน) · ประสบการณ์ครบ 10 เดือนในงานจริง ทักษะ +1</p>
      <div className="acts">
        <button className="sm" data-act="card" data-id="oneonone">หลักคิด 1:1</button>
        <button className="sm" data-act="card" data-id="turnover">ต้นทุนการลาออก</button>
        <button className="sm" data-act="card" data-id="sbi">Feedback แบบ SBI</button>
      </div>
    </section>
    <Careers />
    </>
  );
}
