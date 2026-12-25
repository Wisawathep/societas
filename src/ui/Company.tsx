// Company profile screen (legacy renderCompany) and the role summary on the team screen
// (legacy renderRoles). Reputation, competency and achievement cards are still legacy HTML.
import { CompetencyBars } from './Panels';
import { legacyHelpers, useGame } from '../store/bridge';
import { CFG } from '../engine/config';
import { gameLength } from '../engine/calendar';
import { portfolioCount, repOverall } from '../engine/reputation';
import { CARDS } from '../content/cards';
import { Reputation } from './Reputation';
import { ClientAvatar } from './Portraits';
import { AchCard } from './Achievements';
import { GameOver } from './GameOver';
import { baht, share } from './format';
import rolesJson from '../content/legacy/ROLES.json';
import ceoJson from '../content/legacy/CEO_BG.json';
import fundJson from '../content/legacy/FUND.json';
import officeJson from '../content/legacy/OFFICE.json';

type Labels = Record<string, { t: string }>;
const ROLES = rolesJson as { r: string; x: string }[];
const RANKS: [number, string][] = [[0, 'บริษัทเปิดใหม่'], [45, 'Software House ที่เริ่มมีชื่อ'], [60, 'ผู้รับจ้างที่ลูกค้าไว้ใจ'], [75, 'Software House แถวหน้า']];
const STAGE: Record<string, string> = { qual: 'Qualified', lead: 'ติดต่อมา', met: 'ประชุมแล้ว', proposed: 'รอคำตอบ', won: 'ลูกค้าของเรา', lost: 'ไม่ได้งาน', tor: 'ประกาศ TOR', prep: 'อ่าน TOR แล้ว', bid: 'ยื่นซองแล้ว' };

/* eslint-disable @typescript-eslint/no-explicit-any */
export function Company() {
  const s = useGame();
  const H = legacyHelpers();
  const P = s?.profile as any;
  // reading reputation initialises its state (repInit), so draw only while the screen is shown, as legacy did
  if (!s || !P || H.view() !== 'company') return null;
  const rank = RANKS.filter((r) => repOverall(s) >= r[0]).pop()![1];
  const deals = s.deals as any[];
  const won = deals.filter((d) => d.stage === 'won').length, lost = deals.filter((d) => d.stage === 'lost' && !d.nogo).length;
  const roles = ROLES.map((r) => [r.r, s.team.filter((p) => p.r === r.r).length] as const).filter((x) => x[1]);
  const ach = (s.ach as Record<string, number> | undefined) || {};
  const got = H.achs().filter((a) => ach[a.id]).sort((x, y) => ach[y.id]! - ach[x.id]!).slice(0, 4);
  const profit = s.fin.rev - s.fin.cost;
  return (
    <>
      {s.over && (s.broke || s.cash < 0) ? <GameOver s={s} /> : null}
      <div className="hero">
        <section className="pan">
          <h2><span className="ptitle">โปรไฟล์บริษัท</span></h2>
          <h1 style={{ boxShadow: `8px 8px 0 ${H.color(P.color)}` }}>{P.name}</h1><br /><span className="rank">{rank}</span>
          <table style={{ marginTop: 10 }}><tbody>
            <tr><td>CEO</td><td>{(ceoJson as Labels)[P.ceo]!.t}</td></tr>
            <tr><td>กลุ่มลูกค้าที่เน้น</td><td>{H.focus(P.focus).t}</td></tr>
            <tr><td>เงินทุนเริ่มต้น</td><td>{(fundJson as Labels)[P.fund]!.t}</td></tr>
            <tr><td>ที่ทำงาน</td><td>{(officeJson as Labels)[P.office]!.t}</td></tr>
            <tr><td>คุณถือหุ้น</td><td>{share(1 - s.equity)}</td></tr>
            <tr><td>หนังสือรับรองผลงาน</td><td>{portfolioCount(s)} ฉบับ</td></tr>
          </tbody></table>
        </section>
        <section className="pan">
          <h2><span className="ptitle">ผลงาน</span></h2>
          <div className="kv">
            <div><span>ดำเนินการมา</span><b>{Math.min(s.month, gameLength(P.len, CFG.MONTHS) || s.month)} ด.</b></div>
            <div><span>ได้งาน</span><b>{won}</b></div>
            <div><span>ไม่ได้งาน</span><b>{lost}</b></div>
            <div><span>รายได้สะสม</span><b>{baht(s.fin.rev)}</b></div>
            <div><span>กำไรสะสม</span><b className={profit < 0 ? 'bad' : ''}>{baht(profit)}</b></div>
            <div><span>การ์ดความรู้</span><b>{s.cards.length}/{Object.keys(CARDS).length}</b></div>
          </div>
        </section>
      </div>
      <Reputation s={s} blind={H.mode() === 'blind'} />
      <main className="cmain" style={{ padding: 0 }}>
        <div>
          <section className="pan">
            <h2><span className="ptitle">ลูกค้า</span></h2>
            {deals.map((d) => {
              const c = H.client(d.id);
              return (
                <div className="person hasav" key={d.id}>
                  <ClientAvatar c={c} id={d.id} w={60} h={72} />
                  <div><b>{c.name}</b><br /><span className="note">{c.who}</span></div>
                  <div className="note">{STAGE[d.stage] || ''}{d.price && d.stage === 'won' ? <><br />{baht(d.price)}</> : null}</div>
                </div>
              );
            })}
          </section>
          <section className="pan">
            <h2><span className="ptitle">ความสำเร็จ</span> <span className="note">{Object.keys(ach).length}/{H.achs().length} · {H.achPts()} แต้ม</span> <button className="sm" data-go="achieve">ดูทั้งหมด</button></h2>
            {got.length ? got.map((a) => <AchCard key={a.id} a={a} got={ach[a.id]} />) : <p className="note">ยังไม่ได้ปลดล็อก ลองเปิดหน้าความสำเร็จดูว่าเป้าไหนใกล้ที่สุด</p>}
          </section>
        </div>
        <div>
          <section className="pan">
            <h2><span className="ptitle">โครงสร้างทีม</span></h2>
            {roles.length ? roles.map(([r, n]) => (
              <div className="rbar" key={r}><span>{r}</span><i style={{ width: `${n / Math.max(1, s.team.length) * 100}%` }} /><span>{n}</span></div>
            )) : <p className="note">ไม่มีพนักงาน</p>}
            <p className="note">ทีม {s.team.length} คน · เงินเดือนรวม {baht(s.team.reduce((a, p) => a + p.s, 0))}</p>
          </section>
          <section className="pan"><h2><span className="ptitle">ความสามารถ CEO</span></h2><CompetencyBars /></section>
        </div>
      </main>
    </>
  );
}

/** Head count per role with what each role does (team screen). */
export function RoleSummary() {
  const s = useGame();
  if (!s) return null;
  return <>{ROLES.map((r) => (
    <div className="person" key={r.r}>
      <div><b>{r.r}</b> <span className="note">× {s.team.filter((p) => p.r === r.r).length}</span><br /><span className="note">{r.x}</span></div>
    </div>
  ))}</>;
}
