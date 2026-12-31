import Phaser from 'phaser';
import { COLORS, DEPTH, GAME_HEIGHT, GAME_WIDTH, SCENES, VIEW_PAD, css } from '../config';
import { MAPS } from '../data/maps';
import { sfx } from '../audio/SoundSystem';
import { platform } from '../platform';
import { enemyKey } from '../rendering/EnemyRenderer';
import { iconKey } from '../rendering/TowerRenderer';
import { bgKey } from '../rendering/EnvironmentRenderer';
import { addTextSnow } from '../rendering/WinterRenderer';
import { bakeTexture } from '../rendering/CanvasKit';
import { MenuBattle } from '../systems/MenuBattle';
import { addMenuSnow } from '../systems/SnowSystem';
import { createRng } from '../utils/MathUtils';
import { IS_WINTER } from '../utils/Season';
import { storage } from '../utils/Storage';
import { availableStars } from '../data/perks';
import { fullscreen } from '../utils/Fullscreen';
import { centerCamera } from '../utils/View';
import { primaryButton } from '../ui/StatusWindow';
import { Icons, NeonButton, bakeShape, drawPanel, text } from '../ui/widgets';
import { tapText } from '../utils/InputWords';

/** Left edge of the title and buttons, as on the sector select screen. */
const LEFT = 48;
const PLAY_W = 420;
/** Where the shade behind the text has faded out completely. */
const SHADE_END = 840;
/** Above every layer of the fight. */
const UI_DEPTH = DEPTH.FLOAT + 20;
/** Outline of quiet buttons, as in the HUD. */
const LINE = 0x344963;

/** Main menu: a live fight on the right, the title and buttons on the left. */
export class MenuScene extends Phaser.Scene {
  private battle!: MenuBattle;
  private starting = false;
  private helpLayer!: Phaser.GameObjects.Container;

  constructor() {
    super(SCENES.menu);
  }

