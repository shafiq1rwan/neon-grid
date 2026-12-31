# Roadmap

The content plan after CrazyGames Full Launch. Drafted 2026-12-16 (dates revised 2026-12-30), while the Full Launch build (commit `7f30249`) is under review. Nothing here ships until that build is approved; don't change the reviewed build.

**Why these updates:**
- Players asked for more: *"add more bosses and levels … Idea for new turret: Flaming ballista"* (Poki web fit test comment, 2026-11).
- A quarter of web players left before Sector 1 wave 4 **without losing**, so some new content should show up early: the wave 5 mini-boss and the tower evolutions do that.
- 13% of Sector 1 starters finish all four sectors and then move to Endless (about 1,700 Endless runs in 6,096 plays). They need reasons to replay, not only more maps.
- It's winter, and a neon city under snow fits the theme without a reskin.
- Players love collecting, and owning things others don't have, to show off. The game's own hook for that is hacking: "hack to collect".

## Principles

- **Winter, not Christmas.** The season look runs by date from about 1 Dec to 15 Feb, so a mid-January release still gets about a month of it. Christmas 2026 was missed, so holiday-only touches (gift caches) wait for next December.
- **Gameplay weather stays out of the campaign.** Campaign balance is tuned with the bot (see [BALANCING.md](BALANCING.md)). Weather that changes stats goes into Endless, where variety matters more than exact tuning.
- **One balance risk per update.** A new tower, a boss and an item economy each change balance, so they ship in separate updates, each followed by a balance-bot run.
- **Data, not code paths.** New maps, enemies and towers go in `src/game/data/` (see [ARCHITECTURE.md](ARCHITECTURE.md), "how to add towers, enemies and maps").
- **Ads keep the current rules.** Opt-in rewarded ads only (CLAUDE.md), and never a forced ad during combat.
- **Mini-games feed the main game.** They are short, hacking-themed and optional. They reward stars, cores or cosmetics, never interrupt a wave and are never required to progress.
- **Collectibles are cosmetic and earned.** Nothing collected makes a tower stronger, and nothing rare can be bought or watched for directly. Rarity comes from drop rates and time limits; there is no server, so there's no trading and no "only 100 exist".

## Timeline

| Update | Target | Contents | Status |
|---|---|---|---|
| **v1.2.6** | A few days after the 2026-12-30 release, once launch numbers look stable | Rewarded credit boost, faster on Chromebooks | ✅ Uploaded to CrazyGames, waiting to go live |
| **v1.3 "Winter Protocol"** | Mid-January 2027 | Snow and frost by date, Sector 5 "Frostline" with the Plow Crawler, an Endless map for it, the limited *Frostbitten* reactor skin, new sector and Endless screens | 📦 Packaged as 1.3.0, not uploaded. Left: check on a real Chromebook and phone |
| **v1.4 "Thermite"** | February | Flame Tower (unlocks in Sector 5 "Frostline"), wave 5 mini-boss, targeting choice, undo a tower, damage numbers per tower | 🔨 Flame Tower, mini-boss, redrawn enemies and towers, and the phone speed-up built 2026-12-30 (need a play test); the rest not started |
| **v1.5 "Evolution"** | March | Two evolutions for each of the 7 towers, Hard mode, 3x speed, settings; Spring and Summer looks | Planned |
| **v1.6 "Skybridge"** | April | Freight train and fuel tanks, old turrets to hack, Daily Run, Sector 6 "Skybridge" | Planned |
| **v1.7 "Black Market"** | May | Tower mods, glitched machines; Halloween look | Planned |
| **Later** | Not dated | Frost Drone, Glacier Core boss, usable items, Endless weather, Hack Trials, the Archive collection, Daily Decrypt | Kept, see below |

Reordered 2026-12-30: after launch the game's main gap is content that players meet early and can replay. Update names after v1.3 are working titles.

To check with CrazyGames before v1.3:

- Do updates go through QA again, and how long does it take? The winter look ends about 15 Feb, so every day in QA shortens the season.
- Can the listing carry a winter tag for the season?

To check before the Archive (Later): may a game offer an image to save or share (the collection card), or only to save?

## Season calendar

Each season's look switches on by itself, by the player's local date, every year (`utils/Season.ts`). Several seasons ship inside one planned update, so no upload or review is needed just to change season.

| Season | Dates | Look | Ships in |
|---|---|---|---|
| Winter | 1 Dec – 15 Feb | Snow and frost | v1.3 (built) |
| Spring | 20 Mar – 30 Apr | Neon cherry blossom petals | v1.5 |
| Summer | 1 Jul – 31 Aug | Heat haze, orange sunset light | v1.5 |
| Halloween | 15 Oct – 2 Nov | Fog, purple and orange neon | v1.7 |

