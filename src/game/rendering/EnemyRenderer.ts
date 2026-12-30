import Phaser from 'phaser';
import { COLORS, css } from '../config';
import { TANK_TYPES, type EnemyType, type TankType } from '../data/enemies';
import {
  bakeTexture,
  bolt,
  circle,
  ellipse,
  fillPoly,
  fillRR,
  glow,
  line,
  neonDot,
  neonLine,
  octagon,
  polyPath,
  radial,
  regularPoly,
  vents,
  type Ctx,
} from './CanvasKit';
import {
  ARMOR,
  GUNMETAL,
  HOT,
  INK,
  NEON,
  armor,
  bakeMachine,
  blade,
  core,
  dropShadow,
  exhaust,
  fan,
  groundShadow,
  gun,
  hull,
  jet,
  mirror,
  slashes,
  spike,
  torn,
  track,
  turret,
} from './MachineKit';
import { generateWalkerTextures } from './WalkerRenderer';

/* Enemy art is drawn facing +X and rotated at runtime to face travel. */

const ENEMY_TEX_SIZE: Record<EnemyType, number> = {
  drone: 52,
  mini: 38,
  runner: 60,
  juggernaut: 88,
  specter: 60,
  spawner: 84,
  titan: 124,
  medic: 66,
  burrower: 82,
  plow: 90,
  walker: 78,
};

/** Drawing units to pixels. The regular machines stay well inside the 62 px road. */
export const ENEMY_ART_SCALE: Record<Exclude<EnemyType, 'walker'>, number> = {
  drone: 0.9,
  mini: 0.92,
  runner: 0.9,
  juggernaut: 0.86,
  specter: 0.9,
  spawner: 1.06,
  titan: 0.92,
  medic: 0.86,
  burrower: 0.86,
  plow: 0.8,
};

export function enemyKey(type: EnemyType): string {
  return `en_${type}`;
}

/** Picture for cards and menus: the Rail Walker's own sprite is only its hull. */
export function enemyIconKey(type: EnemyType): string {
  return type === 'walker' ? 'walker_icon' : enemyKey(type);
}

// Four baked tread positions; movement selects a frame by distance travelled.
export const TANK_TEXTURES = Object.fromEntries(
  TANK_TYPES.map((type) => [type,
    [false, true].map((damaged) => Array.from({ length: 4 }, (_, frame) =>
      `en_${type}${damaged ? '_dmg' : ''}${frame ? `_track${frame}` : ''}`)),
  ]),
) as Record<TankType, string[][]>;

/** Machines with fans: three baked blade positions, a third of a blade gap apart. */
export type FanType = 'drone' | 'mini' | 'spawner' | 'medic';
const FAN_TYPES: readonly FanType[] = ['drone', 'mini', 'spawner', 'medic'];
export const FAN_TEXTURES = Object.fromEntries(
  FAN_TYPES.map((type) => [type, Array.from({ length: 3 }, (_, frame) => `en_${type}${frame ? `_fan${frame}` : ''}`)]),
) as Record<FanType, string[]>;

const FAN_ART: Record<FanType, { color: number; draw: (ctx: Ctx, turn: number) => void }> = {
  drone: { color: NEON.red, draw: drawDrone },
  mini: { color: NEON.red, draw: drawSwarmling },
  spawner: { color: NEON.red, draw: drawSpawner },
  medic: { color: NEON.green, draw: drawMedic },
};

const TANK_ART: Record<TankType, { color: number; draw: (ctx: Ctx, damaged: boolean, tread: number) => void }> = {
  juggernaut: { color: NEON.orange, draw: drawJuggernaut },
  titan: { color: NEON.red, draw: drawTitan },
  plow: { color: NEON.gold, draw: drawPlow },
};

