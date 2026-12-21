// Sound button (bottom-left on every screen): turns music and effects on or off, sets
// their volumes, and names the track playing. Settings stay in this browser.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { sound } from './audio/player';
import { themeFor } from './audio/music';

const useSound = () => useSyncExternalStore((f) => sound.subscribe(f), () => sound.settings.on + '|' + sound.settings.music + '|' + sound.settings.sfx + '|' + sound.scene);

export function SoundControl() {
  useSound();
  const [open, setOpen] = useState(false);
  const { on, music, sfx } = sound.settings;
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (!(e.target as Element).closest?.('.sndw')) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close, true); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close, true); document.removeEventListener('keydown', esc); };
  }, [open]);
  const track = sound.scene ? themeFor(sound.scene).name : '';
  return (
    <>
      {open ? (
        <div className="sndpop" id="sndPop" role="dialog" aria-label="ตั้งค่าเสียง">
          <label className="sndrow">
            <input type="checkbox" checked={on} onChange={(e) => { sound.unlock(); sound.set({ on: e.target.checked }); }} />
            <span>เปิดเสียง</span>
          </label>
          <label className="sndrow">
            <span>เพลง</span>
            <input type="range" min={0} max={100} value={Math.round(music * 100)} aria-label="ระดับเสียงเพลง" onChange={(e) => sound.set({ music: Number(e.target.value) / 100 })} />
          </label>
          <label className="sndrow">
            <span>เอฟเฟกต์</span>
            <input type="range" min={0} max={100} value={Math.round(sfx * 100)} aria-label="ระดับเสียงเอฟเฟกต์" onChange={(e) => sound.set({ sfx: Number(e.target.value) / 100 })} onPointerUp={() => sound.sfx('toast')} />
          </label>
          {track ? <p className="sndnow">กำลังเล่น: {track}</p> : null}
        </div>
      ) : null}
      <button className="ib sndfab" id="bSound" aria-label={on ? 'ตั้งค่าเสียง (เปิดอยู่)' : 'ตั้งค่าเสียง (ปิดอยู่)'} title="เสียงและเพลง" aria-expanded={open} aria-controls="sndPop"
        onClick={() => { sound.unlock(); setOpen(!open); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9h4l5-4v14l-5-4H4z" />
          {on ? <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" /> : <path d="M16 9l5 6M21 9l-5 6" />}
        </svg>
      </button>
    </>
  );
}