Dates other than winter's are proposals. If v1.5 goes live after 20 March, Spring starts late in its first year.

- **By date, not by place:** everyone gets the same season at the same time, so the southern hemisphere sees snow in its summer.
- **Leave gaps** between seasons so each one feels special.
- **Test before uploading:** force each season with `?season=<name>` in a dev build; a bug would otherwise stay hidden until its date.
- **Tell CrazyGames** in the update note: "Includes seasonal visuals that turn on automatically by date."
- **Device clocks can be changed.** That is harmless for looks, and accepted for limited cosmetics such as the Frostbitten skin.
- **Winter deadline:** if Frostline runs late, upload the winter look by itself first, because it ends on 15 February.

## v1.2.6: credit boost

Already built, on the branch `release/1.2.6` (with the Chromebook speed-up, without the v1.3 content). An opt-in rewarded ad for 100 + 10 × wave credits:

- It shows in the lull after a wave finishes spawning, at most once per run (`AD_BOOST` in config.ts).
- Upload it as an update once Full Launch is approved. Update note: "Added an optional rewarded ad between waves that gives bonus credits, once per run. Improved performance on Chromebooks and other low-end devices."

## v1.3 "Winter Protocol"

**Season look (cosmetic, by date)**: ✅ built 2026-12-30, except the optional wind sound. Still to do: check the frame rate on a real phone.

- **Snow:** falling snow over the battlefield. Use a pooled particle layer or a baked, scrolling snow texture, never per-frame `Graphics` fills (see the performance rules in CLAUDE.md). It must be light enough for phones.
- **Frost:** frosted road edges, a frost rim on the reactor and platforms, and steam from vents, baked into the background in `BootScene` like the rest of the art.
- **Menu:** a frosted title. Optional: a quiet wind sound in the synth audio.
- **Gift caches (not in v1.3, next December):** supply pods look like glowing gift caches from about 1 Dec to 6 Jan.
- A single season helper (e.g. `utils/Season.ts`) decides what is active by date, and a debug override makes it testable at any time.

**Sector 5 "Frostline"**: ✅ built 2026-12-30

- A frozen rail yard: two roads that merge before the reactor. It stays in the campaign after winter (the snow goes, the map stays).
- Waves 1–12, unlocked by clearing Sector 4.
- It unlocks no new tower. The Flame Tower joins it in v1.4.
- Endless gets a Frostline map too.

**New enemy: Plow Crawler**: ✅ built 2026-12-30 (Missile splash and Lasers ignore the blade)

- A heavy machine with a front shield: damage from the front is heavily reduced, damage from the side or behind is full.
- It rewards towers placed late along the road and gives Missile splash and Laser pierce a new job.
- Hacking skips it like every machine (`Targeting` already does). A hacked Plow Crawler must never damage the reactor.

**Frostbitten reactor skin (limited, the first collectible)**: ✅ built 2026-12-30 (`data/skins.ts`, `rendering/ReactorRenderer.ts`, the Reactor Skin socket in the Workshop)

- Earned by clearing Frostline while the winter season is active. Once the season ends (about 15 Feb), it can't be earned any more, and the item shows "Winter 2026/27" on it.
- It plants the "limited, I was there" idea before the full collection (the Archive, Later). Next winter brings a different skin.
- **Minimal plumbing, reused by the Archive:**
  - a saved list of owned cosmetics in `SaveData`, which goes through Progress Save so it follows the CrazyGames account;
  - an equipped reactor skin;
  - a reactor texture variant, baked the first time it is shown;
  - a way to equip it, e.g. a small toggle in the Workshop.

**Done when:**
- The balance bot clears Sector 5 with the weak strategies within the target HP band (BALANCING.md). *Partly met: Pulse-only wins with 2–5 HP, but never upgrading loses on wave 10, in line with the general design targets.*
- The season switches on and off by date, and the Frostbitten skin can only be earned while it is on.
- Phones hold their frame rate with snow on.
- GAME_DESIGN.md has the new stat tables.

## v1.4 "Thermite"

**Flame Tower (new tower, unlocked in Sector 5 "Frostline")**: ✅ built 2026-12-30

