import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Filing and paying by hand on the finance screen: papers, form, submit, bank, receipt.
const SHOT = process.env.TAX_SHOTS;
const shot = async (page: Page, n: string) => { if (SHOT) await page.locator('#taxdesk').screenshot({ path: `${SHOT}/${n}.png` }); };
const closeAll = async (page: Page) => { for (let i = 0; i < 25 && (await page.locator('#modal.open').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(80); } };

test('files PP.30 and social security by hand after the first month', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // the same company every run
  await page.addInitScript(() => { let a = 7; Math.random = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; });
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('TaxCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await closeAll(page);
  await page.locator('#bEnd').click();
  await page.locator('#yEnd').click();
  await closeAll(page);
  await page.locator('#dDec [data-go="finance"]', { hasText: 'ไปยื่นแบบ' }).click();
  await closeAll(page);
  const desk = page.locator('#taxdesk'), row = (code: string) => desk.locator('tr', { hasText: code }).getByRole('button');
  await expect(row('ภ.พ.30')).toBeVisible();
  await shot(page, '1-list');

  // PP.30: no sales yet, still has to be filed; a paper that does not belong is refused with the reason
  await row('ภ.พ.30').click();
  await desk.getByLabel(/ทะเบียนเงินเดือน/).check();
  await desk.getByRole('button', { name: 'ใช้เอกสารชุดนี้' }).click();
  await expect(desk.getByRole('alert')).toContainText('เงินเดือนไม่อยู่ในระบบ VAT');
  await shot(page, '2-papers');
  await desk.getByLabel(/ทะเบียนเงินเดือน/).uncheck();
  for (const b of await desk.getByLabel(/ใบกำกับภาษีซื้อ/).all()) await b.check();
  await desk.getByRole('button', { name: 'ใช้เอกสารชุดนี้' }).click();
  const text = (await desk.locator('details').first().textContent())!;
  const nums = (re: RegExp) => [...text.matchAll(re)].reduce((a, m) => a + Number(m[1]!.replace(/,/g, '')), 0);
  const buy = nums(/ยอดก่อนภาษี ([\d,]+)/g), vin = nums(/VAT ([\d,]+)/g);
  await page.locator('#tx-sales').fill('0'); await page.locator('#tx-out').fill('0'); await page.locator('#tx-carry').fill('0');
  await page.locator('#tx-buy').fill(String(buy)); await page.locator('#tx-vin').fill('1');
  await desk.getByRole('button', { name: 'ไปตรวจทาน' }).click();
  await expect(page.locator('#tx-vin')).toHaveAttribute('aria-invalid', 'true');
  await shot(page, '3-form');
  await page.locator('#tx-vin').fill(vin.toLocaleString('en-US'));
  await desk.getByRole('button', { name: 'ไปตรวจทาน' }).click();
  await expect(desk.getByRole('button', { name: 'ยื่นแบบออนไลน์' })).toBeDisabled();
  await desk.getByLabel(/ข้าพเจ้าขอรับรอง/).check();
  await shot(page, '4-review');
  await desk.getByRole('button', { name: 'ยื่นแบบออนไลน์' }).click();
  await expect(desk.getByRole('status')).toContainText('ภ.พ.30 เสร็จแล้ว');

  // social security: has money to pay, so the Pay-in Slip goes to the bank
  await row('สปส.1-10').click();
  await desk.getByLabel(/ทะเบียนเงินเดือน/).check();
  await desk.getByRole('button', { name: 'ใช้เอกสารชุดนี้' }).click();
  const t = (await desk.locator('details').first().textContent())!, after = (l: string) => new RegExp(l + ' ([\\d,]+)').exec(t)![1]!;
  await page.locator('#tx-n').fill(/พนักงาน (\d+) คน/.exec(t)![1]!);
  await page.locator('#tx-pay').fill(after('ค่าจ้างที่ใช้คำนวณประกันสังคม'));
  await page.locator('#tx-ee').fill(after('หักประกันสังคมจากพนักงาน'));
  await page.locator('#tx-er').fill(after('ประกันสังคมส่วนนายจ้าง'));
  await desk.getByRole('button', { name: 'ไปตรวจทาน' }).click();
  await desk.getByLabel(/ข้าพเจ้าขอรับรอง/).check();
  await desk.getByRole('button', { name: 'ยื่นแบบออนไลน์' }).click();
  await closeAll(page);
  const code = (await desk.locator('.txcode').textContent())!, amount = (await desk.locator('.txslip tr', { hasText: 'ยอดที่ต้องชำระ' }).locator('td').last().textContent())!;
  await desk.getByRole('button', { name: 'Internet Banking' }).click();
  await page.locator('#tx-ag').selectOption('rd');
  await page.locator('#tx-code').fill(code);
  await page.locator('#tx-amt').fill(amount);
  await desk.getByRole('button', { name: 'ยืนยันการโอนเงิน' }).click();
  await expect(desk.getByRole('alert')).toContainText('หน่วยงานผู้รับเงิน');
  await shot(page, '5-bank');
  await page.locator('#tx-ag').selectOption('sso');
  await desk.getByRole('button', { name: 'ยืนยันการโอนเงิน' }).click();
  await closeAll(page);
  await expect(desk).toContainText('แฟ้มใบเสร็จ');
  await expect(row('สปส.1-10')).toHaveCount(0);
  await shot(page, '6-receipt');

  // what is left unfiled is asked about before the month ends, and is late after it
  if (await row('ภ.ง.ด.1').count()) {
    await page.locator('#bEnd').click();
    await expect(page.locator('#mbox')).toContainText('ยังไม่ได้ยื่นและจ่าย ภ.ง.ด.1');
    await page.locator('#yEnd').click();
    await closeAll(page);
    await expect(desk).toContainText('เลยกำหนด 1 เดือน');
    await shot(page, '7-late');
  }
  expect(errors).toEqual([]);
});

/** A fake artifact DB holding these documents. */
const withDocs = (page: Page, docs: Record<string, unknown>) => page.addInitScript((d) => {
  const ref = (p: string) => ({ get: async () => ({ exists: p in d, data: () => d[p] }), set: async (v: unknown) => { d[p] = v; }, delete: async () => { delete d[p]; } });
  const col = () => ({ orderBy: () => col(), limit: () => col(), get: async () => ({ docs: [] }) });
  Object.assign(window, { __docs: d, claude: { use: async (c: string) => (c === 'db' ? { doc: ref, collection: col } : null) } });
}, docs);

test('phone: files the yearly income tax return from the accounts and pays by QR; the receipt is saved', async ({ browser }) => {
  const first = await browser.newPage();
  await withDocs(first, { 'saves/meta': { cur: 1 } });
  await first.goto('/');
  await first.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await first.locator('#sName').fill('TaxCo');
  for (let i = 0; i < 3; i++) await first.locator('#mbox button.pri').last().click();
  const read = (p: Page) => p.evaluate(() => JSON.parse((window as unknown as { __docs: Record<string, { state?: string }> }).__docs['saves/slot1']?.state ?? 'null'));
  await expect.poll(async () => !!(await read(first))).toBe(true);
  const s = await read(first);
  await first.close();
  const f = { pf: 1_000_000, loss: 100_000, tax: 90_000, wht: 20_000, p51: 30_000, sme: 1 };
  Object.assign(s, {
    month: 17, cash: 900_000, queue: [], event: null, citDue: { a: 40_000, m: 17 },
    taxd: { by: 'self', seq: 1, carry: 0, nd: 0, held: null, docs: {}, list: [{ id: 't1', k: 'pnd50', m: 16, due: 17, amt: 40_000, f, st: 'todo', late: 0 }] },
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await withDocs(page, { 'saves/meta': { cur: 1 }, 'saves/slot1': { state: JSON.stringify(s), month: 17, at: 1 } });
  await page.goto('/#finance');
  const desk = page.locator('#taxdesk');
  await expect(desk).toBeVisible();
  await closeAll(page);
  await desk.getByRole('button', { name: 'เริ่มยื่น' }).click();
  await shot(page, '8-cit');
  // every figure of the accounts is inside the panel on a phone
  expect(await desk.evaluate((d) => Math.max(...[...d.querySelectorAll('td')].map((x) => x.getBoundingClientRect().right)) - d.getBoundingClientRect().right)).toBeLessThanOrEqual(0);
  await desk.getByRole('button', { name: 'ไปกรอกแบบ' }).click();
  for (const k of ['pf', 'loss', 'tax', 'wht', 'p51'] as const) await page.locator(`#tx-${k}`).fill(String(f[k]));
  await shot(page, '9-cit-form');
  await desk.getByRole('button', { name: 'ไปตรวจทาน' }).click();
  await desk.getByLabel(/ข้าพเจ้าขอรับรอง/).check();
  await desk.getByRole('button', { name: 'ยื่นแบบออนไลน์' }).click();
  await closeAll(page);
  await desk.getByRole('button', { name: /สแกน QR/ }).click();
  await desk.getByLabel(/ตรวจแล้วว่าผู้รับเงิน/).check();
  await shot(page, '10-qr');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await desk.getByRole('button', { name: 'ยืนยันการโอนเงิน' }).click();
  await closeAll(page);
  await expect(desk).toContainText('แฟ้มใบเสร็จ');
  await expect.poll(async () => { const x = await read(page); return [x.cash, x.citDue, x.taxd.list[0].st]; }).toEqual([860_000, null, 'paid']);
});
