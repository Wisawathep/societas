import { describe, expect, it } from 'vitest';
import { bankruptcyCheck, closeVat, debtService, newClose, outflow, paidUpCapital, runway, smeFor, taxYear, collectReceivables } from '../../src/engine/finance';
import { cit } from '../../src/engine/tax';
import { fresh, type GameState } from '../../src/engine/state';

const co = (over: Partial<GameState> = {}): GameState => ({
  ...fresh(),
  profile: { name: 'T', office: 'cowork', ceo: 'dev' },
  team: [{ id: 'a', n: 'A', r: 'Junior Developer', k: 3, s: 40000, m: 70, as: '' }],
  ...over,
});

describe('finance rules', () => {
  it('output VAT minus input VAT is paid next month; extra input VAT carries forward', () => {
    const s = co({ vatDue: 70000, vatIn: 6000 } as never), c = newClose(s);
    closeVat(s, c);
    expect([s.vatPrev, s.vatIn, s.vatDue]).toEqual([64000, 0, 0]);
    const t = co({ vatDue: 1000, vatIn: 6000 } as never);
    closeVat(t, newClose(t));
    expect([t.vatPrev, t.vatIn]).toEqual([0, 5000]);
  });

  it('receivables add cash incl. VAT, book WHT credit and owe the VAT', () => {
    const s = co({ month: 3, recv: [{ id: 'clinic', l: 'งวด 1', a: 97000, v: 7000, wht: 3000, m: 3 }, { id: 'clinic', l: 'งวด 2', a: 97000, v: 7000, wht: 3000, m: 4 }] });
    const c = newClose(s);
    collectReceivables(s, c);
    expect(s.cash).toBe(104000);
    expect(s.whtCredit).toBe(3000);
    expect(s.vatDue).toBe(7000);
    expect(s.recv).toHaveLength(1);
    expect(c.cin).toBe(97000);
  });

  it('OD covers a deficit, then is repaid while keeping one month of outflow in cash', () => {
    const s = co({ od: true, cash: -120000 });
    debtService(s, newClose(s));
    expect([s.cash, s.odUsed]).toEqual([0, 120000]);
    s.cash = outflow(s) + 50000;
    const c = newClose(s);
    debtService(s, c);
    // interest is charged first, then whatever is above one month of outflow pays the OD down
    expect(s.odUsed).toBeGreaterThan(70000);
    expect(s.cash).toBeCloseTo(outflow(s), -1);
    expect(runway(s)).toBeCloseTo(1, 1);
  });

  it('December closes the tax year: CIT less WHT credit and PND.51 is due in May', () => {
    const s = co({ month: 12, whtCredit: 20000, p51Paid: 30000, hist: Array.from({ length: 12 }, (_, i) => ({ m: i + 1, cash: 0, rev: 200000, cost: 100000, cin: 0, dc: 0 })) } as never);
    taxYear(s, newClose(s), false);
    // profit 1.2M -> CIT (1.2M-300k)*15% = 135,000; minus 20,000 WHT and 30,000 PND.51
    expect(s.citDue).toEqual({ a: 85000, m: 17 });
    expect(s.annual).toBe(true);
    expect((s.years as { tax: number }[])[0]!.tax).toBe(135000);
  });

  it('SME rates need paid-up capital ≤5M and revenue ≤30M, else 20% from the first baht (logic.md M5)', () => {
    expect(cit(1_200_000, false)).toBe(240000);
    const s = co({ profile: { name: 'T', fund: 'angel' }, capIn: 3_000_000 } as never);
    expect(paidUpCapital(s)).toBe(5_500_000);
    expect(smeFor(s, 1_000_000)).toBe(false);
    const f = co({ profile: { name: 'T', fund: 'loan' } } as never);
    expect(paidUpCapital(f)).toBe(1_000_000); // the family loan is debt, not capital
    expect(smeFor(f, 29_000_000)).toBe(true);
    expect(smeFor(f, 31_000_000)).toBe(false);
    const y = co({ month: 12, profile: { name: 'T', fund: 'angel' }, capIn: 3_000_000, hist: Array.from({ length: 12 }, (_, i) => ({ m: i + 1, cash: 0, rev: 200000, cost: 100000, cin: 0, dc: 0 })) } as never);
    taxYear(y, newClose(y), false);
    expect((y.years as { tax: number }[])[0]!.tax).toBe(240000);
  });

  it('the fixed deposit pledged for OD is used before the company is declared bankrupt (logic.md M7)', () => {
    const s = co({ cash: -100000, bonds: 250000, odCollat: 250000, od: true } as never), c = newClose(s);
    expect(bankruptcyCheck(s, c)).toBe(false);
    expect([s.cash, s.bonds, s.odCollat, s.over]).toEqual([150000, 0, 0, false]);
    const t = co({ cash: -300000, bonds: 250000, odCollat: 250000 } as never);
    expect(bankruptcyCheck(t)).toBe(true);
    expect(t.cash).toBe(-50000);
  });
});
