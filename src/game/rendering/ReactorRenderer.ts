import Phaser from 'phaser';
import { COLORS, css } from '../config';
import type { SkinId } from '../data/skins';
import { createRng } from '../utils/MathUtils';
import { IS_WINTER } from '../utils/Season';
import {
  bakeTexture,
  bolt,
  ellipse,
  energyCore,
  fillPoly,
  glow,
  line,
  metalGradient,
  mix,
  neonDot,
  neonLine,
  noGlow,
  octagon,
  prism,
  vents,
  type Ctx,
} from './CanvasKit';
import { drawFrostRim } from './WinterRenderer';

/**
 * The reactor, in every skin. A skin is three textures with the same layout
 * (base, spinning ring, pulsing core) plus its light colour, so the game
 * animates all skins the same way.
 */
export interface ReactorLook {
  base: string;
  ring: string;
  core: string;
  /** Glow colour while the reactor is healthy. */
  light: number;
}

const BASE_W = 160;
const BASE_H = 160;
/** The base's centre within its texture: use as the image origin. */
export const REACTOR_ORIGIN_Y = 84 / BASE_H;
/** Radius of the octagonal base. */
const R = 52;
const SQUASH = 0.8;

interface Palette {
  neon: number;
  metal: number;
  raised: number;
  edge: string;
  /** Side faces of the capacitor pylons. */
  pylonSide: string;
}

const STANDARD: Palette = { neon: COLORS.cyan, metal: COLORS.metal, raised: COLORS.raised, edge: 'rgba(110,135,180,0.6)', pylonSide: css(0x0a101c) };
const FROZEN: Palette = {
  neon: COLORS.ice,
  metal: mix(COLORS.metal, 0x5b8cc4, 0.42),
  raised: mix(COLORS.raised, 0x6f9fd4, 0.4),
  edge: 'rgba(190,222,255,0.75)',
  pylonSide: css(0x2b4568),
};

/** Bakes a skin the first time it is shown, so skins nobody uses cost nothing at boot. */
export function reactorLook(scene: Phaser.Scene, skin: SkinId): ReactorLook {
  const look: ReactorLook = {
    base: `reactor_base_${skin}`,
    ring: `reactor_ring_${skin}`,
    core: `reactor_core_${skin}`,
    light: skin === 'frostbitten' ? COLORS.ice : COLORS.cyan,
  };
  if (scene.textures.exists(look.base)) return look;
  const frozen = skin === 'frostbitten';
  bakeTexture(scene, look.base, BASE_W, BASE_H, (ctx) => {
    ctx.translate(BASE_W / 2, BASE_H * REACTOR_ORIGIN_Y);
    if (frozen) {
      drawBase(ctx, FROZEN, drawBackCrystals);
      drawFrostRim(ctx, R, SQUASH, 12, createRng(77));
      drawFrontCrystals(ctx);
    } else {
      drawBase(ctx, STANDARD);
      if (IS_WINTER) drawFrostRim(ctx, R, SQUASH, 12, createRng(77));
    }
  });
  bakeTexture(scene, look.ring, 120, 120, (ctx) => {
    ctx.translate(60, 60);
    if (frozen) drawSnowflakeRing(ctx);
    else drawRing(ctx);
  });
  bakeTexture(scene, look.core, 72, 72, (ctx) => {
    ctx.translate(36, 36);
    if (frozen) drawIceCore(ctx);
    else energyCore(ctx, 0, 0, 14, COLORS.cyan);
  });
  return look;
}

/** A still reactor for menus and cards, centred on its base. */
export function addReactorPreview(
  scene: Phaser.Scene, x: number, y: number, skin: SkinId, scale = 1,
): Phaser.GameObjects.Container {
  const look = reactorLook(scene, skin);
  const add = Phaser.BlendModes.ADD;
  return scene.add.container(x, y, [
    scene.add.image(0, -6, 'fx_glow').setTint(look.light).setBlendMode(add).setScale(2.4).setAlpha(0.3),
    scene.add.image(0, 0, look.base).setOrigin(0.5, REACTOR_ORIGIN_Y),
    scene.add.image(0, -6, look.ring).setScale(0.8, 0.64).setBlendMode(add),
    scene.add.image(0, -8, look.core).setBlendMode(add),
  ]).setScale(scale);
}

