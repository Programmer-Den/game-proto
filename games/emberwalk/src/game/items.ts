/**
 * The hero's gear: four slots with eight steps each. The first two steps are the same for everyone,
 * the other six come in a light, a neutral and a dark version, picked anew at every upgrade.
 */

export const SLOTS = ['weapon', 'armour', 'helmet', 'charm'] as const;
export type Slot = (typeof SLOTS)[number];

export const PATHS = ['light', 'neutral', 'dark'] as const;
export type Path = (typeof PATHS)[number];

/** Steps in a slot, and the first step that comes in three versions. */
export const STEPS = 8;
export const FIRST_CHOICE = 2;
/** An item's top level, at which it can be changed into the next one. */
export const TOP_LEVEL = 10;

export interface Item {
  step: number;
  level: number;
  /** Experience towards the next level. */
  xp: number;
  /** The path picked at each step from `FIRST_CHOICE` on; the last one is the version worn. */
  choices: Path[];
}
export type Gear = Record<Slot, Item>;

export const newItem = (): Item => ({ step: 0, level: 1, xp: 0, choices: [] });
export const newGear = (): Gear => ({ weapon: newItem(), armour: newItem(), helmet: newItem(), charm: newItem() });

/** The path of an item's version, or nothing for the two shared steps. */
export const pathOf = (item: Item): Path | undefined => (item.step < FIRST_CHOICE ? undefined : item.choices[item.choices.length - 1]);

/** An item's id, for its name and its picture: `weapon0`, `weapon2light`. */
export const itemId = (slot: Slot, step: number, path?: Path) => `${slot}${step}${step < FIRST_CHOICE ? '' : (path ?? 'neutral')}`;

/** How much stronger each step is than the one before; the ten levels of a step climb towards it evenly. */
const GROWTH: Record<Slot, number> = { weapon: 2.75, armour: 2.6, helmet: 2.6, charm: 1.22 };
export const power = (slot: Slot, item: Item) => GROWTH[slot] ** (item.step + (item.level - 1) / TOP_LEVEL);

export const isTop = (item: Item) => item.level >= TOP_LEVEL;
export const isFinal = (item: Item) => item.step === STEPS - 1 && isTop(item);

/** Experience an item needs to leave a level. */
export const xpNeed = (item: Item) => Math.round(8 * 2.75 ** item.step * (1 + 0.16 * (item.level - 1)));

/** Coins the change into the next step costs. */
export const upgradeCost = (item: Item) => niceNumber(90 * 4.3 ** item.step);

/** Rounds a price to two leading digits, so it reads well. */
export function niceNumber(n: number) {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / unit) * unit;
}

/** Gives an item experience; returns how many levels it gained. */
export function gainXp(item: Item, xp: number) {
  let gained = 0;
  item.xp += xp;
  while (!isTop(item) && item.xp >= xpNeed(item)) {
    item.xp -= xpNeed(item);
    item.level++;
    gained++;
  }
  if (isTop(item)) item.xp = 0;
  return gained;
}

/** Changes an item into its next step, in the version picked. */
export function advance(item: Item, path: Path) {
  item.step++;
  item.level = 1;
  item.xp = 0;
  if (item.step >= FIRST_CHOICE) item.choices.push(path);
}

/** How many choices went to each path. */
export function pathCounts(gear: Gear): Record<Path, number> {
  const counts = { light: 0, neutral: 0, dark: 0 };
  for (const slot of SLOTS) for (const path of gear[slot].choices) counts[path]++;
  return counts;
}

/** The hero's path: the one with the most choices, neutral when light and dark are even, or nothing before the first. */
export function heroPath(gear: Gear): Path | undefined {
  const { light, neutral, dark } = pathCounts(gear);
  if (light + neutral + dark === 0) return undefined;
  if (light > dark && light > neutral) return 'light';
  if (dark > light && dark > neutral) return 'dark';
  return 'neutral';
}

/**
 * What the versions worn add up to: light gives health and healing, neutral coins and item
 * experience, darkness damage and life stealing. Each counts more the further its item is.
 */
export function perks(gear: Gear): Record<Path, number> {
  const sum = { light: 0, neutral: 0, dark: 0 };
  for (const slot of SLOTS) {
    const path = pathOf(gear[slot]);
    if (path) sum[path] += perkOf(gear[slot].step);
  }
  return sum;
}
export const perkOf = (step: number) => 0.03 * (step - FIRST_CHOICE + 1);
