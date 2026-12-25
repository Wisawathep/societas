// Settings button (gear) at the top right: in the game app bar between mail and exit, in the
// Side Story header, and in the title screen corner. It opens a settings pop-up; its sound
// section turns music and effects on or off, sets their volumes and names the track playing.
// Settings stay in this browser.
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { sound } from './audio/player';
import { credits, themeFor } from './audio/music';

const key = () => sound.settings.on + '|' + sound.settings.music + '|' + sound.settings.sfx + '|' + sound.scene + '|' + sound.synth;
const useSound = () => useSyncExternalStore((f) => sound.subscribe(f), key, key);

/** The settings pop-up content (sound section). */
export function SoundSettings() {
  useSound();
  const { on, music, sfx } = sound.settings;
  const th = sound.scene ? themeFor(sound.scene) : null;
  const track = !th ? '' : th.track && !sound.synth ? `${th.track.title} · ${th.track.artist}` : th.name;
  return (
    <section className="setsec" aria-label="เสียง">
      <h3>เสียง</h3>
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
      {track ? <p className="sndnow">{on ? 'กำลังเล่น' : 'เพลงของหน้านี้ (ปิดเสียงอยู่)'}: {track}</p> : null}
      <details className="sndcred">
        <summary>เครดิตเพลง</summary>
        <ul>
          {credits().map((c) => (
            <li key={c.url}><a href={c.url} target="_blank" rel="noopener">{c.title}</a> โดย {c.artist} ({c.licence})</li>
          ))}
        </ul>
        <p>เพลงจาก OpenGameArt.org · เสียงเอฟเฟกต์และเพลงสำรองสังเคราะห์ในเกม</p>
      </details>
    </section>
  );
}

export function SoundControl() {
  useSound();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null), pid = useId();
  const { on } = sound.settings;
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); box.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', close, true); document.addEventListener('keydown', esc, true);
    return () => { document.removeEventListener('pointerdown', close, true); document.removeEventListener('keydown', esc, true); };
  }, [open]);
  return (
    <div className="sndw" ref={box}>
      <button className="ib bset" aria-label={on ? 'ตั้งค่า (เสียงเปิดอยู่)' : 'ตั้งค่า (เสียงปิดอยู่)'} title="ตั้งค่า" aria-haspopup="dialog" aria-expanded={open} aria-controls={pid}
        onClick={() => { sound.unlock(); setOpen(!open); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="3.2" />
          <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
          <circle cx="12" cy="12" r="6.4" />
        </svg>
        {on ? null : <span className="sndoff" aria-hidden="true" />}
      </button>
      {open ? (
        <div className="sndpop" id={pid} role="dialog" aria-label="ตั้งค่า">
          <div className="mph"><b>ตั้งค่า</b></div>
          <SoundSettings />
        </div>
      ) : null}
    </div>
  );
}
