import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, SCENES, VIEW_PAD, css } from '../config';
import { MAPS } from '../data/maps';
import { CHALLENGES } from '../data/challenges';
import { PERKS, availableStars, perkLevelOf, type PerkDef } from '../data/perks';
import { equippedSkin, skinOwned, visibleSkins, type SkinDef } from '../data/skins';
import { sfx } from '../audio/SoundSystem';
import { platform } from '../platform';
import { bgKey } from '../rendering/EnvironmentRenderer';
import { addReactorPreview } from '../rendering/ReactorRenderer';
import { addMenuSnow } from '../systems/SnowSystem';
import { IS_WINTER } from '../utils/Season';
import { fullscreen } from '../utils/Fullscreen';
import { storage } from '../utils/Storage';
import { centerCamera } from '../utils/View';
import { Icons, NeonButton, bakeShape, drawPanel, text } from '../ui/widgets';
import { tapText } from '../utils/InputWords';

export interface WorkshopData {
  /** Opened from a result screen: offer to retry that sector. */
  retryMap?: number;
  /** ...in Endless mode. */
  retryEndless?: boolean;
}

interface PerkRow {
  def: PerkDef;
  pips: Phaser.GameObjects.Graphics;
  effect: Phaser.GameObjects.Text;
  next: Phaser.GameObjects.Text;
  buy: NeonButton;
}

const ROW_W = 900;
const ROW_H = 78;

/**
 * Permanent upgrades bought with stars (sector ratings + challenges). The
 * loop it supports: lose → upgrade → retry. No ads here; the ad break happens
 * when a run starts, as everywhere else.
 */
export class WorkshopScene extends Phaser.Scene {
  private rows: PerkRow[] = [];
  private starsLabel!: Phaser.GameObjects.Text;
  private resetBtn!: NeonButton;
  private resetArmed = false;
  private starting = false;
  private retryMap: number | undefined;
  private retryEndless = false;
  private skinPicker: Phaser.GameObjects.Container | null = null;

  constructor() {
    super(SCENES.workshop);
  }

