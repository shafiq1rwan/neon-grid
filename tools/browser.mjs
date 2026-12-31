// Shared by the test scripts: opens the game in an installed browser with a ready-made save.
// env: PORT (default 5173, `npm run dev`), BROWSER (msedge or chrome; default Edge on Windows, Chrome elsewhere)
import fs from 'node:fs';
import { chromium } from 'playwright-core';

export const PORT = process.env.PORT ?? 5173;
/** Default folder for pictures (git-ignored). */
export const OUT = 'output/mockups/tools';
const PHONE = 'Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';

export function outDir(dir = OUT) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** `phone` makes Phaser use its mobile pipeline, which draws one texture per batch. */
export async function open({ phone = false, scale = 1, save = {}, args = [] } = {}) {
  const channel = process.env.BROWSER ?? (process.platform === 'win32' ? 'msedge' : 'chrome');
  const browser = await chromium.launch({ channel, headless: true, args });
  const page = await browser.newPage({
    viewport: phone ? { width: 844, height: 390 } : { width: 1280, height: 720 },
    deviceScaleFactor: scale,
    ...(phone ? { userAgent: PHONE, hasTouch: true } : {}),
  });
  page.errors = 0;
  page.on('pageerror', (e) => { page.errors++; console.log('PAGEERROR', e.message); });
  const data = { tutorialDone: true, hackTipDone: true, muted: true, plays: 3, mapStars: [3, 3, 3, 3, 3], flameSeen: true, ...save };
  await page.addInitScript((d) => {
    if (window.top !== window) return; // not in the ad SDK's frames
    localStorage.setItem('neon-wasteland-defense:v1', JSON.stringify(d));
  }, data);
  return { browser, page };
}

/** Dev server only: it needs the `window.__nwd` debug hook. */
export async function toMenu(page, season = 'winter') {
  await page.goto(`http://localhost:${PORT}/?season=${season}`);
  await page.waitForFunction(() => window.__nwd?.scene.getScene('MenuScene')?.sys.isActive(), null, { timeout: 60000 });
}

export async function toSector(page, mapIndex) {
  await page.evaluate((m) => {
    // braces: returning the scene would copy the whole game to the test (slow, and crashes the page after a while)
    window.__nwd.scene.getScene('MenuScene').scene.start('GameScene', { mapIndex: m });
  }, mapIndex);
  await page.waitForFunction(() => window.__nwd.scene.getScene('GameScene').sys.isActive());
  await page.waitForTimeout(500);
}
