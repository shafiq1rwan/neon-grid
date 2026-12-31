import Phaser from 'phaser';
import { COLORS } from '../config';
import { sfx } from '../audio/SoundSystem';
import type { EnemyDef } from '../data/enemies';
import { enemyIconKey } from '../rendering/EnemyRenderer';
import type { WaveSummary } from '../scenes/GameScene';
import { viewBounds, type ViewBounds } from '../utils/View';
import { CAP, bakeShape, breakSentence, drawPanel, putLine, text } from './widgets';

/** Fits between the stats panel and the buttons on the narrowest view. */
const W = 400;
const W_WAVE = 280;
const TOP = 16;
/** The same gap on all four sides, measured to the visible letters (see `putLine`). */
const INSET = 17;
const ROW_GAP = 13;
/** Letters are big because small desktop windows shrink the whole game. */
const TITLE = 21;
const LINE = 18;
const TAG = 16;
const ICON_BOX = 50;
/** Enemy pictures have an empty edge: drawn this much larger, the machine itself fills the box. */
const ICON_FILL = 1.36;
const ICON_GAP = 13;
const DOT_H = 6;
/** Room around the panel in its texture, for the shadow and glow. */
const PAD = 8;

const cap = (size: number): number => Math.round(size * CAP);

/**
 * The message at the top centre (the boss bar's place and style): a wave
 * starts, a new machine appears, or a wave is cleared. One slim box, one
 * message at a time; it never blocks the battle.
 */
