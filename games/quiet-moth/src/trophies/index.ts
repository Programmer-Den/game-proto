import { trophySet } from '../../../../shared/trophies';
import en from './i18n/en';
import de from './i18n/de';

/**
 * Quiet Moth's trophies (`shared/trophies.ts`), handed to `setupGame` and read by the hub. This file
 * imports nothing else from the game, so the hub can load it; the scene awards them as they are earned.
 */
export const trophies = trophySet(
  'quiet-moth',
  [
    { id: 'firstFlight', tier: 'bronze', icon: '🛸' },
    { id: 'firstPhoto', tier: 'bronze', icon: '📷' },
    { id: 'ghost', tier: 'bronze', icon: '👻' },
    { id: 'tidy', tier: 'silver', icon: '🧩' },
    { id: 'thrifty', tier: 'silver', icon: '🔋' },
    { id: 'team', tier: 'silver', icon: '🤝' },
    { id: 'mazeRunner', tier: 'silver', icon: '🌀' },
    { id: 'rich', tier: 'silver', icon: '💰' },
    { id: 'allContracts', tier: 'gold', icon: '🏆' },
    { id: 'allStars', tier: 'gold', icon: '🌟', hidden: true },
  ],
  { en, de },
);
