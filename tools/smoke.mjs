// Loads a production build as a new player and counts page errors. Works on any build, not only the dev server.
// usage: npm run build && npm run preview -- --port 4173, then PORT=4173 node tools/smoke.mjs [picture.png]
import { PORT, open, outDir } from './browser.mjs';
const out = process.argv[2] ?? `${outDir()}/smoke.png`;
const { browser, page } = await open({ save: { plays: 0, mapStars: [], flameSeen: false } });
await page.goto(`http://localhost:${PORT}/`);
await page.waitForSelector('canvas');
await page.waitForTimeout(6000);
await page.screenshot({ path: out });
console.log('page errors', page.errors, '->', out);
await browser.close();
process.exitCode = page.errors ? 1 : 0;
