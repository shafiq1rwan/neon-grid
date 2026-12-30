import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, VIEW_PAD } from '../config';
import type { MapDef, Vec2 } from '../data/maps';
import { dist2, type PathData } from '../utils/MathUtils';
import { bakeTexture, ellipse, fillPoly, line, octagon, polyPath, radial, type Ctx } from './CanvasKit';

/**
 * Winter art: the snow and frost baked into the battlefield, and the snowflake
 * textures. Snow is moonlit blue-grey rather than white and never settles on
 * the asphalt, so machines and neon stay the brightest things on screen.
 *
 * Everything random here uses its own generator (`snowRng`), never the map's,
 * so the scenery is identical with and without snow.
 */
type Rng = () => number;

const SHADE = '96,122,168';
const SNOW = '164,188,226';
const LIGHT = '214,228,250';

/** Snow lying on open ground. Drawn before the roads, which stay clear. */
export function drawSnowGround(ctx: Ctx, rng: Rng): void {
  const x0 = -VIEW_PAD.x;
  const y0 = -VIEW_PAD.y;
  const w = GAME_WIDTH + VIEW_PAD.x * 2;
  const h = GAME_HEIGHT + VIEW_PAD.y * 2;
  ctx.fillStyle = `rgba(${SHADE},0.13)`;
  ctx.fillRect(x0, y0, w, h);
  // wide soft fields
  for (let i = 0; i < 90; i++) {
    const x = x0 + rng() * w;
    const y = y0 + rng() * h;
    const r = 60 + rng() * 130;
    ctx.fillStyle = radial(ctx, x, y, r, [
      [0, `rgba(${SNOW},0.2)`],
      [0.6, `rgba(${SNOW},0.1)`],
      [1, `rgba(${SNOW},0)`],
    ]);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // wind-blown drifts, all leaning the same way
  for (let i = 0; i < 210; i++) {
    const x = x0 + rng() * w;
    const y = y0 + rng() * h;
    const len = 14 + rng() * 34;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.22 + (rng() - 0.5) * 0.2);
    ctx.scale(1, 0.26);
    ctx.fillStyle = radial(ctx, 0, 0, len * 1.3, [
      [0, `rgba(${SNOW},0.3)`],
      [0.5, `rgba(${SNOW},0.14)`],
      [1, `rgba(${SNOW},0)`],
    ]);
    ctx.fillRect(-len * 1.3, -len * 1.3, len * 2.6, len * 2.6);
    ctx.restore();
  }
  // sparkle
  for (let i = 0; i < 1100; i++) {
    ctx.fillStyle = `rgba(${LIGHT},${(0.12 + rng() * 0.3).toFixed(2)})`;
    ctx.fillRect(x0 + rng() * w, y0 + rng() * h, 1.2, 1.2);
  }
}

