import Phaser from 'phaser';
import { COLORS, css } from '../config';
import { TOWERS, TOWER_ORDER, type TowerType } from '../data/towers';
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
  radial,
  shade,
  vents,
  type Ctx,
} from './CanvasKit';
import { GUNMETAL, INK, armor, bakeMachine, core, dropShadow, hull, mirror, slashes, turret } from './MachineKit';

/*
 * Towers use the same parts as the machines (MachineKit): gunmetal, armour in the
 * tower's colour and a thin neon outline, seen from above. They are bolted onto
 * the middle of the platform, which is their only base. Each one is a static
 * mount plus a rotating gun (Tesla and Cryo are one static piece). Everything is
 * baked per level, so upgrades swap textures.
 */

export const TOWER_TEX = 128;
/** Tesla, Cryo and Flame stand tall, so their texture has more headroom (the platform's centre stays its middle). */
const TALL_TEX_H = 192;
/** Size of the Flame Tower's pump piston. */
const PUMP_W = 40;
const PUMP_H = 60;
/** The platform's top face is squashed like this. */
const SQ = 0.8;

/** Armour colour per tower (the neon colour is `TOWERS[type].color`). */
const PLATE: Record<TowerType, number> = {
  pulse: 0x14627f,
  cannon: 0x8a2462,
  missile: 0x9a5a1a,
  tesla: 0x4c3a9c,
  laser: 0x237048,
  cryo: 0x35647f,
  flame: 0x96391a,
};

export function baseKey(type: TowerType, level: number): string {
  return `tw_${type}_${level}_base`;
}
export function gunKey(type: TowerType, level: number): string {
  return `tw_${type}_${level}_gun`;
}
/** Piston of the Flame Tower's gas pumps (one texture, used on both sides). */
export function pumpKey(level: number): string {
  return `tw_flame_${level}_pump`;
}
export function iconKey(type: TowerType, level: number): string {
  return `tw_${type}_${level}_icon`;
}

function weaponScale(level: number): number {
  return 0.96 + (level - 1) * 0.07;
}

const pulseLength = (level: number): number => 25 + level * 3;
const cannonLength = (level: number): number => [24, 27, 29][level - 1];
const laserLength = (level: number): number => 29 + level;
/** Middle of the Laser's crystal, from the pivot: its glow sits there. */
export const crystalX = (level: number): number => 13 * weaponScale(level);
const flameLength = (level: number): number => 19 + level;

/** Distance from the pivot to the muzzle. Tied to the geometry drawn below. */
export function muzzleDistance(type: TowerType, level: number): number {
  let distance = 0;
  switch (type) {
    case 'pulse': distance = pulseLength(level) + 5; break;
    case 'cannon': distance = cannonLength(level) + 9; break;
    case 'missile': distance = 18; break;
    case 'laser': distance = laserLength(level) + 3; break;
    case 'flame': distance = flameLength(level) + 4; break;
  }
  return distance * weaponScale(level);
}

/**
 * Height of the part that shoots, above the platform's centre: a gun's pivot, the
 * Tesla orb or the Cryo crystal. Always straight above the middle of the platform.
 */
export function weaponY(type: TowerType, level: number): number {
  switch (type) {
    case 'tesla': return -(44 + level * 7);
    case 'cryo': return -(26 + level * 4);
    case 'flame': return -(24 + level * 6);
    default: return -2;
  }
}

