import type Phaser from 'phaser';
import { COLORS, css } from '../config';
import { PERKS, type PerkDef, type PerkId } from '../data/perks';
import type { ViewBounds } from '../utils/View';
import {
  bakeTexture,
  bolt,
  circle,
  ellipse,
  fillPoly,
  fillRR,
  glow,
  line,
  metalGradient,
  neonDot,
  neonLine,
  octagon,
  prism,
  shade,
  type Ctx,
} from './CanvasKit';
import { GUNMETAL, INK, armor, bakeMachine, core, hull } from './MachineKit';

/*
 * Art for the Workshop: the bay's metal floor, one picture per upgrade and the
 * sockets and cables around the reactor. Baked the first time it is needed.
 */

/** Pictures are drawn in a 128-unit box at twice the size. */
const ICON_RES = 2;
const ICON_BOX = 132;

/** Upgrade picture. `size` is its height on screen for `setScale(size / PERK_ICON_SIZE)`. */
export const PERK_ICON_SIZE = ICON_BOX * ICON_RES;

const PLATE: Record<PerkId, number> = {
  budget: 0x8f6e1c,
  bounty: 0x237048,
  salvage: 0x9a531a,
  spare: 0x14627f,
  plating: 0x8a2462,
};

export function perkIconKey(id: PerkId): string {
  return `ws_icon_${id}`;
}

export function ensureWorkshopArt(scene: Phaser.Scene): void {
  if (scene.textures.exists('ws_star')) return;
  for (const perk of PERKS) {
    const size = ICON_BOX * ICON_RES;
    bakeMachine(scene, perkIconKey(perk.id), size, size, { color: perk.color, scale: ICON_RES, outline: 0.9 },
      (ctx) => ICONS[perk.id](ctx, perk, PLATE[perk.id]));
  }
  bakeTexture(scene, 'ws_star', 44, 44, (ctx) => {
    glow(ctx, COLORS.gold, 5);
    fillPoly(ctx, star(22, 23, 16), css(COLORS.gold), '#fff0b0', 1.5);
  });
}

function star(cx: number, cy: number, r: number): number[] {
  const pts: number[] = [];
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const d = k % 2 ? r * 0.45 : r;
    pts.push(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
  }
  return pts;
}

/* Upgrade pictures ------------------------------------------------------ */

const ICONS: Record<PerkId, (ctx: Ctx, perk: PerkDef, plate: number) => void> = {
  /** Stacks of credits. */
  budget(ctx, perk) {
    for (const [x, count] of [[-25, 3], [25, 4], [0, 6]]) {
      for (let k = 0; k < count; k++) coin(ctx, x, (x ? 26 : 34) - k * 9.5, 21, perk.color);
    }
    neonDot(ctx, 0, -14, 3, 0xfff0b0, 8);
  },
  /** Victory flag. */
  bounty(ctx, perk, plate) {
    hull(ctx, [-34, 40, -34, -44, -28, -48, -23, -44, -23, 40], 0x4a566c);
    armor(ctx, [-23, -42, 38, -36, 26, -18, 40, 2, -23, 8], plate, perk.color, 3, 1.6);
    fillPoly(ctx, star(3, -17, 12), css(COLORS.gold), INK, 1.2);
    hull(ctx, [-44, 48, -40, 38, -17, 38, -13, 48], GUNMETAL);
    neonLine(ctx, -36, 44, -21, 44, perk.color, 2, 5);
  },
  /** Gear and wrench. */
  salvage(ctx, perk, plate) {
    const gear: number[] = [];
    for (let k = 0; k < 10; k++) {
      for (const [turn, r] of [[-0.2, 31], [-0.13, 41], [0.13, 41], [0.2, 31]]) {
        const a = (k / 10) * Math.PI * 2 + turn;
        gear.push(Math.cos(a) * r - 6, Math.sin(a) * r + 4);
      }
    }
    armor(ctx, gear, plate, perk.color, 2.6, 1.8);
    circle(ctx, -6, 4, 21, '#1a2232', INK, 1.6);
    circle(ctx, -6, 4, 17, undefined, css(perk.color, 0.7), 1.4);
    ctx.save();
    ctx.translate(2, -2);
    ctx.rotate(-0.78);
    hull(ctx, [-40, -6, 22, -6, 28, -15, 42, -16, 34, -5, 34, 5, 42, 16, 28, 15, 22, 6, -40, 6, -45, 0], 0x8290a8, 1.8);
    neonLine(ctx, -32, 0, 14, 0, perk.color, 2, 4);
    ctx.restore();
  },
  /** Battery with a hack charge in it. */
  spare(ctx, perk, plate) {
    hull(ctx, [-12, -50, 12, -50, 12, -40, -12, -40], 0x5b6880);
    hull(ctx, [-27, -34, -21, -41, 21, -41, 27, -34, 27, 38, 21, 45, -21, 45, -27, 38], GUNMETAL, 2);
    fillRR(ctx, -17, -29, 34, 62, 5, '#0a1622', INK, 1.4);
    ctx.save();
    glow(ctx, perk.color, 9);
    for (let k = 0; k < 3; k++) fillRR(ctx, -13, 18 - k * 19, 26, 13, 3, css(perk.color, k === 2 ? 0.95 : 0.75));
    ctx.restore();
    for (const s of [-1, 1]) armor(ctx, [s * 33, -24, s * 25, -30, s * 25, 34, s * 33, 28], plate, perk.color, 2, 1.4);
    ctx.save();
    glow(ctx, 0xffffff, 5);
    fillPoly(ctx, [4, -26, -12, 6, -1, 6, -5, 29, 13, -6, 2, -6], '#ffffff', INK, 1.6);
    ctx.restore();
  },
  /** Armoured shield. */
  plating(ctx, perk, plate) {
    hull(ctx, [0, -50, 40, -36, 38, 6, 24, 32, 0, 48, -24, 32, -38, 6, -40, -36], GUNMETAL, 2);
    for (const s of [-1, 1]) {
      armor(ctx, [s * 3, -41, s * 33, -31, s * 32, 3, s * 3, 3], plate, perk.color, 2.6, 1.5);
      armor(ctx, [s * 31, 9, s * 3, 9, s * 3, 38, s * 20, 27], plate, perk.color, 2.6, 1.5);
      bolt(ctx, s * 25, -25, 2);
    }
    core(ctx, 0, 2, 9, perk.color);
  },
};