/* Shared body --------------------------------------------------------- */

/** `behind` is drawn between the shadow and the slab, for things that rise from behind it. */
function drawBase(ctx: Ctx, pal: Palette, behind?: (ctx: Ctx) => void): void {
  const r = R;
  ellipse(ctx, 3, 12, r + 10, r * SQUASH + 10, 'rgba(0,0,0,0.6)');
  behind?.(ctx);
  const outer = octagon(0, 0, r, SQUASH);
  prism(ctx, outer, 12, metalGradient(ctx, -r, -r, r * 2, r * 2, pal.metal, 1.6, 0.7), css(0x0a101c), pal.edge);
  // front light band
  neonLine(ctx, -r * 0.35, r * SQUASH * 0.924 + 6, r * 0.35, r * SQUASH * 0.924 + 6, pal.neon, 2, 8);
  const mid = octagon(0, -4, r * 0.78, SQUASH);
  prism(ctx, mid, 6, metalGradient(ctx, -r, -r, r * 2, r * 2, pal.raised, 1.4, 0.7), css(0x111827), 'rgba(110,135,180,0.5)');
  // capacitor pylons around the core
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
    const px = Math.cos(a) * r * 0.62;
    const py = Math.sin(a) * r * 0.62 * SQUASH - 4;
    const blk = [px - 4, py - 10, px + 4, py - 10, px + 4, py, px - 4, py];
    prism(ctx, blk, 6, metalGradient(ctx, px - 4, py - 10, 8, 10, pal.raised, 1.6, 0.7), pal.pylonSide, 'rgba(110,135,180,0.5)');
    neonDot(ctx, px, py - 10, 1.8, pal.neon, 8);
  }
  // core well
  ellipse(ctx, 0, -6, 24, 19, css(0x05080f), css(pal.neon, 0.6), 1.5);
  ctx.save();
  glow(ctx, pal.neon, 12);
  ellipse(ctx, 0, -6, 19, 15, undefined, css(pal.neon), 1.2);
  ctx.restore();
  vents(ctx, -r * 0.92, -6, 7, 14, 3);
  vents(ctx, r * 0.92 - 7, -6, 7, 14, 3);
  for (const i of [0, 2, 4, 6]) bolt(ctx, outer[i * 2] * 0.9, outer[i * 2 + 1] * 0.9, 1.6);
  noGlow(ctx);
}

