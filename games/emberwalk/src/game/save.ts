import { FIRST_CHOICE, newGear, PATHS, SLOTS, STEPS, TOP_LEVEL, type Gear, type Path } from './items';
import { newSkills, SKILLS, type SkillLevels } from './skills';
import { ALL_STAGES } from './world';

/** The hero's whole progress, saved under `emberwalk-save`. */
export const SAVE_KEY = 'emberwalk-save';

/** How fast the game can run. */
export const SPEEDS = [1, 2, 4] as const;

/** Everything counted over all journeys, for the achievements. */
export const COUNTS = [
  'slain', 'bosses', 'metres', 'earned', 'changes', 'trained', 'perfect', 'falls', 'journeys', 'regions', 'slimes', 'tickles', 'sleeps',
  'lightHero', 'neutralHero', 'darkHero',
] as const;
export type Counts = Record<(typeof COUNTS)[number], number>;

export interface Save {
  coins: number;
  /** Worth of the loot carried to the next campfire. */
  loot: number;
  level: number;
  xp: number;
  /** The stage under way, 0 to 79. */
  stage: number;
  gear: Gear;
  skills: SkillLevels;
  /** Journeys finished before this one. */
  journey: number;
  /** What the finished journeys give, in full bonuses of each path (1 is +10%). */
  bonus: Record<Path, number>;
  counts: Counts;
  /** Levels reached of each achievement. */
  awards: Record<string, number>;
  /** What the hero has been earning lately, a second, for the time away. */
  pace: { coins: number; xp: number; itemXp: number };
  /** How fast the game runs, one of `SPEEDS`. */
  speed: number;
  /** When the game last ran (`Date.now`), 0 before the first time. */
  seen: number;
}

export function newSave(): Save {
  return {
    coins: 0,
    loot: 0,
    level: 1,
    xp: 0,
    stage: 0,
    gear: newGear(),
    skills: newSkills(),
    journey: 0,
    bonus: { light: 0, neutral: 0, dark: 0 },
    counts: Object.fromEntries(COUNTS.map((id) => [id, 0])) as Counts,
    awards: {},
    pace: { coins: 0, xp: 0, itemXp: 0 },
    speed: 1,
    seen: 0,
  };
}

const num = (v: unknown, min = 0, max = Number.MAX_VALUE) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min);
const whole = (v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER) => Math.floor(num(v, min, max));

/** Reads a save, whatever is in it: a missing or broken field starts afresh. */
export function readSave(raw: unknown): Save {
  const save = newSave();
  if (!raw || typeof raw !== 'object') return save;
  const r = raw as Partial<Save>;
  save.coins = num(r.coins);
  save.loot = num(r.loot);
  save.level = whole(r.level, 1);
  save.xp = num(r.xp);
  save.stage = whole(r.stage, 0, ALL_STAGES - 1);
  save.journey = whole(r.journey);
  save.seen = num(r.seen);
  save.speed = SPEEDS.find((speed) => speed === r.speed) ?? 1;
  for (const slot of SLOTS) {
    const item = r.gear?.[slot];
    if (!item) continue;
    const step = whole(item.step, 0, STEPS - 1);
    // One choice for every step from the first one that has versions.
    const choices = Array.from({ length: Math.max(0, step - FIRST_CHOICE + 1) }, (_, i) => {
      const path = item.choices?.[i];
      return PATHS.includes(path) ? path : 'neutral';
    });
    save.gear[slot] = { step, level: whole(item.level, 1, TOP_LEVEL), xp: num(item.xp), choices };
  }
  for (const id of SKILLS) save.skills[id] = whole(r.skills?.[id], 1);
  for (const path of PATHS) save.bonus[path] = num(r.bonus?.[path]);
  for (const id of COUNTS) save.counts[id] = num(r.counts?.[id]);
  for (const [id, level] of Object.entries(r.awards ?? {})) save.awards[id] = whole(level);
  save.pace = { coins: num(r.pace?.coins), xp: num(r.pace?.xp), itemXp: num(r.pace?.itemXp) };
  return save;
}

export function loadSave(): Save {
  try {
    return readSave(JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null'));
  } catch {
    return newSave();
  }
}

export function storeSave(save: Save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Storage can be blocked; the game still plays.
  }
}