export function generateTowerTextures(scene: Phaser.Scene): void {
  for (const type of TOWER_ORDER) {
    const color = TOWERS[type].color;
    const plate = PLATE[type];
    for (let level = 1; level <= 3; level++) {
      const base = (ctx: Ctx): void => {
        drawMount(ctx, level, color, plate);
        if (type === 'tesla') drawTesla(ctx, level, color, plate);
        if (type === 'cryo') drawCryo(ctx, level, color, plate);
        if (type === 'flame') drawFlameTower(ctx, level, color, plate);
      };
      const tall = type === 'tesla' || type === 'cryo' || type === 'flame';
      const baseH = tall ? TALL_TEX_H : TOWER_TEX;
      const gun = (ctx: Ctx): void => {
        const s = weaponScale(level);
        ctx.scale(s, s);
        GUNS[type]?.(ctx, level, color, plate);
      };
      bakeMachine(scene, baseKey(type, level), TOWER_TEX, baseH, { color, outline: 0.75 }, base);
      if (GUNS[type]) bakeMachine(scene, gunKey(type, level), TOWER_TEX, TOWER_TEX, { color }, gun);

      if (type === 'flame') {
        bakeMachine(scene, pumpKey(level), PUMP_W, PUMP_H, { color, outline: 0.75 }, (ctx) => drawPump(ctx, level, plate));
      }

      // cards and menus show the tower on its platform
      const part = (key: string): HTMLCanvasElement => scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
      bakeTexture(scene, iconKey(type, level), TOWER_TEX, TOWER_TEX, (ctx) => {
        // tall towers stand lower on the card, a little smaller
        ctx.translate(TOWER_TEX / 2, TOWER_TEX / 2 + (type === 'tesla' ? 17 : type === 'cryo' ? 13 : type === 'flame' ? 9 : 4));
        const zoom = type === 'tesla' ? 0.92 : type === 'cryo' ? 1.04 : type === 'flame' ? 1.1 : 1.3;
        ctx.scale(zoom, zoom);
        drawPad(ctx, color);
        if (type === 'flame') {
          for (const s of SIDES) ctx.drawImage(part(pumpKey(level)), s * pumpX(level) - PUMP_W / 2, PUMP_Y - PUMP_H / 2 + s * 2);
        }
        ctx.drawImage(part(baseKey(type, level)), -TOWER_TEX / 2, -baseH / 2);
        if (type === 'tesla') drawOrb(ctx, 0, weaponY(type, level), 9 + level, color);
        if (!GUNS[type]) return;
        ctx.translate(0, weaponY(type, level));
        ctx.rotate(-0.55);
        ctx.drawImage(part(gunKey(type, level)), -TOWER_TEX / 2, -TOWER_TEX / 2);
      });
    }
  }
  bakeTexture(scene, 'flame_gas', 10, 10, (ctx) => {
    circle(ctx, 5, 5, 3.6, css(COLORS.orange), INK, 1);
    circle(ctx, 5, 5, 1.8, '#fff3c4');
  });
  bakeTexture(scene, 'tesla_orb', 48, 48, (ctx) => drawOrb(ctx, 24, 24, 9, COLORS.purple));
}

const SIDES = [-1, 1];

/* ------------------------------------------------------------------ */
/* Mount                                                               */
/* ------------------------------------------------------------------ */

/** The platform as icons show it. */
function drawPad(ctx: Ctx, color: number): void {
  ellipse(ctx, 2, 8, 40, 33, 'rgba(0,0,0,0.4)');
  prism(ctx, octagon(0, 0, 36, SQ), 6, metalGradient(ctx, -36, -36, 72, 72, 0x222c40, 1.5, 0.7), css(0x0a0f1a), 'rgba(110,135,180,0.6)');
  fillPoly(ctx, octagon(0, -1, 27, SQ), metalGradient(ctx, -27, -27, 54, 54, 0x1a2236, 1.3, 0.75), css(color, 0.35), 1);
}

/** A wedge between two radii around the platform's centre. */
function wedge(angle: number, inner: number, outer: number, halfIn: number, halfOut: number): number[] {
  const at = (a: number, r: number): number[] => [Math.cos(a) * r, Math.sin(a) * r * SQ - 1];
  return [...at(angle - halfIn, inner), ...at(angle - halfOut, outer), ...at(angle + halfOut, outer), ...at(angle + halfIn, inner)];
}

