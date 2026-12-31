# Architecture

Phaser 3.90 + TypeScript (strict) + Vite. There are no external art or audio assets: everything is generated in code.

## Scenes

```
BootScene ──> MenuScene ──(new player)──────────────> GameScene ──launches──> UIScene
                 │  ^                                   ^  │ (paused)
                 │  │                                   │  └──launches on game over──> ResultScene
                 └──┼──(returning)──> SectorScene ──────┘        (Retry / Next Sector restart GameScene)
                    └──────────── quit to menu ─────────────────────────┘
```

Scene order is set in `main.ts` and controls draw order (UIScene draws over GameScene, ResultScene over both). Phaser's `input.globalTopOnly` stops a tap on UI panels from also reaching the battlefield.

| Scene | Responsibility |
| --- | --- |
| `BootScene` | Bakes every texture (towers, enemies, effects, background), stores sign positions in the registry, calls `poki.gameLoadingFinished()`. |
| `MenuScene` | Title, Play / Workshop / Endless / sound / help and campaign stars, beside a live fight (`systems/MenuBattle.ts`) that runs the real enemy, tower and projectile systems without waves, credits or sound. PLAY starts Sector 1 directly for new players, otherwise opens `SectorScene`. |
| `SectorScene` | Campaign sector select, and the Endless map choice (`mode`): the chosen sector's map as a full-screen picture (`placeViewBackground` with its own shading), tiles below. Tile pictures come from `ensureMapThumb`, painted small and one at a time after the screen opens, because a full map takes long on slow machines. Runs a commercial break before starting a sector. |
| `GameScene` | Owns the simulation and all systems. Exposes the player-action API (`tapPlatform`, `buildTower`, `upgradeSelected`, `sellSelected`, `callNextWave`, `toggleSpeed`, `pauseGame`, `resumeGame`, `revive`). |
| `UIScene` | HUD, tower panel (towers to build / tower controls), tutorial, wave banners, pause overlay. Reads the game state every frame and listens to `GameEvents`. |
| `ResultScene` | Victory or defeat summary, stars, challenge results, Revive (rewarded ad), Retry, Menu and Workshop. |
| *(Endless mode)* | Not a scene: `GameScene` runs with `{ mapIndex, endless: true }`. `WaveSystem` takes an optional generator (`data/endless.ts`) and then has no last wave (`total` is Infinity, `endless` is true). The mode is kept in the registry so a plain restart stays in Endless. |
| `WorkshopScene` | Permanent upgrades bought with stars (`data/perks.ts`), shown as sockets around the player's reactor; the chosen one opens in the panel below. The last socket picks the reactor skin and only shows once there is a choice. Opened from the menu, sector select or a result screen; from a result it offers RETRY SECTOR N (with the usual commercial break). No ads in the Workshop itself. Its art (floor, pictures, sockets, cables) is in `rendering/WorkshopRenderer.ts`, baked on the first visit. |

**Scene instances are reused.** `GameScene.create()` resets every field, and each scene removes its listeners on `SHUTDOWN`. Restart with `gameScene.scene.restart()`; it relaunches UIScene itself.

## GameScene update order

```
dt = min(delta, 50ms) × speed
effects.beginFrame(dt)    clear shared Graphics, draw tesla arcs
waves.update(dt)          countdown / spawn groups
enemies.update(dt)        move along path, spawners, health bars, escapes
towers.update(dt)         targeting, aiming, firing, laser beams
projectiles.update(dt)    homing, impacts, splash
victory check
```

- **Game speed** scales `dt`, `tweens.timeScale` and each particle emitter's `timeScale`.
- **Pausing** calls `scene.pause()`, which freezes update, tweens and timers.
- **Hidden tab:** the game auto-pauses when the tab is hidden.

## Screen fitting

