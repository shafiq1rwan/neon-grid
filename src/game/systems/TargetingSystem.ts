import type { Enemy } from '../entities/Enemy';

/** Which machine in range a tower aims at; the player picks it per tower. */
export type TargetMode = 'first' | 'strongest' | 'closest';
export const TARGET_MODES: readonly TargetMode[] = ['first', 'strongest', 'closest'];

/**
 * Stateless target queries. Hacked and burrowed machines are never returned.
 * Squared distances only; no allocations except the reusable chain buffer.
 */
export const Targeting = {
  /** Enemy furthest along the path within range (default "first" priority). */
  first(enemies: readonly Enemy[], x: number, y: number, range: number): Enemy | null {
    const r2 = range * range;
    let best: Enemy | null = null;
    let bestDist = -1;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive || e.hacked || e.burrowed) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const pad = e.def.radius;
      if (dx * dx + dy * dy > r2 + pad * pad + 2 * range * pad) continue;
      if (e.dist > bestDist) {
        bestDist = e.dist;
        best = e;
      }
    }
    return best;
  },

  /**
   * The machine a tower with this setting aims at. "Strongest" goes by full
   * health and shield, not what is left, so towers finish a machine instead of
   * switching away as soon as it is hurt. Ties go to the one furthest along.
   */
  pick(mode: TargetMode, enemies: readonly Enemy[], x: number, y: number, range: number): Enemy | null {
    if (mode === 'first') return Targeting.first(enemies, x, y, range);
    let best: Enemy | null = null;
    let bestScore = -Infinity;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!Targeting.inRange(e, x, y, range)) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const score = mode === 'strongest' ? e.maxHp + e.maxShield : -(dx * dx + dy * dy);
      if (score > bestScore || (score === bestScore && best && e.dist > best.dist)) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  },

  inRange(e: Enemy, x: number, y: number, range: number): boolean {
    if (!e.alive || e.hacked || e.burrowed) return false;
    const dx = e.x - x;
    const dy = e.y - y;
    const r = range + e.def.radius;
    return dx * dx + dy * dy <= r * r;
  },

  /** Nearest living enemy to (x, y) within `range` that is not in `exclude`. */
  nearest(
    enemies: readonly Enemy[],
    x: number,
    y: number,
    range: number,
    exclude: readonly Enemy[],
  ): Enemy | null {
    const r2 = range * range;
    let best: Enemy | null = null;
    let bestD = r2;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive || e.hacked || e.burrowed || exclude.includes(e)) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const d = dx * dx + dy * dy;
      if (d <= bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  },

  /** Collect enemies inside a cone from (x, y) towards `aim` into `out` (cleared first). */
  cone(enemies: readonly Enemy[], x: number, y: number, aim: number, range: number, halfAngle: number, out: Enemy[]): Enemy[] {
    out.length = 0;
    const c = Math.cos(aim);
    const s = Math.sin(aim);
    const slope = Math.tan(halfAngle);
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive || e.hacked || e.burrowed) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const r = range + e.def.radius;
      if (dx * dx + dy * dy > r * r) continue;
      const ahead = dx * c + dy * s;
      if (ahead > 0 && Math.abs(dy * c - dx * s) <= ahead * slope + e.def.radius * 0.8) out.push(e);
    }
    return out;
  },

  /** Collect enemies within a radius into `out` (cleared first). */
  within(enemies: readonly Enemy[], x: number, y: number, radius: number, out: Enemy[]): Enemy[] {
    out.length = 0;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive || e.hacked || e.burrowed) continue;
      const r = radius + e.def.radius * 0.5;
      const dx = e.x - x;
      const dy = e.y - y;
      if (dx * dx + dy * dy <= r * r) out.push(e);
    }
    return out;
  },
};
