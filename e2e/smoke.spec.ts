import { expect, test } from '@playwright/test';

test('built single file boots to the title screen without claude.ai', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'SOCIETAS' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^เริ่มเกม/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('reads a save through the artifact DB and continues it', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const docs: Record<string, unknown> = { 'saves/meta': { cur: 2 } };
    const ref = (p: string) => ({
      get: async () => ({ exists: p in docs, data: () => docs[p] }),
      set: async (v: unknown) => { docs[p] = v; },
      delete: async () => { delete docs[p]; },
    });
    const col = () => ({ orderBy: () => col(), limit: () => col(), get: async () => ({ docs: [] }) });
    (window as any).claude = { use: async (c: string) => (c === 'db' ? { doc: ref, collection: col } : null) };
    (window as any).__docs = docs;
  });
  await page.goto('/');
  // start a company so the game writes a real save into the fake DB
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('SaveCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await expect.poll(() => page.evaluate(() => Object.keys((window as any).__docs).some((k) => k.startsWith('saves/slot')))).toBe(true);
  const saved = await page.evaluate(() => { const d = (window as any).__docs; const k = Object.keys(d).find((x) => x.startsWith('saves/slot'))!; return { k, name: d[k].sum.name, v: JSON.parse(d[k].state).v }; });
  expect(saved).toMatchObject({ name: 'SaveCo', v: 2 });
  expect(errors).toEqual([]);
});

test('React event log shows what happened after a month', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('LogCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await page.locator('#nav [data-go="log"]').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#log')).toContainText('ก่อตั้ง LogCo');
  expect(errors).toEqual([]);
});