export function generateEnemyTextures(scene: Phaser.Scene): void {
  const machine = (key: string, type: keyof typeof ENEMY_ART_SCALE, color: number, draw: (ctx: Ctx) => void): void => {
    const size = ENEMY_TEX_SIZE[type];
    bakeMachine(scene, key, size, size, { color, scale: ENEMY_ART_SCALE[type] }, draw);
  };
  const make = (key: string, size: number, draw: (ctx: Ctx) => void): void =>
    bakeTexture(scene, key, size, size, (ctx) => {
      ctx.translate(size / 2, size / 2);
      draw(ctx);
    });

  for (const type of FAN_TYPES) {
    const art = FAN_ART[type];
    FAN_TEXTURES[type].forEach((key, frame) => {
      machine(key, type, art.color, (ctx) => art.draw(ctx, 0.4 + (frame * Math.PI * 2) / 9));
    });
  }
  for (const type of TANK_TYPES) {
    const art = TANK_ART[type];
    for (let damage = 0; damage < 2; damage++) {
      for (let frame = 0; frame < 4; frame++) {
        machine(TANK_TEXTURES[type][damage][frame], type, art.color, (ctx) => art.draw(ctx, damage === 1, frame * 1.5));
      }
    }
  }
  machine(enemyKey('runner'), 'runner', NEON.teal, drawRunner);
  machine(enemyKey('specter'), 'specter', NEON.purple, drawSpecter);
  machine(enemyKey('burrower'), 'burrower', NEON.orange, drawBurrower);
  generateWalkerTextures(scene);
  bakeTexture(scene, 'burrow_mound', 72, 52, (ctx) => {
    ctx.translate(36, 26);
    drawMound(ctx);
  });
  make('spawner_hatch', 56, (ctx) => {
    ctx.scale(ENEMY_ART_SCALE.spawner, ENEMY_ART_SCALE.spawner);
    drawHatchGlow(ctx);
  });
  make('shield_bubble', 72, (ctx) => drawShield(ctx));
  make('enemy_shadow', 64, (ctx) => {
    ellipse(
      ctx,
      0,
      0,
      28,
      20,
      radial(ctx, 0, 0, 28, [
        [0, 'rgba(0,0,0,0.6)'],
        [1, 'rgba(0,0,0,0)'],
      ]),
    );
  });
}

const SIDES = [-1, 1];

/** Corrupted Drone: four ducted fans around an armoured body with twin guns. */
function drawDrone(ctx: Ctx, turn: number): void {
  const c = NEON.red;
  for (const s of SIDES) {
    for (const x of [8, -9]) {
      line(ctx, 0, 0, x, s * 9.5, INK, 4);
      line(ctx, 0, 0, x, s * 9.5, '#66728a', 2.2);
    }
  }
  for (const s of SIDES) {
    fan(ctx, 9, s * 10.5, 6.2, c, turn * s);
    fan(ctx, -10, s * 10, 5.6, c, turn * s + 1.1);
  }
  for (const s of SIDES) {
    line(ctx, 6, s * 2.6, 15, s * 2.6, INK, 2.8);
    line(ctx, 6, s * 2.6, 15, s * 2.6, '#b4bfd2', 1.4);
  }
  armor(ctx, [-12, -3.4, -7, -7, 4, -6.6, 11, -2.4, 11, 2.4, 4, 6.6, -7, 7, -12, 3.4], ARMOR.red, c, 1.8, 1.2);
  line(ctx, -9, 0, -2, 0, 'rgba(10,6,10,0.7)', 1.6);
  core(ctx, 3.5, 0, 2.9, c);
}

/** Swarmling: a tiny bladed dart between two fans. */
function drawSwarmling(ctx: Ctx, turn: number): void {
  const c = NEON.red;
  for (const s of SIDES) {
    blade(ctx, -1, s * 2, 3, s * 10, 10, s * 7);
    fan(ctx, -4, s * 6.4, 4, c, turn * s);
  }
  armor(ctx, [-8, -3, 2, -4.4, 9.5, 0, 2, 4.4, -8, 3], ARMOR.red, c, 1.4, 1);
  core(ctx, 2.2, 0, 2.1, c);
}

/** Rift Runner: a jet racer with swept wings. */
function drawRunner(ctx: Ctx): void {
  const c = NEON.teal;
  for (const s of SIDES) {
    jet(ctx, -13, s * 5, 9, 2.2, c);
    fillRR(ctx, -15, s * 5 - 2.6, 10, 5.2, 1.4, '#2e394b', '#96a3b8', 0.9);
  }
  for (const s of SIDES) {
    armor(ctx, mirror([4, 3, -4, 13, -13, 14, -10, 8, -8, 3], s), ARMOR.teal, c, 1.8, 1);
    line(ctx, -3, s * 11.2, 9, s * 11.6, INK, 2.6);
    line(ctx, -3, s * 11.2, 9, s * 11.6, '#c9d3e2', 1.3);
  }
  armor(ctx, [22, 0, 6, -4.6, -8, -5, -13, -2, -13, 2, -8, 5, 6, 4.6], ARMOR.teal, c, 1.6, 1.2);
  ellipse(ctx, 4, 0, 5.6, 2.3, '#c8fff6', INK, 0.9);
  neonLine(ctx, -10, 0, -4, 0, c, 1.6, 5);
}

