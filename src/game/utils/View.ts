import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';

/**
 * The game uses Phaser's EXPAND scale mode: the 1280×720 battlefield is always
 * fully visible and the visible area grows sideways (wide phones) or
 * vertically (tablets) to fill the screen. Every camera is centred on the
 * battlefield, so world coordinates stay 0..1280 × 0..720 and edge-anchored UI
 * uses the bounds below. The battle camera also zooms out a little, to sit
 * above the tower bar (`fitField`).
 */
export interface ViewBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

export function viewBounds(scene: Phaser.Scene): ViewBounds {
  const width = scene.scale.width;
  const height = scene.scale.height;
  const left = (GAME_WIDTH - width) / 2;
  const top = (GAME_HEIGHT - height) / 2;
  return { left, top, right: left + width, bottom: top + height, width, height };
}

/** Height of the tower bar at the bottom of the battle screen. */
export const TOWER_BAR_H = 90;

/** Battlefield rows that must stay visible (world y). */
export interface FieldExtent {
  roadTop: number;
  platformTop: number;
  bottom: number;
}

/** How the battle camera shows the map: zoom, and the world y at the middle of its viewport. */
export interface FieldFrame {
  zoom: number;
  centerY: number;
  /** Height of the camera's viewport: the screen without the tower bar. */
  height: number;
}

/** Roads keep this distance from the top of the screen, clear of the stats and hack panels. */
const ROAD_CLEAR = 126;
/** Platforms may sit higher: none of them is under a panel. */
const PLATFORM_CLEAR = 64;

/**
 * Fit a map above the tower bar, as large as possible. Maps have spare room at
 * the top, so most of the bar's height comes from there instead of from zoom.
 */
export function fitField(extent: FieldExtent, view: ViewBounds): FieldFrame {
  const height = view.height - TOWER_BAR_H;
  const zoom = Math.min(
    1,
    (height - Math.min(extent.roadTop, ROAD_CLEAR)) / (extent.bottom - extent.roadTop),
    (height - PLATFORM_CLEAR) / (extent.bottom - extent.platformTop),
  );
  const visible = height / zoom;
  // tall screens (tablets) show the whole field: centre it
  return { zoom, height, centerY: visible >= GAME_HEIGHT ? GAME_HEIGHT / 2 : extent.bottom - visible / 2 };
}

/** World rectangle the scene's main camera shows, zoom included. */
export function visibleWorld(scene: Phaser.Scene): ViewBounds {
  const cam = scene.cameras.main;
  const width = cam.width / cam.zoom;
  const height = cam.height / cam.zoom;
  const left = cam.scrollX + (cam.width - width) / 2;
  const top = cam.scrollY + (cam.height - height) / 2;
  return { left, top, right: left + width, bottom: top + height, width, height };
}

/** Centre the main camera on the battlefield (or on `frame`) and keep it so on resize. */
export function centerCamera(
  scene: Phaser.Scene,
  onResize?: (view: ViewBounds) => void,
  frame?: (view: ViewBounds) => FieldFrame,
): void {
  const cam = scene.cameras.main;
  const apply = () => {
    const view = viewBounds(scene);
    const f = frame?.(view);
    cam.setSize(scene.scale.width, f?.height ?? scene.scale.height).setZoom(f?.zoom ?? 1);
    cam.centerOn(GAME_WIDTH / 2, f?.centerY ?? GAME_HEIGHT / 2);
    onResize?.(view);
  };
  apply();
  scene.scale.on(Phaser.Scale.Events.RESIZE, apply);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, apply));
}
