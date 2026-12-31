import Phaser from 'phaser';
import { AD_BOOST, COLORS, DEPTH, ECONOMY, GAME_HEIGHT, GAME_WIDTH, SCENES, WAVE_TIMING } from '../config';
import { isTank } from '../data/enemies';
import { MAPS, type MapDef } from '../data/maps';
import { densify } from '../data/waves';
import { challengeMet, challengesFor, emptyRunStats, needsWin, type RunStats } from '../data/challenges';
import { perkEffects } from '../data/perks';
import { earnSkin, equippedSkin, skinRewardFor, type SkinDef } from '../data/skins';
import { ENDLESS, endlessDifficulty, endlessStarsFor, endlessWave } from '../data/endless';
import { TOWERS, type TowerType } from '../data/towers';
import type { Tower } from '../entities/Tower';
import { sfx } from '../audio/SoundSystem';
import { platform } from '../platform';
import { Effects } from '../rendering/EffectsRenderer';
import type { SignInfo } from '../rendering/EnvironmentRenderer';
import { REACTOR_ORIGIN_Y, reactorLook } from '../rendering/ReactorRenderer';
import { PLATFORM_RADIUS, ensureMapBackground, placeViewBackground, steamVents } from '../rendering/EnvironmentRenderer';
import { EconomySystem } from '../systems/EconomySystem';
import { EnemySystem } from '../systems/EnemySystem';
import { HackSystem, type HackOutcome } from '../systems/HackSystem';
import { TARGET_MODES } from '../systems/TargetingSystem';
import { ProjectileSystem } from '../systems/ProjectileSystem';
import { TowerSystem } from '../systems/TowerSystem';
import { WaveSystem } from '../systems/WaveSystem';
import { Snowfall } from '../systems/SnowSystem';
import { SupplySystem, dropsAfterWave, type SupplyReward } from '../systems/SupplySystem';
import { PathData } from '../utils/MathUtils';
import { storage } from '../utils/Storage';
import { IS_WINTER } from '../utils/Season';
import { centerCamera, fitField, type FieldExtent } from '../utils/View';

export type Selection = { kind: 'none' } | { kind: 'platform'; index: number } | { kind: 'tower'; index: number };

export interface ChallengeResult {
  text: string;
  met: boolean;
  /** Completed for the first time in this run (awards a star). */
  isNew: boolean;
}

export interface ResultData {
  victory: boolean;
  wave: number;
  totalWaves: number;
  hp: number;
  maxHp: number;
  /** Endless run: wave reached, best on this map, stars newly earned. */
  endless?: { reached: number; best: number; newBest: boolean; newStars: number };
  /** The sector's challenges (graded on victory). */
  challenges: ChallengeResult[];
  kills: number;
  earned: number;
  time: number;
  stars: number;
  canRevive: boolean;
  /** Campaign sector that was played. */
  mapIndex: number;
  /** Limited reactor skin earned by this win. */
  newSkin?: SkinDef;
}

/** Events emitted on `GameScene.events` for the UI layer. */
export const GameEvents = {
  selection: 'nwd-selection',
  towerBuilt: 'nwd-tower-built',
  waveStart: 'nwd-wave-start',
  waveBonus: 'nwd-wave-bonus',
  paused: 'nwd-paused',
  resumed: 'nwd-resumed',
  gameOver: 'nwd-game-over',
  hackCharge: 'nwd-hack-charge',
  hackDenied: 'nwd-hack-denied',
  hackLock: 'nwd-hack-lock',
  hacked: 'nwd-hacked',
  /** (x, y): a kill paid credits; the UI flies a coin to the counter. */
  coins: 'nwd-coins',
  /** (count, x, y): one blast / splash / chain destroyed several machines. */
  combo: 'nwd-combo',
  /** (WaveSummary): the field is clear after a wave. */
  waveCleared: 'nwd-wave-cleared',
} as const;

export interface WaveSummary {
  /** 1-based number of the wave just cleared. */
  wave: number;
  kills: number;
  earned: number;
  perfectHacks: number;
  bestCombo: number;
  /** The wave's boss was destroyed (not leaked). */
  bossDown: boolean;
  /** Waves until the next boss (1 = the next wave), or 0 when none is near. */
  bossIn: number;
}

export class GameScene extends Phaser.Scene {
  /** Current campaign sector (set in create; kept in the registry for restarts). */
  map!: MapDef;
  mapIndex = 0;
  paths!: PathData[];
  effects!: Effects;
  enemies!: EnemySystem;
  projectiles!: ProjectileSystem;
  towers!: TowerSystem;
  waves!: WaveSystem;
  economy!: EconomySystem;
  hack!: HackSystem;
  supply!: SupplySystem;

  hp = 0;
  speed: 1 | 2 = 1;
  over = false;
  victory = false;
  isPaused = false;
  revived = false;
  playTime = 0;
  selection: Selection = { kind: 'none' };
  /** Tower picked in the bar and waiting for a platform. */
  armed: TowerType | null = null;
  /** Rewarded credit boosts taken this run, and whether one's ad is playing. */
  boostsUsed = 0;
  boostPending = false;