- **EXPAND mode.** `main.ts` uses `Phaser.Scale.EXPAND`, so the whole 1280×720 battlefield is always visible. The view grows sideways on wide phones (about 1558×720 on a 19.5:9 phone) or vertically on tablets (1280×960 at 4:3) to fill the screen with no black bars.
- **Centred cameras.** `centerCamera(scene)` in `utils/View.ts` centres every scene's camera on (640, 360), so world coordinates never change.
- **Battle camera.** While the tower panel is open, `GameScene.liftFor` moves the battle camera down so the selected platform stays above the panel (the map lifts, never by more than the panel's height, so the end of the scenery stays hidden). The UI scene's camera doesn't move, so anything in the UI that points at the map must go through `GameScene.toScreen(x, y)` every frame. Use `visibleWorld(scene)` for what a camera shows, and `viewBounds(scene)` for the screen edges.
- **Edge-pinned UI.** The HUD panel, the top-right buttons and the tower panel are placed with `viewBounds()`.
- **Background padding.** The background is baked with `VIEW_PAD` (380×140, enough for screens up to about 2.4:1 in a battle; beyond that the edges fade to dark) of extra scenery around the map, and the road starts at x = −440 so enemies enter off-screen. A screen-space `vignette` sprite is stretched over whatever is visible.
- **Fullscreen.** `utils/Fullscreen.ts` enters browser fullscreen when PLAY is tapped on touch devices, and the HUD shows a fullscreen toggle. This hides the address bar so the battlefield gets the whole screen. It is disabled on Poki, which has its own fullscreen, and on iPhone Safari, which doesn't support it.
- **Rotation fix.** `keepScaleInSync` in `main.ts` works around a Phaser 3.90 bug where rotating a phone left the canvas at its old size.
- **Size cap.** `scale.max` is 4096×4096. If a host page briefly squeezes the frame to a sliver (1–3 px), EXPAND would otherwise request a canvas hundreds of thousands of pixels long, and WebGL fails with "Framebuffer status: Incomplete Attachment" (seen on Poki). `keepScaleInSync` also ignores layouts smaller than 32 px.
- **Auto-rotate.** On a touch device held in portrait, `utils/AutoRotate.ts` lays the `#game` container out as a landscape box (screen height × screen width) and rotates it 90° with CSS, so the game always plays in landscape with no "rotate your phone" screen. Phaser doesn't know about the CSS rotation, so three methods are patched on the game instance: `scale.getParentBounds` reads the container's layout size (`clientWidth`/`clientHeight`) instead of its rotated bounding box, `scale.updateCenter` centres on that layout size, and `input.transformPointer` maps screen coordinates back into the canvas (u = pageY, v = containerHeight − pageX). `keepScaleInSync` re-applies the rotation on every resize or orientation change. Desktop and landscape are untouched.

## Folder map

```
src/main.ts                 Phaser config, audio unlock, visibility handling, Poki init
src/game/config.ts          palette, depth layers, economy and timing constants, scene keys
src/game/data/              ALL tuning: towers.ts, enemies.ts, waves.ts, maps.ts
src/game/entities/          Tower (sprites + per-frame visuals), Enemy, Projectile (poolable)
src/game/systems/
  EnemySystem.ts            spawn, path following, damage model, kills, escapes, health bars
  TowerSystem.ts            build/upgrade/sell, per-attack-type firing logic
  ProjectileSystem.ts       pooled bolts/shells/missiles
  WaveSystem.ts             wave state machine (prewave → spawning → waiting → complete)
  EconomySystem.ts          credits
  TargetingSystem.ts        squared-distance queries (first / strongest / closest, nearest, within)
  SnowSystem.ts             falling snow (`Snowfall`: one Blitter, fixed number of flakes), winter only
src/game/rendering/
  CanvasKit.ts              Canvas2D helpers: prism extrusion, neon lines, cores, gradients
  Atlas.ts                  packs all battle art into one texture after baking, and the bitmap fonts
  WorkshopRenderer.ts       the Workshop's floor, upgrade pictures, sockets and cables
  TowerRenderer.ts          mount / gun / icon textures per type × level, from MachineKit parts
  MachineKit.ts             shared enemy parts (armor, tracks, fans, guns, cores) and `bakeMachine`, which adds the neon outline
  EnemyRenderer.ts          enemy, shield bubble, spawner hatch textures
  EnvironmentRenderer.ts    per-map background (battlefield + VIEW_PAD scenery)
  ReactorRenderer.ts        the reactor in every skin (base, ring, core), baked on first use; preview for menus
  WinterRenderer.ts         snow and frost baked into the background, snowflake textures, snow on the menu title
  WalkerRenderer.ts         the Rail Walker's art and `WalkerRig` (stepping legs, armor plates, turret)
  FlameRenderer.ts          the Flame Tower's jet (reused sprites) and its textures
  EffectsRenderer.ts        FX textures and the runtime `Effects` class
src/game/scenes/            Boot, Menu, Sector (campaign select), Game, UI, Result
src/game/ui/                widgets (NeonButton, panels, icons), HUD, BossBar, TowerBar, StatusWindow (pause / win / lose parts), Tutorial (hints)
src/game/audio/             SoundSystem (Web Audio synth, singleton `sfx`)
src/game/platform/          `platform` singleton: PokiAdapter or CrazyGamesAdapter, chosen by VITE_PORTAL
src/game/utils/             MathUtils (PathData, RNG, angles), ObjectPool, Storage (singleton `storage`),
                            View (EXPAND camera centring / viewBounds), Fullscreen (non-Poki fullscreen),
                            AutoRotate (portrait phones play rotated), Season (which seasonal look is on)
scripts/package.mjs         zips dist/ into release/<name>-v<version>.zip
```

## Rendering strategy

- **One battle texture.** On phones Phaser's mobile pipeline starts a new draw call at every change of texture, so `packTextures` (Atlas.ts) moves all battle art into one atlas at boot. Keys stay the same. A packed key can't be baked again. Sprites with additive blending keep a fixed depth of their own (`DEPTH.ENEMY ± 0.5`, `DEPTH.TOWER + 0.9`): interleaving them with normal sprites splits the batch.
- **Changing text** in a fight uses the bitmap fonts in Atlas.ts (`FONT_POPUP`, `FONT_COMBO`, `FONT_COUNTER`). A normal `Text` redraws and re-uploads its picture on every `setText`.
- **Load watch.** `Effects.watchLoad` follows the real frame time and thins out sparks and trails below about 50 fps.
- **Bake once.** All vector art is drawn with Canvas2D at boot (`bakeTexture`). Glow comes from `shadowBlur`, computed once. At runtime only sprites draw. There are no shaders or post effects.
- **One full-screen layer.** `placeViewBackground` crops the map's background to the visible area and paints the vignette into it (rebuilt on resize or map change). Full-screen transparent layers are the dearest thing on weak GPUs, so don't add new ones to the battlefield. MSAA is off (`antialiasGL: false`).
- **Seasons.** `utils/Season.ts` decides the look once at load, by local date. In winter, `EnvironmentRenderer` calls the snow and frost helpers while it bakes. They use their own random stream (`snow`), never the map's `rng`, so the scenery doesn't move when the season changes. Falling snow runs on world time: it stops when the game pauses and slows during a hack.
- **Towers** are a static `base` texture plus a rotating `gun` texture (and a black-tinted copy of the gun as its shadow) plus an additive `fx_glow` core. Upgrading swaps textures. The platform painted in the background is the tower's only base, and the part that shoots is always straight above its centre (`weaponY`). Tesla and Cryo have no gun: they are one tall texture, and Tesla adds a floating orb sprite. Flame is tall and has a gun on top, plus two pump pistons behind the base and a drop of gas in each hose (`Tower.updatePumps`). Because its nozzle is far above the platform's centre, its fire uses `Tower.reach` (distance to the edge of the range circle along the aim), not `range`.
- **Enemies** are one rotated sprite plus a shadow. Tanks swap between 4 baked tread frames and flyers with fans between 3 baked fan frames. Specters add a shield sprite; Spawners add a hatch glow.
- **One shared `Graphics` object** draws all transient lines (tesla arcs, laser beams) and is cleared each frame. **One more** draws every health bar.
- **Particles:** one emitter per colour, created lazily, using `explode()` / `emitParticleAt()`.
- **Pooling:** projectiles, shockwave rings, flashes and floating text are pooled.

### Depth layers (`DEPTH` in config.ts)

`BG 0 → AMBIENT → PLATFORM_HINT → RANGE → REACTOR → ENEMY_SHADOW → ENEMY → TOWER → PROJECTILE → EFFECT → BARS → FLOAT`

Enemies and towers add `y / 10000` and `y / 1000` respectively so that lower sprites overlap higher ones.

## Path following

`PathData` turns the corner list from `maps.ts` into a dense polyline with rounded corners and cumulative distances.

- Each enemy stores `dist` (distance travelled) and `seg` (its current segment). `sample(dist, out, seg)` therefore only scans forward from the last segment, which is O(1) per frame and allocation-free.
- Enemies get a random sideways offset within the lane so groups spread out across the road.

## Events (GameScene → UIScene)

These are defined in `GameEvents`: `selection`, `towerBuilt`, `waveStart`, `waveBonus`, `paused`, `resumed`, `gameOver`.

Continuous values (credits, HP, wave progress, countdown) are not sent as events. The HUD reads them every frame and only redraws a value when it has changed.

## Extending

### Add a tower

1. Add the type to `TowerType` and an entry in `TOWERS` / `TOWER_ORDER` (`data/towers.ts`). Add role text to `ROLES` in `ui/TowerBar.ts`.
2. Pick an `attack` kind (`bolt`, `shell`, `missile`, `chain`, `beam`, `frost`, `flame`). To add a new kind, handle it in `TowerSystem.updateTower`, and in `statsOf` (`ui/TowerBar.ts`) for the UI.
3. Art:
   - Rotating turrets: add a draw function to `GUNS` in `TowerRenderer.ts` and a muzzle length in `muzzleDistance`; set its height in `weaponY` if it isn't a low turret (same file).
   - Stationary towers (like Tesla and Cryo): bake a single base texture, and give them a branch in the `Tower` constructor, `pivotY` and `updateVisuals`.
4. Add a firing sound to `SfxName` and to `SoundSystem.play`.
5. Add it to a sector's `towers` list in `data/maps.ts`. The sector that first lists it shows the "NEW TOWER" card (`ui/TowerCard.ts`) and the sector-card chip automatically.
6. The tower panel (`ui/TowerBar.ts`) makes room by itself: `columns()` decides how many share a row. Keep its `ROLES` text to two short words: it has one line.

### Add an enemy

1. Add the type and its stats to `data/enemies.ts`.
2. Draw it in `EnemyRenderer`, facing +X, from `MachineKit` parts. Bake it with `bakeMachine` (through the local `machine` helper), and register its texture size in `ENEMY_TEX_SIZE` and its drawing scale in `ENEMY_ART_SCALE`. Keep the shape simple and compact, inside the 62 px road, and leave the outline thin: a stronger glow hides the detail. Machines with fans go in `FAN_ART`, tanks in `TANK_ART`.
3. Optional: add idle motion in `EnemySystem.place`.
4. Use it in `data/waves.ts`. The wave banner introduces it automatically, using its `tip`.
5. For a boss, set `boss: true`: it can't be hacked and it gets the top health bar, the gold mark on the wave track and the countdown on wave cards. `plates` (armor that breaks off for credits) works only with a rig that draws the plates, like the Rail Walker's.

### Add a map (campaign sector)

1. Add a wave list to `data/waves.ts`. Groups may pin a `lane` on multi-road maps.
2. Create a `MapDef` in `data/maps.ts` and append it to `MAPS`. It needs an id, name, subtitle, one or more `paths` (lanes sharing a trunk should repeat the same trunk points), platforms, reactor, `waveButton`, seed, waves, `difficulty` and `startCredits`.
   - Leave out `buildings` and `props` to get seeded procedural scenery that keeps clear of roads and platforms.
   - Keep platforms at least about 75 px from road centre lines, and keep the top-left HUD (x < 440, y < 100) and the top-right buttons (x > 960, y < 90) clear.
3. Optional scenery: `rails` draws railway tracks, and `props` adds to the procedural scenery when there are no handcrafted `buildings`.
4. Add its two challenges (`data/challenges.ts`) and its Endless multiplier (`MAP_DIFFICULTY` in `data/endless.ts`).
5. Nothing else is required. The sector select screen (its tiles shrink to fit; past about 8 sectors the row will need scrolling), unlocks, stars and the NEXT SECTOR button all read `MAPS`.

### How sectors load

- `GameScene.create({ mapIndex })` picks the sector and stores it in the registry, so `scene.restart()` (Retry / Restart) replays the same one.
- `ensureMapBackground()` bakes a map's background (`bg_<id>`) the first time it's shown and caches it. Only Sector 1 is baked at boot.
- Attacks that a front plow can block pass their origin to `EnemySystem.damage` (`fromX`, `fromY`): bolts, shells and Tesla arcs. Leave it out for splash, beams and pulses.
- Each lane is its own `PathData`. Enemies carry a `lane` index; spawners pass theirs to their swarmlings. `WaveSystem` round-robins lanes for groups without a fixed `lane`.

## Performance notes

- No allocations in the hot loops except tesla arc point arrays (a few per second).
- Range checks use squared distances. There are 10 towers at most and roughly 60 enemies, so no spatial index is needed.
- `dt` is capped at 50 ms so a frame hitch can't teleport enemies.
- The production bundle is about 36 KB gzipped of game code plus about 340 KB gzipped of Phaser, split into its own chunk.
