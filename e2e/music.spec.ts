// The song plays on while the player presses buttons, and a song that comes back goes on from where
// it stopped (James, 2026-12-27).
import { expect, test, type Page } from '@playwright/test';

/** Stands in for <audio>: remembers every element made and lets the position run while it plays. */
const fakeAudio = () => {
  const all: any[] = ((window as any).__songs = []);
  (window as any).Audio = class extends EventTarget {
    src: string; loop = false; volume = 1; at = 0; since = 0; starts = 0;
    constructor(src: string) { super(); this.src = src; all.push(this); }
    get paused() { return !this.since; }
    get currentTime() { return this.at + (this.since ? performance.now() - this.since : 0); }
    async play() { if (!this.since) { this.since = performance.now(); this.starts++; } }
    pause() { this.at = this.currentTime; this.since = 0; }
  };
};
const songs = (page: Page) => page.evaluate(() => (window as any).__songs.map((a: any) => ({ f: a.src.split('/').pop(), on: !a.paused, at: a.currentTime, starts: a.starts })) as { f: string; on: boolean; at: number; starts: number }[]);
const song = async (page: Page, f: string) => (await songs(page)).find((s) => s.f === f);
const press = (page: Page, data: Record<string, string>) => page.evaluate((d) => { const b = document.createElement('button'); Object.assign(b.dataset, d); document.body.append(b); b.click(); b.remove(); }, data);
const OFFICE = 'happy-lofi-day.mp3', MEET = 'jazz-slower.mp3', SALES = 'funked-up.mp3';

test('a song plays on through buttons and pop-ups, and goes on from where it stopped', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(fakeAudio);
  await page.goto('/');
  await page.locator('#tmenu [data-act="newgame"]').click();
  await page.locator('#sName').fill('SongCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await expect.poll(async () => (await song(page, OFFICE))?.on).toBe(true);

  // screens with the same song, and a pop-up without one of its own
  await press(page, { go: 'team' }); await press(page, { act: 'card', id: 'evm' });
  await page.waitForTimeout(500);
  await press(page, { act: 'card', id: 'sla' }); await press(page, { go: 'inbox' });
  await page.waitForTimeout(500);
  expect((await song(page, OFFICE))!.starts).toBe(1);

  // the client meeting has its own song: one start, whatever is asked in it
  const lead = await page.evaluate(() => (document.querySelector('[data-act="qualify"]') as HTMLElement).dataset.id!);
  await page.evaluate(() => document.getElementById('modal')!.classList.remove('open'));
  await press(page, { act: 'qualify', id: lead }); await press(page, { act: 'qualchoose', v: 'go' });
  await page.evaluate(() => document.getElementById('modal')!.classList.remove('open'));
  await press(page, { act: 'meet', id: lead });
  await expect(page.locator('#mbox [data-act="chip"]').first()).toBeVisible();
  await expect.poll(async () => (await song(page, MEET))?.on).toBe(true);
  for (let i = 0; i < 3; i++) { await page.locator('#mbox [data-act="chip"]').first().evaluate((b: HTMLElement) => b.click()); await page.waitForTimeout(300); }
  expect((await song(page, MEET))!.starts).toBe(1);

  // back in the office the song goes on, on the same element
  await expect.poll(async () => (await song(page, OFFICE))!.on).toBe(false);
  const left = (await song(page, OFFICE))!.at;
  expect(left).toBeGreaterThan(500);
  await press(page, { act: 'endmeet' });
  await page.evaluate(() => document.getElementById('modal')!.classList.remove('open'));
  await expect.poll(async () => (await song(page, OFFICE))!.on).toBe(true);
  expect((await song(page, OFFICE))!.at).toBeGreaterThanOrEqual(left);
  await press(page, { go: 'sales' });
  await expect.poll(async () => (await song(page, SALES))?.on).toBe(true);
  const all = (await songs(page)).map((s) => s.f);
  expect(new Set(all).size).toBe(all.length);
  expect(errors).toEqual([]);
});
