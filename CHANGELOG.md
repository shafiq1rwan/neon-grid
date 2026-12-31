# Changelog

## Unreleased (v1.4 "Thermite")

### Added
- **Flame Tower**, unlocked in Sector 5 "Frostline": a short cone of fire that hits every machine inside it and leaves them burning for a few seconds. Strong against swarms, weak against armor. Fire goes around the Plow Crawler's blade and does extra damage to machines frozen by Cryo. Hacked machines never burn.
- The build drawer fits seven towers in one row, and key `7` builds the seventh.
- **Rail Walker**, a mini-boss in wave 5 of every sector (and in Endless waves 5, 15, 25…). A four-legged artillery machine whose feet really step along the road. It wears three brass armor plates. Each one that breaks off pays 15 credits and stops it for a moment; destroying it pays 50 more and a hack charge. It can't be hacked, and it takes 4 reactor HP if it gets through.
- **The boss is announced early:** the wave-cleared card counts down ("BOSS IN 3 WAVES"), the wave track marks boss waves in gold, and the START beacon says MINI-BOSS or BOSS before one.
- **Boss health bar** at the top of the screen for the Rail Walker and the Titan, with gold notches where the next armor plate breaks.

### Changed
- **New Workshop screen:** your reactor stands in the middle of a metal workshop, with every upgrade plugged into it by a cable that lights up once you own it. Each upgrade has its own picture. Reactor skins no longer open in a popup: tap one and the big reactor changes at once.
- **Much lighter crowded fights on phones:** a road with 90 machines took about 280 draw calls per frame on a phone and now takes about 48, and enemies hardly add any. All battle art shares one texture, changing numbers ("+5", combos, credits) no longer re-upload text pictures, and sparks thin out if a device still falls behind.
- **All towers redrawn** to match the new enemies and mounted exactly on the middle of their platform (they used to stand on a second, lower base). Armor in the tower's color grows with each level. Tesla, Cryo and Flame stand tall, so they are easy to tell from the gun turrets.
- **New shot effects and tower sounds:** muzzle flashes point where the gun aims, the Cannon fires a steel shell with a tracer, Cryo sends out a wave of ice splinters, and most tower sounds have more weight.
- **All enemies redrawn** to match the Rail Walker: armor plates over dark metal, a thin neon outline in each machine's color, spinning fans on the flyers, and torn armor on damaged tanks. Most are drawn slightly smaller so they sit inside the road. Stats and hit sizes are unchanged.
- **The Titan is now a battering ram:** one big red arrowhead pushed by a tracked twin-gun turret.
- **Sector 4 is easier in the middle:** machines in waves 3 to 11 have 3–15% less HP (the finale 3% less), and wave 3 brings fewer Burrowers for a bigger clear bonus. In bot tests with random builds it was lost half the time; now about 1 in 18.
- Sector 1 wave 5 has the Rail Walker instead of two Juggernauts; Juggernauts now first appear in wave 6. Wave 5 of the other sectors swaps some machines for it.

## 1.3.0 "Winter Protocol" — packaged 2026-12-30, not uploaded yet

