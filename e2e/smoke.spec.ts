import { readFileSync } from 'node:fs';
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

test('React HQ panels render and assigning staff goes through legacy', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('HqCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await expect(page.locator('#stats .stat')).toHaveCount(5);
  await expect(page.locator('#stats')).toContainText('เงินสด');
  await expect(page.locator('#logMini p').first()).toBeAttached();
  await expect(page.locator('#deals .deal').first()).toBeAttached();
  await expect(page.locator('#ap .apbox i')).toHaveCount(10);
  await expect(page.locator('#ap')).toContainText('ต้นทุนต่อแต้มงาน');
  await expect(page.locator('#deals .deal .steps i')).not.toHaveCount(0);
  const id = await page.locator('#team select[data-as]:has(option[value="train"])').first().getAttribute('data-as'); // no course for someone at skill 5
  const sel = page.locator(`#team select[data-as="${id}"]`);
  await expect(sel).toBeAttached();
  await expect(page.locator('#team .person .av svg').first()).toBeAttached();
  await sel.evaluate((el: HTMLSelectElement) => { el.value = 'train'; el.dispatchEvent(new Event('change', { bubbles: true })); });
  await expect(page.locator(`#team label[for="as-${id}"]`)).toContainText('เรียนแล้ว 0/2 เดือน');
  await expect(sel).toHaveValue('train');
  expect(errors).toEqual([]);
});

