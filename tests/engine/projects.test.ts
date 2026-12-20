import { describe, expect, it } from 'vitest';
import { addReceivable, netPrice, vatIncluded, type Deal } from '../../src/engine/projects';
import { fresh } from '../../src/engine/state';

describe('project billing', () => {
  it('government prices include VAT; private prices do not (logic.md H1)', () => {
    expect(vatIncluded({ type: 'gov' })).toBe(true);
    expect(vatIncluded({ type: 'govs' })).toBe(true);
    expect(netPrice(2_140_000, { type: 'gov' })).toBeCloseTo(2_000_000, 6);
    expect(netPrice(2_140_000, { type: 'sme' })).toBe(2_140_000);
    const s = fresh();
    s.month = 30; // after e-WHT years, normal WHT
    const d = { id: 'gov', stage: 'won', price: 2_140_000 } as Deal;
    addReceivable(s, d, { type: 'gov', who: 'หน่วยงาน' } as never, 0.3, 'งวดที่ 1', 31);
    const r = (s.recv as { a: number; v: number; wht: number }[])[0]!;
    // the agency pays 30% of the VAT-inclusive price: 600,000 + 42,000 VAT, less 1% WHT on 600,000
    expect(r.v).toBeCloseTo(42000, 6);
    expect(r.a + r.wht).toBeCloseTo(600000, 6);
    expect(r.a + r.v).toBeCloseTo(2_140_000 * 0.3 - r.wht, 6);
  });
});
