/**
 * UI copy is written for touch ("Tap to build"). On devices whose main pointer
 * is a mouse or trackpad this turns it into "Click to build" (CrazyGames request).
 */
export function tapText(copy: string): string {
  if (window.matchMedia('(pointer: coarse)').matches) return copy;
  return copy.replace(/\btap\b/gi, (w) => (w === 'TAP' ? 'CLICK' : w === 'Tap' ? 'Click' : 'click'));
}