test('React codex lists every card and opens an unlocked one', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('CodexCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await page.locator('#nav [data-go="codex"]').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#codex .tile')).toHaveCount(Object.keys(JSON.parse(readFileSync(new URL('../src/content/legacy/CARDS.json', import.meta.url), 'utf8'))).length);
  const open = page.locator('#codex .tile[data-act="card"]').first();
  if (await open.count()) {
    await open.evaluate((b: HTMLElement) => b.click());
    await expect(page.locator('#mbox')).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('React company profile and role summary', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('ProfileCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await expect(page.locator('#company')).toBeEmpty();
  await page.locator('#nav [data-go="company"]').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#company h1')).toHaveText('ProfileCo');
  await expect(page.locator('#company .rank')).toHaveText('Software House ที่เริ่มมีชื่อ'); // same as legacy: reputation starts at 50
  await expect(page.locator('#company .rbar').first()).toBeAttached();
  await page.locator('#nav [data-go="team"]').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#roleSum .person')).toHaveCount(9);
  expect(errors).toEqual([]);
});

test('React docs and inbox open documents and mails through legacy handlers', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('DocCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await page.evaluate(() => { location.hash = 'docs'; });
  await page.locator('#docsx .tile[data-k="profile"]').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#mbox .paper h3')).toHaveText('Company Profile และ Initial Business Plan');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { location.hash = 'inbox'; });
  await expect(page.locator('#inboxx .mrow').first()).toHaveClass(/cur/);
  await expect(page.locator('#inboxx .mrow.cur')).not.toHaveClass(/unread/);
  expect(errors).toEqual([]);
});

test('React achievements screen filters through the legacy handler', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('AchCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await page.evaluate(() => { location.hash = 'achieve'; });
  const all = await page.locator('#achx .achg .achc').count();
  expect(all).toBeGreaterThan(40);
  await page.locator('#achx [data-act="afilt"][data-id="got"]').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#achx [data-act="afilt"][data-id="got"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('#achx .achg .achc').count()).toBeLessThan(all);
  expect(errors).toEqual([]);
});

test('React Five Forces form keeps choices across renders and submits to legacy', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('BiCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await page.evaluate(() => { location.hash = 'strategy'; });
  await page.evaluate(() => document.getElementById('modal')?.classList.remove('open'));
  for (const k of ['rivalry', 'entry', 'subst', 'buyer', 'supplier']) {
    const sel = page.locator(`#ff-${k}`);
    if (await sel.count()) await sel.selectOption('2');
  }
  // any legacy re-render must not reset the choices
  await page.locator('#strategy2 [data-act="card"][data-id="pestel"]').evaluate((b: HTMLElement) => b.click());
  await page.keyboard.press('Escape');
  await expect(page.locator('#ff-rivalry')).toHaveValue('2');
  await page.locator('#strategy2 [data-act="five"]').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#mbox h2')).toContainText('/100');
  expect(errors).toEqual([]);
});

test('React CEO dashboard panels render and a decision button goes through legacy', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('DashCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await expect(page.locator('#dDec .cons')).toBeAttached();
  await expect(page.locator('#dFin')).toContainText('เงินเดือน');
  await expect(page.locator('#dMail [data-go="inbox"]')).toBeAttached();
  await expect(page.locator('#dRisk')).not.toBeEmpty();
  const go = page.locator('#dDec [data-go]').first();
  if (await go.count()) {
    const to = await go.getAttribute('data-go');
    await go.evaluate((b: HTMLElement) => b.click());
    await expect(page.locator(`#v-${to}`)).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('React meeting room shows reports and a directive toggles through legacy', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('MeetCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await page.locator('#nav [data-go="meeting"]').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#meeting .xrep')).toHaveCount(5);
  await expect(page.locator('#exr option')).toHaveCount(5);
  await expect(page.locator('#exq')).toBeDisabled(); // no claude.ai sample here
  await page.locator('#meeting [data-act="dir"][data-id="debt"]').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#meeting [data-act="dir"][data-id="debt"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#meeting')).toContainText('เลือกแล้ว 1/2');
  expect(errors).toEqual([]);
});

test('React office roster shows a card per employee and keeps cards across renders', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('OfficeCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await expect(page.locator('#office figure.pcard').first()).toBeVisible();
  await page.locator('#office figure.pcard').first().evaluate((f) => { (f as HTMLElement).dataset.keep = '1'; });
  await page.locator('#nav [data-go="log"]').evaluate((b: HTMLElement) => b.click());
  await page.locator('#nav [data-go="hq"]').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#office figure.pcard[data-keep="1"]')).toHaveCount(1);
  await page.locator('#office .ohead [data-go="team"]').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#v-team')).toBeVisible();
  expect(errors).toEqual([]);
});

test('React title menu offers the save slots once the DB has a save', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const docs: Record<string, unknown> = {};
    const ref = (p: string) => ({
      get: async () => ({ exists: p in docs, data: () => docs[p] }),
      set: async (v: unknown) => { docs[p] = v; },
      delete: async () => { delete docs[p]; },
    });
    const col = () => ({ orderBy: () => col(), limit: () => col(), get: async () => ({ docs: [] }) });
    (window as any).claude = { use: async (c: string) => (c === 'db' ? { doc: ref, collection: col } : null) };
  });
  await page.goto('/');
  await expect(page.locator('#tmenu [data-act="newgame"]')).toContainText('เริ่มเกม');
  await expect(page.locator('#tmenu [data-go="codex"]')).toContainText('ปลดล็อกแล้ว 0/');
  await page.locator('#tmenu [data-act="newgame"]').click();
  await page.locator('#sName').fill('TitleCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await page.locator('#bExit').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#tmenu [data-act="slots"]')).toContainText('TitleCo');
  await expect(page.locator('#tmenu [data-act="slots"]')).toContainText('สล็อตเซฟ 1/5');
  await expect(page.locator('#tmenu [data-act="newgame"]')).toContainText('ก่อตั้งบริษัทใหม่');
  expect(errors).toEqual([]);
});

test('React sidebar CEO bar and mail popover', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('BarCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await expect(page.locator('#cbCo')).toHaveText('BarCo');
  await expect(page.locator('#sbYM')).toHaveText('ปีที่ 1 เดือนที่ 1');
  await expect(page.locator('#sbMon')).toHaveText('มกราคม');
  await expect(page.locator('#sbPips i')).toHaveCount(10);
  await expect(page.locator('#sbApN')).toHaveText('10/10');
  // a learning-card pop-up may be open, and the page behind a pop-up is inert: close it first
  await page.evaluate(() => document.getElementById('modal')?.classList.remove('open'));
  await page.locator('#bMail').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#mailPop')).toBeVisible();
  await expect(page.locator('#mailPop .mph')).toContainText('ยังไม่อ่าน');
  await expect(page.locator('#mailPop .mrow').first()).toBeFocused();
  if (await page.locator('#mailPop [data-act="mallread"]').count()) {
    await page.locator('#mailPop [data-act="mallread"]').evaluate((b: HTMLElement) => b.click());
    await expect(page.locator('#mailPop .mrow.unread')).toHaveCount(0);
  }
  await page.locator('#bMail').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#mailPop')).toBeHidden();
  expect(errors).toEqual([]);
});

test('AI executive answer goes through the typed sample check', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const sample = { json: async () => ({ answer: 'เงินพอจ้างได้อีก 1 คน', numbers: ['เงินสด 1,500,000', 42], options: [{ name: 'จ้างเลย', risk: 'แปลก', why: 'งานเข้า' }] }) };
    (window as any).claude = { use: async (c: string) => (c === 'sample' ? sample : null) };
  });
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('AiCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await page.locator('#nav [data-go="meeting"]').evaluate((b: HTMLElement) => b.click());
  await page.evaluate(() => document.getElementById('modal')?.classList.remove('open'));
  await expect(page.locator('#exq')).toBeEnabled();
  await page.locator('#exq').fill('จ้าง Senior เพิ่มได้ไหม');
  await page.locator('#exf').evaluate((f: HTMLFormElement) => f.requestSubmit());
  await expect(page.locator('#exa .advice')).toContainText('เงินพอจ้างได้อีก 1 คน');
  await expect(page.locator('#exa')).toContainText('ตัวเลขที่ใช้: เงินสด 1,500,000 · 42');
  await expect(page.locator('#exa .risk.md')).toHaveText('ความเสี่ยงกลาง'); // unknown risk label falls back to กลาง
  expect(errors).toEqual([]);
});

test('Side Story plays from JSON content and saves only to saves/side', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const docs: Record<string, unknown> = {};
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
  await page.locator('#tmenu [data-ss="open"]').click();
  await expect(page.locator('#v-side [data-ss="role"]')).toHaveCount(8);
  await page.locator('#v-side [data-ss="role"][data-r="qa"]').first().click();
  await page.locator('#v-side [data-ss="start"]').first().click();
  await page.locator('#v-side [data-ss="probe"]').first().click(); // investigate one fact
  await page.locator('#v-side [data-ss="go"]').first().click(); // then begin the scenes
  await page.locator('#v-side [data-ss="pick"]').first().click();
  await expect.poll(() => page.evaluate(() => 'saves/side' in (window as any).__docs)).toBe(true);
  const keys = await page.evaluate(() => Object.keys((window as any).__docs));
  expect(keys.filter((k) => k.startsWith('saves/slot'))).toEqual([]);
  const side = await page.evaluate(() => JSON.parse((window as any).__docs['saves/side'].state));
  expect(JSON.stringify(side)).toContain('qa1');
  // the BA project sim reads SIMS/SACT from JSON too
  await page.locator('#v-side [data-ss="home"]').first().click();
  await page.locator('#v-side [data-ss="role"][data-r="ba"]').first().click();
  await page.locator('#v-side [data-ss="simbrief"]').first().click();
  await expect(page.locator('#v-side')).toContainText('ระบบจองคิวคลินิก');
  // play a little of the project: React screens, engine rules (src/engine/sim.ts)
  await page.locator('#v-side [data-ss="simgo"]').click();
  await expect(page.locator('#v-side .simtop')).toContainText('1/10');
  await page.locator('#v-side [data-ss="act"][data-id="doc"]').click();
  await expect(page.locator('#v-side .simres h3')).toContainText('วิเคราะห์เอกสาร');
  await page.locator('#v-side [data-ss="tab"][data-id="bl"]').click();
  await page.locator('#v-side [data-ss="it"][data-a="story"]').first().click();
  await page.locator('#v-side [data-ss="tab"][data-id="st"]').click();
  await page.locator('#v-side [data-ss="iv"][data-id="own"]').click();
  await expect(page.locator('#v-side .simres h3')).toContainText('สัมภาษณ์');
  await page.locator('#v-side [data-ss="week"]').click();
  await expect(page.locator('#v-side .simtop')).toContainText('2/10');
  await page.locator('#v-side [data-ss="tab"][data-id="log"]').click();
  await expect(page.locator('#v-side')).toContainText('เขียน User Story');
  const sim = await page.evaluate(() => JSON.parse((window as any).__docs['saves/side'].state).sim);
  expect(sim.w).toBe(2);
  expect(errors).toEqual([]);
});

test('Side Story role story: prologue, chapters played in order, ending from all four chapters', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const best = (out: number) => ({ g: 'A', proc: 80, out, at: 1 });
    const docs: Record<string, unknown> = { 'saves/side': { state: JSON.stringify({ v: 1, best: { pm1: best(80), pm2: best(70), pm3: best(60), pm4: best(70) }, cards: [], cur: null, runs: 4 }) } };
    const ref = (p: string) => ({
      get: async () => ({ exists: p in docs, data: () => docs[p] }),
      set: async (v: unknown) => { docs[p] = v; },
      delete: async () => { delete docs[p]; },
    });
    const col = () => ({ orderBy: () => col(), limit: () => col(), get: async () => ({ docs: [] }) });
    (window as any).claude = { use: async (c: string) => (c === 'db' ? { doc: ref, collection: col } : null) };
    (window as any).__docs = docs;
  });
  const side = () => page.evaluate(() => JSON.parse((window as any).__docs['saves/side']?.state || '{}'));
  const V = page.locator('#v-side');
  const play = async () => { // investigate nothing, take the first option in every scene
    await V.locator('[data-ss="go"]').click();
    while (await V.locator('[data-ss="pick"]').count()) {
      await V.locator('[data-ss="pick"]').first().click();
      await V.locator('[data-ss="next"]').click();
    }
  };
  await page.goto('/');
  await page.locator('#tmenu [data-ss="open"]').click();
  await V.locator('[data-ss="role"][data-r="ux"]').first().click();
  await expect(V.locator('.ssstory')).toContainText('เล่นแล้ว 0/4 บท');
  await expect(V.locator('.ssstory .sschap.lock')).toHaveCount(4); // chapters 2-4 and the ending
  await V.locator('.ssstory button', { hasText: 'อ่านบทนำ' }).click();
  await expect(V.locator('.ssread h2')).toBeVisible();
  await V.locator('.ssread [data-ss="start"][data-id="ux1"]').click(); // prologue leads into chapter 1
  await play();
  await expect(V.locator('[data-ss="start"][data-id="ux2"]')).toContainText('บทต่อไป');
  await V.locator('[data-ss="start"][data-id="ux2"]').click();
  await expect(V.locator('.ssbrief')).toBeVisible();
  await play();
  let s = await side();
  expect(Object.keys(s.best)).toEqual(expect.arrayContaining(['ux1', 'ux2']));
  await V.getByRole('button', { name: /กลับหน้า/ }).click();
  await expect(V.locator('.ssstory')).toContainText('เล่นแล้ว 2/4 บท');
  await expect(V.locator('.ssstory [data-ss="start"][data-id="ux3"]')).toBeVisible();
  // a finished story opens its ending, picked from the four chapters' outcomes
  await V.locator('[data-ss="home"]').first().click();
  await V.locator('[data-ss="role"][data-r="pm"]').first().click();
  await V.locator('.ssstory button', { hasText: 'อ่านบทจบ' }).click();
  await expect(V.locator('.ssendc h4')).toHaveText('ตอนจบที่ดี');
  await V.getByRole('button', { name: /กลับหน้า/ }).click();
  await expect(V.locator('.ssstory')).toContainText('เล่นแล้ว 4/4 บท');
  s = await side();
  expect(s.story).toBeUndefined();
  const keys = await page.evaluate(() => Object.keys((window as any).__docs));
  expect(keys.filter((k) => k.startsWith('saves/slot'))).toEqual([]);
  expect(errors).toEqual([]);
});