  private hints: Phaser.GameObjects.Image[] = [];
  /** Rings on the free platforms while a tower waits to be placed. */
  private placeRings: Phaser.GameObjects.Image[] = [];
  private platformZones: Phaser.GameObjects.Zone[] = [];
  /** Marks the machine the selected tower aims at. */
  private aimMark!: Phaser.GameObjects.Image;
  private rangeGfx!: Phaser.GameObjects.Graphics;
  private selectRing!: Phaser.GameObjects.Image;
  private reactorRing!: Phaser.GameObjects.Image;
  private reactorCore!: Phaser.GameObjects.Image;
  private reactorGlow!: Phaser.GameObjects.Image;
  private snowfall: Snowfall | null = null;
  /** Healthy glow colour of the equipped reactor skin. */
  private reactorLight: number = COLORS.cyan;
  private reactorFlash = 0;
  /** Quick kills in a row (rising ding) and real time since the last kill. */
  private streak = 0;
  private sinceKill = 99;
  private lastKillX = 0;
  private lastKillY = 0;
  /** Real seconds of frozen world (impact) and of slow motion (last kill of a wave). */
  private hitStop = 0;
  private slowMo = 0;
  /** Running totals for the "wave cleared" summary (reset after each summary). */
  private waveStats = { kills: 0, earned: 0, perfectHacks: 0, bestCombo: 0, bossDown: false, cleared: -1 };
  /** Whole-run stats for the sector challenges. */
  runStats: RunStats = emptyRunStats();
  /** Reactor HP at the start (20 plus Workshop plating). */
  maxHp: number = ECONOMY.startingHp;
  /** Endless mode (generated waves, no last wave) instead of the campaign sector. */
  endless = false;
  /** Enemy HP multiplier for this run (sector difficulty, or the Endless map value). */
  private difficulty = 1;
  /** Workshop wave-bonus multiplier for this run. */
  private bountyMult = 1;
  /** Poki Game Events: the sector attempt is open until complete/fail is sent. */
  private attemptOpen = false;
  /** 1-based wave last reported as started (0 = none yet). */
  private measuredWave = 0;
  private elapsed = 0;
  /** Last time scale pushed to tweens/particles (speed × bullet time). */
  private fxScale = 1;

  constructor() {
    super(SCENES.game);
  }

