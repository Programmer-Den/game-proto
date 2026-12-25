import { trophySet } from '../../../../shared/trophies';
import en from './i18n/en';
import de from './i18n/de';

/**
 * Emberwalk's trophies (`shared/trophies.ts`), handed to `setupGame` and read by the hub. This file
 * imports nothing else from the game, so the hub can load it; the scene awards them as they are
 * earned. The game's own list of achievements is `game/achievements.ts`.
 */
export const trophies = trophySet(
  'emberwalk',
  [
    { id: 'firstBlood', tier: 'bronze', icon: '⚔️' },
    { id: 'goodTiming', tier: 'bronze', icon: '🎯' },
    { id: 'kingSlayer', tier: 'bronze', icon: '👑' },
    { id: 'crossroads', tier: 'silver', icon: '⚖️' },
    { id: 'dragonSlayer', tier: 'silver', icon: '🐉' },
    { id: 'legendary', tier: 'silver', icon: '🗡️' },
    { id: 'emberLord', tier: 'gold', icon: '🔥' },
    { id: 'newJourney', tier: 'gold', icon: '🥾' },
    { id: 'truePath', tier: 'gold', icon: '✨', hidden: true },
  ],
  { en, de },
);
