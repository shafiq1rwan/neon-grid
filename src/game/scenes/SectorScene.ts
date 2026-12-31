import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, SCENES, css } from '../config';
import { challengesFor } from '../data/challenges';
import { ENDLESS } from '../data/endless';
import { ENEMIES } from '../data/enemies';
import { MAPS, newEnemiesInMap, newTowersInMap, type MapDef } from '../data/maps';
import { availableStars } from '../data/perks';
import { equippedSkin, skinRewardFor } from '../data/skins';
import { TOWERS } from '../data/towers';
import { sfx } from '../audio/SoundSystem';
import { platform } from '../platform';
import type { Ctx } from '../rendering/CanvasKit';
import { enemyKey } from '../rendering/EnemyRenderer';
import { ensureMapBackground, ensureMapThumb, placeViewBackground, thumbKey } from '../rendering/EnvironmentRenderer';
import { addReactorPreview } from '../rendering/ReactorRenderer';
import { iconKey } from '../rendering/TowerRenderer';
import { addMenuSnow } from '../systems/SnowSystem';
import { Icons, NeonButton, bakeShape, text } from '../ui/widgets';
import { fullscreen } from '../utils/Fullscreen';
import { PathData } from '../utils/MathUtils';
import { IS_WINTER } from '../utils/Season';
import { storage } from '../utils/Storage';
import { centerCamera, type ViewBounds } from '../utils/View';

/** Left edge of the mission text, and the widest it may get. */
const INFO_X = 48;
const INFO_W = 560;
const PLAY_Y = 450;
/** Row of tiles along the bottom: every sector, then Endless. It shrinks to fit more sectors. */
const ROW_TOP = 528;
const TILE_H = 168;
const TILE_GAP = 16;
const TILE_MAX_W = 196;
const ROW_W = GAME_WIDTH - 48;
/** Space around a baked tile frame for its glow. */
const PAD = 14;

const DIM = 0xa9b8d8;
const VIOLET = 0xd0a4ff;

/** The same screen picks a campaign sector or an Endless map. */
type Mode = 'campaign' | 'endless';

interface Tile {
  root: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Image;
  picture: Phaser.GameObjects.Image | null;
}

function starPoints(cx: number, cy: number, r: number): Phaser.Geom.Point[] {
  const pts: Phaser.Geom.Point[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push(new Phaser.Geom.Point(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr));
  }
  return pts;
}

function lanesOf(map: MapDef): PathData[] {
  return map.paths.map((lane) => new PathData(lane, map.cornerRadius));
}

/** Darkens the map behind the mission text (left), the tiles (bottom) and the buttons (top). */
function shadeHero(locked: boolean, endless: boolean): (ctx: Ctx, view: ViewBounds) => void {
  // Endless has a violet cast, so the two modes look different at a glance
  const tone = endless ? '17,8,38' : '5,8,15';
  return (ctx, view) => {
    const fill = (x0: number, y0: number, x1: number, y1: number, stops: [number, number][]) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      for (const [at, alpha] of stops) g.addColorStop(at, `rgba(${tone},${alpha})`);
      ctx.fillStyle = g;
      ctx.fillRect(view.left, view.top, view.width, view.height);
    };
    fill(0, 0, 820, 0, [[0, 0.94], [0.5, 0.84], [1, 0]]);
    fill(0, 430, 0, 560, [[0, 0], [1, 0.92]]);
    fill(0, 0, 0, 120, [[0, 0.8], [1, 0]]);
    const wash = locked ? 0.55 : endless ? 0.2 : 0;
    if (wash > 0) {
      ctx.fillStyle = `rgba(${tone},${wash})`;
      ctx.fillRect(view.left, view.top, view.width, view.height);
    }
  };
}

/**
 * Campaign sector select. The chosen sector's real map fills the screen with
 * its briefing and PLAY; the next unfinished sector is chosen on arrival, so
 * carrying on is one tap. Tiles below pick another sector. The Endless tile
 * switches the whole screen to choosing an Endless map, and back.
 */
export class SectorScene extends Phaser.Scene {
  private starting = false;
  private mode: Mode = 'campaign';
  private selected = 0;
  /** First unlocked sector that hasn't been cleared, or -1 when all have. */
  private nextUp = -1;
  private tiles: Tile[] = [];
  /** Last tile of the row: to Endless, or back to the campaign. */
  private switchTile: Phaser.GameObjects.Container | null = null;
  private hero: Phaser.GameObjects.Image | null = null;
  private heroReactor: Phaser.GameObjects.Container | null = null;
  private heroTimer: Phaser.Time.TimerEvent | null = null;
  private info: Phaser.GameObjects.Container | null = null;
  private tileW = TILE_MAX_W;

