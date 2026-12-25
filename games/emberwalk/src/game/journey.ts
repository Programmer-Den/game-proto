import { heroPath, isFinal, newGear, pathCounts, PATHS, SLOTS, type Path } from './items';
import { newSkills } from './skills';
import type { Save } from './save';

/** What staying on one path the whole way multiplies the bonus by. */
export const PURE = 1.2;

/** Whether all gear is complete, so the hero can set out anew. */
export const canSetOut = (save: Save) => SLOTS.every((slot) => isFinal(save.gear[slot]));

/** The bonus this journey's choices earn: the share of each path, a little more when there was only one. */
export function journeyBonus(save: Save): Record<Path, number> {
  const counts = pathCounts(save.gear);
  const all = PATHS.reduce((sum, path) => sum + counts[path], 0) || 1;
  const pure = PATHS.some((path) => counts[path] === all) ? PURE : 1;
  return { light: (counts.light / all) * pure, neutral: (counts.neutral / all) * pure, dark: (counts.dark / all) * pure };
}

/** Starts the next journey: gear, skills, coins, level and stage start again; bonuses, achievements and counts stay. */
export function setOut(save: Save) {
  const bonus = journeyBonus(save);
  const path = heroPath(save.gear) ?? 'neutral';
  for (const p of PATHS) save.bonus[p] += bonus[p];
  save.counts.journeys++;
  save.counts[`${path}Hero`]++;
  save.journey++;
  Object.assign(save, { gear: newGear(), skills: newSkills(), coins: 0, loot: 0, level: 1, xp: 0, stage: 0, pace: { coins: 0, xp: 0, itemXp: 0 } });
  return path;
}
