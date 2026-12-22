// Side Story role stories: STORY.json + ARCS.json content, the chapters played with the chapter
// rules (src/engine/side.ts), the story rules (src/engine/story.ts) and the role page screens.
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { content } from '../../src/content/side';
import * as SD from '../../src/engine/side';
import * as ST from '../../src/engine/story';
import { SideBody, type SideSnap } from '../../src/ui/side/SideStory';
import ARCS from '../../src/content/side/ARCS.json';
import LOOKS from '../../src/content/portraits.json';

type Chapter = SD.Chapter & { t: string; client: string; brief: string; end: string[]; sc: (SD.Scene & { who: [string, string]; h: string; say: string; o: SD.SceneOption[] })[] };
const C = content() as unknown as { SSR: Record<string, { s: string }>; SSORDER: string[]; SSCH: Record<string, Chapter>; SIMS: Record<string, unknown>; STORY: Record<string, ST.StoryDef> };
const looks = new Set([...Object.keys(LOOKS.role), ...Object.keys(LOOKS.client), ...Object.keys(LOOKS.exec)]);

/** Every way to play a chapter: each set of probes that fits the time, then every option path. */
function outcomes(C0: Chapter): { proc: number; out: number }[] {
  const res: { proc: number; out: number }[] = [];
  const P = C0.probes;
  for (let mask = 0; mask < 1 << P.length; mask++) {
    const R0 = SD.startRun('x', C0);
    if (P.some((p, i) => mask & (1 << i) && SD.probe(R0, C0, p.id) !== 'ok')) continue;
    R0.ph = 'scene';
    const walk = (R: SD.Run) => {
      if (R.i >= C0.sc.length) { res.push(SD.score(R)); return; }
      const n = SD.visibleOptions(C0.sc[R.i]!, R).length;
      for (let k = 0; k < n; k++) { const X = structuredClone(R); SD.pick(X, C0, k); SD.next(X, C0); walk(X); }
    };
    walk(R0);
  }
  return res;
}

describe('Side Story role stories: content', () => {
  it('every role has a story: prologue, its first chapter plus three new playable chapters, ending', () => {
    expect(Object.keys(C.STORY).sort()).toEqual([...C.SSORDER].sort());
    for (const [r, D] of Object.entries(C.STORY)) {
      expect(D.chapters, r).toEqual([1, 2, 3, 4].map((i) => r + i));
      for (const id of D.chapters) expect(C.SSCH[id]?.role, id).toBe(r);
      expect(D.prologue.p.length, r).toBeGreaterThan(0);
      expect(D.ending.p.length, r).toBeGreaterThan(0);
      expect(D.ending.p.join(' '), r).not.toMatch(/ค่าสะสม|:$/);
      expect(Object.keys(D.ending.end).sort(), r).toEqual(['bad', 'good', 'mid']);
    }
  });
  it('new chapters are built like the first ones: same meters and process dimensions, probes that matter, known cards and looks', () => {
    expect(Object.keys(ARCS)).toHaveLength(24);
    for (const [id, c] of Object.entries(ARCS as unknown as Record<string, Chapter>)) {
      const first = C.SSCH[c.role + '1']!;
      expect(c.m.map(([k]) => k), id).toEqual(first.m.map(([k]) => k));
      expect(c.dims, id).toEqual(first.dims);
      expect(c.sc.length, id).toBeGreaterThanOrEqual(4);
      expect(c.end, id).toHaveLength(3);
      expect(c.probes.reduce((a, p) => a + p.c, 0), id).toBeGreaterThan(c.time); // investigating is a choice
      const used = new Set(c.sc.flatMap((s) => s.o.flatMap((o) => [o.need, o.show]).filter(Boolean)));
      for (const p of c.probes) expect(used.has(p.id), `${id} probe ${p.id} is used`).toBe(true);
      for (const s of c.sc) {
        expect(looks.has(s.who[1]), `${id} look ${s.who[1]}`).toBe(true);
        expect(s.o.some((o) => !o.show), `${id} ${s.h}`).toBe(true);
        for (const o of s.o) {
          for (const b of [o, o.y || {}, o.n || {}]) {
            if (b.k) expect(c.cards[b.k], `${id} card ${b.k}`).toBeTruthy();
            for (const m of Object.keys(b.m || {})) expect(c.m.map(([x]) => x), id).toContain(m);
          }
        }
      }
      for (const [k, v] of Object.entries(c.cards) as [string, Record<string, string>][]) {
        expect(v.t && v.th && v.ex && v.use, k).toBeTruthy();
        expect(v.ex, k).toMatch(/^(กรณีจริง|สถานการณ์จำลอง)/);
      }
    }
  });
  it('every new chapter can end well or badly, and good process can reach grade S', () => {
    for (const id of Object.keys(ARCS)) {
      const o = outcomes(C.SSCH[id]!);
      const outs = o.map((x) => x.out), procs = o.map((x) => x.proc);
      expect(Math.max(...outs), id).toBeGreaterThanOrEqual(65);
      expect(Math.min(...outs), id).toBeLessThan(45);
      expect(Math.max(...procs), id).toBeGreaterThanOrEqual(85);
      expect(Math.min(...procs), id).toBeLessThan(50);
    }
  }, 120_000);
});

