import Phaser from 'phaser';
import { COLORS, css } from '../config';
import type { Effects } from './EffectsRenderer';
import {
  bakeTexture,
  bolt,
  circle,
  energyCore,
  fillPoly,
  fillRR,
  glow,
  line,
  metalGradient,
  neonDot,
  neonLine,
  polyPath,
  regularPoly,
  shade,
  vents,
  type Ctx,
} from './CanvasKit';

/*
 * Rail Walker, the wave 5 mini-boss: a four-legged artillery machine. The hull is
 * the enemy's own sprite; `WalkerRig` adds the legs, armour plates and turret
 * around it. Art is drawn facing +X at `ART` times the authored size.
 */

/** Keeps the whole machine smaller than the Titan, with its feet on the road (62 px wide). */
const ART = 0.63;
const GUN = 0x2c2f3d;
const BRASS = 0x7d5a1c;
const INK = '#0a101b';
const HOT = 0xff7a2a;

/** Leg segment lengths (px). */
const THIGH = 16.5;
const SHIN = 17.5;
/** Road distance of one full walk cycle, and the part of it a leg spends in the air. */
const CYCLE = 30;
const SWING = 0.4;
/** A standing foot is dragged along once it is this far from its resting spot (only happens in bends). */
const REACH = 14;

/** Armour plates in break order, last first: `x`, `y` is the centre on the hull, `out` the way it flies off. */
const PLATES = [
  { key: 'walker_plate_rear', x: -30, y: 0, out: Math.PI, w: 28, h: 48 },
  { key: 'walker_plate_left', x: 5, y: -20, out: -Math.PI / 2, w: 60, h: 34 },
  { key: 'walker_plate_right', x: 5, y: 20, out: Math.PI / 2, w: 60, h: 34 },
];

export function generateWalkerTextures(scene: Phaser.Scene): void {
  const make = (key: string, w: number, h: number, draw: (ctx: Ctx) => void): void =>
    bakeTexture(scene, key, w, h, (ctx) => {
      ctx.translate(w / 2, h / 2);
      ctx.scale(ART, ART);
      draw(ctx);
    });
  make('en_walker', 78, 60, drawHull);
  make('walker_top', 124, 44, drawTop);
  for (const p of PLATES) {
    make(p.key, p.w, p.h, (ctx) => {
      ctx.translate(-p.x, -p.y);
      drawPlate(ctx, p.out);
    });
  }
  make('walker_thigh', 40, 18, drawThigh);
  make('walker_shin', 40, 14, drawShin);
  make('walker_foot', 24, 24, drawFoot);
  // the whole machine for banners and cards
  make('walker_icon', 112, 100, drawWhole);
}

function drop(ctx: Ctx, pts: number[], dx: number, dy: number): void {
  ctx.save();
  ctx.translate(dx, dy);
  fillPoly(ctx, pts, 'rgba(0,0,0,0.45)');
  ctx.restore();
}

function drawHull(ctx: Ctx): void {
  const c = COLORS.red;
  const hull = [-42, -12, -32, -23, 22, -23, 34, -12, 34, 12, 22, 23, -32, 23, -42, 12];
  drop(ctx, hull, 2, 5);
  fillPoly(ctx, hull, metalGradient(ctx, -42, -23, 76, 46, GUN, 1.75, 0.6), INK, 2);
  line(ctx, -31, -21.5, 21, -21.5, css(shade(c, 0.8)), 1.4);
  // hot machinery, seen once the armour is off
  ctx.save();
  glow(ctx, HOT, 6);
  for (const s of [-1, 1]) {
    line(ctx, -22, s * 16, -6, s * 14, css(HOT), 2.6);
    line(ctx, 8, s * 16, 20, s * 13, css(HOT), 2.6);
  }
  ctx.restore();
  fillRR(ctx, -40, -9, 10, 18, 2, '#161c26', '#55525a', 1);
  vents(ctx, -39, -7, 8, 14, 4);
  for (const s of [-1, 1]) neonLine(ctx, 27, s * 15, 32, s * 10, c, 2.6, 4);
}