/** One flat layer of snow lumps. Filled in batches: thousands of separate fills froze slow machines. */
function fillLumps(
  ctx: Ctx,
  lumps: { x: number; y: number; r: number }[],
  dx: number,
  dy: number,
  kx: number,
  ky: number,
  color: string,
): void {
  ctx.fillStyle = color;
  for (let i = 0; i < lumps.length; i += 40) {
    ctx.beginPath();
    for (let k = i; k < Math.min(i + 40, lumps.length); k++) {
      const l = lumps[k];
      ctx.moveTo(l.x + dx + l.r * kx, l.y + dy);
      ctx.ellipse(l.x + dx, l.y + dy, l.r * kx, l.r * ky, 0, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}

/** Snow ploughed up along the kerbs, kept off every lane and out of the reactor's entrance. */
export function drawSnowBanks(ctx: Ctx, map: MapDef, paths: PathData[], rng: Rng): void {
  const half = map.roadWidth / 2;
  const s = { x: 0, y: 0, angle: 0, nx: 0, ny: 0 };
  const lumps: { x: number; y: number; r: number }[] = [];
  paths.forEach((path, index) => {
    for (const side of [-1, 1]) {
      // slow swell so the bank thickens and thins along the road
      let swell = rng() * Math.PI * 2;
      for (let d = 0; d < path.length; d += 4.5) {
        swell += 0.065 + rng() * 0.09;
        path.sample(d, s);
        const size = 0.5 + 0.35 * Math.sin(swell) + 0.15 * Math.sin(swell * 2.7);
        const r = 2.2 + size * 5.5 + rng() * 1.6;
        const off = half + 3 + r * 0.85 + rng() * (1.5 + size * 4);
        const x = s.x + s.nx * off * side;
        const y = s.y + s.ny * off * side;
        if (dist2(x, y, map.reactor.x, map.reactor.y) < 74 * 74) continue;
        // a trunk shared by two lanes only needs its banks once
        if (index > 0 && paths.some((p, i) => i < index && p.distanceTo(s.x, s.y) < 2)) continue;
        if (paths.some((p) => p.distanceTo(x, y) < half + r * 0.6)) continue;
        lumps.push({ x, y, r });
      }
    }
  });
  fillLumps(ctx, lumps, 1, 2.5, 1.25, 0.95, 'rgb(26,36,60)');
  fillLumps(ctx, lumps, 0, 0, 1.15, 0.82, 'rgb(88,110,152)');
  // one flat tone per layer: neighbouring lumps merge into a ridge instead of reading as beads
  fillLumps(ctx, lumps, -0.5, -1.3, 0.9, 0.58, 'rgb(124,147,189)');
  fillLumps(ctx, lumps.filter((l) => l.r > 5), -0.8, -2, 0.6, 0.28, 'rgb(150,172,211)');

  // a dusting on the asphalt near the kerbs; the driving line stays dark
  for (const path of paths) {
    for (let d = 10; d < path.length; d += 15) {
      path.sample(d, s);
      const off = half * (0.68 + rng() * 0.2) * (rng() < 0.5 ? -1 : 1);
      const x = s.x + s.nx * off;
      const y = s.y + s.ny * off;
      const r = 7 + rng() * 10;
      ctx.fillStyle = radial(ctx, x, y, r, [
        [0, `rgba(${SNOW},0.17)`],
        [1, `rgba(${SNOW},0)`],
      ]);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
}

/** Snow on the lit side of a lump of rubble. */
export function drawRubbleSnow(ctx: Ctx, x: number, y: number, r: number): void {
  ellipse(ctx, x - r * 0.1, y - r * 0.3, r * 0.68, r * 0.36, `rgba(${SNOW},0.6)`);
}

/** Snow blanket on a roof, sagging over the front edge, with icicles. Drawn before the rooftop units. */
export function drawRoofSnow(ctx: Ctx, roof: number[], b: { x: number; y: number; w: number; d: number }, rng: Rng): void {
  const { x, y, w, d } = b;
  ctx.save();
  polyPath(ctx, roof);
  ctx.clip();
  const g = ctx.createLinearGradient(x, y, x + w * 0.4, y + d);
  g.addColorStop(0, `rgba(${SNOW},0.62)`);
  g.addColorStop(1, `rgba(${SHADE},0.5)`);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, d);
  // bare, wind-scoured patches keep the roof metal visible
  for (let k = 0; k < 4; k++) {
    const px = x + rng() * w;
    const py = y + rng() * d;
    const r = 10 + rng() * 18;
    ctx.fillStyle = radial(ctx, px, py, r, [
      [0, 'rgba(24,33,54,0.5)'],
      [1, 'rgba(24,33,54,0)'],
    ]);
    ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }
  ctx.restore();

  // lip hanging over the facade
  const fy = y + d;
  ctx.beginPath();
  ctx.moveTo(x - 1, fy - 2.5);
  ctx.lineTo(x + w + 1, fy - 2.5);
  let px = x + w + 1;
  while (px > x - 1) {
    const step = Math.min(7 + rng() * 9, px - (x - 1));
    ctx.quadraticCurveTo(px - step / 2, fy + 3 + rng() * 4, px - step, fy + 1);
    px -= step;
  }
  ctx.closePath();
  ctx.fillStyle = `rgba(${SNOW},0.88)`;
  ctx.fill();
  line(ctx, x, fy - 2.5, x + w, fy - 2.5, `rgba(${LIGHT},0.55)`, 1.2);
  for (let k = 0; k < w / 16; k++) {
    const ix = x + 3 + rng() * (w - 6);
    drawIcicle(ctx, ix, fy + 2, 1.1, 4 + rng() * 6);
  }
}

function drawIcicle(ctx: Ctx, x: number, y: number, half: number, len: number): void {
  fillPoly(ctx, [x - half, y, x + half, y, x, y + len], 'rgba(196,226,255,0.6)');
}

/** Snow on top of a small box such as a rooftop unit. */
export function drawBoxSnow(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = `rgba(${LIGHT},0.62)`;
  ctx.fillRect(x, y, w, Math.min(3, h * 0.4));
}

/** Snow on a wreck, tank or crate, in the prop's own rotated space. */
export function drawPropSnow(ctx: Ctx, halfW: number, halfH: number, rng: Rng): void {
  for (let k = 0; k < 4; k++) {
    const x = (rng() - 0.5) * halfW * 1.1;
    const y = (rng() - 0.5) * halfH * 0.8;
    ellipse(ctx, x, y, halfW * (0.24 + rng() * 0.18), halfH * (0.3 + rng() * 0.2), `rgba(${SNOW},0.42)`);
  }
}

/** Frost creeping in from the rim of an octagonal slab (tower platforms and the reactor base). */
export function drawFrostRim(ctx: Ctx, r: number, squash: number, sideHeight: number, rng: Rng): void {
  const outer = octagon(0, 0, r, squash);
  ctx.save();
  polyPath(ctx, outer);
  ctx.clip();
  ctx.lineJoin = 'round';
  for (const [width, alpha] of [
    [r * 0.36, 0.14],
    [r * 0.2, 0.22],
    [r * 0.08, 0.5],
  ]) {
    polyPath(ctx, outer);
    ctx.strokeStyle = `rgba(${LIGHT},${alpha})`;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  // frost needles growing inwards
  for (let k = 0; k < r * 0.8; k++) {
    const a = rng() * Math.PI * 2;
    const from = r * 0.95;
    const to = r * (0.72 + rng() * 0.14);
    const b = a + (rng() - 0.5) * 0.14;
    line(ctx, Math.cos(a) * from, Math.sin(a) * from * squash, Math.cos(b) * to, Math.sin(b) * to * squash, `rgba(${LIGHT},0.3)`, 0.8);
  }
  ctx.restore();
  // icicles under the front edge
  const front = r * 0.36;
  for (let k = 0; k < 6; k++) {
    const x = -front + (k + 0.2 + rng() * 0.6) * (front / 3);
    drawIcicle(ctx, x, r * squash * 0.924 + 0.5, 1.1, Math.min(sideHeight, 3 + rng() * sideHeight));
  }
}

/* ------------------------------------------------------------------ */

/** Snowflake sheet (three sizes in one texture, so all the snow is one batch). */
export const FLAKE_KEY = 'snowflakes';
export const FLAKE_FRAMES = ['far', 'mid', 'near'] as const;

export function generateSnowTextures(scene: Phaser.Scene): void {
  const sizes = [5, 8, 13];
  bakeTexture(scene, FLAKE_KEY, 48, 16, (ctx) => {
    sizes.forEach((size, i) => {
      const c = i * 16 + 8;
      ctx.fillStyle = radial(ctx, c, 8, size / 2, [
        [0, 'rgba(255,255,255,1)'],
        [0.45, 'rgba(236,244,255,0.75)'],
        [1, 'rgba(220,235,255,0)'],
      ]);
      ctx.fillRect(c - 8, 0, 16, 16);
    });
  });
  const tex = scene.textures.get(FLAKE_KEY);
  FLAKE_FRAMES.forEach((name, i) => tex.add(name, 0, i * 16, 0, 16, 16));
}

/**
 * Snow settled on a line of text: a cap along the top of every letter and a few
 * icicles below, traced from the text's own pixels. Returns the overlay image.
 */
export function addTextSnow(scene: Phaser.Scene, label: Phaser.GameObjects.Text, key: string, rng: Rng): Phaser.GameObjects.Image {
  if (!scene.textures.exists(key)) {
    const { width, height } = label.canvas;
    const px = label.context.getImageData(0, 0, width, height).data;
    // bright, opaque pixels are the letters; the dark outline and the glow are not
    const solid = (x: number, y: number): boolean => {
      const i = (y * width + x) * 4;
      return px[i + 3] > 200 && px[i + 1] > 150;
    };
    const tops: Vec2[] = [];
    const bottoms: Vec2[] = [];
    let min = height;
    let max = 0;
    for (let x = 0; x < width; x += 2) {
      let top = 0;
      while (top < height && !solid(x, top)) top++;
      if (top === height) continue;
      let bottom = height - 1;
      while (!solid(x, bottom)) bottom--;
      tops.push({ x, y: top });
      bottoms.push({ x, y: bottom });
      min = Math.min(min, top);
      max = Math.max(max, bottom);
    }
    // only surfaces near the top of the line hold snow, only the baseline drips
    const caps = tops.filter((p) => p.y < min + (max - min) * 0.3);
    const drips = bottoms.filter((p) => p.y > max - 4);
    const size = (max - min) / 80;
    bakeTexture(scene, key, width, height, (ctx) => {
      const lumps = caps.map((p) => ({ x: p.x, y: p.y + 1, r: (2.6 + rng() * 2.8) * size }));
      for (const l of lumps) ellipse(ctx, l.x, l.y + 1.5 * size, l.r * 1.1, l.r, 'rgb(142,176,222)');
      for (const l of lumps) ellipse(ctx, l.x, l.y - 0.6 * size, l.r, l.r * 0.85, 'rgb(240,247,255)');
      for (let k = 0; k < drips.length; k += 9 + Math.floor(rng() * 14)) {
        drawIcicle(ctx, drips[k].x, drips[k].y, 1.6 * size, (6 + rng() * 11) * size);
      }
    });
  }
  return scene.add.image(label.x, label.y, key)
    .setOrigin(label.originX, label.originY)
    .setDisplaySize(label.displayWidth, label.displayHeight);
}
