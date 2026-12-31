// Pictures of the main screens on a phone: menu, sector select, unlock card, tower panel, tower controls,
// then a fight after the graphics context was lost and restored.
// usage: node tools/screens.mjs [folder]   env: PORT, BROWSER
import { open, outDir, toMenu } from './browser.mjs';
const out = outDir(process.argv[2]);
const { browser: b, page: p } = await open({ phone: true, scale: 2, save: { mapStars: [3, 3, 3, 3], flameSeen: false } });
await toMenu(p); await p.waitForTimeout(600); await p.screenshot({ path: `${out}/s-menu.png` });
console.log('atlas', await p.evaluate(() => { const t = window.__nwd.textures.get('battle_atlas').source[0]; return `${t.width}x${t.height}`; }));
const to = (from, key, data) => p.evaluate(([f, k, d]) => { window.__nwd.scene.getScene(f).scene.start(k, d); }, [from, key, data]);
await to('MenuScene', 'SectorScene', {}); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/s-sector.png` });
await to('SectorScene', 'GameScene', { mapIndex: 4 }); await p.waitForTimeout(1300); await p.screenshot({ path: `${out}/s-unlock.png` });
await p.waitForTimeout(3500); await p.evaluate(() => { const g = window.__nwd.scene.getScene('GameScene'); g.waves.hold = true; g.economy.earn(3000); g.tapPlatform(1); }); await p.waitForTimeout(700); await p.screenshot({ path: `${out}/s-build.png` });
await p.evaluate(() => { const g = window.__nwd.scene.getScene('GameScene'); g.buildTower('missile'); g.deselect(); const k = g.towers.build(6, 'tesla'); g.towers.upgrade(k); g.tapPlatform(6); }); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/s-upgrade.png` });
await p.evaluate(() => { const g = window.__nwd.scene.getScene('GameScene'); g.deselect(); ['drone', 'titan', 'walker', 'specter', 'medic'].forEach((t, i) => g.enemies.spawn(t, 2, 0, 500 + i * 80)); const x = window.__nwd.renderer.gl.getExtension('WEBGL_lose_context'); window.__x = x; x.loseContext(); }); await p.waitForTimeout(500); await p.evaluate(() => window.__x.restoreContext()); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/s-restored.png` });
console.log('page errors', p.errors, '->', out);
await b.close();
