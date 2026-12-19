// Renders the README art in docs/banner/*.html to PNG (@2x) with Playwright.
// Usage: node scripts/render-banner.mjs   (set PW_CHROME to use a system Chrome)
import { chromium } from '@playwright/test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const targets = [
  { src: 'docs/banner/wordmark.html', out: 'docs/wordmark.png', width: 1600, height: 320, transparent: true, clip: { x: 190, y: 30, width: 1236, height: 276 } },
  // after the wordmark: the banner embeds docs/wordmark.png
  { src: 'docs/banner/banner.html', out: 'docs/banner.png', width: 1280, height: 640 },
  { src: 'docs/banner/faceoff.html', out: 'docs/banner-faceoff.png', width: 1280, height: 640 },
];
const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
for (const t of targets) {
  const page = await browser.newPage({ viewport: { width: t.width, height: t.height }, deviceScaleFactor: 2 });
  await page.goto(pathToFileURL(join(root, t.src)).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(root, t.out), omitBackground: !!t.transparent, clip: t.clip });
  await page.close();
}
await browser.close();
