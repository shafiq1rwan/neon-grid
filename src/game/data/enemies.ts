import { COLORS } from '../config';

export type EnemyType =
  | 'drone'
  | 'runner'
  | 'juggernaut'
  | 'specter'
  | 'spawner'
  | 'mini'
  | 'titan'
  | 'medic'
  | 'burrower'
  | 'plow'
  | 'walker';

/** Heavy tracked machines: tread animation, exhaust, battle damage, and a dearer hack. */
export const TANK_TYPES = ['juggernaut', 'titan', 'plow'] as const;
export type TankType = (typeof TANK_TYPES)[number];

export function isTank(type: EnemyType): type is TankType {
  return type === 'juggernaut' || type === 'titan' || type === 'plow';
}

export interface EnemyDef {
  type: EnemyType;
  name: string;
  /** One-line hint shown when the enemy is first introduced. */
  tip: string;
  hp: number;
  /** Energy shield absorbed before health. */
  shield: number;
  /** Flat damage reduction per hit (non-piercing attacks). */
  armor: number;
  /** Pixels per second along the road. */
  speed: number;
  reward: number;
  /** Reactor damage when the enemy escapes. */
  leakDamage: number;
  /** Collision / visual radius. */
  radius: number;
  color: number;
  /** Fraction of frost slow ignored (bosses shrug off some of it). */
  slowResist?: number;
  spawn?: { type: EnemyType; count: number; interval: number };
  /**
   * Repair pulse: every `interval` s, each damaged machine within `radius` px gets
   * back `fraction` of its max HP, capped at `cap` × this machine's HP scale (so
   * bosses heal less). Never itself, hacked or burrowed machines.
   */
  heal?: { fraction: number; cap: number; interval: number; radius: number };
  /**
   * Burrowing: after `surface` s above ground it digs in and travels `distance` px
   * of road underground, where nothing can target, damage, slow or hack it.
   */
  burrow?: { surface: number; distance: number };
  /**
   * Front plow: bolts, shells and Tesla arcs that arrive within `arc` radians of
   * its heading deal only `through` of their damage. Blasts, beams, frost and
   * hacks are not blocked.
   */
  plow?: { through: number; arc: number };
  /** Bosses can't be hacked, and get a health bar at the top of the screen. */
  boss?: boolean;
  /**
   * Armour plates that break off at even steps of its health. Each pays
   * `credits` and stops it for `stagger` s; without plates it moves `rush` × faster.
   */
  plates?: { count: number; credits: number; stagger: number; rush: number };
}

export const ENEMIES: Record<EnemyType, EnemyDef> = {
  drone: {
    type: 'drone',
    name: 'Corrupted Drone',
    tip: 'Any tower can stop it.',
    hp: 60,
    shield: 0,
    armor: 0,
    speed: 64,
    reward: 5,
    leakDamage: 1,
    radius: 11,
    color: COLORS.red,
  },
  runner: {
    type: 'runner',
    name: 'Rift Runner',
    tip: 'Fast and fragile. Use Pulse towers.',
    hp: 44,
    shield: 0,
    armor: 0,
    speed: 128,
    reward: 7,
    leakDamage: 1,
    radius: 9,
    color: COLORS.teal,
  },
  juggernaut: {
    type: 'juggernaut',
    name: 'Wasteland Juggernaut',
    tip: 'Armored. Use Cannons or Lasers.',
    hp: 560,
    shield: 0,
    armor: 5,
    speed: 34,
    reward: 30,
    leakDamage: 3,
    radius: 20,
    color: COLORS.orange,
    slowResist: 0.25,
  },
  specter: {
    type: 'specter',
    name: 'Shielded Specter',
    tip: 'Tesla deals double damage to shields.',
    hp: 120,
    shield: 130,
    armor: 0,
    speed: 58,
    reward: 18,
    leakDamage: 2,
    radius: 14,
    color: COLORS.purple,
  },
  spawner: {
    type: 'spawner',
    name: 'Swarm Spawner',
    tip: 'Spawns swarmlings. Take it down early.',
    hp: 540,
    shield: 0,
    armor: 2,
    speed: 38,
    reward: 36,
    leakDamage: 3,
    radius: 19,
    color: COLORS.red,
    spawn: { type: 'mini', count: 2, interval: 4.5 },
  },
  mini: {
    type: 'mini',
    name: 'Swarmling',
    tip: '',
    hp: 22,
    shield: 0,
    armor: 0,
    speed: 82,
    reward: 2,
    leakDamage: 1,
    radius: 7,
    color: COLORS.red,
  },
  titan: {
    type: 'titan',
    name: 'Titan War Machine',
    tip: 'Heavy armor. Focus Cannons and Lasers.',
    hp: 2600,
    shield: 0,
    armor: 8,
    speed: 22,
    reward: 220,
    leakDamage: 10,
    radius: 32,
    color: COLORS.red,
    slowResist: 0.5,
    boss: true,
  },
  medic: {
    type: 'medic',
    name: 'Repair Drone',
    tip: 'Heals allies. Hack it or use splash.',
    hp: 150,
    shield: 0,
    armor: 0,
    speed: 42,
    reward: 20,
    leakDamage: 2,
    radius: 13,
    color: COLORS.green,
    heal: { fraction: 0.15, cap: 40, interval: 3, radius: 105 },
  },
  burrower: {
    type: 'burrower',
    name: 'Burrower',
    tip: 'Untargetable underground. Hit it on the surface.',
    hp: 200,
    shield: 0,
    armor: 3,
    speed: 52,
    reward: 18,
    leakDamage: 2,
    radius: 15,
    color: COLORS.orange,
    burrow: { surface: 4, distance: 150 },
  },
  plow: {
    type: 'plow',
    name: 'Plow Crawler',
    tip: 'Blocks shots from the front. Use splash, lasers or hit its back.',
    hp: 480,
    shield: 0,
    armor: 0,
    speed: 38,
    reward: 30,
    leakDamage: 3,
    radius: 20,
    color: COLORS.gold,
    slowResist: 0.25,
    plow: { through: 0.3, arc: Math.PI / 3 },
  },
  walker: {
    type: 'walker',
    name: 'Rail Walker',
    tip: 'Break off its armor for credits. Too strong to hack.',
    hp: 700,
    shield: 0,
    armor: 2,
    speed: 30,
    reward: 50,
    leakDamage: 4,
    radius: 28,
    color: COLORS.red,
    slowResist: 0.4,
    boss: true,
    plates: { count: 3, credits: 15, stagger: 0.6, rush: 1.5 },
  },
};