function coin(ctx: Ctx, x: number, y: number, r: number, color: number): void {
  const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
  g.addColorStop(0, css(shade(color, 0.75)));
  g.addColorStop(0.35, css(shade(color, 1.1)));
  g.addColorStop(1, css(shade(color, 0.38)));
  ctx.beginPath();
  ctx.moveTo(x - r, y);
  ctx.lineTo(x - r, y + 6);
  ctx.ellipse(x, y + 6, r, r * 0.42, 0, Math.PI, 0, true);
  ctx.lineTo(x + r, y);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ellipse(ctx, x, y, r, r * 0.42, css(shade(color, 0.95)), INK, 1.4);
  ellipse(ctx, x, y, r * 0.62, r * 0.26, css(shade(color, 0.5)), css(shade(color, 1.3)), 1.2);
}

/* Sockets and cables ---------------------------------------------------- */

const SOCKET_SIZE = 140;

/** Eight-sided socket an upgrade sits in; `on` lights its edge. */
export function socketKey(scene: Phaser.Scene, color: number, on: boolean): string {
  const key = `ws_socket_${color}_${on ? 'on' : 'off'}`;
  if (scene.textures.exists(key)) return key;
  bakeTexture(scene, key, SOCKET_SIZE, SOCKET_SIZE, (ctx) => {
    ctx.translate(SOCKET_SIZE / 2, SOCKET_SIZE / 2);
    const rim = octagon(0, 0, 54);
    if (on) {
      ctx.save();
      glow(ctx, color, 13);
      fillPoly(ctx, rim, '#101a2c', css(color), 4);
      ctx.restore();
    }
    prism(ctx, rim, 5, metalGradient(ctx, -54, -54, 108, 108, 0x222c40, 1.5, 0.7), '#0a0f1a',
      on ? css(color) : 'rgba(110,135,180,0.6)');
    fillPoly(ctx, octagon(0, 0, 45), '#0d1524', css(color, on ? 0.9 : 0.4), 1.5);
  });
  return key;
}

/** Empty space around a baked cable, for its glow. */
const CABLE_PAD = 14;

/**
 * A cable along `points` (x, y pairs relative to its first point), lit in the
 * upgrade's colour once it is owned.
 */
export function addCable(scene: Phaser.Scene, x: number, y: number, points: number[], color: number, lit: boolean): Phaser.GameObjects.Image {
  let x0 = 0;
  let y0 = 0;
  let x1 = 0;
  let y1 = 0;
  for (let i = 0; i < points.length; i += 2) {
    x0 = Math.min(x0, points[i]);
    x1 = Math.max(x1, points[i]);
    y0 = Math.min(y0, points[i + 1]);
    y1 = Math.max(y1, points[i + 1]);
  }
  const key = `ws_cable_${points.join('_')}_${lit ? color : 'off'}`;
  if (!scene.textures.exists(key)) {
    bakeTexture(scene, key, x1 - x0 + CABLE_PAD * 2, y1 - y0 + CABLE_PAD * 2, (ctx) => {
      ctx.translate(CABLE_PAD - x0, CABLE_PAD - y0);
      const strokes: [string, number][] = [[INK, 11], ['#39455d', 7], [lit ? css(color) : '#1a2338', 2.4]];
      strokes.forEach(([style, width], i) => {
        if (i === 2 && lit) glow(ctx, color, 8);
        ctx.beginPath();
        for (let k = 0; k < points.length; k += 2) ctx.lineTo(points[k], points[k + 1]);
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.stroke();
      });
    });
  }
  return scene.add.image(x + x0 - CABLE_PAD, y + y0 - CABLE_PAD, key).setOrigin(0);
}

