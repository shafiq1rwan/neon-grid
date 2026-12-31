# Game Design — Neon Wasteland

## Pitch

The machines broke loose after a technological collapse. You control the last automated defense network in a ruined neon city. Build turrets on abandoned defense platforms, upgrade them, and hold four city sectors (44 waves in total) against corrupted machines before they reach the energy reactor.

- **Genre:** fixed-placement tower defense (Kingdom Rush style placement, original mechanics and art)
- **Platform:** browser (Poki), desktop and mobile, mouse and touch
- **Session:** about 6–9 minutes per sector; about 30 minutes for the full campaign
- **Goal clarity:** a player should understand "build on the glowing pads, protect the reactor" within 10 seconds

## Core loop

1. Tap a glowing platform, then pick a tower.
2. The wave starts, either from the countdown or by tapping the beacon.
3. Towers fire automatically. Destroyed machines drop credits.
4. Spend credits between and during waves on new towers or upgrades.
5. Survive every wave of the sector and clear the field to win. Winning unlocks the next sector. If the reactor reaches 0 HP, you lose.

## Rules

| Rule | Value | Source |
| --- | --- | --- |
| Reactor HP | 20 | `ECONOMY.startingHp` |
| Starting credits | Per sector: 220 / 300 / 360 | `MapDef.startCredits` |
| Sell refund | 70% of total investment | `ECONOMY.sellRefund` |
| First wave countdown | 25 s, cut to 6 s once the first tower is built | `WAVE_TIMING.firstWaveCountdown`, `afterFirstTower` |
| Gap between waves | 14 s after the previous wave finishes spawning; cut to 3 s as soon as the field is clear | `WAVE_TIMING.betweenWaves`, `afterFieldClear` |
| Game speed | 1x / 2x; every sector starts at 1x (v1.2.3; it used to be remembered, which shortened sessions) | `GameScene.toggleSpeed` |
| Combo | One hack blast, missile splash or Tesla chain that destroys 3+ machines shows "xN COMBO!" (feedback only, no bonus) | `WAVE_TIMING.comboMin` |
| Wave summary | When the field is clear between waves: kills, credits earned, perfect hacks and best combo since the last summary | `GameEvents.waveCleared` |
| Early-call bonus | 2 credits per remaining countdown second | `ECONOMY.earlyCallBonusPerSecond` |
| Victory | Wave 10 fully spawned **and** no enemies left | `GameScene.update` |
| Defeat | Reactor HP reaches 0 | `GameScene.reactorHit` |

### Damage model

Damage is applied in this order:

1. **Shield** absorbs damage first. The tower's `shieldMultiplier` scales damage against shields: Tesla 2x, Laser 1.5x. Damage left over after the shield breaks carries through to health.
2. **Armor** is a flat reduction per hit: `max(dmg − armor, dmg × 0.25)`. It does not apply to *piercing* towers (Cannon, Laser) or to continuous beam ticks.
3. **Health.** At 0 the enemy dies and its reward is paid.

### Targeting

Each tower has its own target setting, chosen with the TARGET button (or `T`) and kept for the run: **First** (furthest along the path, the default), **Strongest** (most full health plus shield; ties go to the one furthest along) or **Closest** (to the tower). Cryo has no setting: it freezes everything in range. White corner marks show the selected tower's target. Towers re-evaluate every 0.15 s. The Laser keeps its lock until the target dies or leaves range, so it doesn't lose its warm-up charge.

Every targeting query (`Targeting` in `systems/TargetingSystem.ts`) skips **hacked** and **burrowed** machines. That covers tower targets, laser locks, Tesla chain jumps, missile splash, frost pulses and hack blasts. A burrowed machine also takes no damage and can't be slowed, so a shot already in flight when it digs in hits the dirt.

## Towers

Each tower has 3 levels. Every upgrade changes both the stats and the artwork (bigger weapon, more armor, more neon).

| Tower | Role | Attack | Special |
| --- | --- | --- | --- |
| **Pulse** (cyan) | Cheap starter, anti-runner | Fast homing bolts | — |
| **Cannon** (pink) | Anti-armor | Heavy shells, visible recoil | Piercing; Lv3 has twin barrels |
| **Missile** (orange) | Crowd control | Homing missiles | Splash damage, full in the inner 50% and 60% at the edge |
| **Tesla** (purple) | Shield breaker, groups | Instant chain lightning | Chains to nearby enemies with 0.85x damage per jump; 2x vs shields |
| **Laser** (green) | Sustained DPS | Continuous beam | Warm-up before damage; piercing; 1.5x vs shields |
| **Flame** (ember) | Swarms, anti-runner | Short cone of fire hitting every machine in it | Burn after leaving the fire; weak against armor; goes around the Plow Crawler's blade; thermal shock on frozen machines |
| **Cryo** (ice blue) | Crowd control / support | Frost pulse hitting everything in range | Slows machines (bosses resist part of it); frozen machines take +15% damage from every tower |

