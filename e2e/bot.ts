// A simple bot that plays the game through the UI: starts a company, then ends months,
// answering every pop-up (primary button, else the first option, else Esc). Math.random and
// Date.now are fixed, so the same build plays the same game every run.
import type { Page } from '@playwright/test';

export interface BotResult { months: number; errors: string[]; heads: string[]; stats: string }

export async function playBot(page: Page, url: string, months: number, seed = 1): Promise<BotResult> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((sd) => {
    let a = sd >>> 0;
    Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    Date.now = () => 1_800_000_000_000;
  }, seed);
  await page.goto(url);
  const heads: string[] = [];
  const closed = () => Math.max(0, ...heads.map((h) => Number(/^ปิดเดือน (\d+)/.exec(h)?.[1] ?? 0)));
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  for (let step = 0; step < months * 30 && closed() < months; step++) {
    if (await page.locator('#modal.open').count()) {
      const h = ((await page.locator('#mbox h2').first().textContent({ timeout: 1000 }).catch(() => '')) ?? '').trim();
      heads.push(h);
      if (/เกมจบ|ดูผล/.test((await page.locator('#mbox').textContent()) ?? '') && /^ปิดเดือน/.test(h)) { heads.push('END'); break; }
      const name = page.locator('#mbox #sName');
      if ((await name.count()) && !(await name.inputValue())) await name.fill('BotCo');
      const pri = page.locator('#mbox button.pri:not([disabled])').last();
      const opt = page.locator('#mbox button.opt:not([disabled])').first();
      const btn = (await pri.count()) ? pri : (await opt.count()) ? opt : null;
      const stuck = heads.length > 4 && heads.slice(-5).every((x) => x === h);
      if (!btn || stuck) { await page.keyboard.press('Escape'); await page.waitForTimeout(80); }
      else await btn.evaluate((b: HTMLElement) => b.click());
      await page.waitForTimeout(80);
    } else {
      await page.locator('#bEnd').evaluate((b: HTMLElement) => b.click());
      await page.waitForTimeout(80);
    }
  }
  const stats = ((await page.getByRole('banner').first().textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim();
  return { months: closed(), errors, heads, stats };
}
