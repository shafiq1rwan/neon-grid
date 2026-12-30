import Phaser from 'phaser';
import { DEPTH } from '../config';
import { FLAME_ARC } from '../data/towers';
import { bakeTexture, radial } from './CanvasKit';

/*
 * The Flame Tower's jet: a handful of soft white puffs, tinted from a white-hot
 * core through orange to dark red as they fly, plus one baked fan of light that
 * makes the road glow. Sprites are created once per tower and reused, and they
 * share one texture, so a jet is a single batched draw with no allocations.
 */

const PUFFS_MAX = 26;
const FAN_W = 160;
const FAN_H = 150;
const CORE_W = 120;
const CORE_H = 44;
/** Flames sit over the machines but under the towers, so the nozzle stays readable. */
const FLAME_DEPTH = DEPTH.TOWER - 1;
/** The nozzle is on top of a tall tower: fire sprayed downwards passes in front of it. */
const FLAME_FRONT_DEPTH = DEPTH.TOWER + 0.95;

/** Colour of a puff over its life, from the nozzle to the tip. */
const RAMP_STOPS = [0xbfeaff, 0xfff3c4, 0xffd25a, 0xff9a2a, 0xff5a18, 0xc22a0c, 0x4a0f08];
const RAMP: number[] = [];
for (let i = 0; i < 32; i++) {
  const f = (i / 31) * (RAMP_STOPS.length - 1);
  const k = Math.min(RAMP_STOPS.length - 2, Math.floor(f));
  const a = Phaser.Display.Color.IntegerToColor(RAMP_STOPS[k]);
  const b = Phaser.Display.Color.IntegerToColor(RAMP_STOPS[k + 1]);
  const m = Phaser.Display.Color.Interpolate.ColorWithColor(a, b, 100, (f - k) * 100);
  RAMP.push(Phaser.Display.Color.GetColor(m.r, m.g, m.b));
}

export function generateFlameTextures(scene: Phaser.Scene): void {
  // a lumpy puff: overlapping soft blobs, so rotating copies never look like circles
  bakeTexture(scene, 'fx_flame', 48, 48, (ctx) => {
    for (const [x, y, r, a] of [[24, 24, 17, 0.75], [15, 21, 11, 0.5], [31, 17, 11, 0.5], [30, 32, 12, 0.5], [18, 33, 9, 0.45]]) {
      ctx.fillStyle = radial(ctx, x, y, r, [
        [0, `rgba(255,255,255,${a})`],
        [0.5, `rgba(255,255,255,${a * 0.6})`],
        [1, 'rgba(255,255,255,0)'],
      ]);
      ctx.fillRect(0, 0, 48, 48);
    }
  });
  // the solid inner jet: a teardrop, blue-white at the nozzle and orange at the tip
  bakeTexture(scene, 'fx_flame_core', CORE_W, CORE_H, (ctx) => {
    const m = CORE_H / 2;
    for (const [w, len, a] of [[1, 1, 0.3], [0.72, 0.86, 0.45], [0.42, 0.66, 0.8]]) {
      const l = CORE_W * len;
      const h = (m - 2) * w;
      const g = ctx.createLinearGradient(0, 0, l, 0);
      g.addColorStop(0, `rgba(190,234,255,${a})`);
      g.addColorStop(0.16, `rgba(255,243,196,${a})`);
      g.addColorStop(0.5, `rgba(255,176,56,${a * 0.85})`);
      g.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, m - 3.5);
      ctx.bezierCurveTo(l * 0.3, m - h * 0.7, l * 0.55, m - h * 1.25, l, m);
      ctx.bezierCurveTo(l * 0.55, m + h * 1.25, l * 0.3, m + h * 0.7, 0, m + 3.5);
      ctx.fill();
    }
  });
  // light thrown on the ground, apex at the left edge
  bakeTexture(scene, 'fx_flame_fan', FAN_W, FAN_H, (ctx) => {
    ctx.translate(0, FAN_H / 2);
    // many faint, narrowing layers: a soft edge instead of a torch beam
    for (let i = 0; i < 12; i++) {
      const arc = FLAME_ARC * (1.05 - i * 0.075);
      const a = 0.05;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, FAN_W, -arc, arc);
      ctx.closePath();
      ctx.fillStyle = radial(ctx, 0, 0, FAN_W, [
        [0, `rgba(255,214,120,${a})`],
        [0.45, `rgba(255,120,36,${a})`],
        [1, 'rgba(255,60,16,0)'],
      ]);
      ctx.fill();
    }
  });
}

