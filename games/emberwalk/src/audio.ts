import { sounds, type Song } from '../../../shared/audio';

/**
 * Emberwalk's sound: a marching tune in A minor on the road, a slow one at the campfire, a driving
 * one for bosses, and stings for a boss beaten or a fall. The rules in `game/` stay free of sound;
 * the scene plays these for the fight's events.
 */

const held = (note: string) => `${note} ${'. '.repeat(15)}`.trim();

export const SONG: Song = {
  bpm: 108,
  mix: { lead: 0.08, harmony: 0.04, bass: 0.14, drums: 0.08 },
  waves: { lead: 'triangle', harmony: 'pulse25' },
  parts: {
    /** The campfire. */
    calm: {
      lead: ['a4 . . . c5 . . . e5 . . . d5 . c5 .', 'b4 . . . d5 . . . g4 . . . - . . .', 'c5 . . . e5 . . . a5 . . . g5 . e5 .', 'd5 . . . b4 . . . a4 . . . - . . .'].join(' | '),
      harmony: [held('e4'), held('d4'), held('e4'), held('e4')].join(' | '),
      bass: [held('a2'), held('g2'), held('f2'), held('e2')].join(' | '),
    },
    /** On the road. */
    battle: {
      lead: ['a4 . e4 a4 . . c5 . d5 . c5 . b4 . g4 .', 'a4 . e4 a4 . . c5 . e5 . d5 . c5 . b4 .', 'c5 . g4 c5 . . e5 . f5 . e5 . d5 . c5 .', 'b4 . g4 . e4 . g#4 . a4 . . . - . . .'].join(' | '),
      harmony: [held('e4'), held('e4'), held('g4'), 'd4 . . . . . . . e4 . . . . . . .'].join(' | '),
      bass: ['a2 . a2 . e2 . a2 . g2 . g2 . d2 . g2 .', 'a2 . a2 . e2 . a2 . f2 . f2 . c3 . f2 .', 'c3 . c3 . g2 . c3 . f2 . f2 . c3 . f2 .', 'g2 . g2 . e2 . e2 . a2 . e2 . a2 . . .'].join(' | '),
      drums: 'k - h - s - h - k - h k s - h -',
    },
    /** A boss. */
    boss: {
      lead: ['a4 a4 . a4 c5 . a4 . d#5 . d5 . c5 . b4 .', 'a4 a4 . a4 c5 . e5 . f5 . e5 . d#5 . b4 .'].join(' | '),
      harmony: [held('e4'), held('f4')].join(' | '),
      bass: ['a2 a2 - a2 a2 - a2 - g2 g2 - g2 g#2 - g#2 -', 'a2 a2 - a2 a2 - a2 - f2 f2 - f2 e2 - e2 -'].join(' | '),
      drums: 'k h k h s h k h k h k k s h s s',
    },
    /** Sting: a boss beaten, a new journey. */
    win: {
      lead: 'a4 . c5 . e5 . a5 . . . g5 . a5 . . .',
      harmony: 'e4 . a4 . c5 . e5 . . . d5 . e5 . . .',
      bass: 'a2 . . . f2 . . . g2 . . . a2 . . .',
      drums: 'k - s - k - s - k - s s k - - -',
    },
    /** Sting: the hero falls. */
    lose: {
      lead: 'e5 . . . c5 . . . b4 . . . a4 . . .',
      bass: 'a2 . . . f2 . . . e2 . . . a1 . . .',
      drums: 'k - - - - - - - k - - - - - - -',
    },
  },
};

export const SFX = sounds({
  /** The hero's weapon lands. */
  hit: { wave: 'noise', freq: 2600, to: 700, length: 0.08, volume: 0.13, gap: 120, vary: 0.12 },
  /** An enemy hits the hero. */
  hurt: { wave: 'square', freq: 170, to: 90, length: 0.1, volume: 0.14, gap: 180, vary: 0.08 },
  slain: { wave: 'square', freq: 320, to: 70, length: 0.16, volume: 0.13, gap: 120, vary: 0.1 },
  coin: { wave: 'pulse25', freq: 988, arp: [0, 5], arpStep: 0.05, length: 0.14, volume: 0.09, gap: 160 },
  strike: { wave: 'noise', freq: 1500, to: 200, length: 0.24, volume: 0.26, gap: 100 },
  whirl: { wave: 'noise', freq: 900, to: 3800, length: 0.3, volume: 0.2, gap: 100 },
  heal: { wave: 'sine', freq: 523, arp: [0, 4, 7, 12], arpStep: 0.06, length: 0.36, volume: 0.17, gap: 100 },
  bolt: { wave: 'sawtooth', freq: 700, to: 160, length: 0.24, volume: 0.15, gap: 100 },
  /** On top of a skill tapped at the right moment. */
  perfect: { wave: 'pulse25', freq: 784, arp: [0, 4, 7], arpStep: 0.045, length: 0.2, volume: 0.15, gap: 100 },
  levelUp: { wave: 'pulse25', freq: 523, arp: [0, 4, 7, 12], arpStep: 0.07, length: 0.4, volume: 0.17, gap: 400 },
  itemUp: { wave: 'triangle', freq: 880, arp: [0, 7], arpStep: 0.06, length: 0.16, volume: 0.13, gap: 500 },
  /** A new item forged. */
  forge: { wave: 'square', freq: 392, arp: [0, 7, 12, 16], arpStep: 0.08, length: 0.5, volume: 0.18, gap: 200 },
  /** A boss shows up. */
  roar: { wave: 'sawtooth', freq: 130, to: 50, length: 0.8, volume: 0.24, gap: 800 },
});
