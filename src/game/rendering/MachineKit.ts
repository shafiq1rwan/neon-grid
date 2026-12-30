import Phaser from 'phaser';
import { COLORS, css } from '../config';
import {
  bakeTexture,
  circle,
  energyCore,
  fillPoly,
  fillRR,
  glow,
  line,
  metalGradient,
  neonLine,
  polyPath,
  shade,
  type Ctx,
} from './CanvasKit';

/*
 * Parts shared by every machine of the enemy army: gunmetal hulls, armour in the
 * machine's own colour, tracks, fans and guns, and the neon outline that makes
 * them stand out on the dark road. Everything is drawn facing +X.
 */

export const GUNMETAL = 0x343849;
export const INK = '#0a101b';
export const HOT = 0xff7a2a;

/** True while the outline's silhouette is drawn: ground shadows must not be part of it. */
let solid = false;

export interface MachineOptions {
  /** Neon outline colour. */
  color: number;
  /** Drawing units to pixels. */
  scale?: number;
  /** Outline strength: 1 for most machines, less for parts of a bigger one. */
  outline?: number;
}

/** Bake a machine with a glowing neon outline around its whole silhouette. */
export function bakeMachine(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  opts: MachineOptions,
  draw: (ctx: Ctx) => void,
): void {
  const { color, scale = 1, outline = 1 } = opts;
  const layer = (): [HTMLCanvasElement, Ctx] => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    return [canvas, ctx];
  };
  const paint = (ctx: Ctx): void => {
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(scale, scale);
    draw(ctx);
    ctx.restore();
  };
  const [body, bodyCtx] = layer();
  solid = true;
  paint(bodyCtx);
  solid = false;
  // the silhouette in the outline colour (solid parts only, not the soft glow of
  // lights and flames, or the outline turns into a blob), then grown by a pixel
  const [mask, maskCtx] = layer();
  const px = bodyCtx.getImageData(0, 0, width, height);
  const edge = shade(color, 1.1);
  for (let i = 0; i < px.data.length; i += 4) {
    const a = px.data[i + 3];
    px.data[i] = edge >> 16;
    px.data[i + 1] = (edge >> 8) & 0xff;
    px.data[i + 2] = edge & 0xff;
    px.data[i + 3] = a < 150 ? 0 : a;
  }
  maskCtx.putImageData(px, 0, 0);
  const [rim, rimCtx] = layer();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    rimCtx.drawImage(mask, Math.cos(a) * 0.6, Math.sin(a) * 0.6);
  }
  bakeTexture(scene, key, width, height, (ctx) => {
    paint(ctx); // for the ground shadows
    ctx.save();
    // a thin line with only a hint of glow: more than this hides the machine's detail
    ctx.globalAlpha = outline * 0.6;
    ctx.drawImage(rim, 0, 0);
    ctx.globalAlpha = outline * 0.22;
    glow(ctx, color, 4);
    ctx.drawImage(rim, 0, 0);
    ctx.restore();
    ctx.drawImage(body, 0, 0);
  });
}

/** Mirror a shape to one side: `side` is -1 (left) or 1 (right). */
export function mirror(pts: number[], side: number): number[] {
  return pts.map((v, i) => (i % 2 ? v * side : v));
}

export function groundShadow(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  if (!solid) fillRR(ctx, x, y, w, h, r, 'rgba(0,0,0,0.45)');
}

export function dropShadow(ctx: Ctx, pts: number[], dx: number, dy: number): void {
  if (solid) return;
  ctx.save();
  ctx.translate(dx, dy);
  fillPoly(ctx, pts, 'rgba(0,0,0,0.45)');
  ctx.restore();
}

function gradientOver(ctx: Ctx, pts: number[], base: number, light: number, dark: number): CanvasGradient {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < pts.length; i += 2) {
    x0 = Math.min(x0, pts[i]);
    x1 = Math.max(x1, pts[i]);
    y0 = Math.min(y0, pts[i + 1]);
    y1 = Math.max(y1, pts[i + 1]);
  }
  return metalGradient(ctx, x0, y0, x1 - x0, y1 - y0, base, light, dark);
}

/** Plain metal body part. */
export function hull(ctx: Ctx, pts: number[], base = GUNMETAL, ink = 1.6): void {
  fillPoly(ctx, pts, gradientOver(ctx, pts, base, 2, 0.6), INK, ink);
}

/** Armour in the machine's colour, with a lit neon edge inside its dark outline. */
export function armor(ctx: Ctx, pts: number[], base: number, edge: number, lit = 2.2, ink = 1.3): void {
  dropShadow(ctx, pts, 0.8, 1.6);
  fillPoly(ctx, pts, gradientOver(ctx, pts, base, 2, 0.65), INK, ink);
  ctx.save();
  polyPath(ctx, pts);
  ctx.clip();
  polyPath(ctx, pts);
  ctx.strokeStyle = css(edge, 0.8);
  ctx.lineWidth = lit * 0.85;
  ctx.stroke();
  ctx.restore();
  polyPath(ctx, pts);
  ctx.strokeStyle = INK;
  ctx.lineWidth = ink * 0.8;
  ctx.stroke();
}

/** Dark hazard slashes: `pts` holds x, y pairs. */
export function slashes(ctx: Ctx, pts: number[], h: number): void {
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i];
    const y = pts[i + 1];
    fillPoly(ctx, [x - 1.6, y + h, x + 0.8, y - h, x + 3, y - h, x + 0.8, y + h], 'rgba(10,8,6,0.7)');
  }
}

