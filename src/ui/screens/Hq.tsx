import { useGame } from '../../store/game';
import { mLab } from '../../engine/calendar';
import { baht } from '../format';

// Read-only preview of a loaded save, to prove saves round-trip. Real screens get ported here.
export function Hq() {
  const { s, go } = useGame();
  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-4 p-8">
      <button onClick={() => go('title')} className="slant w-fit border-2 border-white px-4 py-2">← เมนูหลัก</button>
      <h2 className="text-2xl font-extrabold italic">{s.profile?.name}</h2>
      <dl className="grid grid-cols-3 gap-3">
        {[['เดือน', mLab(s.month)], ['เงินสด', baht(s.cash)], ['ทีม', `${s.team.length} คน`]].map(([k, v]) => (
          <div key={k} className="bg-panel p-3"><dt className="text-sm text-mute">{k}</dt><dd className="text-xl font-bold">{v}</dd></div>
        ))}
      </dl>
    </section>
  );
}