### Stats

Cost is the build cost for Lv1 and the upgrade cost for Lv2/Lv3.

| Tower | Lv | Cost | Damage | Interval (s) | Range | Extra |
| --- | --- | --- | --- | --- | --- | --- |
| Pulse | 1 | 70 | 9 | 0.34 | 135 | |
| | 2 | 75 | 15 | 0.30 | 145 | |
| | 3 | 125 | 23 | 0.24 | 160 | |
| Cannon | 1 | 110 | 46 | 1.30 | 140 | |
| | 2 | 105 | 78 | 1.20 | 150 | |
| | 3 | 175 | 128 | 1.05 | 162 | |
| Missile | 1 | 130 | 30 | 1.80 | 170 | splash 62 |
| | 2 | 125 | 50 | 1.60 | 182 | splash 72 |
| | 3 | 195 | 76 | 1.40 | 198 | splash 84 |
| Tesla | 1 | 120 | 20 | 0.95 | 125 | 3 targets, chain 90 |
| | 2 | 115 | 30 | 0.85 | 135 | 4 targets, chain 98 |
| | 3 | 185 | 44 | 0.72 | 148 | 6 targets, chain 108 |
| Laser | 1 | 150 | 52/s | beam | 150 | warm-up 0.80 s |
| | 2 | 140 | 88/s | beam | 162 | warm-up 0.65 s |
| | 3 | 220 | 140/s | beam | 178 | warm-up 0.50 s |
| Flame | 1 | 120 | 22/s | flames | 128 | burn 9/s for 2.5 s |
| | 2 | 115 | 40/s | flames | 137 | burn 17/s for 2.8 s |
| | 3 | 185 | 68/s | flames | 148 | burn 29/s for 3.2 s |
| Cryo | 1 | 125 | 10 | 1.10 | 135 | slow 40% for 2.0 s |
| | 2 | 115 | 17 | 1.00 | 148 | slow 50% for 2.3 s |
| | 3 | 180 | 28 | 0.85 | 162 | slow 60% for 2.6 s |

### Flame Tower rules

- The cone is 48° wide (`FLAME_ARC`). It starts at the nozzle on top of the tower and ends at the edge of the range circle (`Tower.reach`). Damage lands every 0.2 s, and armor is subtracted from every tick, so Juggernauts and Titans shrug most of it off.
- **Burn** ticks every 0.5 s and goes on after the machine leaves the fire. It also runs while the machine is in the fire. Several flames don't stack: the hottest burn wins.
- **Thermal shock:** the flames themselves deal +35% to a machine slowed by Cryo, on top of Cryo's own +15% (about 1.55× in total), with a burst of steam.
- Hacking a machine puts its fire out, and hacked machines never catch fire. Digging in puts a Burrower's fire out.

### Tower unlocks

Sectors 2, 3 and 5 each add a tower, introduced with a "NEW TOWER" card on the first visit and a "New:" line on sector select.

| Sector | Towers available |
| --- | --- |
| 1. Reactor Row | Pulse, Cannon, Missile, Tesla |
| 2. Twin Gates | + **Laser** |
| 3. The Long Road | + **Cryo** |
| 4. Crossfire Junction | the same six |
| 5. Frostline | + **Flame** (all seven) |

Tesla stays in Sector 1 because Shielded Specters arrive there and Tesla is their counter. The tower panel and the `1`–`7` keys (with a platform selected) only offer the sector's towers.

## Hacking (signature mechanic)

**Pitch:** "Hack the invasion": reprogram corrupted machines and send them back to blow up their own army.

### How it works (timing lock)

1. **Tap a machine** on the road while you have a charge.
   - The game drops into **bullet time** (30% world speed).
   - A **lock-on ring** closes in on the target, with a data beam streaming from the reactor.
2. **Tap again** while the closing ring is inside the bright band. A **"TAP!"** cue shows the window. That's a **PERFECT HACK**: a bigger and longer blast.
3. If you don't tap, the ring closes and the machine is **hacked normally**. Nobody gets stuck.

A hacked machine:
- turns cyan, with a glow, a signal icon and a fuse bar,
- turns around and walks **back down the road**,
- **detonates** when it touches any enemy machine.

| Rule | Value |
| --- | --- |
| Charges | Start with 1, max 3 |
| Earning charges | +1 per 28 kills; +1 at the start of every 3rd wave |
| Cost | 1 charge; **Juggernaut and Plow Crawler cost 2**; the **Titan and Rail Walker are immune** ("FIREWALL", no charge used) |
| Burrowers | Can't be tapped while underground. A lock-on pins a Burrower to the surface until it resolves, and a hacked Burrower never digs in |
| Lock-on | 0.85 s of real time (it ignores 2x speed). The PERFECT window runs from 72% of the lock until 0.12 s after it closes |
| Hacked duration | 8 s (PERFECT: 10 s), then it short-circuits harmlessly. It also never damages the reactor |
| Blast | 72 px radius. Damage = 1.25 × the machine's max HP, capped at 380 × its HP scale. Ignores armor, 2x vs shields. Full damage in the inner half, 65% at the edge |
| PERFECT | ×1.45 damage, ×1.25 radius, +2 s duration |
| Type twists | Juggernaut and Plow Crawler: ×1.3 radius. Specter: EMP blast (3x vs shields). Swarm Spawner: its swarmlings spawn already hacked. Swarmling: ×0.7 radius. Repair Drone: stops repairing |
| Credits | The hacked machine gives none; machines killed by the blast pay normally |

