import Phaser from 'phaser';
import { DEPTH } from '../config';
import { totalInvestment, type TowerDef, type TowerLevel } from '../data/towers';
import { PUMP_Y, baseKey, crystalX, gunKey, hosePoint, muzzleDistance, pumpKey, pumpX, weaponY } from '../rendering/TowerRenderer';
import { FlameJet } from '../rendering/FlameRenderer';
import type { TargetMode } from '../systems/TargetingSystem';
import type { Enemy } from './Enemy';

/** Additive lights sit above every tower, so all towers draw in one batch and all lights in another. */
const GLOW_DEPTH = DEPTH.TOWER + 0.9;

export class Tower {
  readonly base: Phaser.GameObjects.Image;
  readonly gun: Phaser.GameObjects.Image | null = null;
  readonly gunShadow: Phaser.GameObjects.Image | null = null;
  readonly coreGlow: Phaser.GameObjects.Image;
  readonly orb: Phaser.GameObjects.Image | null = null;
  readonly jet: FlameJet | null = null;
  private readonly jetPt = { x: 0, y: 0 };
  /** Flame Tower: the pistons of its two gas pumps, and a drop of gas in each hose. */
  private readonly pumps: Phaser.GameObjects.Image[] = [];
  private readonly gas: Phaser.GameObjects.Image[] = [];
  private pumpPhase = 0;

