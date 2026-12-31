# Testing & QA

## Automated checks

```bash
npm run typecheck   # tsc --noEmit (strict)
npm run build       # typecheck + production bundle
npm run preview     # serve dist/ for a production smoke test
```

The balance bot, speed test, screenshot and smoke-test scripts are in [`tools/`](../tools/README.md).

### Debug hook (dev only)

`npm run dev` exposes the Phaser game as `window.__nwd`. Useful console snippets:

```js
const gs = __nwd.scene.getScene('GameScene');
gs.economy.earn(5000);                                   // money
gs.tapPlatform(3); gs.buildTower('tesla');               // build on platform 3
gs.tapPlatform(3); gs.upgradeSelected();                 // upgrade it
gs.waves.index = 7; gs.waves.state = 'waiting'; gs.waves.countdown = 0.1; // jump to wave 9
gs.hp = 1; gs.reactorHit(1);                             // force defeat
gs.waves.index = 9; gs.waves.state = 'complete'; gs.enemies.clear(); // force victory
localStorage.removeItem('neon-wasteland-defense:v1');    // reset save / replay tutorial
```

Headless browser runs (Playwright driving Edge) are useful for smoke tests and balance bots. Map game coordinates to screen coordinates through the canvas `getBoundingClientRect()` and the 1280×720 logical size. In a portrait mobile viewport the game is auto-rotated, so that mapping doesn't hold: compute the point inside the container (u, v) from `canvas.clientWidth/Height` and `offsetLeft/Top`, then tap the screen at (`container.clientHeight − v`, u).

## Manual QA checklist

### Boot and menu
- [ ] The loading label appears, then the menu, with no console errors.
- [ ] PLAY, sound and help (?) all work. Help → REPLAY TUTORIAL resets the hints.
- [ ] The fight behind the menu makes no sound, never shakes the buttons, and no machine reaches the reactor. It keeps running smoothly after going to another screen and back.
- [ ] The corner buttons stay in the corner on wide, tall and upright screens.
- [ ] Sound persists after a reload.
- [ ] The gold line above PLAY shows stars and sectors cleared after a win.

### Winter look (1 Dec – 15 Feb, or `?season=winter` in dev)
- [ ] The menu title has snow on its letters, and snow falls on the menu, sector select and battlefield (not in the Workshop, which is indoors).
- [ ] No snow lies on the asphalt of any lane, including Sector 4's junctions and Sector 2's merge.
- [ ] Falling snow stops while paused and slows during a hack lock.
- [ ] `?season=none` shows no snow, frost or steam anywhere.
- [ ] A real phone holds its frame rate with snow on.

### Campaign
- [ ] Fresh save: PLAY goes straight into Sector 1. After clearing it, PLAY opens sector select.
- [ ] Sector select opens on the next unfinished sector (the last one when all are cleared). Tapping a tile changes the big map and the briefing; PLAY starts the sector shown.
- [ ] Locked sectors can be looked at, but say CLEAR SECTOR N FIRST and don't start (button or Enter). Cleared sectors show their best stars.
- [ ] On a slow machine, the tiles first show a plan of the roads, then the real pictures one by one.
- [ ] A victory shows NEXT SECTOR, which loads the next sector with its own start credits and towers.
- [ ] The first visit to Sector 2 / 3 / 5 shows the "NEW TOWER" card (Laser / Cryo / Flame): the tower in the win window's frame. It leaves after about 4 s, or at once when a platform is tapped or a wave starts, and never blocks a tap. A player who cleared Frostline before the Flame Tower existed sees its card once, on the next visit.
- [ ] Twin Gates spawns on both lanes. The Long Road's final wave includes the Titan.
- [ ] Retry and Restart replay the same sector.

- [ ] Sector 5: both roads spawn and merge before the reactor. Wave 3 introduces the Plow Crawler. Shots into its blade give icy sparks and little damage; missiles, lasers and shots from behind hurt it fully.
- [ ] A save with Sector 4 cleared has Sector 5 unlocked. Winning Sector 4 offers NEXT SECTOR; winning Sector 5 shows CAMPAIGN COMPLETE.

### Tutorial (fresh save)
- [ ] The hand pointer goes "Tap to build" → "Pick a tower" → "Start the wave!", and never blocks taps on anything else.
- [ ] A fresh save opens straight into Sector 1 after loading (no main menu); the next load shows the menu.
- [ ] Tapping the beacon at any moment starts wave 1 and removes the hints.
- [ ] During the tutorial the beacon says "tap to begin" and wave 1 never starts by itself, even after building a tower. Later runs count down as usual (about 6 s after the first tower, or 25 s).
- [ ] Credit boost: after wave 1 finishes spawning, a gold "+110" button with a video icon appears top right (hidden while a tower or platform is selected). Watching the ad freezes the world, then adds the credits; closing it early adds nothing. It doesn't come back later in the run, and it never covers Sector 4's top-right platform.
- [ ] With Endless unlocked: use ENDLESS, go back, then PLAY shows the campaign, not the Endless side. The Workshop opened from the menu says PLAY, not "RETRY SECTOR N".
- [ ] The hints don't come back on the next run.

