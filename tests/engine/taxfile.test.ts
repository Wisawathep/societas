// Filing and paying by hand (src/engine/taxfile.ts). New rules, so no legacy parity: without a
// desk the finance close is unchanged and finance.parity.test.ts still covers it.
import { describe, expect, it } from 'vitest';
import {
  calendarItems, closePending, closeVat, collectReceivables, forecast, newClose, payOperating, recordMonth, remitVat, taxToDate, taxYear, type MonthClose,
} from '../../src/engine/finance';
import { balanceSheet } from '../../src/engine/balance';
import {
  COLLECT_AFTER, OFFICE_FEE, checkDocs, checkForm, filingDocs, filingTotal, lateCharges, openFilings, openReturns, payReturn, returnsDue, setFiler,
  startTaxDesk, submitReturn, taxDesk, TAX_FORMS, type Filing, type FormKey,
} from '../../src/engine/taxfile';
import { fresh, type GameState } from '../../src/engine/state';

const co = (over: Record<string, unknown> = {}): GameState => ({
  ...fresh(), cash: 3_000_000,
  profile: { name: 'T', office: 'cowork', ceo: 'dev', fund: 'own' },
  team: [{ id: 'a', n: 'A', r: 'Senior Developer', k: 4, s: 80000, m: 70, as: '' }, { id: 'b', n: 'B', r: 'Junior Developer', k: 2, s: 15000, m: 70, as: '' }],
  ...over,
} as GameState);

/** One month end, finance steps only, in the order of legacy endMonth. */
function month(s: GameState): MonthClose {
  const c = newClose(s);
  collectReceivables(s, c); remitVat(s, c); calendarItems(s, c, 0); startTaxDesk(s);
  payOperating(s, c); closePending(s, c); recordMonth(s, c); taxYear(s, c, false); closeVat(s, c); openFilings(s);
  s.month++; s.freeUsed = false;
  return c;
}
const of = (s: GameState, k: FormKey) => openReturns(s).find((f) => f.k === k)!;
const agency = (f: Filing) => TAX_FORMS[f.k].agency;
const file = (s: GameState, f: Filing) => submitReturn(s, f.id, f.f);
const pay = (s: GameState, f: Filing) => payReturn(s, f.id, { agency: agency(f), code: f.code!, amount: filingTotal(f) });
const all = (s: GameState) => { for (const f of [...returnsDue(s)]) { expect(file(s, f)).toBeTruthy(); if ((f.st as string) !== 'paid') expect(pay(s, f)).toBeNull(); } };
const invoice = (s: GameState, no: number, base: number, m: number) => {
  (s.recv as unknown[]).push({ id: 'clinic', l: 'งวด', a: base * 0.97, v: base * 0.07, wht: base * 0.03, m, no });
  ((s.inv as unknown[]) ??= []).push({ no, l: 'คลินิก: งวด', base, vat: base * 0.07, st: 'open' });
};

describe('returns opened at month end', () => {
  it('keeps payroll tax and social security back and opens the forms of the month', () => {
    const s = co({ freeUsed: true, profile: { name: 'T', office: 'office', ceo: 'dev' } });
    month(s);
    expect(openReturns(s).map((f) => f.k)).toEqual(['pnd1', 'pnd3', 'pnd53', 'sso', 'pp30']);
    expect(of(s, 'pnd3').amt).toBe(1800);
    expect(of(s, 'sso').f).toMatchObject({ n: 2, pay: 32500, ee: 1625, er: 1625 });
    expect(openReturns(s).every((f) => f.due === 2)).toBe(true);
  });

  it('PP.30 uses invoices paid this month, not open ones, and carries extra input VAT', () => {
    const s = co();
    invoice(s, 1, 100_000, 1); invoice(s, 2, 200_000, 5);
    month(s);
    const f = of(s, 'pp30');
    expect(f.f).toEqual({ sales: 100_000, out: 7000, buy: 50_000, vin: 3500, carry: 0 });
    expect(f.amt).toBe(3500);
    const D = filingDocs(s, f), good = D.filter((d) => d.k.includes('pp30')).map((d) => d.id);
    expect(checkDocs(s, f, good)).toEqual({ wrong: [], missing: 0 });
    expect(checkDocs(s, f, [...good, 'o2']).wrong[0]![1]).toContain('ยังไม่จ่าย');
    expect(checkDocs(s, f, good.slice(1)).missing).toBe(1);
    month(s); month(s);
    expect(openReturns(s).filter((x) => x.k === 'pp30').at(-1)!.f.carry).toBe(3500);
  });

  it('the papers always add up to the boxes of the VAT return', () => {
    const s = co({ vatDue: 1234.4 }); // income with VAT that has no invoice (SaaS, training school)
    invoice(s, 1, 33_333, 1);
    month(s);
    const f = of(s, 'pp30'), D = filingDocs(s, f).filter((d) => d.k.includes('pp30'));
    expect(D.reduce((a, d) => a + d.v!, 0)).toBe(f.f.out! + f.f.vin!);
  });
});