// fake artifact DB with a delay and optional failures; saves land in window.__docs
const slowDb = (opts: { delay?: number; failSets?: number; docs?: Record<string, unknown> }) => {
  const docs: Record<string, unknown> = opts.docs || {};
  let fails = opts.failSets || 0;
  const wait = () => new Promise((r) => setTimeout(r, opts.delay || 0));
  const ref = (p: string) => ({
    get: async () => { await wait(); return { exists: p in docs, data: () => docs[p] }; },
    set: async (v: unknown) => { await wait(); if (p.startsWith('saves/slot') && fails > 0) { fails--; throw new Error('quota'); } docs[p] = v; },
    delete: async () => { delete docs[p]; },
  });
  const col = () => ({ orderBy: () => col(), limit: () => col(), get: async () => ({ docs: [] }) });
  (window as any).claude = { use: async (c: string) => (c === 'db' ? { doc: ref, collection: col } : null) };
  (window as any).__docs = docs;
};

test('title waits for a slow DB before offering new game or continue (review bugs #6)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(slowDb, { delay: 1500 });
  await page.goto('/');
  await expect(page.locator('#tmenu button')).toHaveText(/กำลังโหลดเซฟ/);
  await expect(page.locator('#tmenu button').first()).toBeDisabled();
  await expect(page.locator('#tmenu [data-act="newgame"]')).toBeVisible({ timeout: 15000 });
  expect(errors).toEqual([]);
});