/** Turntable bolted to the platform by four clamps, which grow into armour as the tower levels up. */
function drawMount(ctx: Ctx, level: number, c: number, plate: number): void {
  const r = 18 + level;
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    if (level === 1) {
      hull(ctx, wedge(a, r - 3, 27, 0.2, 0.13), GUNMETAL, 1.2);
    } else {
      const reach = level === 2 ? 30 : 34;
      armor(ctx, wedge(a, r - 3, reach, level === 2 ? 0.26 : 0.36, level === 2 ? 0.17 : 0.25), plate, c, 1.8, 1.2);
      neonDot(ctx, Math.cos(a) * (reach - 4), Math.sin(a) * (reach - 4) * SQ - 1, 1.3, c, 5);
    }
  }
  if (level === 3) {
    // lit rails between the clamps
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      hull(ctx, wedge(a, r - 2, 28, 0.2, 0.15), GUNMETAL, 1.1);
      neonLine(ctx, Math.cos(a) * 24, Math.sin(a) * 24 * SQ - 1, Math.cos(a) * 26.5, Math.sin(a) * 26.5 * SQ - 1, c, 2, 5);
    }
  }
  ellipse(ctx, 0, 0.5, r, r * 0.86, css(0x232c3e), INK, 1.4);
  ellipse(ctx, 0, -1, r - 1, (r - 1) * 0.86, css(0x111826), css(c, 0.7), 1.2);
  // one, two or three lights on the front edge tell the level at a glance
  for (let k = 0; k < level; k++) {
    const x = (k - (level - 1) / 2) * 6.5;
    fillRR(ctx, x - 2.2, 25.6, 4.4, 3.4, 1, css(c), INK, 0.9);
  }
}

/* ------------------------------------------------------------------ */
/* Guns (drawn pointing +X, pivot at the origin)                       */
/* ------------------------------------------------------------------ */

const GUNS: Partial<Record<TowerType, (ctx: Ctx, level: number, c: number, plate: number) => void>> = {
  pulse: drawPulseGun,
  cannon: drawCannonGun,
  missile: drawMissileGun,
  laser: drawLaserGun,
  flame: drawFlameGun,
};

/** Eight-sided turret, centred on the pivot. */
function shell(half: number, width: number): number[] {
  const c = Math.min(half, width) * 0.45;
  return [-half, -width + c, -half + c, -width, half - c, -width, half, -width + c, half, width - c, half - c, width, -half + c, width, -half, width - c];
}

function barrel(ctx: Ctx, x: number, y: number, length: number, t: number): void {
  fillRR(ctx, x, y - t / 2, length, t, 1.4, metalGradient(ctx, x, y - t / 2, length, t, 0x3a475c, 1.9, 0.7), INK, 1.2);
}

/** Pulse: a quick energy gun. Levels add side capacitors, then charge rings. */
function drawPulseGun(ctx: Ctx, level: number, c: number, plate: number): void {
  const len = pulseLength(level);
  if (level >= 2) {
    for (const s of SIDES) {
      barrel(ctx, 0, s * 8.5, 21 + level, 3.6);
      neonDot(ctx, 20 + level, s * 8.5, 1.3, c, 5);
    }
  }
  barrel(ctx, 6, 0, len - 6, 7);
  neonLine(ctx, 13, 0, len - 3, 0, c, 2, 6);
  if (level === 3) for (const x of [17, 22, 27]) fillRR(ctx, x - 1.2, -5.4, 2.6, 10.8, 1, css(c), INK, 0.8);
  fillPoly(ctx, [len - 3, -4.4, len + 4, -5.6, len + 4, 5.6, len - 3, 4.4], '#56627a', INK, 1.1);
  neonDot(ctx, len + 3, 0, 2.6, c, 6);
  turret(ctx, shell(13 + level * 0.6, 11.5 + level * 0.7), c);
  for (const s of SIDES) {
    armor(ctx, mirror([-11, 5, -8, 11 + level * 0.6, 5, 11 + level * 0.6, 11, 6.5, 6, 5], s), plate, c, 1.8, 1.1);
    if (level >= 2) circle(ctx, -9, s * 14, 4, css(plate), INK, 1.1);
    if (level >= 2) neonDot(ctx, -9, s * 14, 1.9, c, 6);
  }
  vents(ctx, -12.5, -3.5, 4, 7, 3);
  core(ctx, 0, 0, 3.6 + level * 0.4, c);
}

