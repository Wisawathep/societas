import { describe, expect, it } from 'vitest';
import { addIncome, bankruptcyCheck, burn, closePending, lossCarried, calendarItems, closeVat, forecast, inputVat, debtService, newClose, outflow, paidUpCapital, payOperating, runway, smeFor, taxToDate, taxYear, collectReceivables } from '../../src/engine/finance';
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
    const reserve = burn(s) + Math.min(s.loan, 30000); s.cash = reserve + 50000;
    const c = newClose(s);
    debtService(s, c);
    // interest is charged first, then whatever is above one month of outflow pays the OD down
    expect(s.odUsed).toBeGreaterThan(70000);
    expect(s.cash).toBeCloseTo(reserve, -1);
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

  it('the fixed deposit pledged for OD pays the OD first, then saves the company with what is left (logic.md M7, audit 2026-12-24 FN-04)', () => {
    // the whole line is used: the bank keeps the deposit
    const s = co({ cash: -100000, bonds: 250000, odCollat: 250000, od: true, odUsed: 500000 } as never), c = newClose(s);
    expect(bankruptcyCheck(s, c)).toBe(true);
    expect([s.cash, s.bonds, s.odCollat, s.odUsed, s.od]).toEqual([-100000, 0, 0, 250000, false]);
    // nothing owed: the deposit comes back, the summary lines and the history show the real cash, the line closes
    const r = co({ month: 5, cash: -100000, bonds: 250000, odCollat: 250000, od: false, hist: [{ m: 5, cash: -100000, rev: 0, cost: 0, cin: 0, dc: 0 }] } as never), k = newClose(r);
    expect(bankruptcyCheck(r, k)).toBe(false);
    expect([r.cash, r.od, k.lines.reduce((a, l) => a + l[1], 0), (r.hist as { cash: number }[])[0]!.cash]).toEqual([150000, false, 250000, 150000]);
    const t = co({ cash: -300000, bonds: 250000, odCollat: 250000 } as never);
    expect(bankruptcyCheck(t)).toBe(true);
    expect(t.cash).toBe(-50000);
  });

  it('OD left over is drawn before the company is declared bankrupt (review 2026-12-22 LG-01)', () => {
    // a tender won at month end takes its performance bond after debtService drew the OD
    const s = co({ month: 5, cash: -52000, od: true, odUsed: 0, hist: [{ m: 5, cash: -52000, rev: 0, cost: 0, cin: 0, dc: 0 }] } as never), c = newClose(s);
    expect(bankruptcyCheck(s, c)).toBe(false);
    expect([s.cash, s.odUsed, !!s.over, !!s.broke]).toEqual([0, 52000, false, false]);
    expect(c.lines).toEqual([['เบิก OD เพิ่มมาปิดยอดติดลบสิ้นเดือน', 52000]]);
    expect((s.hist as { cash: number }[])[0]!.cash).toBe(0);
    // only what is left of the limit; then the pledged deposit; then it is over
    const t = co({ cash: -300000, od: true, odUsed: 450000, bonds: 250000, odCollat: 250000 } as never);
    expect(bankruptcyCheck(t)).toBe(true); // the deposit goes to the bank: 500,000 owed, 250,000 covered
    expect([t.cash, t.odUsed, t.odCollat]).toEqual([-250000, 250000, 0]);
    const u = co({ cash: -60000, od: true, odUsed: 450000 } as never);
    expect(bankruptcyCheck(u)).toBe(true);
    expect([u.cash, u.odUsed, u.broke]).toEqual([-10000, 500000, true]);
    const v = co({ cash: -1 } as never); // no OD opened
    expect(bankruptcyCheck(v)).toBe(true);
  });

  it('input VAT only on tools and co-working; own-office rent is VAT-exempt (logic.md M6)', () => {
    const vin = (office: string) => { const s = co({ profile: { name: 'T', office, ceo: 'dev' } }); payOperating(s, newClose(s)); return s.vatIn as number; };
    expect(vin('cowork')).toBe(Math.round((35000 + 15000) * 0.07));
    expect(vin('office')).toBe(Math.round(15000 * 0.07));
    expect(vin('wfh')).toBe(Math.round(15000 * 0.07));
  });

  it('tax to date adds closed years as filed and this year on its own bands (logic.md M1)', () => {
    const hist = Array.from({ length: 30 }, (_, i) => ({ m: i + 1, cash: 0, rev: 200000, cost: 100000, cin: 0, dc: 0 }));
    const s = co({ month: 31, hist, years: [{ y: 1, tax: 135000 }, { y: 2, tax: 135000 }], whtCredit: 50000, whtUsed: 30000 } as never);
    // 6 months of year 3: profit 600k -> (600k-300k)*15% = 45,000, not cit(3M) on the whole game
    expect(taxToDate(s)).toEqual({ closed: 270000, open: 45000, credit: 20000, sme: true, loss: 0 });
  });

  it('a loss lowers the tax of the next 5 years, oldest first (review 2026-12-22 LG-05)', () => {
    expect(lossCarried([{ y: 1, pf: -500000 }], 2)).toBe(500000);
    expect(lossCarried([{ y: 1, pf: -500000 }, { y: 2, pf: 200000 }], 3)).toBe(300000);
    expect(lossCarried([{ y: 1, pf: -500000 }], 6)).toBe(500000);
    expect(lossCarried([{ y: 1, pf: -500000 }], 7)).toBe(0); // expired
    expect(lossCarried([{ y: 1, pf: -500000 }, { y: 5, pf: -100000 }, { y: 6, pf: 450000 }], 7)).toBe(100000);
    const year2 = (m: number) => Array.from({ length: m - 12 }, (_, i) => ({ m: 13 + i, cash: 0, rev: 200000, cost: 100000, cin: 0, dc: 0 }));
    const years = [{ y: 1, pf: -500000, tax: 0 }];
    const half = co({ month: 18, hist: year2(18), years: [...years] } as never);
    taxYear(half, newClose(half), false);
    // estimate for the year: 1.2M - 0.5M loss = 700k -> 60,000 tax, half of it now
    expect((half.pnd51 as { a: number }).a).toBe(30000);
    const end = co({ month: 24, hist: year2(24), years: [...years] } as never), c = newClose(end);
    taxYear(end, c, false);
    expect((end.years as { tax: number; loss: number }[])[1]).toMatchObject({ tax: 60000, loss: 500000 });
    expect(String(c.lines.at(-1)![0])).toContain('หักขาดทุนสะสมยกมา');
    expect(taxToDate(end)).toMatchObject({ closed: 60000, open: 0, loss: 0 });
  });

  it('income and costs booked between month ends join the month (review 2026-12-22 LG-06)', () => {
    const s = co({ pend: [['ค่าที่ปรึกษา', 20000]] } as never), c = newClose(s);
    addIncome(s, 'ค่า PoC', 150000);
    closePending(s, c);
    expect([c.rev, c.cost, s.cash]).toEqual([150000, 20000, 0]); // cash comes with the receivable
    expect([s.pend, s.pendRev]).toEqual([[], []]);
    const again = newClose(s);
    closePending(s, again);
    expect([again.rev, again.cost, again.lines.length]).toEqual([0, 0, 0]);
  });

  it('a lost startup receivable is written off with its WHT (logic.md L2)', () => {
    const s = co({ month: 5, deals: [{ id: 'startup', stage: 'won', bust: true }], recv: [{ id: 'startup', l: 'งวด', a: 97000, v: 7000, wht: 3000, m: 5 }] } as never), c = newClose(s);
    collectReceivables(s, c);
    expect(c.cost).toBe(100000);
    expect(s.cash).toBe(0);
  });

  it('subcontract income is billed with VAT and WHT and paid next month (logic.md L3)', () => {
    const s = co({ month: 4, sub: { fee: 100000, until: 6, ids: [] } } as never), c = newClose(s);
    calendarItems(s, c, 0);
    expect([s.cash, c.rev, c.cin]).toEqual([0, 100000, 0]);
    const r = (s.recv as { id: string; a: number; v: number; wht: number; m: number }[])[0]!;
    expect([r.id, r.m]).toEqual(['sub', 5]);
    expect([r.a, r.v, r.wht].map(Math.round)).toEqual([97000, 7000, 3000]);
  });

  it('forecast counts input VAT, scheduled tax, the April audit fee and a CIT refund (logic.md L4)', () => {
    const s = co({ month: 15, cash: 1_000_000, pnd51: null, citDue: { a: 50000, m: 17 }, citRef: { a: 20000, m: 18 } } as never);
    const f = forecast(s, 4), out = outflow(s), vin = inputVat(s);
    expect(f[0]!.out).toBeCloseTo(out + vin, 6); // March
    expect(f[1]!.out).toBeCloseTo(out + vin + 35000, 6); // April audit fee
    expect(f[2]!.out).toBeCloseTo(out + vin + 50000, 6); // PND.50
    expect(f[3]!.rin).toBe(20000); // refund
  });
});
