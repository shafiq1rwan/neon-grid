import Phaser from 'phaser';
import { COLORS, FONT, css } from '../config';
import { sfx } from '../audio/SoundSystem';
import { sellRefundRate } from '../data/perks';
import { TOWERS, type TowerDef, type TowerLevel, type TowerType } from '../data/towers';
import type { Tower } from '../entities/Tower';
import { fillRR, type Ctx } from '../rendering/CanvasKit';
import { iconKey } from '../rendering/TowerRenderer';
import type { TargetMode } from '../systems/TargetingSystem';
import type { ViewBounds } from '../utils/View';

/** Height with a tower's controls. */
const H = 90;
const KEY = 'ui_tower_bar';
/** Middle of those controls (the top edge has a 4 px lip). */
const MID = H / 2 + 2;
const TOP = 12;
const BTN_H = H - 22;
const GAP = 10;
const EDGE = 14;
/** Room for the close button at the right end. */
const CLOSE_W = 58;
/** Seconds to slide in or out. */
const SLIDE = 0.14;
/** Quiet outline, as on the stats panel. */
const LINE = 0x344963;
const PICTURE = 128;

const CARD_H = 70;
const CARD_GAP = 8;
const CARDS_TOP = 13;

/** What each tower does, in two words: one line on its card. */
const ROLES: Record<TowerType, string> = {
  pulse: 'Rapid fire', cannon: 'Breaks armor', missile: 'Splash damage', tesla: 'Chain lightning',
  laser: 'Piercing beam', flame: 'Burns groups', cryo: 'Slows groups',
};
/** Up to six towers share one row; more go in rows of five, and past ten in rows of six. */
const columns = (count: number): number => (count <= 6 ? count : count <= 10 ? 5 : 6);
const MODES: Record<TargetMode, string> = { first: 'FIRST', strongest: 'STRONGEST', closest: 'CLOSEST' };

export interface TowerBarActions {
  build(type: TowerType): void;
  /** Show this tower's range on the selected platform; null hides it. */
  preview(type: TowerType | null): void;
  target(): void;
  upgrade(): void;
  sell(): void;
  close(): void;
}