/** Cannon: thick armour and a heavy barrel; level 3 fires from two. */
function drawCannonGun(ctx: Ctx, level: number, c: number, plate: number): void {
  const len = cannonLength(level);
  const t = level === 1 ? 10 : level === 2 ? 13 : 9.5;
  for (const y of level === 3 ? [-7, 7] : [0]) {
    barrel(ctx, 6, y, len - 4, t);
    for (const x of [15, 19]) line(ctx, x, y - t / 2 + 1, x, y + t / 2 - 1, 'rgba(6,9,15,0.75)', 1.3);
    neonLine(ctx, 23, y - t * 0.2, 23, y + t * 0.2, c, 2, 5);
    const m = len + 2;
    fillPoly(ctx, [m - 4, y - t * 0.72, m + 6, y - t * 0.66, m + 6, y + t * 0.66, m - 4, y + t * 0.72], '#5b6880', INK, 1.2);
    line(ctx, m + 1, y - t * 0.5, m + 1, y + t * 0.5, '#080d16', 1.4);
    line(ctx, m + 5, y - t * 0.3, m + 5, y + t * 0.3, css(shade(c, 0.9)), 1.8);
  }
  const w = 14 + level;
  turret(ctx, shell(14 + level, w), c);
  for (const s of SIDES) {
    armor(ctx, mirror([-14 - level, 5, -11, w, 6, w, 13 + level, 8, 9, 5], s), plate, c, 2, 1.2);
    slashes(ctx, [-6, s * (w - 4.5), -1, s * (w - 4.5)], 2.4);
    if (level >= 2) armor(ctx, mirror([-10, w + 0.5, 6, w + 0.5, 3, w + 5, -8, w + 5], s), plate, c, 1.5, 1);
    bolt(ctx, 7, s * 7.5, 1);
  }
  vents(ctx, -14 - level * 0.6, -4, 5, 8, 3);
  core(ctx, 0, 0, 4 + level * 0.4, c, level === 3);
}

/** Missile: an open launcher box with 2, 3 or 4 loaded tubes. */
function drawMissileGun(ctx: Ctx, level: number, c: number, plate: number): void {
  const rows = level === 1 ? [-5.5, 5.5] : level === 2 ? [-9.5, 0, 9.5] : [-15, -5, 5, 15];
  const half = rows[rows.length - 1] + 6;
  turret(ctx, [-16, -half + 4, -12, -half, 12, -half, 15, -half + 3, 15, half - 3, 12, half, -12, half, -16, half - 4], c);
  for (const y of rows) {
    fillRR(ctx, -9, y - 3.8, 24, 7.6, 2, '#0a0f18', INK, 1);
    fillRR(ctx, -7, y - 2.4, 17, 4.8, 1.8, metalGradient(ctx, -7, y - 2.4, 17, 4.8, 0x9aa6ba, 1.4, 0.7));
    fillPoly(ctx, [-8, y - 3.4, -4, y - 2.2, -4, y + 2.2, -8, y + 3.4], css(plate));
    ctx.save();
    glow(ctx, c, 5);
    fillPoly(ctx, [10, y - 2.4, 17, y, 10, y + 2.4], css(c));
    ctx.restore();
  }
  for (const s of SIDES) {
    armor(ctx, mirror([-15, half - 3, -11, half + 3, 9, half + 3, 13, half - 1.5], s), plate, c, 1.8, 1.1);
    slashes(ctx, [-6, s * (half + 0.4), -1, s * (half + 0.4)], 1.7);
  }
  armor(ctx, [-16, -half + 5, -10, -half + 5, -10, half - 5, -16, half - 5], plate, c, 1.6, 1.1);
  if (level === 3) for (const s of SIDES) neonDot(ctx, 6, s * (half + 0.6), 1.7, c, 6);
  neonDot(ctx, -13, 0, 1.8, c, 6);
}

/** Cut crystal lying along the gun: `x0` to `x1`, half-width `h`, lit from above. */
function gem(ctx: Ctx, x0: number, x1: number, h: number, c: number): void {
  const a = x0 + (x1 - x0) * 0.24;
  const b = x0 + (x1 - x0) * 0.62;
  const outline = [x0, 0, a, -h, b, -h * 0.86, x1, 0, b, h * 0.86, a, h];
  ctx.save();
  glow(ctx, c, 8);
  fillPoly(ctx, outline, css(c));
  ctx.restore();
  fillPoly(ctx, [x0, 0, a, -h, b, -h * 0.86, x1, 0, b, -h * 0.2, a, -h * 0.25], css(shade(c, 1.25)));
  fillPoly(ctx, [x0, 0, a, h, b, h * 0.86, x1, 0, b, h * 0.2, a, h * 0.25], css(shade(c, 0.5)));
  fillPoly(ctx, [x0, 0, a, -h * 0.25, b, -h * 0.2, x1, 0, b, h * 0.2, a, h * 0.25], '#e9fff1');
  line(ctx, a, -h, a, -h * 0.25, 'rgba(255,255,255,0.8)', 0.8);
  line(ctx, a, h * 0.25, a, h, 'rgba(6,30,18,0.7)', 0.8);
  fillPoly(ctx, outline, 'rgba(0,0,0,0)', INK, 1.1);
}

