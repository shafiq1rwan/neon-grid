import Phaser from 'phaser';
import { COLORS, css } from '../config';
import {
  bakeTexture, bolt, circle, ellipse, fillPoly, glow, line, metalGradient, neonDot, neonLine, polyPath, prism, radial, type Ctx,
} from './CanvasKit';
import { bakeMachine } from './MachineKit';

/*
 * The supply crate, in the platforms' materials: dark blue metal with cut
 * corners, a pale rim and faint amber stripes. Gold is only for its lights and
 * the thin outline.
 */

export const CRATE_KEY = 'supply_crate';
export const CRATE_OPEN_KEY = 'supply_crate_open';
/** The closed crate's lights at full strength, laid over it and pulsed. */
export const CRATE_LIGHT_KEY = 'supply_crate_light';

const W = 84;
const H = 76;
const INK = '#0a0f1a';
const RIM = 'rgba(150,175,215,0.8)';
const SOFT = 'rgba(110,135,180,0.5)';
const FAINT = 'rgba(110,135,180,0.33)';
/** Where the lid meets the body. */
const SEAM_Y = 13.6;
const SIDES = [-1, 1];

/** Rectangle with cut corners: half width, half depth, corner cut. */
function plate(w: number, d: number, cut: number, y: number): number[] {
  return [
    -w + cut, y - d, w - cut, y - d, w, y - d + cut, w, y + d - cut,
    w - cut, y + d, -w + cut, y + d, -w, y + d - cut, -w, y - d + cut,
  ];
}

function strap(ctx: Ctx, x: number, y: number, w: number, h: number, base: number): void {
  fillPoly(ctx, [x, y, x + w, y, x + w, y + h, x, y + h], metalGradient(ctx, x, y, w, h, base, 1.4, 0.75), INK, 1.1);
}

function stripes(ctx: Ctx, pts: number[], alpha: number): void {
  ctx.save();
  polyPath(ctx, pts);
  ctx.clip();
  ctx.globalAlpha = alpha;
  for (let k = -70; k < 70; k += 8) line(ctx, k, -34, k + 34, 34, '#ffb43a', 2.8);
  ctx.restore();
}

/** Box with its front and cut corners lit a little, so it doesn't read as a flat plate. */
function drawBody(ctx: Ctx, w: number, d: number, h: number, y: number): void {
  const cut = 5;
  prism(ctx, plate(w, d, cut, y), h, metalGradient(ctx, -w, y - d, w * 2, d * 2, 0x1a2236, 1.2, 0.7), INK);
  const front = y + d;
  fillPoly(ctx, [-w + cut, front, w - cut, front, w - cut, front + h, -w + cut, front + h],
    metalGradient(ctx, -w, front, w * 2, h, 0x2a3650, 1.25, 0.62), FAINT, 0.8);
  for (const s of SIDES) {
    fillPoly(ctx, [s * (w - cut), front, s * w, front - cut, s * w, front - cut + h, s * (w - cut), front + h],
      s < 0 ? '#1d2740' : '#121a2b', FAINT, 0.8);
  }
}

function drawClosed(ctx: Ctx): void {
  ellipse(ctx, 3, 12, 34, 20, 'rgba(0,0,0,0.5)');
  drawBody(ctx, 25, 14, 17, -1);
  // lid
  const w = 27;
  const d = 15.5;
  prism(ctx, plate(w, d, 5, -8), 5, metalGradient(ctx, -w, -8 - d, w * 2, d * 2, 0x26314a, 1.6, 0.7), '#0d1424', RIM);
  stripes(ctx, plate(w - 1.5, d - 1.5, 4, -8), 0.32);
  fillPoly(ctx, plate(w - 5, d - 5, 3.5, -8), metalGradient(ctx, -w, -8 - d, w * 2, d * 2, 0x1a2236, 1.35, 0.75), SOFT, 1);
  neonLine(ctx, -21, SEAM_Y, 21, SEAM_Y, COLORS.gold, 1.7, 6);
  for (const s of SIDES) {
    strap(ctx, s * 14 - 2.6, -23.5, 5.2, 31, 0x3a4763);
    strap(ctx, s * 14 - 2.6, 12.5, 5.2, 17.5, 0x33405c);
    neonDot(ctx, s * 14, -18.5, 1.2, COLORS.gold, 4);
    bolt(ctx, s * 14, 25, 1.1);
  }
  strap(ctx, -6, 10.5, 12, 11, 0x33405c);
  neonDot(ctx, 0, 16, 2.6, COLORS.gold, 8);
  fillPoly(ctx, [0, -14, 5.5, -8, 0, -2, -5.5, -8], '#101828', css(COLORS.gold, 0.9), 1.4);
}

