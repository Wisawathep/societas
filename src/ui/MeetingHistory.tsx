// Saved client meetings on the log page (legacy loadMeets): the last 40 meetings of this game
// from the database, with the SPIN question count and the whole chat. Loads each time the log
// page opens.
import { useEffect, useState } from 'react';
import { legacyHelpers, useGame } from '../store/bridge';

export interface SavedMeeting { month: number; client: string; run?: string; qtypes?: string[]; turns?: { r: string; t: string }[] }
type Load = { k: 'nodb' } | { k: 'wait' } | { k: 'err'; msg: string } | { k: 'ok'; rows: SavedMeeting[] };

export function MeetingList({ rows, who }: { rows: SavedMeeting[]; who: (id: string) => string }) {
  if (!rows.length) return <p className="note">ยังไม่มีการประชุมในเกมนี้</p>;
  return <>{rows.map((m, i) => {
    const q = (t: string) => (m.qtypes || []).filter((x) => x === t).length;
    return (
      <details className="mt" key={i}>
        <summary>เดือน {String(m.month)} · {who(m.client)} · SPIN {q('S')}/{q('P')}/{q('I')}/{q('N')}</summary>
        <div className="chat">{(m.turns || []).map((t, j) => <div key={j} className={`msg ${t.r === 'me' ? 'me' : t.r === 'sys' ? 'sys' : 'them'}`}>{t.t}</div>)}</div>
      </details>
    );
  })}</>;
}

export function MeetingHistory() {
  const s = useGame(), H = legacyHelpers();
  const shown = !!s && H.view() === 'log', run = s?.run as string | undefined;
  const [load, setLoad] = useState<Load>({ k: 'wait' });
  useEffect(() => {
    if (!shown) return;
    let live = true;
    setLoad({ k: 'wait' });
    H.meetHistory().then((r) => { if (live) setLoad(r === null ? { k: 'nodb' } : { k: 'ok', rows: r }); },
      (e: unknown) => { if (live) setLoad({ k: 'err', msg: String((e as Error)?.message || e) }); });
    return () => { live = false; };
  }, [shown, run]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!shown) return null;
  if (load.k === 'nodb') return <p className="note">ต้องเปิดบน claude.ai จึงจะดูบันทึกการประชุมจากฐานข้อมูลได้</p>;
  if (load.k === 'wait') return <p className="note">กำลังโหลด...</p>;
  if (load.k === 'err') return <p className="note">โหลดไม่สำเร็จ: {load.msg}</p>;
  return <MeetingList rows={load.rows} who={(id) => (H.client(id) || { who: id }).who} />;
}
