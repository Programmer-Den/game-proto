import Phaser from 'phaser';
import { GameScene } from './scenes/GameScene';
import { setupGame } from '../../../shared/setupGame';
import { setupScaling } from '../../../shared/scaling';
import { howToPlay } from './howToPlay';
import { trophies } from './trophies';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 540,
  backgroundColor: '#15101f',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [GameScene],
});
setupGame(game, { howToPlay, trophies });
// Upright screens get their own layout: the world on top and the open panel under it.
setupScaling(game, { fill: true, bothWays: true });

// Handy for poking at state from the browser console during development, and read by the
// playthrough test.
if (import.meta.env.DEV) Object.assign(window, { game });
