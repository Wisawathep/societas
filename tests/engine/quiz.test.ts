// Monthly quiz (src/engine/quiz.ts, src/content/quiz.json; review 2026-12-22 LG-24, LG-25, M5).
import { describe, expect, it } from 'vitest';
import { QUIZ, askQuestion, quizQuestion, type QuizCompany } from '../../src/engine/quiz';
import { mulberry32 } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/state';
import { CARDS } from '../../src/content/cards';

const seg = { govs: 'ภาครัฐ', sme: 'ธุรกิจ SME', corp: 'บริษัทขนาดกลาง-ใหญ่' };
const co: QuizCompany = { gm: 40, costPt: 18000, seg };
const s = (x: object = {}) => ({ month: 5, cash: 1_000_000, loan: 0, deals: [], profile: { office: 'cowork' }, team: [{ id: 'a', n: 'ก', r: 'Junior Developer', k: 2, s: 40000, m: 70 }], mkt: { govs: 1, sme: 1.2, corp: 1 }, quiz: [], ...x }) as unknown as GameState;
const text = (k: string) => QUIZ.find((q) => q.k === k)!;

describe('monthly quiz', () => {
  it('every question has four different answers, one right, no placeholder left and a real card', () => {
    for (const t of QUIZ) {
      expect(CARDS[t.card], t.k).toBeTruthy();
      const q = askQuestion(s(), t, co, mulberry32(1))!;
      expect(new Set(q.opts.map(([x]) => x)).size, t.k).toBe(4);
      expect(q.opts.filter(([, ok]) => ok), t.k).toEqual([[q.a, true]]);
      expect(q.q + q.opts.join(), t.k).not.toMatch(/\{|NaN|∞|Infinity/);
    }
    expect(new Set(QUIZ.map((q) => q.k)).size).toBe(QUIZ.length);
  });

  it('the right answer is as likely in each place (LG-24)', () => {
    const at = [0, 0, 0, 0], r = mulberry32(3), N = 8000;
    for (let i = 0; i < N; i++) at[askQuestion(s(), text('f3'), co, r)!.opts.findIndex(([, ok]) => ok)]!++;
    for (const n of at) expect(Math.abs(n / N - 0.25)).toBeLessThan(0.03);
  });

  it('a 0% margin target and an empty purse still give four answers (LG-25, M5)', () => {
    for (const gm of [0, 5, 40, 100]) for (const cash of [0, 400_000, -50_000, 1_000_000]) for (const k of ['f1', 'f2', 'f5']) {
      const q = askQuestion(s({ cash }), text(k), { ...co, gm }, mulberry32(2))!;
      expect(new Set(q.opts.map(([x]) => x)).size, `${k} ${gm} ${cash}`).toBe(4);
      expect(q.opts.join()).not.toMatch(/∞|NaN/);
    }
  });

  it('asks about the market only when one answer is right (M5)', () => {
    const ask = (mkt: object) => askQuestion(s({ mkt }), text('b5'), co, mulberry32(1));
    expect(ask({ govs: 1.2, sme: 1.2, corp: 1 })).toBeNull();
    expect(ask({ govs: 1, sme: 1, corp: 1 })!.a).toBe('ทุกกลุ่มเท่ากัน');
    expect(ask({ govs: 1, sme: 1, corp: 1.2 })!.a).toBe(seg.corp);
  });

  it('classes take turns and nothing repeats until a class is used up', () => {
    const quiz: { k: string }[] = [], r = mulberry32(5), st = s({ quiz });
    for (let i = 0; i < 24; i++) { const q = quizQuestion(st, co, r); expect(q.c).toBe(['fin', 'biz', 'sys'][i % 3]); quiz.push({ k: q.k }); }
    const seen = quiz.slice(0, 21).map((q) => q.k);
    expect(new Set(seen).size).toBe(21);
    expect(quizQuestion(st, co, r).opts).toHaveLength(4);
  });
});
