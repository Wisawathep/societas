// Drawing the client's work flow today (AS-IS) in a chapter's brief: put the steps in order, then
// mark the step where the work goes wrong. Rules: src/engine/side.ts drawMap; the button is handled
// by the legacy [data-ss] listener, which saves the run.
import { useState } from 'react';
import { mapPlaces, type Chapter, type FlowMap, type Run } from '../../engine/side';

const BAD = { order: 'ลำดับขั้นตอนยังไม่ตรงกับที่คุณเห็นมา ลองดูบันทึกในสมุดอีกครั้ง', weak: 'ลำดับถูกแล้ว แต่จุดที่งานสะดุดไม่ใช่ขั้นนี้ ดูว่าขั้นไหนทำให้เสียเวลา เงิน หรือข้อมูลจริงๆ' };

export function FlowMapDesk({ R, C, M, run, can }: { R: Run; C: Chapter; M: FlowMap; run: number; can: boolean }) {
  const [order, setOrder] = useState<number[]>([]);
  const [weak, setWeak] = useState<number | null>(null);
  const done = R.map?.bad === '', full = order.length === M.steps.length;
  const back = () => { setOrder(order.slice(0, -1)); setWeak(null); };
  return (
    <section className="ssflow" aria-label="วาดขั้นตอนงานปัจจุบัน">
      <h3>วาดขั้นตอนงานปัจจุบัน (AS-IS)</h3>
      {done ? (
        <>
          <ol>{M.steps.map((t, i) => <li key={t} className={i === M.weak ? 'weak' : ''}>{t}{i === M.weak ? <b> จุดที่สะดุด</b> : null}</li>)}</ol>
          <p role="status">{M.why}</p>
          <p className="note">{R.map!.n === 1 ? 'วาดถูกในครั้งแรก ได้คะแนนเต็ม' : 'วาดถูกหลังแก้ ได้คะแนนครึ่งหนึ่ง'} ใช้แผนภาพนี้คุยกับลูกค้าก่อนเขียน Requirement ได้เลย</p>
        </>
      ) : !can ? (
        <p className="note">ต้องอ่านเอกสารหรือดูหน้างานก่อน จึงจะรู้ว่าเขาทำงานกันอย่างไร เลือกสืบจากรายการสืบข้อมูล: {C.probes.filter((p) => M.from.includes(p.id)).map((p) => String(p.l)).join(' หรือ ')} (ข้ามได้ แต่จะไม่ได้คะแนนส่วนนี้)</p>
      ) : (
        <>
          <p className="note">{full ? 'กดขั้นที่คุณคิดว่างานสะดุดมากที่สุด แล้วส่งแผนภาพ' : 'กดขั้นตอนตามลำดับที่เกิดขึ้นจริง'}</p>
          {order.length ? <ol>{order.map((x, i) => <li key={x}>{full ? <button className={weak === i ? 'on' : ''} aria-pressed={weak === i} onClick={() => setWeak(i)}>{M.steps[x]}</button> : M.steps[x]}</li>)}</ol> : null}
          {full ? null : <div className="ssflowp">{mapPlaces(R, C, run).filter((x) => !order.includes(x)).map((x) => <button key={x} onClick={() => setOrder([...order, x])}>{M.steps[x]}</button>)}</div>}
          {R.map?.bad ? <p className="warn" role="alert">{BAD[R.map.bad]}</p> : null}
          <div className="acts">
            {order.length ? <button onClick={back}>ถอยหนึ่งขั้น</button> : null}
            {full ? <button className="pri" data-ss="map" data-o={order.join(',')} data-w={weak ?? ''} disabled={weak === null}>ส่งแผนภาพ</button> : null}
          </div>
        </>
      )}
    </section>
  );
}
