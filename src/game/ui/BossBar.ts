import Phaser from 'phaser';
import { COLORS, FONT, css } from '../config';
import { ENEMIES, type EnemyDef } from '../data/enemies';
import type { Enemy } from '../entities/Enemy';
import { bakeTexture, fillPoly, shade } from '../rendering/CanvasKit';
import type { ViewBounds } from '../utils/View';

/** Room around the bar in its texture, for the outline and the slant. */
const PAD = 12;
const TOP = 12;
const BAR_Y = 28;
const DARK = 0x070b15;
const LOST = 0xffd9ec;

/** The mini-boss (the one with armor plates) gets a smaller bar than the main boss. */
const sizeOf = (def: EnemyDef) => (def.plates ? { w: 300, h: 12, slant: 8 } : { w: 372, h: 16, slant: 8 });
const keyOf = (def: EnemyDef): string => `boss_bar_${def.type}`;

/**
 * Health bar of the leading boss, at the top centre (the wave banner's place):
 * a name, a MINI-BOSS / BOSS tag and a slanted bar, with no box around them.
 * The Rail Walker's bar has one gold part per armor plate and a red part for
 * its body; the main boss is all red with a mark at each quarter.
 * Names and frames are baked; the health is a few flat triangles, redrawn only
 * when it changes.
 */
export class BossBar extends Phaser.GameObjects.Container {
  private readonly frame: Phaser.GameObjects.Image;
  private readonly health: Phaser.GameObjects.Graphics;
  private boss: Enemy | null = null;
  private k = 1;
  /** Trails behind the health, so big hits are easy to see. */
  private lagK = 1;

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0);
    scene.add.existing(this);
    this.setDepth(29).setVisible(false);
    for (const def of Object.values(ENEMIES)) if (def.boss) this.bakeFrame(def);
    this.frame = scene.add.image(0, 0, '__DEFAULT').setOrigin(0.5, 0);
    this.health = scene.add.graphics();
    this.add([this.frame, this.health]);
  }

  layout(view: ViewBounds): void {
    this.setPosition(Math.round(view.left + view.width / 2), view.top + TOP);
  }

  /** `covered` hides the bar while a banner or card uses the same spot. */
  update(enemies: readonly Enemy[], covered: boolean, dt: number): void {
    let boss: Enemy | null = null;
    for (const e of enemies) {
      if (e.alive && e.def.boss && (!boss || e.dist > boss.dist)) boss = e;
    }
    this.setVisible(boss !== null && !covered);
    if (!boss) {
      this.boss = null;
      return;
    }
    const k = Phaser.Math.Clamp(boss.hp / boss.maxHp, 0, 1);
    const fresh = boss !== this.boss;
    if (fresh) {
      this.boss = boss;
      this.lagK = k;
      this.frame.setTexture(keyOf(boss.def));
    }
    const lagK = Math.max(k, this.lagK - dt * 0.35);
    if (!fresh && k === this.k && lagK === this.lagK) return;
    this.k = k;
    this.lagK = lagK;
    this.drawHealth(boss.def);
  }

  private drawHealth(def: EnemyDef): void {
    const { h } = sizeOf(def);
    const { k, lagK } = this;
    const parts = def.plates ? def.plates.count + 1 : 4;
    const body = def.plates ? 1 / parts : 1;
    this.health.clear();
    if (lagK > k) this.slab(def, k, lagK, 0, h, LOST);
    this.stretch(def, 0, Math.min(k, body), COLORS.red);
    if (k > body) this.stretch(def, body, k, COLORS.gold);
    // gaps between the armor parts, thinner quarter marks on the main boss
    const half = (def.plates ? 2 : 1) / sizeOf(def).w;
    for (let i = 1; i < parts; i++) this.slab(def, i / parts - half, i / parts + half, 0, h, DARK);
  }

  /** Part of the bar in one color, with a darker lower half. */
  private stretch(def: EnemyDef, from: number, to: number, color: number): void {
    const { h } = sizeOf(def);
    this.slab(def, from, to, 0, h / 2, color);
    this.slab(def, from, to, h / 2, h, shade(color, 0.8));
  }

  /** Slanted slice of the bar: `from`–`to` along it, `y0`–`y1` down it. */
  private slab(def: EnemyDef, from: number, to: number, y0: number, y1: number, color: number): void {
    if (to <= from) return;
    const { w, h, slant } = sizeOf(def);
    const a = -w / 2 + w * from;
    const b = -w / 2 + w * to;
    const s0 = slant * (1 - y0 / h);
    const s1 = slant * (1 - y1 / h);
    this.health.fillStyle(color, 1);
    this.health.fillTriangle(a + s0, BAR_Y + y0, b + s0, BAR_Y + y0, b + s1, BAR_Y + y1);
    this.health.fillTriangle(a + s0, BAR_Y + y0, b + s1, BAR_Y + y1, a + s1, BAR_Y + y1);
  }

  private bakeFrame(def: EnemyDef): void {
    if (this.scene.textures.exists(keyOf(def))) return;
    const { w, h, slant } = sizeOf(def);
    const edge = def.plates ? COLORS.orange : COLORS.red;
    bakeTexture(this.scene, keyOf(def), w + PAD * 2, BAR_Y + h + PAD, (ctx) => {
      ctx.font = `bold 18px ${FONT}`;
      ctx.textBaseline = 'middle';
      const label = (value: string, x: number, align: CanvasTextAlign, color: number): void => {
        ctx.textAlign = align;
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(5,8,15,0.95)';
        ctx.strokeText(value, x, 13);
        ctx.fillStyle = css(color);
        ctx.fillText(value, x, 13);
      };
      label(def.name.toUpperCase(), PAD + slant, 'left', COLORS.white);
      label(def.plates ? 'MINI-BOSS' : 'BOSS', PAD + w + slant - 2, 'right', edge);
      const l = PAD;
      const r = PAD + w;
      const b = BAR_Y + h;
      fillPoly(ctx, [l + slant - 3, BAR_Y - 3, r + slant + 3, BAR_Y - 3, r + 3, b + 3, l - 3, b + 3], css(DARK), css(edge, 0.75), 1.5);
      fillPoly(ctx, [l + slant, BAR_Y, r + slant, BAR_Y, r, b, l, b], '#182136');
    });
  }
}