### Building and economy

- [ ] With nothing selected there is no panel and the map fills the screen. Tapping a free platform slides up all sector towers (4–7) with what each does; one tap builds the right one and the panel closes. The tapped platform is never hidden: the map lifts for low ones and returns after.
- [ ] Pressing (or hovering) a card shows its range on the map; sliding off cancels. A very quick double tap on a platform never buys a tower by accident.
- [ ] Tapping a tower opens its controls; ✕, a tap on empty ground or a second tap on the tower closes them. Taps in gaps of the panel do nothing. The START beacon follows the map and never covers the HACK pill.
- [ ] TARGET cycles First → Strongest → Closest, per tower, and the white corner marks move to the new target. Cryo has no TARGET button.
- [ ] UPGRADE lists what the next level adds (slow, chain targets, splash, burn or beam warm-up where they apply). Too few credits: grey with a red cost. Top level: MAX LEVEL and the final stats. Resizing or rotating closes the panel, and it fits the new width next time.
- [ ] Every tower allowed in the sector can be built (4 / 5 / 6 / 6 / 7 per sector), and towers not allowed can't. Credits are deducted and a cost popup appears.
- [ ] All seven towers have distinguishable Lv1/Lv2/Lv3 silhouettes and front level indicators. Icons show complete foundations; Cryo crystals remain aligned with their glow after upgrades.
- [ ] Unaffordable cards are greyed out with a red cost; tapping one shakes it and plays an error sound.
- [ ] Upgrades reach Lv3. The visuals change at each level. The button shows MAX LEVEL at Lv3.
- [ ] Selling refunds 70% of the total investment, and the platform hint comes back.
- [ ] Kill rewards, wave bonuses and early-call bonuses all add credits.

### Combat
- [ ] Every tower rotates (except Tesla) and attacks the enemy furthest along the road.
- [ ] Pulse fires bolts. Cannon recoils with a flash. Missiles splash with a shockwave ring. Tesla chains arcs. Laser charges, then holds a beam.
- [ ] Shields absorb damage and shatter visibly; Tesla clearly melts them.
- [ ] The Flame Tower shows a small blue pilot flame while waiting, and its two pumps move slowly; they speed up while it fires. Fire sprayed downwards passes in front of the tower. Its fire hits every machine in the cone; they glow orange and keep burning for a few seconds. Fire on a frozen machine makes steam. Hacked machines never burn.
- [ ] Wave 5 brings the Rail Walker. The wave cards before it count down, its banner says MINI-BOSS and the bar at the top shows its health. Its feet stay planted as it walks, also around bends. Each of its three armor plates breaks off with coins (+15), it stops for a moment, and it speeds up once all are gone. Destroying it pays +50 and a hack charge; the next card says BOSS DESTROYED!
- [ ] Cryo pulses tint machines icy blue and visibly slow them; the Titan and Juggernauts slow less.
- [ ] The Juggernaut switches to its damaged texture below 50% HP.
- [ ] Juggernaut/Titan treads animate with travel distance and slow with frost. Exhaust trails the rear; damage smoke appears below 50% HP and thickens below 25%.
- [ ] Tank armor hits spark; tank destruction throws fragments, with a larger Titan blast. Pause freezes these effects; 2x accelerates them; restart leaves no duplicate emitters.
- [ ] Spawners glow, then release swarmlings that keep following the road.
- [ ] Every tower sits on the middle of its platform at all three levels, and shots leave from its muzzle.
- [ ] A crowded late wave (Endless 15+) stays smooth on a real phone, with popups, combos and coins on screen.
- [ ] Switch to another app and back during a fight: all art is still there.
- [ ] Every enemy has a thin outline in its own color, and its details stay readable at phone size. Fans spin on Drones, Swarmlings, Spawners and Repair Drones, and stop when the game is paused.
- [ ] Health bars appear only on damaged enemies.
- [ ] Boss bar: the Rail Walker (wave 5) shows MINI-BOSS with gold parts that empty as its plates break off; the Titan shows a wider red BOSS bar. Both look like the HACK pill. It hides under wave banners, is clear of the stats panel and buttons, and goes away when the boss dies.
- [ ] Wave messages (wave start, new enemy, mini-boss, wave cleared, boss countdown) share one slim box with equal gaps on all sides, fit between the stats panel and the buttons, and are readable in a small desktop window.
- [ ] Enemies reaching the reactor cost HP, with a red flash and a small screen shake.