- This is the player's flaming ballista, reskinned for the neon/AI world. (Earlier drafts called it the Thermite Launcher.) It unlocks in Frostline: fire against ice, and the Plow Crawler's blade can't stop it.
- **A short cone of fire** that hits every machine inside it. It has to stand close to the road.
- **Burn:** machines keep burning for a few seconds after they leave the flames. No other tower deals damage over time.
- **Good against** swarms, Drones and Runners. **Weak against** big armored machines.
- **Thermal shock:** extra damage to machines slowed by Cryo.
- **Flames go around the Plow Crawler's blade.**
- Burn never ticks on hacked machines, and nothing allocates per frame.

**Wave 5 mini-boss, the Rail Walker:** ✅ built 2026-12-30. A visible goal in the first minutes, with a reward: armor plates that break off for credits, then a hack charge. It answers the quiet exits in Sector 1 waves 2–4, so the game counts down to it from wave 1. It also comes in Endless waves 5, 15, 25…

**Also built 2026-12-30:** all enemies and towers redrawn in one style, new shot effects and tower sounds, a speed-up for crowded fights on phones, and an easier middle of Sector 4.

**Controls and feedback** (next up after the play test)

- **Targeting choice** per tower: first, strongest or closest. ✅ built 2026-12-31, together with the new tower panel that replaced the build and upgrade windows.
- **Undo a tower:** full refund for a few seconds after building.
- **Damage numbers per tower** in the tower panel, and the best tower on the results screen.

**Done when:**
- The bot clears Sector 5 with the Flame Tower in the tower set, and it is neither ignored nor the only answer.
- Burn never ticks on hacked machines.
- The mini-boss doesn't raise the loss rate of the weak bot strategies in Sector 1.

## v1.5 "Evolution"

**Tower evolutions:** at max level a tower takes one of two paths, which changes how it plays and looks.

| Tower | Path A | Path B |
|---|---|---|
| Pulse | Gatling: very high fire rate | Splitter: shots split to nearby machines |
| Cannon | Railgun: long range, pierces a line | Mortar: splash |
| Missile | Cluster: many small missiles | Hunter: seeks the strongest machine |
| Tesla | Storm: longer chains | Stun Coil: brief stuns |
| Laser | Melter: damage grows on one target | Prism: splits the beam |
| Cryo | Blizzard: a constant slow field | Shatter: frozen machines burst when killed |
| Flamethrower | Inferno: longer, wider flames | Napalm: leaves the road burning |

**Hard mode** per sector, for extra stars. **3x speed** after clearing a sector. **Settings:** volume slider and a screen-shake switch.

## v1.6 "Skybridge"

- **Freight train** on Frostline's rails: crosses now and then and crushes what is on the track.
- **Fuel tanks** beside the road: shoot or burn them for a blast (a natural partner for the Flamethrower).
- **Old turrets** on the map that the player can hack back to life.
- **Daily Run:** one Endless map and rule set per day, generated from the date, so no server is needed.
- **Sector 6 "Skybridge".**

## v1.7 "Black Market"

**Tower mods:** one slot per tower. Bosses and supply pods offer a choice of 1 of 3 (range, fire rate, bonus credits, burn).

**Glitched machines**

- Now and then a machine spawns *glitched*: shimmering, colour-shifted, with its own sound. Start at about 1 in 150.
- **Hack it before it dies** to capture its **core**. Shoot it down instead and the core is lost.
- This gives players a reason to watch the road instead of only running at 2x.
- **Rarer variants:**
  - **Gold** (about 1 in 1,000);
  - **boss cores**, only possible on Titan and Glacier Core waves.
- **Design checks:**
  - a glitched machine has the same stats as a normal one;
  - hacking it follows the usual rules (a hacked machine never damages the reactor);
  - the spawn roll must not allocate in hot loops.

## Later (kept, not dated)

### Glacier

**Frost Drone (new enemy)**

- When it is destroyed near a tower, it chills that tower for a few seconds (lower fire rate).
- It punishes clumping all towers in one spot.

**Glacier Core (boss, Sector 5 finale)**

- A slow fortress. Halfway along the road it drops an ice wall that blocks shots until destroyed.

### Arsenal

**Usable items**

- **How they're found:** supply pods, some wave-clear rewards and the rewarded ad can give an item instead of credits.
- **Storage:** up to 3 items, used from a small HUD bar next to the HACK pill.
- **EMP Burst:** stuns every machine on screen for 3 s.
- **Repair Kit:** +3 reactor HP (not above max).
- **Overclock:** every tower fires 2× for 8 s.
- **Ads:** a rewarded option ("watch an ad, get an EMP") replaces CrazyGames' "wipe out all enemies" idea fairly. The player earns or chooses it; it is never a mid-fight ad offer.
- **Open questions:**
  - Do items carry over between runs (saved), or only within a run? Saved items are a stronger reason to return, which matters for Day 1 retention.
  - Should they be campaign-only, or also usable in Endless?

