import Phaser from 'phaser';
import { COLORS, css } from '../config';
import type { SkinId } from '../data/skins';
import {
  bakeTexture, ellipse, fillPoly, glow, metalGradient, noGlow, octagon, prism, type Ctx,
} from '../rendering/CanvasKit';
import { REACTOR_ORIGIN_Y, reactorLook } from '../rendering/ReactorRenderer';
import { Icons, NeonButton, bakeShape, drawPanel, text } from './widgets';

/**
 * Shared parts of the pause, win and lose windows: a HUD-style panel with the
 * player's reactor on its top edge, a row of stats and a row of icon buttons.
 */

/** Width of the window, and of the content inside it. */
export const WINDOW_W = 560;
export const WINDOW_INNER = 504;
/** Space the reactor takes at the top of the panel, and how far it rises above it. */
export const CREST_ROOM = 100;
export const CREST_RISE = 84;
/** Outline of quiet parts, as in the HUD. */
const LINE = 0x344963;
/** Baked at this resolution and shown at 1/RES for crisp edges. */
const RES = 2;
const CREST_BOX = 212;
const TILE_GAP = 12;

/** Top of a window of height `h`, so that the panel and its reactor are centred together. */
export function windowTop(h: number, centerY: number): number {
  return Math.round(centerY - (h - CREST_RISE) / 2);
}

export function windowPanel(scene: Phaser.Scene, x: number, y: number, h: number, color: number): Phaser.GameObjects.Image {
  const key = bakeShape(scene, `window_panel|${h}|${color}`, WINDOW_W + 16, h + 16, (g) =>
    drawPanel(g, 8, 8, WINDOW_W, h, { color, fillAlpha: 0.97, radius: 16, corners: false, sheen: false }));
  return scene.add.image(x, y + h / 2, key);
}

/** The empty eight-sided frame, 160 px wide at `scale` 1. */
export function crestFrame(scene: Phaser.Scene, color: number, scale = 1): Phaser.GameObjects.Image {
  const frame = `window_crest_${color}`;
  if (!scene.textures.exists(frame)) {
    bakeTexture(scene, frame, CREST_BOX * RES, CREST_BOX * RES, (ctx) => {
      ctx.scale(RES, RES);
      ctx.translate(CREST_BOX / 2, CREST_BOX / 2);
      const rim = octagon(0, 0, 80);
      ctx.save();
      glow(ctx, color, 14);
      fillPoly(ctx, rim, '#101a2c', css(color), 4);
      ctx.restore();
      prism(ctx, rim, 6, metalGradient(ctx, -80, -80, 160, 160, 0x222c40, 1.5, 0.7), '#0a0f1a', css(color));
      fillPoly(ctx, octagon(0, 0, 67), '#0d1524', css(color, 0.9), 1.5);
    });
  }
  return scene.add.image(0, 0, frame).setScale(scale / RES);
}

/** The reactor in an eight-sided frame. `dead` shows it dark and cracked. */
export function reactorCrest(
  scene: Phaser.Scene, x: number, y: number, color: number, skin: SkinId, dead = false,
): { root: Phaser.GameObjects.Container; light: Phaser.GameObjects.Image } {
  const add = Phaser.BlendModes.ADD;
  const look = reactorLook(scene, skin);
  const base = scene.add.image(0, 4, look.base).setOrigin(0.5, REACTOR_ORIGIN_Y);
  const light = scene.add.image(0, -4, 'fx_glow').setBlendMode(add);
  const root = scene.add.container(x, y, [crestFrame(scene, color), base, light]);
  if (dead) {
    base.setTint(0x6b7488);
    light.setTint(COLORS.red).setScale(1.8).setAlpha(0.35);
    root.add(scene.add.image(0, -2, crackKey(scene)).setScale(1 / RES));
  } else {
    light.setTint(look.light).setScale(2.4).setAlpha(0.45);
    root.add(scene.add.image(0, -2, look.ring).setScale(0.82, 0.66).setBlendMode(add));
    root.add(scene.add.image(0, -4, look.core).setBlendMode(add));
  }
  return { root, light };
}