/** Wasteland Juggernaut: a heavy tank with armoured tracks and one big gun. */
function drawJuggernaut(ctx: Ctx, damaged: boolean, tread: number): void {
  const c = NEON.orange;
  groundShadow(ctx, -28, -22, 54, 50, 7);
  for (const s of SIDES) track(ctx, -28, s * 19 - 7, 54, 14, tread);
  hull(ctx, [-28, -10, -22, -16, 14, -16, 26, -8, 26, 8, 14, 16, -22, 16, -28, 10]);
  fillRR(ctx, -26, -7, 8, 14, 1.5, '#161c26', '#55525a', 0.8);
  vents(ctx, -25, -6, 6, 12, 4);
  for (const s of SIDES) {
    exhaust(ctx, -21, s * 11.5, 1.5);
    armor(ctx, mirror([-25, 15, 16, 15, 23, 18, 19, 25, -22, 25], s), ARMOR.orange, c);
    slashes(ctx, [-8, s * 20, -3, s * 20, 2, s * 20], 2.6);
    for (const x of [-19, 14]) bolt(ctx, x, s * 21, 0.8);
    neonLine(ctx, 20, s * 8.5, 24, s * 5.5, c, 2, 5);
  }
  armor(ctx, [11, -14, 24, -7, 24, 7, 11, 14, 14, 0], ARMOR.orange, c);
  gun(ctx, 6, 0, 28, 7, c);
  turret(ctx, [-16, -7, -10, -12, 4, -12, 11, -6, 11, 6, 4, 12, -10, 12, -16, 7], c);
  core(ctx, -3, 0, 4, c);
  if (damaged) torn(ctx, [-20, -17, -9, -22, -11, -15, 3, 17, 15, 18, 6, 24, 14, -11, 21, -7, 15, -4]);
}

/** Titan War Machine: a battering ram, one big red arrowhead pushed by a tracked gun turret. */
function drawTitan(ctx: Ctx, damaged: boolean, tread: number): void {
  const c = NEON.red;
  groundShadow(ctx, -42, -33, 70, 76, 9);
  for (const s of SIDES) track(ctx, -43, s * 28 - 9, 66, 18, tread);
  hull(ctx, [-43, -14, -34, -22, 14, -22, 14, 22, -34, 22, -43, 14]);
  fillRR(ctx, -40, -10, 11, 20, 2, '#161c26', '#55525a', 1);
  vents(ctx, -38, -8, 8, 16, 5);
  for (const s of SIDES) {
    exhaust(ctx, -31, s * 16, 2.2);
    neonLine(ctx, -24, s * 20.4, -8, s * 20.4, c, 1.6, 5);
  }
  const ram = [50, 0, 26, -31, 8, -38, -12, -38, 4, -20, 10, 0, 4, 20, -12, 38, 8, 38, 26, 31];
  dropShadow(ctx, ram, 0, 4);
  armor(ctx, ram, ARMOR.red, c, 3.4, 1.8);
  line(ctx, 14, 0, 45, 0, 'rgba(8,6,10,0.7)', 2);
  for (const s of SIDES) {
    line(ctx, 12, s * 24, 22, s * 26, 'rgba(8,6,10,0.7)', 2);
    neonLine(ctx, 26, s * 16, 35, s * 6.5, 0xff8a9c, 3.2, 8);
    bolt(ctx, 5, s * 31, 1.2);
  }
  for (const s of SIDES) gun(ctx, -2, s * 6, 22, 7.5, c);
  turret(ctx, [-29, -10, -21, -17, 0, -17, 8, -9, 8, 9, 0, 17, -21, 17, -29, 10], c);
  core(ctx, -11, 0, 6.4, c, true);
  if (damaged) {
    torn(ctx, [14, -34, 24, -29, 13, -24, 30, -12, 39, -8, 31, -3, 8, 23, 20, 30, 6, 32, 24, 8, 34, 12, 25, 19]);
    ctx.strokeStyle = 'rgba(8,5,8,0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(39, -8);
    ctx.lineTo(33, 2);
    ctx.lineTo(36, 9);
    ctx.moveTo(13, -24);
    ctx.lineTo(18, -14);
    ctx.lineTo(14, -8);
    ctx.stroke();
  }
}