  create(data?: { mapIndex?: number; endless?: boolean }): void {
    // Scene instances are reused on restart, so reset all state here.
    const fromRegistry = this.registry.get('mapIndex') as number | undefined;
    this.mapIndex = Phaser.Math.Clamp(data?.mapIndex ?? fromRegistry ?? 0, 0, MAPS.length - 1);
    this.registry.set('mapIndex', this.mapIndex);
    // a restart (no data) keeps the mode; any explicit start chooses it
    this.endless = data ? (data.endless ?? false) : ((this.registry.get('endless') as boolean | undefined) ?? false);
    this.registry.set('endless', this.endless);
    this.map = MAPS[this.mapIndex];
    this.difficulty = this.endless ? endlessDifficulty(this.mapIndex) : this.map.difficulty;
    // Workshop perks are read once per run
    const perks = perkEffects();
    this.maxHp = ECONOMY.startingHp + perks.bonusHp;
    this.hp = this.maxHp;
    this.bountyMult = perks.bountyMult;
    this.runStats = emptyRunStats();
    // every sector starts at 1x (a remembered 2x halved playtime for its users)
    this.speed = 1;
    this.waveStats = { kills: 0, earned: 0, perfectHacks: 0, bestCombo: 0, bossDown: false, cleared: -1 };
    this.over = false;
    this.victory = false;
    this.isPaused = false;
    this.revived = false;
    this.boostsUsed = 0;
    this.boostPending = false;
    this.playTime = 0;
    this.elapsed = 0;
    this.reactorFlash = 0;
    this.streak = 0;
    this.sinceKill = 99;
    this.hitStop = 0;
    this.slowMo = 0;
    this.attemptOpen = true;
    this.measuredWave = 0;
    this.selection = { kind: 'none' };
    this.hints = [];
    this.placeRings = [];
    this.platformZones = [];
    this.armed = null;
    this.tweens.timeScale = 1;

    this.paths = this.map.paths.map((lane) => new PathData(lane, this.map.cornerRadius));
    const signs = ensureMapBackground(this, this.map, this.paths);
    let background: Phaser.GameObjects.Image | null = null;
    const extent = this.fieldExtent();
    centerCamera(this, () => {
      background = placeViewBackground(this, background, this.map, DEPTH.BG);
      this.sizePlatformZones();
    }, (view) => fitField(extent, view));
    this.createAmbience(signs);
    this.createReactor();
    this.snowfall = IS_WINTER ? new Snowfall(this, DEPTH.WEATHER) : null;
    if (IS_WINTER) this.createSteam();

    this.effects = new Effects(this);
    const startCredits = this.endless ? Math.max(this.map.startCredits, ENDLESS.startCredits) : this.map.startCredits;
    this.economy = new EconomySystem(startCredits + perks.bonusCredits);
    this.enemies = new EnemySystem(this, this.paths, this.map.roadWidth, this.effects, {
      onKilled: (e) => {
        this.hack.onKill();
        const reward = Math.max(1, Math.round(e.def.reward * e.rewardMult));
        this.economy.earn(reward);
        this.effects.popup(e.x, e.y - 14, `+${reward}`);
        this.events.emit(GameEvents.coins, e.x, e.y - 14);
        // kill streak: quick kills ring higher and higher
        this.streak = this.sinceKill < 0.7 ? this.streak + 1 : 0;
        this.sinceKill = 0;
        this.lastKillX = e.x;
        this.lastKillY = e.y;
        if (this.streak > 0) sfx.streakDing(this.streak);
        if (e.def.boss) {
          this.waveStats.bossDown = true;
          this.impact(0.11);
        } else if (isTank(e.def.type)) this.impact(0.06);
        if (e.def.plates) this.lootBoss(e.x, e.y);
      },
      onPlate: (e, credits) => {
        this.economy.earn(credits);
        this.effects.popup(e.x + 26, e.y - 30 - e.plates * 16, `+${credits}`);
        for (let i = 0; i < 2; i++) this.events.emit(GameEvents.coins, e.x + (i * 2 - 1) * 12, e.y - 14);
      },
      onEscaped: (e) => this.reactorHit(e.def.leakDamage),
      onCombo: (count, x, y) => {
        this.waveStats.bestCombo = Math.max(this.waveStats.bestCombo, count);
        this.runStats.bestCombo = Math.max(this.runStats.bestCombo, count);
        this.events.emit(GameEvents.combo, count, x, y);
        if (count >= 5) this.impact(0.07);
      },
    });
    this.hack = new HackSystem(this, this.enemies, this.effects, this.map.reactor, {
      onCharge: (n) => this.events.emit(GameEvents.hackCharge, n),
      onDenied: (reason) => this.events.emit(GameEvents.hackDenied, reason),
      onLockStart: () => {
        this.deselect();
        this.events.emit(GameEvents.hackLock);
      },
      onHacked: (outcome: HackOutcome) => {
        platform.measure('hack', outcome, 'used');
        this.runStats.hacks++;
        if (outcome === 'perfect') {
          this.impact(0.08);
          this.waveStats.perfectHacks++;
          this.runStats.perfectHacks++;
        }
        this.events.emit(GameEvents.hacked, outcome);
      },
    });
    this.hack.charges = perks.startCharges;
    this.fxScale = 1;
    this.projectiles = new ProjectileSystem(this, this.enemies, this.effects);
    this.towers = new TowerSystem(this, this.map.platforms, this.enemies, this.projectiles, this.effects);
    this.supply = new SupplySystem(this, this.map, this.paths, this.effects, {
      collect: (x, y) => this.collectSupply(x, y),
    });
    this.waves = new WaveSystem({
      spawn: (type, hpScale, lane, rewardMult) => {
        this.enemies.spawn(type, hpScale * this.difficulty, lane).rewardMult = rewardMult;
      },
      waveStarted: (index) => {
        this.hack.onWaveStart(index);
        if (this.endless) {
          // unbounded waves: only milestones every 5 waves
          this.measuredWave = index + 1;
          if (this.measuredWave % 5 === 0) {
            platform.measure('endless-reach', `w${String(this.measuredWave).padStart(3, '0')}`, 'reached');
          }
        } else {
          // a wave counts as survived once the next one starts
          if (this.measuredWave > 0) platform.measure('wave', this.waveId(this.measuredWave), 'complete');
          this.measuredWave = index + 1;
          platform.measure('wave', this.waveId(this.measuredWave), 'start');
        }
        sfx.play(this.waves.bossAt(index) ? 'boss' : 'waveStart');
        this.events.emit(GameEvents.waveStart, index);
      },
      waveSpawned: (index, def) => {
        if (dropsAfterWave(this.mapIndex, this.endless, index)) this.supply.drop();
        if (def.clearBonus > 0) {
          const bonus = Math.round(def.clearBonus * this.bountyMult);
          this.economy.earn(bonus);
          this.events.emit(GameEvents.waveBonus, bonus);
        }
      },
    }, this.endless ? [] : this.map.waves.map(densify), this.paths.length,
    this.endless ? (i: number) => densify(endlessWave(this.mapIndex, i + 1)) : null);

    this.rangeGfx = this.add.graphics().setDepth(DEPTH.RANGE);
    this.selectRing = this.add
      .image(0, 0, 'fx_ring')
      .setDepth(DEPTH.PLATFORM_HINT + 1)
      .setTint(COLORS.cyan)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
    this.tweens.add({
      targets: this.selectRing,
      alpha: { from: 0.5, to: 1 },
      duration: 500,
      yoyo: true,
      repeat: -1,
    });

    this.aimMark = this.add.image(0, 0, 'fx_aim').setDepth(DEPTH.BARS + 1).setVisible(false);

    this.createPlatforms();
    this.setupInput();

    const onHidden = () => {
      if (!this.over && !this.isPaused) this.pauseGame();
    };
    this.game.events.on(Phaser.Core.Events.HIDDEN, onHidden);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.HIDDEN, onHidden);
      this.enemies.destroy();
      this.supply.clear();
      this.projectiles.clear();
      this.towers.clear();
      this.effects.destroy();
      this.input.keyboard?.removeAllListeners();
      // a defeat that offered a revive is only final once the player leaves
      if (this.over && !this.victory) this.measureFail();
    });

    storage.update({ plays: storage.data.plays + 1 });
    this.scene.stop(SCENES.result);
    this.scene.launch(SCENES.ui);
    platform.measure(this.endless ? 'endless' : 'level', this.sectorId, 'start');
    platform.gameplayStart();
  }

  /** Rows of the battlefield that must stay visible above the tower bar. */
  private fieldExtent(): FieldExtent {
    const { paths, platforms, roadWidth, reactor } = this.map;
    const roads = paths.flat().map((p) => Phaser.Math.Clamp(p.y, 0, GAME_HEIGHT));
    const spots = platforms.map((p) => p.y);
    return {
      roadTop: Math.min(...roads) - roadWidth / 2,
      platformTop: Math.min(...spots) - 34,
      bottom: Math.max(Math.max(...roads) + roadWidth / 2 + 8, Math.max(...spots) + 32, reactor.y + 56),
    };
  }

  /** Battlefield position in overlay (UI scene) coordinates. Pass `out` in per-frame code. */
  toScreen(x: number, y: number, out: { x: number; y: number } = { x: 0, y: 0 }): { x: number; y: number } {
    const cam = this.cameras.main;
    out.x = (GAME_WIDTH - this.scale.width) / 2 + cam.width / 2 + (x - cam.scrollX - cam.width / 2) * cam.zoom;
    out.y = (GAME_HEIGHT - this.scale.height) / 2 + cam.height / 2 + (y - cam.scrollY - cam.height / 2) * cam.zoom;
    return out;
  }

  /** Poki Game Events ids, e.g. "sector-2" and "s2-w07" (padded so they sort). */
  private get sectorId(): string {
    return `sector-${this.mapIndex + 1}`;
  }

  private waveId(wave: number): string {
    return `s${this.mapIndex + 1}-w${String(wave).padStart(2, '0')}`;
  }

  private measureFail(): void {
    if (!this.attemptOpen) return;
    this.attemptOpen = false;
    if (this.endless) {
      platform.measure('endless', this.sectorId, 'fail');
      return;
    }
    if (this.measuredWave > 0) platform.measure('wave', this.waveId(this.measuredWave), 'fail');
    platform.measure('level', this.sectorId, 'fail');
  }

  /* ---------------------------------------------------------------- */
  /* Setup                                                             */
  /* ---------------------------------------------------------------- */

  private createAmbience(signs: SignInfo[]): void {
    for (const s of signs) {
      const glow = this.add
        .image(s.x, s.y, 'fx_glow')
        .setDepth(DEPTH.AMBIENT)
        .setTint(s.color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDisplaySize(s.w * 2.2, s.h * 4)
        .setAlpha(0.35);
      // irregular neon flicker
      const flicker = () => {
        if (!glow.active) return;
        const off = Math.random() < 0.25;
        glow.setAlpha(off ? 0.08 : 0.3 + Math.random() * 0.15);
        this.time.delayedCall(off ? 60 + Math.random() * 90 : 400 + Math.random() * 2600, flicker);
      };
      flicker();
    }
  }

  /** Winter: warm air rising from a few rooftop units and the reactor's side vents. */
  private createSteam(): void {
    const r = this.map.reactor;
    const roofs = steamVents(this, this.map).filter((v) => v.x > 0 && v.x < GAME_WIDTH && v.y > 0 && v.y < GAME_HEIGHT);
    const step = Math.max(1, Math.ceil(roofs.length / 5));
    const points = roofs.filter((_, i) => i % step === 0);
    points.push({ x: r.x - 45, y: r.y - 4 }, { x: r.x + 45, y: r.y - 4 });
    for (const p of points) {
      for (let k = 0; k < 2; k++) {
        const puff = this.add.image(p.x, p.y, 'fx_smoke').setDepth(DEPTH.REACTOR + 0.4).setTint(0xc4d8f4).setAlpha(0);
        this.tweens.add({
          targets: puff,
          x: { from: p.x, to: p.x - 12 },
          y: { from: p.y, to: p.y - 34 },
          scale: { from: 0.35, to: 1.25 },
          alpha: { from: 0.3, to: 0 },
          duration: 2600,
          delay: k * 1300 + Math.random() * 900,
          repeat: -1,
        });
      }
    }
  }

  private createReactor(): void {
    const r = this.map.reactor;
    const look = reactorLook(this, equippedSkin().id);
    this.reactorLight = look.light;
    this.reactorGlow = this.add
      .image(r.x, r.y - 6, 'fx_glow')
      .setDepth(DEPTH.REACTOR)
      .setTint(look.light)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(3.2)
      .setAlpha(0.35);
    this.add.image(r.x, r.y, look.base).setOrigin(0.5, REACTOR_ORIGIN_Y).setDepth(DEPTH.REACTOR + 0.1);
    this.reactorRing = this.add
      .image(r.x, r.y - 6, look.ring)
      .setDepth(DEPTH.REACTOR + 0.2)
      .setScale(0.8, 0.64)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.reactorCore = this.add
      .image(r.x, r.y - 8, look.core)
      .setDepth(DEPTH.REACTOR + 0.3)
      .setBlendMode(Phaser.BlendModes.ADD);
  }

  private createPlatforms(): void {
    this.map.platforms.forEach((p, i) => {
      const hint = this.add
        .image(p.x, p.y - 2, 'plat_hint')
        .setDepth(DEPTH.PLATFORM_HINT)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.6);
      this.tweens.add({
        targets: hint,
        alpha: { from: 0.25, to: 0.75 },
        scale: { from: 0.92, to: 1.04 },
        duration: 900 + i * 37,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.hints.push(hint);
      this.placeRings.push(this.add.image(p.x, p.y, 'fx_ring').setScale(0.82, 0.66)
        .setDepth(DEPTH.PLATFORM_HINT + 1).setBlendMode(Phaser.BlendModes.ADD).setVisible(false));
      const zone = this.add.zone(p.x, p.y - 4, 1, 1).setInteractive({ useHandCursor: true });
      this.platformZones.push(zone);
      zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
        // machines on the road win over the platform under them; any tap resolves a lock
        if (!this.over && this.hack.tap(p.worldX, p.worldY)) return;
        this.tapPlatform(i);
      });
    });
    this.sizePlatformZones();
  }

  /** Tap areas keep their size on screen when the map is drawn smaller. */
  private sizePlatformZones(): void {
    const k = 1 / this.cameras.main.zoom;
    for (const zone of this.platformZones) zone.setSize(PLATFORM_RADIUS * 2.4 * k, PLATFORM_RADIUS * 2.2 * k);
  }

  private setupInput(): void {
    this.input.on(
      Phaser.Input.Events.POINTER_DOWN,
      (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
        if (over.length > 0) return;
        if (!this.over && this.hack.tap(p.worldX, p.worldY)) return;
        this.deselect();
      },
    );
    const kb = this.input.keyboard;
    if (!kb) return;
    kb.on('keydown', (ev: KeyboardEvent) => {
      if (this.over || platform.isAdPlaying) return;
      switch (ev.code) {
        case 'Space':
          this.callNextWave();
          break;
        case 'KeyP':
        case 'Escape':
          ev.stopPropagation();
          if (ev.repeat) break;
          if ((this.selection.kind !== 'none' || this.armed) && ev.code === 'Escape') this.deselect();
          else this.pauseGame();
          break;
        case 'KeyF':
          this.toggleSpeed();
          break;
        case 'KeyU':
          this.upgradeSelected();
          break;
        case 'KeyT':
          this.cycleTargeting();
          break;
        case 'KeyS':
          this.sellSelected();
          break;
        case 'Digit1':
        case 'Digit2':
        case 'Digit3':
        case 'Digit4':
        case 'Digit5':
        case 'Digit6':
        case 'Digit7': {
          // number keys follow the order of the sector's tower bar
          const type = this.map.towers[Number(ev.code.slice(5)) - 1];
          if (type) this.pickTower(type);
          break;
        }
        default:
          break;
      }
    });
  }

  /* ---------------------------------------------------------------- */
  /* Player actions (called by the UI scene)                           */
  /* ---------------------------------------------------------------- */

  tapPlatform(index: number): void {
    if (this.over) return;
    if (this.armed && !this.towers.at(index)) {
      // a tower is waiting for a platform: this one
      const type = this.armed;
      this.selection = { kind: 'platform', index };
      if (!this.buildTower(type)) this.selection = { kind: 'none' };
      return;
    }
    this.armed = null;
    const current = this.selection;
    if (current.kind !== 'none' && current.index === index) {
      this.deselect();
      return;
    }
    sfx.play('click');
    const tower = this.towers.at(index);
    this.selection = tower ? { kind: 'tower', index } : { kind: 'platform', index };
    this.updateSelectionVisuals();
    this.events.emit(GameEvents.selection, this.selection);
  }

  deselect(): void {
    if (this.selection.kind === 'none' && !this.armed) return;
    this.selection = { kind: 'none' };
    this.armed = null;
    this.updateSelectionVisuals();
    this.events.emit(GameEvents.selection, this.selection);
  }

  selectedTower(): Tower | null {
    return this.selection.kind === 'tower' ? this.towers.at(this.selection.index) : null;
  }

  /**
   * A tower was picked in the bar: build it on the selected platform, or hold
   * it and light up the free platforms. Picking it again puts it back.
   */
  pickTower(type: TowerType): void {
    if (this.over || this.isPaused || this.boostPending || !this.map.towers.includes(type)) return;
    if (this.selection.kind === 'platform') {
      this.buildTower(type);
      return;
    }
    const again = this.armed === type;
    this.deselect();
    if (again) return;
    if (this.economy.credits < TOWERS[type].levels[0].cost) {
      sfx.play('error');
      return;
    }
    sfx.play('click');
    this.armed = type;
    this.updateSelectionVisuals();
  }

  /** The selected tower aims by the next rule: first, strongest, closest. */
  cycleTargeting(): void {
    const tower = this.selectedTower();
    if (!tower || this.over || tower.def.attack === 'frost') return;
    tower.targeting = TARGET_MODES[(TARGET_MODES.indexOf(tower.targeting) + 1) % TARGET_MODES.length];
    // aim again at once; a beam would otherwise hold on to its old target
    tower.target = null;
    tower.retarget = 0;
    sfx.play('click');
  }

  buildTower(type: TowerType): boolean {
    if (this.over || this.selection.kind !== 'platform' || !this.map.towers.includes(type)) return false;
    const index = this.selection.index;
    if (this.towers.at(index)) return false;
    const cost = TOWERS[type].levels[0].cost;
    if (!this.economy.spend(cost)) {
      sfx.play('error');
      return false;
    }
    this.towers.build(index, type);
    this.runStats.peakTowers = Math.max(this.runStats.peakTowers, this.towers.count);
    this.hints[index].setVisible(false);
    this.effects.popup(this.map.platforms[index].x, this.map.platforms[index].y - 30, `-${cost}`, 0xff9b32);
    this.deselect();
    // players want action: once the first tower is down, wave 1 comes quickly
    const w = this.waves;
    if (w.state === 'prewave' && w.index < 0 && w.countdown > WAVE_TIMING.afterFirstTower) {
      w.countdown = WAVE_TIMING.afterFirstTower;
    }
    this.events.emit(GameEvents.towerBuilt, type);
    return true;
  }

  upgradeSelected(): boolean {
    const tower = this.selectedTower();
    if (!tower || this.over) return false;
    const next = tower.nextStats;
    if (!next) return false;
    if (!this.economy.spend(next.cost)) {
      sfx.play('error');
      return false;
    }
    this.towers.upgrade(tower);
    this.updateSelectionVisuals();
    this.events.emit(GameEvents.selection, this.selection);
    return true;
  }

  sellSelected(): boolean {
    const tower = this.selectedTower();
    if (!tower || this.over) return false;
    const refund = this.towers.sell(tower);
    this.runStats.sold++;
    this.economy.earn(refund);
    this.effects.popup(tower.x, tower.y - 30, `+${refund}`);
    this.hints[tower.platformIndex].setVisible(true);
    this.deselect();
    return true;
  }

  callNextWave(): void {
    if (this.over || !this.waves.canCallNext) return;
    // calling before wave 1 doesn't count as "early" for the challenges
    if (this.waves.state === 'waiting') this.runStats.earlyCalls++;
    const bonus = this.waves.callNext();
    if (bonus > 0) {
      this.economy.earn(bonus);
      const b = this.map.waveButton;
      this.effects.popup(b.x, b.y - 40, `+${bonus} early`);
      sfx.play('coin');
    }
  }

  toggleSpeed(): void {
    this.speed = this.speed === 1 ? 2 : 1;
    if (this.speed === 2) platform.measure('speed', '2x', 'selected');
    this.fxScale = this.speed * this.hack.warp;
    this.tweens.timeScale = this.fxScale;
    this.effects.setTimeScale(this.fxScale);
  }

  pauseGame(): void {
    if (this.isPaused || this.over) return;
    this.isPaused = true;
    this.scene.pause();
    platform.gameplayStop();
    this.events.emit(GameEvents.paused);
  }

  resumeGame(): void {
    if (!this.isPaused) return;
    this.isPaused = false;
    this.scene.resume();
    platform.gameplayStart();
    this.events.emit(GameEvents.resumed);
  }

  /** Credits the rewarded boost pays right now. */
  get boostAmount(): number {
    return AD_BOOST.base + AD_BOOST.perWave * this.waves.displayNumber;
  }

  /**
   * The opt-in "watch an ad for credits" offer: once a wave has finished
   * spawning (a lull, not the opening rush), once per run.
   */
  get boostOffered(): boolean {
    return !this.over && !this.isPaused && !this.boostPending && this.boostsUsed < AD_BOOST.perRun
      && this.waves.state === 'waiting' && !this.hack.locking && platform.rewardedAvailable;
  }

  /** Play the rewarded ad with the world frozen; credits only if it finished. */
  async claimBoost(): Promise<boolean> {
    if (!this.boostOffered) return false;
    this.boostPending = true;
    this.deselect();
    this.scene.pause();
    const ok = await platform.rewardedBreak();
    this.boostPending = false;
    if (!this.sys.isActive() && !this.sys.isPaused()) return false; // the scene was left meanwhile
    // the tab may have been hidden during the ad, which opens the pause menu: leave it paused then
    if (!this.isPaused) {
      this.scene.resume();
      platform.gameplayStart();
    }
    if (!ok) return false;
    this.boostsUsed++;
    const amount = this.boostAmount;
    this.economy.earn(amount);
    sfx.play('coin');
    const { x, y } = this.map.reactor;
    this.effects.popup(x, y - 60, `+${amount}`);
    for (let i = 0; i < 6; i++) this.events.emit(GameEvents.coins, x + (i - 2.5) * 16, y - 40);
    return true;
  }

  /** Rewarded continue after defeat: restore some HP and clear the field. */
  revive(): void {
    if (!this.over || this.victory || this.revived) return;
    this.revived = true;
    this.over = false;
    this.hp = 10;
    this.enemies.clear(true);
    this.projectiles.clear();
    this.effects.ring(this.map.reactor.x, this.map.reactor.y, 140, COLORS.cyan, 700);
    this.scene.resume();
    this.isPaused = false;
    platform.gameplayStart();
  }

  /* ---------------------------------------------------------------- */
  /* Simulation                                                        */
  /* ---------------------------------------------------------------- */

  update(_time: number, delta: number): void {
    const real = Math.min(delta, 50) / 1000;
    // the hack lock runs on real time; the world drops into bullet time while it does
    if (!this.over) this.hack.update(real);
    this.sinceKill += real;
    this.effects.watchLoad(delta / 1000);
    // a short slow motion after the last kill of a wave
    if (this.slowMo > 0) this.slowMo -= real;
    const scale = this.speed * this.hack.warp * (this.slowMo > 0 ? 0.3 : 1);
    if (Math.abs(scale - this.fxScale) > 0.01) {
      this.fxScale = scale;
      this.tweens.timeScale = scale;
      this.effects.setTimeScale(scale);
    }
    // hit-stop: the world freezes for a few frames on big impacts
    let dt = real * scale;
    if (this.hitStop > 0) {
      this.hitStop -= real;
      dt = 0;
    }
    this.elapsed += dt;
    this.effects.beginFrame(dt);
    this.animateReactor(dt);
    this.snowfall?.update(dt);
    if (this.over) return;

    this.playTime += real;
    this.waves.update(dt);
    this.enemies.update(dt);
    this.towers.update(dt);
    this.projectiles.update(dt);
    this.supply.update(dt);
    this.updateAimMark();
    this.checkFieldClear();

    if (this.waves.state === 'complete' && this.enemies.count === 0) this.endGame(true);
  }

  /** Corner marks on the selected tower's target. */
  private updateAimMark(): void {
    const tower = this.selectedTower();
    const e = tower && tower.def.attack !== 'frost' ? tower.target : null;
    const show = !!e && e.alive;
    this.aimMark.setVisible(show);
    if (show) this.aimMark.setPosition(e.x, e.y).setScale((e.def.radius + 11) / 40);
    if (this.armed) for (const ring of this.placeRings) ring.setAlpha(this.selectRing.alpha);
  }

  /** Freeze the world for a moment so a big hit lands. */
  private impact(seconds: number): void {
    this.hitStop = Math.max(this.hitStop, seconds);
  }

  /** The mini-boss is down: a shower of coins and a hack charge. */
  private lootBoss(x: number, y: number): void {
    for (let i = 0; i < 4; i++) this.events.emit(GameEvents.coins, x + (i - 1.5) * 18, y - 10 - (i % 2) * 12);
    this.effects.ring(x, y, 120, COLORS.gold, 620);
    this.effects.burst(x, y, COLORS.gold, 26);
    if (this.hack.grantCharge()) this.effects.popup(x, y - 44, '+1 HACK', 0x7ff6ff);
  }

  /** Supply pod tapped: every third pod brings a hack charge (if not full), the rest pay credits. */
  private collectSupply(x: number, y: number): SupplyReward {
    if (this.supply.collected % 3 === 2 && this.hack.grantCharge()) {
      this.effects.popup(x, y - 30, '+1 HACK', 0x7ff6ff);
      return { kind: 'hack' };
    }
    const amount = 30 + 8 * this.waves.displayNumber;
    this.economy.earn(amount);
    this.effects.popup(x, y - 30, `+${amount}`);
    for (let i = 0; i < 3; i++) this.events.emit(GameEvents.coins, x + (i - 1) * 14, y - 10);
    return { kind: 'credits', amount };
  }

  /** Between waves with the field clear: summarise the wave and bring the next one in quickly. */
  private checkFieldClear(): void {
    const w = this.waves;
    if (w.state !== 'waiting' || this.enemies.count > 0) return;
    if (w.countdown > WAVE_TIMING.afterFieldClear) w.countdown = WAVE_TIMING.afterFieldClear;
    if (this.waveStats.cleared === w.index) return;
    // the last machine of the wave just went down: brief slow motion and a bigger burst
    if (this.sinceKill < 0.3) {
      this.slowMo = 0.55;
      this.effects.ring(this.lastKillX, this.lastKillY, 90, COLORS.cyan, 500);
      this.effects.burst(this.lastKillX, this.lastKillY, COLORS.cyan, 16);
    }
    const s = this.waveStats;
    const summary: WaveSummary = {
      wave: w.index + 1,
      kills: this.enemies.kills - s.kills,
      earned: this.economy.earned - s.earned,
      perfectHacks: s.perfectHacks,
      bestCombo: s.bestCombo,
      bossDown: s.bossDown,
      bossIn: this.wavesToBoss(w.index),
    };
    this.waveStats = { kills: this.enemies.kills, earned: this.economy.earned, perfectHacks: 0, bestCombo: 0, bossDown: false, cleared: w.index };
    this.events.emit(GameEvents.waveCleared, summary);
  }

  /** Waves from `index` to the next boss, if it is at most 4 away. */
  private wavesToBoss(index: number): number {
    for (let n = 1; n <= 4; n++) if (this.waves.bossAt(index + n)) return n;
    return 0;
  }

  private animateReactor(dt: number): void {
    const t = this.elapsed;
    this.reactorRing.rotation += dt * 0.8;
    this.reactorFlash = Math.max(0, this.reactorFlash - dt * 2.5);
    const health = Math.min(1, this.hp / this.maxHp);
    const pulse = 0.5 + 0.5 * Math.sin(t * (3 + (1 - health) * 6));
    this.reactorCore.setScale(0.9 + pulse * 0.15 + this.reactorFlash * 0.4);
    this.reactorGlow.setAlpha(0.25 + pulse * 0.15 + this.reactorFlash * 0.4);
    const tint = this.reactorFlash > 0.05 || health < 0.3 ? COLORS.red : this.reactorLight;
    this.reactorGlow.setTint(tint);
    this.reactorCore.setTint(this.reactorFlash > 0.05 ? 0xff9aa8 : 0xffffff);
  }

  private reactorHit(damage: number): void {
    if (this.over) return;
    this.hp = Math.max(0, this.hp - damage);
    this.reactorFlash = 1;
    const r = this.map.reactor;
    this.effects.ring(r.x, r.y, 80, COLORS.red, 400);
    this.effects.burst(r.x, r.y, COLORS.red, 10);
    this.effects.popup(r.x, r.y - 50, `-${damage} HP`, 0xff526f);
    this.cameras.main.shake(140, 0.0035);
    sfx.play('leak');
    if (this.hp <= 0) this.endGame(false);
  }

  private endGame(victory: boolean): void {
    this.hack.cancel();
    this.supply.clear();
    this.hack.update(1);
    if (this.over) return;
    this.over = true;
    this.victory = victory;
    this.deselect();
    platform.gameplayStop();
    const r = this.map.reactor;
    // stars rate HP lost, so Workshop plating adds a cushion without moving the thresholds
    const lost = this.maxHp - this.hp;
    const stars = victory ? (lost <= 2 ? 3 : lost <= 10 ? 2 : 1) : 0;
    // endless runs only end in defeat: record the best wave and milestone stars
    let endlessResult: ResultData['endless'];
    if (this.endless) {
      const reached = this.waves.displayNumber;
      const starsBefore = storage.endlessStars;
      const newBest = storage.recordEndless(this.mapIndex, reached);
      endlessResult = {
        reached,
        best: storage.endlessBestFor(this.mapIndex),
        newBest,
        newStars: storage.endlessStars - starsBefore,
      };
    }
    const challenges: ChallengeResult[] = this.endless ? this.endlessMilestoneRows(endlessResult!) : challengesFor(this.mapIndex).map((c) => {
      const met = (victory || !needsWin(c)) && challengeMet(c, this.runStats);
      const isNew = met && !storage.hasChallenge(c.id);
      if (isNew) {
        storage.completeChallenge(c.id);
        platform.measure('challenge', c.id, 'complete');
      }
      return { text: c.text, met, isNew };
    });
    const wave = victory ? this.waves.total : this.waves.displayNumber;
    const newSkin = victory ? skinRewardFor(this.map.id) : undefined;
    if (newSkin) earnSkin(newSkin);
    if (victory) {
      sfx.play('victory');
      this.effects.ring(r.x, r.y, 200, COLORS.cyan, 900);
      this.effects.burst(r.x, r.y, COLORS.cyan, 30);
      if (this.attemptOpen) {
        this.attemptOpen = false;
        platform.measure('wave', this.waveId(this.measuredWave), 'complete');
        platform.measure('level', this.sectorId, 'complete');
      }
      storage.recordStars(this.mapIndex, stars);
      storage.update({
        wins: storage.data.wins + 1,
        bestStars: Math.max(storage.data.bestStars, stars),
        bestWave: Math.max(storage.data.bestWave, wave),
      });
    } else {
      sfx.play('defeat');
      this.effects.explosion(r.x, r.y, 120, COLORS.red);
      this.effects.explosion(r.x - 30, r.y + 10, 80, COLORS.orange);
      this.cameras.main.shake(400, 0.008);
      storage.update({ bestWave: Math.max(storage.data.bestWave, wave - 1) });
    }
    this.events.emit(GameEvents.gameOver, victory);

    const canRevive = !victory && !this.revived && platform.rewardedAvailable;
    // with a revive on offer the attempt may continue; fail is sent on leaving
    if (!victory && !canRevive) this.measureFail();
    const data: ResultData = {
      victory,
      wave,
      totalWaves: this.waves.total,
      hp: this.hp,
      maxHp: this.maxHp,
      endless: endlessResult,
      challenges,
      kills: this.enemies.kills,
      earned: this.economy.earned,
      time: this.playTime,
      stars: endlessResult ? endlessStarsFor(endlessResult.reached) : stars,
      canRevive,
      mapIndex: this.mapIndex,
      newSkin,
    };
    this.time.delayedCall(1300, () => {
      this.scene.pause();
      this.scene.launch(SCENES.result, data);
    });
  }

  /** Result rows for the Endless milestones this run reached (stars are earned once, by the best run). */
  private endlessMilestoneRows(r: NonNullable<ResultData['endless']>): ChallengeResult[] {
    const starsAfter = storage.endlessStars;
    const starsBefore = starsAfter - r.newStars;
    return ENDLESS.milestones
      .map((m, i) => ({ m, i }))
      .filter(({ m }) => r.reached >= m)
      .map(({ m, i }) => ({ text: `Reach wave ${m}`, met: true, isNew: i >= starsBefore && i < starsAfter }));
  }

  private updateSelectionVisuals(): void {
    const g = this.rangeGfx;
    g.clear();
    const sel = this.selection;
    const armed = this.armed;
    this.placeRings.forEach((ring, i) => {
      ring.setVisible(armed !== null && !this.towers.at(i));
      if (armed) ring.setTint(TOWERS[armed].color);
    });
    if (sel.kind === 'none') {
      this.selectRing.setVisible(false);
      this.aimMark.setVisible(false);
      return;
    }
    const p = this.map.platforms[sel.index];
    this.selectRing.setVisible(true).setPosition(p.x, p.y).setScale(0.82, 0.66);
    const tower = this.towers.at(sel.index);
    if (tower) {
      const c = tower.def.color;
      const r = tower.stats.range;
      g.fillStyle(c, 0.07);
      g.fillCircle(p.x, p.y, r);
      g.lineStyle(2, c, 0.6);
      g.strokeCircle(p.x, p.y, r);
      const next = tower.nextStats;
      if (next && next.range > r) {
        g.lineStyle(1, 0xffffff, 0.25);
        g.strokeCircle(p.x, p.y, next.range);
      }
      this.selectRing.setTint(c);
    } else {
      this.selectRing.setTint(COLORS.cyan);
    }
  }
}
