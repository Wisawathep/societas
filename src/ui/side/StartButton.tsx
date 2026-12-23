// Start a Side Story chapter. The save holds one chapter in progress, so starting another one (or
// the same one again) throws it away: ask first when there is something to lose (review finding S11).
import { useState, type ReactNode } from 'react';
import { inProgress, type Run } from '../../engine/side';

interface Props { id: string; cur: Run | null; ch: Record<string, { t: string }>; className?: string; onStart?: () => void; children: ReactNode }

export function StartButton({ id, cur, ch, className, onStart, children }: Props) {
  const [ask, setAsk] = useState(false);
  // the keys keep the buttons apart: the legacy click handler looks for data-ss after React has redrawn
  if (!inProgress(cur)) return <button key="go" className={className} data-ss="start" data-id={id} onClick={onStart}>{children}</button>;
  if (!ask) return <button key="ask" className={className} onClick={() => setAsk(true)}>{children}</button>;
  return (
    <div key="box" className="ssask" role="group" aria-label="ยืนยันการเริ่มบท">
      <p className="warn" role="alert">บท "{ch[cur.ch]?.t}" ที่เล่นค้างไว้{cur.ph === 'brief' ? '' : `ถึงฉาก ${cur.i + 1}`} จะหายไป</p>
      <div className="acts"><button autoFocus onClick={() => setAsk(false)}>เก็บไว้ก่อน</button><button className="pri" data-ss="start" data-id={id} onClick={onStart}>ทิ้งแล้วเริ่ม</button></div>
    </div>
  );
}