/** Shielded Specter: a swept-wing stealth flyer (its shield bubble is a separate sprite). */
function drawSpecter(ctx: Ctx): void {
  const c = NEON.purple;
  for (const s of SIDES) jet(ctx, -10, s * 3.4, 8, 1.8, c);
  for (const s of SIDES) {
    armor(ctx, mirror([10, 3, 4, 9, -8, 17, -17, 17, -9, 9, -10, 3], s), ARMOR.purple, c, 2, 1.1);
    line(ctx, 1, s * 8, -10, s * 14, 'rgba(8,6,20,0.7)', 1.2);
    neonDot(ctx, -14, s * 15.4, 1.5, c, 6);
    blade(ctx, 4, s * 5, 14, s * 14, 21, s * 7);
  }
  const body = [19, 0, 9, -5.4, -8, -5.4, -12, 0, -8, 5.4, 9, 5.4];
  dropShadow(ctx, body, 1, 2);
  armor(ctx, body, ARMOR.purple, c, 1.7, 1.2);
  for (const s of SIDES) neonLine(ctx, 11, s * 2.4, 15, s * 0.8, 0xe2d8ff, 1.4, 4);
  core(ctx, 1, 0, 3.3, c);
}

/** Swarm Spawner: a flying carrier with two swarmlings on its deck. */
function drawSpawner(ctx: Ctx, turn: number): void {
  const c = NEON.red;
  for (const s of SIDES) {
    fan(ctx, -15, s * 19, 7, c, turn * s);
    fan(ctx, 15, s * 17, 6, c, turn * s + 1);
  }
  const body = [-26, -9, -17, -16, 12, -16, 24, -8, 24, 8, 12, 16, -17, 16, -26, 9];
  dropShadow(ctx, body, 2, 5);
  hull(ctx, body);
  armor(ctx, [12, -14.5, 23, -7, 23, 7, 12, 14.5, 15, 0], ARMOR.red, c);
  armor(ctx, [-25, -8, -16, -15, -13, -15, -13, 15, -16, 15, -25, 8], ARMOR.red, c);
  vents(ctx, -21.5, -5, 6, 10, 4);
  for (const s of SIDES) {
    fillRR(ctx, -11, s * 7.5 - 6, 21, 12, 2, '#1c0c13', css(c), 1.3);
    ctx.save();
    ctx.translate(-1, s * 7.5);
    ctx.scale(0.62, 0.62);
    drawSwarmling(ctx, 0.4);
    ctx.restore();
  }
  fillRR(ctx, -11, -1.4, 22, 2.8, 0.8, '#4a566a', INK, 0.8);
  core(ctx, 18, 0, 2.7, c);
}

/** Both launch bays light up shortly before the Spawner releases a pair. */
function drawHatchGlow(ctx: Ctx): void {
  ctx.save();
  glow(ctx, NEON.red, 10);
  for (const s of SIDES) {
    fillRR(ctx, -11, s * 7.5 - 6, 21, 12, 2, radial(ctx, -1, s * 7.5, 13, [
      [0, '#ffffff'],
      [0.4, css(0xff8fa2)],
      [1, css(NEON.red, 0.3)],
    ]));
  }
  ctx.restore();
}

/** Repair Drone: a round hull with a glowing repair cross, two fans and two welding arms. */
function drawMedic(ctx: Ctx, turn: number): void {
  const c = NEON.green;
  for (const s of SIDES) {
    fan(ctx, -10, s * 13, 6.2, c, turn * s);
    line(ctx, 3, s * 8, 15, s * 15, INK, 4.6);
    line(ctx, 3, s * 8, 15, s * 15, '#7a869c', 2.8);
    circle(ctx, 15, s * 15, 2.7, '#2e394b', '#96a3b8', 0.9);
    line(ctx, 15, s * 15, 23, s * 8, INK, 3.8);
    line(ctx, 15, s * 15, 23, s * 8, '#aab4c8', 2.1);
    neonDot(ctx, 23.5, s * 7.5, 2.1, c, 8);
  }
  const body = octagon(0, 0, 13);
  dropShadow(ctx, body, 1.5, 4);
  armor(ctx, body, ARMOR.green, c, 2, 1.4);
  circle(ctx, 0, 0, 9, '#101b20', css(c), 1.2);
  ctx.save();
  glow(ctx, c, 9);
  fillRR(ctx, -2.2, -6.8, 4.4, 13.6, 1, css(c));
  fillRR(ctx, -6.8, -2.2, 13.6, 4.4, 1, css(c));
  ctx.restore();
  fillRR(ctx, -0.9, -5.4, 1.8, 10.8, 0.6, '#eafff0');
  fillRR(ctx, -5.4, -0.9, 10.8, 1.8, 0.6, '#eafff0');
  neonDot(ctx, 11.5, 0, 1.7, NEON.red, 5);
}

