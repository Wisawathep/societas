import { expect, test, type Page } from '@playwright/test';

// Strategy screen: split the quarter's capacity, put a process in place, and see both at month end.
const closeAll = async (page: Page) => { for (let i = 0; i < 25 && (await page.locator('#modal.open').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(80); } };

test('splits the quarter and starts a process', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { let a = 7; Math.random = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; });
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('OrgCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await closeAll(page);
  await page.evaluate(() => { location.hash = 'strategy'; });
  const split = page.locator('#qsplit'), org = page.locator('#orglv'), use = split.locator('button.pri');
  await split.locator('#osI').selectOption('40'); await split.locator('#osE').selectOption('30');
  await expect(use).toBeDisabled();
  await expect(split.getByRole('alert')).toContainText('60%');
  await split.locator('#osI').selectOption('20'); await split.locator('#osE').selectOption('10');
  await use.click(); await closeAll(page);
  await expect(split).toContainText('ตัดสินใจแล้ว');
  await split.locator('#osI').selectOption('10');
  await expect(use).toHaveText('ใช้สัดส่วนนี้ (1)');
  const people = org.locator('.oproc', { hasText: 'คุยกับทีมสม่ำเสมอ' });
  await people.getByRole('button', { name: 'เริ่มใช้ (1)' }).click(); await closeAll(page);
  await expect(page.locator('#sbApN')).toContainText('9');
  await page.locator('#bEnd').click(); await page.locator('#yEnd').click();
  await expect(page.locator('#mbox')).toContainText('ระบบงานที่เดือนนี้ไม่ได้ทำตาม: คุยกับทีมสม่ำเสมอ');
  await closeAll(page);
  await page.evaluate(() => { location.hash = 'strategy'; });
  await expect(people).toContainText('เดือนก่อนไม่ได้ทำตาม');
  expect(errors).toEqual([]);
});
