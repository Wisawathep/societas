import { expect, test, type Page } from '@playwright/test';

// Business domain research: homework on a deal, the deep question in the meeting, the domain file on
// the sales page, and the BA's work flow map in Side Story.
const SHOT = process.env.DOMAIN_SHOTS;
const shot = async (page: Page, sel: string, n: string) => { if (SHOT) await page.locator(sel).first().screenshot({ path: `${SHOT}/${n}-${page.viewportSize()!.width}.png` }); };
const closeAll = async (page: Page) => { for (let i = 0; i < 25 && (await page.locator('#modal.open').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(80); } };

for (const width of [1280, 390]) {
  test(`homework before a meeting at ${width}px`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
    await page.locator('#sName').fill('DomainCo');
    for (let i = 0; i < 3; i++) await page.locator('#mbox button.pri').last().click();
    await closeAll(page);
    await page.evaluate(() => { location.hash = 'sales'; });
    const card = page.locator('#deals .deal', { hasText: 'ยิ้มสวย' }), desk = card.locator('.dmdesk');
    await desk.locator('summary').click();
    await expect(desk).toContainText('คลินิกและโรงพยาบาล 0/3');
    for (const [i, n] of ['สังเกตหน้างาน (1)', 'อ่านเอกสารและกฎหมาย (1)', 'คุยกับคนในวงการ (1)'].entries()) {
      await desk.getByRole('button', { name: n }).click();
      await page.waitForTimeout(80);
      await closeAll(page);
      await expect(desk).toContainText(`${i + 1}/3`);
    }
    await expect(desk).toContainText('โอกาสชนะ +15%');
    await shot(page, '#deals .deal', '1-desk');
    await expect(page.locator('#dombook')).toContainText('1/12 ธุรกิจ');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await shot(page, '#dombook', '2-book');

    await card.locator('[data-act="qualify"]').click();
    await page.locator('#mbox [data-v="go"]').click();
    await closeAll(page);
    await card.locator('[data-act="meet"]').click();
    await expect(page.locator('#mbox .chips.deep button')).toHaveCount(3);
    await shot(page, '#mbox', '3-meeting');
    await page.locator('#mbox .chips.deep button').first().click();
    await expect(page.locator('#chat .msg.sys')).toHaveCount(2); // one question, two facts
    await expect(page.locator('#chat')).toContainText('Pain จริง');

    // after the meeting: sort what is known from what is guessed, then have the client confirm
    await page.locator('#mbox [data-act="endmeet"]').first().click();
    await closeAll(page);
    const brief = card.locator('.brief');
    await brief.locator('summary').click();
    const rows = brief.locator('.brrow'), n = await rows.count();
    await expect(brief.getByRole('button', { name: /^ตรวจสรุป/ })).toBeDisabled();
    for (let i = 0; i < n; i++) await rows.nth(i).getByRole('button', { name: 'สมมติฐาน' }).click();
    await shot(page, '#deals .brief', '6-brief');
    await brief.getByRole('button', { name: /^ตรวจสรุป/ }).click();
    await closeAll(page);
    await expect(brief.locator('summary')).toContainText(/ถูก [1-9]/);
    await shot(page, '#deals .brief', '7-brief-done');
    const known = await card.locator('.facts > div').count();
    await brief.getByRole('button', { name: /^ขอให้ลูกค้ายืนยัน/ }).click();
    await expect.poll(() => card.locator('.facts > div').count()).toBeGreaterThan(known);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });

  test(`the BA draws the work flow at ${width}px`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.locator('[data-ss="open"]').first().click();
    await page.locator('[data-ss="role"][data-r="ba"]').click();
    await page.locator('[data-ss="start"][data-id="ba1"]').first().click();
    const map = page.locator('.ssflow');
    await expect(map).toContainText('ต้องอ่านเอกสารหรือดูหน้างานก่อน');
    await page.locator('[data-ss="probe"][data-id="noshow"]').click();
    await expect(page.locator('.ssmat')).toContainText('นัด 30 คิว ไม่มา 9 คิว');
    for (const t of ['คนไข้ทัก LINE', 'เปิดตารางหมอ', 'จดนัด', 'โทรเตือน', 'ได้พบหมอ']) await map.getByRole('button', { name: t }).click();
    await shot(page, '.ssplay', '4-map');
    const send = map.getByRole('button', { name: 'ส่งแผนภาพ' });
    await expect(send).toBeDisabled();
    await map.getByRole('button', { name: 'จดนัด' }).click(); await send.click();
    await expect(map.getByRole('alert')).toContainText('ลำดับถูกแล้ว');
    await map.getByRole('button', { name: 'โทรเตือน' }).click(); await send.click();
    await expect(map.getByRole('status')).toContainText('3 ใน 10 คิว');
    await shot(page, '.ssplay', '5-map-done');
    await page.locator('[data-ss="go"]').click();
    await expect(page.locator('.ssopts button').first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}
