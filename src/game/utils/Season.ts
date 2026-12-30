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

/** One particular season, e.g. `winter-2026` for December 2026 to February 2027. */
export function seasonIdOn(season: Season, date: Date): string {
  const startYear = date.getMonth() < 6 ? date.getFullYear() - 1 : date.getFullYear();
  return `${season}-${startYear}`;
}

const now = new Date();
export const SEASON: Season = forcedSeason() ?? seasonOn(now);
export const IS_WINTER = SEASON === 'winter';
/** Limited items name the season they belong to with this id, so next winter doesn't hand out this winter's. */
export const SEASON_ID = seasonIdOn(SEASON, now);