test('a failed save is retried (review bugs #12)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(slowDb, { failSets: 1 });
  await page.goto('/');
  await page.locator('#tmenu [data-act="newgame"]').click();
  await page.locator('#sName').fill('RetryCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await expect.poll(() => page.evaluate(() => Object.keys((window as any).__docs).some((k) => k.startsWith('saves/slot'))), { timeout: 15000 }).toBe(true);
  expect(errors).toEqual([]);
});

test('OD secured by a fixed deposit can be closed to get the deposit back (logic.md M7)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('OdCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await page.evaluate(() => document.getElementById('modal')?.classList.remove('open'));
  await page.locator('#aOD').evaluate((b: HTMLElement) => b.click());
  await page.locator('[data-act="odchoose"][data-v="fd"]').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#aOD')).toHaveText('ปิดวงเงิน OD รับเงินฝากค้ำคืน');
  await expect(page.locator('#aOD')).toBeEnabled();
  await page.locator('#aOD').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#aOD')).toHaveText('ขอวงเงิน OD (1)');
  await page.locator('#nav [data-go="log"]').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#log')).toContainText('ปิดวงเงิน OD');
  expect(errors).toEqual([]);
});

test('severance paid mid-month is booked as this month\'s expense (logic.md H3)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('FireCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await page.evaluate(() => document.getElementById('modal')?.classList.remove('open'));
  await page.locator('[data-act="fire"]').first().evaluate((b: HTMLElement) => b.click());
  await page.locator('#fGo').evaluate((b: HTMLElement) => b.click());
  await page.evaluate(() => document.getElementById('modal')?.classList.remove('open'));
  await page.locator('#bEnd').evaluate((b: HTMLElement) => b.click());
  await page.locator('#yEnd').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#mbox')).toContainText('จ่ายไประหว่างเดือน: ค่าชดเชย');
  expect(errors).toEqual([]);
});

