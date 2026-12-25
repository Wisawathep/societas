// Screen fixes from the review of 2026-12-22 (reviews/2026-12-22/ux.md, U1-U13).
import { expect, test, type Page } from '@playwright/test';

type Docs = Record<string, any>;
const PHONE = { width: 390, height: 844 };

async function boot(page: Page, docs: Docs) {
  await page.addInitScript((docs) => {
    const ref = (p: string) => ({ get: async () => ({ exists: p in docs, data: () => docs[p] }), set: async (v: unknown) => { docs[p] = v; }, delete: async () => { delete docs[p]; } });
    const col = () => ({ orderBy: () => col(), limit: () => col(), get: async () => ({ docs: [] }) });
    (window as any).claude = { use: async (c: string) => (c === 'db' ? { doc: ref, collection: col } : null) };
    (window as any).__docs = docs;
  }, docs);
  await page.goto('/');
}
const isOpen = (page: Page) => page.evaluate(() => document.getElementById('modal')!.classList.contains('open'));
/** Closing a pop-up can queue the next one (learning cards). */
async function closeAll(page: Page) {
  await page.waitForTimeout(120); // the next one opens 50 ms after the last closed
  for (let i = 0; i < 10 && await isOpen(page); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  await expect(page.locator('#modal')).not.toHaveClass(/open/);
}
async function start(page: Page) {
  await boot(page, {});
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('UxCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await closeAll(page);
}
/** Start a company, change its save, then continue it in a new page. */
async function continueWith(page: Page, change: (s: any) => void): Promise<Page> {
  await start(page);
  const slot = () => page.evaluate(() => Object.keys((window as any).__docs).find((k) => k.startsWith('saves/slot')));
  await expect.poll(slot).toBeTruthy();
  const docs: Docs = await page.evaluate(() => (window as any).__docs), k = (await slot())!;
  const s = JSON.parse(docs[k].state);
  change(s);
  docs[k].state = JSON.stringify(s);
  const p = await page.context().newPage();
  await p.setViewportSize(page.viewportSize()!);
  await boot(p, docs);
  await p.locator('#tmenu button[data-go]').first().click();
  await p.waitForTimeout(300);
  await closeAll(p);
  return p;
}
const go = (page: Page, v: string) => page.evaluate((v) => { location.hash = v; }, v);
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const top = (page: Page, sel: string) => page.locator(sel).evaluate((e) => e.getBoundingClientRect().top + scrollY);

test('U1: a log toast never covers a pop-up and comes back after it closes', async ({ page }) => {
  await start(page);
  await page.locator('#market [data-act="hire"]').first().evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#logToast')).toContainText('จ้าง');
  await page.locator('#game [data-act="card"]').first().evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#modal')).toHaveClass(/open/);
  await expect(page.locator('#logToast')).toBeHidden({ timeout: 500 });
  await page.waitForTimeout(1000);
  await expect(page.locator('#logToast')).toBeHidden();
  await page.locator('#mbox .mx').click({ timeout: 2000 }); // nothing on top of the close button
  await closeAll(page);
  await expect(page.locator('#logToast')).toContainText('จ้าง');
});

test('U4: decisions and CEO time come before the office, at most 3 decisions are open', async ({ page }) => {
  await start(page);
  await go(page, 'hq');
  expect(await top(page, '#ap')).toBeLessThan(await top(page, '#office'));
  expect(await top(page, '#dDec')).toBeLessThan(await top(page, '#office'));
  expect(await page.locator('#dDec > .tip').count()).toBeLessThanOrEqual(3);
});

test('U2, U13: bankruptcy on a phone shows a readable bar and a review of where the money went', async ({ page }) => {
  await page.setViewportSize(PHONE);
  const p = await continueWith(page, (s) => { s.over = true; s.broke = true; s.cash = -212000; s.recv = [{ id: 'clinic', l: 'งวด 1', a: 300000, v: 0, wht: 0, m: 9 }]; });
  await go(p, 'hq');
  const bar = p.locator('#overBar');
  await expect(bar).toContainText('จ่ายเงินเดือนไม่ได้');
  expect((await bar.locator('span').first().boundingBox())!.width).toBeGreaterThan(200);
  await bar.locator('button').first().click();
  await expect(p.locator('#gameOver')).toContainText('เงินที่ลูกค้ายังไม่จ่าย: 300,000');
  expect(await sideways(p)).toBeLessThanOrEqual(0);
});

test('U3, U11: phone: picking a mail brings it into view, with a way back; tables do not push the page sideways', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await start(page);
  await go(page, 'inbox');
  await page.locator('#inboxx .mrow').first().click();
  const back = page.getByRole('button', { name: 'กลับไปที่รายการอีเมล' });
  await expect(back).toBeVisible();
  await expect(page.locator('#inboxx .pan').last().locator('.ptitle')).toBeInViewport();
  await back.click();
  await expect(page.locator('#inboxx .mrow').first()).toBeInViewport();
  for (const v of ['finance', 'team', 'sales', 'hq']) { await go(page, v); await page.waitForTimeout(150); expect(await sideways(page), v).toBeLessThanOrEqual(0); }
});

test('U6: every setup step opens at its top', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await boot(page, {});
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('TopCo');
  for (let i = 0; i < 2; i++) {
    await page.locator('#mbox button.pri').last().click();
    await expect.poll(() => page.evaluate(() => document.getElementById('modal')!.scrollTop)).toBe(0);
    await expect(page.locator('#mbox h2').first()).toBeInViewport();
  }
});