Towers, chain lightning, missile splash and frost all ignore hacked machines. A hacked machine walking back passes over burrowed ones without detonating. A late tap just after an auto-resolve is swallowed for 0.4 s, so it can't open a build menu by accident.

**UI:**
- **HACK pill** under the stats panel: three charge diamonds and a progress bar to the next charge. It pops when a charge is earned and shakes when a hack is denied. Tapping it shows a tip.
- **Feedback popups:** "HACKED" / "PERFECT HACK!", "NO CHARGE" / "NEEDS 2 CHARGES", "FIREWALL".
- **One-time hint** (it never blocks): a hand on the leading on-screen machine with **"Tap to hack!"**, then **"Tap again when the rings meet!"** during the first lock. It retires after the first hack, or after it has been on screen for 10 seconds without one, and never returns. Stored as `hackTipDone`.

## Enemies

Base values below. Each wave multiplies HP and shield by its `hpScale`.

| Enemy | HP | Shield | Armor | Speed (px/s) | Reward | Leak dmg | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Corrupted Drone | 60 | — | — | 64 | 5 | 1 | Armored quadcopter with twin guns |
| Rift Runner | 44 | — | — | 128 | 7 | 1 | Fast; teal trail |
| Wasteland Juggernaut | 560 | — | 5 | 34 | 30 | 3 | Tank; looks damaged below 50% HP |
| Shielded Specter | 120 | 130 | — | 58 | 18 | 2 | Purple shield bubble shatters when broken |
| Swarm Spawner | 540 | — | 2 | 38 | 36 | 3 | Releases 2 swarmlings every 4.5 s |
| Swarmling (spawned) | 22 | — | — | 82 | 2 | 1 | Starts at the spawner's position and follows the rest of the road |
| **Titan War Machine** (boss) | 2600 | — | 8 | 22 | 220 | 10 | Finale of Sectors 3, 4 and 5. A battering ram: a big red arrowhead pushed by a tracked twin-gun turret; looks damaged below 50% HP |
| **Rail Walker** (mini-boss) | 700 | — | 2 | 30 | 50 + 3 × 15 | 4 | Wave 5 of every sector. Three armor plates break off for credits; destroying it also gives 1 hack charge |
| **Repair Drone** | 150 | — | — | 42 | 20 | 2 | Sector 4. Every 3 s, each damaged machine within 105 px gets back 15% of its max HP (at most 40 × HP scale per pulse) |
| **Burrower** | 200 | — | 3 | 52 | 18 | 2 | Sector 4. Up for 4 s, then digs in for 150 px of road |
| **Plow Crawler** | 480 | — | — | 38 | 30 | 3 | Sector 5. Its blade blocks 70% of bolts, shells and arcs from the front |

Each sector also has a `difficulty` multiplier on enemy HP and shields (1.05 / 1.4 / 1.84 / 1.15 / 1.25). It was raised about 8% when hacking was added; Sector 1 was then lowered in v1.1.2 after the web fit test.

### Repair Drone (medic)

- An octagonal green hover-drone with a glowing repair cross, two fans and two welding arms. It glows brighter as its next pulse charges.
- **Pulse:** a green ring at its repair radius, plus green beams to every machine it repaired. Each repaired machine also gets a small spark.
- It never repairs itself, hacked machines or burrowed ones, and it only pulses when something in range is damaged (otherwise it waits, fully charged). Heavies repaired back above half HP lose their battle-damage look.
- It's slower than drones and a bit faster than Juggernauts, so it drifts through a pack and escorts heavies. It's fragile (no armor) and costs 1 hack charge. A hacked Repair Drone repairs nothing, and its blast takes out the pack it was healing. Splash and chains catch it in the middle of the pack.

### Burrower

- A banded digging machine with claws and a spiral steel drill for a nose.
- **Cycle:** above ground for 4 s, then it digs in (0.35 s sink animation), travels 150 px of road underground and pops back up with a burst of dirt. While burrowed it shows as a dirt mound that ploughs along the road, with a dust wake.
- **While burrowed:** untargetable and immune to everything: towers, beams, chains, splash, frost, hacks and hack blasts. Its health bar is hidden.
- It never digs in when that would leave it underground within 140 px of the end of its road, so it always surfaces before the reactor.
- The counter is placement: cover the stretches where it resurfaces, and use burst damage (Cannon, Missile) on the surfaced windows.

### Plow Crawler

