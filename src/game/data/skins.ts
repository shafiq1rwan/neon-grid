import { SEASON_ID } from '../utils/Season';
import { storage } from '../utils/Storage';

export type SkinId = 'standard' | 'frostbitten';

export interface SkinDef {
  id: SkinId;
  name: string;
  /** Shown on the item: when it could be earned. */
  tag: string;
  /** Limited skins: earned by clearing a sector's campaign while one particular season runs. */
  limited?: {
    mapId: string;
    seasonId: string;
    /** Last day it can be earned, for the UI. */
    until: string;
  };
}

/** Reactor skins (cosmetic only). Art: rendering/ReactorRenderer.ts. */
export const SKINS: SkinDef[] = [
  { id: 'standard', name: 'Standard', tag: 'Original' },
  {
    id: 'frostbitten', name: 'Frostbitten', tag: 'Winter 2026/27',
    limited: { mapId: 'frostline', seasonId: 'winter-2026', until: '15 Feb' },
  },
];

export function skinOwned(skin: SkinDef): boolean {
  return !skin.limited || storage.data.skins.includes(skin.id);
}

/** Not owned yet, and its season is running. */
export function skinEarnable(skin: SkinDef): boolean {
  return !skinOwned(skin) && skin.limited?.seasonId === SEASON_ID;
}

/** Skins worth showing: the ones owned, and the ones that can still be earned. */
export function visibleSkins(): SkinDef[] {
  return SKINS.filter((s) => skinOwned(s) || skinEarnable(s));
}

/** The skin a win on this map would give right now, if any. */
export function skinRewardFor(mapId: string): SkinDef | undefined {
  return SKINS.find((s) => s.limited?.mapId === mapId && skinEarnable(s));
}

export function equippedSkin(): SkinDef {
  return SKINS.find((s) => s.id === storage.data.reactorSkin && skinOwned(s)) ?? SKINS[0];
}

/** Adds the skin to the collection and puts it on straight away. */
export function earnSkin(skin: SkinDef): void {
  if (skinOwned(skin)) return;
  storage.update({ skins: [...storage.data.skins, skin.id], reactorSkin: skin.id });
}