/** One brass armour plate, drawn in hull coordinates. */
function drawPlate(ctx: Ctx, out: number): void {
  const rear = out === Math.PI;
  const s = Math.sign(out);
  const pts = rear
    ? [-39, -11, -31, -20, -20, -20, -24, 0, -20, 20, -31, 20, -39, 11, -36, 0]
    : [-18, 9, 20, 9, 31, 13, 24, 29, -14, 30, -22, 22].map((v, i) => (i % 2 ? v * s : v));
  const x = rear ? -39 : -22;
  const y = rear ? -20 : s > 0 ? 9 : -30;
  drop(ctx, pts, 1, 2.5);
  fillPoly(ctx, pts, metalGradient(ctx, x, y, rear ? 19 : 53, rear ? 40 : 21, BRASS, 1.95, 0.6));
  ctx.save();
  polyPath(ctx, pts);
  ctx.clip();
  // hazard ticks, then a lit gold edge inside the dark outline
  const ticks = rear ? [-31, -5, -31, 5] : [-6, s * 20, 0, s * 20, 6, s * 20];
  for (let i = 0; i < ticks.length; i += 2) {
    const tx = ticks[i];
    const ty = ticks[i + 1];
    fillPoly(ctx, [tx - 2, ty + 4, tx + 1, ty - 4, tx + 4, ty - 4, tx + 1, ty + 4], 'rgba(18,13,6,0.75)');
  }
  polyPath(ctx, pts);
  ctx.strokeStyle = css(COLORS.gold, 0.65);
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
  polyPath(ctx, pts);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  const bolts = rear ? [-29, -15, -29, 15] : [-13, s * 25, 19, s * 25, 24, s * 14];
  for (let i = 0; i < bolts.length; i += 2) bolt(ctx, bolts[i], bolts[i + 1], 1.2);
}

/** Turret and rail cannon: two rails with charged coils between them. */
function drawTop(ctx: Ctx): void {
  const c = COLORS.red;
  drop(ctx, [-10, -6, 66, -6, 66, 6, -10, 6], 1, 4);
  for (const s of [-1, 1]) fillRR(ctx, 0, s * 4.8 - 2.4, 66, 4.8, 1, '#28323f', '#8791a1', 1.2);
  for (let k = 0; k < 5; k++) neonLine(ctx, 23 + k * 9, -2, 23 + k * 9, 2, c, 2.8, 4);
  for (const s of [-1, 1]) fillPoly(ctx, [59, s * 9.5, 70, s * 8.5, 70, s * 3, 59, s * 2.5], '#4a5464', '#9298a0', 1.2);
  const turret = [-24, -9, -16, -15, 6, -15, 18, -8, 18, 8, 6, 15, -16, 15, -24, 9];
  drop(ctx, turret, 1, 3);
  fillPoly(ctx, turret, metalGradient(ctx, -24, -15, 42, 30, shade(GUN, 1.3), 1.9, 0.75), INK, 2);
  line(ctx, -15, -13.4, 5, -13.4, css(shade(c, 1.1)), 1.5);
  circle(ctx, -4, 0, 8.6, '#151b25', css(shade(c, 0.65)), 1.4);
  energyCore(ctx, -4, 0, 5.2, c);
}

/** Upper leg from the hip (left end) to the knee; the texture is centred on the segment. */
function drawThigh(ctx: Ctx): void {
  const l = THIGH / ART / 2;
  line(ctx, -l, 0, l, 0, INK, 13);
  line(ctx, -l, 0, l, 0, css(shade(GUN, 1.3)), 9.5);
  line(ctx, -l + 3, -2.6, l - 5, -2.6, '#8a94a5', 1.8);
  circle(ctx, l, 0, 6.8, '#2a3242', INK, 1.8);
  circle(ctx, l, 0, 3.8, '#151b25', css(shade(COLORS.red, 0.7)), 1.2);
  neonDot(ctx, l, 0, 1.8, COLORS.red, 4);
}

function drawShin(ctx: Ctx): void {
  const l = SHIN / ART / 2;
  line(ctx, -l, 0, l, 0, INK, 9.5);
  line(ctx, -l, 0, l, 0, '#434d5e', 6.4);
  line(ctx, -l + 3, -1.6, l - 3, -1.6, '#7d8899', 1.4);
}

function drawFoot(ctx: Ctx): void {
  circle(ctx, 1, 2, 11, 'rgba(0,0,0,0.35)');
  fillPoly(ctx, regularPoly(0, 0, 9.5, 6), '#1b222f', '#697384', 1.7);
  fillPoly(ctx, regularPoly(0, 0, 5, 6), '#39434f', INK, 1.2);
}

