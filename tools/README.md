# Test tools

Scripts that play and measure the real game in a hidden browser. They are not part of the game build. They need Edge or Chrome installed (`npm install` brings `playwright-core`, which downloads no browser).

Start `npm run dev` first and leave it running. In a second terminal:

| Command | What it does |
| --- | --- |
| `node tools/simbot.mjs 3 mixed,rand 4` | Balance bot. The first number is the sector **counted from 0** (3 = Sector 4). Prints the reactor HP left per run, or `L8` for a loss in wave 8. Add `endless` at the end for Endless |
| `node tools/perf.mjs 90 900` | Speed of a fight with 90 enemies in phone mode: draw calls (`draws`), texture uploads and frame time in ms. Add `profile` to see which functions cost most |
| `node tools/screens.mjs` | Pictures of the menu, sector select, unlock card, tower panel and tower controls |
| `node tools/towers.mjs` | One picture with all towers at every level |
| `node tools/smoke.mjs` | Loads a **production build** and counts page errors; see the top of the file |

Pictures go to `output/mockups/tools/` (git-ignored). More options are listed at the top of each script.

If the dev server uses another port, set `PORT`. To choose the browser, set `BROWSER` to `msedge` or `chrome`. In PowerShell: `$env:PORT = '5181'; node tools/perf.mjs`.

**Numbers to compare with (2026-12-30):** 90 enemies take about 48 draw calls per frame. Sector results are in [BALANCING.md](../docs/BALANCING.md). `perf.mjs` doesn't measure the GPU, so it can't replace a test on a real phone or Chromebook.
