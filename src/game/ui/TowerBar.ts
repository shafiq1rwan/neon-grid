import Phaser from 'phaser';
import { COLORS, FONT, css } from '../config';
import { sfx } from '../audio/SoundSystem';
import { sellRefundRate } from '../data/perks';
import { TOWERS, type TowerDef, type TowerLevel, type TowerType } from '../data/towers';
import type { Tower } from '../entities/Tower';
import { fillRR, type Ctx } from '../rendering/CanvasKit';
import { iconKey } from '../rendering/TowerRenderer';
import type { TargetMode } from '../systems/TargetingSystem';
import { tapText } from '../utils/InputWords';
import { TOWER_BAR_H, type ViewBounds } from '../utils/View';
import { text } from './widgets';

const H = TOWER_BAR_H;
const KEY = 'ui_tower_bar';
/** Middle of the bar's content (its top edge has a 4 px lip). */
const MID = H / 2 + 2;
const TOP = 12;
const BTN_H = H - 22;
const GAP = 10;
const EDGE = 14;
const PICTURE = 128;

const ROLES: Record<TowerType, string> = {
  pulse: 'Rapid fire', cannon: 'Anti-armor', missile: 'Splash damage', tesla: 'Chain lightning',
  laser: 'Piercing beam', flame: 'Burns groups', cryo: 'Freeze & slow',
};
const MODES: Record<TargetMode, string> = { first: 'FIRST', strongest: 'STRONGEST', closest: 'CLOSEST' };

export interface TowerBarActions {
  pick(type: TowerType): void;
  target(): void;
  upgrade(): void;
  sell(): void;
  close(): void;
}

interface Spot {
  zone: Phaser.GameObjects.Zone;
  x: number;
  w: number;
  enabled: boolean;
  run: () => void;
}

interface Stat {
  label: string;
  value: (l: TowerLevel) => number;
  format: (v: number) => string;
  /** Shown as a percentage of the current value ("+14%"). */
  relative?: boolean;
  lowerBetter?: boolean;
}

const number = (v: number): string => `${Math.round(v * 10) / 10}`;
const seconds = (v: number): string => `${number(v)}s`;
const percent = (v: number): string => `${Math.round(v * 100)}%`;

function statsOf(def: TowerDef): Stat[] {
  const damage: Stat = { label: 'Damage', value: (l) => l.damage, format: number };
  const range: Stat = { label: 'Range', value: (l) => l.range, format: number };
  switch (def.attack) {
    case 'frost': return [
      { label: 'Slow', value: (l) => l.slow ?? 0, format: percent },
      { label: 'Time', value: (l) => l.slowDuration ?? 0, format: seconds }, range,
    ];
    case 'chain': return [damage, { label: 'Targets', value: (l) => l.chainCount ?? 1, format: number }, range];
    case 'missile': return [damage, { label: 'Splash', value: (l) => l.splashRadius ?? 0, format: number }, range];
    case 'beam': return [damage, { label: 'Warm-up', value: (l) => l.warmup ?? 0, format: seconds, lowerBetter: true }, range];
    case 'flame': return [damage, { label: 'Burn', value: (l) => l.burn ?? 0, format: number }, range];
    default: return [damage, { label: 'Speed', value: (l) => 1 / l.fireInterval, format: (v) => `${number(v)}/s`, relative: true }, range];
  }
}

/** What the next level adds, or the final values at the top level. */
function statLine(tower: Tower): { label: string; value: string; good: boolean }[] {
  const next = tower.nextStats;
  const out: { label: string; value: string; good: boolean }[] = [];
  for (const s of statsOf(tower.def)) {
    const now = s.value(tower.stats);
    if (!next) {
      out.push({ label: s.label, value: s.format(now), good: false });
      continue;
    }
    const delta = s.value(next) - now;
    if (delta === 0) continue;
    const amount = s.relative ? percent(Math.abs(delta) / now) : s.format(Math.abs(delta));
    out.push({ label: s.label, value: `${delta > 0 ? '+' : '−'}${amount}`, good: s.lowerBetter ? delta < 0 : delta > 0 });
  }
  return out;
}

/**
 * The bar along the bottom of the battle screen; the map sits above it and is
 * never covered. It shows every tower the sector allows, or the selected
 * tower's upgrade, target and sell controls.
 *
 * Everything is painted into one texture and repainted only when something
 * changes, so the bar costs a single draw per frame (a texture per label would
 * nearly double a phone's draw calls).
 */
