// Web Audio player: background music per scene (a track file when the scene has one, else
// the synth theme from music.ts) and synthesized sound effects. Browsers only allow sound
// after the player's first click or key press, so nothing is created until unlock().
// Never calls Math.random (the game's RNG draw order must stay the same).
import { bar, barSeconds, hz, parseSettings, stepTime, themeFor, type Note, type Settings, type Theme } from './music';

const KEY = 'societas.sound';
/** Every effect sfx() can play; the content maps in audio.json must only name these. */
export const SFX = ['click', 'open', 'toast', 'notify', 'correct', 'wrong', 'card', 'achieve', 'unlock', 'month', 'hire', 'deliver', 'win', 'gov', 'reject', 'lose', 'broke'] as const;
const LOOKAHEAD = 0.35;

// A track file plays in a plain <audio> element whose volume is set from here (it is not routed
// through Web Audio: artifact files may come from another origin, where that would be silent).
type Bus = { scene: string; gain: GainNode; theme: Theme; next: number; n: number; el: HTMLAudioElement | null; fade: number; to: number };
/** Track files are mastered much louder than the synth themes. */
const FILE_LEVEL = 0.8;

class Player {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private duck!: GainNode;
  private sfxBus!: GainNode;
  private noise!: AudioBuffer;
  private bus: Bus | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private failed = new Set<string>();
  private lastBig = 0;
  private duckEnd = 0;
  private old: Bus[] = [];
  /** One element per track file, so a track that comes back goes on from where it stopped. */
  private tracks = new Map<string, HTMLAudioElement>();
  scene = '';
  /** Whether the current scene's track file failed and its synth theme plays instead. */
  get synth() { const f = themeFor(this.scene).file; return !f || this.failed.has(f); }
  settings: Settings = parseSettings(read());
  private subs = new Set<() => void>();

  subscribe(f: () => void) { this.subs.add(f); return () => { this.subs.delete(f); }; }
  private emit() { for (const f of this.subs) f(); }