- A yellow tracked crawler behind a wide, striped, spiked blade with an ice-blue edge. Its red-lit engine is exposed at the back.
- **Front block:** Pulse bolts, Cannon shells and Tesla arcs that arrive within 60° of its heading deal only 30% damage, with icy sparks off the blade instead of the white hit flash.
- **Not blocked:** Missile splash, Laser beams, Cryo frost, hack blasts, and anything from the side or behind.
- The counter is placement: towers beside a straight or after a bend fire into its side and back. Tesla arcs that jump from a machine behind it also get past the blade.
- It counts as a heavy machine: tread animation, exhaust, a damaged look below 50% HP, and a 2-charge hack. A hacked one never damages the reactor.

### Rail Walker (mini-boss)

- A goal for the first minutes: a quarter of Poki's web players left Sector 1 before wave 4 without losing. It should feel like a reward, not a wall.
- **Look:** a dark gunmetal walker with a glowing rail cannon, smaller than the Titan, with its feet on the road. Feet stay planted while the hull moves over them, and diagonal legs step together. Frost slows its steps.
- **Plates:** three brass armor plates (both shoulders and the rear). They only show progress and never block damage. One breaks at 75%, 50% and 25% HP: it pays 15 credits and stops the Walker for 0.6 s. With no plates left it moves 1.5× as fast, smokes, and shows its hot insides.
- **Reward:** 95 credits in all (3 × 15 for the plates, 50 for the kill) and 1 hack charge. A single huge hit still pays for every plate.
- **It can't be hacked** (`boss: true` in `data/enemies.ts`), and a try costs no charge.
- **Announced early:** the wave-cleared card counts down from up to 4 waves away, the wave track has taller gold marks on boss waves, and the beacon says MINI-BOSS. Its banner shows every time, not only on first sight.
- **Boss bar:** the leading boss (Rail Walker or Titan) has a health bar at the top centre: a slim box in the style of the HACK pill. It hides while a banner or wave card uses that spot.

Slow resistance: the Juggernaut and Plow Crawler ignore 25% of frost slow, the Rail Walker 40% and the Titan 50%.

## Campaign

Five sectors, played in order. Clearing a sector (any star rating) unlocks the next. First-time players go straight into Sector 1 from PLAY; after that, PLAY opens the sector select screen.

| # | Sector | Twist | Waves | Platforms | Start credits | Difficulty | Typical length |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **Reactor Row** | One winding road; tutorial; 4 towers | 10 | 10 | 220 | 1.05 | about 6 min |
| 2 | **Twin Gates** | Two entrance roads merge into one trunk; enemies alternate lanes or use a fixed one; unlocks Laser | 10 | 11 | 300 | 1.4 | about 6.5 min |
| 3 | **The Long Road** | Long three-row serpentine; unlocks Cryo; finale against the Titan boss | 12 | 12 | 360 | 1.84 | about 8.5 min |
| 4 | **Crossfire Junction** | Two roads that cross each other twice; introduces the Repair Drone and the Burrower; Titan finale with a repair escort | 12 | 12 | 500 | 1.15 | about 8–9 min |
| 5 | **Frostline** | Two roads around a rail yard that merge just before the reactor; introduces the Plow Crawler; Titan finale behind plows | 12 | 13 | 500 | 1.25 | about 8 min |

Times are at 1x speed with natural wave pacing. Wave lists for Sectors 2–5 are in `src/game/data/waves.ts` (`WAVES_SECTOR_2` to `WAVES_SECTOR_5`). New enemy types are only announced the first time they appear in the campaign.

## Waves (Sector 1)

| Wave | HP × | Enemies | Theme | Clear bonus |
| --- | --- | --- | --- | --- |
| 1 | 1.00 | 9 | Drones | 35 |
| 2 | 1.10 | 16 | Drones (faster second group) | 40 |
| 3 | 1.20 | 16 | **Rift Runners introduced** | 40 |
| 4 | 1.28 | 24 | Runner pressure | 40 |
| 5 | 1.48 | 21 | **Mini-boss: Rail Walker**, with drones and runners | 45 |
| 6 | 1.56 | 31 | **Juggernauts introduced** + swarm | 55 |
| 7 | 1.64 | 18 | **Specters introduced** (3 Specters, 1 Juggernaut) | 70 |
| 8 | 1.64 | 24 | Specters + runners + 1 Juggernaut, spread out | 75 |
| 9 | 1.86 | 29 | **Swarm Spawners introduced** | 80 |
| 10 | 1.98 | 42 | Final mixed assault | — |

Waves 1–2 use an 8 s gap (`gap` in `WaveDef`); every other wave uses `WAVE_TIMING.betweenWaves`.