  constructor() {
    super(SCENES.sectors);
  }

  /** `sector` opens the campaign on that sector instead of the next unfinished one. */
  create(data?: { openEndless?: boolean; sector?: number }): void {
    this.starting = false;
    this.tiles = [];
    this.switchTile = null;
    this.hero = null;
    this.heroReactor = null;
    this.heroTimer = null;
    this.info = null;
    // Phaser keeps the last start data when a scene is started again without
    // any, so forget it: a plain PLAY must not open Endless again.
    this.sys.settings.data = {};
    this.nextUp = MAPS.findIndex((_, i) => storage.isUnlocked(i) && storage.starsFor(i) === 0);

    this.cameras.main.setBackgroundColor(COLORS.bg);
    // the hero is baked for the current view, so a resize or rotation rebuilds it
    centerCamera(this, () => { if (this.hero) this.drawHero(); });
    if (IS_WINTER) addMenuSnow(this);

    this.createTopBar();
    // the menu's ENDLESS button opens the Endless side straight away
    this.setMode(data?.openEndless && storage.endlessUnlocked ? 'endless' : 'campaign');
    if (data?.sector !== undefined) this.select(data.sector);

    const onKey = (ev: KeyboardEvent) => {
      if (ev.code === 'Escape' && this.mode === 'endless') this.setMode('campaign');
      else if (ev.code === 'Escape') this.scene.start(SCENES.menu);
      else if (ev.code === 'ArrowLeft' && this.selected > 0) this.select(this.selected - 1);
      else if (ev.code === 'ArrowRight' && this.selected < MAPS.length - 1) this.select(this.selected + 1);
      // `repeat`: Enter still held down from the menu must not start a run
      else if (ev.code === 'Enter' && !ev.repeat && this.playable(this.selected)) void this.startSector(this.selected);
    };
    this.input.keyboard?.on('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off('keydown', onKey));
  }

  private createTopBar(): void {
    new NeonButton(this, 92, 52, 140, 52, {
      label: '‹  MENU', fontSize: 19, color: COLORS.textDim,
      onClick: () => this.scene.start(SCENES.menu),
    });
    let right = GAME_WIDTH - 24;
    if (storage.earnedStars > 0) {
      const spare = availableStars();
      new NeonButton(this, GAME_WIDTH - 124, 52, 200, 52, {
        label: spare > 0 ? `WORKSHOP  ★ ${spare}` : 'WORKSHOP', fontSize: 19, color: COLORS.gold,
        onClick: () => this.scene.start(SCENES.workshop),
      });
      right -= 222;
    }
    text(this, right, 52, `★ ${storage.totalStars} / ${MAPS.length * 3}`, 24, COLORS.gold).setOrigin(1, 0.5);
  }

  /* Campaign / Endless --------------------------------------------------- */

  private setMode(mode: Mode): void {
    this.mode = mode;
    let index = this.nextUp >= 0 ? this.nextUp : MAPS.length - 1;
    if (mode === 'endless') {
      // stay on the sector being looked at if it can be played; otherwise the best run's map
      const best = storage.endlessTop > 0 ? storage.data.endlessBest.indexOf(storage.endlessTop) : -1;
      const lastCleared = MAPS.reduce((last, _, i) => (storage.starsFor(i) > 0 ? i : last), 0);
      index = this.tiles.length > 0 && this.playable(this.selected) ? this.selected : best >= 0 ? best : lastCleared;
    }
    for (const tile of this.tiles) tile.root.destroy();
    this.switchTile?.destroy();
    this.tiles = [];
    this.createTiles();
    this.select(index);
  }

  /** Campaign: unlocked by clearing the sector before. Endless: only maps of cleared sectors. */
  private playable(index: number): boolean {
    return this.mode === 'endless' ? storage.starsFor(index) > 0 : storage.isUnlocked(index);
  }

  /* Hero: the chosen sector -------------------------------------------- */

  private select(index: number): void {
    this.selected = index;
    this.tiles.forEach((_, i) => this.styleTile(i));
    this.showInfo(index);
    // The text changes at once; the picture follows a moment later, because a
    // map that hasn't been shown yet takes a while to draw on slow machines.
    // (Starting that sector then has nothing left to draw.)
    this.heroReactor?.destroy();
    this.heroReactor = null;
    this.hero?.setAlpha(0.25);
    this.heroTimer?.remove();
    this.heroTimer = this.time.delayedCall(40, () => {
      this.drawHero();
      this.tweens.add({ targets: [this.hero, this.heroReactor], alpha: { from: 0.25, to: 1 }, duration: 260 });
      this.paintNextThumb();
    });
  }

  private drawHero(): void {
    const map = MAPS[this.selected];
    const locked = !this.playable(this.selected);
    const endless = this.mode === 'endless';
    ensureMapBackground(this, map, lanesOf(map));
    this.hero = placeViewBackground(this, this.hero, map, -2, {
      name: `hero-${this.mode}${locked ? '-locked' : ''}`, paint: shadeHero(locked, endless),
    });
    this.heroReactor?.destroy();
    this.heroReactor = addReactorPreview(this, map.reactor.x, map.reactor.y, equippedSkin().id).setDepth(-1);
    if (locked) this.heroReactor.setVisible(false);
  }

  private showInfo(index: number): void {
    this.info?.destroy();
    const map = MAPS[index];
    const c = this.add.container(0, 0);
    this.info = c;
    const name = text(this, INFO_X - 2, 134, map.name, 56, COLORS.text, { stroke: '#04121a', strokeThickness: 6 });
    if (name.width > INFO_W) name.setScale(INFO_W / name.width);
    c.add(name);
    if (this.mode === 'endless') this.endlessInfo(c, index);
    else this.campaignInfo(c, index);

    if (this.playable(index)) {
      const endless = this.mode === 'endless';
      const play = new NeonButton(this, INFO_X + 165, PLAY_Y, 330, 84, {
        label: endless ? 'PLAY ENDLESS' : 'PLAY', fontSize: endless ? 28 : 34, color: COLORS.green, fill: 0x10291f,
        onClick: () => void this.startSector(index),
      });
      play.label?.setX(18);
      play.add(this.add.image(endless ? -106 : -60, 0, bakeShape(this, 'sector_play_icon', 40, 40, (g) => {
        g.translateCanvas(18, 20);
        g.scaleCanvas(1.3, 1.3);
        Icons.play(g, COLORS.green);
      })));
      c.add(play);
    } else {
      // campaign: the sector before opens this one; Endless: this sector itself has to be cleared
      const needed = this.mode === 'endless' ? index + 1 : index;
      const locked = new NeonButton(this, INFO_X + 165, PLAY_Y, 330, 84, {
        label: `CLEAR SECTOR ${needed} FIRST`, fontSize: 22, color: COLORS.textDim, onClick: () => undefined,
      });
      locked.setEnabled(false).label?.setColor(css(DIM));
      c.add(locked);
    }
  }

  private campaignInfo(c: Phaser.GameObjects.Container, index: number): void {
    const map = MAPS[index];
    const unlocked = storage.isUnlocked(index);
    const stars = storage.starsFor(index);
    const state = !unlocked ? 'Locked' : stars > 0 ? 'Cleared' : 'Next mission';
    c.add(text(this, INFO_X, 104, `Sector ${index + 1}  ·  ${state}  ·  ${map.waves.length} waves`, 23,
      !unlocked ? DIM : stars > 0 ? COLORS.gold : COLORS.cyan));
    const twist = text(this, INFO_X, 208, map.subtitle, 21, DIM, { fontStyle: 'normal', wordWrap: { width: INFO_W } });
    c.add(twist);
    let y = 238 + twist.height;
    for (let s = 0; s < 3; s++) c.add(this.add.image(INFO_X + 17 + s * 40, y, this.starTexture(s < stars, 17)));
    this.addNews(c, index, INFO_X + 142, y);
    y += 36;
    for (const challenge of challengesFor(index)) {
      const done = storage.hasChallenge(challenge.id);
      c.add(text(this, INFO_X + 4, y, done ? '✓' : '•', 21, done ? COLORS.green : DIM).setOrigin(0, 0.5));
      c.add(text(this, INFO_X + 32, y, challenge.text, 21, COLORS.text, { fontStyle: 'normal' }).setOrigin(0, 0.5));
      c.add(text(this, INFO_X + 400, y, done ? 'Done' : '+1 ★', 20, done ? COLORS.green : COLORS.gold).setOrigin(1, 0.5));
      y += 32;
    }
    // limited reactor skin, while a win here would give it
    const reward = skinRewardFor(map.id);
    if (reward?.limited) {
      c.add(addReactorPreview(this, INFO_X + 400, PLAY_Y + 6, reward.id, 0.66));
      c.add(text(this, INFO_X + 462, PLAY_Y, `Limited skin:\nwin by ${reward.limited.until}`, 20, COLORS.ice,
        { lineSpacing: 2, stroke: '#05080f', strokeThickness: 4 }).setOrigin(0, 0.5));
    }
  }

  /** Best wave here, and progress to the milestone stars (earned once, by the best run on any map). */
  private endlessInfo(c: Phaser.GameObjects.Container, index: number): void {
    const here = storage.endlessBestFor(index);
    const top = storage.endlessTop;
    const state = !this.playable(index) ? 'Locked' : here > 0 ? `Best here: wave ${here}` : 'Not played yet';
    c.add(text(this, INFO_X, 104, `∞  Endless  ·  ${state}`, 23, this.playable(index) ? VIOLET : DIM));
    c.add(text(this, INFO_X, 208, 'Waves never stop. How long can you hold?', 21, DIM, { fontStyle: 'normal' }));

    const y = 278;
    const w = 420;
    const last = ENDLESS.milestones[ENDLESS.milestones.length - 1];
    const at = (wave: number) => (Math.min(wave, last) / last) * w;
    c.add(this.add.rectangle(INFO_X, y, w, 10, 0x2a3358).setOrigin(0, 0.5));
    if (top > 0) c.add(this.add.rectangle(INFO_X, y, at(top), 10, COLORS.purple).setOrigin(0, 0.5));
    for (const wave of ENDLESS.milestones) {
      const earned = top >= wave;
      c.add(this.add.image(INFO_X + at(wave), y - 1, this.starTexture(earned, 17)));
      c.add(text(this, INFO_X + at(wave), y + 34, `Wave ${wave}`, 19, earned ? COLORS.gold : DIM).setOrigin(0.5));
    }
    const next = ENDLESS.milestones.find((wave) => top < wave);
    const hint = next === undefined ? `Best run: wave ${top}. All ${ENDLESS.milestones.length} stars earned!`
      : top > 0 ? `Best run: wave ${top}. Next ★ at wave ${next}.` : `Reach wave ${next} on any map for your first ★.`;
    c.add(text(this, INFO_X, y + 74, hint, 21, COLORS.text, { fontStyle: 'normal' }).setOrigin(0, 0.5));
  }

  /** What the sector adds to the game: its new towers, otherwise its new machines. */
  private addNews(c: Phaser.GameObjects.Container, index: number, x: number, y: number): void {
    if (index === 0) return;
    const towers = newTowersInMap(index);
    const machines = towers.length > 0 ? [] : newEnemiesInMap(index);
    const icons = towers.length > 0 ? towers.map((t) => iconKey(t, 2)) : machines.map(enemyKey);
    if (icons.length === 0) return;
    for (const key of icons) {
      const img = this.add.image(x + 22, y, key);
      img.setScale(Math.min(44 / img.width, 44 / img.height, 1));
      c.add(img);
      x += 48;
    }
    const names = towers.length > 0 ? towers.map((t) => TOWERS[t].name).join(' + ') : machines.map((t) => ENEMIES[t].name).join(' + ');
    const label = text(this, x + 6, y, `New: ${names}`, 20, towers.length > 0 ? TOWERS[towers[0]].color : 0xff7d90,
      { stroke: '#05080f', strokeThickness: 4 }).setOrigin(0, 0.5);
    const room = INFO_X + INFO_W + 40 - label.x;
    if (label.width > room) label.setScale(room / label.width);
    c.add(label);
  }

  private starTexture(on: boolean, r: number): string {
    const size = r * 2 + 6;
    return bakeShape(this, `sector_star_${r}_${on ? 'on' : 'off'}`, size, size, (g) => {
      const pts = starPoints(size / 2, size / 2 + 1, r);
      g.fillStyle(on ? COLORS.gold : 0x1a2338, 1);
      g.fillPoints(pts, true);
      g.lineStyle(1.5, on ? 0xfff0b0 : 0x3a4a6c, 1);
      g.strokePoints(pts, true);
    });
  }

  /* Tiles --------------------------------------------------------------- */

  private createTiles(): void {
    const count = MAPS.length + 1;
    this.tileW = Math.floor(Math.min(TILE_MAX_W, (ROW_W - (count - 1) * TILE_GAP) / count));
    const step = this.tileW + TILE_GAP;
    const first = GAME_WIDTH / 2 - ((count - 1) / 2) * step;
    MAPS.forEach((map, i) => this.tiles.push(this.createSectorTile(map, i, first + i * step)));
    this.createSwitchTile(first + (count - 1) * step);
  }

  private get pictureH(): number {
    return Math.round(((this.tileW - 6) * GAME_HEIGHT) / GAME_WIDTH);
  }

  private createSectorTile(map: MapDef, index: number, x: number): Tile {
    const w = this.tileW;
    const unlocked = this.playable(index);
    const endless = this.mode === 'endless';
    const stars = storage.starsFor(index);
    const root = this.add.container(x, ROW_TOP + TILE_H / 2);
    const frame = this.add.image(0, 0, '__DEFAULT');
    // a plan of the roads stands in until the real picture is painted
    const ready = this.textures.exists(thumbKey(map));
    const pw = w - 6;
    const ph = this.pictureH;
    const picture = this.add.image(0, -TILE_H / 2 + 3 + ph / 2, ready ? thumbKey(map)
      : bakeShape(this, `schematic_${map.id}`, pw, ph, (g) => this.drawSchematic(g, map, pw, ph)));
    if (!unlocked) picture.setTint(0x59627a);
    root.add([frame, picture]);

    const nameY = -TILE_H / 2 + ph + 19;
    const name = text(this, -w / 2 + 11, nameY, `${index + 1}  ${map.name}`, 18, unlocked ? COLORS.text : DIM).setOrigin(0, 0.5);
    if (name.width > w - 20) name.setScale((w - 20) / name.width);
    root.add(name);
    const footY = nameY + 26;
    if (!unlocked) {
      root.add(this.add.image(0, picture.y, this.lockTexture()));
      root.add(text(this, -w / 2 + 11, footY, 'Locked', 18, DIM, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    } else if (endless) {
      const best = storage.endlessBestFor(index);
      root.add(text(this, -w / 2 + 11, footY, best > 0 ? `Best wave ${best}` : 'Not played yet', 18, best > 0 ? COLORS.gold : DIM,
        { fontStyle: best > 0 ? 'bold' : 'normal' }).setOrigin(0, 0.5));
    } else if (stars > 0) {
      for (let s = 0; s < 3; s++) root.add(this.add.image(-w / 2 + 22 + s * 27, footY, this.starTexture(s < stars, 11)));
    } else {
      root.add(text(this, -w / 2 + 11, footY, 'Next', 19, COLORS.cyan).setOrigin(0, 0.5));
    }
    const reward = endless ? undefined : skinRewardFor(map.id);
    if (reward) root.add(addReactorPreview(this, w / 2 - 32, -TILE_H / 2 + 26, reward.id, 0.4));

    this.addTap(root, () => {
      if (this.selected === index) return;
      sfx.play('click');
      this.select(index);
    });
    return { root, frame, picture };
  }

  private styleTile(index: number): void {
    const tile = this.tiles[index];
    const on = index === this.selected;
    tile.frame.setTexture(this.frameTexture(on ? (this.mode === 'endless' ? COLORS.purple : COLORS.cyan) : 0x3a4a70, on));
    tile.root.setY(ROW_TOP + TILE_H / 2 - (on ? 8 : 0));
  }

  private frameTexture(color: number, lit: boolean, fill: number = COLORS.panel): string {
    const w = this.tileW;
    return bakeShape(this, `sector_tile_${w}_${color}_${lit}_${fill}`, w + PAD * 2, TILE_H + PAD * 2, (g) => {
      if (lit) {
        for (const [width, alpha] of [[14, 0.08], [9, 0.14], [5, 0.3]]) {
          g.lineStyle(width, color, alpha);
          g.strokeRoundedRect(PAD, PAD, w, TILE_H, 10);
        }
      }
      g.fillStyle(fill, 1);
      g.fillRoundedRect(PAD, PAD, w, TILE_H, 10);
      g.lineStyle(lit ? 3 : 2, color, 1);
      g.strokeRoundedRect(PAD, PAD, w, TILE_H, 10);
    });
  }

  private lockTexture(): string {
    return bakeShape(this, 'sector_lock', 48, 52, (g) => {
      g.lineStyle(5, 0xb8c6e4, 1);
      g.beginPath();
      g.arc(24, 19, 12, Math.PI, 0);
      g.strokePath();
      g.lineBetween(12, 18, 12, 26);
      g.lineBetween(36, 18, 36, 26);
      g.fillStyle(0xb8c6e4, 1);
      g.fillRoundedRect(4, 23, 40, 27, 5);
    });
  }

  private createSwitchTile(x: number): void {
    const w = this.tileW;
    const root = this.add.container(x, ROW_TOP + TILE_H / 2);
    this.switchTile = root;
    const nameY = -TILE_H / 2 + this.pictureH + 19;
    const face = (frame: number, fill: number, glyph: string, color: number, name: string, nameColor: number, foot: string, footColor: number) => {
      root.add(this.add.image(0, 0, this.frameTexture(frame, false, fill)));
      root.add(text(this, 0, -TILE_H / 2 + 50, glyph, 92, color).setOrigin(0.5));
      root.add(text(this, -w / 2 + 11, nameY, name, 18, nameColor).setOrigin(0, 0.5));
      const footText = text(this, -w / 2 + 11, nameY + 26, foot, 18, footColor).setOrigin(0, 0.5);
      if (footText.width > w - 20) footText.setScale((w - 20) / footText.width);
      root.add(footText);
    };
    if (this.mode === 'endless') {
      face(COLORS.cyan, 0x0c2232, '‹', COLORS.cyan, 'Campaign', COLORS.text, `★ ${storage.totalStars} / ${MAPS.length * 3}`, COLORS.gold);
      this.addTap(root, () => {
        sfx.play('click');
        this.setMode('campaign');
      });
      return;
    }
    const unlocked = storage.endlessUnlocked;
    const best = storage.endlessTop;
    face(unlocked ? COLORS.purple : 0x2a3550, 0x1c1138, '∞', unlocked ? COLORS.purple : DIM, 'Endless', unlocked ? VIOLET : DIM,
      !unlocked ? 'Clear Sector 1' : best > 0 ? `Best wave ${best}` : 'How far can you go?', unlocked ? COLORS.gold : DIM);
    this.addTap(root, () => {
      if (!unlocked) {
        sfx.play('error');
        this.tweens.add({ targets: root, x: x + 6, duration: 50, yoyo: true, repeat: 2 });
        return;
      }
      sfx.play('click');
      this.setMode('endless');
    });
  }

  private addTap(root: Phaser.GameObjects.Container, onTap: () => void): void {
    const hit = this.add.zone(0, 0, this.tileW, TILE_H).setInteractive({ useHandCursor: true });
    root.add(hit);
    let pressed = false;
    hit.on('pointerdown', () => {
      pressed = true;
      root.setScale(0.97);
    });
    hit.on('pointerout', () => {
      pressed = false;
      root.setScale(1);
    });
    hit.on('pointerup', () => {
      root.setScale(1);
      if (!pressed) return;
      pressed = false;
      onTap();
    });
  }

  /** Paints the missing tile pictures one at a time, with a pause between them so taps still get through. */
  private paintNextThumb(): void {
    const index = MAPS.findIndex((m) => !this.textures.exists(thumbKey(m)));
    if (index < 0) return;
    this.heroTimer = this.time.delayedCall(120, () => {
      const map = MAPS[index];
      ensureMapThumb(this, map, lanesOf(map), this.tileW - 6, this.pictureH);
      this.tiles[index].picture?.setTexture(thumbKey(map));
      this.paintNextThumb();
    });
  }

  /** Plan of a sector's roads, platforms and reactor. */
  private drawSchematic(g: Phaser.GameObjects.Graphics, map: MapDef, w: number, h: number): void {
    const k = w / GAME_WIDTH;
    g.fillStyle(0x0b1020, 1);
    g.fillRect(0, 0, w, h);
    const px = (x: number) => Phaser.Math.Clamp(x, 0, GAME_WIDTH) * k;
    for (const lane of map.paths) {
      g.lineStyle(map.roadWidth * k + 2, 0x2c3a58, 1);
      g.beginPath();
      g.moveTo(px(lane[0].x), lane[0].y * k);
      for (const p of lane) g.lineTo(px(p.x), p.y * k);
      g.strokePath();
    }
    g.fillStyle(COLORS.cyan, 0.75);
    for (const p of map.platforms) g.fillCircle(px(p.x), p.y * k, 4);
    g.fillStyle(COLORS.cyan, 1);
    g.fillCircle(px(map.reactor.x), map.reactor.y * k, 7);
  }

  private async startSector(index: number): Promise<void> {
    if (this.starting) return;
    this.starting = true;
    sfx.unlock();
    // still inside the tap gesture, so the browser allows fullscreen
    fullscreen.enterOnTouchDevices();
    await platform.commercialBreak();
    this.scene.start(SCENES.game, { mapIndex: index, endless: this.mode === 'endless' });
  }
}