export class TowerBar {
  private readonly image: Phaser.GameObjects.Image;
  private readonly blocker: Phaser.GameObjects.Zone;
  private readonly spots: Spot[] = [];
  private used = 0;
  /** "Tap a free platform", above the card of the tower being placed. */
  private readonly prompt: Phaser.GameObjects.Text;
  private tower: Tower | null = null;
  private left = 0;
  private top = 0;
  private width = 0;
  private dirty = true;
  private pressed = -1;
  // what the picture shows now (compared every frame, without allocating)
  private shownAfford = -1;
  private shownArmed: TowerType | null = null;
  private shownLevel = 0;
  private shownMode: TargetMode = 'first';

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly towers: readonly TowerType[],
    private readonly actions: TowerBarActions,
  ) {
    if (scene.textures.exists(KEY)) scene.textures.remove(KEY);
    this.image = scene.add.image(0, 0, '__DEFAULT').setOrigin(0).setDepth(20);
    // taps between the buttons must not reach the map
    this.blocker = scene.add.zone(0, 0, 1, 1).setInteractive().setDepth(20);
    this.prompt = text(scene, 0, 0, tapText('Tap a free platform'), 20, COLORS.text, { stroke: '#05080f', strokeThickness: 6 })
      .setOrigin(0.5).setDepth(21).setVisible(false);
  }

  layout(view: ViewBounds): void {
    this.left = view.left;
    this.top = view.bottom - H;
    this.blocker.setPosition(view.left + view.width / 2, this.top + H / 2).setSize(view.width, H);
    const width = Math.ceil(view.width);
    if (width !== this.width) {
      this.width = width;
      this.image.setTexture('__DEFAULT');
      if (this.scene.textures.exists(KEY)) this.scene.textures.remove(KEY);
      this.scene.textures.createCanvas(KEY, width, H);
      this.image.setTexture(KEY);
    }
    this.image.setPosition(this.left, this.top);
    this.dirty = true;
  }

  /** Show this tower's controls, or the build cards when null. */
  show(tower: Tower | null): void {
    if (tower !== this.tower) {
      this.pressed = -1;
      this.scene.tweens.killTweensOf(this.image);
      this.image.setAlpha(0.5);
      this.scene.tweens.add({ targets: this.image, alpha: 1, duration: 140 });
    }
    this.tower = tower;
    this.dirty = true;
  }

  /** Repaint if anything shown has changed. */
  update(credits: number, armed: TowerType | null): void {
    const t = this.tower;
    let afford = 0;
    if (t) afford = t.nextStats && credits >= t.nextStats.cost ? 1 : 0;
    else for (let i = 0; i < this.towers.length; i++) if (credits >= TOWERS[this.towers[i]].levels[0].cost) afford |= 1 << i;
    if (!this.dirty && afford === this.shownAfford && armed === this.shownArmed
      && (!t || (t.level === this.shownLevel && t.targeting === this.shownMode))) return;
    this.dirty = false;
    this.shownAfford = afford;
    this.shownArmed = armed;
    this.shownLevel = t?.level ?? 0;
    this.shownMode = t?.targeting ?? 'first';
    this.paint();
  }

  /** Where the tutorial points: the top of a tower's card, over its picture. */
  cardPoint(type: TowerType): { x: number; y: number } {
    const { x0, cardW } = this.cards();
    return { x: this.left + x0 + Math.max(0, this.towers.indexOf(type)) * (cardW + 8) + 40, y: this.top + 24 };
  }

  /** The player tried something they can't pay for. */
  shake(): void {
    this.scene.tweens.killTweensOf(this.image);
    this.image.setAlpha(1).setX(this.left);
    this.scene.tweens.add({ targets: this.image, x: this.left + 5, duration: 45, yoyo: true, repeat: 2 });
  }

  /* Painting -------------------------------------------------------- */

  private cards(): { x0: number; cardW: number } {
    const n = this.towers.length;
    const cardW = Math.floor(Math.min(240, (this.width - EDGE * 2 - 8 * (n - 1)) / n));
    return { x0: Math.round((this.width - n * cardW - 8 * (n - 1)) / 2), cardW };
  }

  private paint(): void {
    const canvas = this.scene.textures.get(KEY) as Phaser.Textures.CanvasTexture;
    const ctx = canvas.getContext();
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#0b1322';
    ctx.fillRect(0, 0, this.width, H);
    ctx.fillStyle = '#18243c';
    ctx.fillRect(0, 0, this.width, 4);
    ctx.fillStyle = css(0x3b5273);
    ctx.fillRect(0, 0, this.width, 2);
    this.used = 0;
    this.prompt.setVisible(false);
    if (this.tower) this.paintTower(ctx, this.tower);
    else this.paintCards(ctx);
    ctx.restore();
    canvas.refresh();
    for (let i = this.used; i < this.spots.length; i++) this.spots[i].zone.disableInteractive();
  }

  private paintCards(ctx: Ctx): void {
    const { x0, cardW } = this.cards();
    const wide = cardW >= 195;
    this.towers.forEach((type, i) => {
      const def = TOWERS[type];
      const x = x0 + i * (cardW + 8);
      const ok = (this.shownAfford & (1 << i)) !== 0;
      const armed = this.shownArmed === type;
      this.box(ctx, x, 9, cardW, H - 17, ok || armed ? def.color : 0x2a3550, armed ? 0x223556 : 0x111b30, armed ? 3 : 1.5);
      ctx.globalAlpha = ok ? 1 : 0.4;
      this.picture(ctx, iconKey(type, 1), x + (wide ? 41 : 35), MID - 1, wide ? 0.58 : 0.5);
      ctx.globalAlpha = 1;
      const tx = x + (wide ? 82 : 67);
      this.write(ctx, def.name.replace(' Tower', ''), tx, wide ? 23 : 33, 20, ok ? def.color : COLORS.textDim);
      if (wide) this.write(ctx, ROLES[type], tx, 45, 17, ok ? COLORS.text : COLORS.textDim, 'left', false);
      const cy = wide ? 68 : 61;
      this.coin(ctx, tx + 9, cy, 0.56, ok);
      this.write(ctx, `${def.levels[0].cost}`, tx + 23, cy, 20, ok ? COLORS.gold : COLORS.red);
      this.spot(i, x, cardW, ok || armed, () => this.actions.pick(type));
      if (armed) {
        const half = this.prompt.width / 2 + 10;
        this.prompt.setVisible(true).setPosition(
          Phaser.Math.Clamp(this.left + x + cardW / 2, this.left + half, this.left + this.width - half), this.top - 20);
      }
    });
  }

  private paintTower(ctx: Ctx, t: Tower): void {
    const wide = this.width >= 1400;
    const next = t.nextStats;
    const affordable = this.shownAfford === 1;
    this.picture(ctx, iconKey(t.def.type, t.level), 62, MID - 1, 0.66);
    this.write(ctx, t.def.name, 116, MID - 17, 24, t.def.color);
    this.write(ctx, `LV ${t.level}`, 116, MID + 17, 18, COLORS.textDim);
    for (let i = 0; i < 3; i++) fillRR(ctx, 166 + i * 30, MID + 12, 24, 10, 3, css(i < t.level ? t.def.color : 0x2b3a57));

    // from the right edge: close, sell, upgrade, target
    let x = this.width - EDGE - 52;
    ctx.strokeStyle = css(COLORS.textDim);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(x + 26 - 8, MID - 8 * s);
      ctx.lineTo(x + 26 + 8, MID + 8 * s);
    }
    ctx.stroke();
    this.spot(0, x - 4, 52 + EDGE + 4, true, () => this.actions.close());

    const sellW = wide ? 150 : 116;
    x -= GAP + sellW;
    this.box(ctx, x, TOP, sellW, BTN_H, 0x4a5a78, 0x101828, 1.5, 1);
    this.write(ctx, 'SELL', x + sellW / 2, MID - 13, 20, COLORS.text, 'center');
    this.price(ctx, `+${Math.floor(t.invested * sellRefundRate())}`, x + sellW / 2, MID + 13);
    this.spot(1, x, sellW, true, () => this.actions.sell());

    const upW = wide ? 590 : 530;
    x -= GAP + upW;
    this.box(ctx, x, TOP, upW, BTN_H, affordable ? COLORS.green : 0x3a4560, affordable ? 0x10301f : 0x111a2a, 1.5, 2);
    this.write(ctx, next ? `UPGRADE TO LV ${t.level + 1}` : 'MAX LEVEL', x + 22, MID - 14, 20, next ? COLORS.text : t.def.color);
    let sx = x + 22;
    for (const s of statLine(t)) {
      sx += this.write(ctx, s.label, sx, MID + 14, 18, affordable || !next ? COLORS.text : COLORS.textDim, 'left', false) + 7;
      sx += this.write(ctx, s.value, sx, MID + 14, 18, s.good ? COLORS.green : COLORS.text) + 22;
    }
    if (next) {
      const w = this.write(ctx, `${next.cost}`, x + upW - 20, MID, 25, affordable ? COLORS.gold : COLORS.red, 'right');
      this.coin(ctx, x + upW - 20 - w - 17, MID, 0.72, affordable);
    }
    this.spot(2, x, upW, affordable, () => this.actions.upgrade());

    // the Cryo Tower freezes everything in range, so it has no target to choose
    if (t.def.attack === 'frost') return;
    const aimW = wide ? 210 : 165;
    x -= GAP + aimW;
    this.box(ctx, x, TOP, aimW, BTN_H, 0x3f7f98, 0x101c30, 1.5, 3);
    this.write(ctx, 'TARGET', x + aimW / 2, MID - 13, 17, COLORS.textDim, 'center');
    this.write(ctx, MODES[t.targeting], x + aimW / 2, MID + 12, 20, COLORS.cyan, 'center');
    this.spot(3, x, aimW, true, () => this.actions.target());
  }

  private box(ctx: Ctx, x: number, y: number, w: number, h: number, edge: number, fill: number, line: number, spot = -1): void {
    const down = spot >= 0 ? spot === this.pressed : this.used === this.pressed;
    fillRR(ctx, x, y, w, h, 9, css(fill), css(edge, 0.85), line);
    if (down) fillRR(ctx, x, y, w, h, 9, 'rgba(255,255,255,0.12)');
  }

  private write(ctx: Ctx, value: string, x: number, y: number, size: number, color: number, align: CanvasTextAlign = 'left', bold = true): number {
    ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.fillStyle = css(color);
    ctx.fillText(value, x, y + 1);
    return ctx.measureText(value).width;
  }

  /** Coin and amount, centred on x. */
  private price(ctx: Ctx, value: string, x: number, y: number): void {
    ctx.font = `bold 19px ${FONT}`;
    const w = 25 + ctx.measureText(value).width;
    this.coin(ctx, x - w / 2 + 9, y, 0.56, true);
    this.write(ctx, value, x - w / 2 + 25, y, 19, COLORS.gold);
  }

  private coin(ctx: Ctx, x: number, y: number, scale: number, on: boolean): void {
    ctx.globalAlpha = on ? 1 : 0.4;
    this.picture(ctx, 'ui_coin', x, y, scale, 32);
    ctx.globalAlpha = 1;
  }

  /** Copy baked art out of the battle atlas. */
  private picture(ctx: Ctx, key: string, x: number, y: number, scale: number, size = PICTURE): void {
    const f = this.scene.textures.getFrame(key);
    const d = size * scale;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(f.source.image as HTMLCanvasElement, f.cutX, f.cutY, f.cutWidth, f.cutHeight, x - d / 2, y - d / 2, d, d);
  }

  /* Input ----------------------------------------------------------- */

  /** Tap area over a painted button (full bar height, easier for thumbs). */
  private spot(index: number, x: number, w: number, enabled: boolean, run: () => void): void {
    const s = this.spots[index] ?? this.addSpot(index);
    s.x = x;
    s.w = w;
    s.enabled = enabled;
    s.run = run;
    s.zone.setPosition(this.left + x + w / 2, this.top + H / 2).setSize(w, H).setInteractive();
    this.used = index + 1;
  }

  private addSpot(index: number): Spot {
    const zone = this.scene.add.zone(0, 0, 1, H).setInteractive({ useHandCursor: true }).setDepth(20.5);
    const spot: Spot = { zone, x: 0, w: 0, enabled: true, run: () => undefined };
    zone.on('pointerdown', () => {
      if (!spot.enabled) {
        sfx.play('error');
        this.shake();
        return;
      }
      this.pressed = index;
      this.dirty = true;
    });
    zone.on('pointerout', () => this.release(index));
    zone.on('pointerup', () => {
      if (this.release(index)) spot.run();
    });
    this.spots[index] = spot;
    return spot;
  }

  private release(index: number): boolean {
    if (this.pressed !== index) return false;
    this.pressed = -1;
    this.dirty = true;
    return true;
  }
}
