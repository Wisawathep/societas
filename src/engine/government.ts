// Government tender money that moves at month end outside the bid itself, with its ledger lines
// (review 2026-12-22 LG-23: the month summary has to add up to the change in cash).
import { CFG } from './config';
import { expense, type Line, type MonthClose } from './finance';
import type { GameState } from './state';

const num = (x: unknown) => (typeof x === 'number' ? x : 0);

/** Lock (amount > 0) or give back (amount < 0) a bid or performance bond. */
export function moveBond(s: GameState, lines: Line[], amount: number, label: string) {
  if (!amount) return;
  s.cash -= amount;
  s.bonds = num(s.bonds) + amount;
  lines.push([label, -amount]);
}

/** Yearly fee of the state guarantee (TCG) behind the overdraft (review logic.md L1). */
export function odGuaranteeFee(s: GameState, c: MonthClose) {
  const from = num(s.tcgM);
  if (from && s.od && s.month > from && (s.month - from) % 12 === 0)
    expense(s, c, 'ค่าธรรมเนียม บสย. ค้ำประกัน OD รายปี', Math.round(CFG.OD_LIMIT * 0.0175));
}