/* The bay --------------------------------------------------------------- */

const TILE = 96;

/**
 * Metal floor with a marked reactor stand at (cx, cy). One opaque picture for
 * the whole view, lights and shading included; call it again after a resize.
 */
export function placeBay(scene: Phaser.Scene, image: Phaser.GameObjects.Image | null, view: ViewBounds, cx: number, cy: number): Phaser.GameObjects.Image {
  const x0 = Math.floor(view.left);
  const y0 = Math.floor(view.top);
  const w = Math.ceil(view.right) - x0;
  const h = Math.ceil(view.bottom) - y0;
  const key = 'ws_bay';
  const wanted = `${w}|${h}`;
  if (!scene.textures.exists(key) || scene.registry.get(key) !== wanted) {
    // the image must not hold the old texture while it is replaced
    image?.setTexture('__DEFAULT');
    bakeTexture(scene, key, w, h, (ctx) => {
      ctx.translate(-x0, -y0);
      paintBay(ctx, x0, y0, w, h, cx, cy);
    });
    scene.registry.set(key, wanted);
  }
  return (image ?? scene.add.image(0, 0, key).setOrigin(0).setDepth(-10)).setTexture(key).setPosition(x0, y0);
}

/** Same number for the same tile, whatever the size of the view. */
function noise(i: number, j: number, salt: number): number {
  const n = Math.sin(i * 127.1 + j * 311.7 + salt * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

function paintBay(ctx: Ctx, x0: number, y0: number, w: number, h: number, cx: number, cy: number): void {
  ctx.fillStyle = '#0c1322';
  ctx.fillRect(x0, y0, w, h);
  const left = cx - TILE / 2;
  const top = cy - TILE / 2;
  for (let j = Math.floor((y0 - top) / TILE); top + j * TILE < y0 + h; j++) {
    for (let i = Math.floor((x0 - left) / TILE); left + i * TILE < x0 + w; i++) {
      const x = left + i * TILE;
      const y = top + j * TILE;
      fillRR(ctx, x + 1.5, y + 1.5, TILE - 3, TILE - 3, 5, css(shade(0x18223a, 0.85 + noise(i, j, 0) * 0.3)), 'rgba(90,112,155,0.16)', 1);
      for (const bx of [9, TILE - 9]) for (const by of [9, TILE - 9]) circle(ctx, x + bx, y + by, 1.7, 'rgba(120,140,180,0.32)');
      // grates only out of the way of the labels
      const clear = Math.abs(i) > 5 || Math.abs(j) > 2;
      if (clear && noise(i, j, 1) < 0.2) {
        for (let k = 0; k < 5; k++) line(ctx, x + 28, y + 32 + k * 8, x + TILE - 28, y + 32 + k * 8, 'rgba(4,7,14,0.8)', 3);
      } else if (noise(i, j, 2) < 0.2) {
        const sx = x + 14 + noise(i, j, 3) * 40;
        const sy = y + 20 + noise(i, j, 4) * 50;
        line(ctx, sx, sy, sx + 26, sy - 8, 'rgba(150,170,210,0.10)', 1.2);
      }
    }
  }

  // reactor stand: dashed safety line, dark pit, thin neon rings
  const r = 205;
  const sq = 0.8;
  const ry = cy + 6;
  ctx.strokeStyle = 'rgba(255,190,60,0.38)';
  ctx.lineWidth = 9;
  for (let k = 0; k < 40; k += 2) {
    ctx.beginPath();
    ctx.ellipse(cx, ry, r, r * sq, 0, (k / 40) * Math.PI * 2, ((k + 1) / 40) * Math.PI * 2);
    ctx.stroke();
  }
  ellipse(ctx, cx, ry, r - 12, (r - 12) * sq, 'rgba(6,10,18,0.55)', css(COLORS.cyan, 0.35), 2);
  ellipse(ctx, cx, ry, r - 30, (r - 30) * sq, undefined, css(COLORS.cyan, 0.14), 1.5);

  // lamp over the reactor, dark corners, and darker behind the top and bottom bars
  const lamp = ctx.createRadialGradient(cx, cy, 30, cx, cy, Math.max(w, h) * 0.62);
  lamp.addColorStop(0, 'rgba(70,130,190,0.26)');
  lamp.addColorStop(0.45, 'rgba(10,18,34,0.12)');
  lamp.addColorStop(1, 'rgba(3,5,11,0.86)');
  ctx.fillStyle = lamp;
  ctx.fillRect(x0, y0, w, h);
  for (const [from, to] of [[0, 120], [640, 520]]) {
    const bar = ctx.createLinearGradient(0, from, 0, to);
    bar.addColorStop(0, 'rgba(4,7,14,0.9)');
    bar.addColorStop(1, 'rgba(4,7,14,0)');
    ctx.fillStyle = bar;
    ctx.fillRect(x0, y0, w, h);
  }
}
