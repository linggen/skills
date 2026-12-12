// The human-like player for the 打地鼠 kit (games/rain.js; tools/board-bots.mjs) — any level.
// It sees what a player sees (rain.js `shows`: a stain in the light; in the dark, away from the lantern, a grub only once it
// drops) and never the rest: a full basket waiting is tipped out first (the 狰 is near), then a spot whose grub shows with no
// basket under it gets one. A rustle with no stain (a twitch, the wind) and a 瓢虫 are left alone.
import { levelOf, shows, waitingAt } from '../rain.js';

export function bot(s) {
  if (s.won) return null;
  if (!s.live) return { g: 'start' };
  const spots = levelOf(s).spots.map((_, k) => k);
  const pour = spots.find((k) => waitingAt(s, k));
  if (pour != null) return { g: 'spot', i: pour };
  const i = spots.find((k) => s.basins[k] == null && shows(s, k));
  return i == null ? null : { g: 'spot', i };
}