function drawRing(ctx: Ctx): void {
  ctx.save();
  glow(ctx, COLORS.cyan, 8);
  ctx.strokeStyle = css(COLORS.cyan, 0.85);
  ctx.lineWidth = 2;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(0, 0, 44, a, a + 0.7);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = css(COLORS.cyan, 0.45);
  ctx.beginPath();
  ctx.arc(0, 0, 50, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/* Frostbitten --------------------------------------------------------- */

/** One ice crystal growing from (x, y); `lean` is its angle from straight up. */
function drawCrystal(ctx: Ctx, x: number, y: number, length: number, width: number, lean: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(lean);
  const w = width / 2;
  const shoulder = -length * 0.68;
  const outline = [-w * 0.8, 0, -w, shoulder, -w * 0.1, -length, w, shoulder * 0.94, w * 0.8, 0];
  glow(ctx, 0x6cc4ff, 7);
  fillPoly(ctx, outline, 'rgb(94,150,206)');
  noGlow(ctx);
  // lit facet on the left, shaded facet on the right
  const lit = ctx.createLinearGradient(0, -length, 0, 0);
  lit.addColorStop(0, 'rgb(240,250,255)');
  lit.addColorStop(0.5, 'rgb(164,212,246)');
  lit.addColorStop(1, 'rgb(92,142,198)');
  fillPoly(ctx, [-w * 0.8, 0, -w, shoulder, -w * 0.1, -length, w * 0.12, shoulder * 0.9, w * 0.1, 0], lit);
  const dark = ctx.createLinearGradient(0, -length, 0, 0);
  dark.addColorStop(0, 'rgb(150,200,240)');
  dark.addColorStop(1, 'rgb(48,82,134)');
  fillPoly(ctx, [w * 0.1, 0, w * 0.12, shoulder * 0.9, -w * 0.1, -length, w, shoulder * 0.94, w * 0.8, 0], dark);
  line(ctx, w * 0.12, shoulder * 0.9, -w * 0.1, -length, 'rgba(255,255,255,0.85)', 0.8);
  line(ctx, w * 0.1, 0, w * 0.12, shoulder * 0.9, 'rgba(255,255,255,0.4)', 0.7);
  polyOutline(ctx, outline, 'rgba(226,244,255,0.55)');
  ctx.restore();
}

function polyOutline(ctx: Ctx, pts: number[], color: string): void {
  for (let i = 0; i < pts.length; i += 2) {
    const j = (i + 2) % pts.length;
    line(ctx, pts[i], pts[i + 1], pts[j], pts[j + 1], color, 0.7);
  }
}

/** Big crystals behind the slab: they make the skin readable from across the map. */
function drawBackCrystals(ctx: Ctx): void {
  drawCrystal(ctx, -50, 4, 32, 11, -0.85);
  drawCrystal(ctx, 50, 4, 30, 11, 0.88);
  drawCrystal(ctx, -36, -18, 44, 15, -0.46);
  drawCrystal(ctx, 37, -18, 40, 14, 0.5);
  drawCrystal(ctx, 14, -28, 36, 12, 0.16);
  drawCrystal(ctx, -13, -26, 48, 15, -0.12);
}

/** Small clusters on the front corners, clear of the light band. */
function drawFrontCrystals(ctx: Ctx): void {
  drawCrystal(ctx, -45, 24, 17, 8, -0.5);
  drawCrystal(ctx, -37, 32, 22, 9, -0.18);
  drawCrystal(ctx, -30, 38, 12, 6, 0.14);
  drawCrystal(ctx, 46, 23, 19, 8, 0.45);
  drawCrystal(ctx, 38, 33, 15, 7, 0.1);
}

/** The ring as a snowflake: six branching arms inside a thin circle. */
function drawSnowflakeRing(ctx: Ctx): void {
  ctx.save();
  glow(ctx, 0x6cc4ff, 7);
  for (let k = 0; k < 6; k++) {
    ctx.save();
    ctx.rotate((k / 6) * Math.PI * 2);
    const c = css(COLORS.ice, 0.9);
    line(ctx, 29, 0, 50, 0, c, 2);
    for (const side of [-1, 1]) {
      line(ctx, 36, 0, 42, side * 7, c, 1.6);
      line(ctx, 43, 0, 48, side * 5.5, c, 1.4);
    }
    ctx.restore();
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = css(COLORS.ice, 0.4);
  ctx.beginPath();
  ctx.arc(0, 0, 53, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** The core as a floating cut crystal. */
function drawIceCore(ctx: Ctx): void {
  const w = 11;
  const h = 19;
  const m = 7;
  glow(ctx, 0x6cc4ff, 26);
  const outline = [0, -h, w, -m, w, m, 0, h, -w, m, -w, -m];
  fillPoly(ctx, outline, 'rgb(120,190,240)');
  noGlow(ctx);
  fillPoly(ctx, [0, -h, -w, -m, -w * 0.25, -m * 0.6], 'rgb(214,240,255)');
  fillPoly(ctx, [0, -h, w, -m, -w * 0.25, -m * 0.6], 'rgb(150,208,248)');
  fillPoly(ctx, [-w, -m, -w * 0.25, -m * 0.6, -w * 0.25, m * 1.2, -w, m], 'rgb(246,252,255)');
  fillPoly(ctx, [w, -m, -w * 0.25, -m * 0.6, -w * 0.25, m * 1.2, w, m], 'rgb(104,176,234)');
  fillPoly(ctx, [0, h, -w, m, -w * 0.25, m * 1.2], 'rgb(150,206,246)');
  fillPoly(ctx, [0, h, w, m, -w * 0.25, m * 1.2], 'rgb(66,130,200)');
  polyOutline(ctx, outline, 'rgba(255,255,255,0.9)');
}