describe('Side Story answers cannot be guessed from the layout (review finding S1)', () => {
  const total = (o: SD.SceneOption, b?: SD.Branch) => Object.values({ ...o.d, ...b?.d }).reduce((a, v) => a + v, 0);
  const points = (o: SD.SceneOption) => Math.max(total(o, o.y), total(o));
  const scenes = Object.entries(C.SSCH).flatMap(([id, c]) => c.sc.map((s, i) => ({ id, i, s, best: Math.max(...s.o.map(points)) })));
  const share = (xs: typeof scenes, f: (s: (typeof scenes)[number]) => boolean) => xs.filter(f).length / xs.length;
  it('the best option is the longest, or the shortest, about as often as chance', () => {
    const len = (s: (typeof scenes)[number], pick: (...n: number[]) => number) => {
      const L = pick(...s.s.o.map((o) => o.l.length));
      return s.s.o.some((o) => o.l.length === L && points(o) === s.best);
    };
    expect(scenes.length).toBe(160);
    for (const xs of [scenes, scenes.filter((s) => s.id in ARCS), scenes.filter((s) => !(s.id in ARCS))]) {
      expect(share(xs, (s) => len(s, Math.max))).toBeLessThanOrEqual(0.45);
      expect(share(xs, (s) => len(s, Math.min))).toBeLessThanOrEqual(0.45);
    }
    expect(share(scenes, (s) => len(s, Math.max))).toBeGreaterThan(0.2);
  });
  it('options are shuffled per run: the best one comes first about one time in three', () => {
    let first = 0, all = 0;
    for (const { id, i, s, best } of scenes) for (let run = 1; run <= 20; run++) {
      const R = { ...SD.startRun(id, C.SSCH[id]!), i, f: C.SSCH[id]!.probes.map((p) => p.id) };
      const v = SD.shownOptions(s, R, run);
      expect(v.map((x) => x.n).sort()).toEqual(s.o.map((_, n) => n));
      all++; if (points(v[0]!.o) === best) first++;
    }
    expect(first / all).toBeGreaterThan(0.25);
    expect(first / all).toBeLessThan(0.45);
  });
  it('the order holds for the whole run, a revealed option does not move the others, and n picks the option shown', () => {
    for (const { id, i, s } of scenes) for (let run = 1; run <= 5; run++) {
      const C0 = C.SSCH[id]!, R = { ...SD.startRun(id, C0), i }, before = SD.shownOptions(s, R, run).map((x) => x.o.l);
      R.f = C0.probes.map((p) => p.id);
      const after = SD.shownOptions(s, R, run);
      expect(after.map((x) => x.o.l).filter((l) => before.includes(l))).toEqual(before);
      for (const { o, n } of after) { const X = structuredClone(R); SD.pick(X, C0, n); expect(X.last!.l).toBe(o.l); }
    }
  });
});

