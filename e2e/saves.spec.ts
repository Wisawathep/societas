// Saves survive a flaky or refusing database (review 2026-12-22 F1-F4), and an MA answer goes to
// the client whose offer is open (F5). The fake DB has the real 256 KiB document limit.
import { expect, test, type Page } from '@playwright/test';

type Opts = { docs?: Record<string, unknown>; failGet?: string[]; failSet?: string[]; hangGet?: string[]; hangSet?: string[] };
const fakeDb = (o: Opts) => {
  const w = window as any, docs: Record<string, any> = o.docs || {};
  w.__docs = docs; w.__db = { failGet: o.failGet || [], failSet: o.failSet || [], hangGet: o.hangGet || [], hangSet: o.hangSet || [] };
  const hang = (l: string[], p: string) => (l.some((x) => p.includes(x)) ? new Promise<void>(() => {}) : undefined);
  const ref = (p: string) => ({
    get: async () => { await hang(w.__db.hangGet, p); if (w.__db.failGet.some((x: string) => p.includes(x))) throw new Error('offline'); return { exists: p in docs, data: () => docs[p] }; },
    set: async (v: unknown) => {
      await hang(w.__db.hangSet, p);
      if (w.__db.failSet.some((x: string) => p.includes(x))) throw new Error('offline');
      const t = JSON.stringify(v);
      if (new TextEncoder().encode(t).length > 262144) throw Object.assign(new Error('document too large'), { code: 'invalid_argument' });
      docs[p] = JSON.parse(t);
    },
    delete: async () => { delete docs[p]; },
  });
  const col = () => ({ where: () => col(), orderBy: () => col(), limit: () => col(), get: async () => ({ docs: [] }) });
  w.claude = { use: async (c: string) => (c === 'db' ? { doc: ref, collection: col } : null), hot: { snapshot: (f: unknown) => { w.__S = f; } } };
};
const errors: string[] = [];
test.beforeEach(({ page }) => { errors.length = 0; page.on('pageerror', (e) => errors.push(e.message)); });
test.afterEach(() => expect(errors).toEqual([]));

const click = (page: Page, sel: string) => page.locator(sel).first().evaluate((b: HTMLElement) => b.click());
const closeModal = (page: Page) => page.evaluate(() => document.getElementById('modal')?.classList.remove('open'));
const fillSetup = async (page: Page, name: string) => {
  await page.locator('#sName').fill(name);
  for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
};
const slotName = (page: Page, n: number) => page.evaluate((k) => (window as any).__docs['saves/slot' + k]?.sum.name, n);

/** Documents of a DB where slots 1.. hold these companies (slot 1 in use). */
async function companies(page: Page, ...names: string[]) {
  await page.addInitScript(fakeDb, {});
  await page.goto('/');
  await page.locator('#tmenu [data-act="newgame"]').click();
  await fillSetup(page, names[0]!);
  await expect.poll(() => slotName(page, 1)).toBe(names[0]);
  const docs = await page.evaluate(() => (window as any).__docs);
  names.forEach((name, i) => {
    const d = JSON.parse(JSON.stringify(docs['saves/slot1'])), s = JSON.parse(d.state);
    s.profile.name = name; d.state = JSON.stringify(s); d.sum.name = name; docs['saves/slot' + (i + 1)] = d;
  });
  return docs as Record<string, any>;
}
const reopen = async (page: Page, o: Opts) => { const p = await page.context().newPage(); p.on('pageerror', (e) => errors.push(e.message)); await p.addInitScript(fakeDb, o); await p.goto('/'); return p; };

