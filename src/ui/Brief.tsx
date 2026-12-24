// Customer understanding brief in a deal card: label each statement about the client, see what was
// right, then ask the client about the open points. Rules: src/engine/brief.ts.
import { useState } from 'react';
import { legacyHelpers, useGame } from '../store/bridge';
import { BRIEF, LABELS, LABEL_WHY, briefRight, briefRows, briefWin, canBrief, confirmBrief, sortBrief, toConfirm, type BriefDeal, type Label } from '../engine/brief';
import type { Client } from '../engine/projects';

const KEYS = Object.keys(LABELS) as Label[];

export function BriefDesk({ d, c }: { d: BriefDeal; c: Client }) {
  const s = useGame()!, [pick, setPick] = useState<Record<string, Label>>({}), H = legacyHelpers();
  if (!canBrief(d, c)) return null;
  const br = d.br, rows = br?.r ?? briefRows(s, d, c), n = rows.filter((x) => pick[x.k]).length, left = toConfirm(d, c);
  const send = () => { if (sortBrief(s, d, c, pick)) H.commit(`สรุปความเข้าใจลูกค้า ${c.who}: แยกถูก ${briefRight(d)}/${rows.length} ข้อ`, 'factguess'); };
  const confirm = () => { const l = confirmBrief(s, d, c); if (l.length) H.commit(`${c.who} ยืนยันเรื่องที่ค้างแล้ว ${l.length} เรื่อง`); };
  return (
    <details className="dmdesk brief">
      <summary>สรุปความเข้าใจลูกค้า <b>{br ? `ถูก ${briefRight(d)}/${rows.length}` : 'ยังไม่ได้ทำ'}</b></summary>
      {br ? <p className="ok">โอกาสชนะ +{Math.round(briefWin(d) * 100)}%</p> : (
        <>
          <p className="note">ก่อนทำ Proposal ให้แยกว่าแต่ละข้อรู้จริงหรือเดา ข้อที่แยกถูกเพิ่มโอกาสชนะข้อละ {BRIEF.win * 100}% ส่วนเรื่องที่เดาโดยไม่รู้ตัวอาจทำให้งานเพิ่มระหว่างทำ ทำได้ครั้งเดียวต่อดีล ไม่ใช้แต้มเวลา</p>
          <ul className="brkey">{KEYS.map((k) => <li key={k}><b>{LABELS[k].t}</b> {LABELS[k].d}</li>)}</ul>
        </>
      )}
      {rows.map((x) => (
        <div className="brrow" key={x.k}>
          <p>{x.t} <span className="note">({x.from})</span></p>
          {br ? (
            <p className={x.l === x.a ? 'ok' : 'warn'}>{x.l === x.a ? `ถูก: ${LABELS[x.a].t}` : `คุณเลือก${LABELS[x.l!].t} แต่ข้อนี้คือ${LABELS[x.a].t}`} <span className="note">{LABEL_WHY[x.a]}</span></p>
          ) : (
            <div className="brset" role="group" aria-label={x.t}>{KEYS.map((k) => <button key={k} className={`sm ${pick[x.k] === k ? 'on' : ''}`} aria-pressed={pick[x.k] === k} onClick={() => setPick({ ...pick, [x.k]: k })}>{LABELS[k].t}</button>)}</div>
          )}
        </div>
      ))}
      <div className="acts">
        {br ? (left.length && !br.c ? <button className="sm pri" disabled={!!s.over || s.ap < 1} onClick={confirm}>ขอให้ลูกค้ายืนยัน {left.length} เรื่อง (1)</button> : null)
          : <button className="sm pri" disabled={n < rows.length || !!s.over} onClick={send}>ตรวจสรุป ({n}/{rows.length})</button>}
        <button className="sm" data-act="card" data-id="factguess">หลักคิด</button>
      </div>
      {br?.c ? <p className="note">ลูกค้ายืนยันเรื่องที่ค้างแล้ว ดูคำตอบได้ในข้อมูลลูกค้าด้านบน</p> : null}
    </details>
  );
}
