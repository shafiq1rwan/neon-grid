import type Phaser from 'phaser';
import { COLORS, css } from '../config';
import { bakeTexture, glow, noGlow } from '../rendering/CanvasKit';

/** The icon is baked at this resolution: show it with setScale(1 / AD_ICON_RES). */
export const AD_ICON_RES = 2;

/**
 * Neon "watch a video" clapperboard (baked once) for every rewarded-ad button.
 * Poki and CrazyGames want rewarded buttons to show a video icon.
 */
export function adIcon(scene: Phaser.Scene): string {
  const key = 'ui_ad_video';
  if (!scene.textures.exists(key)) {
    bakeTexture(scene, key, 40 * AD_ICON_RES, 36 * AD_ICON_RES, (ctx) => {
      ctx.scale(AD_ICON_RES, AD_ICON_RES);
      ctx.lineJoin = 'round';
      const gold = css(COLORS.gold);
      glow(ctx, COLORS.gold, 6);
      // board
      ctx.fillStyle = '#1a2338';
      ctx.strokeStyle = gold;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(5, 13, 30, 19, 3);
      ctx.fill();
      ctx.stroke();
      // clapper with stripes
      ctx.beginPath();
      ctx.moveTo(5, 11);
      ctx.lineTo(33, 4);
      ctx.lineTo(34.5, 9.5);
      ctx.lineTo(6.5, 16);
      ctx.closePath();
      ctx.fillStyle = gold;
      ctx.fill();
      noGlow(ctx);
      ctx.fillStyle = '#1a2338';
      for (let i = 0; i < 3; i++) {
        const sx = 11 + i * 7.5;
        ctx.beginPath();
        ctx.moveTo(sx, 10.2 - i * 1.85);
        ctx.lineTo(sx + 3.5, 9.3 - i * 1.85);
        ctx.lineTo(sx + 1.5, 13.6 - i * 1.85);
        ctx.lineTo(sx - 2, 14.5 - i * 1.85);
        ctx.closePath();
        ctx.fill();
      }
      // play triangle
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(17, 17.5);
      ctx.lineTo(25.5, 22.5);
      ctx.lineTo(17, 27.5);
      ctx.closePath();
      ctx.fill();
    });
  }
  return key;
}