test('pop-ups: Esc works wherever focus is and the page behind is inert (flows #7); reload keeps the page (flows #13)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const store = ((window as any).__store ??= JSON.parse(sessionStorage.getItem('docs') || '{}'));
    const ref = (p: string) => ({
      get: async () => ({ exists: p in store, data: () => store[p] }),
      set: async (v: unknown) => { store[p] = v; sessionStorage.setItem('docs', JSON.stringify(store)); },
      delete: async () => { delete store[p]; sessionStorage.setItem('docs', JSON.stringify(store)); },
    });
    const col = () => ({ orderBy: () => col(), limit: () => col(), get: async () => ({ docs: [] }) });
    (window as any).claude = { use: async (c: string) => (c === 'db' ? { doc: ref, collection: col } : null) };
  });
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('KeyCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await page.evaluate(() => document.getElementById('modal')?.classList.remove('open'));
  await page.locator('#bEnd').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#modal')).toHaveClass(/open/);
  await expect(page.locator('#bEnd')).not.toBeFocused();
  // inert is set by a MutationObserver after the class changes: poll (a single read raced under load)
  await expect.poll(() => page.evaluate(() => (document.querySelector('#game>.shell') as HTMLElement & { inert: boolean }).inert)).toBe(true);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).not.toHaveClass(/open/);
  // closing can queue a follow-up pop-up (a learning card); while one is open the page must stay inert.
  // Dismiss follow-ups with Esc, then the page must be usable again.
  await expect.poll(async () => {
    const st = await page.evaluate(() => ({ open: document.getElementById('modal')!.classList.contains('open'), inert: (document.querySelector('#game>.shell') as HTMLElement & { inert: boolean }).inert }));
    if (st.open) { expect(st.inert).toBe(true); await page.keyboard.press('Escape'); }
    return st.open || st.inert;
  }).toBe(false);
  await page.evaluate(() => { location.hash = 'finance'; });
  await expect.poll(() => page.evaluate(() => Object.keys(JSON.parse(sessionStorage.getItem('docs') || '{}')).some((k) => k.startsWith('saves/slot')))).toBe(true);
  await page.reload();
  await expect(page.locator('#v-finance')).toHaveClass(/on/);
  expect(errors).toEqual([]);
});