interface Puff {
  img: Phaser.GameObjects.Image;
  /** Seconds since it left the nozzle; negative = waiting for its turn. */
  age: number;
  life: number;
  angle: number;
  spin: number;
  size: number;
  live: boolean;
}

export class FlameJet {
  private readonly puffs: Puff[] = [];
  private readonly fan: Phaser.GameObjects.Image;
  private readonly core: Phaser.GameObjects.Image;
  private readonly pilot: Phaser.GameObjects.Image;
  private time = Math.random() * 10;
  private front = false;

  constructor(scene: Phaser.Scene) {
    this.fan = scene.add.image(0, 0, 'fx_flame_fan').setOrigin(0, 0.5).setDepth(DEPTH.ENEMY_SHADOW - 1)
      .setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.core = scene.add.image(0, 0, 'fx_flame_core').setOrigin(0, 0.5).setDepth(FLAME_DEPTH)
      .setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    for (let i = 0; i < PUFFS_MAX; i++) {
      const img = scene.add.image(0, 0, 'fx_flame').setDepth(FLAME_DEPTH)
        .setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
      this.puffs.push({ img, age: 0, life: 0.4, angle: 0, spin: 0, size: 1, live: false });
    }
    // the blue gas flame that keeps burning while the tower waits
    this.pilot = scene.add.image(0, 0, 'fx_flame').setDepth(DEPTH.TOWER + 1).setTint(0x6fd8ff)
      .setBlendMode(Phaser.BlendModes.ADD);
  }

  /** `heat` 0..1 is how far the jet has flared up; `reach` is its length from the nozzle in px. */
  update(dt: number, x: number, y: number, aim: number, reach: number, heat: number, level: number): void {
    this.time += dt;
    const t = this.time;
    this.pilot.setPosition(x, y).setRotation(t * 5).setScale(0.2 + Math.sin(t * 23) * 0.03 + heat * 0.2);
    const on = heat > 0.12;
    const front = Math.sin(aim) > 0.1;
    if (front !== this.front) {
      this.front = front;
      const depth = front ? FLAME_FRONT_DEPTH : FLAME_DEPTH;
      this.core.setDepth(depth);
      for (const p of this.puffs) p.img.setDepth(depth);
    }
    this.fan.setVisible(on);
    this.core.setVisible(on);
    if (on) {
      this.fan.setPosition(x, y).setRotation(aim).setScale((reach / FAN_W) * (0.55 + heat * 0.5))
        .setAlpha(heat * (0.8 + Math.sin(t * 31) * 0.12));
      this.core.setPosition(x, y).setRotation(aim + Math.sin(t * 17) * 0.05)
        .setScale((reach / CORE_W) * heat * (0.8 + Math.sin(t * 37) * 0.09), 0.62 + level * 0.12 + Math.sin(t * 29) * 0.1)
        .setAlpha(heat * 0.85);
    }
    const count = 17 + level * 3;
    for (let i = 0; i < count; i++) {
      const p = this.puffs[i];
      p.age += dt;
      if (p.age >= p.life) {
        if (!on) {
          if (p.live) p.img.setVisible(false);
          p.live = false;
          // restart staggered, so the next burst flows out instead of popping
          p.age = p.life - (i / count) * 0.4;
          continue;
        }
        p.age = p.live ? p.age % p.life : 0;
        p.live = true;
        p.life = 0.3 + Math.random() * 0.16;
        // the aim is taken as it leaves the nozzle: a turning jet bends like a hose
        p.angle = aim + (Math.random() + Math.random() - 1) * FLAME_ARC * 0.95;
        p.spin = (Math.random() - 0.5) * 9;
        p.size = 0.8 + Math.random() * 0.45;
        p.img.setVisible(true);
      }
      if (!p.live) continue;
      const k = p.age / p.life;
      const d = reach * (1 - (1 - k) * (1 - k) * 0.55 - (1 - k) * 0.45) * (0.5 + heat * 0.5);
      p.img
        .setPosition(x + Math.cos(p.angle) * d, y + Math.sin(p.angle) * d)
        .setRotation(p.angle + p.spin * p.age)
        .setScale((0.22 + k * 1.05) * p.size)
        .setTint(RAMP[Math.min(31, (k * 32) | 0)])
        .setAlpha(k < 0.65 ? 0.8 : 0.8 * (1 - (k - 0.65) / 0.35));
    }
  }

  destroy(): void {
    this.fan.destroy();
    this.core.destroy();
    this.pilot.destroy();
    for (const p of this.puffs) p.img.destroy();
    this.puffs.length = 0;
  }
}
