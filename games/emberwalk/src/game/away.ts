import { gainCoins, gainHeroXp, gainItemXp } from './hero';
import type { Slot } from './items';
import type { Save } from './save';

/** The hero goes on at half his usual pace while the game is closed, for up to 8 hours. */
export const AWAY_SHARE = 0.5;
export const AWAY_CAP_MS = 8 * 3600_000;
/** Shorter breaks than this earn nothing and show nothing. */
export const AWAY_MIN_MS = 60_000;

export interface AwayReport {
  ms: number;
  coins: number;
  levels: number;
  items: Slot[];
}

/** Pays out the time since the game last ran; nothing passes a boss or a stage meanwhile. */
export function collectAway(save: Save, now: number): AwayReport | null {
  const gone = save.seen ? now - save.seen : 0;
  save.seen = now;
  if (gone < AWAY_MIN_MS) return null;
  const ms = Math.min(gone, AWAY_CAP_MS);
  const seconds = (ms / 1000) * AWAY_SHARE;
  const coins = Math.floor(save.pace.coins * seconds);
  if (gone >= AWAY_CAP_MS) save.counts.sleeps++;
  if (!coins) return null;
  gainCoins(save, coins);
  return { ms, coins, levels: gainHeroXp(save, save.pace.xp * seconds), items: gainItemXp(save, save.pace.itemXp * seconds) };
}

/** Milliseconds over which the pace forgets what came before. */
const MEMORY_MS = 180_000;

/** Folds what the last stretch of play earned into the pace. */
export function trackPace(save: Save, ms: number, earned: { coins: number; xp: number; itemXp: number }) {
  const keep = Math.exp(-ms / MEMORY_MS);
  for (const key of ['coins', 'xp', 'itemXp'] as const) save.pace[key] = save.pace[key] * keep + (earned[key] / (ms / 1000)) * (1 - keep);
}
