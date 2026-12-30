import Phaser from 'phaser';
import { COLORS, css } from '../config';
import type { Enemy } from '../entities/Enemy';
import type { ViewBounds } from '../utils/View';
import { bakeShape, drawPanel, text } from './widgets';

const W = 400;
const H = 58;
const PAD = 8;
const BAR_W = W - 36;
const BAR_H = 12;

/**
 * Health bar of the leading boss, at the top centre (the wave banner's place).
 * Gold notches mark where the Rail Walker's next plates break off. Baked art and
 * plain rectangles only, so it costs next to nothing per frame.
 */
export class BossBar extends Phaser.GameObjects.Container {
  private readonly label: Phaser.GameObjects.Text;
  private readonly fill: Phaser.GameObjects.Rectangle;
  /** Trails behind the fill, so big hits are easy to see. */
  private readonly lag: Phaser.GameObjects.Rectangle;
  private readonly notches: Phaser.GameObjects.Rectangle[] = [];
  private boss: Enemy | null = null;
  private lagK = 1;

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0);
    scene.add.existing(this);
    this.setDepth(29).setVisible(false);
    const bg = scene.add.image(0, 0, bakeShape(scene, 'boss_bar', W + PAD * 2, H + PAD * 2, (g) => {
      drawPanel(g, PAD, PAD, W, H, { color: COLORS.red, fillAlpha: 0.94, corners: false, glow: false, radius: 12 });
      g.fillStyle(0x05080f, 1);
      g.fillRect(PAD + 18 - 2, PAD + 36 - 2, BAR_W + 4, BAR_H + 4);
    }));
    const y = -H / 2 + 36 + BAR_H / 2;
    this.label = text(scene, 0, -H / 2 + 19, '', 18, COLORS.white).setOrigin(0.5);
    this.lag = scene.add.rectangle(-BAR_W / 2, y, BAR_W, BAR_H, 0xffd9ec).setOrigin(0, 0.5);
    this.fill = scene.add.rectangle(-BAR_W / 2, y, BAR_W, BAR_H, COLORS.red).setOrigin(0, 0.5);
    this.add([bg, this.label, this.lag, this.fill]);
    for (let i = 0; i < 3; i++) {
      const notch = scene.add.rectangle(0, y, 4, BAR_H + 6, COLORS.gold).setVisible(false);
      this.notches.push(notch);
      this.add(notch);
    }
  }

  layout(view: ViewBounds): void {
    this.setPosition(view.left + view.width / 2, view.top + 16 + H / 2);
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
    if (boss !== this.boss) {
      this.boss = boss;
      this.lagK = k;
      this.label.setText(boss.def.name.toUpperCase()).setColor(css(boss.def.color));
      this.fill.setFillStyle(boss.def.color);
    }
    this.lagK = Math.max(k, this.lagK - dt * 0.35);
    this.fill.setScale(k, 1);
    this.lag.setScale(this.lagK, 1);
    const steps = (boss.def.plates?.count ?? 0) + 1;
    for (let i = 0; i < this.notches.length; i++) {
      this.notches[i].setVisible(i < boss.plates).setX(-BAR_W / 2 + (BAR_W * (i + 1)) / steps);
    }
  }
}
