import { expect, test, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { playBot } from './bot';

// React screens must show the same text as the legacy screens they replace. The bot plays the
// same seeded game on both builds, then the test opens each ported screen and compares its text.
const LEGACY = 'file://' + fileURLToPath(new URL('../legacy/index.v9.1.html', import.meta.url));
const BUILT = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url));
const SCREENS: [view: string, el: string][] = [['hq', '#v-hq'], ['finance', '#v-finance'], ['company', '#company'], ['codex', '#codex'], ['team', '#v-team'], ['log', '#log'], ['docs', '#docsx'], ['inbox', '#inboxx'], ['achieve', '#achx'], ['learn', '#learnx'], ['strategy', '#v-strategy'], ['sales', '#salesx'], ['projects', '#projx'], ['meeting', '#meeting']];

async function texts(page: Page) {
  const out: Record<string, string> = {};
  for (const [view, el] of SCREENS) {
    await page.evaluate((v) => { location.hash = v; }, view);
    await page.waitForTimeout(150);
    await page.evaluate(() => { document.getElementById('modal')?.classList.remove('open'); });
    out[view] = ((await page.locator(el).first().textContent()) ?? '').replace(/\s+/g, ''); // legacy templates add line breaks between blocks
  }
  return out;
}

test('ported screens show the same text as legacy after a seeded active game', async ({ browser }) => {
  test.setTimeout(600_000);
  const run = async (url: string) => {
    const ctx = await browser.newContext(); const page = await ctx.newPage();
    await playBot(page, url, 10, 1, true);
    const t = await texts(page); await ctx.close(); return t;
  };
  const [a, b] = [await run(LEGACY), await run(BUILT)];
  for (const [view] of SCREENS) expect(b[view], view).toEqual(a[view]);
});