test('music follows the scene, the sound button saves its settings, effects play without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  // the settings (gear) button: title corner, app bar between mail and exit, Side Story header
  const gear = () => page.locator('.bset:visible');
  const track = async () => {
    await gear().click();
    const t = await page.locator('.sndpop .sndnow').textContent();
    await gear().click();
    return t;
  };
  await expect.poll(track).toContain('Midnight Cruiser · Zane Little Music');
  // the track file is served next to index.html and loads
  await expect.poll(() => page.evaluate(() => performance.getEntriesByType('resource').some((r) => r.name.endsWith('/audio/midnight-cruiser.mp3')))).toBe(true);
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('SoundCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  // close the setup's learning cards so the app bar can be used
  // (cards can queue a moment after one closes: wait until no pop-up shows twice in a row)
  for (let calm = 0, i = 0; calm < 2 && i < 30; i++) {
    if (await page.locator('#modal.open').count()) { calm = 0; await page.keyboard.press('Escape'); } else calm++;
    await page.waitForTimeout(400);
  }
  await expect(page.locator('.appbar #setR .bset')).toBeVisible();
  // it sits between the mail and the exit buttons
  const xs = await page.evaluate(() => ['#bMail', '#setR .bset', '#bExit'].map((q) => document.querySelector(q)!.getBoundingClientRect().x));
  expect(xs[0]! < xs[1]! && xs[1]! < xs[2]!).toBe(true);
  await expect.poll(track).toContain('happy lofi day');
  await page.evaluate(() => { location.hash = 'finance'; });
  await expect.poll(track).toContain('Jazzy blues');
  // turning the sound off is kept for the next visit
  await gear().click();
  await page.locator('.sndpop input[type=checkbox]').uncheck();
  await page.keyboard.press('Escape');
  await expect(page.locator('.sndpop')).toHaveCount(0);
  await page.reload();
  await expect(gear()).toHaveAttribute('aria-label', /ปิดอยู่/);
  await page.locator('#tmenu [data-ss="open"]').click();
  await page.locator('#v-side [data-ss="role"][data-r="qa"]').first().click();
  await expect.poll(track).toContain('Happy Adventure (Loop)');
  expect(errors).toEqual([]);
});