  create(): void {
    this.starting = false;
    this.add.image(-VIEW_PAD.x, -VIEW_PAD.y, bgKey(MAPS[0])).setOrigin(0).setDepth(DEPTH.BG);
    this.battle = new MenuBattle(this, MAPS[0]);
    if (IS_WINTER) addMenuSnow(this, DEPTH.WEATHER);
    const shade = this.add.image(0, 0, this.shadeTexture()).setOrigin(0).setDepth(UI_DEPTH - 1);

    const ui = this.add.container(0, 0).setDepth(UI_DEPTH);
    const glow = this.add.image(LEFT + 250, 196, 'fx_glow')
      .setTint(COLORS.cyan).setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(760, 240).setAlpha(0.2);
    this.tweens.add({ targets: glow, alpha: 0.32, duration: 1800, yoyo: true, repeat: -1 });
    const title = text(this, LEFT - 6, 196, 'NEON GRID', 92, COLORS.cyan, {
      stroke: '#04121a', strokeThickness: 8,
      shadow: { offsetX: 0, offsetY: 0, color: css(COLORS.cyan), blur: 14, fill: true },
    }).setOrigin(0, 0.5);
    ui.add([glow, title]);
    if (IS_WINTER) ui.add(addTextSnow(this, title, 'title_snow', createRng(2026)));
    ui.add(text(this, LEFT, 278, 'The last reactor. Your defense.', 24, COLORS.textDim, { fontStyle: 'normal' }).setOrigin(0, 0.5));

    // PLAY covers the spot of sector select's PLAY, so carrying on is two taps in one place
    const play = primaryButton(this, LEFT + PLAY_W / 2, 420, PLAY_W, 'PLAY', () => void this.play(), 88, 36);
    play.label?.setX(18);
    play.add(this.add.image(-64, 0, bakeShape(this, 'menu_play_icon', 40, 40, (g) => {
      g.translateCanvas(18, 20);
      g.scaleCanvas(1.3, 1.3);
      Icons.play(g, COLORS.bg);
    })));
    ui.add(play);
    if (storage.earnedStars > 0) {
      // returning players: spend stars on permanent upgrades; once unlocked, Endless sits beside the Workshop
      const spare = availableStars();
      const endless = storage.endlessUnlocked;
      const w = endless ? 226 : PLAY_W;
      const workshop = this.sideButton(LEFT + w / 2, w, spare > 0 ? `WORKSHOP  \u2605${spare}` : 'WORKSHOP', COLORS.gold, Icons.workshop,
        () => this.scene.start(SCENES.workshop));
      if (spare > 0) this.tweens.add({ targets: workshop, scale: 1.03, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      ui.add(workshop);
      if (endless) {
        ui.add(this.sideButton(LEFT + PLAY_W - 91, 182, 'ENDLESS', COLORS.purple, Icons.endless, () => {
          platform.measure('endless-entry', 'menu', 'clicked');
          this.scene.start(SCENES.sectors, { openEndless: true });
        }));
      }
    }

    const d = storage.data;
    const cleared = MAPS.filter((_, i) => storage.starsFor(i) > 0).length;
    const best = cleared > 0
      ? `\u2605 ${storage.totalStars}/${MAPS.length * 3}   \u00b7   ${cleared}/${MAPS.length} sectors${storage.endlessTop > 0 ? `   \u00b7   Endless wave ${storage.endlessTop}` : ''}`
      : d.bestWave > 0 ? `Best run: wave ${d.bestWave}/${MAPS[0].waves.length}` : `Defend the reactor across ${MAPS.length} sectors.`;
    ui.add(text(this, LEFT, 334, best, 20, cleared > 0 || d.bestWave > 0 ? COLORS.gold : COLORS.text).setOrigin(0, 0.5));

    const sound = new NeonButton(this, 0, 0, 64, 64, {
      icon: sfx.isMuted() ? Icons.mute : Icons.sound,
      onClick: () => {
        sfx.setMuted(!sfx.isMuted());
        storage.update({ muted: sfx.isMuted() });
        sound.setIcon(sfx.isMuted() ? Icons.mute : Icons.sound);
      },
    });
    const help = new NeonButton(this, 0, 0, 64, 64, { label: '?', fontSize: 32, onClick: () => this.helpLayer.setVisible(true) });
    help.label?.setColor(css(COLORS.cyan));
    ui.add([sound, help]);
    // corner buttons and the shade follow the edges of the screen
    centerCamera(this, (view) => {
      help.setPosition(view.right - 52, view.top + 48);
      sound.setPosition(view.right - 128, view.top + 48);
      shade.setPosition(view.left, view.top).setDisplaySize(SHADE_END - view.left, view.height);
    });
    this.createHelp();

    const onKey = (ev: KeyboardEvent) => {
      if (ev.code === 'Escape') this.helpLayer.setVisible(false);
      if (ev.code === 'Enter' && !this.helpLayer.visible) void this.play();
    };
    this.input.keyboard?.on('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off('keydown', onKey));
  }

  /** Dark on the left, clear on the right: one small texture, stretched. */
  private shadeTexture(): string {
    const key = 'menu_shade';
    if (!this.textures.exists(key)) {
      bakeTexture(this, key, 512, 4, (ctx) => {
        const fade = ctx.createLinearGradient(0, 0, 512, 0);
        for (const [at, alpha] of [[0, 0.95], [0.5, 0.86], [0.75, 0.5], [1, 0]]) fade.addColorStop(at, `rgba(5,8,15,${alpha})`);
        ctx.fillStyle = fade;
        ctx.fillRect(0, 0, 512, 4);
      });
    }
    return key;
  }

  /** WORKSHOP and ENDLESS, under PLAY. */
  private sideButton(x: number, w: number, label: string, color: number,
    icon: (g: Phaser.GameObjects.Graphics, color: number) => void, onClick: () => void): NeonButton {
    const btn = new NeonButton(this, x, 506, w, 60, {
      label, fontSize: 19, color, panelStyle: { corners: false, glow: false, radius: 12 }, onClick,
    });
    btn.label?.setX(17);
    const key = bakeShape(this, `menu_icon_${color}`, 40, 40, (g) => {
      g.translateCanvas(20, 20);
      icon(g, color);
    });
    btn.add(this.add.image(17 - (btn.label?.width ?? 0) / 2 - 24, 0, key));
    return btn;
  }

  private createHelp(): void {
    const cx = GAME_WIDTH / 2;
    const c = this.add.container(0, 0).setDepth(UI_DEPTH + 1).setVisible(false);
    const w = 840;
    const h = 580;
    const top = (GAME_HEIGHT - h) / 2;
    const cardW = 384;
    const cardH = 168;
    c.add([
      this.add.rectangle(-2000, -2000, GAME_WIDTH + 4000, 4720, 0x03050a, 0.74).setOrigin(0).setInteractive(),
      this.add.image(cx, GAME_HEIGHT / 2, bakeShape(this, 'help_panel', w + 16, h + 16, (g) =>
        drawPanel(g, 8, 8, w, h, { color: COLORS.cyan, fillAlpha: 0.97, radius: 16, corners: false, sheen: false }))),
      text(this, cx, top + 46, 'HOW TO PLAY', 34, COLORS.cyan).setOrigin(0.5),
    ]);
    const card = bakeShape(this, 'help_card', cardW, cardH, (g) => {
      g.fillStyle(COLORS.raised, 0.3);
      g.fillRoundedRect(0, 0, cardW, cardH, 12);
    });
    const ring = (key: string, color: number, icon?: (g: Phaser.GameObjects.Graphics, color: number) => void) =>
      bakeShape(this, key, 116, 116, (g) => {
        g.translateCanvas(58, 58);
        g.lineStyle(3, color, 1);
        g.strokeCircle(0, 0, icon ? 40 : 54);
        icon?.(g, color);
      });
    const steps: [string, string, string[]][] = [
      ['BUILD', 'Tap a platform,\npick a tower.', [iconKey('pulse', 1)]],
      ['UPGRADE', 'Tap a tower\nto make it stronger.', [iconKey('laser', 3)]],
      ['HACK', 'Tap a machine,\nturn it on its friends.', [enemyKey('juggernaut'), ring('help_hack', COLORS.cyan)]],
      ['START EARLY', 'Tap the red beacon\nfor bonus credits.', [ring('help_beacon', COLORS.red, Icons.chevrons)]],
    ];
    steps.forEach(([label, body, pictures], i) => {
      const x = cx + (i % 2 === 0 ? -1 : 1) * (cardW / 2 + 8);
      const y = top + 90 + cardH / 2 + Math.floor(i / 2) * (cardH + 16);
      c.add(this.add.image(x, y, card));
      for (const key of pictures) {
        const img = this.add.image(x - cardW / 2 + 78, y, key);
        const room = pictures.length > 1 && key === pictures[0] ? 84 : 116;
        c.add(img.setScale(Math.min(room / img.width, room / img.height, 1.4)));
      }
      c.add(text(this, x - cardW / 2 + 154, y - 40, label, 24, COLORS.text).setOrigin(0, 0.5));
      c.add(text(this, x - cardW / 2 + 154, y + 16, tapText(body), 22, COLORS.textDim,
        { fontStyle: 'normal', lineSpacing: 4 }).setOrigin(0, 0.5));
    });

    const keyboard = text(this, cx, top + 462,
      'Space: wave   \u00b7   1-7: build   \u00b7   T: target   \u00b7   U: upgrade   \u00b7   S: sell   \u00b7   F: speed   \u00b7   P: pause',
      16, COLORS.textDim).setOrigin(0.5);
    c.add(keyboard);
    c.add(new NeonButton(this, cx - cardW / 2 - 8, top + h - 59, cardW, 62, {
      label: 'REPLAY TUTORIAL', fontSize: 20, color: LINE,
      panelStyle: { corners: false, glow: false, radius: 12 },
      onClick: () => { storage.update({ tutorialDone: false }); void this.play(); },
    }));
    c.add(primaryButton(this, cx + cardW / 2 + 8, top + h - 59, cardW, 'GOT IT', () => c.setVisible(false)));

    const layout = () => keyboard.setVisible(this.scale.canvas.getBoundingClientRect().width >= 1000
      && !window.matchMedia('(pointer: coarse)').matches);
    layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, layout);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,
      () => this.scale.off(Phaser.Scale.Events.RESIZE, layout));
    this.helpLayer = c;
  }

  private async play(): Promise<void> {
    if (this.starting) return;
    this.starting = true;
    sfx.unlock();
    // First-time players go straight into Sector 1; afterwards PLAY opens sector select.
    if (storage.starsFor(0) > 0) {
      this.scene.start(SCENES.sectors);
      return;
    }
    // still inside the tap gesture, so the browser allows fullscreen
    fullscreen.enterOnTouchDevices();
    await platform.commercialBreak();
    this.scene.start(SCENES.game, { mapIndex: 0 });
  }

  update(_time: number, delta: number): void {
    this.battle.update(delta);
  }
}