/** Laser: a long crystal is the gun, held by steel claws. Levels grow both and light the claws; they stay dark, so the crystal stands out. */
function drawLaserGun(ctx: Ctx, level: number, c: number, plate: number): void {
  const h = 5.6 + level * 0.9;
  gem(ctx, -5, laserLength(level) + 2, h, c);
  const o = 11.5 + level * 1.1;
  for (const s of SIDES) {
    const claw = mirror([-10, 5, -5, o, 8, o, 17 + level, h - 0.6, 13.5 + level, h - 2.6, 6, h + 2, -2, h + 1.6, -4, 4], s);
    dropShadow(ctx, claw, 1, 2.5);
    hull(ctx, claw, shade(GUNMETAL, 1.75), 1.6);
    if (level >= 2) neonLine(ctx, -3, s * (o - 1.9), level === 3 ? 8 : 4, s * (o - 1.9), c, 1.8, 4);
  }
  turret(ctx, [-17, -5, -13, -10, -5, -10, -2, -5, -2, 5, -5, 10, -13, 10, -17, 5], c);
  armor(ctx, [-15, -4.5, -6, -4.5, -6, 4.5, -15, 4.5], plate, c, 1.6, 1);
}

/** Flame: a spray nozzle on a swivel, high on top of the gas tank. */
function drawFlameGun(ctx: Ctx, level: number, c: number, plate: number): void {
  const len = flameLength(level);
  const w = 5.2 + level * 0.7;
  barrel(ctx, 2, 0, len - 2, 6 + level * 0.4);
  for (let k = 0; k <= level; k++) circle(ctx, 10 + k * 3.2, 0, 1.1, css(GAS));
  fillPoly(ctx, [len - 4, -3.6, len + 4, -w, len + 4, w, len - 4, 3.6], '#59657c', INK, 1.2);
  fillPoly(ctx, [len + 1.6, -w + 0.8, len + 4, -w, len + 4, w, len + 1.6, w - 0.8], '#c2582c');
  turret(ctx, [-9, -4, -5, -7.5, 5, -7.5, 8, -4, 8, 4, 5, 7.5, -5, 7.5, -9, 4], c);
  for (const s of SIDES) armor(ctx, mirror([-7, 3.4, -4, 7.2, 4, 7.2, 7, 3.4], s), plate, c, 1.4, 1);
  core(ctx, 0, 0, 2.6 + level * 0.3, c);
}

/* ------------------------------------------------------------------ */
/* Static towers                                                       */
/* ------------------------------------------------------------------ */

/** Standing cylinder: `y` is the ground, `top` its upper edge (both relative to the platform's centre). */
function drum(ctx: Ctx, x: number, y: number, top: number, r: number, color: number): void {
  const ry = r * 0.42;
  const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
  g.addColorStop(0, css(shade(color, 0.9)));
  g.addColorStop(0.3, css(shade(color, 1.3)));
  g.addColorStop(1, css(shade(color, 0.36)));
  ctx.beginPath();
  ctx.moveTo(x - r, top);
  ctx.lineTo(x - r, y);
  ctx.ellipse(x, y, r, ry, 0, Math.PI, 0, true);
  ctx.lineTo(x + r, top);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ellipse(ctx, x, top, r, ry, css(shade(color, 1.15)), INK, 1.2);
}

/** Lit band around the front of a drum. */
function band(ctx: Ctx, x: number, y: number, r: number, c: number, w: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.42, 0, 0.06, Math.PI - 0.06);
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + 2.2;
  ctx.stroke();
  ctx.save();
  glow(ctx, c, 4);
  ctx.strokeStyle = css(c);
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.restore();
}

