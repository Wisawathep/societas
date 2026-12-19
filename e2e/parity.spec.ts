import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { playBot } from './bot';

// The new build must play exactly like the legacy file: same pop-ups in the same order,
// same numbers on the dashboard, no runtime errors. Requires `npm run build` first.
const LEGACY = 'file://' + fileURLToPath(new URL('../legacy/index.v9.1.html', import.meta.url));
const BUILT = 'file://' + fileURLToPath(new URL('../dist/index.html', import.meta.url));

// passive: the bot only ends months (cash runs out); active: it qualifies leads, meets,
// proposes, bids, kicks off and staffs projects, so projects, MA, e-Bidding and tax years run
const GAMES = [
  { seed: 1, active: false }, { seed: 2, active: false }, { seed: 3, active: false },
  { seed: 1, active: true }, { seed: 4, active: true },
];

for (const { seed, active } of GAMES) {
  test(`${active ? 'active' : 'passive'} bot game with seed ${seed} matches the legacy build`, async ({ browser }) => {
    test.setTimeout(600_000);
    const run = async (url: string) => { const ctx = await browser.newContext(); const r = await playBot(await ctx.newPage(), url, 24, seed, active); await ctx.close(); return r; };
    const [a, b] = [await run(LEGACY), await run(BUILT)];
    expect(b.errors).toEqual([]);
    expect(a.errors).toEqual([]);
    expect(b.months).toBeGreaterThan(3);
    expect(b.months).toBe(a.months);
    // the bot can see the same pop-up twice or a card pop-up a click earlier; compare the
    // sequence of distinct headed pop-ups, which is what decides the game
    const key = (h: string[]) => h.filter(Boolean).filter((x, i, a) => x !== a[i - 1]);
    expect(key(b.heads)).toEqual(key(a.heads));
    expect(b.stats).toEqual(a.stats);
  });
}
