import { useGame } from '../store/bridge';

/** The full event log on the "บันทึก" screen (was innerHTML in legacy render()). */
export function EventLog() {
  const s = useGame();
  return (
    <>
      {(s?.log ?? []).map((l, i) => (
        <p key={i}><b>เดือน {l.m}</b> {l.t}</p>
      ))}
    </>
  );
}