**Denser waves (v1.2.3, all sectors and Endless):** `densify()` in `data/waves.ts` turns every light group (Drones, Runners, Specters, Swarmlings, Repair Drones, Burrowers; 3 or more) into 1.35× as many machines at 0.75× HP (`WAVE_TIMING.lightCountMult` / `lightHpMult`), with kill rewards × 1/1.35 so credits per wave stay the same. Spawn intervals are kept, so waves last longer. The tables list the base counts before this rule. Sector 1 wave 10 (HP × 1.86, 5 Specters) and Sector 2 wave 6 (HP × 1.65, 2 Juggernauts) were softened in v1.2.3. In v1.2.4, Sector 1 waves 1–2 are exempt from densifying (`noDensify`) and wave 10 has one Spawner and no late Juggernaut. Waves 6–10 and the sector `difficulty` (1.19 → 1.05) were lowered in v1.1.2 after the web fit test: only 22% of players cleared Sector 1, and a third of those who reached wave 8 lost there.

The clear bonus is paid as soon as a wave has finished spawning. Normal wave announcements use a compact pill. A first-enemy introduction uses a small wave label, larger enemy name and icon, and one short counter-tip with a subtle enemy-color accent. Final and boss wave labels stay red.

## Maps

### Sector 1: Reactor Row

- One winding road with 8 rounded turns. Enemies enter through a broken gate on the left and travel to the reactor on the right (about 2,500 px of road; it starts off-screen).
- 10 fixed platforms, each beside 1 to 3 road segments. The central platforms (index 1 and 5) cover the most road.
- Decoration: ruined buildings with flickering neon signs, wrecked vehicles, streetlights (some broken), rubble, pipes, tanks and barriers. All of it is baked into one background texture and kept dark so combat stays readable.

### Sector 2: Twin Gates

- Two gates on the left (north and south) feed roads that merge at the centre-left into one trunk winding to the reactor. Platforms between the gates cover both lanes.
- Scenery is placed procedurally (seeded) around the roads.

### Sector 3: The Long Road

- One long serpentine across three rows (about 3,600 px of road), with platforms between the rows covering two stretches each.
- Scenery is placed procedurally (seeded).

### Sector 4: Crossfire Junction

- Two gates on the left. The north road (lane 0) runs along the top, loops down and back up, and enters the reactor from the left. The south road (lane 1) cuts straight across that loop, so the two roads **cross twice** (box junctions at (600, 380) and (930, 380)). It then swings down and enters the reactor from below. Both roads are about 2,000 px on screen and never merge.
- Every machine uses only one road, so each tower sees about half the traffic. That's why the sector starts with 500 credits, pays bigger clear bonuses and has a low `difficulty` (1.15). The **junction platforms** (the four quadrants around each crossing, 80 px from both roads) cover both lanes and are the key spots.
- Groups without a `lane` alternate roads. Wave 4 sends its Juggernaut and Repair Drones down the north road and its drones down the south road. In wave 6 the Spawner and Repair Drones take the north road and the runners the south road. In the finale the Titan and its Repair Drones take the north road and the Juggernauts the south road.
- Six towers (all but Flame). The wave beacon sits between the two gates. Scenery is procedural (seeded). `MapDef.junctions` makes the background paint all asphalt before any markings, with a hazard-hatched box at each crossing.

### Waves (Sector 4)

| Wave | HP × | Enemies | Theme | Clear bonus |
| --- | --- | --- | --- | --- |
| 1 | 1.30 | 16 | Drones | 30 |
| 2 | 1.40 | 15 | **Repair Drones introduced** behind a drone pack | 40 |
| 3 | 1.45 | 13 | **Burrowers introduced** + runners | 60 |
| 4 | 1.45 | 19 | Juggernaut with a repair escort (north), drones (south) | 60 |
| 5 | 1.60 | 9 | **Mini-boss: Rail Walker** (north), Specters + Burrowers | 65 |
| 6 | 1.65 | 21 | Spawner + repair escort, runners, Burrowers | 80 |
| 7 | 1.80 | 12 | Juggernauts, Repair Drones, Specters | 85 |
| 8 | 1.95 | 24 | Burrowers, Juggernauts, drones | 100 |
| 9 | 2.20 | 16 | Spawners, Repair Drones, Specters, Juggernauts | 105 |
| 10 | 2.50 | 30 | Juggernaut column, Burrowers, Repair Drones, runners | 115 |
| 11 | 2.70 | 27 | Everything at once | 145 |
| 12 | 3.20 | 45 | **Finale:** Titan + 4 Repair Drones (north), 4 Juggernauts (south), 10 Burrowers, Specters, drones | — |

### Sector 5: Frostline

- Two gates on the left. The north road (lane 0) and the south road (lane 1) wind around a rail yard and merge at (880, 405) for the last stretch to the reactor. Both are about 1,880 px on screen.
- The four platforms on the tracks (`y` ≈ 405–440) sit between the roads and cover both. The three along the shared trunk see every machine, but late.
- All seven towers; unlocks the Flame Tower. Groups without a `lane` alternate roads. In wave 7 the Spawner takes the north road and the plows the south road. In the finale the plows, the Titan and its Repair Drones take the north road and the Juggernauts the south road.
- Scenery is procedural (seeded) plus railway tracks (`MapDef.rails`) and parked rail cars (`MapDef.props`). The map stays all year; its snow follows the winter season like every other sector.