test('a slot that cannot be read is never written over, and opens after a retry (F2)', async ({ page }) => {
  const docs = await companies(page, 'Precious');
  const p = await reopen(page, { docs, failGet: ['slot1'] });
  await expect(p.locator('#tmenu [data-act="slotretry"]')).toBeVisible({ timeout: 10000 });
  await p.locator('#tmenu [data-act="newgame"]').click();
  await expect(p.locator('#mbox .slot').first()).toContainText('อ่านสล็อตนี้ไม่ได้');
  await expect(p.locator('#mbox .slot').first().locator('[data-act="slotnew"]')).toHaveCount(0);
  await p.locator('#mbox [data-act="slotnew"][data-id="2"]').click();
  await fillSetup(p, 'Second');
  await expect.poll(() => slotName(p, 2)).toBe('Second');
  expect(await slotName(p, 1)).toBe('Precious');
  // second visit: the DB answers again, the retry opens the company
  const q = await reopen(page, { docs, failGet: ['slot1'] });
  await expect(q.locator('#tmenu [data-act="slotretry"]')).toBeVisible({ timeout: 10000 });
  await q.evaluate(() => { (window as any).__db.failGet = []; });
  await q.locator('#tmenu [data-act="slotretry"]').click();
  await expect(q.locator('#tmenu')).toContainText('Precious');
  await expect(q.locator('#tmenu [data-act="slotretry"]')).toHaveCount(0);
});

test('a broken save asks before it is replaced (F2)', async ({ page }) => {
  const p = await reopen(page, { docs: { 'saves/slot1': { state: '{"v":2,"prof' } } });
  await p.locator('#tmenu [data-act="newgame"]').click();
  await p.locator('#mbox [data-act="slotnew"][data-id="1"]').click();
  await expect(p.locator('#mbox')).toContainText('เขียนทับสล็อต 1?');
  await p.locator('#mbox [data-act="slotnewok"]').click();
  await fillSetup(p, 'Replaced');
  await expect.poll(() => slotName(p, 1)).toBe('Replaced');
});

test('Side Story progress is kept when its save cannot be read (F3)', async ({ page }) => {
  const state = JSON.stringify({ v: 1, best: { qa1: { g: 'S', proc: 95, out: 90 } }, cards: ['x1'], cur: null, runs: 3 });
  const p = await reopen(page, { docs: { 'saves/side': { state, at: 1 } }, failGet: ['side'] });
  await p.locator('#tmenu [data-ss="open"]').click();
  await expect(p.locator('#v-side [data-ss="retry"]')).toBeVisible({ timeout: 10000 });
  await p.locator('#v-side [data-ss="role"]').first().click();
  await expect(p.locator('#v-side .ssintro')).toBeVisible(); // locked
  await p.evaluate(() => { (window as any).__db.failGet = []; });
  await p.locator('#v-side [data-ss="retry"]').click();
  await expect(p.locator('#v-side [data-ss="retry"]')).toHaveCount(0);
  await p.locator('#v-side [data-ss="role"][data-r="ba"]').click();
  await p.locator('#v-side [data-ss="start"]').first().click();
  await expect.poll(() => p.evaluate(() => JSON.parse((window as any).__docs['saves/side'].state).runs)).toBe(4);
  expect(await p.evaluate(() => { const s = JSON.parse((window as any).__docs['saves/side'].state); return [s.best.qa1.g, s.cards]; })).toEqual(['S', ['x1']]);
});

test('a half-played chapter that no longer fits is dropped once, also in the save (SS2-08)', async ({ page }) => {
  const state = JSON.stringify({ v: 1, best: { qa1: { g: 'S', proc: 95, out: 90 } }, cards: [], cur: { ch: 'qa1', i: 9, ph: 'scene' }, runs: 3 });
  const p = await reopen(page, { docs: { 'saves/side': { state, at: 1 } } });
  await p.locator('#tmenu [data-ss="open"]').click();
  await expect(p.locator('#ssToast')).toContainText('ถูกปรับใหม่');
  await expect.poll(() => p.evaluate(() => { const s = JSON.parse((window as any).__docs['saves/side'].state); return [s.cur, s.best.qa1.g, s.runs]; })).toEqual([null, 'S', 3]);
});

