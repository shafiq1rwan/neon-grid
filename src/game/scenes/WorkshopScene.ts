import Phaser from 'phaser';
import { COLORS, GAME_WIDTH, SCENES, css } from '../config';
import { MAPS } from '../data/maps';
import { PERKS, availableStars, perkLevelOf, spentStars, type PerkDef } from '../data/perks';
import { equippedSkin, skinEarnable, skinOwned, visibleSkins, type SkinDef } from '../data/skins';
import { sfx } from '../audio/SoundSystem';
import { platform } from '../platform';
import { addReactorPreview } from '../rendering/ReactorRenderer';
import { PERK_ICON_SIZE, addCable, ensureWorkshopArt, perkIconKey, placeBay, socketKey } from '../rendering/WorkshopRenderer';
import { fullscreen } from '../utils/Fullscreen';
import { storage } from '../utils/Storage';
import { centerCamera, viewBounds } from '../utils/View';
import { Icons, NeonButton, bakeShape, text } from '../ui/widgets';
import { tapText } from '../utils/InputWords';

export interface WorkshopData {
  /** Opened from a result screen: offer to retry that sector. */
  retryMap?: number;
  /** ...in Endless mode. */
  retryEndless?: boolean;
}

/** One socket around the reactor: an upgrade, or the reactor's skin. */
interface Bay {
  /** Missing for the skin socket. */
  perk?: PerkDef;
  color: number;
  x: number;
  y: number;
  /** -1 left of the reactor, 1 right of it. Labels go on the outside. */
  side: number;
  cable: number[];
  view: Phaser.GameObjects.Container | null;
}

const REACTOR_X = GAME_WIDTH / 2;
const REACTOR_Y = 322;
const REACTOR_SCALE = 1.9;
const SOCKET_DX = 268;
const PANEL_X = 486;
const PANEL_Y = 632;
const PANEL_W = 900;
const PANEL_H = 116;
const DIM = 0xa9b8d8;
const NORMAL = { fontStyle: 'normal' };

/**
 * Permanent upgrades bought with stars (sector ratings + challenges), shown as
 * sockets plugged into the player's reactor. Choosing one opens it in the panel
 * below, where it is bought; the last socket changes the reactor's skin. The
 * loop it supports: lose → upgrade → retry. No ads here; the ad break happens
 * when a run starts, as everywhere else.
 */
export class WorkshopScene extends Phaser.Scene {
  private bays: Bay[] = [];
  private selected = 0;
  /** Skin shown on the reactor: the one in use, or one being looked at. */
  private shownSkin: SkinDef = equippedSkin();
  private floor: Phaser.GameObjects.Image | null = null;
  private reactor: Phaser.GameObjects.Container | null = null;
  private panel: Phaser.GameObjects.Container | null = null;
  private starsLabel!: Phaser.GameObjects.Text;
  private starIcon!: Phaser.GameObjects.Image;
  private resetBtn!: NeonButton;
  private resetArmed = false;
  private starting = false;
  private retryMap: number | undefined;
  private retryEndless = false;

  constructor() {
    super(SCENES.workshop);
  }

