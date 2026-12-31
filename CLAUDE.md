# Neon Grid — working notes

The game was called "Neon Wasteland" until 2026-12-30. The save key, the npm package name and the release file names keep the old name; never rename the save key (it would wipe players' progress).

A Phaser 3 + TypeScript (strict) + Vite tower defense game for Poki. There are no image or audio assets: art is drawn with Canvas2D at boot, and sound is synthesized with Web Audio.

## Commands
- `npm run dev`: dev server. Exposes `window.__nwd` (the Phaser game) for debugging.
- `npm run build`: runs `tsc --noEmit`, then `vite build`. It must stay error-free.
- `npm run typecheck`: types only.
- `npm run package`: build + zip into `release/` for the Poki upload. Bump `version` in package.json first.
- `npm run package:crazygames`: the CrazyGames build (`vite --mode crazygames`, `.env.crazygames`), zipped as `…-crazygames.zip`. It carries no Poki SDK or branding. See `docs/CRAZYGAMES.md`.
- `tools/*.mjs`: balance bot (`simbot`), phone-mode speed test (`perf`), screenshots (`screens`, `towers`) and a build smoke test (`smoke`). All but `smoke` need the dev server running; see `tools/README.md`. Run `simbot` after balance changes and `perf` after rendering changes.

## Current state
See `docs/STATUS.md` for version, Poki progress (playtests), backlog and the release routine. Keep it updated when status changes.

## Working agreement
- Commit only when the owner says so, and push only when asked. Never force-push or rewrite pushed history. Check `git status` first: another assistant (Codex) sometimes edits the same tree.
- Pushing to `main` updates the public test site.
- For a visual change, show pictures made with the real game's art, as local files in `output/mockups/` (git-ignored). For a new design, offer 2–3 options to choose from. Don't publish them online.
- Keep replies short and in plain words.

## Art direction (agreed with the owner)
- Machines and towers share one style, built from `rendering/MachineKit.ts`: dark metal, armor plates in the unit's color and a thin neon outline. No strong glow, no flat or plain shapes.
- Enemies are simple, compact shapes that fit inside the 62 px road. No long noses or trailing parts.
- Towers must still look like towers, and stand exactly on the middle of their platform. Tesla, Cryo and Flame are tall; Pulse, Cannon, Missile and Laser are low gun turrets.
- The Flame Tower reads as gas being pumped and sprayed as fire: fuel tank, moving pumps, nozzle on top.

## Where things live
- Balance and content: `src/game/data/*.ts` (campaign sectors live in `MAPS` in `maps.ts`, with wave lists in `waves.ts`) and `ECONOMY` / `WAVE_TIMING` in `src/game/config.ts`.
- Simulation: `src/game/systems/`, orchestrated by `scenes/GameScene.ts`.
- UI: `scenes/UIScene.ts` plus `src/game/ui/`. It reads GameScene state each frame and listens to `GameEvents`.
- Art: `src/game/rendering/`. All textures are baked once in `BootScene`.
- Season: `src/game/utils/Season.ts` (winter 1 Dec–15 Feb by local date; dev override `?season=winter|none`). Snow art must use its own rng, never the map's, or the scenery moves.
- Reactor skins: `src/game/data/skins.ts` (who owns what, limited skins are tied to a `SEASON_ID` such as `winter-2026`) and `rendering/ReactorRenderer.ts` (art, baked on first use). Cosmetic only.
- Platform: game code calls the `platform` singleton (`src/game/platform/index.ts`), never `window.PokiSDK` or `window.CrazyGames` directly. It is `PokiAdapter` or `CrazyGamesAdapter`, picked at build time by `VITE_PORTAL`; both implement `Platform` (Platform.ts).

## Conventions
- The battlefield is 1280×720 in world coordinates. Phaser `Scale.EXPAND` grows the view to fill wider or taller screens, and every camera is centred on the battlefield (`utils/View.ts`). Pin edge UI with `viewBounds()`, never with `0` or `GAME_WIDTH`. The background is baked with `VIEW_PAD` of extra scenery.
- Scene instances are reused: reset every field in `create()`, and remove external listeners on `SHUTDOWN`.
- Don't call the field `game` inside a Scene subclass; it shadows `Phaser.Scene.game`. UIScene uses `gs`.
- Container hit areas are centred. For children laid out from the top-left, add a centred `Zone` as the hit target (see `quietAction` in ResultScene).
- Keep the flow players know: tap a platform, the towers slide up, one tap builds; tap a tower for its controls. Looks may change, the steps shouldn't (owner's request).
- The battle camera lifts while the tower panel is open (`GameScene.liftFor`); the UI camera doesn't. UI that points at the map goes through `GameScene.toScreen()` every frame. The panel (`ui/TowerBar.ts`) is painted into one texture and repainted only on change: don't add live Text or Images to it.
- Hot loops must not allocate. Use squared distances, pooled objects and the shared `Effects.gfx` for lines.
- Don't leave static vector art in a `Graphics` object: Phaser re-triangulates every filled Graphics shape on every frame (the HUD once cost half of each frame on phones). Bake it with `bakeShape()` (ui/widgets.ts) and show an Image; `NeonButton` already does. Per-frame Graphics should use `fillRect` / strokes, not rounded or circular fills.
- Phones draw one texture per batch. Battle art baked in `BootScene` goes into one atlas (`rendering/Atlas.ts`), so bake new battle textures there, not later. Give additive sprites their own fixed depth, and use its bitmap fonts for text that changes during a fight.
- The game must run at 60 FPS on Chromebooks (CrazyGames). Don't add full-screen transparent layers to the battlefield; paint them into the background (`placeViewBackground`).
- Keep the palette in `COLORS` (config.ts) and about 70% dark metal / 30% neon.
- Poki Game Events go through `platform.measure()` (sector, wave, tutorial, hack; table in docs/POKI_INTEGRATION.md). Send `complete` OR `fail` per attempt, never both, and never measure ads.
- Ads only at natural breaks (Play, Retry, Restart, Next Sector), the opt-in revive or the opt-in credit boost (HUD button in the lull after a wave spawns, once per run, world paused during the ad). No forced ad during combat.
- Rewarded revive must keep Poki's rules: a video icon (the drawn neon clapperboard in ResultScene, formerly the 🎬 emoji), not green, an equal-size Retry beside it, and no reward unless `rewardedBreak()` resolved true (Revive is hidden when `platform.rewardedAvailable` is false). On CrazyGames, ads are off in Basic Launch builds (`VITE_CG_ADS=false`), so Revive is hidden there too.
- Campaign content is data: sectors in `MAPS` (paths/lanes, platforms, `towers` allowed, `difficulty`, `startCredits`, waves). Re-run a balance check after changing it (docs/BALANCING.md).
- The tutorial is hints only and must never block or pause play (playtest finding). The START beacon must always work. Exception (CrazyGames request): during the tutorial, wave 1 waits for START (`waves.hold`) instead of counting down. First-time players (`plays === 0`) skip the menu and boot straight into Sector 1.
- Hacking (`systems/HackSystem.ts`, tuning in `HACK` in config.ts) is the signature mechanic. The lock runs on REAL time; the world runs at `speed × hack.warp`. Hacked machines must be skipped by every targeting query (`Targeting` already does this) and must never damage the reactor.
- The pause, win and lose windows are built from `ui/StatusWindow.ts` (panel, reactor frame, stats, icon buttons). Change it there so all three keep matching.
- UI copy: write "tap" and pass it through `tapText()` (`utils/InputWords.ts`), which says "click" on desktop. Never show Esc as a control (it also leaves fullscreen); show P. Both are CrazyGames requests.
- Keyboard: never `preventDefault` keys at window level, or Phaser ignores them. Use `input.keyboard.capture` in the game config.
- `keepScaleInSync` in `main.ts` works around a Phaser 3.90 resize-on-rotation bug; keep it. Also keep `scale.max` (4096) and its minimum-size guard: without them a sliver-sized host frame crashes WebGL ("Framebuffer status: Incomplete Attachment").
- Portrait phones play rotated (`utils/AutoRotate.ts`): the `#game` container is CSS-rotated 90°, and Phaser's `getParentBounds`, `updateCenter` and `input.transformPointer` are patched on the instance. Anything that maps screen ↔ game coordinates by hand (e.g. `getBoundingClientRect()` on the canvas) is wrong while rotated; go through Phaser's pointer instead. There is no rotate prompt any more.

## Docs
- `docs/STATUS.md`: start here. Status, Poki progress, backlog, new-PC setup.
- `docs/ROADMAP.md`: content plan after CrazyGames Full Launch (winter season, Sector 5, Thermite, items, weather, collectibles, mini-games).
- `docs/GAME_DESIGN.md`: rules and full stat tables. Update it when data changes.
- `docs/ARCHITECTURE.md`: scenes, systems, rendering, how to add towers, enemies and maps.
- `docs/BALANCING.md`: tuning levers and bot validation results.
- `docs/POKI_INTEGRATION.md`: SDK usage and submission checklist.
- `docs/POKI_SUBMISSION.md`: listing copy, categories, thumbnail specs, Poki requirements checklist.
- `docs/TESTING.md`: QA checklist and debug snippets.