function drawWhole(ctx: Ctx): void {
  ctx.translate(-4, 0);
  for (const s of [-1, 1]) {
    for (const f of [-1, 1]) {
      const pts = f > 0 ? [20, 15, 34, 34, 51, 45] : [-22, 15, -35, 34, -53, 45];
      ctx.save();
      ctx.translate(pts[4], s * pts[5]);
      drawFoot(ctx);
      ctx.restore();
      line(ctx, pts[2], s * pts[3], pts[4], s * pts[5], INK, 9.5);
      line(ctx, pts[2], s * pts[3], pts[4], s * pts[5], '#434d5e', 6.4);
      line(ctx, pts[0], s * pts[1], pts[2], s * pts[3], INK, 13);
      line(ctx, pts[0], s * pts[1], pts[2], s * pts[3], css(shade(GUN, 1.3)), 9.5);
      neonDot(ctx, pts[2], s * pts[3], 2.6, COLORS.red, 5);
    }
  }
  drawHull(ctx);
  for (const p of PLATES) drawPlate(ctx, p.out);
  drawTop(ctx);
}

interface Leg {
  /** Hip and resting foot position on the machine (px, before rotation), and the knee's bend side. */
  hx: number;
  hy: number;
  rx: number;
  ry: number;
  bend: number;
  /** Offset in the walk cycle: diagonal legs step together. */
  phase: number;
  thigh: Phaser.GameObjects.Image;
  shin: Phaser.GameObjects.Image;
  foot: Phaser.GameObjects.Image;
  /** Where the foot stands on the road, and where the current step began. */
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  swinging: boolean;
}

/** Legs, armour plates and turret of one Rail Walker. Nothing here allocates per frame. */
export class WalkerRig {
  readonly plates: Phaser.GameObjects.Image[] = [];
  private readonly top: Phaser.GameObjects.Image;
  private readonly legs: Leg[] = [];
  private readonly parts: Phaser.GameObjects.Image[] = [];
  private placed = false;
  private tint = 0xffffff;

  constructor(private readonly scene: Phaser.Scene) {
    const add = (key: string): Phaser.GameObjects.Image => {
      const img = scene.add.image(0, 0, key);
      this.parts.push(img);
      return img;
    };
    for (const side of [-1, 1]) {
      for (const front of [-1, 1]) {
        this.legs.push({
          hx: front > 0 ? 12 : -13,
          hy: side * 9,
          rx: front > 0 ? 29 : -30,
          ry: side * 25.5,
          bend: side * front,
          phase: side * front > 0 ? 0 : 0.5,
          foot: add('walker_foot'),
          shin: add('walker_shin'),
          thigh: add('walker_thigh'),
          x: 0,
          y: 0,
          fromX: 0,
          fromY: 0,
          swinging: false,
        });
      }
    }
    for (const p of PLATES) this.plates.push(scene.add.image(0, 0, p.key));
    this.top = add('walker_top');
  }

