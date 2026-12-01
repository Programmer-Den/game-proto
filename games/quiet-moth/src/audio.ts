import { sounds, type Song } from '../../../shared/audio';

/**
 * Quiet Moth's sound: a hushed tune in D minor over the contracts and the program, a ticking,
 * tiptoeing part while drones fly, and stings for a mission done or failed. The sim in `game/`
 * stays free of sound; the scene plays these for the sim's events.
 */

const held = (note: string) => `${note} ${'. '.repeat(15)}`.trim();

export const SONG: Song = {
  bpm: 84,
  mix: { lead: 0.07, harmony: 0.04, bass: 0.12, drums: 0.05 },
  waves: { lead: 'triangle', harmony: 'pulse25' },
  parts: {
    /** The contracts, the briefing and the program. */
    calm: {
      lead: ['d4 . . . f4 . a4 . . . g4 . f4 . . .', 'e4 . . . g4 . bb4 . . . a4 . g4 . . .', 'f4 . . . a4 . d5 . . . c5 . a4 . . .', 'g4 . f4 . e4 . c#4 . d4 . . . - . . .'].join(' | '),
      harmony: [held('a3'), held('bb3'), held('a3'), held('a3')].join(' | '),
      bass: [held('d2'), held('g2'), held('f2'), 'a2 . . . . . . . d2 . . . . . . .'].join(' | '),
      drums: 'h - - - - - - - h - - - - - - -',
    },
    /** A flight under way. */
    battle: {
      lead: ['a4 . - a4 . - f4 . - . e4 . d4 . - .', 'g4 . - g4 . - e4 . - . c#4 . e4 . - .'].join(' | '),
      harmony: [held('d4'), held('c#4')].join(' | '),
      bass: ['d2 . d2 . a2 . d2 . d2 . d2 . a2 . f2 .', 'a1 . a1 . e2 . a1 . a1 . a1 . e2 . c#2 .'].join(' | '),
      drums: 'h - h - s - h - h - h - s - h h',
    },
    /** Sting: a mission done. */
    win: {
      lead: 'd4 . f4 . a4 . d5 . . . f5 . . . . .',
      harmony: 'a3 . d4 . f4 . a4 . . . d5 . . . . .',
      bass: 'd2 . . . . . . . d2 . . . . . . .',
      drums: 'k - - - s - - - k - - - - - - -',
    },
    /** Sting: a mission failed. */
    lose: {
      lead: 'a4 . . . f4 . . . e4 . . . d4 . . .',
      bass: 'd2 . . . . . . . d1 . . . . . . .',
      drums: 'k - - - - - - - k - - - - - - -',
    },
  },
};

export const SFX = sounds({
  /** A block put in the program. */
  place: { wave: 'square', freq: 520, to: 700, length: 0.05, volume: 0.16, gap: 40 },
  /** A block taken out. */
  unplace: { wave: 'square', freq: 500, to: 300, length: 0.06, volume: 0.14, gap: 40 },
  /** The drones lift off. */
  launch: { wave: 'sawtooth', freq: 180, to: 420, length: 0.3, volume: 0.12, gap: 200 },
  /** The shutter of a photo. */
  photo: { wave: 'noise', freq: 4000, to: 1500, length: 0.07, volume: 0.2, gap: 60 },
  /** A photo of nothing. */
  miss: { wave: 'triangle', freq: 300, to: 200, length: 0.12, volume: 0.15, gap: 80 },
  /** The drone flies into a wall or a shut door. */
  bump: { wave: 'square', freq: 120, to: 90, length: 0.08, volume: 0.18, gap: 80 },
  /** A camera or a laser spots a drone. */
  spotted: { wave: 'square', freq: 880, to: 1320, length: 0.25, volume: 0.2, gap: 300 },
  /** A crash into a fan or a door. */
  crash: { wave: 'noise', freq: 900, to: 200, length: 0.35, volume: 0.25, gap: 300 },
  /** A signal sent. */
  signal: { wave: 'sine', freq: 990, arp: [0, 7], arpStep: 0.06, length: 0.16, volume: 0.15, gap: 80 },
  /** A marker dropped. */
  marker: { wave: 'triangle', freq: 660, length: 0.04, volume: 0.1, gap: 50 },
  /** A lift ride. */
  lift: { wave: 'sine', freq: 330, to: 660, length: 0.3, volume: 0.15, gap: 200 },
  /** A drone back out of the window. */
  home: { wave: 'pulse25', freq: 660, arp: [0, 4], arpStep: 0.06, length: 0.14, volume: 0.15, gap: 80 },
  /** The lamp clicks on. */
  lamp: { wave: 'square', freq: 1500, length: 0.03, volume: 0.12, gap: 50 },
  /** Charged to full. */
  charged: { wave: 'pulse25', freq: 440, arp: [0, 4, 7], arpStep: 0.05, length: 0.2, volume: 0.15, gap: 120 },
  /** The guard dog wakes. */
  dog: { wave: 'sawtooth', freq: 260, to: 160, length: 0.18, volume: 0.2, gap: 200 },
});
