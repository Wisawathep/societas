import { expect, test } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { playBot, type BotResult } from './bot';

// Whole-game regression: seeded bot games on the build must match the recorded baseline in
// e2e/baseline/ (same pop-ups in the same order, same dashboard numbers, no runtime errors).
// The baseline was recorded from the legacy v9.1 file, which the build matched exactly until
// step 10. Step 10 fixes review findings on purpose, so when a fix changes how a game plays,
// re-record with `UPDATE_BASELINE=1 npm run e2e -- e2e/parity.spec.ts` and say in the PR
// which finding changed it. Requires `npm run build` first.
const BUILT = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url));
const DIR = new URL('./baseline/', import.meta.url);

// passive: the bot only ends months (cash runs out); active: it qualifies leads, meets,
// proposes, bids, kicks off and staffs projects, so projects, MA, e-Bidding and tax years run
const GAMES = [
  { seed: 1, active: false }, { seed: 2, active: false }, { seed: 3, active: false },
  { seed: 1, active: true }, { seed: 4, active: true },
];

// the bot can see the same pop-up twice or a card pop-up a click earlier; compare the
// sequence of distinct headed pop-ups, which is what decides the game
const key = (h: string[]) => h.filter(Boolean).filter((x, i, a) => x !== a[i - 1]);

for (const { seed, active } of GAMES) {
  const name = `${active ? 'active' : 'passive'}-${seed}`;
  test(`${active ? 'active' : 'passive'} bot game with seed ${seed} matches the baseline`, async ({ browser }) => {
    test.setTimeout(600_000);
    const ctx = await browser.newContext();
    const b: BotResult = await playBot(await ctx.newPage(), BUILT, 24, seed, active);
    await ctx.close();
    expect(b.errors).toEqual([]);
    expect(b.months).toBeGreaterThan(3);
    const file = new URL(`${name}.json`, DIR);
    const got = { months: b.months, heads: key(b.heads), stats: b.stats };
    if (process.env.UPDATE_BASELINE || !existsSync(file)) {
      mkdirSync(DIR, { recursive: true });
      writeFileSync(file, JSON.stringify(got, null, 1) + '\n');
      return;
    }
    const want = JSON.parse(readFileSync(file, 'utf8'));
    expect(got.months).toBe(want.months);
    expect(got.heads).toEqual(want.heads);
    expect(got.stats).toEqual(want.stats);
  });
}