  /**
   * Walk: planted feet stay put on the road while the hull moves over them, and
   * each leg swings to its next foothold in turn. `dist` drives the cycle, so
   * frost slows the steps and a stagger freezes them.
   */
  update(
    hull: Phaser.GameObjects.Image,
    x: number,
    y: number,
    angle: number,
    dist: number,
    time: number,
    depth: number,
    effects: Effects,
  ): void {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const hullY = hull.y;
    for (let i = 0; i < this.legs.length; i++) {
      const leg = this.legs[i];
      const restX = x + leg.rx * c - leg.ry * s;
      const restY = y + leg.rx * s + leg.ry * c;
      const cycle = dist / CYCLE + leg.phase;
      const k = (cycle - Math.floor(cycle)) / SWING;
      let lift = 0;
      const away = Math.hypot(leg.x - restX, leg.y - restY);
      if (!this.placed || away > 90) {
        leg.x = leg.fromX = restX;
        leg.y = leg.fromY = restY;
        leg.swinging = false;
      } else if (k < 1) {
        if (!leg.swinging) {
          leg.swinging = true;
          leg.fromX = leg.x;
          leg.fromY = leg.y;
        }
        // land ahead of the resting spot, so the hull passes over the foot while it stands
        const lead = (CYCLE * (1 - SWING)) / 2;
        const e = k * k * (3 - 2 * k);
        leg.x = leg.fromX + (restX + c * lead - leg.fromX) * e;
        leg.y = leg.fromY + (restY + s * lead - leg.fromY) * e;
        lift = Math.sin(k * Math.PI);
      } else if (leg.swinging) {
        leg.swinging = false;
        effects.engineExhaust(leg.x, leg.y, false);
      } else if (away > REACH) {
        leg.x = restX + ((leg.x - restX) * REACH) / away;
        leg.y = restY + ((leg.y - restY) * REACH) / away;
      }
      const footY = leg.y - lift * 5;
      leg.foot
        .setPosition(leg.x, footY)
        .setScale(1 + lift * 0.14)
        .setDepth(depth - 0.00009);
      // two-bone leg: find the knee between the hip and the foot
      const hipX = x + leg.hx * c - leg.hy * s;
      const hipY = hullY + leg.hx * s + leg.hy * c;
      const dx = leg.x - hipX;
      const dy = footY - hipY;
      const d = Math.min(Math.max(1, Math.hypot(dx, dy)), THIGH + SHIN - 0.5);
      const a = Math.acos(Phaser.Math.Clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1));
      const thighAngle = Math.atan2(dy, dx) + a * leg.bend;
      const kneeX = hipX + Math.cos(thighAngle) * THIGH;
      const kneeY = hipY + Math.sin(thighAngle) * THIGH;
      leg.thigh
        .setPosition((hipX + kneeX) / 2, (hipY + kneeY) / 2)
        .setRotation(thighAngle)
        .setDepth(depth - 0.00007);
      leg.shin
        .setPosition((leg.x + kneeX) / 2, (footY + kneeY) / 2)
        .setRotation(Math.atan2(footY - kneeY, leg.x - kneeX))
        .setDepth(depth - 0.00008);
    }
    this.placed = true;
    const hx = hull.x;
    const hr = hull.rotation;
    const hc = Math.cos(hr);
    const hs = Math.sin(hr);
    for (let i = 0; i < this.plates.length; i++) {
      const p = PLATES[i];
      this.plates[i]
        .setPosition(hx + (p.x * hc - p.y * hs) * ART, hullY + (p.x * hs + p.y * hc) * ART)
        .setRotation(hr)
        .setDepth(depth + 0.00001);
    }
    // the cannon sweeps the road ahead
    this.top
      .setPosition(hx, hullY)
      .setRotation(hr + Math.sin(time * 0.9) * 0.16)
      .setDepth(depth + 0.00002);
    // frost and fire tint every part; the white hit flash stays on the hull, so the boss never turns into a white block
    if (!hull.tintFill && hull.tintTopLeft !== this.tint) {
      this.tint = hull.tintTopLeft;
      for (let i = 0; i < this.parts.length; i++) this.parts[i].setTint(this.tint);
      for (let i = 0; i < this.plates.length; i++) this.plates[i].setTint(this.tint);
    }
  }

  /** Take the next plate off and throw it clear. Returns the direction it flew. */
  breakPlate(angle: number): number {
    const plate = this.plates.pop();
    if (!plate) return angle;
    const out = angle + PLATES[this.plates.length].out;
    this.throwOff(plate, out, 60, 520);
    return out;
  }

  /** Destroyed: the legs, turret and any plates left fly apart. */
  shatter(x: number, y: number): void {
    for (const leg of this.legs) {
      const out = Math.atan2(leg.y - y, leg.x - x);
      this.throwOff(leg.thigh, out - 0.3, 34, 620);
      this.throwOff(leg.shin, out + 0.2, 58, 700);
      this.throwOff(leg.foot, out, 24, 560);
    }
    for (let i = 0; i < this.plates.length; i++) this.throwOff(this.plates[i], this.top.rotation + PLATES[i].out, 60, 560);
    this.throwOff(this.top, this.top.rotation, 22, 760);
    this.parts.length = 0;
    this.plates.length = 0;
    this.legs.length = 0;
  }

  private throwOff(img: Phaser.GameObjects.Image, angle: number, far: number, duration: number): void {
    this.scene.tweens.add({
      targets: img,
      x: img.x + Math.cos(angle) * far,
      y: img.y + Math.sin(angle) * far - 12,
      rotation: img.rotation + (Math.random() < 0.5 ? -2.6 : 2.6),
      scale: 0.6,
      alpha: 0,
      duration,
      ease: 'Quad.easeOut',
      onComplete: () => img.destroy(),
    });
  }

  destroy(): void {
    for (const p of this.parts) p.destroy();
    for (const p of this.plates) p.destroy();
    this.parts.length = 0;
    this.plates.length = 0;
    this.legs.length = 0;
  }
}