  create(data?: WorkshopData): void {
    this.rows = [];
    this.resetArmed = false;
    this.starting = false;
    this.skinPicker = null;
    this.retryMap = data?.retryMap;
    this.retryEndless = data?.retryEndless ?? false;
    // Phaser keeps the last start data when a scene is started again without
    // any, so forget it: opened from the menu, PLAY must not retry an old sector.
    this.sys.settings.data = {};
    centerCamera(this);
    this.add.image(-VIEW_PAD.x, -VIEW_PAD.y, bgKey(MAPS[0])).setOrigin(0);
    this.add.rectangle(-2000, -2000, GAME_WIDTH + 4000, 4720, 0x05080f, 0.82).setOrigin(0);
    if (IS_WINTER) addMenuSnow(this);

    const cx = GAME_WIDTH / 2;
    text(this, cx, 52, 'WORKSHOP', 44, COLORS.cyan, { stroke: '#04121a', strokeThickness: 6 }).setOrigin(0.5);
    this.starsLabel = text(this, cx, 100, '', 22, COLORS.gold).setOrigin(0.5);
    const challengeCount = CHALLENGES.slice(0, MAPS.length).reduce((n, list) => n + list.length, 0);
    text(this, cx, 132,
      `Earn stars by clearing sectors (up to ${MAPS.length * 3}) and completing challenges (${challengeCount}).`,
      20, COLORS.textDim, { fontStyle: 'normal' }).setOrigin(0.5);

    // only once there is a choice: a skin owned, or one that can be earned now
    if (visibleSkins().length > 1) {
      new NeonButton(this, GAME_WIDTH - 122, 60, 220, 52, {
        label: 'REACTOR SKINS', fontSize: 18, color: COLORS.ice,
        onClick: () => this.openSkins(),
      });
    }

    PERKS.forEach((def, i) => this.rows.push(this.createRow(def, cx - ROW_W / 2, 166 + i * (ROW_H + 10))));

    const by = 640;
    new NeonButton(this, cx - 330, by, 200, 58, {
      label: 'BACK', fontSize: 20, color: COLORS.textDim,
      onClick: () => this.scene.start(SCENES.menu),
    });
    this.resetBtn = new NeonButton(this, cx - 70, by, 220, 58, {
      label: 'RESET', fontSize: 18, color: COLORS.red,
      panelStyle: { corners: false, glow: false },
      onClick: () => this.reset(),
    });
    const retry = this.retryMap;
    const playLabel = retry === undefined ? 'PLAY' : this.retryEndless ? 'RETRY ENDLESS' : `RETRY SECTOR ${retry + 1}`;
    new NeonButton(this, cx + 260, by, 340, 66, {
      label: playLabel, fontSize: 24, color: COLORS.green,
      onClick: () => void this.play(),
    });

    const onKey = (ev: KeyboardEvent) => {
      if (ev.code !== 'Escape') return;
      if (this.skinPicker) this.closeSkins();
      else this.scene.start(SCENES.menu);
    };
    this.input.keyboard?.on('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off('keydown', onKey));
    this.refresh();
  }

  private createRow(def: PerkDef, x: number, y: number): PerkRow {
    const g = this.add.graphics();
    drawPanel(g, x, y, ROW_W, ROW_H, { color: 0x344963, fill: 0x111a2e, fillAlpha: 0.96, corners: false, glow: false, radius: 12 });
    g.fillStyle(def.color, 1);
    g.fillRoundedRect(x + 10, y + 12, 6, ROW_H - 24, 3);
    text(this, x + 34, y + 14, def.name, 22, def.color);
    const effect = text(this, x + 34, y + 47, '', 20, COLORS.text, { fontStyle: 'normal' });
    const next = text(this, x + 300, y + 47, '', 20, COLORS.textDim, { fontStyle: 'normal' });
    const pips = this.add.graphics();
    const buy = new NeonButton(this, x + ROW_W - 116, y + ROW_H / 2, 200, 54, {
      label: '', fontSize: 18, color: COLORS.gold,
      onClick: () => this.buy(def),
    });
    return { def, pips, effect, next, buy };
  }

  private refresh(): void {
    const available = availableStars();
    this.starsLabel.setText(`★ ${available} to spend   ·   ${storage.earnedStars} earned`);
    for (const row of this.rows) {
      const { def } = row;
      const level = perkLevelOf(def.id);
      const max = def.costs.length;
      row.effect.setText(level > 0 ? `Now: ${def.describe(level)}` : 'Not upgraded yet');
      row.effect.setColor(css(level > 0 ? COLORS.text : COLORS.textDim));
      row.next.setText(level < max ? `Next: ${def.describe(level + 1)}` : '');
      // level pips under the buy button's left edge
      const g = row.pips;
      g.clear();
      const px = row.buy.x - 150 - max * 22;
      for (let i = 0; i < max; i++) {
        g.fillStyle(i < level ? def.color : 0x2a3550, 1);
        g.fillRoundedRect(px + i * 22, row.buy.y - 6, 16, 12, 4);
      }
      if (level >= max) {
        row.buy.setLabel('MAXED').setEnabled(false);
      } else {
        const cost = def.costs[level];
        row.buy.setLabel(`UPGRADE  ★${cost}`).setEnabled(available >= cost);
      }
    }
  }

  private buy(def: PerkDef): void {
    const level = perkLevelOf(def.id);
    if (level >= def.costs.length) return;
    const cost = def.costs[level];
    if (availableStars() < cost) {
      sfx.play('error');
      return;
    }
    storage.setPerkLevel(def.id, level + 1);
    platform.measure('workshop', `${def.id}-${level + 1}`, 'purchased');
    sfx.play('upgrade');
    this.disarmReset();
    this.refresh();
  }

  /** Two taps: refund every star so the player can rebuild their upgrades. */
  private reset(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.resetBtn.setLabel(tapText('TAP TO CONFIRM'));
      return;
    }
    storage.update({ perks: {} });
    sfx.play('sell');
    this.disarmReset();
    this.refresh();
  }

  /* Reactor skins ------------------------------------------------------- */