/** A burnt-out core with red cracks running from it. */
function crackKey(scene: Phaser.Scene): string {
  const key = 'window_cracks';
  if (!scene.textures.exists(key)) {
    bakeTexture(scene, key, 100 * RES, 90 * RES, (ctx) => {
      ctx.scale(RES, RES);
      ctx.translate(50, 45);
      ellipse(ctx, 0, 0, 20, 15.5, '#05070c');
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = css(COLORS.red);
      ctx.lineWidth = 2.2;
      glow(ctx, COLORS.red, 5);
      for (const crack of [
        [-4, -4, -14, -12, -20, -26, -32, -32],
        [4, 0, 16, 6, 22, 18, 38, 22],
        [-2, 4, -10, 16, -6, 28],
        [4, -6, 14, -18, 30, -20],
      ]) {
        ctx.beginPath();
        for (let i = 0; i < crack.length; i += 2) ctx.lineTo(crack[i], crack[i + 1]);
        ctx.stroke();
      }
      noGlow(ctx);
    });
  }
  return key;
}

export interface StatRow {
  root: Phaser.GameObjects.Container;
  values: Phaser.GameObjects.Text[];
  /** Middle of each column, for a value that isn't text. */
  columns: number[];
  set(index: number, value: string): void;
}

/** Three small labels with a value under each, split by thin lines like the HUD's stats. */
export function statRow(
  scene: Phaser.Scene, x: number, y: number, stats: { label: string; value?: string; heart?: boolean }[],
): StatRow {
  const root = scene.add.container(x, y);
  const w = WINDOW_INNER / stats.length;
  const hearts: (Phaser.GameObjects.Image | null)[] = [];
  const values: Phaser.GameObjects.Text[] = [];
  const columns = stats.map((_, i) => (i + 0.5) * w - WINDOW_INNER / 2);
  const set = (i: number, value: string): void => {
    values[i].setText(value);
    const heart = hearts[i];
    values[i].setX(columns[i] + (heart ? 13 : 0));
    heart?.setX(values[i].x - values[i].width / 2 - 14);
  };
  stats.forEach((s, i) => {
    if (i > 0) root.add(scene.add.rectangle(columns[i] - w / 2, 0, 1, 48, LINE));
    root.add(text(scene, columns[i], -17, s.label, 15, COLORS.textDim).setOrigin(0.5));
    values.push(text(scene, columns[i], 13, '', 25, COLORS.text).setOrigin(0.5));
    hearts.push(s.heart ? scene.add.image(0, 14, 'ui_heart').setScale(0.75) : null);
    root.add(values[i]);
    if (hearts[i]) root.add(hearts[i]!);
    set(i, s.value ?? '');
  });
  return { root, values, columns, set };
}

/** The window's main action: one filled cyan button. */
export function primaryButton(
  scene: Phaser.Scene, x: number, y: number, w: number, label: string, onClick: () => void, h = 62, fontSize = 21,
): NeonButton {
  const btn = new NeonButton(scene, x, y, w, h, {
    label, fontSize, color: COLORS.cyan, fill: COLORS.cyan,
    panelStyle: { corners: false, glow: false, radius: 12 }, onClick,
  });
  btn.label?.setColor(css(COLORS.bg));
  return btn;
}

/** The big PLAY of the menu and sector select. */
export function playButton(
  scene: Phaser.Scene, x: number, y: number, w: number, label: string, onClick: () => void, h: number, fontSize: number,
): NeonButton {
  const btn = primaryButton(scene, x, y, w, label, onClick, h, fontSize);
  btn.label?.setX(18);
  btn.add(scene.add.image(-8 - (btn.label?.width ?? 0) / 2, 0, bakeShape(scene, 'ui_play_icon', 40, 40, (g) => {
    g.translateCanvas(18, 20);
    g.scaleCanvas(1.3, 1.3);
    Icons.play(g, COLORS.bg);
  })));
  return btn;
}

/** A quiet outlined button with its icon beside the label. */
export function iconButton(
  scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, color: number, icon: Icon, onClick: () => void,
): NeonButton {
  const btn = new NeonButton(scene, x, y, w, h, {
    label, fontSize: 19, color, panelStyle: { corners: false, glow: false, radius: 12 }, onClick,
  });
  btn.label?.setX(17);
  const key = bakeShape(scene, `ui_side_icon_${color}`, 40, 40, (g) => {
    g.translateCanvas(20, 20);
    icon(g, color);
  });
  btn.add(scene.add.image(-7 - (btn.label?.width ?? 0) / 2, 0, key));
  return btn;
}