test('switching slots waits for a save that has not gone through (F4)', async ({ page }) => {
  const docs = await companies(page, 'Alpha', 'Beta');
  const p = await reopen(page, { docs });
  await expect(p.locator('#tmenu')).toContainText('Alpha');
  await p.evaluate(() => { (window as any).__db.failSet = ['slot1']; });
  await click(p, '#aTeam');
  await closeModal(p);
  await p.locator('#tmenu [data-act="slots"]').click();
  await p.locator('#mbox [data-act="slotload"][data-id="2"]').click();
  await expect(p.locator('#mbox')).toContainText('ยังบันทึกบริษัทเดิมไม่ได้');
  await p.locator('#mbox button.pri[data-act="slotload"]').click(); // still offline
  await expect(p.locator('#mbox')).toContainText('ยังบันทึกบริษัทเดิมไม่ได้');
  await p.evaluate(() => { (window as any).__db.failSet = []; });
  await p.locator('#mbox button.pri[data-act="slotload"]').click();
  await expect.poll(() => p.evaluate(() => (window as any).__S().profile.name)).toBe('Beta');
  expect(await p.evaluate(() => JSON.parse((window as any).__docs['saves/slot1'].state).ap)).toBe(9);
  expect(await slotName(p, 2)).toBe('Beta');
  // leaving without the unsaved part is still possible
  await p.evaluate(() => { (window as any).__db.failSet = ['slot2']; });
  await click(p, '#aTeam'); await closeModal(p);
  await click(p, '#bExit');
  await p.locator('#tmenu [data-act="slots"]').click();
  await p.locator('#mbox [data-act="slotload"][data-id="1"]').click();
  await p.locator('#mbox [data-force]').click();
  await expect.poll(() => p.evaluate(() => (window as any).__S().profile.name)).toBe('Alpha');
});

test('a company too big for one plain document still saves and loads (F1)', async ({ page }) => {
  const docs = await companies(page, 'BigCo');
  const p = await reopen(page, { docs });
  await expect(p.locator('#tmenu')).toContainText('BigCo');
  await click(p, '#aTeam'); await closeModal(p); // the first save sets the test hook
  await p.evaluate(() => { const S = (window as any).__S(); S.mail = Array.from({ length: 150 }, (_, i) => ({ id: 'x' + i, m: 1, from: 'CFO', tag: 'exec', subj: 'รายงาน ' + i, body: ('กำไรเดือนนี้ ' + i * 7919 + ' ฿ ').repeat(60), read: true, done: true, res: '' })); });
  await click(p, '#aTeam'); await closeModal(p);
  await expect.poll(() => p.evaluate(() => !!(window as any).__docs['saves/slot1'].pack)).toBe(true);
  const saved = await p.evaluate(() => (window as any).__docs);
  const q = await reopen(page, { docs: saved });
  await expect(q.locator('#tmenu')).toContainText('BigCo');
  await click(q, '#aLead'); // any action publishes the state to the test hook
  expect(await q.evaluate(() => { const S = (window as any).__S(); return [S.ap <= 8, S.mail.filter((m: any) => m.id[0] === 'x').length, S.mail.find((m: any) => m.id === 'x100').body.length > 900]; })).toEqual([true, 149, true]);
});

test('a save the database refuses warns in the game and stops retrying (F1)', async ({ page }) => {
  const docs = await companies(page, 'StuckCo');
  const p = await reopen(page, { docs });
  await expect(p.locator('#tmenu')).toContainText('StuckCo');
  await p.locator('#tmenu [data-act="slots"]').click();
  await p.locator('#mbox [data-act="slotplay"]').click();
  await click(p, '#aTeam'); await closeModal(p);
  await p.evaluate(() => { let a = 1; (window as any).__S().noise = Array.from({ length: 60000 }, () => (a = (a * 48271) % 2147483647) / 2147483647); });
  await click(p, '#aTeam'); await closeModal(p);
  await expect(p.locator('#saveBad [role="alert"]')).toContainText('บันทึกไม่ได้');
  await p.evaluate(() => { delete (window as any).__S().noise; });
  await p.locator('#saveBad [data-act="saveretry"]').click();
  await expect(p.locator('#saveBad [role="alert"]')).toHaveCount(0);
});