/** Track pod. `offset` rolls the treads; they repeat every 6 units. */
export function track(ctx: Ctx, x: number, y: number, w: number, h: number, offset: number): void {
  fillRR(ctx, x, y, w, h, 4, '#090d15', '#66718a', 1.2);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 2, y + 1, w - 4, h - 2);
  ctx.clip();
  for (let k = -1; k < w / 6 + 1; k++) {
    const tx = x + 4 + k * 6 - offset;
    fillRR(ctx, tx, y + 2, 3.5, h - 4, 0.7, '#3d475a');
    line(ctx, tx, y + 2, tx + 3, y + 2, '#8792aa', 0.8);
  }
  ctx.restore();
}

/** Ducted fan with three blades; a third of a turn brings it back to the start. */
export function fan(ctx: Ctx, x: number, y: number, r: number, color: number, turn: number): void {
  if (!solid) circle(ctx, x + 1.5, y + 3, r, 'rgba(0,0,0,0.35)');
  circle(ctx, x, y, r, '#0e1420', INK, 1.4);
  for (let k = 0; k < 3; k++) {
    const a = turn + (k * Math.PI * 2) / 3;
    fillPoly(ctx, [
      x, y,
      x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85,
      x + Math.cos(a + 0.6) * r * 0.85, y + Math.sin(a + 0.6) * r * 0.85,
    ], 'rgba(178,192,216,0.75)');
  }
  circle(ctx, x, y, r - 0.5, undefined, css(color, 0.75), 1.2);
  circle(ctx, x, y, r * 0.24, '#aab4c8');
}

/** Engine flame pointing backwards from (x, y). */
export function jet(ctx: Ctx, x: number, y: number, length: number, w: number, color: number): void {
  ctx.save();
  glow(ctx, color, 4);
  fillPoly(ctx, [x, y - w, x - length, y, x, y + w], css(color));
  ctx.restore();
  fillPoly(ctx, [x, y - w * 0.5, x - length * 0.55, y, x, y + w * 0.5], '#ffffff');
}

/** Glowing exhaust port on an engine deck. */
export function exhaust(ctx: Ctx, x: number, y: number, r: number): void {
  circle(ctx, x, y, r + 2, '#0c1018', '#6b7484', 1.2);
  ctx.save();
  glow(ctx, HOT, 7);
  circle(ctx, x, y, r, css(HOT));
  ctx.restore();
  circle(ctx, x, y, r * 0.45, '#ffe9b0');
}

/** Curved steel blade from the hull to a tip. */
export function blade(ctx: Ctx, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): void {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.quadraticCurveTo(cx + 1, cy * 0.62, x0 + 3, y0 * 0.6);
  ctx.closePath();
  ctx.fillStyle = '#b4bfd2';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** Short heavy gun: sleeve, barrel with a charge light, muzzle. */
export function gun(ctx: Ctx, x: number, y: number, length: number, t: number, color: number): void {
  fillRR(ctx, x, y - t / 2, length, t, 1.3, '#2a3546', '#96a3b8', 1.1);
  fillRR(ctx, x, y - t * 0.68, length * 0.42, t * 1.36, 1.3, '#3a4659', INK, 1.2);
  neonLine(ctx, x + length * 0.62, y - t * 0.22, x + length * 0.62, y + t * 0.22, color, 2, 5);
  const m = x + length;
  fillPoly(ctx, [m - 3, y - t * 0.8, m + 5, y - t * 0.68, m + 5, y + t * 0.68, m - 3, y + t * 0.8], '#56627a', '#b9c2d0', 1.1);
  line(ctx, m + 3.4, y - t * 0.36, m + 3.4, y + t * 0.36, '#080d16', 1.8);
}

/** Turret with a lit top edge. Draw its guns first. */
export function turret(ctx: Ctx, pts: number[], color: number): void {
  dropShadow(ctx, pts, 1, 3);
  hull(ctx, pts, shade(GUNMETAL, 1.35), 1.8);
  ctx.save();
  polyPath(ctx, pts);
  ctx.clip();
  polyPath(ctx, pts);
  ctx.strokeStyle = css(color, 0.75);
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();
  polyPath(ctx, pts);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/** Energy core in a dark socket; big ones get a ring of lit spokes. */
export function core(ctx: Ctx, x: number, y: number, r: number, color: number, spokes = false): void {
  circle(ctx, x, y, r * (spokes ? 1.9 : 1.7), '#151b25', css(shade(color, 0.8)), 1.3);
  if (spokes) {
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const c = Math.cos(a);
      const s = Math.sin(a);
      line(ctx, x + c * r * 1.35, y + s * r * 1.35, x + c * r * 1.75, y + s * r * 1.75, css(color), 1.6);
    }
  }
  energyCore(ctx, x, y, r, color);
}

/** Battle damage: torn armour with fire inside. `pts` holds triangles (6 numbers each). */
export function torn(ctx: Ctx, pts: number[]): void {
  ctx.save();
  glow(ctx, 0xff5a1a, 9);
  for (let i = 0; i < pts.length; i += 6) {
    const tri = pts.slice(i, i + 6);
    fillPoly(ctx, tri, css(HOT), 'rgba(20,8,4,0.9)', 0.9);
  }
  ctx.restore();
}

/** Digging claw or spike. */
export function spike(ctx: Ctx, pts: number[]): void {
  fillPoly(ctx, pts, '#c3cede', INK, 1);
}

export const ARMOR = {
  red: 0x8f2438,
  orange: 0x9a531a,
  gold: 0x8f6e1c,
  teal: 0x167068,
  purple: 0x4c3a9c,
  green: 0x237048,
} as const;

export const NEON = {
  red: COLORS.red,
  orange: COLORS.orange,
  gold: COLORS.gold,
  teal: COLORS.teal,
  purple: COLORS.purple,
  green: COLORS.green,
} as const;
