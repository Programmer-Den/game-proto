import { gainXp, perks, power, SLOTS } from './items';
import { awardBonus } from './achievements';
import type { Save } from './save';

/** What the hero can do, worked out from his level, gear, journeys and achievements. */
export interface Stats {
  damage: number;
  health: number;
  /** Times the healing of the heal skill and of resting. */
  healing: number;
  /** Share of the damage dealt that comes back as health. */
  lifesteal: number;
  /** Times the skills' damage, from the charm. */
  skill: number;
  coins: number;
  itemXp: number;
  crit: number;
}

/** What a full journey bonus is worth. */
export const JOURNEY_BONUS = 0.1;

export function heroStats(save: Save): Stats {
  const { gear, bonus, level } = save;
  const worn = perks(gear);
  const light = worn.light + bonus.light * JOURNEY_BONUS;
  const neutral = worn.neutral + bonus.neutral * JOURNEY_BONUS;
  const dark = worn.dark + bonus.dark * JOURNEY_BONUS;
  const grown = 1 + 0.045 * (level - 1);
  return {
    damage: 7 * power('weapon', gear.weapon) * grown * (1 + dark) * (1 + awardBonus(save, 'damage')),
    health: 45 * (power('armour', gear.armour) + power('helmet', gear.helmet)) * grown * (1 + light) * (1 + awardBonus(save, 'health')),
    healing: 1 + light,
    lifesteal: dark * 0.08,
    skill: power('charm', gear.charm),
    coins: (1 + neutral) * (1 + awardBonus(save, 'coins')),
    itemXp: 1 + neutral,
    crit: 0.05,
  };
}

/** Experience the hero needs to leave a level. */
export const levelNeed = (level: number) => Math.round(22 * level ** 1.75);

export function gainHeroXp(save: Save, xp: number) {
  let gained = 0;
  save.xp += xp;
  while (save.xp >= levelNeed(save.level)) {
    save.xp -= levelNeed(save.level);
    save.level++;
    gained++;
  }
  return gained;
}

export function gainCoins(save: Save, coins: number) {
  save.coins += coins;
  save.counts.earned += coins;
}

/** Experience for every item worn; returns the slots that reached a new level. */
export function gainItemXp(save: Save, xp: number) {
  return SLOTS.filter((slot) => gainXp(save.gear[slot], xp) > 0);
}