  /** Creates the audio graph on the first user gesture and starts the current scene. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master = c.createGain(); this.music = c.createGain(); this.duck = c.createGain(); this.sfxBus = c.createGain();
    this.music.connect(this.duck).connect(this.master);
    this.sfxBus.connect(this.master);
    this.master.connect(comp).connect(c.destination);
    // White noise for drums and swishes, from a fixed LCG so it never touches Math.random.
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0);
    let s = 0x2545f491;
    for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = s / 2 ** 31 - 1; }
    this.apply();
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) { void this.ctx.suspend(); this.bus?.el?.pause(); }
      else { void this.ctx.resume(); if (this.settings.on) void this.bus?.el?.play().catch(() => {}); }
    });
    const sc = this.scene; this.scene = ''; this.play(sc);
  }

  set(p: Partial<Settings>) {
    this.settings = { ...this.settings, ...p };
    try { localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch { /* storage blocked: keep for this visit */ }
    this.apply(); this.emit();
  }
  private apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, { on, music, sfx } = this.settings;
    this.master.gain.setTargetAtTime(on ? 1 : 0, t, 0.05);
    this.music.gain.setTargetAtTime(music * music * 0.9, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(sfx * sfx, t, 0.02);
    if (on && this.bus?.el?.paused) void this.bus.el.play().catch(() => {});
    if (!on) this.bus?.el?.pause();
    this.volumes();
  }

  /**
   * Switches the background music to `scene`, crossfading from the one playing. A scene with the same
   * track file lets it play on, and a track that was left goes on from where it stopped.
   */
  play(scene: string) {
    if (scene === this.scene) return;
    this.scene = scene; this.emit();
    const c = this.ctx;
    if (!c) return;
    const theme = themeFor(scene), old = this.bus, t = c.currentTime;
    if (old?.el && old.theme.file === theme.file) { old.scene = scene; old.theme = theme; return; }
    if (old) {
      old.gain.gain.cancelScheduledValues(t); old.gain.gain.setValueAtTime(old.gain.gain.value, t); old.gain.gain.linearRampToValueAtTime(0, t + 1.2);
      old.to = 0; this.old.push(old);
      setTimeout(() => { old.gain.disconnect(); }, 1500);
    }
    const gain = c.createGain();
    gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(1, t + 1.5);
    gain.connect(this.music);
    const bus: Bus = { scene, gain, theme, next: t + 0.1, n: 0, el: null, fade: 0, to: 1 };
    if (theme.file && !this.failed.has(theme.file)) {
      const el = this.track(theme.file), fading = this.old.find((b) => b.el === el);
      if (fading) { bus.fade = fading.fade; this.old = this.old.filter((b) => b !== fading); }
      bus.el = el;
      if (this.settings.on) void el.play().catch(() => {});
    }
    this.bus = bus;
    this.timer ??= setInterval(() => this.tick(), 50);
  }

  private track(file: string): HTMLAudioElement {
    const had = this.tracks.get(file);
    if (had) return had;
    const el = new Audio(file);
    el.loop = true; el.volume = 0;
    // a missing or blocked file falls back to the scene's synth theme
    el.addEventListener('error', () => { this.failed.add(file); this.tracks.delete(file); if (this.bus?.el === el) { this.bus.el = null; this.bus.next = 0; } this.emit(); });
    this.tracks.set(file, el);
    return el;
  }

  /** Fades and volume of the track files (the synth themes fade with Web Audio gains). */
  private volumes() {
    const { on, music } = this.settings, duck = performance.now() < this.duckEnd ? 0.35 : 1;
    for (const b of [...this.old, ...(this.bus ? [this.bus] : [])]) {
      b.fade += Math.sign(b.to - b.fade) * Math.min(Math.abs(b.to - b.fade), 0.05 / 1.2);
      if (b.el) b.el.volume = on ? Math.min(1, b.fade * music * music * FILE_LEVEL * duck) : 0;
    }
    this.old = this.old.filter((b) => { if (b.fade > 0) return true; b.el?.pause(); return false; });
  }

  private tick() {
    this.volumes();
    const c = this.ctx, b = this.bus;
    if (!c || !b || b.el || c.state !== 'running') return;
    if (b.next < c.currentTime) b.next = c.currentTime + 0.05; // after a pause, don't play the missed bars
    while (b.next < c.currentTime + LOOKAHEAD) {
      for (const nt of bar(b.theme, b.n)) this.note(b, nt, b.next);
      b.next += barSeconds(b.theme); b.n++;
    }
  }

  private env(g: GainNode, t: number, peak: number, a: number, len: number, r: number) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(0, t + Math.max(a, len), r);
  }
  private osc(type: OscillatorType, f: number, t: number, end: number, to: AudioNode, detune = 0) {
    const o = this.ctx!.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    o.connect(to); o.start(t); o.stop(end);
    return o;
  }
  private noiseAt(t: number, len: number, to: AudioNode) {
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noise; s.connect(to); s.start(t, (t * 7919) % 0.8, len + 0.1);
  }
  private filter(type: BiquadFilterType, f: number, to: AudioNode, q = 0.7) {
    const b = this.ctx!.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b;
  }

  private note(b: Bus, n: Note, t0: number) {
    const c = this.ctx!, th = b.theme, step = 60 / th.bpm / 4;
    const t = t0 + stepTime(th, n.step), len = n.len * step, g = c.createGain();
    g.connect(b.gain);
    const f = hz(n.midi);
    switch (n.inst) {
      case 'pad': {
        this.env(g, t, 0.045 * n.vel, len * 0.3, len * 0.85, 0.5);
        const lp = this.filter('lowpass', 900, g);
        this.osc('sawtooth', f, t, t + len + 2, lp, -8); this.osc('sawtooth', f, t, t + len + 2, lp, 8);
        break;
      }
      case 'bass': {
        this.env(g, t, 0.22 * n.vel, 0.01, len * 0.8, 0.08);
        const lp = this.filter('lowpass', 420, g);
        this.osc('triangle', f, t, t + len + 0.6, lp); this.osc('sine', f / 2, t, t + len + 0.6, lp);
        break;
      }
      case 'keys': {
        this.env(g, t, 0.05 * n.vel, 0.005, 0.05, 0.35);
        this.osc('sine', f, t, t + 1.8, g); this.osc('triangle', f * 2, t, t + 1.8, this.filter('lowpass', 2400, g), 3);
        break;
      }
      case 'arp': {
        const kind = th.lead;
        if (kind === 'bell') {
          this.env(g, t, 0.07 * n.vel, 0.003, 0.02, 0.5);
          const mg = c.createGain(); mg.gain.value = f * 1.5; mg.connect(this.osc('sine', f, t, t + 2.5, g).frequency);
          this.osc('sine', f * 3.5, t, t + 2.5, mg);
        } else {
          this.env(g, t, (kind === 'triangle' ? 0.09 : 0.035) * n.vel, 0.004, 0.03, 0.12);
          this.osc(kind === 'square' ? 'square' : kind === 'saw' ? 'sawtooth' : 'triangle', f, t, t + 1, this.filter('lowpass', 2600, g));
        }
        break;
      }
      case 'kick': {
        this.env(g, t, 0.5 * n.vel, 0.002, 0.02, 0.09);
        const o = this.osc('sine', 150, t, t + 0.5, g); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
        break;
      }
      case 'snare': {
        this.env(g, t, 0.16 * n.vel, 0.002, 0.01, 0.06);
        this.noiseAt(t, 0.25, this.filter('bandpass', 1900, g, 0.8)); this.osc('triangle', 190, t, t + 0.12, g);
        break;
      }
      case 'hat': {
        this.env(g, t, 0.05 * n.vel, 0.001, 0.005, 0.025);
        this.noiseAt(t, 0.12, this.filter('highpass', 7200, g));
        break;
      }
    }
  }

  // ---------- sound effects ----------
  private tone(type: OscillatorType, f: number, t: number, peak: number, dur: number, to: AudioNode, glide?: number) {
    const g = this.ctx!.createGain(); g.connect(to);
    this.env(g, t, peak, 0.004, dur * 0.4, dur / 3);
    const o = this.osc(type, f, t, t + dur + 1, g);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
  }
  private bell(f: number, t: number, peak: number, to: AudioNode) {
    const g = this.ctx!.createGain(); g.connect(to);
    this.env(g, t, peak, 0.002, 0.02, 0.35);
    const mg = this.ctx!.createGain(); mg.gain.value = f; mg.connect(this.osc('sine', f, t, t + 2, g).frequency);
    this.osc('sine', f * 2.01, t, t + 2, mg);
  }
  private swish(t: number, f0: number, f1: number, dur: number, peak: number) {
    const c = this.ctx!, g = c.createGain(); g.connect(this.sfxBus);
    this.env(g, t, peak, dur * 0.4, dur * 0.5, dur / 4);
    const bp = this.filter('bandpass', f0, g, 1.2); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this.noiseAt(t, dur + 0.3, bp);
  }
  /** Dips the music under a big effect so it reads clearly. */
  private duckMusic(t: number, len: number) {
    this.duckEnd = performance.now() + (len + 0.4) * 1000;
    const g = this.duck.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0.35, t + 0.08); g.setValueAtTime(0.35, t + len); g.linearRampToValueAtTime(1, t + len + 0.8);
  }

  /** Plays a named effect. Big effects (win, reject...) win over small ones fired in the same moment. */
  sfx(name: string) {
    const c = this.ctx;
    if (!c || !this.settings.on || c.state !== 'running') return;
    const t = c.currentTime + 0.01, o = this.sfxBus, M = (m: number) => hz(m);
    const big = ['win', 'gov', 'reject', 'lose', 'broke', 'deliver', 'hire', 'unlock', 'achieve', 'month'].includes(name);
    if (!big && t - this.lastBig < 0.5) return;
    if (big) { if (t - this.lastBig < 0.6) return; this.lastBig = t; }
    switch (name) {
      case 'click': this.tone('sine', 1250, t, 0.06, 0.04, o, 900); break;
      case 'open': this.swish(t, 500, 2400, 0.18, 0.12); this.tone('triangle', M(84), t + 0.05, 0.05, 0.12, o); break;
      case 'toast': this.tone('triangle', M(88), t, 0.09, 0.09, o); this.tone('triangle', M(93), t + 0.08, 0.09, 0.16, o); break;
      case 'notify': this.bell(M(81), t, 0.12, o); break;
      case 'correct': [76, 81, 88].forEach((m, i) => this.bell(M(m), t + i * 0.08, 0.12, o)); break;
      case 'wrong': this.tone('square', M(55), t, 0.05, 0.14, this.filter('lowpass', 900, o)); this.tone('square', M(52), t + 0.14, 0.05, 0.3, this.filter('lowpass', 900, o)); break;
      case 'card': this.swish(t, 3000, 6000, 0.12, 0.1); this.bell(M(86), t + 0.08, 0.1, o); break;
      case 'achieve': case 'unlock': [72, 76, 79, 84, 88].forEach((m, i) => this.bell(M(m), t + i * 0.07, 0.11, o)); break;
      case 'month': this.swish(t, 1200, 4000, 0.15, 0.08); this.bell(M(91), t + 0.1, 0.12, o); this.bell(M(86), t + 0.22, 0.1, o); break;
      case 'hire': [72, 76, 79].forEach((m, i) => this.tone('triangle', M(m), t + i * 0.1, 0.12, 0.25, o)); this.bell(M(84), t + 0.32, 0.1, o); break;
      case 'deliver': this.bell(M(79), t, 0.14, o); this.bell(M(84), t + 0.16, 0.16, o); this.duckMusic(t, 0.6); break;
      case 'win': case 'gov': {
        const lp = this.filter('lowpass', 3200, o), root = name === 'gov' ? 62 : 60;
        [0, 4, 7].forEach((s, i) => this.tone('sawtooth', M(root + s + 12), t + i * 0.09, 0.07, 0.12, lp));
        [0, 4, 7, 12].forEach((s) => this.tone('sawtooth', M(root + s + 12), t + 0.3, 0.05, 1.1, lp));
        this.tone('sine', M(root - 12), t + 0.3, 0.25, 0.9, o);
        [88, 91, 96].forEach((m, i) => this.bell(M(m + root - 60), t + 0.45 + i * 0.06, 0.06, o));
        if (name === 'gov') { this.tone('sine', 110, t + 0.3, 0.4, 0.4, o, 45); this.swish(t + 0.25, 800, 5000, 0.5, 0.08); }
        this.duckMusic(t, 1.6);
        break;
      }
      case 'reject': case 'lose': {
        const lp = this.filter('lowpass', 1100, o);
        [67, 63, 60].forEach((m, i) => this.tone('square', M(m - 12), t + i * 0.2, 0.06, i === 2 ? 0.8 : 0.22, lp));
        this.tone('triangle', M(36), t + 0.4, 0.2, 0.8, o);
        this.duckMusic(t, 1.4);
        break;
      }
      case 'broke': this.tone('sine', 220, t, 0.35, 1.2, o, 50); this.swish(t, 800, 150, 0.9, 0.1); this.duckMusic(t, 2); break;
    }
  }
}

function read() { try { return localStorage.getItem(KEY); } catch { return null; } }

export const sound = new Player();
