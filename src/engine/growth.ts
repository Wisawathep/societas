// The Ansoff growth directions that run every month: the company's own SaaS product (pdev, ported
// from legacy growthMonth with the same draws) and the IT training school (div).
import { CFG } from './config';
import { expense, type MonthClose } from './finance';
import type { Rng } from './rng';
import type { GameState } from './state';

export interface Growth { k: string; m: number; seg?: string | null; mrr?: number }

/** Own SaaS product: monthly investment before launch, months of it, share of income that goes to cloud and support. */
export const SAAS = { invest: 80_000, months: 6, cloud: 0.2 };
/** Training school: set-up cost for 3 months, then monthly fixed cost, share of income paid to trainers, chance to fail. */
export const SCHOOL = { setup: 70_000, months: 3, fixed: 30_000, trainers: 0.2, start: 45_000, max: 160_000, fail: 0.03 };

/** Income from retail customers, VAT on top. */
function sell(s: GameState, c: MonthClose, label: string, a: number) {
  s.cash += a * (1 + CFG.VAT); s.vatDue = (Number(s.vatDue) || 0) + a * CFG.VAT;
  c.rev += a; c.cin += a;
  c.lines.push([label, a], ['  + VAT 7% ที่เก็บแทนรัฐ (ต้องนำส่งเดือนหน้า)', a * CFG.VAT]);
}

export function growthMonth(s: GameState, c: MonthClose, rng: Rng) {
  const g = s.growth as Growth | null | undefined;
  if (!g) return;
  const age = s.month - g.m;
  if (g.k === 'pdev') {
    if (age < SAAS.months) { expense(s, c, `ลงทุนพัฒนาสินค้า SaaS (เดือนที่ ${age + 1}/${SAAS.months})`, SAAS.invest); return; }
    if (!g.mrr) { g.mrr = 15_000; c.lines.push(['เปิดตัวสินค้า SaaS ได้ลูกค้ากลุ่มแรก', 0]); c.learn.push('mrr'); }
    else {
      const up = ((s.mkt as Record<string, number> | undefined)?.sme || 1) * (0.06 + rng() * 0.12) - (0.03 + rng() * 0.03);
      g.mrr = Math.max(0, Math.min(400_000, g.mrr * (1 + up)));
    }
    const r = Math.round(g.mrr);
    sell(s, c, 'รายได้ SaaS รายเดือน (MRR)', r);
    expense(s, c, 'ค่า Cloud และซัพพอร์ตสินค้า', Math.round(r * SAAS.cloud));
  }
  // Diversification used to be free money every month: now it needs capital, has running costs
  // and may fail (review 2026-12-22 LG-21)
  if (g.k === 'div') {
    if (age < SCHOOL.months && !g.mrr) { expense(s, c, `ลงทุนเปิดสถาบันอบรม (เดือนที่ ${age + 1}/${SCHOOL.months})`, SCHOOL.setup); return; }
    if (!g.mrr) { g.mrr = SCHOOL.start; c.lines.push(['สถาบันอบรมเปิดสอนรุ่นแรก', 0]); }
    else {
      if (rng() < SCHOOL.fail) {
        c.lines.push(['สถาบันอบรมคนสมัครไม่พอ ต้องปิดตัว เงินที่ลงไปแล้วเป็น Sunk cost CEO ได้แต้มเวลาคืน', 0]);
        c.learn.push('sunk'); s.growth = null; return;
      }
      g.mrr = Math.max(10_000, Math.min(SCHOOL.max, g.mrr * (0.9 + rng() * 0.25)));
    }
    const r = Math.round(g.mrr);
    sell(s, c, 'รายได้สถาบันอบรม', r);
    expense(s, c, 'ค่าสถานที่และผู้สอนสถาบันอบรม', SCHOOL.fixed + Math.round(r * SCHOOL.trainers));
  }
}

/** The market segment with the highest demand: its key, 'same' when all are equal, null when some tie for first (LG-17). */
export function topSegment(mkt: Record<string, unknown> | null | undefined, keys: readonly string[]): string | null {
  const v = keys.map((k) => Number(mkt?.[k]) || 1), max = Math.max(...v), top = keys.filter((_, i) => v[i] === max);
  return top.length === keys.length ? 'same' : top.length > 1 ? null : top[0]!;
}