/** Tesla: a tall coil held up by armoured struts; the orb (its own sprite) floats between the horns on top. */
function drawTesla(ctx: Ctx, level: number, c: number, plate: number): void {
  const top = weaponY('tesla', level) + 15;
  // struts from the platform's sides up to the mast
  for (const s of SIDES) {
    armor(ctx, [s * 20, 4, s * 13, 6, s * 4, top * 0.62, s * 7, top * 0.7, s * 12, top * 0.42], plate, c, 1.7, 1.2);
    if (level < 2) continue;
    // side pylons with their own small orbs
    const px = s * (level === 3 ? 25 : 23);
    const h = level === 3 ? -36 : -24;
    drum(ctx, px, 0, h, 4.2, GUNMETAL);
    band(ctx, px, h * 0.45, 5.4, c, 1.6);
    if (level === 3) band(ctx, px, h * 0.75, 5.4, c, 1.6);
    neonDot(ctx, px, h - 4, 3, c, 7);
    circle(ctx, px, h - 4, 1.5, '#ffffff');
  }
  drum(ctx, 0, 5, -5, 13.5 + level * 0.5, plate);
  // mast, narrower towards the top
  const mast = [-8, -4, -4.5, top, 4.5, top, 8, -4];
  const g = ctx.createLinearGradient(-8, 0, 8, 0);
  g.addColorStop(0, '#5f6d86');
  g.addColorStop(0.35, '#7d8ba4');
  g.addColorStop(1, '#262f40');
  fillPoly(ctx, mast, g, INK, 1.4);
  const coils = 2 + level;
  for (let k = 0; k < coils; k++) {
    const f = (k + 0.4) / coils;
    band(ctx, 0, -6 + (top + 6) * f, 12.5 - f * 4, c, 2.6);
  }
  // crown with horns around the orb
  drum(ctx, 0, top + 1, top - 4, 8.5, plate);
  for (const s of SIDES) {
    const y = top - 3;
    armor(ctx, [s * 5, y, s * 10, y - 1, s * 15, y - 11, s * 12, y - 20, s * 10.5, y - 11, s * 6, y - 5], plate, c, 1.6, 1.1);
    neonDot(ctx, s * 12, y - 19, 1.5, 0xe2d8ff, 5);
  }
}

/** Floating ice crystal: a long point up, a short one down, with one lit and one shaded side. */
function crystal(ctx: Ctx, x: number, y: number, h: number, w: number, tilt: number, c: number): void {
  const b = h * 0.42;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.save();
  glow(ctx, c, 6);
  fillPoly(ctx, [0, -h, w, -h * 0.5, w * 0.8, -h * 0.1, 0, b, -w * 0.8, -h * 0.1, -w, -h * 0.5], css(c), css(shade(c, 0.4)), 1.5);
  ctx.restore();
  fillPoly(ctx, [0, -h, -w, -h * 0.5, -w * 0.8, -h * 0.1, 0, b, -w * 0.22, -h * 0.3], css(shade(c, 1.25)));
  fillPoly(ctx, [0, -h, w, -h * 0.5, w * 0.8, -h * 0.1, 0, b, w * 0.3, -h * 0.3], css(shade(c, 0.52)));
  fillPoly(ctx, [0, -h * 0.9, -w * 0.5, -h * 0.5, -w * 0.3, -h * 0.3], '#f4ffff');
  ctx.restore();
}

/** Cryo: a large ice crystal floating over a cold emitter, held between steel claws. */
function drawCryo(ctx: Ctx, level: number, c: number, plate: number): void {
  const w = 8 + level * 1.4;
  const foot = -(12 + level);
  drum(ctx, 0, 5, -3, 12 + level, GUNMETAL);
  band(ctx, 0, 1, 12 + level, c, 1.8);
  ctx.save();
  glow(ctx, c, 8);
  ellipse(ctx, 0, -3, 8 + level, 3.4 + level * 0.4, css(c, 0.9));
  ctx.restore();
  ellipse(ctx, 0, -3, 4.5, 1.8, '#ffffff');
  // level 3: two shards orbit the big one
  if (level === 3) for (const s of SIDES) crystal(ctx, s * 23, foot - 10, 15, 3.8, s * 0.12, c);
  crystal(ctx, 0, foot, 27 + level * 5, w, 0, c);
  for (const s of SIDES) {
    armor(ctx, [
      s * 23, 4, s * 14, 8, s * 11, -2, s * (w + 7), -13 - level, s * (w + 1), -22 - level * 2,
      s * (w + 9), -18 - level * 2, s * (w + 13), -9 - level,
    ], plate, c, 1.7, 1.2);
    neonDot(ctx, s * (w + 2.5), -21 - level * 2, 1.4, c, 5);
  }
}

