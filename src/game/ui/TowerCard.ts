import Phaser from 'phaser';
import { COLORS } from '../config';
import { TOWERS, type TowerType } from '../data/towers';
import { iconKey } from '../rendering/TowerRenderer';
import { viewBounds, type ViewBounds } from '../utils/View';
import { crestFrame } from './StatusWindow';
import { CAP, bakeShape, breakSentence, drawPanel, putLine, text } from './widgets';

const W = 400;
/** The same gap on all sides, measured to the visible letters. */
const INSET = 18;
/** The frame is the win window's, a little smaller. */
const FRAME = 0.86;
const FRAME_Y = 69;
/** Top of the panel: the frame rises above it. */
const PANEL_Y = 62;
/** Room around the panel in its texture, for the shadow and glow. */
const PAD = 8;
const HOLD = 4200;

/**
 * "NEW TOWER": the tower in the win window's eight-sided frame, on the first
 * visit to the sector that adds it. It never blocks taps, and leaves as soon as
 * the player picks a platform or a wave starts.
 */
export class TowerCard extends Phaser.GameObjects.Container {
  private leaving = false;

  /** `slot` moves it sideways, in cards, when a sector adds more than one tower. */
  constructor(scene: Phaser.Scene, type: TowerType, private readonly slot = 0) {
    super(scene, 0, 0);
    scene.add.existing(this);
    this.setDepth(35);
    const def = TOWERS[type];

    const label = text(scene, 0, 0, '', 16);
    const name = text(scene, 0, 0, '', 26);
    const about = text(scene, 0, 0, '', 18, COLORS.text, {
      fontStyle: 'normal', align: 'center', wordWrap: { width: W - INSET * 2 },
    });
    let y = FRAME_Y + 80 * FRAME + INSET + 16 * CAP;
    putLine(label, 'NEW TOWER', 16, COLORS.gold, 0, y, 0.5);
    y += 13 + 26 * CAP;
    putLine(name, def.name.toUpperCase(), 26, def.color, 0, y, 0.5);
    y += 14 + 18 * CAP;
    putLine(about, def.description, 18, COLORS.text, 0, y, 0.5);
    const rows = breakSentence(about);
    const h = Math.round(y + about.height * (1 - 1 / rows) + INSET - PANEL_Y);

    const panel = scene.add.image(0, PANEL_Y - PAD, bakeShape(scene, `tower_card|${h}|${def.color}`, W + PAD * 2, h + PAD * 2, (g) => {
      drawPanel(g, PAD, PAD, W, h, { color: def.color, fillAlpha: 0.96, corners: false, radius: 14, sheen: false });
    })).setOrigin(0.5, 0);
    const picture = scene.add.container(0, FRAME_Y, [
      crestFrame(scene, def.color, FRAME),
      scene.add.image(0, 0, iconKey(type, 1)),
    ]);
    this.add([panel, picture, label, name, about]);

    this.layout(viewBounds(scene));
    this.setAlpha(0);
    picture.setScale(0.6);
    scene.tweens.add({ targets: this, alpha: 1, duration: 240, ease: 'Cubic.easeOut' });
    scene.tweens.add({ targets: picture, scale: 1, delay: 60, duration: 420, ease: 'Back.easeOut' });
    scene.time.delayedCall(HOLD, () => this.leave());
  }

  layout(view: ViewBounds): void {
    this.setPosition(Math.round(view.left + view.width / 2 + this.slot * (W + 20)), view.top + 16);
  }

  leave(): void {
    if (this.leaving || !this.active) return;
    this.leaving = true;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({ targets: this, alpha: 0, duration: 220, onComplete: () => this.destroy() });
  }
}