describe('filing and paying', () => {
  it('needs the right numbers, then the right payee, code and amount', () => {
    const s = co(); month(s);
    const f = of(s, 'sso'), cash = s.cash;
    expect(checkForm(f, { ...f.f, er: 1 })).toEqual(['er']);
    expect(submitReturn(s, f.id, { ...f.f, er: 1 })).toBeNull();
    expect(file(s, f)!.code).toMatch(/^\d{15}$/);
    expect(s.cash).toBe(cash); // filing is not paying
    const p = { agency: 'sso' as const, code: f.code!, amount: f.amt };
    expect(payReturn(s, f.id, { ...p, agency: 'rd' })).toBe('agency');
    expect(payReturn(s, f.id, { ...p, code: '123' })).toBe('code');
    expect(payReturn(s, f.id, { ...p, amount: f.amt - 1 })).toBe('amount');
    expect(payReturn(s, f.id, p)).toBeNull();
    expect(s.cash).toBe(cash - f.amt);
    expect(f.rc).toMatchObject({ m: 2, tot: f.amt, extra: 0 });
    expect(payReturn(s, f.id, p)).toBe('code'); // never twice
  });

  it('a return with nothing to pay is done once filed; without money the bank refuses unless the OD covers it', () => {
    const s = co(); month(s);
    expect(file(s, of(s, 'pp30'))!.st).toBe('paid');
    const f = of(s, 'sso'); file(s, f);
    s.cash = 100;
    expect(pay(s, f)).toBe('cash');
    s.od = true;
    expect(pay(s, f)).toBeNull();
    expect([s.cash, s.odUsed]).toEqual([0, f.amt - 100]);
  });

  it('paid on time every month, the company ends with the cash of the automatic close less what it still owes', () => {
    const mk = () => { const s = co(); for (let i = 1; i <= 17; i++) invoice(s, i, 400_000, i); s.hist = []; return s; };
    const hand = mk(), auto = mk();
    for (let i = 0; i < 17; i++) {
      for (const s of [hand, auto]) (s.pendRev as unknown[]) = [['งาน', 400_000]];
      all(hand); month(hand);
      const c = newClose(auto);
      collectReceivables(auto, c); remitVat(auto, c); calendarItems(auto, c, 0); payOperating(auto, c); closePending(auto, c); recordMonth(auto, c); taxYear(auto, c, false); closeVat(auto, c); auto.month++;
    }
    const owed = openReturns(hand).filter((f) => f.k !== 'pp30').reduce((a, f) => a + f.amt, 0);
    expect(hand.years).toHaveLength(1);
    expect(Math.abs(hand.cash - owed - auto.cash)).toBeLessThan(25); // whole baht on the forms
  });
});

