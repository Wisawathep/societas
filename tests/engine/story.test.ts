// Side Story role stories: content checks for STORY.json and the rules in src/engine/story.ts.
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { content } from '../../src/content/side';
import * as ST from '../../src/engine/story';
import { SideBody, type SideSnap } from '../../src/ui/side/SideStory';

const C = content() as unknown as { SSR: Record<string, { s: string }>; SSORDER: string[]; SSCH: Record<string, { cards: Record<string, unknown> }>; SIMS: Record<string, { cards: Record<string, unknown> }>; STORY: Record<string, ST.StoryDef> };
const cards = new Set([...Object.values(C.SSCH), ...Object.values(C.SIMS), ...Object.values(C.STORY)].flatMap((c) => Object.keys(c.cards)));

/** Every combination of choices in a story, with the run it ends in. */
function* all(D: ST.StoryDef): Generator<{ R: ST.StoryRun; picks: number[] }> {
  const dec = D.ch.map((c, i) => (c.o ? i : -1)).filter((i) => i >= 0);
  const rec = function* (k: number, picks: number[]): Generator<{ R: ST.StoryRun; picks: number[] }> {
    if (k === dec.length) {
      const R = ST.start(D);
      for (let g = 0; g < 20 && ST.next(R, D) !== 'end';) { if (ST.needsPick(R, D)) ST.pick(R, D, picks[dec.indexOf(R.i)]!); else g++; }
      yield { R, picks }; return;
    }
    for (let n = 0; n < D.ch[dec[k]!]!.o!.length; n++) yield* rec(k + 1, [...picks, n]);
  };
  yield* rec(0, []);
}