type Icon = (g: Phaser.GameObjects.Graphics, color: number) => void;
/** Icons sit above the label, and stay cyan inside a quiet outline. */
const raised = (icon: Icon): Icon => (g, color) => {
  g.translateCanvas(0, -12);
  icon(g, color === LINE ? COLORS.cyan : color);
};
export const TileIcons = {
  home: raised(Icons.home),
  restart: raised(Icons.restart),
  target: raised(Icons.target),
  list: raised(Icons.list),
  workshop: raised(Icons.workshop),
  sound: raised(Icons.sound),
  mute: raised(Icons.mute),
};

export interface Tile {
  label: string;
  icon: Icon;
  onClick: () => void;
  color?: number;
}

/** A row of equal icon buttons for everything but the main action. */
export function tileRow(scene: Phaser.Scene, x: number, y: number, tiles: Tile[]): NeonButton[] {
  const w = (WINDOW_INNER - TILE_GAP * (tiles.length - 1)) / tiles.length;
  return tiles.map((t, i) => {
    const btn = new NeonButton(scene, x - WINDOW_INNER / 2 + w / 2 + i * (w + TILE_GAP), y, w, 68, {
      label: t.label, fontSize: 16, icon: t.icon, color: t.color ?? LINE,
      panelStyle: { corners: false, glow: false, radius: 12, sheen: false }, onClick: t.onClick,
    });
    btn.label?.setY(19);
    if (t.color !== undefined) btn.label?.setColor(css(t.color));
    return btn;
  });
}

/** One block per wave: cyan for the waves held, red for the one that broke through. */
export function waveTrack(scene: Phaser.Scene, x: number, y: number, wave: number, total: number): Phaser.GameObjects.Image {
  const key = bakeShape(scene, `window_waves|${wave}|${total}`, WINDOW_INNER, 8, (g) => {
    const gap = 5;
    const w = (WINDOW_INNER - gap * (total - 1)) / total;
    for (let i = 0; i < total; i++) {
      g.fillStyle(i < wave - 1 ? COLORS.cyan : i === wave - 1 ? COLORS.red : COLORS.raised, 1);
      g.fillRoundedRect(i * (w + gap), 0, w, 8, 3);
    }
  });
  return scene.add.image(x, y, key);
}

/* Rating stars ------------------------------------------------------------ */

/** Show the star textures at this scale for their normal size. */
export const STAR_SCALE = 1 / RES;

function starPath(ctx: Ctx, cx: number, cy: number, r: number, inner = 0.46): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * inner;
    ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  ctx.closePath();
}

/** Neon rating stars: glowing gold with a bevelled face, or a dim neon slot. */
export function starTextures(scene: Phaser.Scene): { on: string; off: string } {
  const keys = { on: 'result_star_neon_on', off: 'result_star_neon_off' };
  if (scene.textures.exists(keys.on)) return keys;
  const size = 92;
  const c = size / 2;
  const r = 33;
  bakeTexture(scene, keys.on, size * RES, size * RES, (ctx) => {
    ctx.scale(RES, RES);
    ctx.lineJoin = 'round';
    glow(ctx, COLORS.gold, 14);
    const fill = ctx.createLinearGradient(c - r, c - r, c + r * 0.6, c + r);
    fill.addColorStop(0, '#fff3b0');
    fill.addColorStop(0.45, css(COLORS.gold));
    fill.addColorStop(1, '#e08a1e');
    starPath(ctx, c, c + 2, r);
    ctx.fillStyle = fill;
    ctx.fill();
    noGlow(ctx);
    ctx.strokeStyle = '#7a4a10';
    ctx.lineWidth = 2;
    ctx.stroke();
    // bevelled inner face
    starPath(ctx, c, c + 2, r * 0.55);
    ctx.fillStyle = 'rgba(255, 250, 220, 0.42)';
    ctx.fill();
  });
  bakeTexture(scene, keys.off, size * RES, size * RES, (ctx) => {
    ctx.scale(RES, RES);
    ctx.lineJoin = 'round';
    starPath(ctx, c, c + 2, r);
    ctx.fillStyle = '#0d1424';
    ctx.fill();
    glow(ctx, COLORS.cyan, 5);
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    noGlow(ctx);
    starPath(ctx, c, c + 2, r * 0.55);
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  return keys;
}
