import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, SCENES, css } from '../config';
import { MAPS } from '../data/maps';
import { availableStars } from '../data/perks';
import { platform } from '../platform';
import { storage } from '../utils/Storage';
import { sfx } from '../audio/SoundSystem';
import { NeonButton, text } from '../ui/widgets';
import {
  CREST_ROOM, STAR_SCALE, TileIcons, WINDOW_INNER, primaryButton, reactorCrest, starTextures, statRow, tileRow, waveTrack,
  windowPanel, windowTop, type Tile,
} from '../ui/StatusWindow';
import { AD_ICON_RES, adIcon } from '../ui/AdIcon';
import { equippedSkin, type SkinDef } from '../data/skins';
import { centerCamera, viewBounds } from '../utils/View';
import type { GameScene, ResultData } from './GameScene';

/** Glitch state for the REACTOR LOST title. */
interface LostFx {
  t: number;
  title: Phaser.GameObjects.Text;
  red: Phaser.GameObjects.Text;
  cyan: Phaser.GameObjects.Text;
  /** Real seconds until the next small glitch, and how long the current one lasts. */
  next: number;
  burst: number;
}

/** Victory / defeat overlay, shown above the paused battlefield. */
export class ResultScene extends Phaser.Scene {
  private busy = false;
  private lost: LostFx | null = null;

  constructor() {
    super(SCENES.result);
  }