  create(data?: WorkshopData): void {
    this.bays = [];
    this.shownSkin = equippedSkin();
    this.floor = null;
    this.reactor = null;
    this.panel = null;
    this.resetArmed = false;
    this.starting = false;
    this.retryMap = data?.retryMap;
    this.retryEndless = data?.retryEndless ?? false;
    // Phaser keeps the last start data when a scene is started again without
    // any, so forget it: opened from the menu, PLAY must not retry an old sector.
    this.sys.settings.data = {};

    ensureWorkshopArt(this);
    this.cameras.main.setBackgroundColor(COLORS.bg);
    // the floor is baked for the current view, so a resize or rotation rebuilds it
    centerCamera(this, () => {
      this.floor = placeBay(this, this.floor, viewBounds(this), REACTOR_X, REACTOR_Y);
    });

    this.createTopBar();
    this.createBays();
    this.createPlay();
    this.showReactor();
    // start on something the player can buy now
    const stars = availableStars();
    const affordable = PERKS.findIndex((p) => (this.nextCost(p) ?? Infinity) <= stars);
    const open = PERKS.findIndex((p) => this.nextCost(p) !== undefined);
    this.selected = Math.max(0, affordable >= 0 ? affordable : open);
    this.refresh();

    const onKey = (ev: KeyboardEvent) => {
      if (ev.code === 'Escape') this.scene.start(SCENES.menu);
    };
    this.input.keyboard?.on('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off('keydown', onKey));
  }

  /* Layout --------------------------------------------------------------- */

  private createTopBar(): void {
    new NeonButton(this, 92, 52, 140, 52, {
      label: '‹  MENU', fontSize: 19, color: COLORS.textDim,
      onClick: () => this.scene.start(SCENES.menu),
    });
    text(this, 190, 51, 'WORKSHOP', 36, COLORS.cyan, { stroke: '#04121a', strokeThickness: 6 }).setOrigin(0, 0.5);
    this.starsLabel = text(this, GAME_WIDTH - 24, 52, '', 26, COLORS.gold).setOrigin(1, 0.5);
    this.starIcon = this.add.image(0, 50, 'ws_star');
    this.resetBtn = new NeonButton(this, 0, 52, 184, 48, {
      label: 'RESET', fontSize: 18, color: COLORS.textDim,
      panelStyle: { corners: false, glow: false },
      onClick: () => this.reset(),
    });
  }

  private createBays(): void {
    const nodes: { perk?: PerkDef; color: number }[] = PERKS.map((perk) => ({ perk, color: perk.color }));
    // only once there is a choice: a skin owned, or one that can be earned now
    if (visibleSkins().length > 1) nodes.push({ color: COLORS.ice });
    const left = Math.ceil(nodes.length / 2);
    nodes.forEach((node, i) => {
      const side = i < left ? -1 : 1;
      const count = side < 0 ? left : nodes.length - left;
      // -1..1 from the top socket to the bottom one
      const row = ((side < 0 ? i : i - left) * 2) / Math.max(1, count - 1) - 1;
      const spread = count > 2 ? 146 : 92;
      const x = REACTOR_X + side * SOCKET_DX;
      const y = REACTOR_Y - 4 + row * spread;
      // from the socket's edge, along the floor, into the reactor
      const inward = -side;
      const bend = row === 0 ? 10 : 42;
      const drop = -row * (spread - 46);
      const cable = [0, 0, inward * bend, 0, inward * (bend + 30), drop, inward * 104, drop];
      this.bays.push({ ...node, x, y, side, cable, view: null });
      this.add.zone(x + side * 128, y, 372, 134).setInteractive({ useHandCursor: true })
        .on('pointerup', () => this.select(i));
    });
  }

  private createPlay(): void {
    const retry = this.retryMap;
    const label = retry === undefined ? 'PLAY' : this.retryEndless ? 'RETRY ENDLESS' : `RETRY SECTOR ${retry + 1}`;
    const plain = retry === undefined;
    const play = new NeonButton(this, 1106, PANEL_Y, 270, 88, {
      label, fontSize: plain ? 32 : 22, color: COLORS.green, fill: 0x10291f,
      onClick: () => void this.play(),
    });
    play.label?.setX(plain ? 18 : 16);
    play.add(this.add.image(plain ? -56 : -90, 0, bakeShape(this, 'sector_play_icon', 40, 40, (g) => {
      g.translateCanvas(18, 20);
      g.scaleCanvas(1.3, 1.3);
      Icons.play(g, COLORS.green);
    })));
  }

  private showReactor(): void {
    this.reactor?.destroy();
    this.reactor = addReactorPreview(this, REACTOR_X, REACTOR_Y, this.shownSkin.id, REACTOR_SCALE).setDepth(1);
    // the light around it breathes
    this.tweens.add({ targets: this.reactor.first, alpha: 0.5, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /* State ---------------------------------------------------------------- */

  /** Stars the next level costs, or undefined when it is maxed. */
  private nextCost(perk: PerkDef): number | undefined {
    return perk.costs[perkLevelOf(perk.id)];
  }

  private select(index: number): void {
    this.disarmReset();
    if (index === this.selected) return;
    sfx.play('click');
    this.selected = index;
    // stop trying on a skin when looking at something else
    if (this.shownSkin.id !== equippedSkin().id) {
      this.shownSkin = equippedSkin();
      this.showReactor();
    }
    this.refresh();
  }

  private refresh(): void {
    this.starsLabel.setText(`${availableStars()} to spend`);
    this.starIcon.setX(this.starsLabel.x - this.starsLabel.width - 26);
    this.resetBtn.setX(this.starIcon.x - 128).setVisible(spentStars() > 0);
    this.bays.forEach((_, i) => this.drawBay(i));
    this.drawPanel();
  }

  private drawBay(index: number): void {
    const bay = this.bays[index];
    bay.view?.destroy();
    const { perk, color, x, y, side } = bay;
    const on = index === this.selected;
    const level = perk ? perkLevelOf(perk.id) : 1;
    const c = this.add.container(0, 0);
    bay.view = c;
    c.add(addCable(this, x - side * 52, y, bay.cable, color, level > 0));
    c.add(this.add.image(x, y, socketKey(this, color, on)));

    const tx = x + side * 72;
    const ox = side < 0 ? 1 : 0;
    const label = (dy: number, value: string, size: number, tint: number, style = {}) =>
      c.add(text(this, tx, y + dy, value, size, tint, style).setOrigin(ox, 0.5));
    if (!perk) {
      const skins = visibleSkins();
      const toEarn = skins.filter(skinEarnable);
      // advertise the skin that can still be earned
      c.add(addReactorPreview(this, x, y + 5, (toEarn[0] ?? equippedSkin()).id, 0.56));
      label(-26, 'Reactor Skin', 24, on ? color : COLORS.text);
      label(4, `In use: ${equippedSkin().name}`, 19, DIM, NORMAL);
      label(32, toEarn.length > 0 ? `${toEarn.length} limited skin${toEarn.length > 1 ? 's' : ''} to earn` : `${skins.length} skins`, 18, color);
      return;
    }
    c.add(this.add.image(x, y, perkIconKey(perk.id)).setScale(94 / PERK_ICON_SIZE));
    label(-26, perk.name, 24, on ? color : COLORS.text);
    label(4, level > 0 ? `${perk.value(level)} ${perk.unit}` : 'Not upgraded yet', 19, DIM, NORMAL);
    // level pips, then the price of the next level
    const max = perk.costs.length;
    for (let i = 0; i < max; i++) {
      const slot = side < 0 ? max - 1 - i : i;
      c.add(this.add.image(tx + side * (13 + slot * 32), y + 32, this.pipKey(i < level ? color : 0x2a3654)));
    }
    const cost = perk.costs[level];
    const price = text(this, tx + side * (max * 32 + 6), y + 32, cost === undefined ? 'MAX' : `★ ${cost}`, 19,
      cost === undefined ? color : cost <= availableStars() ? COLORS.gold : COLORS.textDim).setOrigin(ox, 0.5);
    c.add(price);
  }

  private pipKey(color: number): string {
    return bakeShape(this, `ws_pip_${color}`, 30, 14, (g) => {
      g.fillStyle(color, 1);
      g.fillRoundedRect(2, 2, 26, 10, 3);
    });
  }

  /* Panel ---------------------------------------------------------------- */

  private drawPanel(): void {
    this.panel?.destroy();
    const { perk, color } = this.bays[this.selected];
    const c = this.add.container(0, 0);
    this.panel = c;
    c.add(this.add.image(PANEL_X, PANEL_Y, this.frameKey(PANEL_W, PANEL_H, color, true)));
    if (perk) this.perkPanel(c, perk);
    else this.skinPanel(c);
  }

  private frameKey(w: number, h: number, color: number, lit: boolean): string {
    const pad = 14;
    return bakeShape(this, `ws_frame_${w}_${h}_${color}_${lit}`, w + pad * 2, h + pad * 2, (g) => {
      if (lit) {
        for (const [width, alpha] of [[13, 0.07], [8, 0.13], [4, 0.3]]) {
          g.lineStyle(width, color, alpha);
          g.strokeRoundedRect(pad, pad, w, h, 12);
        }
      }
      g.fillStyle(COLORS.panel, 0.97);
      g.fillRoundedRect(pad, pad, w, h, 12);
      g.lineStyle(lit ? 3 : 2, color, 1);
      g.strokeRoundedRect(pad, pad, w, h, 12);
    });
  }

  private perkPanel(c: Phaser.GameObjects.Container, perk: PerkDef): void {
    const level = perkLevelOf(perk.id);
    const cost = this.nextCost(perk);
    const short = cost !== undefined && cost > availableStars();
    const x = 160;
    c.add(this.add.image(98, PANEL_Y, perkIconKey(perk.id)).setScale(92 / PERK_ICON_SIZE));
    c.add(text(this, x, PANEL_Y - 28, perk.name, 27, perk.color).setOrigin(0, 0.5));
    c.add(text(this, x, PANEL_Y + 3, short ? 'Clear sectors and complete challenges to earn ★.' : perk.about, 20,
      short ? COLORS.gold : DIM, NORMAL).setOrigin(0, 0.5));
    if (cost === undefined) {
      c.add(text(this, x, PANEL_Y + 33, `${perk.value(level)} ${perk.unit}`, 22, COLORS.text).setOrigin(0, 0.5));
    } else {
      const now = text(this, x, PANEL_Y + 33, `${perk.value(level)}  →`, 22, COLORS.text).setOrigin(0, 0.5);
      c.add([now, text(this, x + now.width + 10, PANEL_Y + 33, `${perk.value(level + 1)} ${perk.unit}`, 22, COLORS.green).setOrigin(0, 0.5)]);
    }
    const buy = new NeonButton(this, 800, PANEL_Y, 236, 76, {
      label: cost === undefined ? 'MAXED' : `UPGRADE  ★ ${cost}`, fontSize: 24, color: COLORS.gold, fill: 0x2a2310,
      onClick: () => this.buy(perk),
    });
    buy.setEnabled(cost !== undefined && !short);
    c.add(buy);
  }

  private skinPanel(c: Phaser.GameObjects.Container): void {
    const skins = visibleSkins();
    const shown = this.shownSkin;
    skins.forEach((skin, i) => {
      const x = 92 + i * 112;
      const on = skin.id === shown.id;
      c.add(this.add.image(x, PANEL_Y, this.frameKey(98, 92, on ? COLORS.ice : 0x3a4a70, on)));
      c.add(addReactorPreview(this, x, PANEL_Y + 6, skin.id, 0.6));
      const hit = this.add.zone(x, PANEL_Y, 108, 108).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => this.tryOn(skin));
      c.add(hit);
    });

    const x = 92 + skins.length * 112 - 34;
    const owned = skinOwned(shown);
    c.add(text(this, x, PANEL_Y - 28, shown.name, 27, COLORS.ice).setOrigin(0, 0.5));
    c.add(text(this, x, PANEL_Y + 3, `${shown.limited ? `Limited: ${shown.tag}` : shown.tag}. Looks only.`, 19, DIM, NORMAL).setOrigin(0, 0.5));
    if (shown.limited && !owned) {
      const sector = MAPS.findIndex((m) => m.id === shown.limited?.mapId);
      c.add(text(this, x, PANEL_Y + 32, `Clear Sector ${sector + 1} by ${shown.limited.until} to get it`, 20, COLORS.gold).setOrigin(0, 0.5));
      c.add(new NeonButton(this, 828, PANEL_Y, 180, 76, {
        label: `SECTOR ${sector + 1}  ›`, fontSize: 21, color: COLORS.ice,
        onClick: () => this.scene.start(SCENES.sectors, { sector }),
      }));
      return;
    }
    const inUse = equippedSkin().id === shown.id;
    const use = new NeonButton(this, 828, PANEL_Y, 180, 76, {
      label: inUse ? 'IN USE' : 'USE', fontSize: 23, color: COLORS.green,
      onClick: () => {
        storage.update({ reactorSkin: shown.id });
        sfx.play('upgrade');
        this.flash(COLORS.ice);
        this.refresh();
      },
    });
    use.setEnabled(!inUse);
    c.add(use);
  }

  private tryOn(skin: SkinDef): void {
    this.disarmReset();
    if (skin.id === this.shownSkin.id) return;
    sfx.play('click');
    this.shownSkin = skin;
    this.showReactor();
    this.drawPanel();
  }

  /* Actions -------------------------------------------------------------- */

  private buy(perk: PerkDef): void {
    const cost = this.nextCost(perk);
    if (cost === undefined) return;
    if (availableStars() < cost) {
      sfx.play('error');
      return;
    }
    const level = perkLevelOf(perk.id) + 1;
    storage.setPerkLevel(perk.id, level);
    platform.measure('workshop', `${perk.id}-${level}`, 'purchased');
    sfx.play('upgrade');
    this.disarmReset();
    this.refresh();
    this.sendPower(this.bays[this.selected]);
  }

  /** A spark runs down the cable into the reactor, which lights up. */
  private sendPower(bay: Bay): void {
    const { cable } = bay;
    const x = bay.x - bay.side * 52;
    const spark = this.add.image(x, bay.y, 'fx_glow').setTint(bay.color).setBlendMode(Phaser.BlendModes.ADD).setScale(0.5).setDepth(2);
    const hop = (i: number) => ({ x: x + cable[i], y: bay.y + cable[i + 1], duration: 110 });
    this.tweens.chain({
      targets: spark,
      tweens: [hop(2), hop(4), hop(6)],
      onComplete: () => {
        spark.destroy();
        this.flash(bay.color);
      },
    });
  }

  private flash(color: number): void {
    const glow = this.add.image(REACTOR_X, REACTOR_Y - 12, 'fx_glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(2);
    this.tweens.add({ targets: glow, scale: { from: 1.5, to: 5 }, alpha: { from: 0.9, to: 0 }, duration: 520, ease: 'Quad.easeOut',
      onComplete: () => glow.destroy() });
  }

  /** Two taps: refund every star so the player can rebuild their upgrades. */
  private reset(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.resetBtn.setLabel(tapText('TAP TO CONFIRM')).setColor(COLORS.red);
      this.resetBtn.label?.setColor(css(COLORS.red));
      return;
    }
    storage.update({ perks: {} });
    sfx.play('sell');
    this.disarmReset();
    this.refresh();
  }

  private disarmReset(): void {
    if (!this.resetArmed) return;
    this.resetArmed = false;
    this.resetBtn.setLabel('RESET').setColor(COLORS.textDim);
    this.resetBtn.label?.setColor(css(COLORS.text));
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
