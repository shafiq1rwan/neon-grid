// Speed of a crowded fight: draw calls, texture uploads and frame time (JavaScript only, without the GPU).
// usage: node tools/perf.mjs [enemies=90] [frames=900] [profile]
// env: DESKTOP=1 (default is phone mode), THROTTLE=4 (slower CPU), SOUND=1, SHOT=picture.png, PORT, BROWSER
import { open, toMenu, toSector } from './browser.mjs';
const [crowd = '90', frames = '900', prof] = process.argv.slice(2);
const { browser: b, page: p } = await open({ phone: !process.env.DESKTOP, scale: 3, save: { muted: !process.env.SOUND }, args: ['--autoplay-policy=no-user-gesture-required'] });
await p.addInitScript(() => {
  if (window.top !== window) return;
  let s = 12345; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const C = (window.__c = { draw: 0, up: 0, upPx: 0, buf: 0, tex: 0 });
  const G = WebGLRenderingContext.prototype;
  for (const n of ['drawArrays', 'drawElements']) { const o = G[n]; G[n] = function (...a) { C.draw++; return o.apply(this, a); }; }
  const ti = G.texImage2D; G.texImage2D = function (...a) { C.up++; const e = a[a.length - 1]; if (e && e.width) C.upPx += e.width * e.height; return ti.apply(this, a); };
  const bt = G.bindTexture; G.bindTexture = function (...a) { C.tex++; return bt.apply(this, a); };
});
await toMenu(p);
if (process.env.SOUND) await p.mouse.click(5, 5);
await toSector(p, 4);
const cdp = await p.context().newCDPSession(p);
await p.evaluate((crowd) => {
  const game = window.__nwd; const g = game.scene.getScene('GameScene'); game.loop.sleep(); g.waves.hold = true; g.economy.earn(9000); g.hp = 1e9;
  ['pulse', 'cannon', 'missile', 'tesla', 'laser', 'cryo', 'flame', 'pulse', 'tesla'].forEach((t, i) => { const k = g.towers.build(i, t); if (k) { g.towers.upgrade(k); g.towers.upgrade(k); } });
  const mix = ['drone', 'drone', 'drone', 'runner', 'runner', 'specter', 'mini', 'mini', 'juggernaut', 'burrower', 'medic', 'spawner', 'plow', 'drone', 'specter', 'titan'];
  let n = 0; const lens = g.paths.map((q) => q.length);
  const top = () => { while (g.enemies.list.length < crowd) { const l = n % lens.length; g.enemies.spawn(mix[n % mix.length], 3, l, 450 + ((n * 137) % (lens[l] - 750))); n++; } };
  let t = performance.now(); let f = 0;
  window.__go = (count) => { const ts = []; for (let i = 0; i < count; i++) { if (f++ % 6 === 0) top(); t += 1000 / 60; const a = performance.now(); game.step(t, 1000 / 60); ts.push(performance.now() - a); } return ts; };
}, +crowd);
await p.evaluate(() => window.__go(200)); // warm up
if (process.env.THROTTLE) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.THROTTLE });
if (prof) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
const r = await p.evaluate(async (frames) => { Object.assign(window.__c, { draw: 0, up: 0, upPx: 0, tex: 0 }); let ts = []; for (let k = 0; k < frames; k += 60) { ts = ts.concat(window.__go(60)); await new Promise((q) => setTimeout(q, 0)); } ts.sort((a, b) => a - b); const c = window.__c; const g = window.__nwd.scene.getScene('GameScene');
  return { avg: ts.reduce((a, b) => a + b, 0) / ts.length, p50: ts[ts.length >> 1], p95: ts[Math.floor(ts.length * .95)], p99: ts[Math.floor(ts.length * .99)], draws: c.draw / frames, uploads: c.up / frames, uploadKpx: c.upPx / frames / 1000, binds: c.tex / frames, enemies: g.enemies.list.length, kills: g.enemies.kills, objs: g.children.length }; }, +frames);
console.log(JSON.stringify(r, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
if (prof) {
  const { profile } = await cdp.send('Profiler.stop'); const self = new Map(); const byId = new Map(profile.nodes.map((n) => [n.id, n])); const par = new Map(); for (const n of profile.nodes) for (const c of n.children ?? []) par.set(c, n.id);
  const dt = profile.timeDeltas; let total = 0; const incl = new Map();
  profile.samples.forEach((id, i) => { const n = byId.get(id); const nm = (x) => `${x.callFrame.functionName || '(anon)'} ${x.callFrame.url.split('/').pop().split('?')[0]}:${x.callFrame.lineNumber + 1}`; const k = nm(n); if (/idle|\(program\)/.test(k)) return; total += dt[i]; self.set(k, (self.get(k) || 0) + dt[i]); const seen = new Set(); for (let q = id; q; q = par.get(q)) { const m = nm(byId.get(q)); if (!seen.has(m)) { seen.add(m); incl.set(m, (incl.get(m) || 0) + dt[i]); } } });
  const show = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).forEach(([k, v]) => console.log(`${((v / total) * 100).toFixed(1).padStart(5)}%  ${k}`));
  console.log('--- self'); show(self, 32); console.log('--- inclusive'); show(incl, 60);
}
if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
await b.close();
