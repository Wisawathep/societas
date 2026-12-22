// Game-over review on top of the company page after a bankruptcy (review 2026-12-22 U13): cash
// over time, the three largest drains, and the warnings that were there to see.
import { legacyHelpers } from '../store/bridge';
import { cashDrains, type Drain } from '../engine/over';
import type { GameState } from '../engine/state';
import { CARDS } from '../content/cards';
import { CashChart, type Hist } from './Finance';
import { baht } from './format';

const CARD: Record<Drain['k'], string> = { proj: 'margin', fine: 'extension', fixed: 'util', recv: 'cashcycle', bond: 'bond' };
/** Blind spots about money come first: they are what ended the game. */
const MONEY = ['runway', 'forecast', 'margin'];

function drainText(d: Drain, name: (id: string) => string): [title: string, why: string] {
  switch (d.k) {
    case 'proj': return [`โครงการ ${name(d.id!)} ต้นทุนสูงกว่ารายได้`, `ใช้ต้นทุนตรง ${baht(d.spent!)} แต่รับรู้รายได้ ${baht(d.earned!)} ราคาหรือขอบเขตไม่พอกับงานจริง`];
    case 'fine': return [`ค่าปรับส่งช้า ${name(d.id!)}`, 'งานเลยกำหนดสัญญา ค่าปรับเดินทุกวันจนกว่าจะส่งมอบ'];
    case 'fixed': return ['ค่าใช้จ่ายประจำสูงกว่ากำไรจากงาน', `เงินเดือนช่วงที่คนไม่ได้ลงงาน ค่าออฟฟิศ และค่าใช้จ่ายอื่นรวม ${baht(d.spent!)} แต่งานทั้งหมดทำกำไรขั้นต้นได้ ${baht(d.earned!)}`];
    case 'recv': return ['เงินที่ลูกค้ายังไม่จ่าย', 'ทำงานและวางบิลไปแล้ว แต่เงินยังไม่เข้าก่อนถึงวันจ่ายเงินเดือน'];
    case 'bond': return ['หลักประกันที่ยังถูกล็อก', 'เป็นเงินของบริษัท แต่เอามาจ่ายเงินเดือนไม่ได้จนกว่าจะได้คืน'];
  }
}
const CardButton = ({ id }: { id: string }) => (CARDS[id] ? <button className="sm" data-act="card" data-id={id}>หลักคิด</button> : null);

export function GameOver({ s }: { s: GameState }) {
  const H = legacyHelpers(), drains = cashDrains(s).slice(0, 3), hist = s.hist as Hist[];
  const rank = (c: string) => (MONEY.includes(c) ? 0 : 1);
  const missed = H.learnScores().blind.slice().sort((a, b) => rank(a[2]) - rank(b[2])).slice(0, 3);
  return (
    <section className="pan" id="gameOver">
      <h2><span className="ptitle">สรุปจบเกม: เงินหายไปไหน</span></h2>
      <p>บริษัทอยู่ได้ {hist.length} เดือน เดือนสุดท้ายเงินสดไม่พอจ่ายเงินเดือน</p>
      <CashChart hist={hist} color={H.color((s.profile as { color: string }).color)} />
      <div className="grid2">
        <div>
          <h3>สาเหตุที่ใช้เงินมากที่สุด</h3>
          {drains.length ? drains.map((d, i) => {
            const [t, why] = drainText(d, H.projName);
            return <div className="tip l3" key={i}><b>{t}: {baht(d.amount)}</b><span>{why}</span><CardButton id={CARD[d.k]} /></div>;
          }) : <p className="note">ไม่มีรายการใดเด่นกว่ารายการอื่น</p>}
        </div>
        <div>
          <h3>สัญญาณที่เตือนไว้ก่อนแล้ว</h3>
          {missed.map(([t, d, c]) => <div className="tip l2" key={t}><b>{t}</b><span>{d}</span><CardButton id={c} /></div>)}
          {s.od ? null : <div className="tip l2"><b>ไม่ได้เปิดวงเงิน OD</b><span>วงเงินสำรองต้องขอไว้ก่อนเงินตึง ตอนที่เงินหมดแล้วขอไม่ทัน</span></div>}
          {!missed.length && s.od ? <p className="note">ไม่มีสัญญาณที่ระบบเห็นชัด เงินหมดเร็วกว่าที่รูปแบบจะปรากฏ</p> : null}
        </div>
      </div>
      <div className="acts"><button className="pri" data-act="newgame">ก่อตั้งบริษัทใหม่</button><button data-go="finance">ดูงบการเงินทั้งหมด</button></div>
    </section>
  );
}