function drawLight(ctx: Ctx): void {
  ctx.translate(W / 2, H / 2);
  ctx.lineCap = 'round';
  // light spilling out under the lid, between the straps and the lock
  for (const [a, b] of [[-22, -18], [-10, -7], [7, 10], [18, 22]]) {
    neonLine(ctx, a, SEAM_Y, b, SEAM_Y, COLORS.gold, 3.2, 12);
    neonLine(ctx, a, SEAM_Y, b, SEAM_Y, 0xfff0b8, 1.4, 3);
  }
  neonDot(ctx, 0, 16, 3.4, COLORS.gold, 14);
  ctx.save();
  glow(ctx, COLORS.gold, 9);
  fillPoly(ctx, [0, -14, 5.5, -8, 0, -2, -5.5, -8], css(COLORS.gold, 0.55), css(COLORS.gold), 1.6);
  ctx.restore();
  for (const s of SIDES) circle(ctx, s * 14, -18.5, 1.6, '#fff0b8');
}

function drawOpen(ctx: Ctx): void {
  ellipse(ctx, 3, 13, 34, 20, 'rgba(0,0,0,0.5)');
  // the lid stands up behind
  fillPoly(ctx, [-22, -27, 22, -27, 25, -9, -25, -9], metalGradient(ctx, -25, -27, 50, 18, 0x26314a, 1.6, 0.8), RIM, 1.2);
  fillPoly(ctx, [-17, -23.5, 17, -23.5, 19, -12, -19, -12], metalGradient(ctx, -19, -24, 38, 12, 0x1a2236, 1.3, 0.8), SOFT, 1);
  stripes(ctx, [-22, -27, 22, -27, 23, -24, -23, -24], 0.45);
  drawBody(ctx, 26, 13, 17, 1);
  // gold light and power cells inside
  const mouth = plate(22, 9.5, 3.5, 1);
  fillPoly(ctx, mouth, '#05080f', INK, 1);
  ctx.save();
  polyPath(ctx, mouth);
  ctx.clip();
  ctx.fillStyle = radial(ctx, 0, 3, 26, [
    [0, 'rgba(255,232,160,1)'],
    [0.5, 'rgba(255,196,70,0.75)'],
    [1, 'rgba(150,90,15,0.25)'],
  ]);
  ctx.fillRect(-26, -12, 52, 26);
  ctx.restore();
  for (const x of [-12, 0, 12]) {
    strap(ctx, x - 3.6, -6, 7.2, 13, 0x2a3650);
    neonLine(ctx, x, -3, x, 4, x ? COLORS.gold : COLORS.cyan, 2.4, 6);
  }
  polyPath(ctx, plate(26, 13, 5, 1));
  ctx.strokeStyle = RIM;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  for (const s of SIDES) {
    strap(ctx, s * 15 - 2.6, 15, 5.2, 15, 0x33405c);
    bolt(ctx, s * 15, 26, 1.1);
  }
  neonLine(ctx, -7, 22, 7, 22, COLORS.gold, 2, 6);
}

/** Baked in BootScene, so the crate sits in the battle atlas. */
export function generateCrateTextures(scene: Phaser.Scene): void {
  const look = { color: COLORS.gold, outline: 0.7 };
  bakeMachine(scene, CRATE_KEY, W, H, look, drawClosed);
  bakeMachine(scene, CRATE_OPEN_KEY, W, H, look, drawOpen);
  bakeTexture(scene, CRATE_LIGHT_KEY, W, H, drawLight);
}