### Waves (Sector 5)

| Wave | HP × | Enemies | Theme | Clear bonus |
| --- | --- | --- | --- | --- |
| 1 | 1.30 | 16 | Drones | 35 |
| 2 | 1.40 | 13 | Runners + Specters | 45 |
| 3 | 1.50 | 14 | **Plow Crawlers introduced** (one per road) + drones | 55 |
| 4 | 1.65 | 19 | Burrowers + drones | 60 |
| 5 | 1.80 | 16 | **Mini-boss: Rail Walker** behind a plow (north), Repair Drones, then runners | 70 |
| 6 | 1.95 | 22 | Juggernauts, Specters, drones | 80 |
| 7 | 2.10 | 17 | Spawner (north), plows (south), runners | 85 |
| 8 | 2.25 | 24 | Burrowers, plows, drones | 100 |
| 9 | 2.45 | 15 | Specters, Repair Drones, Juggernauts | 105 |
| 10 | 2.65 | 22 | Plow column, Spawners, runners | 120 |
| 11 | 2.80 | 21 | Juggernauts, Burrowers, plows, Specters | 145 |
| 12 | 3.10 | 36 | **Finale:** 3 plows, Titan and 3 Repair Drones (north), 3 Juggernauts (south), Specters, drones | — |

## Interface

- **HUD (top left, pinned to the screen edge):** three columns (WAVE n/total with progress markers, REACTOR HP, CREDITS).
- **Controls (top right):** fullscreen (outside Poki only), sound, speed (1x/2x), pause.
- **Wave beacon (near the road entrance):** shows the countdown ring and the early-call bonus. It always starts the next wave when tapped.
- **Wave messages (top centre, `ui/WaveBar.ts`):** one slim box in the boss bar's style. Wave start: "WAVE n OF total" with a mark per wave. New enemy or mini-boss: picture, name and tip. Wave cleared: credits, kills, and the boss countdown or best skill.
- **Boss bar (top centre):** name, MINI-BOSS or BOSS tag, and health of the leading boss. Same slim box as the HACK pill. The Rail Walker's is shorter, with an orange edge, three gold parts (one per armor plate) and a red part for its body. The Titan's is wider and all red, with quarter marks. A white piece shows the health just lost.
- **Tower panel (slides up from the bottom when a platform is tapped):** every tower the sector allows (4–7) with picture, name, cost and what it does in two words. One tap builds it. Up to six towers share one row; more go in rows of five, and past ten in rows of six. Pressing or hovering a card shows that tower's range on the map. Cards the player can't afford are dimmed and their cost turns red. ✕, a tap on the map or a second tap on the platform closes it. The map lifts when the panel would hide the platform; the fight goes on. With nothing selected there is no panel and the map has the whole screen.
- **Tower controls (same panel, for a platform with a tower):** picture, name and level, TARGET, UPGRADE (what the next level adds, and its cost), SELL with the refund, and ✕ to close. At the top level UPGRADE shows the final stats instead. The map shows the current range and, faintly, the next level's range.
- **Sector select:** the chosen sector's real map fills the screen, with its briefing on the left (twist, stars, what's new, challenges) and a big PLAY. The next unfinished sector is chosen on arrival, so carrying on is one tap. A row of tiles below picks another sector or Endless. Locked sectors can be looked at but not played. The Endless tile turns the whole screen violet to choose an Endless map (best wave per map, progress to the milestone stars, PLAY ENDLESS); its last tile, Campaign, goes back. Keyboard: left / right arrows and Enter.
- **Main menu:** a live fight on Sector 1's road fills the right side (`systems/MenuBattle.ts`: the real towers and machines, silent, nothing reaches the reactor). Title, progress, PLAY, WORKSHOP and ENDLESS stand on the left, lined up with sector select. Sound and help (?) are icon buttons in the top right corner. How to Play has four picture cards: build, upgrade, hack, start early.
- **Pause, win and lose windows** share one design (`ui/StatusWindow.ts`): the player's reactor, in their skin, in an eight-sided frame on top of a HUD-style panel. Cyan outline for pause, gold for a win or a new Endless best, red with a dark, cracked reactor for a loss.
- **Pause:** one filled cyan Resume button, three stats (wave, reactor HP, best rating) and icon buttons for Sound, Challenges, Restart and Menu. Endless shows the best wave and has no Challenges button. P / Esc resumes; restart keeps the overlay locked while its ad break resolves.
- **Result:** the outcome, campaign stars on a win (or a bar with one block per wave on a loss), one line for what was earned, three key stats, and one primary action: NEXT SECTOR on victory, RETRY on defeat, or PLAY ENDLESS after the last sector. A newly earned reactor skin is shown in the frame and named under the stars. Menu, Details and Workshop (gold when there are stars to spend) are icon buttons. Run details holds all five stats, challenge rewards, REPLAY SECTOR and TRY ENDLESS. Available rewarded REVIVE remains beside an equal-size RETRY with a video icon and explicit ad label.

