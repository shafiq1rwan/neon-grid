import Phaser from 'phaser';
import { COLORS, GAME_HEIGHT, GAME_WIDTH, SCENES } from '../config';
import { MAPS } from '../data/maps';
import { platform } from '../platform';
import { bakeFonts, packTextures, registerFonts } from '../rendering/Atlas';
import { generateCrateTextures } from '../rendering/CrateRenderer';
import { generateEffectTextures } from '../rendering/EffectsRenderer';
import { generateEnemyTextures } from '../rendering/EnemyRenderer';
import { ensureMapBackground, generateSharedEnvironment } from '../rendering/EnvironmentRenderer';
import { generateTowerTextures } from '../rendering/TowerRenderer';
import { PathData } from '../utils/MathUtils';
import { storage } from '../utils/Storage';
import { centerCamera } from '../utils/View';
import { text } from '../ui/widgets';

/**
 * There are no image assets to download: all art is generated procedurally
 * into cached textures here, which keeps the build tiny and loading fast.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.boot);
  }

  create(): void {
    this.cameras.main.setBackgroundColor(COLORS.bg);
    centerCamera(this);
    const label = text(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 'INITIALISING DEFENSE GRID…', 20, COLORS.cyan).setOrigin(0.5);
    this.tweens.add({ targets: label, alpha: 0.4, duration: 400, yoyo: true, repeat: -1 });

    // Let the loading label render before the (synchronous) texture bake.
    this.time.delayedCall(30, () => {
      const first = MAPS[0];
      const before = new Set(this.textures.getTextureKeys());
      generateEffectTextures(this);
      generateTowerTextures(this);
      generateEnemyTextures(this);
      generateCrateTextures(this);
      generateSharedEnvironment(this);
      bakeFonts(this);
      // everything drawn during a fight shares one texture; menu icons and the vignette stay separate
      const packed = this.textures.getTextureKeys().filter((k) => !before.has(k) && !k.endsWith('_icon') && k !== 'vignette' && this.textures.get(k).source[0].width <= 512);
      packTextures(this, packed);
      registerFonts(this);
      // Only sector 1 is baked up front (menu + first game); later sectors bake on demand.
      ensureMapBackground(this, first, first.paths.map((lane) => new PathData(lane, first.cornerRadius)));
      platform.gameLoadingFinished();
      // First-time players skip the menu and start playing as soon as loading
      // ends (CrazyGames Full Launch request); returning players get the menu.
      if (storage.data.plays === 0) this.scene.start(SCENES.game, { mapIndex: 0 });
      else this.scene.start(SCENES.menu);
    });
  }
}