describe('Side Story role stories: content', () => {
  it('every role has a prologue, four decision chapters and an ending with three outcomes', () => {
    expect(Object.keys(C.STORY).sort()).toEqual([...C.SSORDER].sort());
    for (const [r, D] of Object.entries(C.STORY)) {
      expect(D.ch, r).toHaveLength(6);
      expect(D.ch.map((c) => c.n), r).toEqual([1, 2, 3, 4, 5, 6]);
      expect(D.ch[0]!.o, r).toBeUndefined();
      expect(Object.keys(D.ch[5]!.end || {}).sort(), r).toEqual(['bad', 'good', 'mid']);
      const keys = D.m.map(([k]) => k);
      expect(keys, r).toHaveLength(3);
      for (const k of D.key) expect(keys, r).toContain(k);
      for (const c of D.ch.slice(1, 5)) {
        expect(c.o!.length, `${r} ${c.n}`).toBeGreaterThanOrEqual(2);
        expect(cards.has(c.k!), `${r} ${c.n} card ${c.k}`).toBe(true);
        for (const o of c.o!) {
          expect(o.l && o.r, `${r} ${c.n}`).toBeTruthy();
          expect(o.l, `${r} ${c.n}`).not.toMatch(/^หรือ/);
          for (const k of Object.keys({ ...o.m, ...o.alt?.m })) expect(keys, `${r} ${c.n} ${k}`).toContain(k);
        }
      }
      for (const c of D.ch) {
        expect(c.p.length, `${r} ${c.n}`).toBeGreaterThan(0);
        if (c.scene) expect(C.SSCH[c.scene], c.scene).toBeTruthy();
        for (const u of c.links || []) expect(u).toMatch(/^https:\/\//);
      }
      for (const [k, v] of Object.entries(D.cards) as [string, Record<string, string>][]) {
        expect(v.t && v.th && v.ex && v.use, k).toBeTruthy();
        expect(v.ex, k).toMatch(/^(กรณีจริง|สถานการณ์จำลอง)/);
        expect(k.startsWith(r + '_'), k).toBe(true);
      }
    }
  });
});

describe('Side Story role stories: rules', () => {
  const ba = C.STORY.ba!;
  it('a decision moves the meters (kept within 0-100) and the chapter waits for it', () => {
    const R = ST.start(ba);
    expect(R.m).toEqual({ clar: 50, trust: 50, fit: 50 });
    expect(ST.next(R, ba)).toBe('ok');
    expect(R.i).toBe(1);
    expect(ST.next(R, ba)).toBe('pick');
    const p = ST.pick(R, ba, 0)!;
    expect(p.dm).toEqual({ clar: -10, fit: -10 });
    expect(p.k).toBe('ba_elicit');
    expect(ST.pick(R, ba, 1)).toBeNull();
    R.m.clar = 5; R.i = 2; ST.pick(R, ba, 0);
    expect(R.m.clar).toBe(15);
    R.m.fit = 3; R.i = 4; ST.pick(R, ba, 0);
    expect(R.m.fit).toBe(0);
  });
  it('an earlier choice changes a later option (BA: impact analysis works better with an agreed criterion)', () => {
    const go = (ch3: number) => { const R = ST.start(ba); R.picks[2] = ch3; R.i = 4; return ST.pick(R, ba, 1)!; };
    expect(go(0).dm).toEqual({ clar: 10, trust: 10, fit: 10 });
    expect(go(1).dm).toEqual({ clar: 5, trust: 5, fit: 5 });
    const R = ST.start(ba); R.picks[2] = 0; R.i = 4; ST.pick(R, ba, 1);
    expect(ST.result(R, ba, 4)!.r).toMatch(/เกณฑ์รายได้ต่อเก้าอี้/);
  });
  it('the ending comes from the two key meters; AM ending is bad after an October go-live', () => {
    const R = ST.start(ba);
    const at = (clar: number, trust: number) => { R.m = { clar, trust, fit: 50 }; return ST.ending(R, ba); };
    expect(at(70, 60)).toBe('good');
    expect(at(80, 50)).toBe('mid');
    expect(at(50, 50)).toBe('mid');
    expect(at(40, 45)).toBe('bad');
    const am = C.STORY.am!, A = ST.start(am);
    A.m = { trust: 100, safe: 100, rev: 100 };
    expect(ST.ending(A, am)).toBe('good');
    A.picks[4] = 0;
    expect(ST.ending(A, am)).toBe('bad');
  });
  it('every role can reach all three endings, and the ending is fixed on reaching the last chapter', () => {
    for (const [r, D] of Object.entries(C.STORY)) {
      const seen = new Set<string>();
      for (const { R } of all(D)) {
        expect(R.i, r).toBe(5);
        expect(R.done, r).toBe(true);
        expect(R.end, r).toBe(ST.ending(R, D));
        seen.add(R.end!);
      }
      expect([...seen].sort(), r).toEqual(['bad', 'good', 'mid']);
    }
  });
  it('starting again keeps the best ending and counts plays', () => {
    const R = ST.start(ba);
    R.best = 'mid'; R.end = 'bad';
    const R2 = ST.start(ba, R);
    expect(R2.best).toBe('mid');
    expect(R2.plays).toBe(1);
    expect(R2.i).toBe(0);
    expect(R2.picks.every((p) => p === null)).toBe(true);
  });
});

describe('Side Story role stories: screens', () => {
  const S = (SS: Record<string, unknown>, view: SideSnap['view']): SideSnap => ({
    SS: { v: 1, best: {}, cards: [], cur: null, ...SS } as SideSnap['SS'], view, ov: null, ch: C.SSCH as never, roles: C.SSR as never, order: C.SSORDER,
    sims: C.SIMS as never, story: C.STORY as never,
  });
  it('role page shows the story box above the chapters; home shows story progress', () => {
    const run = ST.start(C.STORY.qa!); run.i = 2;
    const role = renderToStaticMarkup(createElement(SideBody, { S: S({ story: { qa: run } }, { v: 'role', r: 'qa' }) }));
    expect(role).toContain('ssstory');
    expect(role).toContain(C.STORY.qa!.t);
    expect(role).toContain('อ่านต่อ');
    expect(role.indexOf('ssstory')).toBeLessThan(role.indexOf('ฉากสืบข้อมูล'));
    expect(role).not.toContain('กำลังเขียนบทต่อไป');
    const fresh = renderToStaticMarkup(createElement(SideBody, { S: S({}, { v: 'role', r: 'sa' }) }));
    expect(fresh).toContain('เริ่มอ่าน');
    expect(fresh).toContain('ยังไม่เริ่ม');
    const home = renderToStaticMarkup(createElement(SideBody, { S: S({ story: { qa: run } }, { v: 'home', r: null }) }));
    expect(home).toContain('เนื้อเรื่อง 3/6 บท');
    expect(home).toContain('เนื้อเรื่อง 6 บท');
  });
  it('a new story card is listed on the role page and opens in the card overlay', () => {
    const role = renderToStaticMarkup(createElement(SideBody, { S: S({ cards: ['ops_backup'] }, { v: 'role', r: 'ops' }) }));
    expect(role).toContain('RPO, RTO และ backup ที่ทดสอบกู้แล้ว');
    const ov = renderToStaticMarkup(createElement(SideBody, { S: { ...S({}, { v: 'role', r: 'ops' }), ov: 'ops_backup' } }));
    expect(ov).toContain('GitLab.com');
  });
});