interface Spot {
  zone: Phaser.GameObjects.Zone;
  enabled: boolean;
  type: TowerType | null;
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
 * The panel that slides up from the bottom when a platform is tapped: every
 * tower the sector allows, with what it does, on a free platform; or the
 * upgrade, target and sell controls of the tower standing there. The fight goes
 * on, and nothing is shown while no platform is selected.
 *
 * Everything is painted into one texture and repainted only when something
 * changes, so the panel costs a single draw per frame (a texture per label
 * would nearly double a phone's draw calls).
 */
export class TowerBar {
  /** How far the panel has slid in, 0 to 1. */
  open = 0;
  /** Height of what is shown now. */
  height = H;
  private readonly image: Phaser.GameObjects.Image;
  private readonly blocker: Phaser.GameObjects.Zone;
  private readonly spots: Spot[] = [];
  private used = 0;
  private shown = false;
  private tower: Tower | null = null;
  private readonly cardsH: number;
  private left = 0;
  private bottom = 0;
  private width = 0;
  private dirty = true;
  private pressed = -1;
  // what the picture shows now (compared every frame, without allocating)
  private shownAfford = -1;
  private shownLevel = 0;
  private shownMode: TargetMode = 'first';

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly towers: readonly TowerType[],
    private readonly actions: TowerBarActions,
  ) {
    const rows = Math.ceil(towers.length / columns(towers.length));
    this.cardsH = CARDS_TOP + rows * (CARD_H + CARD_GAP) + 3;
    if (scene.textures.exists(KEY)) scene.textures.remove(KEY);
    this.image = scene.add.image(0, 0, '__DEFAULT').setOrigin(0).setDepth(20).setVisible(false);
    // taps between the buttons must not reach the map
    this.blocker = scene.add.zone(0, 0, 1, 1).setInteractive().setDepth(20);
    this.blocker.disableInteractive();
  }

  layout(view: ViewBounds): void {
    this.left = view.left;
    this.bottom = view.bottom;
    const width = Math.ceil(view.width);
    if (width !== this.width) {
      this.width = width;
      this.image.setTexture('__DEFAULT');
      if (this.scene.textures.exists(KEY)) this.scene.textures.remove(KEY);
      this.scene.textures.createCanvas(KEY, width, Math.max(H, this.cardsH));
      this.image.setTexture(KEY);
    }
    this.place();
    this.dirty = true;
  }

  /** Open with this tower's controls, or with the towers to build when null. */
  show(tower: Tower | null): void {
    this.pressed = -1;
    this.shown = true;
    this.tower = tower;
    this.height = tower ? H : this.cardsH;
    this.dirty = true;
    this.blocker.setPosition(this.left + this.width / 2, this.bottom - this.height / 2).setSize(this.width, this.height).setInteractive();
  }

  close(): void {
    if (!this.shown) return;
    this.shown = false;
    this.pressed = -1;
    this.blocker.disableInteractive();
    for (const s of this.spots) s.zone.disableInteractive();
  }

  /** Slide, and repaint if anything shown has changed. */
  update(credits: number, dt: number): void {
    const goal = this.shown ? 1 : 0;
    if (this.open !== goal) {
      this.open = this.shown ? Math.min(1, this.open + dt / SLIDE) : Math.max(0, this.open - dt / SLIDE);
      this.place();
    }
    // closing keeps the last picture; a sold tower has nothing left to read
    if (!this.shown) return;
    const t = this.tower;
    let afford = 0;
    if (t) afford = t.nextStats && credits >= t.nextStats.cost ? 1 : 0;
    else for (let i = 0; i < this.towers.length; i++) if (credits >= TOWERS[this.towers[i]].levels[0].cost) afford |= 1 << i;
    if (!this.dirty && afford === this.shownAfford
      && (!t || (t.level === this.shownLevel && t.targeting === this.shownMode))) return;
    this.dirty = false;
    this.shownAfford = afford;
    this.shownLevel = t?.level ?? 0;
    this.shownMode = t?.targeting ?? 'first';
    this.paint();
    this.place();
  }

  private place(): void {
    this.image.setVisible(this.open > 0).setPosition(this.left, Math.round(this.bottom - this.height * this.open));
  }

  /** Where the tutorial points: the top of a tower's card, over its picture. */
  cardPoint(type: TowerType): { x: number; y: number } {
    const { x, y } = this.card(Math.max(0, this.towers.indexOf(type)));
    return { x: this.left + x + 40, y: this.bottom - this.height + y + 14 };
  }

  /** The player tried something they can't pay for. */
  shake(): void {
    this.scene.tweens.killTweensOf(this.image);
    this.image.setAlpha(1).setX(this.left);
    this.scene.tweens.add({ targets: this.image, x: this.left + 5, duration: 45, yoyo: true, repeat: 2 });
  }

  /* Painting -------------------------------------------------------- */

  /** Card `i` inside the panel. The last row starts at the left, where new towers will join it. */
  private card(i: number): { x: number; y: number; w: number } {
    const cols = columns(this.towers.length);
    const gaps = CARD_GAP * (cols - 1);
    const room = this.width - EDGE * 2 - CLOSE_W;
    const w = Math.floor(Math.min(330, (room - gaps) / cols));
    const total = cols * w + gaps;
    const x0 = Math.round(Math.min((this.width - total) / 2, EDGE + room - total));
    return { x: x0 + (i % cols) * (w + CARD_GAP), y: CARDS_TOP + Math.floor(i / cols) * (CARD_H + CARD_GAP), w };
  }

  private paint(): void {
    const canvas = this.scene.textures.get(KEY) as Phaser.Textures.CanvasTexture;
    const ctx = canvas.getContext();
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.fillStyle = '#0b1322';
    ctx.clearRect(0, 0, this.width, canvas.height);
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.fillStyle = '#18243c';
    ctx.fillRect(0, 0, this.width, 4);
    ctx.fillStyle = css(0x3b5273);
    ctx.fillRect(0, 0, this.width, 2);
    this.used = 0;
    if (this.tower) this.paintTower(ctx, this.tower);
    else this.paintCards(ctx);
    ctx.restore();
    canvas.refresh();
    for (let i = this.used; i < this.spots.length; i++) this.spots[i].zone.disableInteractive();
  }

  private paintCards(ctx: Ctx): void {
    this.closeButton(ctx, this.towers.length, CARDS_TOP + CARD_H / 2);
    this.towers.forEach((type, i) => {
      const def = TOWERS[type];
      const { x, y, w } = this.card(i);
      const ok = (this.shownAfford & (1 << i)) !== 0;
      const roomy = w >= 230;
      const down = this.pressed === i;
      fillRR(ctx, x, y, w, CARD_H, 12, css(down ? 0x223556 : COLORS.panel), css(down ? def.color : LINE), down ? 3 : 1.5);
      ctx.globalAlpha = ok ? 1 : 0.4;
      this.picture(ctx, iconKey(type, 1), x + (roomy ? 41 : 34), y + CARD_H / 2, roomy ? 0.52 : 0.46);
      ctx.globalAlpha = 1;
      const tx = x + (roomy ? 81 : 66);
      const right = x + w - 12;
      this.write(ctx, def.name.replace(' Tower', ''), tx, y + 23, 20, ok ? def.color : COLORS.textDim);
      const cw = this.write(ctx, `${def.levels[0].cost}`, right, y + 23, 20, ok ? COLORS.gold : COLORS.red, 'right');
      this.coin(ctx, right - cw - 14, y + 23, 0.56, ok);
      this.write(ctx, ROLES[type], tx, y + 48, 17, ok ? COLORS.text : COLORS.textDim, 'left', false);
      this.spot(i, x, y, w, CARD_H, ok, () => this.actions.build(type), type);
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
    this.closeButton(ctx, 0, MID);

    const sellW = wide ? 150 : 116;
    x -= GAP + sellW;
    this.box(ctx, x, TOP, sellW, BTN_H, 0x4a5a78, 0x101828, 1.5, 1);
    this.write(ctx, 'SELL', x + sellW / 2, MID - 13, 20, COLORS.text, 'center');
    this.price(ctx, `+${Math.floor(t.invested * sellRefundRate())}`, x + sellW / 2, MID + 13);
    this.spot(1, x, 0, sellW, H, true, () => this.actions.sell());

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
    this.spot(2, x, 0, upW, H, affordable, () => this.actions.upgrade());

    // the Cryo Tower freezes everything in range, so it has no target to choose
    if (t.def.attack === 'frost') return;
    const aimW = wide ? 210 : 165;
    x -= GAP + aimW;
    this.box(ctx, x, TOP, aimW, BTN_H, 0x3f7f98, 0x101c30, 1.5, 3);
    this.write(ctx, 'TARGET', x + aimW / 2, MID - 13, 17, COLORS.textDim, 'center');
    this.write(ctx, MODES[t.targeting], x + aimW / 2, MID + 12, 20, COLORS.cyan, 'center');
    this.spot(3, x, 0, aimW, H, true, () => this.actions.target());
  }

  /** The ✕ at the right end, in the same place for both panels. */
  private closeButton(ctx: Ctx, index: number, y: number): void {
    const x = this.width - EDGE - 26;
    ctx.strokeStyle = css(this.pressed === index ? COLORS.text : COLORS.textDim);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const s of [-1, 1]) {
      ctx.moveTo(x - 8, y - 8 * s);
      ctx.lineTo(x + 8, y + 8 * s);
    }
    ctx.stroke();
    this.spot(index, x - 30, 0, 56 + EDGE, y * 2, true, () => this.actions.close());
  }

  private box(ctx: Ctx, x: number, y: number, w: number, h: number, edge: number, fill: number, line: number, spot: number): void {
    fillRR(ctx, x, y, w, h, 12, css(fill), css(edge, 0.85), line);
    if (spot === this.pressed) fillRR(ctx, x, y, w, h, 12, 'rgba(255,255,255,0.12)');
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

  /** Tap area over a painted button (`y` from the top of the panel). */
  private spot(index: number, x: number, y: number, w: number, h: number, enabled: boolean, run: () => void, type: TowerType | null = null): void {
    const s = this.spots[index] ?? this.addSpot(index);
    s.enabled = enabled;
    s.type = type;
    s.run = run;
    s.zone.setPosition(this.left + x + w / 2, this.bottom - this.height + y + h / 2).setSize(w, h).setInteractive();
    this.used = Math.max(this.used, index + 1);
  }

  private addSpot(index: number): Spot {
    const zone = this.scene.add.zone(0, 0, 1, 1).setInteractive({ useHandCursor: true }).setDepth(20.5);
    const spot: Spot = { zone, enabled: true, type: null, run: () => undefined };
    zone.on('pointerover', () => this.actions.preview(spot.type));
    zone.on('pointerdown', () => {
      // a quick second tap on the platform must not buy what slides in under it
      if (this.open < 1) return;
      this.actions.preview(spot.type);
      if (!spot.enabled) {
        sfx.play('error');
        this.shake();
        return;
      }
      this.pressed = index;
      this.dirty = true;
    });
    zone.on('pointerout', () => {
      this.release(index);
      if (spot.type) this.actions.preview(null);
    });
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