### Added
- **Winter look** (cosmetic, by date): from 1 December to 15 February, by the player's local date, every sector is under snow: drifts on the ground, banks along the kerbs, snow on roofs, wrecks and rubble, icicles, frost on the tower platforms and the reactor, steam from rooftop vents, and falling snow. The menu title is snow-capped. Outside those dates the art is pixel-identical to before. Dev builds can force it with `?season=winter` or `?season=none`.
- **Sector 5 "Frostline":** a rail yard between two winding roads that merge just before the reactor. 13 platforms, 12 waves, a Titan finale behind a wall of plows, and two new challenges. Unlocked by clearing Sector 4, and playable in Endless.
- **Plow Crawler** (new enemy, first seen in Sector 5 wave 3): its blade blocks 70% of Pulse, Cannon and Tesla damage from the front. Splash, lasers, frost and hack blasts ignore it, and so do shots from the side or behind. Hacking one costs 2 charges. In Endless it joins every map from wave 16.
- **Frostbitten reactor skin** (limited, cosmetic): ice crystals, a snowflake ring and a cut-crystal core. Earned by clearing Frostline while winter 2026/27 lasts (until 15 February 2027, by the player's date) and kept for good. It goes on straight away; REACTOR SKINS in the Workshop switches between skins. Frostline on sector select shows the reward while it can be earned, and the win screen announces it.

### Changed
- **New sector select:** the chosen sector's real map fills the screen, with its briefing and a big PLAY; the next unfinished sector is already chosen. Tiles below show the other sectors with real map pictures, and Endless. Faster than the old card grid on weak graphics chips (24 to 32 fps with no GPU).
- **Endless map choice** is now the same full screen instead of a popup: the Endless tile switches to it (violet), with the best wave on each map and a bar showing progress to the stars at waves 10, 20 and 30. The last tile goes back to the campaign.

## 1.2.6 — uploaded to CrazyGames 2026-12-30

The first update after the CrazyGames release.

### Added
- **Rewarded credit boost** (CrazyGames' optional suggestion): a gold button with the video icon, under the top-right buttons, offers `+N` credits for watching an ad. N = 100 + 10 × the current wave (110 after wave 1). It shows only once a wave has finished spawning (the lull before the next wave), never before wave 1, during a hack lock, with a drawer open or while paused, and at most once per run (`AD_BOOST` in config.ts). The world freezes while the ad plays and the credits come only if it finished. Hidden when rewarded ads are unavailable (adblock, ads off).

### Changed
- **Faster on weak graphics chips (Chromebooks):** the screen-edge vignette is painted into the background instead of blended over it every frame, and MSAA is off. With software rendering (no GPU), Sector 1 went from 28 to 45 fps.

## 1.2.5, CrazyGames release — 2026-12-30

CrazyGames Full Launch (their 2026-12-04 review: "Full Launch changes required").

### Changed
- **CrazyGames build: ads on** (`VITE_CG_ADS=true`), so Revive shows again there.
- **CrazyGames ad rules:** no midgame ad until the player has had 60 s of gameplay in the session (a new player's first PLAY no longer shows one), and no midgame on a break that offered Revive (Retry beside Revive, the Workshop retry, or Retry after a revive). Poki is unchanged.
- **CrazyGames saves go through the SDK Data module** ("Progress Save", required for Full Launch). A returning player's local save is copied in once.

CrazyGames' second Full Launch review (2026-12-16):

- **First-time players skip the main menu:** the game opens straight into Sector 1 as soon as loading ends. Returning players (any earlier run) get the menu as before.
- **During the tutorial, wave 1 waits for the player:** the START beacon shows "tap to begin" and has no countdown until it is tapped (or Space is pressed). After the tutorial, the countdown works as before.
- **Bigger text on small screens:** pause menu, Challenges, result screen, Run details, build drawer roles (desktop layout), Workshop descriptions, the HUD's WAVE / REACTOR / CREDITS labels and the START beacon. Quiet links (Sound, Challenges, Restart, Main menu, Menu, Run details, Workshop, Back) are 22 px semibold instead of 16 px.

CrazyGames' release feedback (2026-12-30):

- **Renamed to "Neon Grid"**, the title of the CrazyGames listing: title screen and browser tab. Saves are unaffected.
- **No Esc in the on-screen controls** (it also leaves fullscreen): Help says "P: pause" and the pause menu says "Press P to resume". Esc still works, it just isn't advertised.
- **"Click" instead of "Tap" on desktop:** tutorial, hack and supply cues, START beacon, Help and the Workshop reset. Touch devices keep "Tap" (`utils/InputWords.ts`).

### Fixed
- **PLAY opened the Endless map picker** after the player had used the menu's ENDLESS button once. Phaser keeps a scene's last start data when it is started again without any, so `openEndless` stuck. The same bug made the Workshop opened from the menu show "RETRY SECTOR N" from an earlier result screen. Both scenes now forget their start data once read.

## 1.2.5 — 2026-10-28

Early-game hook. In the v1.2.3 / v1.2.4 player fit tests (6m 47s / 6m 32s), about 38% of players stopped before wave 6 of Sector 1 without losing: nothing to do between waves.

### Added
- **Supply drops:** a glowing pod crashes onto empty ground after some waves and pays a bonus when tapped: credits (30 + 8 × wave), and every third pod a hack charge (if not full). Sector 1: after waves 1, 3, 5, 7 and 9 (the first lands within the first minute); later sectors every 3rd wave; Endless every 4th. Pods power down after about 12 seconds if ignored, never land on roads, platforms, the reactor or the beacon, and never block other taps. Game Events `supply / drop / shown` and `supply / credits|hack / collected`.
- **More juice:**
  - Kill-streak dings: quick kills in a row ring a semitone higher each time.
  - The credits counter rolls up (and flashes on a big haul); spending still updates instantly.
  - The last kill of a wave triggers half a second of slow motion and a bigger burst.
  - Hit-stop: the world freezes for a few frames on a Perfect Hack, a x5+ combo and Juggernaut / Titan kills.
  - Below 30% reactor HP the screen edges pulse red with a heartbeat, faster below 15%.

### Fixed
- **Wave-cleared card** no longer overlaps the HUD or covers the road: it now has the same footprint as the wave banner (400 wide, 104–128 tall instead of 500 × 208), a compact header + stats row with even spacing, and baked art.
- **REACTOR LOST glitch title:** on a campaign defeat the "REACTOR LOST" title splits into red / cyan and jitters like a lost signal (with a glitch sound once), then settles; small silent glitches recur every few seconds. The rest of the panel is unchanged.
- **Neon rating stars:** glowing gold with a bevelled face and sparkle; unearned stars are dim neon slots.
- **REVIVE button icon:** the small 🎬 emoji is replaced by a larger drawn neon clapperboard (still a clear video/ad icon, per Poki's rewarded-ad rule).
- **Result screen spacing:** one vertical rhythm (about 24 px between groups, 10–13 px within a group) for victory, defeat and Endless, with or without the Revive note; removed the faint "sheen" line that cut through the middle of the panel (new `sheen: false` panel option).

## 1.2.4 — 2026-10-27

Based on the partial v1.2.3 player fit test (~220 gameplays, 6m 13s and rising).

### Changed
- **TRY ENDLESS stays on the victory screen** (beside NEXT SECTOR, Sectors 1–3) in the redesigned result screen: in the v1.2.3 fit test it started 19 of 24 Endless runs, the longest sessions.
- **Calmer pause menu:** one filled Resume button, wave/reactor summary, quiet sound/restart/menu links, and an optional Challenges view. Pause keys are consumed once across scenes, and restarting keeps the overlay locked during an ad break.
- **Clearer wave introductions:** a small wave label, larger enemy name and icon, one short counter-tip, and a subtle enemy-color accent. Ordinary waves use a compact pill; final and boss warnings stay red. Static banner and pause art are baked into textures.
- **Simpler results screen:** outcome, campaign stars or wave reached, two key stats, and one primary action. Full stats, challenges, Replay and Endless move into Run details; Menu and Workshop become quiet footer links. Rewarded revive remains explicit and equal in size to Retry.
- **Sector 1 waves 1–2 are no longer densified** (`noDensify` on the wave). Denser drone waves made wave 2 longer, and exits during it rose from 5% to 11%; the opening should stay short and punchy.
- **Sector 1 wave 10 cut further:** one Spawner instead of two and no late Juggernaut. It was still the biggest Sector 1 wall (17–18% of players reaching it lost there in v1.2.2 and v1.2.3). Bot: every strategy still clears Sector 1 with 20 HP.

### Added
- **Victory celebration:** the title punches in, neon confetti falls behind the panel, each star lands with its own rising "ding" and a sparkle, a 3-star win gets a compact **PERFECT DEFENSE** label, and the machines-destroyed total counts up above a single prominent next action. A new Endless best gets the confetti and title punch too.

## 1.2.3 — 2026-10-27

Based on the v1.2.2 player fit test (5m 53s). Sector 1 completion rose to 34% and wave-2 exits fell to 5%, but playtime stayed flat: the faster pacing (shorter gaps, auto-start, remembered 2x) shortened each run. This build turns waiting time into action time and puts Endless in front of the players who reach it.

### Changed
- **Denser waves, same difficulty:** light machines (Drones, Runners, Specters, Swarmlings, Repair Drones, Burrowers) come 1.35× as many at 0.75× HP and pay proportionally less per kill, so the money per wave is unchanged. Heavies (Juggernauts, Spawners, Titans) are unchanged. Waves last longer and give more kills, coins and combos. Applies to the campaign and Endless.
- **Game speed resets to 1x at the start of each sector** (it used to be remembered everywhere). New Game Event `speed / 2x / selected`.
- **Softer walls from the fit test:** Sector 1 wave 10 (17% of players lost there) and Sector 2 wave 6 (20%).
- Only Sector 1 waves 1–2 keep the short 8 s gap; wave 3 is back to the normal gap.

### Added
- **TRY ENDLESS** on the victory screen (beside NEXT SECTOR, or beside PLAY AGAIN after the last sector) starts Endless on the map just cleared.
- **ENDLESS button on the main menu** (beside WORKSHOP) once Endless is unlocked; it opens the map picker. Endless players in the fit test played deep (7 of ~18 runs reached wave 20), but few found the mode.
- Game Events `endless-entry / result|menu / clicked`.

## 1.2.2 — 2026-10-22

Endless mode for longer sessions, and a smoother frame rate on phones.

### Added
- **Endless mode** (unlocks after clearing Sector 1): pick any cleared sector's map and survive as long as you can. Generated waves bring in new machines as they climb, with a Titan boss wave every 10 waves. The best wave per map is saved and shown on sector select, in the map picker and on the menu. Reaching waves 10, 20 and 30 earns Workshop stars. Bot check: strong builds last about 23–25 waves (~12 min) on every map. New Game Events: `endless` start/fail and `endless-reach` every 5 waves.
- Sector select now has an ENDLESS strip under the (slightly shorter) sector cards.

### Performance
- **Smoother frame rate on phones.** Playtest median FPS was 57. Profiling a busy wave with a 4× slower CPU showed about 75% of each frame spent re-triangulating vector UI shapes (Phaser redraws every filled `Graphics` shape every frame), with the HUD alone costing half the frame. Buttons, HUD panels, the hack pill and the wave beacon are now drawn once into cached textures, and the live progress bars use plain rectangles. Same busy scene: 20 ms → 10 ms per frame, main thread ~92% → ~22% busy. Visuals are unchanged.

## 1.2.1 — 2026-10-22

Based on the v1.2.0 player fit test (5m 23s; only 22% cleared Sector 1; 19% left during wave 2; 12% lost at wave 4 and 29% at wave 8).

### Added
- **Build nudge:** until Sector 1 is cleared, a hand and "Build another tower!" point at a good empty platform whenever the player can afford a tower (or "Upgrade a tower!" once every platform is used). It waits 4 s, never blocks, and backs off if ignored. Based on the v1.2.0 player fit test: players stopped building after 1–2 towers and then left at wave 2 or lost at waves 4 and 8. New Game Events: `nudge / build|upgrade` (`shown`, `followed`).

### Changed
- **Punchier opening:** Sector 1 waves 1–3 are shorter and pay bigger clear bonuses (35 / 40 / 40), so a second and third tower come within the first minute.
- **Softer real-player walls:** wave 4 has 12 Runners (was 16); the first Specter waves (7–8) have 3 Specters (was 5 and 4).
- **Sector 1 challenge "Land 2 perfect hacks" is now "Hack 3 machines"** (only 4 of ~500 players managed the old one), so most first-time players earn a Workshop star even if they lose.
- **After a loss, the WORKSHOP button pulses** with "Upgrade, then retry!" whenever there are stars to spend.
- **More satisfying feedback:** coins fly from every kill into the credits counter (the coin icon bounces), a small camera kick on building, upgrading and big kills, and a pop on the wave banner.
- New coaching pointer for the tutorial, hack hint and build nudge: a clean white glove with one outline, a neon cuff and a soft cyan glow (baked at 2× for crisp edges), replacing the old hand drawn from rounded boxes. On "Pick a tower" it points at the tower icon from the side, so the card's role and price stay readable.

## 1.2.0 — 2026-10-21

Built for the last web fit test retry: everything from 1.1.2 below, plus reasons to keep playing and replaying.

### Added
- **Workshop:** spend stars on permanent upgrades: Bigger Budget (starting credits), Wave Bounty (bigger wave bonuses), Salvage Crew (better sell refund), Spare Charge (+1 starting hack charge) and Reactor Plating (+HP). Reset anytime for a full refund. Opens from the menu, sector select and result screens; after a defeat it offers RETRY SECTOR.
- **Sector challenges:** two optional goals per sector (perfect hacks, combos, early calls, no selling, few towers), each worth a star. Shown with live progress on the pause screen. Skill challenges count even when you lose.
- **Sector 4 — Crossfire Junction:** two highways that cross twice, 12 waves, Titan finale with a repair escort.
- **Two new machines:** the Repair Drone heals nearby machines (focus it first) and the Burrower dives underground where towers can't reach it. New heal and burrow sounds.
- Game Events for challenges and Workshop purchases.

### Changed
- The game is now called **Neon Wasteland** (menu title, page title, upload zip). Saves carry over.
- Stars are rated on reactor HP lost (same thresholds at 20 HP), so Reactor Plating is a cushion, not a harder 3 stars.
- Sector select shows the four sectors in a 2×2 grid.

### Fixed
- A machine under a laser beam no longer stays solid white: the hit flash now pulses.

## 1.1.2 — 2026-10-21 (not released on its own)

Based on the web fit test (average playtime 7:32 vs a ~9:57 benchmark; only 22% of players cleared Sector 1, a third of those reaching wave 8 lost there, and about a quarter left during the slow first waves).

### Changed
- **Sector 1 is easier in its second half.** Waves 6–10 have less HP, fewer Juggernauts and Specters, and wave 8's groups are spread out; clear bonuses are slightly higher and the sector difficulty dropped from 1.19 to 1.05. Bot check: players who never upgrade now win with 15–20 HP (they used to lose at wave 10). Sectors 2 and 3 are unchanged.
- **Faster start.** Waves 1–3 of Sector 1 follow each other after 8 seconds instead of 14.
- Wave-clear cards now celebrate the player with a gold medal, contextual praise, animated stat totals, achievement callouts, a spark burst, and a short success chime.
- Less waiting: once the field is clear between waves, the next wave starts in 3 seconds. Balance is unchanged (bot-checked on all three sectors).
- The 1x/2x speed choice is remembered across waves, sectors and visits.

### Added
- "xN COMBO!" pop-up when one hack blast, missile splash or Tesla chain destroys 3 or more machines.
- "WAVE N CLEARED" card between waves: machines destroyed, credits earned, perfect hacks and best combo.

## 1.1.1 — 2026-10-13

### Changed
- Phones held in portrait now play the game auto-rotated instead of showing a "rotate your device" screen. The game fills the screen sideways and touch input is mapped through the rotation; turning the phone to landscape switches back to the normal layout.
- Narrower upgrade panel (900 → 640 wide) so the stat cards fit their contents instead of stretching across the screen.

### Added
- Poki Game Events (`measure`): sector start/complete/fail, per-wave progress (`wave / s1-w01` …), the tutorial, and hacks by timing result, so the dashboard shows where players drop off.

### Fixed
- The upgrade button could collapse into a thin green line when it became affordable while the panel was open. Buttons stored their width in a field Phaser resets to 0 on every move, so any later redraw drew a zero-width button.
- WebGL error "Framebuffer status: Incomplete Attachment" reported on Poki. When the host page briefly squeezed the game frame to a few pixels, the expand-to-fill scaling requested a canvas hundreds of thousands of pixels long. The game's internal size is now capped at 4096 px, and transient sliver layouts are ignored. Normal screens, including 4K, are unaffected.

## 1.1.0 — 2026-10-12

### Added
- **Hacking, the signature mechanic.** Tap a machine to start a timing lock: bullet time, a closing lock-on ring and a reactor data beam. Tap again in the window for a PERFECT HACK. Hacked machines turn cyan, walk back down the road and detonate in the horde.
  - Charges: start with 1, max 3; +1 per 28 kills and every 3rd wave. Juggernauts cost 2 and the Titan is immune.
  - HACK charge pill in the HUD, a one-time non-blocking hint (it retires after the first hack or 10 s on screen), and new effects and sounds.
- Bot-validated balance for hacking; sector difficulty raised about 8% (1.19 / 1.4 / 1.84).

### Changed
- Reduced the desktop tower catalogue to 1100×228px at 1280×720, with smaller cards, icons, and typography while retaining all six towers in one row.
- Rebalanced the 1280×720 drawers: centered vertical build-card contents, measured stat-row spacing, and equal action buttons with 8px vertical content padding and a 12px gap.
- Polished build and upgrade drawers with all available towers in one compact catalogue row and tower-specific upgrade comparisons. Upgrade/sell buttons have matching dimensions, centered label/price rows, and uniform padding and gaps. Restored proportional mobile scaling and the previous compact HUD after fixed screen-sized controls proved too large on cramped screens.
- Strengthened all six towers' upgrade silhouettes: larger Pulse capacitors, heavier Cannon armor and twin barrels, split Missile racks, wider Laser focusing hardware, taller Tesla side pylons, and larger Cryo crystal clusters. Added front level indicators, aligned projectile origins with weapon geometry, and fixed Tesla icon clipping.
- Revised the in-game Juggernaut tank with broader exposed tracks, a wedge hull, an angular turret, and a longer cannon. The Titan inherits the updated chassis, with both damaged variants retained.
- Added distance-driven tread animation, engine exhaust, and smoke that thickens below 25% tank health. Armor hits produce distinct sparks, and destroyed tanks shed armor fragments; the Titan has a larger blast. Effects respect pause and game speed, with capped smoke and debris particles.

## 1.0.1 — 2026-10-09

### Added
- 3-sector campaign: Reactor Row, Twin Gates (two attack lanes) and The Long Road (12 waves with a Titan boss finale). Sector select screen, per-sector stars and unlocks, NEXT SECTOR on victory.
- Titan War Machine boss enemy.
- Cryo Tower (sixth tower): area frost pulse that slows machines and makes them take +15% damage.
- Per-sector tower unlocks (Sector 1: four towers; Laser unlocks in Sector 2; Cryo in Sector 3) with a "NEW TOWER UNLOCKED" reveal. The build drawer adapts to 4–6 towers.
- Multi-lane roads, per-sector difficulty multiplier and start credits, and seeded procedural scenery for new maps.
- `npm run package` builds and zips the game for upload (`release/`).
- Poki submission kit (`docs/POKI_SUBMISSION.md`).
- Full-screen scaling on any aspect ratio, a fullscreen button and auto-fullscreen on phones (outside Poki).

### Changed
- Tutorial no longer blocks play (playtest feedback: players wanted to start immediately). It is now a hand pointer with 2–3 word hints, the START beacon always works, and wave 1 starts about 6 s after the first tower (first countdown 25 s instead of 35 s).
- Poki SDK: if `init()` finishes after the 3 s boot timeout (slow connection), ads and the rewarded revive are enabled from then on.
- The revive screen follows Poki's rewarded-ad rules: a 🎬 icon, a gold (not green) button, and an equal-size Retry beside it. No revive is offered without a working ad SDK.
- Menu, HUD, build drawer, wave banner and upgrade panel redesigned.

### Fixed
- The Space shortcut (next wave) did nothing.
- The game stayed small after rotating a phone from portrait.

## 1.0.0 — 2026-10-09

First complete release.

### Added
- Phaser 3.90 + TypeScript (strict) + Vite project; static production build.
- Map "Sector 7 — Reactor Row": a winding road, 10 build platforms, a ruined neon city and an animated reactor.
- Five towers with 3 visual and stat levels each: Pulse, Cannon, Missile, Tesla, Laser.
- Five enemy types plus spawned swarmlings: Drone, Rift Runner, Juggernaut (armored), Shielded Specter, Swarm Spawner.
- Damage model with shields, flat armor and piercing attacks; "first" targeting.
- Ten waves with new-enemy introductions, wave-clear bonuses and an early-call bonus.
- HUD, build drawer, upgrade/sell panel, pause menu, victory and defeat screens with a star rating.
- Skippable first-run tutorial.
- Procedural Canvas2D art baked into textures; pooled projectiles and effects.
- Web Audio synthesized sound effects with mute.
- Saves to LocalStorage: settings, tutorial completion, best stars, best wave, wins.
- Poki SDK adapter: loading, gameplay events, commercial breaks, rewarded revive.
- Mouse, touch and keyboard controls; full-screen responsive scaling (EXPAND); portrait rotate prompt.

### Balance
- Tuned with scripted-player runs (see `docs/BALANCING.md`).
