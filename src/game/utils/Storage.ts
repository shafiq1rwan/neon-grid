import { endlessStarsFor } from '../data/endless';
import type { SaveStore } from '../platform/Platform';

/**
 * Settings and progress persisted in LocalStorage, or in the portal's store once
 * attached with usePortalStore() (fails silently when unavailable).
 */
export interface SaveData {
  muted: boolean;
  tutorialDone: boolean;
  /** The "Tap to hack!" hint has been completed. */
  hackTipDone: boolean;
  /** The Flame Tower's unlock card has been shown (Frostline shipped before the tower did). */
  flameSeen: boolean;
  bestStars: number;
  bestWave: number;
  wins: number;
  plays: number;
  /** Best star rating per campaign sector (0 = not cleared). */
  mapStars: number[];
  /** Workshop upgrades bought with stars: perk id → level. */
  perks: Record<string, number>;
  /** Completed sector challenges (ids from data/challenges.ts); each is worth a star. */
  challenges: string[];
  /** Endless mode: best wave reached per map (index = sector). */
  endlessBest: number[];
  /** Reactor skins earned (ids from data/skins.ts; the standard one is not listed). */
  skins: string[];
  /** Reactor skin in use. */
  reactorSkin: string;
}

// Kept through both renames ("Neon Wasteland", then "Neon Grid"): changing it would wipe players' saves.
const KEY = 'neon-wasteland-defense:v1';

const DEFAULTS: SaveData = {
  muted: false,
  tutorialDone: false,
  hackTipDone: false,
  flameSeen: false,
  bestStars: 0,
  bestWave: 0,
  wins: 0,
  plays: 0,
  mapStars: [],
  perks: {},
  challenges: [],
  endlessBest: [],
  skins: [],
  reactorSkin: 'standard',
};

class Storage {
  readonly data: SaveData;
  /** Set by usePortalStore(); saves go to localStorage while null. */
  private store: SaveStore | null = null;

  constructor() {
    this.data = { ...DEFAULTS };
    this.load(readLocal());
  }

  /**
   * Save through the portal instead of localStorage (CrazyGames Data module,
   * required for Full Launch). Call before any scene reads progress. A returning
   * player's local save is copied into an empty portal store once.
   */
  usePortalStore(store: SaveStore): void {
    try {
      let raw = store.getItem(KEY);
      if (raw === null) {
        raw = readLocal();
        if (raw !== null) store.setItem(KEY, raw);
      }
      this.store = store;
      Object.assign(this.data, DEFAULTS);
      this.load(raw);
    } catch {
      // portal store unavailable (e.g. Progress Save disabled): keep localStorage
    }
  }

  private load(raw: string | null): void {
    try {
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SaveData>;
        for (const k of Object.keys(DEFAULTS) as (keyof SaveData)[]) {
          if (typeof parsed[k] === typeof DEFAULTS[k]) (this.data as unknown as Record<string, unknown>)[k] = parsed[k];
        }
        if (!Array.isArray(this.data.mapStars)) this.data.mapStars = [];
        if (!Array.isArray(this.data.challenges)) this.data.challenges = [];
        if (!Array.isArray(this.data.endlessBest)) this.data.endlessBest = [];
        this.data.endlessBest = this.data.endlessBest.map((n) => (typeof n === 'number' ? n : 0));
        this.data.challenges = this.data.challenges.filter((c) => typeof c === 'string');
        this.data.skins = Array.isArray(this.data.skins) ? this.data.skins.filter((s) => typeof s === 'string') : [];
        const perks = this.data.perks as unknown;
        if (!perks || typeof perks !== 'object' || Array.isArray(perks)) this.data.perks = {};
        this.data.mapStars = this.data.mapStars.map((n) => (typeof n === 'number' ? n : 0));
        // Saves from before the campaign: a win means sector 1 was cleared.
        if (this.data.mapStars.length === 0 && this.data.bestStars > 0) this.data.mapStars = [this.data.bestStars];
      }
    } catch {
      // unreadable save: keep defaults
    }
  }

  starsFor(mapIndex: number): number {
    return this.data.mapStars[mapIndex] ?? 0;
  }

  /** A sector is playable once the previous one has been cleared. */
  isUnlocked(mapIndex: number): boolean {
    return mapIndex === 0 || this.starsFor(mapIndex - 1) > 0;
  }

  recordStars(mapIndex: number, stars: number): void {
    const list = [...this.data.mapStars];
    while (list.length <= mapIndex) list.push(0);
    list[mapIndex] = Math.max(list[mapIndex], stars);
    this.update({ mapStars: list });
  }

  get totalStars(): number {
    return this.data.mapStars.reduce((a, b) => a + b, 0);
  }

  /** Stars from sector ratings, completed challenges and Endless milestones (the Workshop currency). */
  get earnedStars(): number {
    return this.totalStars + this.data.challenges.length + this.endlessStars;
  }

  /** Endless mode unlocks once Sector 1 is cleared. */
  get endlessUnlocked(): boolean {
    return this.starsFor(0) > 0;
  }

  endlessBestFor(mapIndex: number): number {
    return this.data.endlessBest[mapIndex] ?? 0;
  }

  /** Best wave over every map. */
  get endlessTop(): number {
    return this.data.endlessBest.reduce((a, b) => Math.max(a, b), 0);
  }

  /** One star per Endless milestone reached by the best run on any map. */
  get endlessStars(): number {
    return endlessStarsFor(this.endlessTop);
  }

  /** Returns true when this is a new best for the map. */
  recordEndless(mapIndex: number, wave: number): boolean {
    if (wave <= this.endlessBestFor(mapIndex)) return false;
    const list = [...this.data.endlessBest];
    while (list.length <= mapIndex) list.push(0);
    list[mapIndex] = wave;
    this.update({ endlessBest: list });
    return true;
  }

  hasChallenge(id: string): boolean {
    return this.data.challenges.includes(id);
  }

  completeChallenge(id: string): void {
    if (this.hasChallenge(id)) return;
    this.update({ challenges: [...this.data.challenges, id] });
  }

  perkLevel(id: string): number {
    const n = this.data.perks[id];
    return typeof n === 'number' && n > 0 ? Math.floor(n) : 0;
  }

  setPerkLevel(id: string, level: number): void {
    this.update({ perks: { ...this.data.perks, [id]: level } });
  }

  update(patch: Partial<SaveData>): void {
    Object.assign(this.data, patch);
    try {
      const json = JSON.stringify(this.data);
      if (this.store) this.store.setItem(KEY, json);
      else window.localStorage.setItem(KEY, json);
    } catch {
      // ignore quota / privacy errors
    }
  }
}

function readLocal(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export const storage = new Storage();
