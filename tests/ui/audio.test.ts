import { describe, expect, it } from 'vitest';
import AUDIO from '../../src/content/audio.json';
import SSR from '../../src/content/side/SSR.json';
import { bar, barSeconds, cutinSfx, modalSfx, parseSettings, QUALITY, roleByColour, SCENES, sceneFor, stepTime, themeFor } from '../../src/ui/audio/music';
import { SFX } from '../../src/ui/audio/player';

const W = { title: false, side: null, view: 'hq', modal: null };

describe('scene music', () => {
  it('maps screens, pop-ups and Side Story to scenes', () => {
    expect(sceneFor({ ...W, title: true })).toBe('title');
    expect(sceneFor(W)).toBe('office');
    expect(sceneFor({ ...W, view: 'sales' })).toBe('sales');
    expect(sceneFor({ ...W, view: 'finance' })).toBe('finance');
    expect(sceneFor({ ...W, view: 'codex' })).toBe('learn');
    expect(sceneFor({ ...W, modal: 'meet' })).toBe('meeting');
    expect(sceneFor({ ...W, modal: 'bidPrep' })).toBe('bidding');
    expect(sceneFor({ ...W, modal: 'card' })).toBe('office');
    expect(sceneFor({ ...W, title: true, side: '' })).toBe('side');
    expect(sceneFor({ ...W, side: 'qa', modal: 'meet' })).toBe('side:qa');
  });
  it('every view and pop-up scene has a theme', () => {
    for (const s of [...Object.values(AUDIO.views), ...Object.values(AUDIO.modalScenes)]) expect(SCENES[s], s).toBeTruthy();
  });
  it('gives each Side Story role its own key and lead, found by its accent colour', () => {
    for (const [k, r] of Object.entries(SSR as Record<string, { c: string }>)) {
      expect(roleByColour(r.c)).toBe(k);
      expect(roleByColour(' ' + r.c.toLowerCase())).toBe(k);
      expect(themeFor('side:' + k).lead).toBe((AUDIO.sideRoles as Record<string, { lead: string }>)[k]!.lead);
    }
    expect(roleByColour('#123456')).toBe('');
    expect(themeFor('side:dev').key).toBe(SCENES.side!.key + 4);
  });
  it('builds the same bars every time, inside the bar and in range', () => {
    for (const [k, t] of Object.entries(SCENES)) {
      for (const p of [t.bass, t.keys, t.arp, t.kick, t.snare, t.hat]) expect(p === '' || p.length === 16, k).toBe(true);
      for (const [, q] of t.chords) expect(QUALITY[q], `${k} ${q}`).toBeTruthy();
      for (let n = 0; n < 8; n++) {
        const a = bar(t, n);
        expect(a).toEqual(bar(t, n));
        for (const x of a) {
          expect(x.step + (x.inst === 'pad' ? 0 : x.len)).toBeLessThanOrEqual(16);
          if (x.midi) { expect(x.midi).toBeGreaterThan(20); expect(x.midi).toBeLessThan(110); }
        }
      }
      expect(stepTime(t, 16)).toBeCloseTo(barSeconds(t));
    }
  });
});

describe('sound effects', () => {
  it('names only effects the player knows', () => {
    const known = new Set<string>(SFX);
    for (const s of [...Object.values(AUDIO.modalSfx), ...Object.values(AUDIO.cutinSfx), 'open']) expect(known.has(s), s).toBe(true);
    expect(modalSfx('signed')).toBe('win');
    expect(modalSfx('propLost')).toBe('reject');
    expect(modalSfx('gate')).toBe('open');
    expect(cutinSfx('gov')).toBe('gov');
    expect(cutinSfx('nope')).toBeNull();
  });
});

describe('settings', () => {
  it('falls back to defaults on bad data', () => {
    expect(parseSettings(null)).toEqual({ on: true, music: 0.5, sfx: 0.7 });
    expect(parseSettings('{"on":false,"music":0.2,"sfx":7}')).toEqual({ on: false, music: 0.2, sfx: 0.7 });
    expect(parseSettings('junk')).toEqual({ on: true, music: 0.5, sfx: 0.7 });
  });
});

describe('track files', () => {
  it('every scene file is in public/ and credited as CC0 with its source', async () => {
    const { existsSync } = await import('node:fs');
    const { credits } = await import('../../src/ui/audio/music');
    for (const [k, t] of Object.entries(SCENES)) {
      if (!t.file) continue;
      expect(existsSync('public/' + t.file), k).toBe(true);
      expect(t.track?.licence, k).toBe('CC0');
      expect(t.track?.url, k).toMatch(/^https:\/\/opengameart\.org\/content\//);
    }
    expect(credits().length).toBe(new Set(Object.values(SCENES).map((t) => t.file).filter(Boolean)).size);
  });
});
