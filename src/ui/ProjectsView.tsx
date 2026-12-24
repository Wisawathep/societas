// Projects screen (legacy renderProjects): capacity overview, one card per active project and
// the last delivered projects.
import { legacyHelpers, useGame } from '../store/bridge';
import { mLab } from '../engine/calendar';
import { baht } from './format';
import { LibraryPanel } from './LibraryPanel';
import { ProjectCard, type CardDeal } from './ProjectCard';

interface Proj { effort: number; done: number; q: number }
interface Deal { id: string; stage: string; proj?: Proj; doneM?: number; termd?: number; crs?: unknown[] }

export function ProjectsView() {
  const s = useGame();
  const H = legacyHelpers();
  if (!s?.profile || H.view() !== 'projects') return null;
  const A = (s.deals as unknown as Deal[]).filter((d) => d.stage === 'won' && d.proj && H.client(d.id));
  const act = A.filter((d) => d.proj!.done < d.proj!.effort), done = A.filter((d) => d.proj!.done >= d.proj!.effort).slice(-5);
  const free = (s.team as { as?: string }[]).filter((p) => !p.as);
  return (
    <>
      <section className="pan">
        <h2><span className="ptitle">ภาพรวมกำลังคน</span></h2>
        <div className="kv">
          <div><span>โครงการที่ทำอยู่</span><b>{act.length}</b></div>
          <div><span>กำลังทีมรวม</span><b>{H.teamV().toFixed(1)} แต้ม/ด.</b></div>
          <div><span>งานค้างทั้งหมด</span><b>{Math.round(act.reduce((a, d) => { const p = H.viewP(d) as Proj; return a + p.effort - p.done; }, 0))} แต้ม</b></div>
          <div><span>คนว่าง</span><b className={free.length && act.length ? 'warn' : ''}>{free.length}</b></div>
          <div><span>งาน MA/รับประกัน</span><b>{((s.ma as unknown[]) || []).length} ระบบ</b></div>
          <div><span>ต้นทุนต่อแต้มงาน</span><b>{baht(H.costPt())}</b></div>
        </div>
        <p className="note">1 แต้มงาน ≈ 5 Man-day · ความเร็วจริงขึ้นกับคนที่จัดลง ทักษะ ขวัญกำลังใจ และตำแหน่งที่ช่วยกัน (Senior สอน Junior, SA ออกแบบ, PM ประสานงาน)</p>
        <div className="acts">
          <button className="sm" data-act="card" data-id="evm">หลักคิด SPI</button>
          <button className="sm" data-act="card" data-id="scope">Scope Change</button>
          <button className="sm" data-act="card" data-id="uat">UAT</button>
          <button className="sm" data-act="card" data-id="riskqc">ตรวจตามความเสี่ยง</button>
          <button className="sm" data-act="card" data-id="aireview">AI กับการตรวจ</button>
        </div>
      </section>
      {act.length ? act.map((d) => <ProjectCard key={d.id} d={d as unknown as CardDeal} />) : <section className="pan"><p className="note">ยังไม่มีโครงการที่กำลังทำ ไปหน้าขายและลูกค้าเพื่อปิดดีล</p></section>}
      <LibraryPanel />
      {done.length ? (
        <section className="pan">
          <h2><span className="ptitle">{done.some((d) => d.termd) ? 'ส่งมอบหรือยุติแล้ว' : 'ส่งมอบแล้ว'}</span></h2>
          <table><tbody>
            <tr><td>โครงการ</td><td>ส่งมอบ</td><td>คุณภาพ</td><td>Change Request</td></tr>
            {done.map((d, i) => <tr key={i}><td>{H.projName(d.id)}</td><td>{d.doneM ? mLab(d.doneM) : d.termd ? <span className="bad">ยุติสัญญา</span> : '-'}</td><td>{Math.round(d.proj!.q)}</td><td>{(d.crs || []).length}</td></tr>)}
          </tbody></table>
        </section>
      ) : null}
    </>
  );
}
