import { expect, test, type Page } from '@playwright/test';

// The project screen: AI use, checks by risk, and the code library, from a started company with one project.
const SHOT = process.env.WORK_SHOTS;
const closeAll = async (page: Page) => { for (let i = 0; i < 25 && (await page.locator('#modal.open').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(80); } };

test('chooses AI use and checks for a project, and an owner for the code library', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    let a = 7; Math.random = () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
    const p = (id: string, n: string, r: string, k: number, as: string) => ({ id, n, r, k, s: 50_000, m: 75, h: 1, tm: 5, as, tr: '' });
    const state = {
      v: 2, profile: { name: 'WorkCo', color: 'red', ceo: 'dev', focus: 'priv', office: 'cowork', len: 0 }, month: 5, cash: 4_000_000, ap: 10, rep: 50, od: false, odUsed: 0, free: 0, freeUsed: false, over: false,
      team: [p('a', 'ก้อง', 'Senior Developer', 4, 'clinic'), p('b', 'ฟ้า', 'Junior Developer', 2, 'clinic'), p('c', 'นัท', 'Junior Developer', 2, 'clinic')],
      deals: [{ id: 'clinic', stage: 'won', price: 780_000, opt: 'full', wonM: 4, term: '30/40/30', ko: { acc: 1 }, facts: [], proj: { done: 8, effort: 55, q: 80, start: 4, planM: 5, rec: 0, hd: [8], ms: [] } }],
      leads: [], sched: {}, recv: [], bonds: 0, log: [], cards: ['aireview', 'riskqc', 'reuse'], queue: [], managed: [], event: null, market: [], loan: 0, equity: 0, hist: [], fin: { rev: 0, cost: 0, cin: 0, cout: 0 }, used: [], lib: { sme: 2 }, libQ: { sme: 42 },
    };
    (window as unknown as { claude: object }).claude = { hot: { data: state } };
  });
  await page.goto('/#projects');
  await closeAll(page);
  const v = page.locator('#projx');
  await expect(v).toContainText('ความเสี่ยงของโครงการ: สูง');
  await v.getByLabel('การใช้ AI').selectOption('2');
  await v.getByLabel(/งานเสี่ยงต่ำ/).selectOption('0');
  await v.getByLabel(/งานเสี่ยงสูง/).selectOption('2');
  await expect(v).toContainText('คอขวดอยู่ที่การตรวจ');
  await expect(v).toContainText('ความเสียหายที่หลุดถึงลูกค้า');
  await v.getByLabel('คนดูแลคลัง').selectOption('');
  if (SHOT) {
    await page.addStyleTag({ content: '#logtw,#achtw,.appbar,#ceoBar,#advFab{visibility:hidden!important}' });
    await v.locator('.wctl').screenshot({ path: `${SHOT}/work.png` }); await page.locator('#libpan').screenshot({ path: `${SHOT}/library.png` });
    await page.setViewportSize({ width: 390, height: 844 }); await v.locator('.wctl').screenshot({ path: `${SHOT}/work-phone.png` }); await page.setViewportSize({ width: 1280, height: 800 }); await page.addStyleTag({ content: '#logtw,#achtw,.appbar,#ceoBar,#advFab{visibility:visible!important}' });
  }
  await page.locator('#bEnd').click();
  await page.locator('#yEnd').click();
  await expect(page.locator('#mbox')).toContainText('ค่าเครื่องมือ AI');
  await expect(page.locator('#mbox')).toContainText('รอคนตรวจ');
  await expect(page.locator('#mbox')).toContainText('ล้าสมัยแล้ว');
  await closeAll(page);
  await page.evaluate(() => { location.hash = 'projects'; });
  await v.getByLabel('คนดูแลคลัง').selectOption({ index: 1 });
  await expect(v.locator('#libpan')).toContainText('ได้บั๊กเก่าติดไป');
  await v.getByRole('button', { name: 'เลิกใช้' }).click();
  await expect(v.locator('#libpan')).toHaveCount(0);
  expect(errors).toEqual([]);
});