  create(data: ResultData): void {
    this.busy = false;
    this.lost = null;
    centerCamera(this);
    const { victory, endless } = data;
    const cx = GAME_WIDTH / 2;
    const celebrate = victory || !!endless?.newBest;
    const title = celebrate ? COLORS.cyan : COLORS.red;
    const frame = celebrate ? COLORS.gold : COLORS.red;
    const hasNext = victory && data.mapIndex < MAPS.length - 1;
    const campaignDone = victory && !hasNext;
    const offerEndless = victory && storage.endlessUnlocked;
    const showWorkshop = storage.earnedStars > 0;
    const spare = availableStars();
    const map = MAPS[data.mapIndex];
    const caption = this.caption(data, hasNext);

    // Each part's height, so the panel fits what this run has to show.
    const headH = CREST_ROOM + 80;
    const ratingH = victory ? 74 : endless ? 0 : 22;
    const captionH = caption ? 28 : 0;
    const skinH = data.newSkin ? 58 : 0;
    const actionH = data.canRevive ? 103 : 75;
    const panelH = headH + ratingH + captionH + skinH + 74 + actionH + 108;
    const py = windowTop(panelH, GAME_HEIGHT / 2);

    const dim = this.add.rectangle(-2000, -2000, GAME_WIDTH + 4000, GAME_HEIGHT + 4000, 0x03050a, 0)
      .setOrigin(0).setInteractive();
    this.tweens.add({ targets: dim, fillAlpha: 0.68, duration: 400 });
    if (celebrate) this.confetti();

    const root = this.add.container(0, 0, [windowPanel(this, cx, py, panelH, frame)]);
    const crest = reactorCrest(this, cx, py + 2, frame, data.newSkin?.id ?? equippedSkin().id, !celebrate);
    root.add(crest.root);
    this.tweens.add({
      targets: crest.light, alpha: celebrate ? 0.75 : 0.12, duration: celebrate ? 900 : 420,
      yoyo: true, repeat: -1, ease: celebrate ? 'Sine.easeInOut' : 'Bounce.easeInOut',
    });
    const context = text(this, cx, py + CREST_ROOM + 8,
      `SECTOR ${String(data.mapIndex + 1).padStart(2, '0')}  /  ${map.name.toUpperCase()}${endless ? '  /  ENDLESS' : ''}`,
      16, COLORS.textDim).setOrigin(0.5);
    root.add(context);
    const titleText = text(this, cx, py + CREST_ROOM + 46,
      endless ? (endless.newBest ? 'NEW BEST!' : 'RUN OVER')
        : campaignDone ? 'CAMPAIGN COMPLETE' : victory ? 'SECTOR SECURED' : 'REACTOR LOST', 38, title).setOrigin(0.5);
    root.add(titleText);
    if (celebrate) {
      titleText.setScale(1.15).setAlpha(0);
      this.tweens.add({ targets: titleText, scale: 1, alpha: 1, delay: 120, duration: 420, ease: 'Back.easeOut' });
    }

    let y = py + headH;
    if (victory) this.ratingStars(root, cx, y + 34, data.stars);
    else if (!endless) root.add(waveTrack(this, cx, y + 6, data.wave, data.totalWaves));
    y += ratingH;
    if (caption) {
      const line = text(this, cx, y + 10, caption.text, 19, caption.color).setOrigin(0.5);
      root.add(line);
      if (victory && data.stars === 3) this.stamp(line, 1100);
    }
    y += captionH;
    if (data.newSkin) this.skinLines(root, cx, y + 14, data.newSkin);
    y += skinH;

    const wave = endless ? `${endless.reached}` : `${data.wave}/${data.totalWaves}`;
    const kills = { label: 'KILLS', value: `${data.kills}` };
    const time = { label: 'TIME', value: this.runTime(data.time) };
    const stats = statRow(this, cx, y + 38, victory
      ? [{ label: 'REACTOR', value: `${data.hp}/${data.maxHp}`, heart: true }, kills, time]
      : [{ label: 'WAVE', value: wave }, endless ? { label: 'BEST', value: `${endless.best}` } : kills, endless ? kills : time]);
    root.add(stats.root);
    if (celebrate && data.kills > 0) {
      const column = endless ? 2 : 1;
      stats.set(column, '0');
      this.tweens.addCounter({
        from: 0, to: data.kills, delay: 380, duration: 900, ease: 'Cubic.easeOut',
        onUpdate: (tw) => stats.set(column, `${Math.round(tw.getValue() ?? 0)}`),
      });
    }
    y += 74;

    const actionY = y + 44;
    const half = (WINDOW_INNER - 16) / 2;
    const left = cx - half / 2 - 8;
    const right = cx + half / 2 + 8;
    if (data.canRevive) {
      platform.rewardedOffered();
      // Keep the opt-in ad explicit, non-green, and the same size as Retry.
      root.add(primaryButton(this, left, actionY, half, 'RETRY', () => void this.playAgain()));
      const revive = new NeonButton(this, right, actionY, half, 62, {
        label: 'REVIVE +10 HP', fontSize: 18, color: COLORS.gold,
        panelStyle: { corners: false, glow: false, radius: 12 },
        onClick: () => void this.revive(revive),
      });
      // Poki rule: the rewarded button shows a video icon (drawn to match the neon style)
      revive.label?.setX(16);
      revive.add(this.add.image(34 - half / 2, 0, adIcon(this)).setScale(1 / AD_ICON_RES));
      root.add(revive);
      root.add(text(this, right, actionY + 46, 'Watch an ad', 17, COLORS.textDim,
        { fontStyle: 'normal' }).setOrigin(0.5));
    } else if (hasNext && offerEndless) {
      // v1.2.3 fit test: this button started most Endless runs (the longest sessions), so it stays on the main screen
      root.add(primaryButton(this, left, actionY, half, 'NEXT SECTOR  \u2192', () => void this.nextSector(data.mapIndex + 1)));
      root.add(new NeonButton(this, right, actionY, half, 62, {
        label: 'TRY ENDLESS  \u221e', fontSize: 19, color: COLORS.purple,
        panelStyle: { corners: false, glow: false, radius: 12 },
        onClick: () => void this.tryEndless(data.mapIndex),
      }));
    } else {
      root.add(primaryButton(this, cx, actionY, WINDOW_INNER,
        hasNext ? 'NEXT SECTOR  \u2192' : campaignDone && offerEndless ? 'PLAY ENDLESS  \u221e' : victory ? 'PLAY AGAIN' : 'RETRY',
        () => hasNext ? void this.nextSector(data.mapIndex + 1)
          : campaignDone && offerEndless ? void this.tryEndless(data.mapIndex) : void this.playAgain()));
    }

    const details = this.createDetails(data, frame, offerEndless, () => {
      if (this.busy) return;
      details.setVisible(false);
      root.setVisible(true);
    });
    const tiles: Tile[] = [
      { label: 'Menu', icon: TileIcons.home, onClick: () => this.toMenu() },
      {
        label: 'Details', icon: TileIcons.list, onClick: () => {
          if (this.busy) return;
          root.setVisible(false);
          details.setVisible(true);
        },
      },
    ];
    if (showWorkshop) {
      tiles.push({
        label: spare > 0 ? `Workshop \u2605${spare}` : 'Workshop', icon: TileIcons.workshop,
        onClick: () => this.toWorkshop(data.mapIndex, !!endless), color: spare > 0 ? COLORS.gold : undefined,
      });
    }
    root.add(tileRow(this, cx, py + panelH - 60, tiles));

    const onKey = (ev: KeyboardEvent) => {
      if (ev.code === 'Escape' && details.visible && !this.busy) {
        details.setVisible(false);
        root.setVisible(true);
      }
    };
    this.input.keyboard?.on('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off('keydown', onKey));
    root.setAlpha(0).setY(20);
    this.tweens.add({ targets: root, alpha: 1, y: 0, duration: 380, ease: 'Cubic.easeOut' });
    if (!victory && !endless) this.glitchTitle(root, titleText);
  }

  /** One line under the rating: what this run earned or opened. */
  private caption(data: ResultData, hasNext: boolean): { text: string; color: number } | null {
    const { endless, victory } = data;
    const reward = endless ? endless.newStars : data.challenges.filter((c) => c.isNew).length;
    const parts: string[] = [];
    if (victory && data.stars === 3) parts.push('PERFECT DEFENSE');
    if (reward > 0) parts.push(`+${reward} \u2605 ${endless ? 'milestone' : 'challenge'} reward${reward === 1 ? '' : 's'}`);
    else if (hasNext) parts.push(`Sector ${data.mapIndex + 2} unlocked`);
    if (parts.length === 0) return null;
    return { text: parts.join('  \u00b7  '), color: reward > 0 || data.stars === 3 && victory ? COLORS.gold : COLORS.textDim };
  }

  /* REACTOR LOST: a glitching title -------------------------------------- */

  /** The REACTOR LOST title splits into red / cyan and jitters like a lost signal. */
  private glitchTitle(root: Phaser.GameObjects.Container, title: Phaser.GameObjects.Text): void {
    const size = 38; // the REACTOR LOST title size
    const red = text(this, title.x, title.y, title.text, size, 0xff3355)
      .setOrigin(0.5).setAlpha(0.7).setBlendMode(Phaser.BlendModes.ADD);
    const cyan = text(this, title.x, title.y, title.text, size, COLORS.cyan)
      .setOrigin(0.5).setAlpha(0.55).setBlendMode(Phaser.BlendModes.ADD);
    root.addAt([red, cyan], root.getIndex(title));
    sfx.play('glitch');
    // a strong burst as the panel appears, then small silent glitches now and then
    this.lost = { t: 0, title, red, cyan, next: 2.6, burst: 0.9 };
  }

  update(_time: number, delta: number): void {
    const fx = this.lost;
    if (!fx) return;
    const dt = Math.min(delta, 50) / 1000;
    fx.t += dt;
    fx.next -= dt;
    if (fx.next <= 0) {
      fx.burst = 0.14 + Math.random() * 0.12;
      fx.next = 2.4 + Math.random() * 2; // visual only: a repeating sound would nag on this screen
    }
    const glitching = fx.burst > 0;
    if (glitching) fx.burst -= dt;
    const amp = glitching ? (fx.t < 1 ? 7 : 4) : 0;
    const { x, y } = fx.title;
    fx.red.setPosition(x - 2 - Math.random() * amp, y + (Math.random() - 0.5) * amp * 0.6);
    fx.cyan.setPosition(x + 2 + Math.random() * amp, y + (Math.random() - 0.5) * amp * 0.6);
    fx.red.setAlpha(glitching ? 0.85 : 0.35);
    fx.cyan.setAlpha(glitching ? 0.7 : 0.28);
    fx.title.setX(GAME_WIDTH / 2 + (glitching ? (Math.random() - 0.5) * amp : 0));
    // the letters briefly flicker during a glitch
    fx.title.setAlpha(glitching && Math.random() < 0.25 ? 0.4 : 1);
  }

  private ratingStars(root: Phaser.GameObjects.Container, cx: number, y: number, earned: number): void {
    const { off: starOff, on: starOn } = starTextures(this);
    for (let i = 0; i < 3; i++) {
      const sx = cx + (i - 1) * 82;
      const sy = y + (i === 1 ? -8 : 0);
      root.add(this.add.image(sx, sy, starOff).setScale(STAR_SCALE));
      if (i >= earned) continue;
      const star = this.add.image(sx, sy, starOn).setScale(0);
      root.add(star);
      this.tweens.add({
        targets: star, scale: STAR_SCALE, delay: 300 + i * 260, duration: 380, ease: 'Back.easeOut',
        onStart: () => {
          sfx.play(i === 0 ? 'star1' : i === 1 ? 'star2' : 'star3');
          if (root.visible) this.sparkle(sx, sy);
        },
      });
    }
  }

  /** Full touch targets without another glowing button frame. */
  private quietAction(x: number, y: number, width: number, label: string, onClick: () => void,
    color: number = COLORS.textDim): Phaser.GameObjects.Container {
    const link = this.add.container(x, y);
    const labelText = text(this, 0, 0, label, 22, color, { fontStyle: '600' }).setOrigin(0.5);
    const hit = this.add.zone(0, 0, width, 48).setInteractive({ useHandCursor: true });
    let pressed = false;
    hit.on('pointerdown', () => { pressed = true; });
    hit.on('pointerover', () => labelText.setColor(css(COLORS.text)));
    hit.on('pointerout', () => { pressed = false; labelText.setColor(css(color)); });
    hit.on('pointerup', () => {
      if (!pressed || this.busy) return;
      pressed = false;
      sfx.play('click');
      onClick();
    });
    link.add([labelText, hit]);
    return link;
  }

  private runTime(seconds: number): string {
    return `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;
  }

  private createDetails(data: ResultData, accent: number, offerEndless: boolean, onBack: () => void): Phaser.GameObjects.Container {
    const cx = GAME_WIDTH / 2;
    const py = (GAME_HEIGHT - 560) / 2;
    const root = this.add.container(0, 0, [windowPanel(this, cx, py, 560, accent)]).setVisible(false);
    root.add(text(this, cx - 232, py + 43, 'RUN DETAILS', 28, COLORS.text).setOrigin(0, 0.5));
    root.add(this.quietAction(cx + 190, py + 43, 84, 'Back', onBack));
    root.add(text(this, cx - 232, py + 78,
      `${MAPS[data.mapIndex].name}${data.endless ? ' / Endless' : ''}`, 19, COLORS.textDim,
      { fontStyle: 'normal' }).setOrigin(0, 0.5));
    const rows: [string, string][] = [
      ['Waves survived', data.endless ? `${Math.max(0, data.endless.reached - 1)}`
        : `${data.victory ? data.totalWaves : Math.max(0, data.wave - 1)} / ${data.totalWaves}`],
      ['Machines destroyed', `${data.kills}`],
      ['Reactor HP', `${data.hp} / ${data.maxHp}`],
      ['Credits earned', `${data.earned}`],
      ['Time', this.runTime(data.time)],
    ];
    rows.forEach(([label, value], i) => {
      const y = py + 124 + i * 34;
      root.add(text(this, cx - 232, y, label, 20, COLORS.textDim, { fontStyle: 'normal' }).setOrigin(0, 0.5));
      root.add(text(this, cx + 232, y, value, 20, COLORS.text).setOrigin(1, 0.5));
    });
    root.add(this.add.rectangle(cx, py + 282, 464, 1, COLORS.raised));
    root.add(text(this, cx - 232, py + 313, data.endless ? 'MILESTONES' : 'SECTOR CHALLENGES',
      15, COLORS.textDim, { letterSpacing: 2 }).setOrigin(0, 0.5));
    if (data.challenges.length === 0) {
      root.add(text(this, cx - 232, py + 352, data.endless ? 'Reach wave 10 to earn your first milestone.' : 'No challenges this run.',
        19, COLORS.textDim, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    }
    data.challenges.forEach((c, i) => {
      const y = py + 352 + i * 34;
      root.add(text(this, cx - 232, y, c.met ? '\u2713' : '\u2013', 20, c.met ? COLORS.green : COLORS.textDim).setOrigin(0, 0.5));
      root.add(text(this, cx - 206, y, c.text, 19, c.met ? COLORS.text : COLORS.textDim,
        { fontStyle: 'normal' }).setOrigin(0, 0.5));
      root.add(text(this, cx + 232, y, c.isNew ? '+1 \u2605' : c.met ? 'Done' : '',
        18, c.isNew ? COLORS.gold : COLORS.textDim).setOrigin(1, 0.5));
    });
    if (data.victory) {
      const replay = new NeonButton(this, offerEndless ? cx - 122 : cx, py + 489, offerEndless ? 220 : 464, 56, {
        label: 'REPLAY SECTOR', fontSize: 18, color: COLORS.textDim,
        panelStyle: { corners: false, glow: false, radius: 12 }, onClick: () => void this.playAgain(),
      });
      root.add(replay);
      if (offerEndless) root.add(new NeonButton(this, cx + 122, py + 489, 220, 56, {
        label: 'TRY ENDLESS \u221e', fontSize: 18, color: COLORS.purple,
        panelStyle: { corners: false, glow: false, radius: 12 }, onClick: () => void this.tryEndless(data.mapIndex),
      }));
    } else {
      root.add(primaryButton(this, cx, py + 489, 464, 'BACK TO RESULT', onBack));
    }
    return root;
  }

  /** Neon confetti falling across the whole view, behind the panel. */
  private confetti(): void {
    const view = viewBounds(this);
    const emitter = this.add.particles(0, 0, 'fx_dot', {
      x: { min: view.left, max: view.right },
      y: view.top - 12,
      lifespan: 2600,
      speedY: { min: 140, max: 300 },
      speedX: { min: -70, max: 70 },
      gravityY: 90,
      rotate: { min: 0, max: 360 },
      scale: { start: 0.7, end: 0.35 },
      alpha: { start: 1, end: 0.2 },
      tint: [COLORS.cyan, COLORS.pink, COLORS.gold, COLORS.green, COLORS.purple],
      quantity: 3,
      frequency: 25,
    });
    this.time.delayedCall(1100, () => emitter.stop());
    this.time.delayedCall(4000, () => emitter.destroy());
  }

  /** Small gold burst where a star lands. */
  private sparkle(x: number, y: number): void {
    const burst = this.add.particles(x, y, 'fx_dot', {
      lifespan: 500,
      speed: { min: 80, max: 190 },
      scale: { start: 0.6, end: 0 },
      tint: [COLORS.gold, 0xffffff],
      emitting: false,
    }).setDepth(10);
    burst.explode(14);
    this.time.delayedCall(700, () => burst.destroy());
  }

  /** A limited reactor skin was earned: it is already in the frame above, so two lines name it. */
  private skinLines(root: Phaser.GameObjects.Container, x: number, y: number, skin: SkinDef): void {
    const name = text(this, x, y, `${skin.name.toUpperCase()} REACTOR UNLOCKED`, 21, COLORS.ice).setOrigin(0.5);
    const note = text(this, x, y + 26, `Limited: ${skin.tag}. Now on your reactor.`, 17, COLORS.text,
      { fontStyle: 'normal' }).setOrigin(0.5).setAlpha(0);
    root.add([name, note]);
    this.stamp(name, 1350);
    this.tweens.add({ targets: note, alpha: 1, delay: 1500, duration: 240 });
  }

  /** A line of text that lands with a stamp. */
  private stamp(line: Phaser.GameObjects.Text, delay: number): void {
    line.setScale(1.15).setAlpha(0);
    this.tweens.add({
      targets: line, scale: 1, alpha: 1, delay, duration: 240, ease: 'Back.easeOut',
      onStart: () => sfx.play('stamp'),
    });
  }

  private get gameScene(): GameScene {
    return this.scene.get(SCENES.game) as GameScene;
  }

  private async revive(btn: NeonButton): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const ok = await platform.rewardedBreak();
    this.busy = false;
    if (ok) {
      this.scene.stop();
      this.gameScene.revive();
    } else {
      btn.setLabel('Ad unavailable').setEnabled(false);
    }
  }

  private async playAgain(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    await platform.commercialBreak();
    this.scene.stop();
    this.gameScene.scene.restart();
  }

  /** Start Endless on the map that was just cleared. */
  private async tryEndless(mapIndex: number): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    platform.measure('endless-entry', 'result', 'clicked');
    await platform.commercialBreak();
    this.scene.stop();
    this.gameScene.scene.restart({ mapIndex, endless: true });
  }

  private async nextSector(index: number): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    await platform.commercialBreak();
    this.scene.stop();
    this.gameScene.scene.restart({ mapIndex: index });
  }

  /** Lose → upgrade → retry: the Workshop offers to restart this sector. */
  private toWorkshop(mapIndex: number, endless: boolean): void {
    if (this.busy) return;
    this.scene.stop(SCENES.ui);
    this.scene.stop(SCENES.game);
    this.scene.start(SCENES.workshop, { retryMap: mapIndex, retryEndless: endless });
  }

  private toMenu(): void {
    if (this.busy) return;
    this.scene.stop(SCENES.ui);
    this.scene.stop(SCENES.game);
    this.scene.start(SCENES.menu);
  }
}
