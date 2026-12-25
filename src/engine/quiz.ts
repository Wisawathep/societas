// Monthly quiz: which question comes next, the numbers in it and the order of its answers.
// Texts live in src/content/quiz.json; `live` questions use the company's own figures.
import { baht, burn, employerSso, outflow } from './finance';
import { topSegment } from './growth';
import { clamp, pick, type Rng } from './rng';
import type { GameState } from './state';
import quizJson from '../content/quiz.json';

export type QuizClass = 'fin' | 'biz' | 'sys';
export interface QuizText { k: string; c: QuizClass; q: string; live?: boolean; a?: string; w?: string[]; ex: string; card: string }
export interface Question { k: string; c: QuizClass; q: string; a: string; ex: string; card: string; opts: [text: string, right: boolean][] }
/** What the quiz needs from the company besides its state: target GM (%), cost of a work point, segment names. */
export interface QuizCompany { gm: number; costPt: number; seg: Readonly<Record<string, string>> }

export const QUIZ = quizJson.questions as readonly QuizText[];
const CLASSES: readonly QuizClass[] = ['fin', 'biz', 'sys'];

export function shuffled<T>(rng: Rng, xs: readonly T[]): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** The numbers of a live question; null when it has no single right answer now (the top segment is tied, M5). */
function liveAnswer(s: GameState, k: string, co: QuizCompany): { a: string; w: string[]; v: Record<string, string> } | null {
  // a 0% target would make every price equal and the break-even infinite (LG-25)
  const gm = clamp(co.gm, 10, 90) / 100, money = (n: number) => baht(Math.round(n / 1000) * 1000);
  const v = { gm: String(Math.round(gm * 100)) };
  if (k === 'f1') {
    const out = outflow(s), rw = out ? s.cash / out : 0, m = (n: number) => quizJson.months.replace('{n}', n.toFixed(1));
    return { a: m(rw), w: [rw * 1.5 + 1, rw / 2, rw + 3, rw * 2 + 2, rw + 5].map(m), v: { ...v, cash: baht(s.cash), out: baht(out) } };
  }
  if (k === 'f2') {
    const cost = Math.max(10000, Math.round(co.costPt / 1000) * 1000) * 20;
    return { a: money(cost / (1 - gm)), w: [1 + gm, 1, 1 + gm / 2].map((x) => money(cost * x)), v: { ...v, cost: baht(cost) } };
  }
  if (k === 'f5') {
    // gross margin already pays the people on projects, so only the rest is fixed cost (audit 2026-12-24 EV-06)
    const on = new Set(((s.deals ?? []) as { id: string; stage: string }[]).filter((d) => d.stage === 'won').map((d) => d.id));
    const f = burn(s) - s.team.filter((p) => on.has(p.as ?? '')).reduce((a, p) => a + p.s + employerSso(p, s.month), 0);
    // a wrong answer within 10% of the right one cannot be told apart (audit 2026-12-25 EV2-05)
    return { a: money(f / gm), w: [1, 1 + gm, gm, 2 + gm, 2 / gm].filter((x) => Math.abs(x * gm - 1) >= 0.1).slice(0, 4).map((x) => money(f * x)), v: { ...v, fixed: baht(f) } };
  }
  const keys = Object.keys(co.seg), top = topSegment(s.mkt as Record<string, unknown> | undefined, keys);
  if (!top) return null;
  const all = [...keys.map((x) => co.seg[x]!), quizJson.equal], a = co.seg[top] ?? quizJson.equal;
  return { a, w: all.filter((x) => x !== a), v };
}

/** One question with its four answers in play order, or null when it cannot be asked now. */
export function askQuestion(s: GameState, t: QuizText, co: QuizCompany, rng: Rng): Question | null {
  const L = t.live ? liveAnswer(s, t.k, co) : { a: t.a!, w: t.w!, v: {} as Record<string, string> };
  if (!L) return null;
  const wrong = [...new Set(L.w)].filter((x) => x !== L.a).slice(0, 3);
  if (wrong.length < 3) return null;
  const opts = shuffled(rng, [[L.a, true], ...wrong.map((x): [string, boolean] => [x, false])] as [string, boolean][]);
  return { k: t.k, c: t.c, q: t.q.replace(/\{(\w+)\}/g, (m, x: string) => L.v[x] ?? m), a: L.a, ex: t.ex, card: t.card, opts };
}

/** This month's question: the three classes take turns, unseen questions first, then any of the class. */
export function quizQuestion(s: GameState, co: QuizCompany, rng: Rng): Question {
  const past = (s.quiz as { k: string }[] | undefined) ?? [], c = CLASSES[past.length % 3]!, seen = new Set(past.map((x) => x.k));
  const pool = QUIZ.filter((t) => t.c === c && askQuestion(s, t, co, () => 0));
  return askQuestion(s, pool.find((t) => !seen.has(t.k)) ?? pick(rng, pool), co, rng)!;
}