describe('Side Story role stories: facts', () => {
  it('the ending text before the result does not give it away (review finding S2)', () => {
    const told: Record<string, RegExp> = { ba: /ยืนยันแล้ว|ลบ/, sa: /ไม่มีเรื่องไหนหาย|เห็นเรื่องครบ/, dev: /จับได้ทันที/, ux: /ส่งคำขอแล้ว/, am: /45 วัน/ };
    for (const [r, x] of Object.entries(told)) expect(C.STORY[r]!.ending.p.join(' '), r).not.toMatch(x);
    expect(JSON.stringify(C.STORY)).not.toContain('(ถ้าเปิดใช้');
  });
  it('facts carry over from chapter 1 to the later chapters (review finding S3)', () => {
    const t = (id: string) => JSON.stringify(C.SSCH[id]);
    expect(t('ux1')).toContain('41%'); expect(t('ux1')).not.toContain('62%');
    expect(t('dev1')).toContain('4,200 บรรทัด'); expect(t('dev1')).not.toContain('2,000 บรรทัด');
    expect(t('sa1')).not.toMatch(/SOAP|4,000/);
    expect(t('pm1')).not.toContain('เพิ่ม 3 คน');
  });
  it('the 15 days to report a delay count from the day after its cause ends (review finding S4)', () => {
    const c = C.SSCH.pm2!, all = JSON.stringify(c);
    expect((c.cards.pm_delay as { th: string }).th).toContain('ภายใน 15 วันนับถัดจากวันที่เหตุนั้นสิ้นสุด');
    expect(all).not.toMatch(/นับจากเหตุเกิด|นับจากวันที่เกิดเหตุ|ทันกำหนด 15 วัน/);
  });
});

describe('Side Story role stories: rules', () => {
  const D = C.STORY.ba!;
  const b = (...outs: number[]) => Object.fromEntries(outs.map((out, i) => [D.chapters[i]!, { out }]));
  it('chapters open in order and the ending comes from the average outcome of all four', () => {
    expect([0, 1, 2, 3].map((i) => ST.unlocked({}, D, i))).toEqual([true, false, false, false]);
    expect([0, 1, 2, 3].map((i) => ST.unlocked(b(50, 60), D, i))).toEqual([true, true, true, false]);
    expect(ST.done(b(50, 60), D)).toBe(2);
    expect(ST.ending(b(90, 90, 90), D)).toBeNull();
    expect(ST.ending(b(70, 60, 70, 60), D)).toBe('good');
    expect(ST.outcome(b(70, 60, 70, 59), D)).toBe(65);
    expect(ST.ending(b(70, 60, 60, 50), D)).toBe('mid');
    expect(ST.ending(b(40, 50, 40, 44), D)).toBe('bad');
  });
});

describe('Side Story role stories: screens', () => {
  const S = (SS: Record<string, unknown>, view: SideSnap['view']): SideSnap => ({
    SS: { v: 1, best: {}, cards: [], cur: null, ...SS } as SideSnap['SS'], view, ov: null, ch: C.SSCH as never, roles: C.SSR as never, order: C.SSORDER,
    sims: C.SIMS as never, story: C.STORY as never,
  });
  const html = (s: SideSnap) => renderToStaticMarkup(createElement(SideBody, { S: s }));
  const best = (g: string, out: number) => ({ g, proc: 80, out, at: 1 });
  it('role page lists prologue, chapters in order (later ones locked) and a locked ending', () => {
    const h = html(S({ best: { qa1: best('A', 70) } }, { v: 'role', r: 'qa' }));
    expect(h).toContain('เนื้อเรื่อง: ' + C.STORY.qa!.t);
    expect(h).toContain('อ่านบทนำ');
    expect(h).toContain('data-id="qa2"');
    expect(h).not.toContain('data-id="qa3"');
    expect(h).toContain('เล่นบทที่ 2 ให้จบก่อน');
    expect(h).toContain('เล่นครบทั้ง 4 บทเพื่อเปิดบทจบ');
    expect(h).not.toContain('กำลังเขียนบทต่อไป');
    expect(h.match(/sschap lock/g)).toHaveLength(3);
  });
  it('after all four chapters the ending opens with its band', () => {
    const h = html(S({ best: { pm1: best('A', 80), pm2: best('S', 70), pm3: best('B', 60), pm4: best('A', 70) } }, { v: 'role', r: 'pm' }));
    expect(h).toContain('บทจบ · ตอนจบที่ดี');
    expect(h).toContain('อ่านบทจบ');
  });
  it('a chapter end offers the next chapter; the last one offers the ending', () => {
    const last = (id: string) => { const R = SD.startRun(id, C.SSCH[id]!); R.ph = 'end'; R.sc = { ds: [], proc: 60, out: 50 }; return R; };
    const h = html(S({ best: { sa1: best('B', 50) }, last: last('sa1') }, { v: 'end', r: 'sa' }));
    expect(h).toContain('บทต่อไป: ' + C.SSCH.sa2!.t);
    expect(h).toContain('data-id="sa2"');
    const all = { sa1: best('B', 50), sa2: best('B', 50), sa3: best('B', 50), sa4: best('B', 50) };
    expect(html(S({ best: all, last: last('sa4') }, { v: 'end', r: 'sa' }))).toContain('อ่านบทจบ');
  });
});
