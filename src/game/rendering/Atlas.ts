import Phaser from 'phaser';
import { FONT } from '../config';
import { bakeTexture, packedKeys } from './CanvasKit';

/*
 * On phones Phaser draws with one texture per batch, so every change of texture
 * is another draw call: a crowded road once took 280 of them per frame. All the
 * battle art is therefore packed into one atlas after baking. Every texture
 * keeps its own key, so game code doesn't notice: only the pixels move.
 */

const ATLAS_KEY = 'battle_atlas';
const ATLAS_W = 2048;
/** Empty pixels between neighbours, so smoothing never picks up the next picture. */
const GAP = 2;

/** Move the pixels of `keys` into one shared texture. Call once, after everything is baked. */
export function packTextures(scene: Phaser.Scene, keys: readonly string[]): void {
  const items = keys.map((key) => {
    const texture = scene.textures.get(key);
    const { width, height } = texture.source[0];
    return { key, texture, width, height, x: 0, y: 0 };
  });
  // shelves of similar height waste little space
  items.sort((a, b) => b.height - a.height || b.width - a.width);
  let x = GAP;
  let y = GAP;
  let shelf = 0;
  for (const it of items) {
    if (x + it.width + GAP > ATLAS_W) {
      x = GAP;
      y += shelf + GAP;
      shelf = 0;
    }
    it.x = x;
    it.y = y;
    x += it.width + GAP;
    shelf = Math.max(shelf, it.height);
  }
  const height = y + shelf + GAP;
  // every phone that runs WebGL takes 4096 px; if the art ever outgrows that, keep separate textures
  if (height > 4096) return;
  const atlas = scene.textures.createCanvas(ATLAS_KEY, ATLAS_W, height);
  if (!atlas) return;
  const ctx = atlas.getContext();
  for (const it of items) ctx.drawImage(it.texture.source[0].image as HTMLCanvasElement, it.x, it.y);
  atlas.refresh();
  const shared = atlas.source[0];
  for (const it of items) {
    it.texture.source[0].destroy();
    it.texture.source[0] = shared;
    for (const frame of Object.values(it.texture.frames) as Phaser.Textures.Frame[]) {
      frame.source = shared;
      frame.setSize(frame.cutWidth, frame.cutHeight, frame.cutX + it.x, frame.cutY + it.y);
    }
    packedKeys.add(it.key);
  }
}

/* ------------------------------------------------------------------ */
/* Bitmap fonts                                                        */
/* ------------------------------------------------------------------ */

/** Fonts for text that changes during a fight. A normal Text redraws and re-uploads its picture on every change. */
export const FONT_POPUP = 'font_popup';
export const FONT_COMBO = 'font_combo';
export const FONT_COUNTER = 'font_counter';

interface FontSpec {
  key: string;
  size: number;
  /** Width of the dark outline, 0 for none. */
  stroke: number;
  chars: string;
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
const FONTS: readonly FontSpec[] = [
  { key: FONT_POPUP, size: 17, stroke: 4, chars: `${DIGITS}+-!?. ${LETTERS}${LETTERS.toLowerCase()}` },
  { key: FONT_COMBO, size: 30, stroke: 6, chars: `${DIGITS}x! COMB` },
  { key: FONT_COUNTER, size: 25, stroke: 0, chars: DIGITS },
];

interface Glyph {
  code: number;
  x: number;
  y: number;
  width: number;
  advance: number;
}

const sheets = new Map<string, { spec: FontSpec; glyphs: Glyph[]; line: number; pad: number }>();

/** Draw every font in white (tint it to any colour). Returns the texture keys. */
export function bakeFonts(scene: Phaser.Scene): string[] {
  const probe = document.createElement('canvas').getContext('2d')!;
  for (const spec of FONTS) {
    const style = `bold ${spec.size}px ${FONT}`;
    probe.font = style;
    const pad = Math.ceil(spec.stroke / 2) + 1;
    const line = Math.ceil(spec.size * 1.3) + pad * 2;
    const width = 512;
    const glyphs: Glyph[] = [];
    let x = 0;
    let y = 0;
    for (const ch of new Set(spec.chars)) {
      const advance = probe.measureText(ch).width;
      const w = Math.ceil(advance) + pad * 2;
      if (x + w > width) {
        x = 0;
        y += line;
      }
      glyphs.push({ code: ch.charCodeAt(0), x, y, width: w, advance });
      x += w + 1;
    }
    bakeTexture(scene, spec.key, width, y + line, (ctx) => {
      ctx.font = style;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#05080f';
      ctx.lineWidth = spec.stroke;
      for (const g of glyphs) {
        const ch = String.fromCharCode(g.code);
        if (spec.stroke) ctx.strokeText(ch, g.x + pad, g.y + line / 2);
        ctx.fillText(ch, g.x + pad, g.y + line / 2);
      }
    });
    sheets.set(spec.key, { spec, glyphs, line, pad });
  }
  return FONTS.map((f) => f.key);
}

/** Tell Phaser where each letter is. Call after `packTextures`. */
export function registerFonts(scene: Phaser.Scene): void {
  for (const [key, { spec, glyphs, line, pad }] of sheets) {
    const frame = scene.textures.getFrame(key);
    const { width: tw, height: th } = frame.source;
    const chars: Record<number, unknown> = {};
    for (const g of glyphs) {
      const left = frame.cutX + g.x;
      const top = frame.cutY + g.y;
      chars[g.code] = {
        x: g.x, y: g.y, width: g.width, height: line,
        centerX: Math.floor(g.width / 2), centerY: Math.floor(line / 2),
        xOffset: -pad, yOffset: 0, xAdvance: g.advance, data: {}, kerning: {},
        u0: left / tw, v0: top / th, u1: (left + g.width) / tw, v1: (top + line) / th,
      };
    }
    scene.cache.bitmapFont.add(key, {
      data: { font: key, size: spec.size, lineHeight: line, chars },
      texture: key,
      frame: null,
    });
  }
}
