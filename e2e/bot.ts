// A simple bot that plays the game through the UI: starts a company, then ends months,
// answering every pop-up (primary button, else the first option, else Esc). Math.random and
// Date.now are fixed, so the same build plays the same game every run.
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

type Ev = Record<string, { o: string[][] }>;
const EV = JSON.parse(readFileSync(new URL('../src/content/events.json', import.meta.url), 'utf8')) as { xev: Ev; base: Ev };

export interface BotResult { months: number; errors: string[]; heads: string[]; stats: string }

const ACTS = ['kickoff', 'maoffer', 'qualify', 'propose', 'bidprep', 'tor', 'meet'];

/** Clear pop-ups: in a client meeting ask up to 4 questions, then end it; else primary button, else first option, else Esc. */
async function answerModals(page: Page, heads: string[], log: boolean) {
  let chips = 0;
  for (let i = 0; i < 40 && (await page.locator('#modal.open').count()); i++) {
    const h = ((await page.locator('#mbox h2:not(.cardt)').first().textContent({ timeout: 1000 }).catch(() => '')) ?? '').trim();
    heads.push(h);
    if (log) console.log('MODAL', h.slice(0, 60));
    if (/^ปิดเดือน/.test(h) && /เกมจบ/.test((await page.locator('#mbox').textContent()) ?? '')) { heads.push('END'); return true; }
    const name = page.locator('#mbox #sName');
    if ((await name.count()) && !(await name.inputValue())) await name.fill('BotCo');
    const chip = page.locator('#mbox [data-act="chip"]:not([disabled])').first();
    const end = page.locator('#mbox [data-act="endmeet"]').first();
    const pri = page.locator('#mbox button.pri:not([disabled])').last();
    const opt = page.locator('#mbox button.opt:not([disabled])').first();
    const btn = chips < 4 && (await chip.count()) ? (chips++, chip) : (await end.count()) ? end : (await pri.count()) ? pri : (await opt.count()) ? opt : null;
    const stuck = heads.length > 4 && heads.slice(-5).every((x) => x === h);
    if (!btn || stuck) await page.keyboard.press('Escape');
    else {
      // events shuffle their choices: take the first one of the content file, so the baselines still compare the same game
      const k = (await btn.getAttribute('data-act')) === 'ev' ? (await btn.getAttribute('data-k'))! : '';
      const first = k && (EV.xev[k] ?? EV.base[k])!.o[0]![0];
      await (first ? page.locator(`#mbox [data-act="ev"][data-v="${first}"]`) : btn).evaluate((b: HTMLElement) => b.click());
    }
    await page.waitForTimeout(80);
  }
  return false;
}

/** One month of play when active: push deals forward on the sales page, staff projects. */
async function workMonth(page: Page, heads: string[], log: boolean) {
  const go = async (v: string) => { await page.locator(`#nav [data-go="${v}"]`).evaluate((b: HTMLElement) => b.click()); await page.waitForTimeout(60); };
  await go('sales');
  const used: Record<string, number> = {};
  for (let n = 0; n < 6; n++) {
    let clicked = false;
    for (const a of ACTS) {
      if ((used[a] ?? 0) >= (a === 'meet' || a === 'tor' ? 1 : 2)) continue;
      const b = page.locator(`main [data-act="${a}"]:visible:not([disabled]), #game [data-act="${a}"]:visible:not([disabled])`).first();
      if (await b.count()) { used[a] = (used[a] ?? 0) + 1; if (log) console.log('ACT', a); await b.evaluate((x: HTMLElement) => x.click()); await page.waitForTimeout(80); clicked = true; break; }
    }
    if (!clicked) break;
    if (await answerModals(page, heads, log)) return true;
  }
  await go('team');
  const sels = page.locator('select[data-as]');
  for (let i = 0; i < (await sels.count()); i++) {
    const sel = sels.nth(i);
    const v = await sel.inputValue();
    const proj = await sel.locator('option').evaluateAll((os) => (os as HTMLOptionElement[]).find((o) => o.textContent!.startsWith('โครงการ'))?.value ?? '');
    if (proj && (v === '' || v === 'sales')) { await sel.selectOption(proj); await page.waitForTimeout(40); }
  }
  await go('hq');
  return answerModals(page, heads, log);
}

export async function playBot(page: Page, url: string, months: number, seed = 1, active = false): Promise<BotResult> {
  const log = !!process.env.BOT_LOG;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((sd) => {
    let a = sd >>> 0;
    Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    // libraries (React) draw from Math.random while loading; restart the stream when the game starts
    (window as unknown as { __reseed: () => void }).__reseed = () => { a = sd >>> 0; };
    Date.now = () => 1_800_000_000_000;
  }, seed);
  await page.goto(url);
  const heads: string[] = [];
  const closed = () => Math.max(0, ...heads.map((h) => Number(/^ปิดเดือน (\d+)/.exec(h)?.[1] ?? 0)));
  await page.evaluate(() => (window as unknown as { __reseed: () => void }).__reseed());
  await page.getByRole('button', { name: /^เริ่มเกม/ }).click();
  for (let step = 0; step < months * 3 && closed() < months; step++) {
    if (await answerModals(page, heads, log)) break;
    if (active && (await workMonth(page, heads, log))) break;
    await page.locator('#bEnd').evaluate((b: HTMLElement) => b.click());
    await page.waitForTimeout(80);
    if (await answerModals(page, heads, log)) break;
  }
  const stats = ((await page.getByRole('banner').first().textContent().catch(() => '')) ?? '').replace(/\s+/g, ' ').trim();
  return { months: closed(), errors, heads, stats };
}
