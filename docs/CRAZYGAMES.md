# CrazyGames

Neon Wasteland was declined by Poki on 2026-11-26 after its web fit test (10:07 playtime, 77.6% conversion), so it is being prepared for CrazyGames. Their docs: https://docs.crazygames.com/

## Build

- `npm run package:crazygames` writes `release/neon-wasteland-v<version>-crazygames/` and a `.zip` of the same files. The CrazyGames uploader doesn't take zips: drag the folder's **contents** (`index.html` and the `assets` folder) into the upload area.
- It builds with `vite --mode crazygames`, which reads `.env.crazygames`:
  - `VITE_PORTAL=crazygames` selects `CrazyGamesAdapter` (`src/game/platform/`). The Poki adapter is left out of the bundle.
  - `VITE_SDK_URL` injects the CrazyGames SDK v3 script into `index.html` in place of the Poki SDK. CrazyGames forbids other portals' branding, so the build contains no Poki SDK or text.
  - `VITE_CG_ADS=true` turns ads on (Full Launch). It was `false` for Basic Launch, where CrazyGames disables monetization and forbids rewarded buttons that can't pay out, so Revive was hidden.
- Local test: `npx vite --mode crazygames`, then open `http://localhost:5173/?crazygames`. The SDK runs in its `local` environment: it logs every call and shows overlay text instead of real ads.

## What the adapter does

| Game call | CrazyGames SDK |
|---|---|
| `init()` | `SDK.init()` (3 s timeout, like Poki). If `environment` is `disabled` (any other host), the adapter stays inactive. Then `game.loadingStart()`. |
| `gameLoadingFinished()` | `game.loadingStop()` |
| `gameplayStart()` / `gameplayStop()` | `game.gameplayStart()` / `gameplayStop()` (Basic Launch needs `gameplayStart`). |
| `commercialBreak()` | `ad.requestAd('midgame')` when ads are on. Skipped until the player has had 60 s of gameplay this session (no ad before real play, so a new player's first PLAY has none), and skipped once after a Revive offer (see below). The SDK itself also caps midgames at one per 3 minutes. |
| `rewardedOffered()` | Called when the result screen shows Revive. CrazyGames allows either a midgame on restart or a rewarded "keep playing" on the same break, not both, so the next midgame (Retry, Workshop retry, Retry after a revive) is skipped. |
| `rewardedBreak()` | `ad.requestAd('rewarded')`. The reward is granted only on `adFinished`. Used by Revive and the in-run credit boost (the GameScene is paused while it plays, then `gameplayStart()` again). |
| Audio | Muted on `adStarted`, not on request. `game.settings.muteAudio` and its change listener override the in-game sound toggle (`sfx.setHostMuted`). |
| `measure()` | No-op. CrazyGames has no Game Events equivalent. |
| `saveStore` | `SDK.data` (Data module). `main.ts` calls `storage.usePortalStore()` after `init()`, so progress is saved through CrazyGames, not the game's own localStorage key. A returning player's local save is copied in once when the store is empty. If the SDK only finishes after the 3 s timeout, that session keeps the local save. |
| Fullscreen | `hostFullscreen` is true, so the game's own fullscreen button never shows. CrazyGames forbids one. |

## Launch stages

1. **Submit**: the CrazyGames team runs a manual QA check (bugs, English, originality, PEGI 12).
2. **Basic Launch**: the game goes live for at least 7 days and 500 plays, ending at 21 days at the latest. There are no ads or revenue in this stage. It is scored on average playtime (strong: 10+ min), Day 1 retention (strong: 10–15%), conversion (a play of at least 1 minute; top games 80%+, load under 10 s, under 20 MB) and CTR (top 20% of the category).
3. **Full Launch**: the SDK and ads are required, with a revenue share paid monthly from €100.

## Full Launch

CrazyGames replied on 2026-12-04 with "Full Launch changes required": follow the Full Launch requirements (https://docs.crazygames.com/requirements/intro/), add ads, and make UI and text readable without overlap on every screen size (otherwise they disable the game on those devices). They also suggested making the visuals stand out more (optional).

- ✅ Ads on (`VITE_CG_ADS=true`). Midgames run on Play, Retry, Restart, Next Sector, Try Endless and the Workshop's Play/Retry, never on navigation (Menu, Workshop, Run details). Tested in the `local` environment, including a real local rewarded ad. `adblock` or `adsDisabled` errors hide Revive for the rest of the session.
- ✅ No midgame before 60 s of gameplay, and none on a break that offered Revive (see the adapter table).
- ✅ Progress Save through the Data module. **Select "Progress Save" in the submission form**: without it the Data module is disabled.
- ⏳ Readable UI at all their test sizes (907×510, 1216×684, 1077×606, 821×462 windowed; 1366×768, 1920×1080, 1536×864, 1280×720 fullscreen; 800×450 mobile; 1080×607 tablet). At 800×450 the 1280×720 layout shows at 62.5%, so 12–14 px labels land at about 7.5–9 px.
- ✅ Readable UI at all their test sizes: see the second review below.
- Optional: `game.happytime()` for big moments (e.g. finishing the campaign); visual polish; avoid Escape as a key (it also leaves fullscreen; P pauses too).

### Second review (2026-12-16)

After the Full Launch build was uploaded, CrazyGames asked for:

1. ✅ **First-time players go straight into gameplay**, not the main menu. `BootScene` starts Sector 1 when the save has no runs (`plays === 0`); returning players get the menu. During that first tutorial, wave 1 must not start by itself: the tutorial sets `waves.hold`, so the START beacon shows "tap to begin" until tapped.
2. ✅ **Bigger text** on small frames and Chromebooks: pause menu links and labels, Challenges subtitles, result screen caption / stat labels / footer links / "Watch an ad", Run details, build drawer roles, Workshop descriptions. Checked at 800×450 and 1077×606.
3. ✅ **PLAY opened the Endless map picker** once Endless had been used: Phaser reuses a scene's last start data when none is passed, so `SectorScene` and `WorkshopScene` now clear `sys.settings.data` after reading it.
4. ✅ Optional, more rewarded ads: a **credit boost** button (video icon, `+N` credits) in the lull after each wave finishes spawning, once per run (`GameScene.boostOffered` / `claimBoost()`, `AD_BOOST` in config.ts). It doesn't call `rewardedOffered()`, so it never skips a midgame. Their other idea, a power-up that wipes out the enemies on screen, was left out: it would be an ad offer in the middle of a fight and would undercut hacking.

### Scheduled for release (2026-12-30)

CrazyGames scheduled the release under the title **Neon Grid** (the game was "Neon Wasteland" until then; title screen and page title now match), with two minor requests:

1. ✅ **Don't show Esc as a control**, because it also leaves fullscreen. The game shows P instead; Esc still works.
2. ✅ **"Click" instead of "Tap" on desktop.** Write UI copy with "tap" and pass it through `tapText()` (`utils/InputWords.ts`), which switches the word when the main pointer is a mouse.

The upload for this is the reviewed build (`7f30249`) plus only the rename and these two fixes, without the credit boost.

## Submission notes

- Category: Tower Defense (or Strategy > Tower Defense). A wrong category hurts CTR.
- Orientation: landscape. Portrait phones play rotated (`utils/AutoRotate.ts`).
- The zip is about 0.4 MB, far below the 50 MB / 20 MB limits.