test('a track file that fails to load falls back to the synth theme, and the credits list every track', async ({ page }) => {
  await page.route('**/audio/*.mp3', (r) => r.abort());
  await page.goto('/');
  const gear = page.locator('.bset:visible');
  await gear.click();
  await expect(page.locator('.sndpop .sndnow')).toContainText('Night City Plaza');
  await page.locator('.sndcred summary').click();
  await expect(page.locator('.sndcred li')).toHaveCount(8);
  await expect(page.locator('.sndcred')).toContainText('November Snow โดย cynicmusic (CC0)');
});

test('React toasts and CEO portrait: a log line shows, a click opens the log and hides it', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('ToastCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  await expect(page.locator('#ceoPor svg.por')).toHaveCount(1);
  for (let i = 0; i < 8 && await page.evaluate(() => document.getElementById('modal')!.classList.contains('open')); i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300); // closing a pop-up can queue the next one (learning cards)
  }
  await expect(page.locator('#modal')).not.toHaveClass(/open/);
  await page.locator('#market [data-act="hire"]').first().evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('#logToast')).toBeVisible();
  await expect(page.locator('#logToast')).toContainText('จ้าง');
  await page.locator('#logToast').click();
  await expect(page.locator('#logToast')).toBeHidden();
  await expect(page.locator('#v-log')).toBeVisible();
  await expect(page.locator('#meets')).toContainText('ต้องเปิดบน claude.ai'); // saved meetings need the database
  expect(errors).toEqual([]);
});

test('mentor chat: the button shows in a game, opens with tips, gives the monthly lesson and answers with AI', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const sample = { json: async () => ({ answer: 'โฟกัสเก็บเงินลูกค้าก่อน', options: [{ name: 'ตามเงิน', risk: 'ต่ำ', why: 'เงินสดสำคัญ' }], pick: 'ตามเงิน', cards: ['runway'] }) };
    (window as any).claude = { use: async (c: string) => (c === 'sample' ? sample : null) };
  });
  await page.goto('/');
  await expect(page.locator('#advFab')).toBeHidden(); // title screen: no company yet
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  await page.locator('#sName').fill('MentorCo');
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
  for (let i = 0; i < 8 && await page.evaluate(() => document.getElementById('modal')!.classList.contains('open')); i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
  await expect(page.locator('#modal')).not.toHaveClass(/open/);
  await expect(page.locator('#advFab')).toBeVisible();
  await page.locator('#advFab').click();
  await expect(page.locator('#advChat')).toBeVisible();
  await expect(page.locator('#advFab')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#advMsgs')).toContainText('เดือนนี้');
  await expect(page.locator('#advNb')).toBeHidden(); // opening marks this month's tips as seen
  const ap = parseInt((await page.locator('#sbApN').textContent())!, 10); // "10/10"
  await page.locator('#advChips [data-act="advmentor"]').click();
  await expect(page.locator('#advMsgs .advcard')).toHaveCount(1);
  await expect(page.locator('#advChips [data-act="advmentor"]')).toBeDisabled();
  await expect(page.locator('#sbApN')).toHaveText(new RegExp(`^${ap - 1}/`));
  await page.locator('#advQ').fill('เดือนนี้ทำอะไรดี');
  await page.locator('#advSend').click();
  await expect(page.locator('#advMsgs .advm.me').last()).toContainText('เดือนนี้ทำอะไรดี');
  await expect(page.locator('#advMsgs')).toContainText('โฟกัสเก็บเงินลูกค้าก่อน');
  await expect(page.locator('#advMsgs')).toContainText('ถ้าเป็นฉัน: ตามเงิน');
  await expect(page.locator('#advQ')).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(page.locator('#advChat')).toBeHidden();
  await page.locator('#advFab').click();
  await expect(page.locator('#advMsgs')).toContainText('โฟกัสเก็บเงินลูกค้าก่อน'); // the chat is kept in the save
  await page.locator('#advX').click();
  await expect(page.locator('#advChat')).toBeHidden();
  expect(errors).toEqual([]);
});
