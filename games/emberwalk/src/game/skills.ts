import { niceNumber } from './items';

/**
 * The four skills. Each fires on its own a little after it is ready; a tap at the right moment
 * (before that) makes it stronger. `fight.ts` says what each does.
 */
export const SKILLS = ['strike', 'whirl', 'heal', 'bolt'] as const;
export type SkillId = (typeof SKILLS)[number];
export type SkillLevels = Record<SkillId, number>;

export const newSkills = (): SkillLevels => ({ strike: 1, whirl: 1, heal: 1, bolt: 1 });

/** Milliseconds each skill rests after it was used. */
export const COOLDOWN: Record<SkillId, number> = { strike: 8000, whirl: 12000, heal: 16000, bolt: 10000 };
/** How long a ready skill waits for a tap before it fires on its own. */
export const AUTO_AFTER = 3000;

/** A skill's strength at level 1 and what each level adds: times the hero's damage, or a share of his health for the heal. */
const STRENGTH: Record<SkillId, [number, number]> = { strike: [3, 0.45], whirl: [1.6, 0.25], heal: [0.22, 0.008], bolt: [2.4, 0.38] };
export const strength = (id: SkillId, level: number) => {
  const value = STRENGTH[id][0] + STRENGTH[id][1] * (level - 1);
  return id === 'heal' ? Math.min(0.6, value) : value;
};

export const skillCost = (level: number) => niceNumber(25 * 1.42 ** (level - 1));
