// A crash stays small and the player can get back (code audit 2026-12-23, phase 0).
import { expect, test, type Page } from '@playwright/test';

/** Start a company; __S() (artifact snapshot hook) gives the live state object to break. */
async function company(page: Page) {
  await page.addInitScript(() => { (window as any).claude = { use: async () => null, hot: { snapshot: (f: unknown) => { (window as any).__S = f; } } }; });
  await page.goto('/');
  await page.locator('#tmenu [data-act="newgame"]').click();
  await page.locator('#sName').fill('CrashCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await expect(page.locator('#coTitle')).toHaveText('CrashCo');
  await closeModal(page);
}
const closeModal = (page: Page) => page.evaluate(() => document.getElementById('modal')!.classList.remove('open'));
const go = (page: Page, v: string) => page.evaluate((x) => (document.querySelector(`[data-go="${x}"]`) as HTMLElement).click(), v);

test('one broken screen shows a message, the others go on, and it comes back by itself', async ({ page }) => {
  await company(page);
  await page.evaluate(() => { (window as any).__S().log.unshift({ m: 1, t: { bad: true } }); });
  await go(page, 'log');
  const box = page.locator('#log .crash');
  await expect(box).toContainText('ส่วนนี้แสดงผลไม่ได้');
  await expect(box.getByRole('button', { name: 'โหลดเกมใหม่' })).toBeVisible();
  await expect(page.locator('#stats .crash')).toHaveCount(0);
  await expect(page.locator('#stats')).not.toBeEmpty();
  await closeModal(page); // a first visit may open a learning card
  await box.getByRole('button', { name: 'ลองแสดงใหม่' }).click(); // still broken: the message stays
  await expect(box).toBeVisible();
  await page.evaluate(() => { (window as any).__S().log.shift(); });
  await go(page, 'hq');
  await expect(page.locator('#log .crash')).toHaveCount(0);
  await expect(page.locator('#log p').first()).toBeAttached();
});

test('a broken pop-up can be closed, and the next one draws', async ({ page }) => {
  await company(page);
  const card = (id: string) => page.evaluate((x) => { const b = document.createElement('button'); b.dataset.act = 'card'; b.dataset.id = x; document.body.append(b); b.click(); b.remove(); }, id);
  await card('no-such-card');
  await expect(page.locator('#mbox .crash')).toContainText('ส่วนนี้แสดงผลไม่ได้');
  await page.locator('#mbox [data-act="mx"]').click();
  await expect(page.locator('#modal')).not.toHaveClass(/open/);
  await card('evm');
  await expect(page.locator('#mbox .crash')).toHaveCount(0);
  await expect(page.locator('#mbox h2')).toBeVisible();
});

test('an action that breaks says so, and a refused request does not', async ({ page }) => {
  await company(page);
  await page.evaluate(() => { void Promise.reject(new Error('permission denied')); void Promise.reject(new TypeError('Failed to fetch')); });
  await page.waitForTimeout(200);
  await expect(page.locator('.crashbar')).toHaveCount(0);
  await page.evaluate(() => { setTimeout(() => { (null as any).x(); }, 0); });
  await expect(page.locator('.crashbar')).toContainText('เกมสะดุด');
  await expect(page.locator('.crashbar')).toContainText('TypeError');
  await page.locator('.crashbar').getByRole('button', { name: 'เล่นต่อ' }).click();
  await expect(page.locator('.crashbar')).toHaveCount(0);
});

test('a game that cannot start shows a page with a way out', async ({ page }) => {
  await page.addInitScript(() => { (window as any).claude = { hot: { get ready() { throw new Error('broken start'); } } }; });
  await page.goto('/');
  await expect(page.locator('.crashpage')).toContainText('เปิดเกมไม่สำเร็จ');
  await expect(page.locator('.crashpage')).toContainText('broken start');
});