const GAS = 0xffc23a;

/** The gas pumps stand left and right of the tank; their pistons move behind the sleeves (see `Tower`). */
export const pumpX = (level: number): number => 19.5 + level;
/** Rest height of a piston's middle. */
export const PUMP_Y = -12;

/** Point on the hose from a pump up to the nozzle: `side` is -1 or 1, `t` runs 0..1. */
export function hosePoint(level: number, side: number, t: number, out: { x: number; y: number }): void {
  const top = weaponY('flame', level) + 4;
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  out.x = side * (a * (pumpX(level) - 4) + b * (pumpX(level) - 3) + c * 13 + d * 5);
  out.y = a * -6 + b * top * 0.75 + (c + d) * top;
}

function drawHose(ctx: Ctx, level: number, side: number): void {
  const p = { x: 0, y: 0 };
  ctx.beginPath();
  for (let k = 0; k <= 16; k++) {
    hosePoint(level, side, k / 16, p);
    if (k === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  for (const [color, width] of [[INK, 4.8], ['#4d5a71', 2.8], ['rgba(190,205,230,0.5)', 0.9]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

/** Piston: a steel rod with an armoured head. The sleeve in the base texture hides its lower end. */
function drawPump(ctx: Ctx, level: number, plate: number): void {
  const r = 5.4 + level * 0.3;
  fillRR(ctx, -1.9, -8, 3.8, 24, 1, '#c3cede', INK, 1);
  drum(ctx, 0, -7, -12.5, r, shade(plate, 1.25));
  ellipse(ctx, 0, -12.5, r * 0.5, r * 0.22, css(GAS));
}

/** Flame: a glass tank of glowing fuel; two pumps push the gas up the hoses to the nozzle on top. */
function drawFlameTower(ctx: Ctx, level: number, c: number, plate: number): void {
  const top = weaponY('flame', level) + 5;
  const r = 8.5 + level * 0.8;
  drum(ctx, 0, 6, -1, 13 + level, plate);
  band(ctx, 0, 3.5, 13 + level, c, 1.6);

  // glass tank
  const y0 = top + 7 + r * 0.42;
  const fuel = ctx.createLinearGradient(-r, 0, r, 0);
  fuel.addColorStop(0, '#8a3208');
  fuel.addColorStop(0.35, '#ffb93a');
  fuel.addColorStop(0.6, '#ff7a1e');
  fuel.addColorStop(1, '#5e1e06');
  drum(ctx, 0, -2, top + 4, r, GUNMETAL);
  ctx.save();
  glow(ctx, c, 5);
  ctx.beginPath();
  ctx.moveTo(-r + 2, y0 - 2);
  ctx.lineTo(-r + 2, -3);
  ctx.ellipse(0, -3, r - 2, (r - 2) * 0.42, 0, Math.PI, 0, true);
  ctx.lineTo(r - 2, y0 - 2);
  ctx.closePath();
  ctx.fillStyle = fuel;
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.stroke();
  fillRR(ctx, -r * 0.55, y0 + 2, 1.8, -y0 - 6, 0.9, 'rgba(255,250,225,0.9)');

  // steel hoops: one at level 2, two at level 3
  for (let k = 1; k < level; k++) {
    const y = y0 - 2 + ((-3 - y0) * k) / level;
    band(ctx, 0, y, r, 0x8f9db6, 2.4);
  }

  for (const s of SIDES) drawHose(ctx, level, s);
  drum(ctx, 0, top + 5, top - 1, r + 0.6, plate);
  for (const s of SIDES) {
    const x = s * pumpX(level);
    drum(ctx, x, 6, -6, 5.6 + level * 0.4, GUNMETAL);
    band(ctx, x, 0, 5.6 + level * 0.4, c, 1.8);
  }
}

function drawOrb(ctx: Ctx, x: number, y: number, r: number, c: number): void {
  ctx.save();
  glow(ctx, c, r);
  circle(ctx, x, y, r * 0.8, radial(ctx, x - r * 0.2, y - r * 0.2, r * 0.9, [[0, '#ffffff'], [0.4, css(shade(c, 1.35))], [1, css(c)]]));
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.25, r * 0.42, -0.4, 0, Math.PI * 2);
  ctx.strokeStyle = css(shade(c, 1.4));
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}