### Hacking
- [ ] Fresh hint state: after wave 1 starts, "Tap to hack!" points at the leading on-screen machine; the first lock shows "Tap again when the rings meet!"; the hint never returns after the first hack, or after 10 s on screen without a hack.
- [ ] Tapping a machine with a charge starts the lock: bullet time, closing ring, reactor data beam. The "TAP!" cue appears only in the window and stays clear of the HUD.
- [ ] A tap in the window gives PERFECT HACK (big text, white ring, flash); no tap gives a normal "HACKED".
- [ ] A hacked machine is cyan with a glow and a fuse bar, walks back, and detonates on contact. Blast kills pay credits.
- [ ] Hacked Spawners release hacked swarmlings. The Titan and Rail Walker show FIREWALL and keep the charge. A Juggernaut with only 1 charge shows "NEEDS 2 CHARGES".
- [ ] No charges: "NO CHARGE" and the HACK pill shakes. Earning a charge: the pill pops and "+1 HACK" appears.
- [ ] A tap just after an auto-resolve doesn't select a platform. Pause during a lock freezes it. Game over during a lock refunds the charge.
- [ ] Works with touch on a phone-sized screen, and at 2x speed (the lock timing doesn't speed up).

### Endless mode
- [ ] Before Sector 1 is cleared, the Endless tile on sector select says "Clear Sector 1" and shakes when tapped.
- [ ] Unlocked: tapping it switches the screen to Endless (violet). Tiles show each map's best wave; maps of uncleared sectors say CLEAR SECTOR N FIRST. The Campaign tile and Esc go back.
- [ ] The bar fills to the best run on any map, and the stars at waves 10, 20 and 30 light up once reached.
- [ ] A run starts with at least 400 credits, no tutorial or build nudge; the HUD shows "WAVE 7" (no total) and dots counting to the next boss wave. Pause shows sector, wave, reactor HP and personal best, with no Challenges link.
- [ ] Waves keep coming; every 10th is "BOSS WAVE N" (red banner) with Titans; waves 5, 15, 25… bring the Rail Walker (two in wave 25); new enemy types are announced as they join.
- [ ] Defeat shows "NEW BEST!" / "RUN OVER", wave reached and best, W10/W20/W30 stars and "+1 ★ NEW" for new milestones. The best wave is saved per map and appears on the Endless tile, on that map's tile in Endless and on the menu line.
- [ ] RETRY and the Workshop's RETRY ENDLESS restart Endless on the same map (with the usual commercial break); Revive works as in the campaign.

### Juice (v1.2.5)
- [ ] Quick kills ring rising dings; a pause resets the pitch. The credits counter rolls up on gains and drops instantly on spending (cards and upgrades always show the right affordability).
- [ ] The last kill of a wave gives a short slow motion and a burst. A Perfect Hack, a x5+ combo and Juggernaut / Titan kills freeze the world for a few frames (the hack lock keeps real time).
- [ ] At 30% reactor HP or less, red screen edges pulse with a heartbeat (faster at 15%); they stop when paused, at game over and after a revive.

### Supply drops
- [ ] Sector 1: a crate falls and lands (ring, puff, small shake) right after wave 1 finishes spawning, then after waves 3, 5, 7, 9. "TAP!" bobs above it.
- [ ] The light under the lid pulses. Tapping opens the lid for about a second and pays credits at once (popup + coins fly to the counter); every third pod gives "+1 HACK" if charges aren't full. Ignored pods blink and power down after ~12 s.
- [ ] Pods never land on the road, a platform, the reactor, the beacon or under the HUD, and tapping one never selects a platform or starts a hack. Restart / game over clears the pod.

### Build nudge
- [ ] Save without Sector 1 cleared: about 4 s after the player can afford a tower with an empty platform, a hand + "Build another tower!" (or "Build a tower!" with no towers) points at a good platform. It hides while the drawer is open, during the tutorial, the hack hint, a hack lock and pause.
- [ ] Ignored for 8 s, it disappears for 20 s. Building or upgrading makes it go away at once.
- [ ] With every platform used and an affordable upgrade, it shows "Upgrade a tower!" on the cheapest upgrade.
- [ ] Never shows once Sector 1 has been cleared.

### Reactor skins
- [ ] In winter 2026/27, Frostline on sector select shows the ice reactor and "Limited skin: win by 15 Feb", and the Workshop has a Reactor Skin socket: tapping Frostbitten shows it on the big reactor, with how to earn it and a button to Sector 5. Tapping another upgrade puts the skin in use back.
- [ ] Clearing Sector 5 shows FROSTBITTEN REACTOR UNLOCKED once, with the ice reactor in the frame, and the next run has the ice reactor. Defeats, Endless and other sectors give nothing.
- [ ] The picker switches skins, and the choice survives a reload.
- [ ] With the device date on 16 February 2027 or later: no tag, no reward, and no Reactor Skin socket in the Workshop for players who don't own it. Owners keep it.

### Workshop and challenges
- [ ] Fresh save: no WORKSHOP button on the menu. After earning a star (sector rating or challenge), the menu and result screens show WORKSHOP with the stars to spend.
- [ ] Workshop: opens on an upgrade you can afford. Buying a level spends the right stars, lights the cable, shows the new effect and level pips, and greys out when unaffordable or maxed. RESET needs two taps and refunds everything.
- [ ] Perks apply on the next run: starting credits, wave bonus toast amounts, sell refund (tower panel and actual credits), starting hack charges, reactor HP (HUD and result "x / max").
- [ ] Stars still rate HP lost (3 stars = lost at most 2 HP), so Reactor Plating adds a cushion without changing thresholds.
- [ ] Pause has one prominent Resume action and Sound / Challenges / Restart / Menu buttons (no Challenges in Endless). BEST shows the sector's saved stars, or the best wave in Endless. Challenges opens the sector's two goals with current progress, a Requires victory label where needed, and Done for previously earned stars. Back returns to pause; P / Esc resumes from either view.
- [ ] Skill challenges (perfect hacks, combo, early calls) complete on defeat too; "win without..." ones only on victory. Each pays +1 star once ("+1 ★ NEW" on the result screen).
- [ ] Defeat → WORKSHOP → RETRY SECTOR N restarts that sector (with a commercial break).

### Waves and endings
- [ ] Ordinary waves use a compact pill; first-enemy introductions show wave, enemy name/icon and a short counter-tip without clipping. Boss and final-wave warnings stay red. Banners dismiss automatically and later waves replace them cleanly.
- [ ] The countdown ring and early bonus show on the beacon.
- [ ] When the field is clear between waves, the countdown drops to 3 s and a "WAVE N CLEARED" card shows kills, credits (plus perfect hacks / best combo when there were any). The card hides when the next wave starts.
- [ ] A hack blast, missile or Tesla chain that destroys 3+ machines shows "xN COMBO!" (pink from x5).
- [ ] 2x speed is remembered after a restart, a new sector and a page reload.
- [ ] Victory happens only after wave 10 has spawned and the field is clear. Stars match the HP thresholds.
- [ ] The window's frame matches the result: gold for a win or a new Endless best, red with a cracked reactor for a loss (one block per wave, red where it ended). It shows the equipped reactor skin.
- [ ] Defeat at 0 HP. Revive works once (+10 HP, field cleared). Retry and Menu work.
- [ ] Restarting several times leaves no duplicate listeners or leftover sprites.

### Controls and platform
- [ ] 1x/2x speed affects movement, firing and effects. Pause freezes everything. Pause sound persists; Resume and P / Esc work. During a pending restart ad break the pause overlay stays visible and blocks Resume and repeated navigation.
- [ ] Switching tabs auto-pauses the game and silences audio.
- [ ] Keyboard: Space, 1–7 (bar order), T, U, S, F, P/Esc. No on-screen text mentions Esc.
- [ ] Desktop text says "Click", touch devices say "Tap" (tutorial, hack cue, supply pod, START beacon, Help, Workshop reset).
- [ ] Mobile landscape: taps hit platforms, cards and buttons; text is readable.
- [ ] Mobile portrait auto-rotates: the game fills the screen sideways (no bands, nothing cut off), and taps on platforms, cards, buttons and machines (hack lock) land where the finger is. Turning the phone to landscape and back re-fits it each time.
- [ ] The game fills the whole screen at any aspect ratio (phone, tablet, ultrawide) and the battlefield stays fully visible; resizing and rotating re-fit it.

### Performance
- [ ] Holds about 60 FPS during wave 10 on a mid-range laptop at 2x speed.
- [ ] **Chromebook (CrazyGames requirement):** holds 60 FPS in Sector 5's last wave at 2x speed. No real Chromebook has been tested yet. Simulated 2026-12-30: with the CPU 6x slower, update and render take under 10 ms per frame at the 99th percentile (60 FPS allows 16.7 ms). Software rendering, with no GPU at all, gives 34–36 FPS.
- [ ] No steady memory growth across several restarts (check the DevTools memory panel).