test('the MA answer goes to the client whose offer is open (F5)', async ({ page }) => {
  const docs = await companies(page, 'MaCo'), d = docs['saves/slot1'], s = JSON.parse(d.state);
  const mk = (id: string, q: number) => ({ id, stage: 'won', facts: [], meet: 1, price: 1000000, term: '30/40/30', wonM: 1, doneM: 1, opt: 'fit', proj: { effort: 10, done: 10, q, start: 1, planM: 2, ms: [0, 1], rec: 1000000 }, maOffer: true });
  s.deals = [mk('clinic', 90), mk('factory', 95)]; d.state = JSON.stringify(s);
  const p = await reopen(page, { docs });
  await expect(p.locator('#tmenu')).toContainText('MaCo');
  await p.locator('#tmenu [data-act="slots"]').click();
  await p.locator('#mbox [data-act="slotplay"]').click();
  await click(p, '[data-act="maoffer"][data-id="factory"]');
  await click(p, '[data-act="machoose"][data-v="none"]');
  expect(await p.evaluate(() => (window as any).__S().deals.map((x: any) => [x.id, !!x.maDone]))).toEqual([['clinic', false], ['factory', true]]);
});

// ---- the database never answers (F6) and the late meeting summary (F10)

test('the title opens when a slot read never answers, and that slot is not written over (F6)', async ({ page }) => {
  const docs = await companies(page, 'Alpha', 'Beta');
  const p = await page.context().newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install();
  await p.addInitScript(fakeDb, { docs, hangGet: ['slot2', 'meta'] });
  await p.goto('/');
  await expect(p.locator('#tmenu')).toContainText('กำลังโหลด');
  await p.clock.runFor(11000);
  await expect(p.locator('#tmenu')).toContainText('Alpha');
  await p.locator('#tmenu [data-act="slots"]').click();
  const row = p.locator('#mbox .slot').nth(1);
  await expect(row).toContainText('อ่านสล็อตนี้ไม่ได้');
  await expect(row.locator('[data-act="slotnew"]')).toHaveCount(0);
});

