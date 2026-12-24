// The company's code library on the projects screen: what it saves, how old it is, who looks after it.
// Rules: src/engine/library.ts.
import { legacyHelpers, useGame } from '../store/bridge';
import { LIB, libCondition, libCount, libFactor, libOwner, libStale, retireLib, setLibOwner } from '../engine/library';
import { WORK } from '../engine/work';

export function LibraryPanel() {
  const s = useGame()!;
  const H = legacyHelpers(), rows = Object.entries(WORK.segments).filter(([k]) => libCount(s, k) > 0), own = libOwner(s);
  if (!rows.length) return null;
  return (
    <section className="pan" id="libpan">
      <h2><span className="ptitle">คลังงานใช้ซ้ำ</span></h2>
      <p className="note">โมดูลที่บริษัทเก็บสิทธิ์ไว้ ช่วยลดงานของโครงการใหม่ในกลุ่มลูกค้าเดียวกัน ถ้าไม่มีคนดูแล ความใหม่ลดเดือนละ {LIB.age} ต่ำกว่า {LIB.stale} จะกลายเป็นภาระ</p>
      <table><tbody>
        <tr><td>กลุ่ม</td><td>โมดูล</td><td>ความใหม่</td><td>ผลกับโครงการใหม่</td><td></td></tr>
        {rows.map(([k, name]) => {
          const q = Math.round(libCondition(s, k)), stale = libStale(s, k);
          return (
            <tr key={k}>
              <td>{name}</td><td>{libCount(s, k)}</td><td><b className={stale ? 'bad' : q < 70 ? 'warn' : 'ok'}>{q}/100</b></td>
              <td>{stale ? <span className="bad">ไม่ช่วยลดงาน และได้บั๊กเก่าติดไป</span> : `งานลดลง ${Math.round((1 - libFactor(s, k)) * 100)}%`}</td>
              <td><button className="sm" disabled={!!s.over} onClick={() => { retireLib(s, k); H.commit(`เลิกใช้คลังงานใช้ซ้ำ: ${name}`, 'reuse'); }}>เลิกใช้</button></td>
            </tr>
          );
        })}
      </tbody></table>
      <div className="wcrow">
        <label htmlFor="libown">คนดูแลคลัง</label>
        <select id="libown" value={own?.id ?? ''} disabled={!!s.over} onChange={(e) => {
          setLibOwner(s, e.target.value);
          const p = libOwner(s);
          H.commit(p ? `มอบหมาย ${p.n} ดูแลคลังงานใช้ซ้ำ` : 'คลังงานใช้ซ้ำไม่มีคนดูแล', 'reuse');
        }}>
          <option value="">ไม่มีคนดูแล</option>
          {s.team.map((p) => <option key={p.id} value={p.id}>{p.n} · {p.r} · ทักษะ {p.k} (ใหม่ขึ้นเดือนละ {LIB.care * p.k})</option>)}
        </select>
        <span className="note">ใช้เวลา {Math.round(LIB.time * 100)}% ของคนนั้น</span>
      </div>
    </section>
  );
}