for (const mode of ['guided', 'real'] as const) {
  test(`U8: proposal margin next to the price, only in guided mode (${mode})`, async ({ page }) => {
    const p = await continueWith(page, (s) => { s.profile.mode = mode; s.ap = 10; const d = s.deals.find((x: any) => x.id === 'clinic'); d.stage = 'met'; delete d.proj; });
    await go(p, 'sales');
    await p.locator('[data-act="propose"]').first().evaluate((b: HTMLElement) => b.click());
    await expect(p.locator('#pPrice')).toBeVisible();
    const box = p.locator('#pGm');
    if (mode === 'real') { await expect(box).toHaveCount(0); return; }
    await p.locator('#pPrice').fill('100000');
    await expect(box).toHaveClass(/bad/);
    await expect(box).toContainText('ขาดทุน');
    await box.getByRole('button').click();
    await expect(box).toHaveClass(/ok/);
  });
}

test('U5, U12: Side Story roles keep their own colour and the status panel stays in view', async ({ page }) => {
  await boot(page, {});
  await page.locator('#tmenu [data-ss="open"]').click();
  const colours = await page.locator('.ssrole .sstx b').evaluateAll((e) => e.map((x) => getComputedStyle(x).color));
  expect(new Set(colours).size).toBe(8);
  await page.locator('.ssrole[data-r="qa"]').click();
  await page.locator('[data-ss="start"][data-id="qa1"]').first().click();
  await page.locator('[data-ss="go"]').click();
  await expect(page.locator('.ssaside')).toHaveCSS('position', 'sticky');
  await page.setViewportSize(PHONE);
  await expect(page.locator('.ssaside')).toHaveCSS('position', 'relative');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

test('H2: event choices are shuffled, keep their order when postponed, and the clicked one is applied', async ({ page }) => {
  const p = await continueWith(page, (s) => { s.profile.mode = 'guided'; s.month = 5; s.event = null; s.evPend = { k: 'conflict' }; });
  const open = async () => { await p.locator('#dDec [data-act="pendev"]').first().evaluate((b: HTMLElement) => b.click()); await expect(p.locator('#mbox [data-act="ev"]')).toHaveCount(3); };
  const order = () => p.locator('#mbox [data-act="ev"]').evaluateAll((b) => b.map((x) => (x as HTMLElement).dataset.v));
  await go(p, 'hq');
  await open();
  const first = await order();
  await p.keyboard.press('Escape');
  await closeAll(p);
  await open();
  expect(await order()).toEqual(first);
  await p.locator('#mbox [data-act="ev"][data-v="ignore"]').click();
  await expect(p.locator('#mbox')).toContainText('สองคนไม่คุยกันหลายวัน');
});

// ---- reviews/2026-12-22/functions.md F8, F9

test('F8: the advisor card opens inside the decision, and a paid probe is still there after postponing', async ({ page }) => {
  const p = await continueWith(page, (s) => { s.profile.mode = 'guided'; s.evPend = { k: 'conflict' }; });
  const openEvent = async () => { await go(p, 'hq'); await p.locator('#dDec [data-act="pendev"]').first().evaluate((b: HTMLElement) => b.click()); await expect(p.locator('#mbox [data-act="ev"]').first()).toBeVisible(); };
  await openEvent();
  await p.locator('#mbox [data-act="probe"]').click();
  const signal = p.locator('#mbox .advice', { hasText: 'ผลการทดลองเล็กๆ' });
  await expect(signal).toBeVisible();
  const said = await signal.textContent();
  const tip = p.locator('#mbox .advice [data-act="card"]');
  await tip.click();
  await expect(p.locator('#mbox .cardin')).toContainText('ทฤษฎี');
  await expect(p.locator('#mbox [data-act="ev"]').first()).toBeVisible();
  await expect(signal).toHaveText(said!);
  await tip.click();
  await expect(p.locator('#mbox .cardin')).toHaveCount(0);
  await p.keyboard.press('Escape');
  await closeAll(p);
  await openEvent();
  await expect(signal).toHaveText(said!);
  await expect(p.locator('#mbox [data-act="probe"]')).toHaveCount(0);
});

test('F8: opening the card keeps the kick-off ticks', async ({ page }) => {
  const p = await continueWith(page, (s) => {
    s.deals = [{ id: 'clinic', stage: 'won', facts: [], meet: 1, price: 1000000, term: '30/40/30', wonM: 1, opt: 'fit', proj: { effort: 10, done: 0, q: 80, start: 1, planM: 2, ms: [0], rec: 0 } }];
  });
  await p.locator('[data-act="kickoff"]').first().evaluate((b: HTMLElement) => b.click());
  const tick = p.locator('#mbox input[name="ko"]').first();
  await tick.uncheck();
  await p.locator('#mbox .advice [data-act="card"]').click();
  await expect(p.locator('#mbox .cardin')).toBeVisible();
  await expect(tick).not.toBeChecked();
});

test('F9: going back in the setup keeps every answer', async ({ page }) => {
  await boot(page, {});
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('BackCo');
  const want = { sColor: 'teal', sCeo: 'sales', sFocus: 'gov', sFund: 'loan', sOff: 'office', sLen: '12', sMode: 'real' };
  for (const [g, v] of Object.entries(want)) await page.locator(`input[name=${g}][value="${v}"]`).evaluate((e: HTMLInputElement) => e.click());
  await page.locator('#sVision').fill('วิสัยทัศน์ใหม่');
  await page.locator('#sNext').click();
  await page.locator('#pGm').fill('35');
  await page.locator('#mbox [data-act="setupBack"]').click();
  const got = await page.evaluate((ks) => Object.fromEntries(ks.map((k) => [k, document.querySelector<HTMLInputElement>(`input[name=${k}]:checked`)?.value])), Object.keys(want));
  expect(got).toEqual(want);
  await expect(page.locator('#sName')).toHaveValue('BackCo');
  await expect(page.locator('#sVision')).toHaveValue('วิสัยทัศน์ใหม่');
  await page.locator('#sNext').click();
  await expect(page.locator('#pGm')).toHaveValue('35');
});

// ---- U17-U19, U21

test('mail count, closed deals, mentor chat start and paused figures (U17, U18, U19, U21)', async ({ page }) => {
  const p = await continueWith(page, (s) => {
    s.mail = Array.from({ length: 12 }, (_, i) => ({ id: 'z' + i, m: 1, from: 'CFO', tag: 'exec', subj: 'x' + i, body: 'y' }));
    s.deals.push({ ...s.deals[0], id: s.deals[0].id === 'startup' ? 'clinic' : 'startup', stage: 'lost' }); s.unread = []; s.queue = [];
  });
  const before = Number(await p.locator('#nMail').textContent());
  await go(p, 'inbox'); await closeAll(p);
  await expect(p.locator('#nMail')).toHaveText(String(before - 1));
  await expect(p.locator('#inboxx h2 .note').first()).toContainText(`${before - 1} ยังไม่อ่าน`);
  await go(p, 'sales'); await closeAll(p);
  const shut = p.locator('#deals details.more');
  await expect(shut.locator('summary')).toHaveText('ดีลที่ปิดแล้ว (1)');
  await expect(shut.locator('.steps i.on')).toHaveCount(0);
  await go(p, 'hq'); await closeAll(p);
  await p.locator('#advFab').click();
  expect(await p.locator('#advMsgs').evaluate((b) => (b.querySelector('.advtip') as HTMLElement).getBoundingClientRect().top - b.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
  await p.locator('#advX').click();
  const moving = () => p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && !!(a.effect as KeyframeEffect).target?.closest('#city,.hcity,#game .por')).length);
  expect(await moving()).toBeGreaterThan(0);
  expect(await moving()).toBeLessThan(60);
  await p.locator('#game [data-act="card"]').first().evaluate((b: HTMLElement) => b.click());
  await expect.poll(moving).toBe(0);
  await expect(p.locator('#modal')).toHaveAttribute('aria-labelledby', 'mboxh');
});

// Audit 2026-12-25 (reviews/2026-12-25/browser.md)
test('UI2-13: what was typed into the set-up and the proposal comes back after Esc', async ({ page }) => {
  await boot(page, {});
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('DraftCo');
  await page.locator('input[name=sFund][value=angel]').check({ force: true });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await expect(page.locator('#sName')).toHaveValue('DraftCo');
  await expect(page.locator('input[name=sFund][value=angel]')).toBeChecked();
});

test('UI2-07, UI2-08, BL2-07: nothing left to ask means no meeting; the proposal says why it is not sent', async ({ page }) => {
  const p = await continueWith(page, (s) => { s.deals = [{ id: 'clinic', stage: 'qual', facts: ['process', 'pain', 'impact', 'value', 'dm', 'deadline'], meet: 0 }, { id: 'factory', stage: 'met', facts: ['pain'], meet: 1 }]; });
  await go(p, 'sales');
  const clinic = p.locator('.deal', { has: p.locator('[data-act="propose"][data-id="clinic"]') });
  await expect(clinic).toContainText('รู้ข้อมูลครบแล้ว');
  await expect(clinic.locator('[data-act="meet"]')).toHaveCount(0);
  await clinic.locator('[data-act="propose"]').click();
  await p.locator('#pPrice').fill('49999');
  await p.locator('#mbox [data-act="sendprop"]').click();
  await expect(p.locator('#toast, .toast, #logToast').filter({ hasText: '50,000' }).first()).toBeVisible();
  await p.locator('#pWhy').fill('ร่างเหตุผล'); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await clinic.locator('[data-act="propose"]').click();
  await expect(p.locator('#pWhy')).toHaveValue('ร่างเหตุผล'); await expect(p.locator('#pPrice')).toHaveValue('49999');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.locator('[data-act="propose"][data-id="factory"]').click();
  await expect(p.locator('#pTerm option[value="50/50"]')).toBeDisabled();
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.locator('[data-act="meet"][data-id="factory"]').click();
  await expect(p.locator('#chat')).toBeVisible(); await expect(p.locator('#qin')).toHaveCount(0);
});

test('UI2-01, UI2-06, UI2-09: phone: the yearly review and the strategy page fit; big numbers stay in their box', async ({ page }) => {
  await page.setViewportSize(PHONE);
  const p = await continueWith(page, (s) => {
    s.month = 13; s.cash = 12_246_516; s.fin.rev = 21_702_800; s.fin.cost = 23_949_316;
    s.hist = Array.from({ length: 12 }, (_, i) => ({ m: i + 1, cash: 1e6, rev: 1_808_567, cost: 1_995_776, cin: 0, dc: 9e5 })); s.annualPend = true;
    s.years = [{ y: 1, rev: 21_702_800, cost: 23_949_316, pf: -2_246_516, tax: 0, cash: 12_246_516, team: 4, rep: 55, cards: 30 }];
  });
  await go(p, 'strategy'); await p.waitForTimeout(200); expect(await sideways(p)).toBeLessThanOrEqual(0);
  await p.setViewportSize({ width: 1440, height: 900 }); await go(p, 'company'); await p.waitForTimeout(200);
  expect(await p.locator('#company .kv b').evaluateAll((e) => e.filter((x) => { const r = document.createRange(); r.selectNodeContents(x); return r.getBoundingClientRect().width > x.parentElement!.clientWidth; }).length)).toBe(0);
  await p.setViewportSize(PHONE); await go(p, 'hq');
  await p.locator('[data-act="pendannual"]').first().click();
  await expect(p.locator('#mbox')).toContainText('Balanced Scorecard');
  expect(await p.locator('#mbox').evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
});

test('UI2-15: no decisions are asked for once the game is over', async ({ page }) => {
  const p = await continueWith(page, (s) => { s.over = true; s.month = 13; });
  await go(p, 'hq');
  await expect(p.locator('#dDec')).toContainText('เกมจบแล้ว'); await expect(p.locator('#dDec .tip')).toHaveCount(0);
});