test('switching slots does not hang when a save or a read never answers (F6)', async ({ page }) => {
  const docs = await companies(page, 'Alpha', 'Beta');
  const p = await page.context().newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.clock.install();
  await p.addInitScript(fakeDb, { docs });
  await p.goto('/');
  await expect(p.locator('#tmenu')).toContainText('Alpha');
  const db = (o: object) => p.evaluate((o) => Object.assign((window as any).__db, o), o);
  const load2 = async () => {
    await p.locator('#tmenu [data-act="slots"]').click();
    await p.locator('#mbox [data-act="slotload"][data-id="2"]').click();
    await p.clock.runFor(600);
    await expect(p.locator('#mbox')).toContainText('กำลังรอฐานข้อมูล');
  };
  // the target slot cannot be read: say so in the pop-up
  await db({ hangGet: ['slot2'] });
  await load2();
  await p.clock.runFor(10500);
  await expect(p.locator('#mbox [role="alert"]')).toContainText('โหลดสล็อต 2 ไม่สำเร็จ');
  await closeModal(p);
  // the player cancels the wait: nothing is switched when the answer never comes
  await load2();
  await p.locator('#mbox .acts [data-act="slotx"]').click();
  await p.clock.runFor(10500);
  await expect(p.locator('#modal')).not.toHaveClass(/open/);
  await expect(p.locator('#tmenu')).toContainText('Alpha');
  // the save of the old company never answers: offer the choice instead of doing nothing
  await db({ hangGet: [], hangSet: ['slot1'] });
  await load2();
  await p.clock.runFor(10500);
  await expect(p.locator('#mbox')).toContainText('ยังบันทึกบริษัทเดิมไม่ได้');
  await p.locator('#mbox [data-force]').click();
  await expect(p.locator('#mbox')).not.toContainText('ยังบันทึกบริษัทเดิมไม่ได้');
  await expect.poll(() => p.evaluate(() => (window as any).__docs['saves/meta'].cur)).toBe(2);
  await expect(p).toHaveURL(/#hq/);
});

test('the meeting summary opens at once and never covers a later pop-up (F6, F10)', async ({ page }) => {
  const docs = await companies(page, 'MeetCo');
  const p = await reopen(page, { docs, hangSet: ['meetings/'] });
  await expect(p.locator('#tmenu')).toContainText('MeetCo');
  await p.locator('#tmenu [data-act="slots"]').click();
  await p.locator('#mbox [data-act="slotplay"]').click();
  await click(p, '#aTeam'); await closeModal(p);
  await p.evaluate(() => { const S = (window as any).__S(); S.deals.find((d: any) => d.id === 'clinic').stage = 'met'; });
  await click(p, '#aTeam'); await closeModal(p);
  await click(p, '[data-act="meet"][data-id="clinic"]');
  await p.locator('#mbox [data-act="endmeet"]').click();
  await expect(p.locator('#mbox [data-act="endmeet"]')).toHaveCount(0, { timeout: 1000 });
  await expect(p.locator('#modal')).toHaveClass(/open/);
});

// ---- review 2026-12-22 F12-F14, U14, U15

test('Side Story warns while it cannot save, and saves when the database is back (F12)', async ({ page }) => {
  const p = await reopen(page, { failSet: ['side'] });
  await p.locator('#tmenu [data-ss="open"]').click();
  await p.locator('#v-side [data-ss="role"][data-r="qa"]').click();
  await p.locator('#v-side [data-ss="start"]').first().click();
  await expect(p.locator('#v-side .sssave')).toContainText('บันทึก Side Story ยังไม่สำเร็จ', { timeout: 10000 });
  await p.evaluate(() => { (window as any).__db.failSet = []; });
  await p.locator('#v-side .sssave button').click();
  await expect(p.locator('#v-side .sssave')).toBeEmpty();
  expect(await p.evaluate(() => JSON.parse((window as any).__docs['saves/side'].state).cur.ch)).toBe('qa1');
});

test('focus follows the player in Side Story and in settings (U15)', async ({ page }) => {
  const p = await reopen(page, {});
  const at = () => p.evaluate(() => { const a = document.activeElement!; return a.className + '|' + a.textContent!.slice(0, 30); });
  await p.locator('#setT button').click();
  await p.keyboard.press('Escape');
  await expect(p.locator('#setT button')).toBeFocused();
  await p.locator('#tmenu [data-ss="open"]').click();
  await expect.poll(at).toContain('Side Story');
  await p.locator('#v-side [data-ss="role"][data-r="qa"]').click();
  await expect.poll(at).toContain('QA');
  await p.locator('#v-side [data-ss="start"]').first().click();
  await p.locator('#v-side [data-ss="go"]').click();
  await p.locator('#v-side [data-ss="pick"]').first().click();
  await expect.poll(at).toMatch(/^ssres/);
});

test('a company reopened with a proposal due carries on with the client\'s answer (F13)', async ({ page }) => {
  const docs = await companies(page, 'DueCo'), d = docs['saves/slot1'], s = JSON.parse(d.state);
  Object.assign(s.deals.find((x: any) => x.id === 'clinic'), { stage: 'proposed', decide: s.month, price: 900000, term: '30/40/30', waited: true, facts: [], ch: 0 });
  d.state = JSON.stringify(s);
  const p = await reopen(page, { docs });
  await expect(p.locator('#modal')).toHaveClass(/open/, { timeout: 5000 });
});

test('a used action button says so, and focus stays in its panel (U14, U15)', async ({ page }) => {
  const docs = await companies(page, 'LeadCo');
  const p = await reopen(page, { docs });
  await expect(p.locator('#tmenu')).toContainText('LeadCo');
  await p.locator('#tmenu [data-act="slots"]').click();
  await p.locator('#mbox [data-act="slotplay"]').click();
  await closeModal(p);
  await p.locator('#aLead').click();
  await expect(p.locator('#aLead')).toHaveText('หาลูกค้าใหม่ (ใช้แล้วเดือนนี้)');
  await expect(p.locator('#aLead')).toBeDisabled();
  await closeModal(p);
  await expect.poll(() => p.evaluate(() => document.activeElement !== document.body || document.getElementById('modal')!.classList.contains('open'))).toBe(true);
});
