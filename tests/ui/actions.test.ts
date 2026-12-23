// Buttons that cannot be used say why (review 2026-12-22 U14); a proposal that is due (F13).
import { describe, expect, it } from 'vitest';
import { actionLabels } from '../../src/ui/actions';
import { dueProposal, fresh, type GameState } from '../../src/engine';

const st = (x: object) => ({ ...fresh(), month: 3, ...x }) as GameState;

describe('actionLabels (U14)', () => {
  it('free, used this month, game over', () => {
    expect(actionLabels(st({})).aLead).toEqual({ t: 'หาลูกค้าใหม่ (1)', off: false });
    expect(actionLabels(st({ prospect: 3 })).aLead2).toEqual({ t: 'หาลูกค้าใหม่ (ใช้แล้วเดือนนี้)', off: true });
    expect(actionLabels(st({ over: 'broke' })).aFree).toEqual({ t: 'จ้างฟรีแลนซ์ (จบเกมแล้ว)', off: true });
  });
  it('the OD button closes a line with a deposit', () => {
    expect(actionLabels(st({ od: true, odCollat: 0 })).aOD).toEqual({ t: 'ขอวงเงิน OD (มีวงเงินแล้ว)', off: true });
    expect(actionLabels(st({ od: true, odCollat: 5 })).aOD!.off).toBe(false);
  });
});

describe('dueProposal (F13)', () => {
  const d = (x: object) => ({ id: 'a', stage: 'proposed', decide: 3, ...x }), cl = { a: { type: 'priv' }, g: { type: 'gov' } };
  const due = (x: object, s: object = {}) => !!dueProposal(st({ deals: [d(x)], ...s }), cl);
  it('only a private proposal whose time has come and that is not in negotiation', () => {
    expect([due({}), due({ decide: 4 }), due({ negP: true }), due({ negS: {} }), due({ id: 'g' }), due({ stage: 'won' }), due({}, { over: 'x' })])
      .toEqual([true, false, false, false, false, false, false]);
  });
});
