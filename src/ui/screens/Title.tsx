import { useGame } from '../../store/game';
import { NSLOT } from '../../engine/save';
import { baht } from '../format';

export function Title() {
  const { slots, open, db } = useGame();
  return (
    <section className="mx-auto flex max-w-xl flex-col gap-6 p-8 pt-24">
      <p className="text-sm tracking-widest text-mute">Business Simulator · Software House Edition</p>
      <h1 className="w-fit -skew-x-12 -rotate-2 bg-white px-5 py-1 font-display text-6xl text-black shadow-[8px_8px_0_var(--color-hot)]">SOCIETAS</h1>
      <p className="rounded border border-yel/60 bg-panel p-3 text-sm">โครงใหม่ (TypeScript + React) อยู่ระหว่างย้าย เล่นจริงที่เวอร์ชันเดิมก่อน</p>
      <ul className="flex flex-col gap-2" aria-label="สล็อตเซฟ">
        {Array.from({ length: NSLOT }, (_, i) => i + 1).map((n) => {
          const s = slots[n];
          const ok = s && !('err' in s);
          return (
            <li key={n}>
              <button
                disabled={!ok}
                onClick={() => open(n)}
                className="slant flex min-h-11 w-full justify-between border-2 border-white bg-bg px-4 py-2 text-left font-semibold enabled:hover:bg-white enabled:hover:text-black disabled:opacity-40"
              >
                <span>สล็อต {n} · {ok ? s.name : s ? 'อ่านไม่ได้' : 'ว่าง'}</span>
                {ok && <span>เดือน {s.month} · {baht(s.cash)}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {!db && <p className="text-sm text-mute">เปิดนอก claude.ai จึงอ่านเซฟไม่ได้</p>}
    </section>
  );
}