### Tutorial (first run, Sector 1 only; never blocks)

Playtests showed players want to start immediately, so the tutorial is hints only: a bouncing hand pointer, a tap ripple and 2–3 big words. It doesn't pause anything and has no text boxes, buttons or Skip. First-time players (no runs saved) skip the main menu: the game opens straight into Sector 1.

1. Hand on a platform: **"Tap to build"**.
2. Hand on the Pulse card: **"Pick a tower"**. If the menu is closed without building, it goes back to step 1.
3. Hand on the beacon: **"Start the wave!"**

The hints disappear (and the tutorial counts as done) as soon as wave 1 starts, from the beacon or the Space key. The beacon always works. While the tutorial runs, wave 1 never starts by itself: the beacon shows "tap to begin" with no countdown (a CrazyGames request). Without the tutorial, wave 1 starts at most 6 seconds after the first tower is built.

### Supply drops (v1.2.5)

After some waves (once they finish spawning) a sealed supply crate (`rendering/CrateRenderer.ts`) falls onto empty ground and waits about 12 s. Tapping it opens the lid and pays 30 + 8 × wave credits; every third collected pod gives a hack charge instead (if not full). Schedule (`dropsAfterWave` in `systems/SupplySystem.ts`): Sector 1 after waves 1, 3, 5, 7, 9; Sectors 2–4 every 3rd wave; Endless every 4th wave. Landing spots are precomputed per map on a 40 px grid, at least road half-width + 46 px from every road, 72 px from platforms, 130 px from the reactor and 100 px from the beacon, outside the HUD. Purpose: give players something to do between waves (the fit tests showed quiet exits in waves 2–5). The balance bot never taps pods, so bot results are unchanged; real players get a small boost.

### Build nudge (until Sector 1 is cleared; never blocks)

The v1.2.0 player fit test showed most players stop building after one or two towers: they leave during wave 2 (19% of players reaching it) or get overrun at waves 4 and 8. `ui/BuildNudge.ts` points at the next useful action with the same hand and big words:

- **"Build a tower!" / "Build another tower!"** on the empty platform that covers the most road, when the player can afford the cheapest tower.
- **"Upgrade a tower!"** on the cheapest affordable upgrade, once every platform is used.

It waits 4 s after the opportunity appears (so players can act on their own), stays up at most 8 s, then keeps quiet for 20 s if ignored. It hides during the tutorial, the hack hint, a hack lock, pause, game over and while a build/upgrade drawer is open. It only runs for players who haven't cleared Sector 1 yet. Game Events: `nudge / build|upgrade` with `shown` and `followed`.

## Scoring and progression

- **Stars on victory:** rated on reactor HP *lost*: 3 stars for at most 2 lost, 2 for at most 10, otherwise 1 (with the base 20 HP this is the old 18 / 10 thresholds; Reactor Plating adds a cushion without moving them). Best stars are saved per sector (up to 12 in total).
- **Unlocks:** a sector unlocks once the previous one is cleared.
- **Saved:** stars per sector, completed challenges, Workshop upgrades, reactor skins owned and in use, best wave reached, total wins, mute and speed settings, tutorial completion.

### Reactor skins (v1.3)

Cosmetic only; data in `data/skins.ts`. The picker (the Reactor Skin socket in the Workshop) appears once there is a choice: a skin owned, or one that can be earned now.