describe('late returns', () => {
  it('costs a surcharge, a VAT penalty and a fine that grow each month', () => {
    const f = { k: 'pp30' as const, amt: 10_000 };
    expect(lateCharges({ ...f, late: 0 })).toEqual({ surcharge: 0, penalty: 0, fine: 0 });
    expect(lateCharges({ ...f, late: 1 })).toEqual({ surcharge: 150, penalty: 1000, fine: 500 });
    expect(lateCharges({ ...f, late: 2 })).toEqual({ surcharge: 300, penalty: 2000, fine: 500 });
    expect(lateCharges({ k: 'sso', amt: 10_000, late: 1 })).toEqual({ surcharge: 200, penalty: 0, fine: 0 });
    expect(lateCharges({ k: 'pnd51', amt: 10_000, late: 3 }, true)).toEqual({ surcharge: 0, penalty: 2000, fine: 2000 });
  });

  it('charges paid mid-month are a cost of the month but not deductible for income tax', () => {
    const s = co(); month(s); month(s);
    const f = of(s, 'pnd1');
    expect(f.late).toBe(1);
    file(s, f); expect(pay(s, f)).toBeNull();
    const extra = f.rc!.extra, base = newClose(s).cost;
    expect(extra).toBe(Math.round(f.amt * 0.015) + 200);
    const c = month(s), h = (s.hist as { cost: number; nd?: number }[]).at(-1)!;
    expect(c.cost).toBeGreaterThan(base);
    expect(h.nd).toBe(extra);
    const t = co({ hist: [{ m: 1, cash: 0, rev: 1_000_000, cost: 100_000, cin: 0, dc: 0, nd: 50_000 }] });
    expect(taxToDate(t).open).toBe((950_000 - 300_000) * 0.15);
  });

  it('after three month ends the agency takes the money itself', () => {
    const s = co(); month(s);
    const f = of(s, 'sso');
    for (let i = 0; i < COLLECT_AFTER - 1; i++) month(s);
    expect(f.st).toBe('todo');
    const c = month(s);
    expect(f.st).toBe('paid');
    expect(c.lines.some(([l, a]) => l.includes('อายัดบัญชี') && a === -f.rc!.tot)).toBe(true);
  });

  it('no refund before PND.50 is filed', () => {
    const s = co({ month: 16, citRef: { a: 9000, m: 17 }, years: [{ y: 1, rev: 0, cost: 0, pf: 0, tax: 0, cash: 0, cards: 0, team: 1, rep: 50 }] });
    month(s);
    expect(of(s, 'pnd50').amt).toBe(0);
    month(s);
    expect(s.citRef).toEqual({ a: 9000, m: 18 });
    file(s, of(s, 'pnd50')); pay(s, of(s, 'pnd50')); // 2,000 fine for the late form
    month(s);
    expect(s.citRef).toBeNull();
  });
});

describe('accounting office, older saves, forecast and balance sheet', () => {
  it('files and pays by itself for a fee', () => {
    const s = co(); month(s); setFiler(s, 'office');
    expect(returnsDue(s)).toEqual([]);
    const c = month(s);
    expect(openReturns(s).every((f) => f.due === s.month)).toBe(true);
    expect(c.lines).toContainEqual(['ค่าบริการสำนักงานบัญชี ยื่นภาษีและประกันสังคมแทน', -OFFICE_FEE]);
  });

  it('a save without a desk pays its open VAT as before, once, then files by hand', () => {
    const s = co({ month: 8, vatPrev: 21_000, vatIn: 0, pnd51: { a: 5000, m: 8 } });
    month(s);
    expect([s.vatPrev, s.pnd51, s.p51Paid]).toEqual([0, null, 5000]);
    expect(taxDesk(s)!.by).toBe('self');
    expect(of(s, 'pp30').f.carry).toBe(0);
  });

  it('forecast counts the open returns once', () => {
    const s = co(); month(s);
    const a = forecast(s, 1)[0]!.end;
    all(s);
    expect(Math.abs(forecast(s, 1)[0]!.end - a)).toBeLessThan(1);
    month(s);
    expect(Math.abs(s.cash - a)).toBeLessThan(3);
  });

  it('paying a return on time does not change equity', () => {
    const s = co(); invoice(s, 1, 300_000, 1); month(s);
    const eq = () => balanceSheet(s, () => undefined).eq, before = eq();
    all(s);
    expect(eq()).toBeCloseTo(before, 0);
  });

  it('survives a save and load', () => {
    const s = co(); month(s);
    const t = JSON.parse(JSON.stringify(s)) as GameState;
    all(t);
    expect(returnsDue(t)).toEqual([]);
  });
});
