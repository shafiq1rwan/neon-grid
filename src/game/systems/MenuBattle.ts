import type Phaser from 'phaser';
import { DEPTH } from '../config';
import type { MapDef } from '../data/maps';
import type { EnemyType } from '../data/enemies';
import type { TowerType } from '../data/towers';
import { equippedSkin } from '../data/skins';
import { sfx } from '../audio/SoundSystem';
import { Effects } from '../rendering/EffectsRenderer';
import { addReactorPreview } from '../rendering/ReactorRenderer';
import { PathData } from '../utils/MathUtils';
import { EnemySystem } from './EnemySystem';
import { ProjectileSystem } from './ProjectileSystem';
import { TowerSystem } from './TowerSystem';

/** Towers on Sector 1's right-hand platforms, clear of the menu's text: platform, type, level. */
const LINEUP: [number, TowerType, number][] = [
  [4, 'pulse', 3], [5, 'laser', 2], [6, 'missile', 3], [7, 'flame', 2], [8, 'tesla', 3], [9, 'cryo', 3],
];
/** Machines that keep coming, in this order. Nothing that calls for a boss bar. */
const MARCH: EnemyType[] = [
  'drone', 'drone', 'runner', 'juggernaut', 'drone', 'specter', 'runner', 'drone', 'spawner', 'runner', 'juggernaut', 'drone',
];
const SPAWN_EVERY = 1.5;
const MAX_MACHINES = 14;
/** Machines start here along the road, in the dark behind the menu's text. */
const ENTRY = 860;
/** Spacing of the machines already on the road when the menu opens. */
const HEAD_START = 185;
/** Tough enough to be shot at by several towers before they fall. */
const TOUGHNESS = 4;
/** The big ones have plenty of health already. */
const BIG_TOUGHNESS = 1.6;

/**
 * The fight behind the main menu: the real towers, machines and effects, with
 * no waves, credits or sound. It never shakes the camera, so the buttons stay still.
 */
export class MenuBattle {
  private readonly effects: Effects;
  private readonly enemies: EnemySystem;
  private readonly projectiles: ProjectileSystem;
  private readonly towers: TowerSystem;
  private next = 0;
  private timer = SPAWN_EVERY;

  constructor(private readonly scene: Phaser.Scene, map: MapDef) {
    const road = new PathData(map.paths[0], map.cornerRadius);
    addReactorPreview(scene, map.reactor.x, map.reactor.y, equippedSkin().id).setDepth(DEPTH.REACTOR);
    this.effects = new Effects(scene);
    this.enemies = new EnemySystem(scene, [road], map.roadWidth, this.effects, {
      onKilled: () => undefined,
      onPlate: () => undefined,
      // whatever gets through just fizzles out at the reactor
      onEscaped: (e) => this.effects.burst(e.x, e.y, e.def.color, 10),
    });
    this.projectiles = new ProjectileSystem(scene, this.enemies, this.effects);
    this.towers = new TowerSystem(scene, map.platforms, this.enemies, this.projectiles, this.effects);
    for (const [platform, type, level] of LINEUP) this.towers.place(platform, type).setLevel(level);
    for (let i = 7; i >= 0; i--) this.spawn(ENTRY + i * HEAD_START);
  }

  update(delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    sfx.quiet = true;
    this.effects.watchLoad(delta / 1000);
    this.effects.beginFrame(dt);
    this.timer -= dt;
    if (this.timer <= 0 && this.enemies.count < MAX_MACHINES) {
      this.timer = SPAWN_EVERY;
      this.spawn(ENTRY);
    }
    this.enemies.update(dt);
    this.towers.update(dt);
    this.projectiles.update(dt);
    sfx.quiet = false;
    this.scene.cameras.main.shakeEffect.reset();
  }

  private spawn(dist: number): void {
    const type = MARCH[this.next++ % MARCH.length];
    this.enemies.spawn(type, type === 'juggernaut' || type === 'spawner' ? BIG_TOUGHNESS : TOUGHNESS, 0, dist);
  }
}