/** Burrower: a banded digger with claws and a steel drill for a nose. */
function drawBurrower(ctx: Ctx): void {
  const c = NEON.orange;
  for (const s of SIDES) {
    for (const x of [-16, -6, 4]) {
      line(ctx, x, s * 7, x - 1, s * 14, INK, 4.6);
      line(ctx, x, s * 7, x - 1, s * 14, '#66728a', 2.8);
      spike(ctx, [x - 4, s * 13, x + 3, s * 13.5, x - 7, s * 20]);
    }
  }
  const body = [-26, -6, -18, -10, 8, -11, 13, -8, 13, 8, 8, 11, -18, 10, -26, 6];
  dropShadow(ctx, body, 1.5, 3);
  hull(ctx, body);
  for (const x of [-22, -12, -2]) {
    armor(ctx, [x, -9.4, x + 6, -11, x + 8.8, -5, x + 8.8, 5, x + 6, 11, x, 9.4, x + 2.4, 0], ARMOR.orange, c, 1.9, 1.1);
  }
  for (const x of [-13.2, -3.2]) neonLine(ctx, x, -4, x, 4, HOT, 1.4, 5);
  fillRR(ctx, 9, -10.5, 5.4, 21, 1.5, '#3a4659', INK, 1.2);
  for (const s of SIDES) neonDot(ctx, 11.6, s * 6.5, 1.5, NEON.red, 6);
  const drill = [14, -10.5, 20, -8.4, 27, -4.6, 35, 0, 27, 4.6, 20, 8.4, 14, 10.5];
  dropShadow(ctx, drill, 1, 2);
  hull(ctx, drill, 0x9aa4b6, 1.3);
  ctx.save();
  polyPath(ctx, drill);
  ctx.clip();
  const groove = (x: number, color: string, w: number): void => {
    ctx.beginPath();
    ctx.moveTo(x, -11);
    ctx.quadraticCurveTo(x + 6, 0, x + 1, 11);
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.stroke();
  };
  for (let k = 0; k < 5; k++) {
    groove(14 + k * 4.6, 'rgba(8,10,16,0.85)', 1.7);
    groove(15.6 + k * 4.6, css(c), 1.1);
  }
  ctx.restore();
  neonDot(ctx, 34, 0, 1.6, NEON.gold, 7);
}

