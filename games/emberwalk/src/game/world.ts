/** The eight regions with their enemies and bosses, and how strong each stage is. */

export type FoeId =
  | 'slime' | 'wolf' | 'goblin' | 'goblinKing'
  | 'spider' | 'bandit' | 'treant' | 'spiderQueen'
  | 'toad' | 'witch' | 'leech' | 'hydra'
  | 'skeleton' | 'ghost' | 'orc' | 'boneDragon'
  | 'iceWolf' | 'yeti' | 'frostSpirit' | 'frostGiant'
  | 'scorpion' | 'mummy' | 'raider' | 'sandWorm'
  | 'imp' | 'golem' | 'drake' | 'fireDragon'
  | 'fallenAngel' | 'demon' | 'voidKnight' | 'emberLord';

export const REGIONS = ['meadow', 'forest', 'swamp', 'ruins', 'peaks', 'desert', 'volcano', 'sky'] as const;
export type RegionId = (typeof REGIONS)[number];

export const REGION_FOES: Record<RegionId, { foes: [FoeId, FoeId, FoeId]; boss: FoeId }> = {
  meadow: { foes: ['slime', 'wolf', 'goblin'], boss: 'goblinKing' },
  forest: { foes: ['spider', 'bandit', 'treant'], boss: 'spiderQueen' },
  swamp: { foes: ['toad', 'witch', 'leech'], boss: 'hydra' },
  ruins: { foes: ['skeleton', 'ghost', 'orc'], boss: 'boneDragon' },
  peaks: { foes: ['iceWolf', 'yeti', 'frostSpirit'], boss: 'frostGiant' },
  desert: { foes: ['scorpion', 'mummy', 'raider'], boss: 'sandWorm' },
  volcano: { foes: ['imp', 'golem', 'drake'], boss: 'fireDragon' },
  sky: { foes: ['fallenAngel', 'demon', 'voidKnight'], boss: 'emberLord' },
};

/** Stages in a region; the last one is its boss. */
export const STAGES = 10;
export const ALL_STAGES = REGIONS.length * STAGES;
/** Every this many stages there is a campfire, where the hero sells his loot and wakes when he fell. */
export const CAMP_EVERY = 5;
/** Enemies in a stage without a boss. */
export const FOES_PER_STAGE = 8;

export const regionOf = (stage: number): RegionId => REGIONS[Math.min(REGIONS.length - 1, Math.floor(stage / STAGES))];
export const isBossStage = (stage: number) => stage % STAGES === STAGES - 1;
export const campOf = (stage: number) => stage - (stage % CAMP_EVERY);
/** The stage after this one; past the last boss the hero goes round the end of the last region. */
export const nextStage = (stage: number) => (stage + 1 < ALL_STAGES ? stage + 1 : ALL_STAGES - CAMP_EVERY);

/** A region's light, middling and heavy enemy, in the order of `foes`: health, damage, pace in world units a second. */
const BUILDS = [
  { hp: 0.75, atk: 0.8, pace: 120 },
  { hp: 1, atk: 1, pace: 145 },
  { hp: 1.35, atk: 1.2, pace: 105 },
];
const BOSS = { hp: 11, atk: 1.9, pace: 160 };

/** How much stronger enemies are on each new journey. */
export const JOURNEY_GROWTH = 1.3;

export interface FoeStats {
  hp: number;
  atk: number;
  pace: number;
  coins: number;
  /** Worth of the loot it may drop, sold at the next campfire. */
  loot: number;
  xp: number;
  itemXp: number;
}

export function foeStats(id: FoeId, stage: number, journey: number): FoeStats {
  const region = REGION_FOES[regionOf(stage)];
  const boss = region.boss === id;
  const build = boss ? BOSS : BUILDS[Math.max(0, region.foes.indexOf(id))];
  const harder = JOURNEY_GROWTH ** journey;
  const reward = boss ? 8 : build.hp;
  return {
    hp: 20 * 1.15 ** stage * build.hp * harder,
    atk: 4 * 1.139 ** stage * build.atk * harder,
    pace: build.pace,
    coins: 3 * 1.118 ** stage * reward * harder,
    loot: 4 * 1.118 ** stage * reward * harder,
    xp: 4 * 1.075 ** stage * reward,
    itemXp: 1.5 * 1.058 ** stage * (boss ? 5 : 1),
  };
}

/** Milliseconds between two enemies: every 4 seconds at first, down to 2.6 at the end of the world. */
export const spawnEvery = (stage: number) => 4000 - 1400 * Math.min(1, stage / (ALL_STAGES - 1));
