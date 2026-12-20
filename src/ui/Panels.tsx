// Small panels shared by several screens, formerly legacy HTML helpers: the 6-month cash-flow
// forecast table (fcHTML), the CEO competency bars (compHTML) and the monthly directives
// (dirHTML). Directive buttons keep data-act="dir" for the legacy click handler.
import { legacyHelpers } from '../store/bridge';
import { baht } from './format';

/** Cash-flow forecast for the next 6 months (legacy fcHTML). */
export function ForecastTable() {
  const F = legacyHelpers().forecast();
  const neg = F.find((r) => r.end < 0), mx = Math.max(1, ...F.map((r) => Math.abs(r.end)));
  return (
    <>
      <div className="scroll">
        <table className="fct"><tbody>
          <tr><td>เดือน</td><td>เงินเข้าที่แน่นอน</td><td>เงินเข้าที่คาดการณ์*</td><td>เงินออก</td><td>เงินสดปลายเดือน</td></tr>
          {F.map((r, i) => (
            <tr key={i}>
              <td>{r.m}</td><td>{baht(r.rin)}</td><td>{baht(r.ein)}</td><td>{baht(-r.out)}</td>
              <td className={r.end < 0 ? 'bad' : ''}><b>{baht(r.end)}</b><div className="bar"><i style={{ width: `${(Math.abs(r.end) / mx) * 100}%`, background: r.end < 0 ? 'var(--red)' : 'var(--grn)' }} /></div></td>
            </tr>
          ))}
        </tbody></table>
      </div>
      <p className="note">* คาดการณ์จากความเร็วทีมตอนนี้ว่าจะส่งงวดได้เมื่อไหร่ บวกเวลาตรวจรับและจ่ายเงิน ถ้าตรวจรับไม่ผ่านหรือลูกค้าจ่ายช้า เงินจะเลื่อน · ยังไม่รวมงานใหม่ที่ยังไม่ได้เซ็น</p>
      {neg ? <p className="bad"><b>คาดว่าเงินสดจะติดลบในเดือน {neg.m}</b> ถ้าไม่มีเงินเข้าเพิ่มหรือลดค่าใช้จ่าย</p> : <p className="ok">6 เดือนข้างหน้าเงินสดไม่ติดลบตามสมมติฐานนี้</p>}
    </>
  );
}

/** Eight CEO competencies scored on decision process (legacy compHTML). */
export function CompetencyBars() {
  return (
    <>
      {legacyHelpers().competencies().map(([k, t, v]) => (
        <div key={k} className="rbar">
          <span>{t}</span>
          <i style={{ width: `${v || 0}%`, background: v == null ? '#444' : v < 50 ? 'var(--red)' : v < 70 ? 'var(--yel)' : 'var(--grn)' }} />
          <span>{v == null ? '-' : v}</span>
        </div>
      ))}
      <p className="note">คะแนนมาจากกระบวนการตัดสินใจ ไม่ใช่ว่าได้งานหรือกำไรหรือไม่</p>
    </>
  );
}

const DIR_ROLES = ['CFO', 'COO', 'CTO', 'Sales', 'HR'];

/** Up to two executive directives per month (legacy dirHTML). */
export function Directives() {
  const { dirs, sel } = legacyHelpers().directives();
  return (
    <section className="pan">
      <h2><span className="ptitle">สั่งการเดือนนี้</span> <span className="note">เลือกได้ 2 ข้อ · ไม่ใช้แต้ม · มีผลตอนจบเดือน</span></h2>
      <p className="note">ทุกคำสั่งมีผลที่ตั้งใจและผลข้างเคียง ลองคิดต่อว่า "แล้วจากนั้นจะเกิดอะไร"</p>
      <div className="grid2">
        {DIR_ROLES.map((r) => (
          <div key={r}>
            <h3 style={{ marginTop: 10 }}>{r}</h3>
            {Object.entries(dirs).filter(([, x]) => x[0] === r).map(([k, x]) => (
              <button key={k} className={`opt ${sel.includes(k) ? 'on' : ''}`} data-act="dir" data-id={k} aria-pressed={sel.includes(k)}>
                <b>{sel.includes(k) ? '✓ ' : ''}{x[1]}</b><span className="hint">{x[2]}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
      <p className="note">เลือกแล้ว {sel.length}/2</p>
    </section>
  );
}