/** Plow Crawler: a crawler behind a wide spiked blade. Its engine glows, open, at the back: hit it there. */
function drawPlow(ctx: Ctx, damaged: boolean, tread: number): void {
  const c = NEON.gold;
  groundShadow(ctx, -31, -20, 54, 46, 6);
  for (const s of SIDES) track(ctx, -31, s * 17 - 6.5, 46, 13, tread);
  hull(ctx, [-29, -9, -22, -13.5, 9, -13.5, 15, -8, 15, 8, 9, 13.5, -22, 13.5, -29, 9], GUNMETAL, 1.8);
  fillRR(ctx, -28, -8, 12, 16, 2, '#1c0f12', css(NEON.red), 1.2);
  for (const y of [-4.6, 0, 4.6]) neonLine(ctx, -26, y, -18, y, HOT, 1.7, 6);
  for (const s of SIDES) {
    armor(ctx, mirror([-27, 13, 8, 13, 13, 16, 9, 22.5, -24, 22.5], s), ARMOR.gold, c);
    slashes(ctx, [-12, s * 18, -7, s * 18, -2, s * 18], 2.4);
    line(ctx, 8, s * 7, 25, s * 15, INK, 7);
    line(ctx, 8, s * 7, 25, s * 15, '#6d7990', 4.4);
    line(ctx, 13, s * 9.4, 24, s * 14.4, '#d3dbe7', 1.8);
  }
  armor(ctx, [-12, -8, 4, -9, 10, -4, 10, 4, 4, 9, -12, 8], ARMOR.gold, c, 2, 1.2);
  fillPoly(ctx, [4, -5, 8, -3, 8, 3, 4, 5], '#0d1420', css(c), 1);
  neonDot(ctx, -7, 0, 2.1, NEON.red, 6);
  // blade: a shallow V, swept back at the tips
  const plow = [18, -33, 25, -34, 32, -17, 38, 0, 32, 17, 25, 34, 18, 33, 25, 16, 29, 0, 25, -16];
  dropShadow(ctx, plow, -1, 4);
  hull(ctx, plow, 0x74839c, 1.5);
  ctx.save();
  polyPath(ctx, plow);
  ctx.clip();
  for (let k = -36; k < 38; k += 12) line(ctx, 17, k, 40, k + 9, css(c, 0.85), 4);
  ctx.restore();
  for (const y of [-24, -9, 9, 24]) {
    const x = 36.5 - Math.abs(y) * 0.36;
    spike(ctx, [x - 3, y - 3.4, x + 7, y, x - 3, y + 3.4]);
  }
  ctx.save();
  glow(ctx, COLORS.ice, 8);
  ctx.beginPath();
  ctx.moveTo(25, -34);
  ctx.lineTo(32, -17);
  ctx.lineTo(38, 0);
  ctx.lineTo(32, 17);
  ctx.lineTo(25, 34);
  ctx.strokeStyle = css(COLORS.ice);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  if (damaged) torn(ctx, [-20, -14, -9, -20, -11, -13, 0, 8, 9, 6, 3, 14, 24, 18, 31, 14, 25, 25]);
}

function drawShield(ctx: Ctx): void {
  const c = COLORS.purple;
  const r = 24;
  circle(
    ctx,
    0,
    0,
    r,
    radial(ctx, 0, 0, r, [
      [0, 'rgba(167,139,250,0.02)'],
      [0.7, 'rgba(167,139,250,0.12)'],
      [1, 'rgba(200,180,255,0.45)'],
    ]),
  );
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(200,180,255,0.25)';
  ctx.lineWidth = 0.8;
  const hs = 7;
  for (let row = -4; row <= 4; row++) {
    for (let col = -4; col <= 4; col++) {
      const hx = col * hs * 1.5;
      const hy = row * hs * 1.732 + (col % 2 ? (hs * 1.732) / 2 : 0);
      ctx.beginPath();
      const pts = regularPoly(hx, hy, hs, 6);
      ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.save();
  glow(ctx, c, 8);
  circle(ctx, 0, 0, r, undefined, 'rgba(200,180,255,0.85)', 1.4);
  ctx.restore();
}

/** Dirt mound that ploughs along the road while a Burrower is underground (faces +X). */
function drawMound(ctx: Ctx): void {
  // churned earth
  ellipse(
    ctx,
    0,
    0,
    30,
    17,
    radial(ctx, 0, 0, 30, [
      [0, 'rgba(92,70,48,0.95)'],
      [0.65, 'rgba(58,44,32,0.9)'],
      [1, 'rgba(20,16,14,0)'],
    ]),
  );
  ellipse(ctx, -2, -1, 22, 11, css(0x4a3826), 'rgba(15,10,6,0.8)', 1.2);
  ellipse(ctx, -4, -3, 16, 7, css(0x5e4830));
  // broken asphalt chunks pushed up by the drill
  const chunks: [number, number, number, number][] = [
    [10, -6, 5, 0.4],
    [14, 5, 4, -0.5],
    [-8, 7, 4.5, 0.9],
    [-14, -6, 3.5, 2.1],
    [2, 9, 3, 1.4],
  ];
  for (const [x, y, r, a] of chunks) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    fillPoly(ctx, [-r, -r * 0.6, r * 0.8, -r * 0.8, r, r * 0.5, -r * 0.6, r * 0.8], css(0x1c2333), 'rgba(90,105,135,0.6)', 0.8);
    ctx.restore();
  }
  // drill glint pushing through the crest
  ctx.save();
  ctx.strokeStyle = 'rgba(10,6,2,0.85)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.lineTo(-8, -2);
  ctx.lineTo(0, 1);
  ctx.lineTo(10, -1);
  ctx.stroke();
  ctx.restore();
  neonLine(ctx, 12, -2, 20, 0, COLORS.orange, 1.6, 6);
  neonDot(ctx, 21, 0, 1.4, COLORS.gold, 6);
}
