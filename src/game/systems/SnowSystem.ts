import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { FLAKE_FRAMES, FLAKE_KEY } from '../rendering/WinterRenderer';

interface Flake {
  bob: Phaser.GameObjects.Bob;
  /** Position from the view's top-left corner, before the sideways sway. */
  x: number;
  y: number;
  fall: number;
  drift: number;
  sway: number;
  phase: number;
  rate: number;
}

/** Flakes per layer on a 1280×720 view: far, mid, near. */
const COUNTS = [60, 34, 12];
const FALL = [34, 58, 96];
const ALPHA = [0.6, 0.8, 0.65];
const MARGIN = 16;

/**
 * Falling snow (cosmetic). One Blitter holds every flake, so the whole effect
 * is a single batch with a fixed number of bobs and no per-frame allocation.
 * It destroys itself with the scene.
 */
export class Snowfall {
  private readonly flakes: Flake[] = [];

  constructor(private readonly scene: Phaser.Scene, depth = 0) {
    const blitter = scene.add.blitter(0, 0, FLAKE_KEY).setDepth(depth);
    const { width, height } = scene.scale;
    // wider or taller views get the same density
    const density = Math.min(1.8, (width * height) / (GAME_WIDTH * GAME_HEIGHT));
    COUNTS.forEach((count, layer) => {
      for (let i = 0; i < Math.round(count * density); i++) {
        const speed = 0.8 + Math.random() * 0.4;
        const bob = blitter.create(0, 0, FLAKE_FRAMES[layer]);
        bob.setAlpha(ALPHA[layer] * (0.7 + Math.random() * 0.3));
        this.flakes.push({
          bob,
          x: Math.random() * width,
          y: Math.random() * height,
          fall: FALL[layer] * speed,
          drift: -FALL[layer] * 0.32 * speed,
          sway: 4 + layer * 4,
          phase: Math.random() * Math.PI * 2,
          rate: 0.5 + Math.random() * 0.8,
        });
      }
    });
    this.update(0);
  }

  update(dt: number): void {
    const { width, height } = this.scene.scale;
    const left = (GAME_WIDTH - width) / 2 - 8;
    const top = (GAME_HEIGHT - height) / 2 - 8;
    const spanX = width + MARGIN * 2;
    const spanY = height + MARGIN * 2;
    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i];
      f.x += f.drift * dt;
      f.y += f.fall * dt;
      f.phase += f.rate * dt;
      // wrap round the view; the modulo also pulls strays back in after a resize
      if (f.x < -MARGIN || f.x > width + MARGIN) f.x = ((((f.x + MARGIN) % spanX) + spanX) % spanX) - MARGIN;
      if (f.y > height + MARGIN) f.y = ((f.y + MARGIN) % spanY) - MARGIN;
      f.bob.x = left + f.x + Math.sin(f.phase) * f.sway;
      f.bob.y = top + f.y;
    }
  }
}

/** Snow for menu-type scenes, which have no world clock of their own. */
export function addMenuSnow(scene: Phaser.Scene, depth = 0): void {
  const snow = new Snowfall(scene, depth);
  const tick = (_time: number, delta: number) => snow.update(Math.min(delta, 50) / 1000);
  scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, tick));
}
