// One picture of every tower on real platforms: an empty row, then levels 1, 2 and 3.
// usage: node tools/towers.mjs [picture.png]   env: PORT, BROWSER
import fs from 'node:fs';
import { open, outDir, toMenu, toSector } from './browser.mjs';
const out = process.argv[2] ?? `${outDir()}/towers.png`;
const { browser: b, page: p } = await open();
await toMenu(p);
await toSector(p, 4);
const urls = await p.evaluate(async () => { const G = window.__nwd; const g = G.scene.getScene('GameScene'); G.scene.getScene('UIScene').scene.setVisible(false); g.waves.hold = true; g.economy.earn(99999);
  const types = ['pulse', 'cannon', 'missile', 'tesla', 'laser', 'cryo', 'flame']; const plats = g.map.platforms; const shots = []; let k = 0; const aims = [-0.5, 0.4, -2.6, 0, -1.57, 0, 0.2];
  for (let lv = 0; lv <= 3; lv++) { g.towers.clear(); await new Promise((r) => setTimeout(r, 100)); if (lv) types.forEach((t, i) => { const w = g.towers.build(i, t); for (let q = 1; q < lv; q++) g.towers.upgrade(w); w.aim = aims[i]; w.idle = 0; });
    await new Promise((r) => setTimeout(r, 1500)); const im = await new Promise((r) => G.renderer.snapshot((i) => r(i))); const c = document.createElement('canvas'); c.width = 7 * 130; c.height = 140; const x = c.getContext('2d'); types.forEach((t, i) => x.drawImage(im, plats[i].x - 65, plats[i].y - 85, 130, 140, i * 130, 0, 130, 140)); shots.push(c.toDataURL()); }
  const c = document.createElement('canvas'); c.width = 7 * 260; c.height = 4 * 280; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; for (let i = 0; i < 4; i++) { const im = new Image(); im.src = shots[i]; await im.decode(); x.drawImage(im, 0, i * 280, 1820, 280); } return c.toDataURL(); });
fs.writeFileSync(out, Buffer.from(urls.split(',')[1], 'base64')); console.log('->', out); await b.close();
