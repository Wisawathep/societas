import { expect, test } from '@playwright/test';

test('built single file boots to the title screen without claude.ai', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'SOCIETAS' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'สล็อตเซฟ' }).getByRole('button')).toHaveCount(5);
  await expect(page.getByRole('status')).toContainText('เปิดนอก claude.ai');
  expect(errors).toEqual([]);
});

test('reads legacy saves through a fake artifact DB and opens one', async ({ page }) => {
  await page.addInitScript(() => {
    const state = { v: 2, profile: { name: 'BotCo', color: '#e0001b', len: 36 }, month: 14, cash: 812345, team: [{ id: 'a', n: 'A', r: 'QA Tester', k: 2, s: 30000, m: 70 }] };
    const docs: Record<string, unknown> = {
      'saves/meta': { cur: 2 },
      'saves/slot2': { state: JSON.stringify(state), month: 14, at: 1 },
    };
    const ref = (p: string) => ({
      get: async () => ({ exists: p in docs, data: () => docs[p] }),
      set: async (v: unknown) => { docs[p] = v; },
      delete: async () => { delete docs[p]; },
    });
    (window as any).claude = { use: async (c: string) => (c === 'db' ? { doc: ref } : null) };
    (window as any).__docs = docs;
  });
  await page.goto('/');
  const slot = page.getByRole('button', { name: /สล็อต 2 · BotCo/ });
  await expect(slot).toContainText('เดือน 14');
  await slot.click();
  await expect(page.getByRole('heading', { name: 'BotCo' })).toBeVisible();
  await expect(page.getByText('ก.พ. ปีที่ 2')).toBeVisible();
});
