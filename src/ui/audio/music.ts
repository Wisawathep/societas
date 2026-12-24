// Pure parts of the sound system: which scene plays, and the notes of each synth bar.
// No Web Audio and no Math.random here (the game's RNG draw order must not change), so
// tests can run it in Node.
import AUDIO from '../../content/audio.json';
import SSR from '../../content/side/SSR.json';

export type Lead = 'saw' | 'square' | 'triangle' | 'bell' | '';
/** Credit for a scene's track file. */
export interface Track { title: string; artist: string; licence: string; url: string }
export interface Theme {
  name: string; file: string; track?: Track; bpm: number; key: number; swing: number;
  chords: [number, string][]; pad: number;
  bass: string; keys: string; arp: string; lead: Lead | string;
  kick: string; snare: string; hat: string;
}
export type Inst = 'pad' | 'bass' | 'keys' | 'arp' | 'kick' | 'snare' | 'hat';
/** One note: start and length in 16th steps from the bar start, MIDI pitch (0 for drums), velocity 0-1. */
export interface Note { inst: Inst; step: number; len: number; midi: number; vel: number }

export const SCENES = AUDIO.scenes as unknown as Record<string, Theme>;
const SIDE = AUDIO.sideRoles as Record<string, { shift: number; lead: Lead }>;
const VIEWS = AUDIO.views as Record<string, string>;
const MODAL_SCENE = AUDIO.modalScenes as Record<string, string>;
const MODAL_SFX = AUDIO.modalSfx as Record<string, string>;
const CUTIN_SFX = AUDIO.cutinSfx as Record<string, string>;

/** Chord tones above the chord root, in semitones. */
export const QUALITY: Record<string, number[]> = {
  maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], '7': [0, 4, 7, 10], '6': [0, 4, 7, 9],
  m9: [0, 3, 7, 14], m: [0, 3, 7, 12], maj: [0, 4, 7, 12], sus: [0, 5, 7, 10],
};

/** What the screen shows, read from the page by scene.ts. */
export interface Where { title: boolean; side: string | null; view: string; modal: string | null }

/** Scene key for what is on screen: Side Story, then a pop-up with its own music, then the page. */
export function sceneFor(w: Where): string {
  if (w.side !== null) return w.side ? `side:${w.side}` : 'side';
  const m = w.modal ? MODAL_SCENE[w.modal] : undefined;
  if (m) return m;
  if (w.title) return 'title';
  return VIEWS[w.view] ?? 'office';
}

/** The theme a scene key plays (side:<role> is the Side Story theme in that role's key and sound). */
export function themeFor(scene: string): Theme {
  const [base = '', role] = scene.split(':');
  const t = SCENES[base] ?? SCENES.office!;
  const r = role ? SIDE[role] : undefined;
  return r ? { ...t, key: t.key + r.shift, lead: r.lead } : t;
}

/** Every track file the game plays, once each, for the credits. */
export const credits = (): Track[] => {
  const seen = new Set<string>();
  return Object.values(SCENES).flatMap((t) => (t.file && t.track && !seen.has(t.file) && seen.add(t.file) ? [t.track] : []));
};

export const modalSfx = (k: string) => MODAL_SFX[k] ?? 'open';
export const cutinSfx = (k: string) => CUTIN_SFX[k] ?? null;

/** Side Story role whose accent colour is `acc` (the Side Story page sets --acc to it). */
export function roleByColour(acc: string): string {
  const a = acc.trim().toLowerCase();
  for (const [k, r] of Object.entries(SSR as Record<string, { c: string }>)) if (r.c.toLowerCase() === a) return k;
  return '';
}

const hits = (p: string) => [...p].map((c, i) => [c, i] as const).filter(([c]) => c === 'x' || c === 'o');

/** Notes of bar `n` (counting from 0) of a theme. Same input, same notes. */
export function bar(t: Theme, n: number): Note[] {
  const [root, q] = t.chords[n % t.chords.length] ?? [0, 'maj7'];
  const tones = (QUALITY[q] ?? QUALITY.maj7!).map((s) => t.key + root + s);
  const out: Note[] = [];
  if (t.pad > 0) for (const m of tones) out.push({ inst: 'pad', step: 0, len: 16, midi: m, vel: t.pad });
  const bassLen = (p: string, i: number) => { let j = i + 1; while (j < 16 && p[j] === '.') j++; return Math.min(j - i, 4); };
  for (const [c, i] of hits(t.bass)) out.push({ inst: 'bass', step: i, len: bassLen(t.bass, i), midi: t.key + root - 24 + (i >= 12 && n % 2 ? 7 : 0), vel: c === 'x' ? 0.9 : 0.6 });
  for (const [c, i] of hits(t.keys)) for (const m of tones.slice(1)) out.push({ inst: 'keys', step: i, len: 2, midi: m, vel: c === 'x' ? 0.55 : 0.35 });
  if (t.lead) [...t.arp].forEach((c, i) => {
    if (c === '.' || c === '+') return;
    const up = t.arp[i + 1] === '+' ? 12 : 0;
    out.push({ inst: 'arp', step: i, len: 1, midi: tones[Number(c) % 4]! + 12 + up, vel: 0.5 });
  });
  for (const d of ['kick', 'snare', 'hat'] as const) for (const [c, i] of hits(t[d])) out.push({ inst: d, step: i, len: 1, midi: 0, vel: c === 'x' ? 1 : 0.5 });
  return out;
}

/** Seconds from the bar start to 16th step `i` (odd steps are pushed late by `swing` of a step). */
export function stepTime(t: Theme, i: number): number {
  const s = 60 / t.bpm / 4;
  return i * s + (i % 2 ? t.swing * s : 0);
}
export const barSeconds = (t: Theme) => (60 / t.bpm) * 4;
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Player sound settings, kept in the browser (not in the game save). */
export interface Settings { on: boolean; music: number; sfx: number }
export const DEFAULTS: Settings = { on: true, music: 0.5, sfx: 0.7 };
export function parseSettings(raw: string | null): Settings {
  try {
    const o = JSON.parse(raw ?? '') as Partial<Settings>;
    const v = (x: unknown, d: number) => (typeof x === 'number' && x >= 0 && x <= 1 ? x : d);
    return { on: typeof o.on === 'boolean' ? o.on : DEFAULTS.on, music: v(o.music, DEFAULTS.music), sfx: v(o.sfx, DEFAULTS.sfx) };
  } catch { return { ...DEFAULTS }; }
}
