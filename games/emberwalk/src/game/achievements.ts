import { niceNumber } from './items';
import type { Counts, Save } from './save';
import { foeStats, REGION_FOES, regionOf } from './world';

/**
 * Emberwalk's own achievements (the hub's trophies are separate, in `trophies/`). Each counts one of
 * the save's lifetime counts and has several levels, and every level reached pays coins or a small
 * bonus that stays for good.
 */
export type Reward = 'damage' | 'health' | 'coins' | 'gold';

export interface Achievement {
  id: string;
  count: keyof Counts;
  /** The count each level needs. */
  levels: number[];
  /** `gold` pays coins at once; the others add `STEP` to that stat for every level reached. */
  reward: Reward;
  icon: string;
  /** Shown without its name until its first level is reached. */
  hidden?: boolean;
}

export const STEP = 0.01;

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'slayer', count: 'slain', levels: [100, 1000, 10_000, 100_000], reward: 'damage', icon: '⚔️' },
  { id: 'giantKiller', count: 'bosses', levels: [1, 8, 40, 150], reward: 'health', icon: '👑' },
  { id: 'wanderer', count: 'metres', levels: [1000, 10_000, 100_000, 1_000_000], reward: 'gold', icon: '🥾' },
  { id: 'explorer', count: 'regions', levels: [2, 4, 6, 8], reward: 'gold', icon: '🗺️' },
  { id: 'treasurer', count: 'earned', levels: [1000, 100_000, 10_000_000, 1_000_000_000], reward: 'coins', icon: '💰' },
  { id: 'smith', count: 'changes', levels: [4, 12, 28, 84], reward: 'gold', icon: '⚒️' },
  { id: 'scholar', count: 'trained', levels: [10, 40, 120, 400], reward: 'damage', icon: '📜' },
  { id: 'timing', count: 'perfect', levels: [10, 100, 1000, 5000], reward: 'damage', icon: '🎯' },
  { id: 'pilgrim', count: 'journeys', levels: [1, 3, 10, 25], reward: 'coins', icon: '🔥' },
  { id: 'lightHero', count: 'lightHero', levels: [1, 3, 5], reward: 'health', icon: '☀️' },
  { id: 'neutralHero', count: 'neutralHero', levels: [1, 3, 5], reward: 'coins', icon: '⚖️' },
  { id: 'darkHero', count: 'darkHero', levels: [1, 3, 5], reward: 'damage', icon: '🌑' },
  { id: 'stubborn', count: 'falls', levels: [1, 10, 100], reward: 'health', icon: '💫', hidden: true },
  { id: 'slimeFriend', count: 'slimes', levels: [100, 1000], reward: 'gold', icon: '🟢', hidden: true },
  { id: 'tickler', count: 'tickles', levels: [20, 200], reward: 'gold', icon: '😆', hidden: true },
  { id: 'sleeper', count: 'sleeps', levels: [1, 10, 50], reward: 'health', icon: '💤', hidden: true },
];

/** The lasting bonus to a stat from all achievement levels reached. */
export function awardBonus(save: Save, stat: Exclude<Reward, 'gold'>) {
  let levels = 0;
  for (const a of ACHIEVEMENTS) if (a.reward === stat) levels += save.awards[a.id] ?? 0;
  return levels * STEP;
}

/** Marks every level reached since the last look and returns them, first to last. */
export function reachAwards(save: Save) {
  const reached: { achievement: Achievement; level: number }[] = [];
  for (const a of ACHIEVEMENTS) {
    let level = save.awards[a.id] ?? 0;
    while (level < a.levels.length && save.counts[a.count] >= a.levels[level]) reached.push({ achievement: a, level: ++level });
    if (level) save.awards[a.id] = level;
  }
  return reached;
}

/** The coins a `gold` level pays: worth sixty enemies where the hero is now. */
export const purse = (save: Save) => niceNumber(60 * foeStats(REGION_FOES[regionOf(save.stage)].foes[1], save.stage, save.journey).coins);