  /** 1-based level. */
  level = 1;
  aim = -Math.PI / 2;
  cooldown = 0;
  target: Enemy | null = null;
  /** Chosen by the player, kept for the run. */
  targeting: TargetMode = 'first';
  retarget = 0;
  recoil = 0;
  charge = 0;
  idle = Math.random() * 10;
  missileSide = 1;
  kills = 0;
  beamSfxTimer = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    readonly def: TowerDef,
    readonly platformIndex: number,
    readonly x: number,
    readonly y: number,
  ) {
    const depth = DEPTH.TOWER + y / 1000;
    this.base = scene.add.image(x, y, baseKey(def.type, 1)).setDepth(depth);
    if (def.type === 'tesla') {
      this.orb = scene.add
        .image(x, y + weaponY(def.type, 1), 'tesla_orb')
        .setDepth(GLOW_DEPTH)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.coreGlow = scene.add
        .image(x, y + weaponY(def.type, 1), 'fx_glow')
        .setDepth(GLOW_DEPTH)
        .setTint(def.color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.2)
        .setAlpha(0.5);
    } else if (def.type === 'cryo') {
      // stationary emitter: glow sits on the frost crystal
      this.coreGlow = scene.add
        .image(x, y + weaponY(def.type, 1), 'fx_glow')
        .setDepth(GLOW_DEPTH)
        .setTint(def.color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.8)
        .setAlpha(0.4);
    } else {
      this.gunShadow = scene.add
        .image(x + 3, y + weaponY(def.type, 1) + 5, gunKey(def.type, 1))
        .setDepth(depth + 0.0005)
        .setTintFill(0x000000)
        .setAlpha(0.35);
      this.gun = scene.add.image(x, y + weaponY(def.type, 1), gunKey(def.type, 1)).setDepth(depth + 0.001);
      this.coreGlow = scene.add
        .image(x, y + weaponY(def.type, 1), 'fx_glow')
        .setDepth(GLOW_DEPTH)
        .setTint(def.color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.45)
        .setAlpha(0.35);
      this.gun.setRotation(this.aim);
      this.gunShadow.setRotation(this.aim);
      if (def.type === 'flame') {
        this.jet = new FlameJet(scene);
        for (let i = 0; i < 2; i++) {
          this.pumps.push(scene.add.image(x, y, pumpKey(1)).setDepth(depth - 0.0002));
          this.gas.push(scene.add.image(x, y, 'flame_gas').setDepth(depth + 0.0003).setVisible(false));
        }
      }
    }
  }

  get stats(): TowerLevel {
    return this.def.levels[this.level - 1];
  }

  get nextStats(): TowerLevel | null {
    return this.level < 3 ? this.def.levels[this.level] : null;
  }

  get invested(): number {
    return totalInvestment(this.def, this.level - 1);
  }

  get pivotY(): number {
    return this.y + weaponY(this.def.type, this.level);
  }

  /**
   * Distance from the pivot to the edge of the tower's range, along the aim. The Flame
   * Tower's nozzle stands well above the platform's centre, where the range is measured from.
   */
  get reach(): number {
    const h = this.y - this.pivotY;
    const s = Math.sin(this.aim);
    const r = this.stats.range;
    return h * s + Math.sqrt(r * r - h * h * (1 - s * s));
  }

  /** World position of the muzzle / emitter. */
  muzzle(out: { x: number; y: number }, lateral = 0): void {
    if (this.def.type === 'tesla' || this.def.type === 'cryo') {
      out.x = this.x;
      out.y = this.pivotY;
      return;
    }
    const len = muzzleDistance(this.def.type, this.level);
    const c = Math.cos(this.aim);
    const s = Math.sin(this.aim);
    out.x = this.x + c * len - s * lateral;
    out.y = this.pivotY + s * len + c * lateral;
  }

  setLevel(level: number): void {
    this.level = level;
    this.base.setTexture(baseKey(this.def.type, level));
    if (this.gun && this.gunShadow) {
      this.gun.setTexture(gunKey(this.def.type, level));
      this.gunShadow.setTexture(gunKey(this.def.type, level));
    }
    for (const p of this.pumps) p.setTexture(pumpKey(level));
  }

  /** Per-frame visual update (no allocations). */
  updateVisuals(dt: number): void {
    this.idle += dt;
    this.recoil = Math.max(0, this.recoil - dt * 6);
    const pulse = 0.5 + 0.5 * Math.sin(this.idle * 3);
    if (this.gun && this.gunShadow) {
      const back = this.recoil * 6;
      const c = Math.cos(this.aim);
      const s = Math.sin(this.aim);
      const gx = this.x - c * back;
      const gy = this.pivotY - s * back;
      this.gun.setPosition(gx, gy).setRotation(this.aim);
      this.gunShadow.setPosition(gx + 3, gy + 5).setRotation(this.aim);
      // the Laser's glow sits on its crystal and swells while the beam charges
      const gem = this.def.attack === 'beam';
      const ahead = gem ? crystalX(this.level) : 0;
      this.coreGlow.setPosition(gx + c * ahead, gy + s * ahead);
      const charged = gem || this.jet ? this.charge : 0;
      this.coreGlow.setAlpha(0.22 + pulse * 0.18 + this.recoil * 0.5 + charged * (gem ? 0.6 : 0.4));
      this.coreGlow.setScale(0.4 + this.level * 0.05 + this.recoil * 0.25 + charged * (gem ? 0.6 : 0.2));
      if (this.jet) {
        this.muzzle(this.jetPt);
        const reach = this.reach - muzzleDistance(this.def.type, this.level);
        this.jet.update(dt, this.jetPt.x, this.jetPt.y, this.aim, reach, this.charge, this.level);
        this.updatePumps(dt);
      }
    } else if (this.orb) {
      const top = this.pivotY + Math.sin(this.idle * 2.2) * 1;
      this.orb.setPosition(this.x, top).setScale(0.7 + this.level * 0.08 + pulse * 0.08 + this.recoil * 0.3);
      this.coreGlow.setPosition(this.x, top).setAlpha(0.2 + pulse * 0.15 + this.recoil * 0.5);
      this.coreGlow.setScale(0.8 + this.level * 0.12 + this.recoil * 0.6);
    } else {
      // cryo: crystal shimmer, flaring on each frost pulse
      const top = this.pivotY + Math.sin(this.idle * 1.8) * 1;
      this.coreGlow.setPosition(this.x, top).setAlpha(0.22 + pulse * 0.16 + this.recoil * 0.5);
      this.coreGlow.setScale(0.8 + this.level * 0.12 + this.recoil * 0.8);
    }
  }

  /** The pumps idle slowly and work hard while the tower fires, sending gas up the hoses. */
  private updatePumps(dt: number): void {
    this.pumpPhase += dt * (2 + this.charge * 13);
    const stroke = 2.5 + this.charge * 2.5;
    for (let i = 0; i < 2; i++) {
      const side = i * 2 - 1;
      this.pumps[i].setPosition(this.x + side * pumpX(this.level), this.y + PUMP_Y + side * Math.sin(this.pumpPhase) * stroke);
      const drop = this.gas[i];
      drop.setVisible(this.charge > 0.12);
      hosePoint(this.level, side, (this.pumpPhase / (Math.PI * 2) + i * 0.5) % 1, this.jetPt);
      drop.setPosition(this.x + this.jetPt.x, this.y + this.jetPt.y);
    }
  }

  /** Squash-and-stretch pop used when building and upgrading. */
  pop(): void {
    const targets: Phaser.GameObjects.Image[] = [this.base];
    if (this.gun) targets.push(this.gun);
    for (const t of targets) t.setScale(1);
    this.scene.tweens.add({
      targets,
      scaleX: { from: 0.7, to: 1 },
      scaleY: { from: 1.25, to: 1 },
      duration: 420,
      ease: 'Back.easeOut',
    });
  }

  destroy(): void {
    this.base.destroy();
    this.gun?.destroy();
    this.gunShadow?.destroy();
    this.coreGlow.destroy();
    this.orb?.destroy();
    this.jet?.destroy();
    for (const p of this.pumps) p.destroy();
    for (const g of this.gas) g.destroy();
    this.target = null;
  }
}
