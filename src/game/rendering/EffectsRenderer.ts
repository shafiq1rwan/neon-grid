import Phaser from 'phaser';
import { COLORS, DEPTH, css } from '../config';
import { ObjectPool } from '../utils/ObjectPool';
import { FONT_POPUP } from './Atlas';
import { generateFlameTextures } from './FlameRenderer';
import { bakeTexture, circle, fillPoly, fillRR, glow, radial, type Ctx } from './CanvasKit';

/* ------------------------------------------------------------------ */
/* Texture baking                                                      */
/* ------------------------------------------------------------------ */

export function generateEffectTextures(scene: Phaser.Scene): void {
  generateFlameTextures(scene);
  bakeTexture(scene, 'fx_armor_fragment', 12, 10, (ctx) => {
    fillPoly(ctx, [1, 2, 8, 1, 11, 5, 7, 9, 2, 7], '#667181', '#b3bdc9', 1);
    fillPoly(ctx, [2, 3, 8, 2, 7, 5, 3, 6], '#303947');
  });
  // signal icon floating above hacked machines
  bakeTexture(scene, 'hack_mark', 30, 30, (ctx) => {
    ctx.translate(15, 15);
    ctx.save();
    glow(ctx, COLORS.cyan, 8);
    fillPoly(ctx, [0, -7, 6, 0, 0, 7, -6, 0], css(COLORS.cyan), '#e8fdff', 1.2);
    ctx.restore();
    ctx.strokeStyle = css(COLORS.cyan, 0.85);
    ctx.lineWidth = 1.6;
    for (const r of [10, 13.5]) {
      ctx.beginPath();
      ctx.arc(0, 0, r, -Math.PI * 0.8, -Math.PI * 0.2);
      ctx.stroke();
    }
  });
  bakeTexture(scene, 'fx_glow', 64, 64, (ctx) => {
    ctx.fillStyle = radial(ctx, 32, 32, 32, [
      [0, 'rgba(255,255,255,1)'],
      [0.25, 'rgba(255,255,255,0.55)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.fillRect(0, 0, 64, 64);
  });
  bakeTexture(scene, 'fx_dot', 16, 16, (ctx) => {
    ctx.fillStyle = radial(ctx, 8, 8, 8, [
      [0, 'rgba(255,255,255,1)'],
      [0.5, 'rgba(255,255,255,0.7)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.fillRect(0, 0, 16, 16);
  });
  bakeTexture(scene, 'fx_spark', 18, 6, (ctx) => {
    ctx.fillStyle = radial(ctx, 9, 3, 9, [
      [0, 'rgba(255,255,255,1)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.beginPath();
    ctx.ellipse(9, 3, 9, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  bakeTexture(scene, 'fx_smoke', 32, 32, (ctx) => {
    ctx.fillStyle = radial(ctx, 16, 16, 16, [
      [0, 'rgba(150,160,180,0.55)'],
      [1, 'rgba(150,160,180,0)'],
    ]);
    ctx.fillRect(0, 0, 32, 32);
  });
  bakeTexture(scene, 'fx_ring', 128, 128, (ctx) => {
    ctx.save();
    glow(ctx, 0xffffff, 8);
    circle(ctx, 64, 64, 56, undefined, 'rgba(255,255,255,0.95)', 4);
    ctx.restore();
    circle(ctx, 64, 64, 56, undefined, 'rgba(255,255,255,1)', 1.5);
  });
  // corner marks around the machine the selected tower aims at
  bakeTexture(scene, 'fx_aim', 96, 96, (ctx) => {
    ctx.translate(48, 48);
    for (const [w, color] of [[7, 'rgba(5,8,15,0.8)'], [3.4, '#ffffff']] as const) {
      ctx.lineWidth = w;
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        ctx.moveTo(sx * 40, sy * 27);
        ctx.lineTo(sx * 40, sy * 40);
        ctx.lineTo(sx * 27, sy * 40);
      }
      ctx.stroke();
    }
  });
  bakeTexture(scene, 'fx_flash', 48, 48, (ctx) => {
    ctx.translate(24, 24);
    ctx.fillStyle = radial(ctx, 0, 0, 22, [
      [0, 'rgba(255,255,255,1)'],
      [0.3, 'rgba(255,255,255,0.8)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    for (let k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
  });

  // muzzle flash pointing +X from its left edge
  bakeTexture(scene, 'fx_muzzle', 44, 30, (ctx) => {
    ctx.translate(2, 15);
    for (const [len, w, a] of [[40, 7, 0.35], [30, 5, 0.6], [18, 3.2, 1]]) {
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      for (const [turn, k] of [[0, 1], [-0.55, 0.55], [0.55, 0.55]]) {
        ctx.save();
        ctx.rotate(turn);
        ctx.beginPath();
        ctx.moveTo(0, -w * 0.4);
        ctx.quadraticCurveTo(len * k * 0.35, -w * k, len * k, 0);
        ctx.quadraticCurveTo(len * k * 0.35, w * k, 0, w * 0.4);
        ctx.fill();
        ctx.restore();
      }
    }
  });
  // frost wave: a thin ring with ice splinters flying outwards
  bakeTexture(scene, 'fx_frost_ring', FROST_RING_R * 2 + 28, FROST_RING_R * 2 + 28, (ctx) => {
    ctx.translate(FROST_RING_R + 14, FROST_RING_R + 14);
    ctx.save();
    glow(ctx, 0xffffff, 6);
    circle(ctx, 0, 0, FROST_RING_R, undefined, 'rgba(255,255,255,0.75)', 1.6);
    ctx.restore();
    for (let k = 0; k < 28; k++) {
      const long = k % 2 ? 1 : 0.6;
      ctx.save();
      ctx.rotate((k * Math.PI) / 14 + (k % 3) * 0.05);
      fillPoly(ctx, [FROST_RING_R - 7 * long, 0, FROST_RING_R, -1.8, FROST_RING_R + 5 * long, 0, FROST_RING_R, 1.8], `rgba(255,255,255,${0.55 + long * 0.35})`);
      ctx.restore();
    }
  });

  projectile(scene, 'proj_bolt', 34, 12, (ctx) => {
    ctx.save();
    glow(ctx, COLORS.cyan, 5);
    fillPoly(ctx, [2, 6, 18, 2.6, 31, 6, 18, 9.4], css(COLORS.cyan));
    ctx.restore();
    fillPoly(ctx, [11, 6, 20, 4.4, 28, 6, 20, 7.6], '#ffffff');
  });
  // a real steel shell with a tracer burning behind it
  projectile(scene, 'proj_shell', 32, 16, (ctx) => {
    ctx.save();
    glow(ctx, COLORS.pink, 6);
    fillPoly(ctx, [14, 5, 1, 8, 14, 11], css(COLORS.pink));
    ctx.restore();
    fillPoly(ctx, [12, 6.8, 5, 8, 12, 9.2], '#ffffff');
    fillPoly(ctx, [12, 4, 22, 4, 29, 8, 22, 12, 12, 12], '#aab4c8', '#0a101b', 1.2);
    fillPoly(ctx, [13, 5, 22, 5, 26, 7.4, 13, 7.4], '#e4eaf4');
    fillPoly(ctx, [15, 4, 18, 4, 18, 12, 15, 12], css(COLORS.pink));
  });
  projectile(scene, 'proj_missile', 38, 16, (ctx) => {
    ctx.save();
    glow(ctx, COLORS.orange, 6);
    fillPoly(ctx, [11, 5, 0, 8, 11, 11], css(COLORS.orange));
    ctx.restore();
    fillPoly(ctx, [11, 6.6, 5, 8, 11, 9.4], '#fff3c4');
    for (const s of [-1, 1]) fillPoly(ctx, [10, 8 + s * 2, 9, 8 + s * 6.4, 16, 8 + s * 2.4], '#9a5a1a', '#0a101b', 1);
    fillRR(ctx, 10, 5, 18, 6, 1.6, '#aab4c8', '#0a101b', 1.1);
    fillRR(ctx, 11, 5.7, 16, 1.8, 0.8, '#e4eaf4');
    fillPoly(ctx, [27, 5, 35, 8, 27, 11], css(COLORS.orange), '#0a101b', 1);
  });

  // pulsing build hint for empty platforms
  bakeTexture(scene, 'plat_hint', 80, 80, (ctx) => {
    ctx.translate(40, 40);
    ctx.save();
    glow(ctx, COLORS.cyan, 8);
    ctx.strokeStyle = css(COLORS.cyan, 0.9);
    ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 30, 24, 0, a - 0.35, a + 0.35);
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 6);
    ctx.stroke();
    ctx.restore();
  });

  // UI icons
  bakeTexture(scene, 'ui_coin', 32, 32, (ctx) => drawCoin(ctx, 16, 16, 11));
  bakeTexture(scene, 'ui_heart', 32, 32, (ctx) => drawHeart(ctx, 16, 17, 11));
  bakeTexture(scene, POINTER_KEY, POINTER_W * POINTER_RES, POINTER_H * POINTER_RES, drawPointer);
}

/* Coaching pointer ---------------------------------------------------- */

export const POINTER_KEY = 'ui_pointer';
/** Logical size of the pointer (texture is baked at POINTER_RES× for crisp edges). */
const POINTER_W = 64;
const POINTER_H = 74;
export const POINTER_RES = 2;
/** Fingertip position inside the texture, as an origin (0..1). */
/** Everything is drawn shifted right by this much so the thumb's outline isn't clipped. */
const POINTER_PAD = 4;
export const POINTER_ORIGIN = { x: (19 + POINTER_PAD) / POINTER_W, y: 7 / POINTER_H } as const;

/** Builds each part of the hand as a path and hands it to `paint`. */
function pointerParts(ctx: Ctx, paint: () => void): void {
  const part = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    paint();
  };
  part(13, 7, 12, 34, 6); // index finger
  part(24, 25, 10, 20, 5); // middle knuckle
  part(33, 28, 10, 19, 5); // ring knuckle
  part(42, 32, 9, 17, 4.5); // little knuckle
  part(10, 36, 41, 25, 11); // palm
  ctx.save(); // thumb, angled out to the left
  ctx.translate(13, 44);
  ctx.rotate(-0.55);
  part(-13, -6, 18, 11, 5.5);
  ctx.restore();
  part(15, 57, 31, 10, 4); // cuff
}

/**
 * Pointing glove for the tutorial / hint system: white glove, one clean dark
 * outline, a neon cuff and a soft cyan glow, so it reads on the dark map.
 */
function drawPointer(ctx: Ctx): void {
  ctx.scale(POINTER_RES, POINTER_RES);
  ctx.translate(POINTER_PAD, 0);
  ctx.lineJoin = 'round';
  // drop shadow
  ctx.save();
  ctx.translate(3, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  pointerParts(ctx, () => ctx.fill());
  ctx.restore();
  // outline pass (with glow) under the fills gives one silhouette outline
  ctx.save();
  glow(ctx, COLORS.cyan, 7);
  ctx.strokeStyle = '#05080f';
  ctx.lineWidth = 5;
  pointerParts(ctx, () => ctx.stroke());
  ctx.restore();
  // glove fill: white with a cool shade towards the bottom right
  const fill = ctx.createLinearGradient(8, 6, 50, 64);
  fill.addColorStop(0, '#ffffff');
  fill.addColorStop(0.65, '#eef4ff');
  fill.addColorStop(1, '#c9d8f2');
  ctx.fillStyle = fill;
  pointerParts(ctx, () => ctx.fill());
  // knuckle creases and the finger's edge against the palm
  ctx.strokeStyle = 'rgba(5,8,15,0.45)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(25, 36); ctx.lineTo(25, 42);
  ctx.moveTo(33.5, 38); ctx.lineTo(33.5, 44);
  ctx.moveTo(42.5, 40); ctx.lineTo(42.5, 45);
  ctx.stroke();
  // fingernail highlight
  ctx.fillStyle = 'rgba(0,229,255,0.22)';
  ctx.beginPath();
  ctx.roundRect(16, 9.5, 6, 7, 3);
  ctx.fill();
  // neon cuff
  ctx.fillStyle = css(COLORS.cyan);
  ctx.beginPath();
  ctx.roundRect(16.5, 58.5, 28, 7, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillRect(19, 60, 23, 1.6);
}

function projectile(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void): void {
  bakeTexture(scene, key, w, h, draw);
}

export function drawCoin(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.save();
  glow(ctx, COLORS.gold, 6);
  const pts: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + (i * Math.PI) / 3;
    pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  fillPoly(ctx, pts, css(COLORS.gold));
  ctx.restore();
  const inner: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + (i * Math.PI) / 3;
    inner.push(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55);
  }
  fillPoly(ctx, inner, css(0x8a5a00), css(0xfff0b0), 1.2);
}

export function drawHeart(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.save();
  glow(ctx, COLORS.red, 6);
  ctx.fillStyle = css(COLORS.red);
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.85);
  ctx.bezierCurveTo(x - s * 1.3, y - s * 0.1, x - s * 0.6, y - s * 1.1, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.3, y - s * 0.1, x, y + s * 0.85);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.ellipse(x - s * 0.38, y - s * 0.3, s * 0.18, s * 0.12, -0.6, 0, Math.PI * 2);
  ctx.fill();
}

/* ------------------------------------------------------------------ */
/* Runtime effects                                                     */
/* ------------------------------------------------------------------ */

interface ArcFx {
  pts: number[];
  ttl: number;
  life: number;
  color: number;
  width: number;
}

/** Radius of the ring in the frost wave texture. */
const FROST_RING_R = 84;

/** Most sparks of one colour alive at the same time. */
const SPARKS_MAX = 90;

/**
 * Pooled, lightweight combat effects. One shared Graphics object draws all
 * transient lines (tesla arcs, laser beams) and is cleared each frame.
 */
export class Effects {
  private readonly sparkEmitters = new Map<number, Phaser.GameObjects.Particles.ParticleEmitter>();
  private readonly trailEmitters = new Map<number, Phaser.GameObjects.Particles.ParticleEmitter>();
  private readonly smoke: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly exhaust: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly damageSmoke: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly fragments: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly fire: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly vapour: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly ringPool: ObjectPool<Phaser.GameObjects.Image>;
  private readonly flashPool: ObjectPool<Phaser.GameObjects.Image>;
  private readonly muzzlePool: ObjectPool<Phaser.GameObjects.Image>;
  private readonly textPool: ObjectPool<Phaser.GameObjects.BitmapText>;
  readonly gfx: Phaser.GameObjects.Graphics;
  /** Round lights on beam ends, reused every frame (filled circles in a Graphics are slow to draw). */
  private readonly dots: Phaser.GameObjects.Image[] = [];
  private dotsUsed = 0;
  private readonly arcs: ArcFx[] = [];
  private timeScale = 1;
  /** Share of the optional particles that is drawn: 1 normally, less while the device can't keep up. */
  private detail = 1;
  private frameAvg = 1 / 60;
  private detailTimer = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.gfx = scene.add.graphics().setDepth(DEPTH.EFFECT).setBlendMode(Phaser.BlendModes.ADD);
    this.exhaust = scene.add.particles(0, 0, 'fx_smoke', {
      lifespan: 500, speed: { min: 3, max: 9 },
      scale: { start: 0.18, end: 0.6 }, alpha: { start: 0.24, end: 0 },
      tint: 0x8795a8, emitting: false, maxParticles: 80,
    }).setDepth(DEPTH.ENEMY_SHADOW + 0.1);
    this.damageSmoke = scene.add.particles(0, 0, 'fx_smoke', {
      lifespan: { min: 600, max: 1000 }, speedX: { min: -8, max: 8 },
      speedY: { min: -28, max: -14 },
      scale: { start: 0.35, end: 1.1 }, alpha: { start: 0.65, end: 0 },
      tint: 0x646b78, emitting: false, maxParticles: 100,
    }).setDepth(DEPTH.EFFECT - 1);
    this.fragments = scene.add.particles(0, 0, 'fx_armor_fragment', {
      lifespan: { min: 420, max: 750 }, speed: { min: 55, max: 145 },
      rotate: { min: 0, max: 360 }, gravityY: 100,
      scale: { start: 0.9, end: 0.35 }, alpha: { start: 1, end: 0 },
      emitting: false, maxParticles: 80,
    }).setDepth(DEPTH.EFFECT - 1);
    // small flames licking up from burning machines
    this.fire = scene.add.particles(0, 0, 'fx_flame', {
      lifespan: { min: 260, max: 420 }, speedX: { min: -9, max: 9 }, speedY: { min: -46, max: -22 },
      scale: { start: 0.42, end: 0.06 }, alpha: { start: 0.85, end: 0 }, rotate: { min: 0, max: 360 },
      color: [0xffe9a0, 0xffa02e, 0xff4d14, 0x7a1808], blendMode: Phaser.BlendModes.ADD,
      emitting: false, maxParticles: 110,
    }).setDepth(DEPTH.ENEMY + 5);
    // steam when fire hits frost
    this.vapour = scene.add.particles(0, 0, 'fx_flame', {
      lifespan: { min: 380, max: 700 }, speed: { min: 14, max: 52 }, speedY: { min: -58, max: -14 },
      scale: { start: 0.35, end: 1.15 }, alpha: { start: 0.75, end: 0 }, tint: 0xe6f7ff,
      emitting: false, maxParticles: 60,
    }).setDepth(DEPTH.EFFECT - 1);
    this.smoke = scene.add
      .particles(0, 0, 'fx_smoke', {
        lifespan: { min: 500, max: 900 },
        speed: { min: 10, max: 40 },
        scale: { start: 0.8, end: 2.2 },
        alpha: { start: 0.5, end: 0 },
        emitting: false,
      })
      .setDepth(DEPTH.EFFECT - 1);

    this.ringPool = new ObjectPool(
      () => scene.add.image(0, 0, 'fx_ring').setDepth(DEPTH.EFFECT).setBlendMode(Phaser.BlendModes.ADD),
      (img) => img.setVisible(false),
    );
    this.flashPool = new ObjectPool(
      () => scene.add.image(0, 0, 'fx_flash').setDepth(DEPTH.EFFECT + 1).setBlendMode(Phaser.BlendModes.ADD),
      (img) => img.setVisible(false),
    );
    this.muzzlePool = new ObjectPool(
      () => scene.add.image(0, 0, 'fx_muzzle').setOrigin(0.05, 0.5).setDepth(DEPTH.EFFECT).setBlendMode(Phaser.BlendModes.ADD),
      (img) => img.setVisible(false),
    );
    this.textPool = new ObjectPool(
      () =>
        // bitmap text: a normal Text would redraw and re-upload its picture for every kill
        scene.add.bitmapText(0, 0, FONT_POPUP, '').setOrigin(0.5).setDepth(DEPTH.FLOAT),
      (t) => t.setVisible(false),
    );
  }

  private sparks(color: number): Phaser.GameObjects.Particles.ParticleEmitter {
    let e = this.sparkEmitters.get(color);
    if (!e) {
      e = this.scene.add
        .particles(0, 0, 'fx_spark', {
          lifespan: { min: 220, max: 520 },
          speed: { min: 60, max: 230 },
          scale: { start: 1, end: 0 },
          alpha: { start: 1, end: 0 },
          rotate: { min: 0, max: 360 },
          blendMode: Phaser.BlendModes.ADD,
          tint: color,
          emitting: false,
        })
        .setDepth(DEPTH.EFFECT);
      e.timeScale = this.timeScale;
      this.sparkEmitters.set(color, e);
    }
    return e;
  }

  private trails(color: number): Phaser.GameObjects.Particles.ParticleEmitter {
    let e = this.trailEmitters.get(color);
    if (!e) {
      e = this.scene.add
        .particles(0, 0, 'fx_dot', {
          lifespan: 320,
          speed: { min: 0, max: 12 },
          scale: { start: 0.7, end: 0 },
          alpha: { start: 0.75, end: 0 },
          blendMode: Phaser.BlendModes.ADD,
          tint: color,
          emitting: false,
        })
        .setDepth(DEPTH.PROJECTILE - 1);
      e.timeScale = this.timeScale;
      this.trailEmitters.set(color, e);
    }
    return e;
  }

  setTimeScale(scale: number): void {
    this.timeScale = scale;
    this.smoke.timeScale = scale;
    this.exhaust.timeScale = scale;
    this.damageSmoke.timeScale = scale;
    this.fragments.timeScale = scale;
    this.fire.timeScale = scale;
    this.vapour.timeScale = scale;
    for (const e of this.sparkEmitters.values()) e.timeScale = scale;
    for (const e of this.trailEmitters.values()) e.timeScale = scale;
  }

  /**
   * Watch the real frame time and thin out sparks and trails when a device
   * falls behind, so a crowded road stays smooth. `real` is in seconds.
   */
  watchLoad(real: number): void {
    this.frameAvg += (real - this.frameAvg) * 0.05;
    this.detailTimer -= real;
    if (this.detailTimer > 0) return;
    if (this.frameAvg > 1 / 50 && this.detail > 0.35) {
      this.detail = Math.max(0.35, this.detail - 0.25);
      this.detailTimer = 0.8;
    } else if (this.frameAvg < 1 / 57 && this.detail < 1) {
      // recover slowly, or it would swing back and forth
      this.detail = Math.min(1, this.detail + 0.1);
      this.detailTimer = 3;
    }
  }

  burst(x: number, y: number, color: number, count: number): void {
    const e = this.sparks(color);
    const n = Math.min(Math.ceil(count * this.detail), SPARKS_MAX - e.getAliveParticleCount());
    if (n > 0) e.explode(n, x, y);
  }

  trail(x: number, y: number, color: number): void {
    if (this.detail < 1 && Math.random() > this.detail) return;
    this.trails(color).emitParticleAt(x, y, 1);
  }

  puff(x: number, y: number, count = 2): void {
    this.smoke.explode(count, x, y);
  }

  /** One flame on a burning machine. `size` 1 suits a medium machine. */
  flame(x: number, y: number, size: number): void {
    this.fire.emitParticleAt(x, y, size > 1.1 ? 2 : 1);
  }

  /** Thermal shock: a burst of steam and ice splinters. */
  steam(x: number, y: number): void {
    this.vapour.explode(5, x, y);
    this.burst(x, y, COLORS.ice, 5);
    this.ring(x, y, 26, 0xffffff, 260);
  }

  engineExhaust(x: number, y: number, damaged: boolean): void {
    (damaged ? this.damageSmoke : this.exhaust).emitParticleAt(x, y, 1);
  }

  armorHit(x: number, y: number, piercing: boolean): void {
    this.burst(x, y, piercing ? COLORS.orange : 0xffe2a3, piercing ? 5 : 3);
    this.flash(x, y, piercing ? COLORS.orange : 0xfff0cc, piercing ? 0.55 : 0.25, 75);
  }

  tankDestruction(x: number, y: number, color: number, boss: boolean): void {
    this.explosion(x, y, boss ? 85 : 52, color);
    this.fragments.explode(boss ? 14 : 8, x, y);
    this.damageSmoke.explode(boss ? 7 : 4, x, y);
    // A short white core reads as a heavy impact without obscuring the battlefield.
    this.flash(x, y, 0xffeed1, boss ? 1.1 : 0.65, 90);
  }

  ring(x: number, y: number, radius: number, color: number, duration = 380): void {
    const img = this.ringPool.get();
    const target = radius / 56;
    img.setPosition(x, y).setVisible(true).setTint(color).setAlpha(1).setScale(target * 0.2);
    this.scene.tweens.add({
      targets: img,
      scale: target,
      alpha: 0,
      duration,
      ease: 'Cubic.easeOut',
      onComplete: () => this.ringPool.release(img),
    });
  }

  flash(x: number, y: number, color: number, scale = 1, duration = 110): void {
    const img = this.flashPool.get();
    img
      .setPosition(x, y)
      .setVisible(true)
      .setTint(color)
      .setAlpha(1)
      .setScale(scale)
      .setRotation(Math.random() * Math.PI);
    this.scene.tweens.add({
      targets: img,
      alpha: 0,
      scale: scale * 1.4,
      duration,
      onComplete: () => this.flashPool.release(img),
    });
  }

  /** Flash out of a barrel, in the direction it fires. */
  muzzle(x: number, y: number, angle: number, color: number, scale: number): void {
    const img = this.muzzlePool.get();
    img.setPosition(x, y).setRotation(angle).setTint(color).setAlpha(1).setScale(scale * 0.6, scale).setVisible(true);
    this.scene.tweens.add({
      targets: img, alpha: 0, scaleX: scale * 1.15, scaleY: scale * 0.5, duration: 110,
      onComplete: () => this.muzzlePool.release(img),
    });
  }

  /** Cryo pulse: a wave of ice splinters that turns a little as it spreads. */
  frostWave(x: number, y: number, radius: number, color: number): void {
    const img = this.ringPool.get();
    const target = radius / FROST_RING_R;
    img.setTexture('fx_frost_ring').setPosition(x, y).setVisible(true).setTint(color).setAlpha(1).setScale(target * 0.15).setRotation(0);
    this.scene.tweens.add({
      targets: img, scale: target, rotation: 0.18, alpha: { from: 1, to: 0 }, duration: 560, ease: 'Cubic.easeOut',
      onComplete: () => {
        img.setTexture('fx_ring').setRotation(0);
        this.ringPool.release(img);
      },
    });
  }

  explosion(x: number, y: number, radius: number, color: number): void {
    this.ring(x, y, radius, color, 420);
    this.flash(x, y, color, radius / 30, 180);
    this.burst(x, y, color, 14);
    this.burst(x, y, 0xffffff, 4);
    this.puff(x, y, 3);
  }

  /** Detonation of a hacked machine: cyan shockwave with a digital white core. */
  hackBlast(x: number, y: number, radius: number, perfect: boolean): void {
    this.ring(x, y, radius, COLORS.cyan, 460);
    this.ring(x, y, radius * 0.55, 0xffffff, 300);
    this.flash(x, y, COLORS.cyan, radius / 26, 200);
    this.burst(x, y, COLORS.cyan, perfect ? 30 : 20);
    this.burst(x, y, 0xffffff, perfect ? 10 : 6);
    this.puff(x, y, 2);
    if (perfect) {
      this.scene.time.delayedCall(90, () => this.ring(x, y, radius * 1.35, COLORS.cyan, 520));
      this.flash(x, y, 0xffffff, radius / 40, 140);
    }
  }

  popup(x: number, y: number, text: string, color = 0xffd34d): void {
    const t = this.textPool.get();
    t.setText(text).setTint(color).setPosition(x, y).setVisible(true).setAlpha(1).setScale(0.6);
    this.scene.tweens.add({
      targets: t,
      y: y - 34,
      scale: 1,
      duration: 260,
      ease: 'Back.easeOut',
    });
    this.scene.tweens.add({
      targets: t,
      alpha: 0,
      delay: 520,
      duration: 300,
      onComplete: () => this.textPool.release(t),
    });
  }

  /** Jagged lightning between two points. */
  arc(x1: number, y1: number, x2: number, y2: number, color: number, width = 2.4, life = 0.14): void {
    const pts: number[] = [x1, y1];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const segs = Math.max(3, Math.floor(len / 14));
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const off = (Math.random() - 0.5) * Math.min(22, len * 0.25);
      pts.push(x1 + dx * t + nx * off, y1 + dy * t + ny * off);
    }
    pts.push(x2, y2);
    this.arcs.push({ pts, ttl: life, life, color, width });
  }

  /** Clear the shared graphics and draw live arcs. Call once per frame before beams. */
  beginFrame(dt: number): void {
    const g = this.gfx;
    g.clear();
    for (let i = this.dotsUsed; i < this.dots.length; i++) this.dots[i].setVisible(false);
    this.dotsUsed = 0;
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const a = this.arcs[i];
      a.ttl -= dt;
      if (a.ttl <= 0) {
        this.arcs.splice(i, 1);
        continue;
      }
      const k = a.ttl / a.life;
      g.lineStyle(a.width * 3, a.color, 0.18 * k);
      this.strokePts(a.pts);
      g.lineStyle(a.width, a.color, 0.9 * k);
      this.strokePts(a.pts);
      g.lineStyle(Math.max(1, a.width * 0.4), 0xffffff, k);
      this.strokePts(a.pts);
    }
  }

  /** A round light for this frame only. */
  dot(x: number, y: number, radius: number, color: number, alpha: number): void {
    let img = this.dots[this.dotsUsed];
    if (!img) {
      img = this.scene.add.image(0, 0, 'fx_dot').setDepth(DEPTH.EFFECT).setBlendMode(Phaser.BlendModes.ADD);
      this.dots.push(img);
    }
    this.dotsUsed++;
    img.setPosition(x, y).setScale((radius * 1.3) / 8).setTint(color).setAlpha(alpha).setVisible(true);
  }

  private strokePts(pts: number[]): void {
    const g = this.gfx;
    g.beginPath();
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.strokePath();
  }

  /** Draw a laser beam for this frame. `power` 0..1 controls thickness. */
  beam(x1: number, y1: number, x2: number, y2: number, color: number, power: number, t: number): void {
    const g = this.gfx;
    const wobble = 1 + Math.sin(t * 40) * 0.15;
    const w = (1 + power * 4.5) * wobble;
    g.lineStyle(w * 3.2, color, 0.12 + power * 0.12);
    g.lineBetween(x1, y1, x2, y2);
    g.lineStyle(w, color, 0.5 + power * 0.4);
    g.lineBetween(x1, y1, x2, y2);
    if (power > 0.3) {
      g.lineStyle(Math.max(1, w * 0.35), 0xffffff, power);
      g.lineBetween(x1, y1, x2, y2);
      this.dot(x2, y2, 4 + power * 5 * wobble, color, 0.7 * power);
      this.dot(x2, y2, 2 + power * 2, 0xffffff, power);
    }
    this.dot(x1, y1, 2 + power * 3, color, 0.8);
  }

  destroy(): void {
    this.arcs.length = 0;
  }
}