export class WaveBar extends Phaser.GameObjects.Container {
  private readonly panel: Phaser.GameObjects.Image;
  private readonly icon: Phaser.GameObjects.Image;
  private readonly coin: Phaser.GameObjects.Image;
  private readonly dots: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly tag: Phaser.GameObjects.Text;
  private readonly line: Phaser.GameObjects.Text;
  private readonly note: Phaser.GameObjects.Text;
  private readonly tally = { value: 0 };

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0);
    scene.add.existing(this);
    this.setDepth(30).setVisible(false);
    this.panel = scene.add.image(0, -PAD, '__DEFAULT').setOrigin(0.5, 0);
    this.icon = scene.add.image(0, 0, '__DEFAULT');
    this.coin = scene.add.image(0, 0, 'ui_coin');
    this.dots = scene.add.graphics();
    this.title = text(scene, 0, 0, '', TITLE);
    this.tag = text(scene, 0, 0, '', TAG);
    this.line = text(scene, 0, 0, '', LINE);
    this.note = text(scene, 0, 0, '', LINE);
    this.add([this.panel, this.dots, this.icon, this.coin, this.title, this.tag, this.line, this.note]);
  }

  layout(view: ViewBounds): void {
    this.setPosition(Math.round(view.left + view.width / 2), view.top + TOP);
  }

  /** "WAVE 4 … OF 10" with a mark per wave. `total` is 0 in Endless, which has no marks. */
  showWave(title: string, tag: string, wave: number, total: number, color: number): void {
    this.reset();
    const right = W_WAVE / 2 - INSET;
    const base = INSET + cap(TITLE);
    putLine(this.title, title, TITLE, color, -right, base);
    putLine(this.tag, tag, TAG, COLORS.textDim, right, base, 1);
    let h = base + INSET;
    if (total > 0) {
      const gap = 4;
      const w = (right * 2 - gap * (total - 1)) / total;
      for (let i = 0; i < total; i++) {
        this.dots.fillStyle(i < wave - 1 ? color : i === wave - 1 ? COLORS.white : COLORS.raised, 1);
        this.dots.fillRect(-right + i * (w + gap), base + ROW_GAP, w, DOT_H);
      }
      h += ROW_GAP + DOT_H;
    }
    this.open(W_WAVE, h, color, 1500);
  }

  /** A machine seen for the first time (or a mini-boss): its picture, name and how to beat it. */
  showEnemy(def: EnemyDef, tag: string, color: number): void {
    this.reset();
    const right = W / 2 - INSET;
    const left = -right + ICON_BOX + ICON_GAP;
    putLine(this.tag, tag, TAG, COLORS.textDim, right, 0, 1);
    // long names shrink a little to leave room for the tag
    let size = TITLE;
    do putLine(this.title, def.name.toUpperCase(), size, color, left, INSET + cap(size));
    while (this.title.width > right - left - this.tag.width - 10 && --size >= 16);
    const base = INSET + cap(size);
    putLine(this.tag, tag, TAG, COLORS.textDim, right, base, 1);
    this.line.setFontStyle('normal').setWordWrapWidth(right - left);
    const lineBase = base + ROW_GAP + cap(LINE);
    putLine(this.line, def.tip, LINE, COLORS.text, left, lineBase);
    const rows = breakSentence(this.line);
    const h = lineBase + (rows > 1 ? this.line.height * (1 - 1 / rows) : 0) + INSET;
    this.icon.setTexture(enemyIconKey(def.type)).setVisible(true);
    this.icon.setScale((ICON_BOX * ICON_FILL) / Math.max(this.icon.width, this.icon.height));
    this.icon.setPosition(-right + ICON_BOX / 2, h / 2);
    this.open(W, h, color, 3200);
  }

  /** The field is clear: credits earned, kills, and the one thing most worth saying. */
  showCleared(s: WaveSummary): void {
    this.reset();
    const right = W / 2 - INSET;
    const base = INSET + cap(TITLE);
    const lineBase = base + ROW_GAP + cap(LINE);
    putLine(this.title, `WAVE ${s.wave} CLEARED`, TITLE, COLORS.cyan, -right, base);
    putLine(this.tag, `+${s.earned}`, TITLE, COLORS.gold, right, base, 1);
    this.coin.setVisible(true).setPosition(right - this.tag.width - 16, base - cap(TITLE) / 2).setScale(0.4);
    putLine(this.line, `${s.kills} ${s.kills === 1 ? 'kill' : 'kills'}`, LINE, COLORS.text, -right, lineBase);

    const skill: string[] = [];
    if (s.perfectHacks > 0) skill.push(`${s.perfectHacks} perfect hack${s.perfectHacks === 1 ? '' : 's'}`);
    if (s.bestCombo > 0) skill.push(`x${s.bestCombo} combo`);
    let note = skill.join('  ·  ') || 'Nice work!';
    let color: number = COLORS.gold;
    if (s.bossDown) note = 'BOSS DESTROYED!';
    else if (s.bossIn > 0) {
      // the next boss is the goal to play towards
      note = s.bossIn === 1 ? 'BOSS IN THE NEXT WAVE!' : `BOSS IN ${s.bossIn} WAVES`;
      color = COLORS.red;
    }
    putLine(this.note, note, LINE, color, right, lineBase, 1);
    this.open(W, lineBase + INSET, COLORS.cyan, 2400);

    this.scene.tweens.add({ targets: this.coin, scale: 0.72, delay: 80, duration: 380, ease: 'Back.easeOut' });
    this.tally.value = 0;
    this.tag.setText('+0');
    this.scene.tweens.add({
      targets: this.tally, value: s.earned, delay: 120, duration: 550, ease: 'Cubic.easeOut',
      onUpdate: () => this.tag.setText(`+${Math.round(this.tally.value)}`),
    });
    sfx.play('waveClear');
  }

  hide(): void {
    this.scene.tweens.killTweensOf([this, this.coin, this.tally]);
    this.setVisible(false);
  }

  private reset(): void {
    this.hide();
    this.dots.clear();
    this.icon.setVisible(false);
    this.coin.setVisible(false);
    this.line.setFontStyle('bold').setWordWrapWidth(null);
    for (const t of [this.title, this.tag, this.line, this.note]) t.setText('');
  }

  private open(w: number, height: number, color: number, hold: number): void {
    const h = Math.round(height);
    this.panel.setTexture(bakeShape(this.scene, `wave_bar|${w}|${h}|${color}`, w + PAD * 2, h + PAD * 2, (g) => {
      drawPanel(g, PAD, PAD, w, h, { color, fillAlpha: 0.96, corners: false, radius: 12, sheen: false });
    }));
    this.layout(viewBounds(this.scene));
    this.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this, alpha: 1, duration: 180, ease: 'Cubic.easeOut' });
    this.scene.tweens.add({ targets: this, alpha: 0, delay: hold, duration: 200, onComplete: () => this.hide() });
  }
}
