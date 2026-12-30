/**
 * Which seasonal look is active. Decided once at load from the player's local
 * date, so the art baked at boot and everything drawn later always agree.
 */
export type Season = 'none' | 'winter';

/** Winter runs from 1 December to 15 February, both included. */
export function seasonOn(date: Date): Season {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return month === 12 || month === 1 || (month === 2 && day <= 15) ? 'winter' : 'none';
}

/** Dev builds only: `?season=winter` or `?season=none` forces a look on any date. */
function forcedSeason(): Season | null {
  if (!import.meta.env.DEV) return null;
  const value = new URLSearchParams(window.location.search).get('season');
  return value === 'winter' || value === 'none' ? value : null;
}

export const SEASON: Season = forcedSeason() ?? seasonOn(new Date());
export const IS_WINTER = SEASON === 'winter';