| Skin | How to get it |
| --- | --- |
| Standard | Always owned |
| Frostbitten (limited, "Winter 2026/27") | Clear Sector 5 in the campaign between 1 December 2026 and 15 February 2027 (player's local date). Kept for good; can't be earned later, not even next winter |

An earned skin goes on straight away. Whatever the skin, the reactor's glow turns red when hit or below 30% HP.

### Workshop (v1.2.0)

Stars are also a currency. Stars earned = sector stars (up to 15) + completed challenges (up to 10), so 25 in total. They are spent in the **Workshop** (`WorkshopScene`, data in `data/perks.ts`) on permanent upgrades. The loop it supports: lose → upgrade → retry.

| Perk | Levels (cost in stars) | Effect per level |
| --- | --- | --- |
| Bigger Budget | 3 (1, 2, 3) | +25 starting credits |
| Wave Bounty | 2 (1, 2) | +25% wave clear bonus |
| Salvage Crew | 2 (1, 2) | Sell refund +10% (70% → 80% → 90%) |
| Spare Charge | 1 (2) | Start with 2 hack charges instead of 1 |
| Reactor Plating | 2 (2, 3) | +2 reactor HP |

Everything costs 19 stars, so players who complete nearly everything can buy it all. The screen shows the player's reactor with each upgrade plugged into it; it opens on the first upgrade they can afford. RESET (two taps, hidden until something is bought) refunds every star. The WORKSHOP button appears on the menu, sector select and result screens once the player has earned a star; from a result screen the Workshop offers RETRY SECTOR N. Balance numbers in BALANCING.md are measured **without** perks; perks only make things easier.

### Endless mode (unreleased)

Unlocks once Sector 1 is cleared. It is reached from the **Endless** tile on sector select (or the menu's ENDLESS button): pick any cleared sector's map, and waves never stop. It exists for playtime: engaged players can keep going long after a campaign sector would end.

- **Waves** come from `data/endless.ts` (deterministic per map + wave number). Enemies join the pool as waves climb: Drones 1, Runners 3, Juggernauts 5, Specters 7, Spawners 9, Repair Drones 12, Burrowers 14, Plow Crawlers 16. Every 10th wave is a **boss wave** with Titans (one per 10 waves) and, from wave 20, a Repair Drone escort. Halfway between, in waves 5, 15, 25…, comes the **Rail Walker** (one, plus one more per 20 waves). HP scale: 1 + 0.13·(n−1) + 0.0035·(n−1)². Clear bonus 30 + 4n (max 120). 12 s between waves (and the usual 3 s once the field is clear).
- **Per-map difficulty** (map geometry differs): Sector 1 map 1.0, Sector 2 1.1, Sector 3 1.6, Sector 4 1.3, Sector 5 1.3. Start credits: at least 400.
- **Rewards:** best wave per map is saved and shown (sector select's Endless side, menu). One Workshop star each when the best run on any map reaches waves **10, 20 and 30** (3 stars, so 28 stars in total with sectors and challenges). Workshop perks apply in Endless too.
- **Result screen:** "NEW BEST!" or "RUN OVER", wave reached, best wave and kills, and a line for new milestone stars. Run details holds the time and the milestone breakdown. RETRY restarts Endless on the same map; the Workshop offers RETRY ENDLESS.
- **Ads:** as everywhere: a commercial break when a run starts or restarts, the opt-in revive after a loss and the opt-in credit boost; no forced ad mid-run. No tutorial, challenges or build nudge in Endless.

### Challenges (v1.2.0)

Each sector has two optional challenges (`data/challenges.ts`), each worth one Workshop star, once. The pause menu's Challenges view shows their current progress and whether victory is required.

| Sector | Challenges |
| --- | --- |
| 1 | Hack 3 machines · Call 3 waves early |
| 2 | Get a x4 combo · Win without selling a tower *(win)* |
| 3 | Win with 9 towers or fewer *(win)* · Land 4 perfect hacks |
| 4 | Get a x6 combo · Call 5 waves early |
| 5 | Land 6 perfect hacks · Win without selling a tower *(win)* |

Skill challenges (hacks, perfect hacks, combos, early calls) count even when the run is lost, so first-time players who lose Sector 1 still earn stars to spend. *(win)* challenges need a victory. "Calling early" means starting a wave from the beacon or Space while the next-wave countdown is running (not before wave 1).
- **Victory screen:** NEXT SECTOR (with a commercial break), REPLAY or MENU. Clearing the last sector (Sector 5) shows CAMPAIGN COMPLETE.
- **Revive after defeat:** once per run, an optional rewarded ad gives +10 reactor HP and clears the field.
- **Credit boost:** once per run, after a wave has finished spawning, a gold button with a video icon offers 100 + 10 × wave credits for an optional rewarded ad. The world is frozen while the ad plays. Campaign and Endless.

## Art direction

- **Style:** 2.5D top-down neon cyberpunk, roughly 70% dark metal and 30% neon accents.
- **Palette:** background `#0B1020`, metal `#19243A`, raised surfaces `#28364F`, cyan `#00E5FF`, pink `#FF3DAE`, orange `#FF9B32`, purple `#A78BFA`, green `#4DFF88`, enemy red `#FF526F`.
- **Tower anatomy:** seen from above and bolted to the middle of the platform: a turntable held by four clamps that grow into armor with each level, a gun with armor in the tower's color, a thin neon outline, an illuminated core and a drop shadow. One to three lights on the platform's front edge show the level. Three towers stand tall: Tesla is a coil mast with a floating orb between two horns, Cryo is a large ice crystal floating between steel claws, and Flame is a glass tank of glowing fuel with a turning spray nozzle on top; the pump on each side works slowly while it waits and fast while it fires, and pushes drops of gas up the hoses.

**Winter look.** From 1 December to 15 February the city is under snow (purely cosmetic). Snow is moonlit blue-grey, not white, and stays off the asphalt, so machines and neon remain the brightest things on screen.

## Audio

All sound effects are synthesized with Web Audio: placement, upgrade, sell, the shot for each tower type, explosion, tesla crackle, laser charge and fire, kill, shield break, reactor hit, wave start, UI click, victory and defeat.

Each sound is rate-limited and the total number of simultaneous sounds is capped. Audio starts only after the first user interaction and is suspended during ads and while the tab is hidden.