**Weather forecasts (Endless only)**

Each Endless run rolls a forecast shown before wave 1:

- **Blizzard:** machines 15% slower, tower range 10% shorter.
- **Ion storm:** Tesla chains one extra target.
- **Fog:** machines are hidden until they come within a short distance.
- **Clear:** no change.

**Mini-game: Hack Trials**

- A 60-second score-attack mode that is pure hacking: machines rush along a short road, and the player chains as many Perfect Hacks as possible.
- Its score is a combo-based personal best, shown on the menu. Reaching a few score thresholds (e.g. 20 / 40 / 60) earns a Workshop star each, once.
- **Why now:** it is almost free to build, because it reuses `HackSystem`, the enemy art and a map. It also trains players on the signature mechanic.
- An entry on the menu next to Endless, unlocked with Endless (after Sector 1). No ads inside the 60 seconds; a midgame only on Play / Retry as usual.

### Archive (collectibles)

Players love collecting and owning things others don't have. Here, collecting runs through **hacking**, the mechanic only this game has: "hack to collect". Everything is cosmetic (see Principles).

Glitched machines come first, in v1.7; the Archive gives their cores a home.

**The Archive (collection screen)**

- A display case with one slot per machine type × variant. Captured cores glow; missing ones show as dark silhouettes.
- **Rarity tiers:** Common, Rare, Glitched, Gold, Seasonal.
- A completion percentage on the main menu ("Archive 34%").

**Cosmetics unlocked by cores**

- **Tower skins** (e.g. a holographic Tesla, a gold-plated Cannon), **reactor skins** and **beacon trails**.
- They show on the battlefield, so they appear in screenshots and gameplay videos people post.
- Each one is baked in `BootScene` as a texture variant, like the rest of the art. Only equipped skins need to exist on a phone, so bake lazily if memory becomes a concern.

**Seasonal collectibles**

- Each season adds a few cores and skins that can only be earned while it runs, dated on the item (e.g. "Winter 2026/27"). The v1.3 Frostbitten skin is the first.

**Collection card (show-off)**

- One button makes a neon "ID card" image: the player's CrazyGames username (SDK user module), rarest cores, Archive percentage and best Endless wave.
- The player can save it, or share it if CrazyGames allows (to check, see Timeline).
- Using the username here would turn the submission form's "Uses CrazyGames username & avatar" from N/A into Yes.

**Mini-game: Daily Decrypt**

- A 30–60 second puzzle each day: rotate circuit tiles to route power from the source to the core.
- **Same puzzle for everyone that day:** generated from the date as a seed, so no server is needed.
- **Streak counter:** the reward is a guaranteed core or a Workshop star, with a bonus on longer streaks (e.g. day 3 and day 7). A missed day resets the streak.
- **Why:** a reason to come back tomorrow, which should help **Day 1 retention**, one of the metrics CrazyGames scores. Compare the dashboard before and after release.
- **Rules:**
  - every daily puzzle must be solvable (verify the generator with a solver over many seeds);
  - the date comes from the player's clock, so a changed clock can repeat a day; that's acceptable for a cosmetic reward;
  - the streak and the last day solved go in `SaveData` (Progress Save).

**Rewarded ads**

- Optional: a **scanner** that makes the next glitched machine more likely for one run.
- The rare items themselves are never directly for an ad.

**Saving**

- Cores, skins and the equipped choice go in `SaveData` through Progress Save, so the collection follows the player's account across devices.

**Done when:**
- Glitched machines appear at the intended rates, measured with the balance bot over many runs.
- The Archive, equipped skins and the collection card work at 800×450.
- Phones hold their frame rate with skins on.

## Unscheduled

- **Early-game hook** (the wave 5 goal is now in v1.4): quicker first 3 waves (about 32% of web players pick 2x), an Endless teaser. A quarter of Poki web players left before Sector 1 wave 4 without losing. Do it sooner if CrazyGames' conversion stays low.
- **Overcharge:** see the STATUS.md backlog.
- **More bosses** for Sectors 1–4, once the Glacier Core proves the boss framework.
- **Mini-game: Breach Run.** After a boss wave, an optional 20-second arcade bonus: steer a data packet through the machine's firewall, dodging lasers, for bonus credits or a core. A reward, never a requirement; skipping costs nothing.
- **Mini-game: Core Salvage.** A quick memory/match game in the Archive: flip panels to find matching circuit pairs and earn duplicate cores, which can be traded in for a missing skin. Gives duplicate cores a use, so it only makes sense after the Archive.
