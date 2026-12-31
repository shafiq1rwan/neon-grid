// Balance bot: steps the simulation directly (1/60 s ticks), about 1 s per run.
// usage: node tools/simbot.mjs <mapIndex 0-4> [strategies,comma=mixed] [runs=1] [endless]
// strategies: mixed, rand (random towers and platforms), hacker, noup, few3/few4/few5, pulse, flamix, oneflame ... (see `only`)
// prints the reactor HP left per run, or L<wave> for a loss. env: V=1 (details), DIFF=1.4,1.6 (try other difficulties), TARGET=strongest|closest (every tower's setting), PORT, BROWSER
import { open, toMenu } from './browser.mjs';
const [mapArg = '0', strat = 'mixed', runs = '1', mode = ''] = process.argv.slice(2);
const mapIndex = +mapArg; const endless = mode === 'endless';
const { browser, page } = await open();
await toMenu(page, 'none');
let first = true;
const diffs = (process.env.DIFF ?? '0').split(',').map(Number); const sum = {};
for (const diff of diffs) for (const strategy of strat.split(',')) for (let r = 0; r < +runs; r++) {
  await page.evaluate(({ m, endless, first }) => { const g = window.__nwd; if (!g.loop.running) g.loop.wake(); g.scene.stop('ResultScene'); g.scene.getScene(first ? 'MenuScene' : 'GameScene').scene.start('GameScene', { mapIndex: m, endless }); }, { m: mapIndex, endless, first });
  first = false;
  await page.waitForFunction((m) => { const g = window.__nwd.scene.getScene('GameScene'); return g.sys.isActive() && g.mapIndex === m && !g.over && g.playTime < 1; }, mapIndex);
  await page.waitForTimeout(150);
  const t0 = Date.now();
  await page.evaluate(({ strategy, diff, target }) => {
    const game = window.__nwd; const gs = game.scene.getScene('GameScene'); game.loop.sleep(); if (diff) gs.difficulty = diff;
    const cover = gs.map.platforms.map((p, i) => { let n = 0; for (const path of gs.paths) for (let d = 0; d < path.length; d += 20) { const s = { x: 0, y: 0, angle: 0, nx: 0, ny: 0 }; path.sample(d, s); if ((s.x - p.x) ** 2 + (s.y - p.y) ** 2 < 150 * 150) n++; } return { i, n }; }).sort((a, b) => b.n - a.n);
    const order = cover.map((c) => c.i); const avail = gs.map.towers;
    const mix = ['pulse', 'pulse', 'cannon', 'tesla', 'missile', 'cryo', 'laser', 'cannon', 'tesla', 'laser', 'cryo', 'missile', 'pulse', 'cannon'].filter((t) => avail.includes(t));
    const shuf = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    if (strategy === 'rand') { shuf(order); shuf(mix); }
    const only = { few3: ['pulse','pulse','cannon'], few4: ['pulse','pulse','cannon','tesla'], few5: ['pulse','pulse','cannon','tesla','missile'], cpulse: ['pulse', 'pulse', 'cannon', 'tesla', 'pulse', 'missile', 'cryo', 'laser', 'cannon', 'tesla', 'laser', 'cryo', 'missile', 'pulse'].filter((t) => avail.includes(t)), cmissile: ['pulse', 'pulse', 'cannon', 'tesla', 'missile', 'missile', 'cryo', 'laser', 'cannon', 'tesla', 'laser', 'cryo', 'missile', 'pulse'].filter((t) => avail.includes(t)), claser: ['pulse', 'pulse', 'cannon', 'tesla', 'laser', 'missile', 'cryo', 'laser', 'cannon', 'tesla', 'laser', 'cryo', 'missile', 'pulse'].filter((t) => avail.includes(t)), ccryo: ['pulse', 'pulse', 'cannon', 'tesla', 'cryo', 'missile', 'cryo', 'laser', 'cannon', 'tesla', 'laser', 'cryo', 'missile', 'pulse'].filter((t) => avail.includes(t)), ctesla: ['pulse', 'pulse', 'cannon', 'tesla', 'tesla', 'missile', 'cryo', 'laser', 'cannon', 'tesla', 'laser', 'cryo', 'missile', 'pulse'].filter((t) => avail.includes(t)), oneflame: ['pulse', 'pulse', 'cannon', 'tesla', 'flame', 'missile', 'cryo', 'laser', 'cannon', 'tesla', 'laser', 'cryo', 'missile', 'pulse'].filter((t) => avail.includes(t)), flame: ['flame'], flamix: ['pulse', 'flame', 'cannon', 'tesla', 'cryo', 'flame', 'laser', 'missile', 'cannon', 'flame'].filter((t) => avail.includes(t)), pulse: ['pulse'], cannon: ['cannon'], frontal: ['pulse', 'cannon', 'tesla'] }[strategy];
    const types = only ?? mix;
    const cost = { pulse: 70, cannon: 110, missile: 130, tesla: 120, laser: 150, cryo: 125, flame: 120 };
    const S = window.__sim = { built: 0, log: [], leaks: {}, hacks: 0, perf: 0, last: -1, t: performance.now(), acc: 0, dmg: {} };
    const orig = gs.enemies.callbacks.onEscaped;
    gs.enemies.callbacks.onEscaped = (e) => { const k = `w${gs.waves.index + 1}:${e.def.type}`; S.leaks[k] = (S.leaks[k] || 0) + 1; orig(e); };
    const lim = { few3: 3, few4: 4, few5: 5 }[strategy]; if (lim) order.length = lim; const think = () => {
      if (gs.waves.index !== S.last) { S.log.push(`w${gs.waves.index + 1}:${gs.hp}/${S.built}`); S.last = gs.waves.index; }
      let best = null;
      for (const tw of gs.towers.towers) if (tw && tw.nextStats && (!best || tw.nextStats.cost < best.nextStats.cost)) best = tw;
      const nextBuild = S.built < order.length ? cost[types[S.built % types.length]] : Infinity;
      if (!['noup','few3','few4','few5'].includes(strategy) && best && S.built >= 6 && best.nextStats.cost < nextBuild) { if (gs.economy.credits >= best.nextStats.cost) { gs.tapPlatform(best.platformIndex); gs.upgradeSelected(); gs.deselect(); } return; }
      if (S.built < order.length) { if (gs.economy.credits >= nextBuild) { gs.tapPlatform(order[S.built]); gs.buildTower(types[S.built % types.length]); const nt = gs.towers.at(order[S.built]); if (target && nt) nt.targeting = target; S.built++; } return; }
      if (!['noup','few3','few4','few5'].includes(strategy) && best && gs.economy.credits >= best.nextStats.cost) { gs.tapPlatform(best.platformIndex); gs.upgradeSelected(); gs.deselect(); }
    };
    const hack = () => { const h = gs.hack; if (h.locking) { if (h.inPerfectWindow) { h.resolve(true); S.perf++; } return; } if (h.charges <= 0) return; let pick = null;
      for (const e of gs.enemies.list) { if (!e.alive || e.hacked || e.burrowed || e.def.type === 'titan' || e.x < 20 || e.x > 1260 || h.costOf(e) > h.charges) continue; if (!pick || e.maxHp > pick.maxHp) pick = e; } if (pick) { h.startLock(pick); S.hacks++; } };
    window.__run = (n) => { for (let i = 0; i < n && !gs.over; i++) { S.t += 1000 / 60; gs.sys.step(S.t, 1000 / 60); S.acc += 1 / 60; if (strategy === 'hacker' && i % 4 === 0) hack(); if (S.acc >= 0.5) { S.acc = 0; think(); } }
      return { over: gs.over, win: gs.victory, hp: gs.hp, wave: gs.waves.index + 1, t: Math.round(gs.playTime), sim: S }; };
  }, { strategy, diff, target: process.env.TARGET });
  let res; do { res = await page.evaluate(() => window.__run(3000)); } while (!res.over && res.t < 2400);
  (sum[`d${diff} ${strategy}`] ??= []).push(res.win ? res.hp : `L${res.wave}`);
  if (process.env.V) console.log(`S${mapIndex + 1}${endless ? 'E' : ''} ${strategy} ${res.win ? 'WIN ' : 'LOSS'} hp${res.hp} w${res.wave} ${Math.floor(res.t / 60)}:${String(res.t % 60).padStart(2, '0')} hacks ${res.sim.hacks}/${res.sim.perf} real ${((Date.now() - t0) / 1000).toFixed(0)}s | ${res.sim.log.join(' ')} | ${JSON.stringify(res.sim.leaks)}`);
}
for (const [k, v] of Object.entries(sum)) console.log(`S${mapIndex + 1}${endless ? 'E' : ''} ${k}: ${v.join(' ')}`);
await browser.close();
