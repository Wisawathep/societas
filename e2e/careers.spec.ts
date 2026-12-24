import { expect, test, type Page } from '@playwright/test';

// Team screen: agree a development plan, then tell the team their six-month results.
const SHOT = process.env.CAREER_SHOTS;
const shot = async (page: Page, id: string, n: string) => { if (SHOT) await page.locator(id).screenshot({ path: `${SHOT}/${n}.png` }); };
const closeAll = async (page: Page) => { for (let i = 0; i < 25 && (await page.locator('#modal.open').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(80); } };

test('plans a career and reviews the team after six months', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { let a = 7; Math.random = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; });
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('CareerCo');
  await page.locator('input[name=sFund][value=angel]').check(); // no project for six months: needs the cash
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await closeAll(page);
  const month = async () => {
    await page.locator('#bEnd').click();
    // postponed decisions come back first; then the question about the time left
    for (let i = 0; i < 20; i++) {
      if (await page.locator('#yEnd').count()) { await page.locator('#yEnd').click(); break; }
      const pick = page.locator('#mbox [data-act="ev"], #mbox [data-act="annualdo"]').first();
      if (await pick.count()) await pick.click(); else await closeAll(page);
      await page.waitForTimeout(80);
      if (!(await page.locator('#modal.open').count())) await page.locator('#bEnd').click();
    }
    await closeAll(page);
  };
  await month();
  await page.evaluate(() => { location.hash = 'team'; });
  await closeAll(page);
  const careers = page.locator('#careers'), review = page.locator('#review');
  await expect(careers.locator('.cpath').first()).toContainText('ยังไม่รู้ว่าอยากโตทางไหน');

  // a plan: no track chosen yet, so it cannot be agreed
  await careers.getByRole('button', { name: /^วางแผนพัฒนาให้/ }).first().click();
  await expect(careers.getByRole('button', { name: 'เลือกสายก่อน' })).toBeDisabled();
  await careers.getByLabel(/สายผู้เชี่ยวชาญ/).check();
  await careers.getByLabel(/เรียนคอร์สเสริม/).check();
  await shot(page, '#careers', '1-plan');
  await careers.getByRole('button', { name: 'ตกลงแผน (1)' }).click();
  await closeAll(page);
  await expect(careers.locator('.cpath').first()).toContainText('0.00/4 แต้ม');
  await expect(careers.locator('.cpath').first()).toContainText('เรียนคอร์ส');

  // the split may change in the first month of the round only
  await review.getByLabel(/เน้นผลร่วมของทีม/).check();
  await closeAll(page);
  await expect(review.getByLabel(/เน้นผลร่วมของทีม/)).toBeChecked();
  await month();
  await page.evaluate(() => { location.hash = 'team'; });
  await closeAll(page);
  await expect(careers.locator('.cpath').first()).not.toContainText('0.00/4 แต้ม');
  await review.getByLabel(/เน้นผลงานส่วนตัว/).check();
  await closeAll(page);
  await expect(review).toContainText('เกณฑ์ใหม่เริ่มรอบหน้า');

  for (let i = 0; i < 4; i++) await month();
  await page.evaluate(() => { location.hash = 'hq'; });
  await closeAll(page);
  const more = page.locator('#dDec details:not([open]) > summary');
  if (await more.count()) await more.first().click();
  await page.locator('#dDec [data-go="team"]', { hasText: 'ไปหน้าทีม' }).first().click();
  await closeAll(page);
  await expect(review).toContainText('ผลร่วมของทีม 70%');
  await shot(page, '#review', '2-review');
  await review.getByRole('button', { name: /^แจ้งผลให้ทีม/ }).click();
  await expect(review.getByRole('alert')).toContainText('ยังไม่ได้เลือกผลอีก');
  // nobody had a project: rating them low is wrong, and calibration says so
  for (const f of await review.locator('.rvp').all()) await f.getByLabel('ต่ำกว่าที่ตกลง').check();
  await review.getByRole('button', { name: /^เทียบคะแนนก่อนแจ้ง/ }).click();
  await closeAll(page);
  await expect(review).toContainText('ผลที่เลือกไว้ตอนนั้นไม่ตรงกับหลักฐาน');
  await shot(page, '#review', '3-calibrated');
  for (const f of await review.locator('.rvp').all()) await f.getByLabel('ยังประเมินไม่ได้').check();
  await review.getByRole('button', { name: /^แจ้งผลให้ทีม/ }).click();
  await closeAll(page);
  await expect(review.locator('details')).toContainText('ตรงกับหลักฐาน');
  await expect(review.locator('.rvp')).toHaveCount(0);
  await shot(page, '#review', '4-result');
  if (SHOT) { await page.setViewportSize({ width: 390, height: 844 }); await shot(page, '#careers', '5-phone'); await shot(page, '#review', '6-phone-review'); }
  expect(errors).toEqual([]);
});
