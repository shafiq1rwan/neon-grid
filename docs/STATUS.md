# Project Status & Handoff

Where the project stands, what's in flight and what to do next. Read this first when picking the project up on a new machine (or in a new AI-assistant session).

_Last updated: 2026-12-31 · **live on CrazyGames** as Neon Grid since 2026-12-30 · **1.2.6** uploaded (their upload 5), not served yet: the page still runs upload 4, from before the rename · v1.3 packaged as **1.3.0**, not uploaded_

## Pick up here

**State on 2026-12-31:** everything built so far is on `main` and live on the [test site](https://shafiq1rwan.github.io/neon-grid/). `main` is the coming 2.0 update, although `package.json` still says 1.3.0.

**Waiting on others**
- CrazyGames has to put 1.2.6 live. The [game page](https://www.crazygames.com/game/neon-grid-fiq) showed the old build and name on release day. 2.0 goes up after that (see the release plan below).

**Waiting on a play test** (test site, on a real phone)
1. Are crowded late waves smooth now? The speed-up (90 machines: about 280 → 48 draw calls per frame) was only measured in a browser that imitates a phone.
2. Does Sector 4 feel fair, or is it too easy now? The numbers are in [BALANCING.md](BALANCING.md).
3. Do the redrawn towers look right at phone size, above all Laser (crystal held by claws, so it can't be mistaken for Pulse), Cryo (floating ice) and Flame (pump tower)?
4. Is the tower panel comfortable: are the cards easy to tap and read, and does the map lifting feel natural?
5. Are the new tower sounds good, or too heavy when many towers fire? Nobody has listened to them yet; only their loudness was measured.

**Release plan (2026-12-31):** one big update, **2.0**, with everything on `main`, instead of sending 1.3.0 and 1.4 separately. It has to be uploaded by mid-January because of the winter skin; 1.3.0 stays packaged as the fallback. The CrazyGames cover and screenshots need new pictures for it.

**Next steps, in order**
1. Fix what the play test finds.
2. Check `main` on a real Chromebook and phone, then upload it as 2.0 by **mid-January**: the winter skin can't be earned after 15 February. If it isn't ready, upload 1.3.0 instead (how to rebuild it is in the table below).
3. The tower panel, targeting choice new pause / win / lose windows and main menu are built (2026-12-31). The owner wants the flow players know kept (tap a platform, towers come up, one tap builds), even when the look changes. Left from v1.4: undo a tower, damage numbers per tower and the best tower on the results screen. Details in [ROADMAP.md](ROADMAP.md).
4. Bump `version` to 2.0.0 before packaging.

**Which commit builds which release**

| Release | Build it from | State |
| --- | --- | --- |
| 1.2.6 | branch `release/1.2.6` (`5eadaf0`) | Uploaded, waiting to go live |
| 1.3.0 | commit `b8e6efd` | Packaged, fallback only |
| 2.0.0 | `main` | In progress |

To rebuild 1.3.0 on another PC: `git worktree add ../neon-grid-1.3.0 b8e6efd`, then run `npm install` and `npm run package:crazygames` in that folder. Upload the contents of its `release/neon-wasteland-v1.3.0-crazygames/` folder.

## Set up on a new PC

1. Install **Node.js 20 or newer** (developed on Node 26; CI uses Node 22) and Git.
2. Clone and run:
   ```bash
   git clone https://github.com/shafiq1rwan/neon-grid.git
   cd neon-grid
   npm install
   npm run dev          # http://localhost:5173
   ```
3. Before committing, check: `npm run build` (type-check plus production build) must pass.
4. Build the CrazyGames upload: `npm run package:crazygames` → `release/neon-wasteland-v<version>-crazygames/` (see [CRAZYGAMES.md](CRAZYGAMES.md)). `npm run package` makes the Poki zip. `release/` is git-ignored, so rebuild it on each machine.

The game needs nothing else: no asset files to download, no environment variables to set and no secrets.

**Not in git, only on the old PC.** Copy these by hand if you want them:
- `release/crazygames-assets/`: the CrazyGames cover images.
- `output/mockups/`: design pictures and options, such as `towers/before-after.png` and `towers/flame-tower.gif`. Reference only.

AI assistants should read [CLAUDE.md](../CLAUDE.md), which is the project's working notes. A Claude Code session's own memory stays on the old PC, so anything important is written into these docs.

## Where things are

| Thing | Location |
| --- | --- |
| Source repo | <https://github.com/shafiq1rwan/neon-grid> (branch `main`) |
| Live test build | <https://shafiq1rwan.github.io/neon-grid/>, auto-deployed by `.github/workflows/deploy.yml` on push to `main` |
| Poki upload zip | `npm run package` → `release/` |
| Static thumbnail | `output/marketing/poki-thumbnail.png` (1254², no text) plus the prompt used to generate it |
| Test tools (balance bot, speed test, screenshots) | [`tools/`](../tools/README.md) |
| Listing copy, categories, Poki checklist | [POKI_SUBMISSION.md](POKI_SUBMISSION.md) |

## What the game contains (v1.0.1)

- **Local pause/banner redesign (2026-10-27):** pause matches the results card with one prominent Resume action and optional Challenges; enemy introductions prioritize name/icon and a short counter-tip. Build and desktop/phone checks pass for pause/resume, sound persistence, challenges, repeated restarts, pending-ad protection, all eight enemy introductions, and portrait touch/rotation. Previews: `output/mockups/pause/pause-desktop.png` and `output/mockups/pause/banner-drone-desktop.png`.

- **Local results redesign (2026-10-27):** compact outcome, rating/wave, two key stats and one primary action; full stats and challenges in Run details, with quiet Menu/Workshop links. Keeps star celebration and explicit, equal-size rewarded revive. Preview: `output/mockups/results/result-victory-desktop.png`.

- **Local wave-clear celebration (2026-10-13):** medal, contextual congratulations, count-up stats, perfect-hack/combo highlights, sparks, and a success chime. Build and desktop/mobile browser checks pass, including automatic dismissal and next-wave cleanup. Previews: `output/wave-clear-desktop.png` and `output/wave-clear-mobile.png`.

- **Local art update (2026-10-12):** revised Juggernaut/Titan chassis and damaged textures for clearer silhouettes. Production build and browser texture checks pass; preview at `output/tank-design-preview.png`.
- **Local combat polish (2026-10-12):** animated treads, exhaust, damage smoke, armor-hit sparks, and tank destruction debris. Build and browser checks pass for frost slowdown, pause/resume, 2x effects, kill rewards, particle caps, and restart cleanup. Gameplay preview at `output/tank-polish-gameplay.png`.
- **Local tower polish (2026-10-12):** stronger upgrade silhouettes for all six towers, front level indicators, aligned muzzle origins, and more texture headroom for Cryo. Browser checks pass for all 18 levels, upgrade costs, texture swaps, rotated muzzle positions, and unclipped icons. Comparison at `output/tower-upgrades-preview.png`.
- **Local mobile polish (2026-10-12):** compact proportional drawers, all sector towers (4/5/6) in one catalogue row, tower-specific current/next comparisons, and equal action-button padding/spacing. Restored the previous HUD scale after fixed pixel sizing crowded small screens. All six card actions pass at 374×447, 844×390, and 1280×720. Preview: `output/tower-catalogue-374.png`.
- **Desktop spacing correction (2026-10-12):** centered build-card stacks, measured stat rows, and matching action buttons at 1280×720 (now 294×66px since the upgrade panel was narrowed to 640 in v1.1.1). Verified 8px top/bottom button padding and 12px action spacing across all tower levels. Preview: `output/mobile-upgrade-1280.png`.
- **Compact desktop catalogue (2026-10-12):** reduced to 1100×228px at 1280×720, keeping all six towers visible. Build, label-fit, and card-action checks pass on desktop and phone layouts. Preview: `output/tower-catalogue-1280.png`.

- **Campaign:** 5 sectors, 56 waves, about 38 minutes in total.
  - Reactor Row: 10 waves, 4 towers, plus the tutorial.
  - Twin Gates: 10 waves, two lanes, unlocks Laser.
  - The Long Road: 12 waves, unlocks Cryo, Titan boss finale.
  - Crossfire Junction (v1.2.0): 12 waves, two roads that cross twice, Repair Drones and Burrowers, Titan finale with a repair escort.
  - Frostline (v1.3, unreleased): 12 waves, two roads around a rail yard, Plow Crawlers, Titan finale.
- **Towers:** seven, each with 3 visual and stat levels: Pulse, Cannon, Missile, Tesla, Laser, Cryo and (v1.4, unlocked in Sector 5) Flame. All redrawn for v1.4 (2026-12-30).
- **Enemies:** Drone, Rift Runner, Juggernaut, Shielded Specter, Swarm Spawner (+ Swarmlings), Titan boss, (Sector 4) Repair Drone and Burrower, (Sector 5) Plow Crawler, and (v1.4) the Rail Walker mini-boss. All redrawn for v1.4 (2026-12-30).
- **Progression:** per-sector stars (15) plus 10 challenges, spent in the Workshop on permanent upgrades (v1.2.0); sector unlocks, a sector select screen, and NEXT SECTOR on victory.
- **Tutorial:** hint-only (hand pointer, 2–3 words). It never blocks play.
- **Poki:** SDK adapter, commercial breaks between runs, and a rewarded revive that follows Poki's button rules.
- **Screens:** full-screen on every aspect ratio (Phaser EXPAND), auto-fullscreen on phones outside Poki. Portrait phones play auto-rotated (no rotate prompt) since v1.1.1.

Details: [GAME_DESIGN.md](GAME_DESIGN.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [BALANCING.md](BALANCING.md).

## Poki progress

| Step | Status |
| --- | --- |
| SDK integration verified in Poki Inspector | ✅ "SDK initialized" detected (it can take a few seconds on a slow connection) |
| v1.0.0 uploaded, first playtest | ✅ Done. Finding: about 5 players quit during the old blocking tutorial; they wanted to start immediately |
| Fix: hint-only tutorial, START always works, wave 1 starts about 6 s after the first tower | ✅ v1.0.1 |
| v1.0.1 **fit test** | ✅ **Passed**: 500 gameplays, average playtime **4m 56s** (took about 8 h to complete) |
| v1.1.0 with **Hacking** (signature mechanic, see [GAME_DESIGN.md → Hacking](GAME_DESIGN.md)) | ⏳ Built and bot-balanced. Next: upload and run a new fit test; keep v1.0.1 as the safe build |
| Animated thumbnail (1080², 4–6 s, ≥ 50 fps, muted .mp4) | ⏳ Needed during Soft Release, before global release. Shot list in POKI_SUBMISSION.md §4 |
| **Web Fit Test** (v1.1.x) | ❌ **Not accepted**: conversion to play **82.0%** (benchmark ~68%, good), average playtime **7:32** (benchmark ~9:57, too short), CTR from categories 2.4%. Game Events: only 22% cleared Sector 1; a third of players reaching S1 wave 8 lost there; ~24% left during waves 1–3 |
| v1.1.2: Sector 1 rebalance + faster start (fix for the above) | Folded into v1.2.0 (not uploaded on its own) |
| v1.2.0 **player fit test** | ✅ 500 gameplays, **5m 23s** (v1.0.1: 4m 56s). Sector 1 completion still 22%: 19% left during wave 2, 12% lost at wave 4, 29% at wave 8. Hacking used in ~77% of gameplays, perfect hacks ~12%, Workshop purchases ~2–3% |
| v1.2.1: build nudge, new pointer, punchier opening, softer S1 waves 4/7–8, "Hack 3 machines" challenge, coin/juice effects, Workshop prompt after a loss | ✅ Player fit test: 500 gameplays, **5m 52s** (v1.2.0: 5m 23s; v1.0.1: 4m 56s). Roughly 8:15–8:50 on the web by the ~1.4–1.5× web/player ratio, so still short of ~9:57: don't spend the web retry on it |
| v1.2.2: Endless mode + frame-rate fix (UI art baked into textures; playtest median FPS was 57) | ✅ Player fit test: **5m 53s**. Sector 1 completion 34% (was 22%), wave-2 exits 5% (was 19%), build nudge followed ~90% of the time; but playtime flat (faster pacing shortened runs). Endless: few runs (~18) but deep (7 reached wave 20) |
| v1.2.3: denser waves (same difficulty), 1x speed per sector, softer S1 w10 / S2 w6, TRY ENDLESS + menu ENDLESS | ✅ Player fit test: 500 gameplays, **6m 47s** (best so far; v1.2.2: 5m 53s). Extra time came mostly from Endless (31 entries, 23 from the result screen; 16 runs reached wave 20) and longer runs, not more Sector 1 clears (32%, 151/478). Biggest leak is Sector 1 waves 2–4 (123 of 457 wave-1 players gone, mostly leaves: w2 36, w3 27). S1 w10 fails 20% of the players reaching it; S1 w08 8%. 2x speed picked in 18% of gameplays |
| v1.2.4: S1 waves 1–2 not densified, S1 w10 cut further, result/pause redesign (Codex), TRY ENDLESS kept on the victory screen | ✅ Player fit test: **6m 32s** (within noise of v1.2.3). Sector 1 completion 29%, w10 fails still 17% (fails land where HP runs out, after leaks over waves 8–10), wave 2–3 exits ~6–8%. About 38% of players stop before wave 6 without losing: the main remaining gap is engagement in the first 3–4 minutes, not difficulty |
| **Web fit test #2** (submitted with v1.2.3, swapped to **v1.2.5** on 2026-10-29) | ✅ Results 2026-11-06, 6096 gameplays: conversion to play **77.6%** (benchmark ~68%), average playtime **10:07** (benchmark ~9:57; test #1 7:32), CTR from categories **2.73%** (test #1 2.40%). ❌ **Declined 2026-11-26** after the manual review: "We recently raised the bar for new releases, and Neon Wasteland is too far from it for us to continue testing this game. You're free to publish it wherever you like." No detailed feedback per game. Game Events: Sector 1 cleared 43% (test #1 22%), 13% of S1 starters finish the campaign, ~1,700 Endless runs; a quarter of players still leave before S1 wave 4 without losing (same as test #1). |
| v1.2.5: supply drops (early-game hook for the quiet exits in waves 2–5) | ✅ Player fit test: 500 gameplays, **7m 10s** (best so far; v1.2.3: 6m 47s). It was 6m 39s at 461 gameplays: the longest sessions report last. Roughly 10:00–10:45 on the web by the ~1.4–1.5× ratio. Next web retry candidate if web fit test #2 (v1.2.3) fails. Still to check from the CSVs: wave 2–5 exits vs v1.2.3, the `supply` events, and that `wave / s1-w02` shows in the funnel |
| **v1.2.0** for the **last** web fit test retry: Sector 1 rebalance, Workshop + challenges, Sector 4 with two new enemies | ⏳ Built (`release/neon-wasteland-v1.2.0.zip`). Next: upload and request the final web fit test. Compare: S1 completion (was 22%), S1 w08 fails (was 33%), average playtime (was 7:32, target ~10:00) |
| Final review | ❌ Declined 2026-11-26 (see web fit test #2 above) |
| **CrazyGames** | ⏳ **Submitted 2026-11-26** (v1.2.5, `npm run package:crazygames`: no Poki SDK or branding, ads off for Basic Launch, so no Revive). Category Strategy, tag Tower Defense. Covers and gameplay videos in `release/crazygames-assets/` (not in git). Next: CrazyGames' manual QA, then Basic Launch; Basic Launch scores playtime, Day 1 retention, conversion and CTR. Details and Full Launch to-dos in [CRAZYGAMES.md](CRAZYGAMES.md) |
| CrazyGames **Full Launch** | ✅ **Released 2026-12-30** as Neon Grid: <https://www.crazygames.com/game/neon-grid-fiq>. On release day the live build, covers and description still said "Neon Wasteland". Their 2026-12-04 review: "Full Launch changes required" (Basic Launch passed). Done, unreleased: ads on, no midgame before 60 s of play or beside a Revive offer, saves through the SDK Data module (select "Progress Save" when submitting). Second review (2026-12-16): first-time players straight into Sector 1 with wave 1 waiting for START, bigger text, PLAY no longer opens the Endless picker. Uploaded (commit 7f30249). **2026-12-30: scheduled for release** under the title **Neon Grid** (renamed in the game too), with two minor requests, both done: no Esc in the on-screen controls, and "Click" instead of "Tap" on desktop. Next: upload `release/neon-wasteland-v1.2.5-crazygames-release/` (7f30249 plus only the rename and those two fixes). Their optional idea, more rewarded ads, is done as a once-per-run credit boost (commit 4e99782) and goes out as a follow-up update after Full Launch. Checklist in [CRAZYGAMES.md → Full Launch](CRAZYGAMES.md#full-launch) |

**Game Events (Poki dashboard → Game Events):** since v1.1.1 the game sends sector, wave, tutorial and hack events (list in [POKI_INTEGRATION.md](POKI_INTEGRATION.md#game-events-measure)). Builds before v1.1.1 only show `game / loading`. Use the wave funnel (`wave / s1-w01` …) to find the wave where players quit or fail most.

**When the playtest recordings arrive, check:**
- whether players tap a platform or START within the first 10 seconds,
- the sector and wave where each session ends, and the session length (it must stay above 3 minutes),
- any repeated taps or long pauses, which point to confusing UI.

## Backlog (prioritised)

**Next: content updates after CrazyGames Full Launch.** The plan lives in [ROADMAP.md](ROADMAP.md):
- v1.2.6, the credit boost and the Chromebook speed-up (uploaded, waiting to go live; built from the branch `release/1.2.6`, commit `5eadaf0`, without the winter look or Sector 5. Rebuild it from that branch, not from `main`);
- v1.3 "Winter Protocol" (snow and frost by date, Sector 5 "Frostline", the Plow Crawler, the limited Frostbitten reactor skin, new sector and Endless screens): **packaged as 1.3.0, not uploaded**. Still to do: a check on a real Chromebook and phone. Release by mid-January: the skin can't be earned after 15 February. Rebuild it from the commit that says 1.3.0, not from later `main`, which has the Flame Tower;
- v1.4 "Thermite" (Flame Tower in Sector 5, the wave 5 mini-boss "Rail Walker", redrawn enemies and towers, an easier Sector 4 and much faster crowded fights on phones: built, need a play test; still to do: targeting choice, undo, damage numbers per tower);
- v1.5 "Evolution" (two evolutions per tower, Hard mode, 3x speed, settings);
- v1.6 "Skybridge" (freight train, fuel tanks, Daily Run, Sector 6);
- v1.7 "Black Market" (tower mods, glitched machines).

The rest of the early-game hook is listed there under Unscheduled.

The older items below are from the Poki period; some are done or superseded.

0. **Fit-test v1.1.0 (Hacking).** Success means:
   - the test passes, with average playtime at or above the v1.0.1 baseline of **4m 56s**,
   - playtest recordings show players hacking within their first minute,
   - no single hack wipes a whole late wave, and players who never hack can still clear every sector.

1. ~~**Cut dead time between waves.**~~ Done (unreleased): the next wave starts 3 s after the field is clear, and 2x speed is remembered. The 14 s gap stays: 8 s made waves stack and the bot lost Sectors 1–2 (see BALANCING.md). Also added combo pop-ups and a "wave cleared" summary card.
2. **Make "call wave early" more visible:** a pulsing "+N credits" on the beacon and a one-time hint after wave 1.
3. **Overcharge** (a second active choice, cheap to build). An OVERCHARGE button in a tower's upgrade panel gives 5 s of double fire rate, then the tower overheats and is offline for 6 s (orange glow and smoke). Worth doing if playtests still show idle time between waves. Hacking already covers the old "active ability" idea.
4. ~~**A mini-boss mid-sector** (around wave 5) to break up the middle of each sector.~~ Done (v1.4, unreleased): the Rail Walker.
5. **Animated thumbnail** for Poki (see above).
6. **Thumbnail style:** the current one is more painterly than the in-game vector art. Regenerate it closer to the game if playtest or fit-test feedback suggests a mismatch.
7. **Mobile UI playtest:** verify the compact tower catalogue and build/upgrade drawers on physical phones. Browser touch and layout checks pass.
8. **Bundle size:** Phaser is about 340 KB gzipped of the about 380 KB zip. Only worth trimming if load times become an issue.

## Known caveats

- **Balance comes from a scripted bot, not real players.** Sector 3 is intentionally tight: the bot wins with 6–7 HP. The per-sector `difficulty` in `src/game/data/maps.ts` (1.05 / 1.4 / 1.84) is the main knob. Real players are weaker than the bot: tune Sector 1 against the weak strategies (`noup`, `pulse`). See [BALANCING.md](BALANCING.md).
- **Outside Poki** (local dev and GitHub Pages), `PokiSDK.init()` may never resolve. The game boots after a 3 s timeout, shows no ads and hides Revive. In dev the SDK is skipped unless the URL has `?poki`.
- **Test tools** are in [`tools/`](../tools/README.md): balance bot, phone-mode speed test, screenshots and a build smoke test. They run in a hidden desktop browser, so they don't replace a test on a real phone or Chromebook.
- **Phaser quirks with workarounds in place:**
  - A rotation resize bug, handled by `keepScaleInSync` in `main.ts`.
  - "Framebuffer status: Incomplete Attachment" on Poki, when the frame is briefly squeezed to a sliver. Fixed in v1.1.1 with `scale.max` 4096 and a minimum-size guard. Keep both.
  - Auto-rotate (`utils/AutoRotate.ts`) patches three Phaser internals on the game instance. Re-test portrait taps after any Phaser upgrade. Tested in emulated phones only so far; check on a real iPhone and Android before relying on it.
  - Phaser ignores keys whose default was already prevented. Use `input.keyboard.capture` in the game config, never a window-level `preventDefault`.

## Release routine

1. Make the change, then run `npm run build`.
2. Do a quick play check: `npm run dev` on desktop plus a phone-sized window.
3. Bump `version` in `package.json` and add a `CHANGELOG.md` entry.
4. `npm run package` → upload `release/neon-wasteland-v<version>.zip` to [app.poki.dev](https://app.poki.dev). Optionally drag the unzipped build into the [Poki Inspector](https://inspector.poki.dev) first.
5. Commit and push. GitHub Pages updates automatically.