  private openSkins(): void {
    this.disarmReset();
    this.closeSkins();
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const skins = visibleSkins();
    const cardW = 280;
    const cardH = 330;
    const gap = 24;
    const pw = Math.max(640, skins.length * (cardW + gap) + 40);
    const ph = 470;
    const c = this.add.container(0, 0).setDepth(50);
    const dim = this.add.rectangle(-2000, -2000, GAME_WIDTH + 4000, GAME_HEIGHT + 4000, 0x03050a, 0.82)
      .setOrigin(0).setInteractive();
    dim.on('pointerup', () => this.closeSkins());
    const panelKey = bakeShape(this, `skins_panel_${pw}`, pw + 16, ph + 16, (g) =>
      drawPanel(g, 8, 8, pw, ph, { color: COLORS.ice, fillAlpha: 1, radius: 18, corners: false, sheen: false }));
    // the zone swallows taps on the panel itself
    c.add([dim, this.add.image(cx, cy, panelKey), this.add.zone(cx, cy, pw, ph).setInteractive()]);
    c.add(text(this, cx, cy - ph / 2 + 46, 'REACTOR SKINS', 30, COLORS.ice).setOrigin(0.5));
    c.add(text(this, cx, cy - ph / 2 + 82, 'Looks only. They never change the game.', 18, COLORS.textDim,
      { fontStyle: 'normal' }).setOrigin(0.5));
    skins.forEach((skin, i) => {
      const x = cx + (i - (skins.length - 1) / 2) * (cardW + gap);
      c.add(this.skinCard(skin, x, cy + 48, cardW, cardH));
    });
    c.add(new NeonButton(this, cx + pw / 2 - 42, cy - ph / 2 + 42, 56, 52, {
      icon: Icons.close, color: COLORS.textDim,
      panelStyle: { corners: false, glow: false },
      onClick: () => this.closeSkins(),
    }));
    this.skinPicker = c;
  }

  private skinCard(skin: SkinDef, x: number, y: number, w: number, h: number): Phaser.GameObjects.Container {
    const owned = skinOwned(skin);
    const equipped = equippedSkin().id === skin.id;
    const key = bakeShape(this, `skin_card_${equipped ? 'on' : 'off'}`, w + 16, h + 16, (g) =>
      drawPanel(g, 8, 8, w, h, {
        color: equipped ? COLORS.green : 0x344963, fill: 0x111a2e, fillAlpha: 1, radius: 14,
        corners: false, glow: equipped, sheen: false,
      }));
    const card = this.add.container(x, y, [
      this.add.image(0, 0, key),
      addReactorPreview(this, 0, -h / 2 + 112, skin.id, 1.35),
      text(this, 0, 48, skin.name, 25, owned ? COLORS.text : COLORS.ice).setOrigin(0.5),
      text(this, 0, 78, skin.limited ? `Limited: ${skin.tag}` : skin.tag, 18, COLORS.textDim, { fontStyle: 'normal' }).setOrigin(0.5),
    ]);
    if (skin.limited && !owned) {
      const sector = MAPS.findIndex((m) => m.id === skin.limited?.mapId) + 1;
      card.add(text(this, 0, 124, `Clear Sector ${sector}\nby ${skin.limited.until} to get it`, 19, COLORS.gold,
        { align: 'center', lineSpacing: 3 }).setOrigin(0.5));
      return card;
    }
    const btn = new NeonButton(this, 0, 126, 200, 54, {
      label: equipped ? 'IN USE' : 'USE', fontSize: 20, color: COLORS.green,
      onClick: () => {
        storage.update({ reactorSkin: skin.id });
        this.openSkins();
      },
    });
    btn.setEnabled(!equipped);
    card.add(btn);
    return card;
  }

  private closeSkins(): void {
    this.skinPicker?.destroy();
    this.skinPicker = null;
  }

  private disarmReset(): void {
    this.resetArmed = false;
    this.resetBtn.setLabel('RESET');
  }

  private async play(): Promise<void> {
    if (this.starting) return;
    this.starting = true;
    sfx.unlock();
    const retry = this.retryMap;
    if (retry === undefined && storage.starsFor(0) > 0) {
      this.scene.start(SCENES.sectors);
      return;
    }
    fullscreen.enterOnTouchDevices();
    await platform.commercialBreak();
    this.scene.start(SCENES.game, { mapIndex: retry ?? 0, endless: this.retryEndless });
  }
}

