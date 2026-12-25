import { at, BONE, circ, flame, flat, glow, INK, ink, line, px, ring, shade, skull } from './brush';
import { itemId, type Path } from '../game/items';

/** The twenty charms, about 60 units tall around the origin; the hero wears his small on a cord. */

const gem = (col: string) => () => {
  glow(0, 0, 34, col, 0.5);
  ink('M0 -26L18 -8L0 28L-18 -8Z', col, ['M0 -26L-18 -8L0 28L-4 -8Z'], ['M4 -20L14 -8L6 -8Z']);
  line('M-18 -8H18M-4 -8L0 28M0 -26L-4 -8', 1.8);
};
const feather = (col: string, tip: string, hot = false) => () => {
  if (hot) {
    glow(0, 0, 40, tip, 0.6);
    for (const [x, y, s, r] of [[-12, -4, 0.9, -0.5], [12, -10, 0.9, 0.5], [0, -26, 1, 0]]) flame(x, y, s, r, ['#ff5a14', '#ffd23a']);
  }
  at(0, 0, 0.35, () => {
    ink('M0 28C-14 16 -16 -8 0 -30C16 -8 14 16 0 28Z', col, ['M0 28C-14 16 -16 -8 0 -30V28Z'], ['M4 -18C9 -8 9 4 6 12L3 0Z']);
    line('M0 30V-20M0 4L-8 -4M0 14L-8 6M0 -4L7 -12M0 8L8 0', 1.8, tip);
  });
};
const coin = (rim: string, fill: string, mark: () => void) => () => {
  ink(circ(0, 0, 25), rim, ['M-28 4H28V28H-28Z']);
  ink(circ(0, 0, 18), fill, ['M-20 4H20V20H-20Z'], [], { w: 2.4 });
  mark();
};
const rune = (stone: string, light: string, d: string) => () => {
  glow(0, 0, 36, light, 0.5);
  ink('M-16 -24L10 -28L24 -8L20 20L-6 28L-24 10Z', stone, ['M-26 -26H-10L-4 30H-26Z'], ['M8 -24L20 -8L14 -8Z']);
  line(d, 6, light);
  line(d, 2.4, shade(light, 0.7));
};
const eye = (ball: string, iris: string) => () => {
  glow(0, 0, 36, iris, 0.45);
  ink('M-28 0C-14 -24 14 -24 28 0C14 24 -14 24 -28 0Z', ball, ['M-28 0C-14 24 14 24 28 0C14 10 -14 10 -28 0Z']);
  ink(circ(0, 0, 13), iris, [], [], { w: 3 });
  flat(circ(0, 0, 11, 0.32), INK);
  flat(circ(5, -5, 2.6), '#ffffff');
};
const horn = (col: string) => () => ink('M-20 22C-30 -6 -8 -28 24 -28C8 -16 4 0 6 20C-2 28 -14 28 -20 22Z', col, ['M-20 22C-30 -6 -8 -28 24 -28C-8 -20 -16 4 -8 26Z'], ['M8 -20C2 -12 0 -4 1 6L-3 2C-2 -8 2 -16 8 -20Z']);
const star = (col: string) => () => {
  glow(0, 0, 40, col, 0.6);
  ink('M0 -30L8 -9L30 -8L13 6L19 28L0 15L-19 28L-13 6L-30 -8L-8 -9Z', col, ['M0 -30L-8 -9L-30 -8L-13 6L-19 28L0 15Z'], ['M2 -18L6 -6L16 -5L6 -2Z']);
};
const heart = (col: string, vein?: string) => () => {
  glow(0, 0, 38, vein ?? col, 0.5);
  ink('M0 26C-34 2 -26 -24 -12 -22C-5 -21 0 -14 0 -11C0 -14 5 -21 12 -22C26 -24 34 2 0 26Z', col, ['M0 26C-34 2 -26 -24 -12 -22L-6 -20C-18 -10 -14 8 0 26Z'], ['M12 -16C18 -15 20 -8 18 -2L13 -8Z']);
  if (vein) line('M-10 -8L-2 0L-6 10M10 -10L6 2L10 8', 2.6, vein);
};

const CHARMS: Record<string, () => void> = {
  charm0() {
    line('M-22 -24C-20 4 20 4 22 -24', 3, '#7a4a2c');
    for (const x of [-15, 15]) at(x, -8, x * 0.03, () => ink('M-4 -8H4L3 10H-3Z', BONE, ['M-5 -9H-1V11H-5Z'], [], { w: 3.4 }));
    skull(0, 6, 1.1, '#3a2a30');
  },
  charm1: horn('#efe6cc'),
  charm2light: feather('#fbf6ea', '#c6b893'),
  charm3light: coin('#d9a53a', '#fff3c0', () => ink('M0 -14L4 -4L14 0L4 4L0 14L-4 4L-14 0L-4 -4Z', '#5ab0ff', [], [], { w: 2.4 })),
  charm4light: gem('#8ad8ff'),
  charm5light: coin('#ffcf4a', '#ff9d2e', () => {
    for (let i = 0; i < 8; i++) at(0, 0, (i / 8) * 6.283, () => flat('M-3 -10L0 -17L3 -10Z', '#fff3b0'));
    flat(circ(0, 0, 8), '#fff3b0');
  }),
  charm6light: feather('#ff9d2e', '#ffe15a', true),
  charm7light: star('#ffe15a'),
  charm2neutral: coin('#c9862a', '#ffc93a', () => line('M-5 -8L0 -11V11M-6 11H6', 3.4, '#8a5a10')),
  charm3neutral: rune('#6b7080', '#35d0c0', 'M0 -14V14M0 -6L9 -12M0 4L-9 -2'),
  charm4neutral: rune('#4a5a7a', '#ffe15a', 'M5 -16L-6 0H6L-5 16'),
  charm5neutral: heart('#7fc4e0', '#ffffff'),
  charm6neutral: eye('#e8d8a0', '#4ad05a'),
  charm7neutral: () => {
    rune('#8a6a4a', '#8aff8a', 'M-12 0L0 -14L12 0L0 14Z')();
    ring(0, 0, 32, 3, '#c9a24a');
  },
  charm2dark: feather('#3a3448', '#6a5a8a'),
  charm3dark() {
    ring(0, 8, 18, 10, INK);
    ring(0, 8, 18, 5.5, '#8a8296');
    skull(0, -14, 1.25, '#ff3a24');
  },
  charm4dark: gem('#d8263a'),
  charm5dark: horn('#5a1c24'),
  charm6dark: eye('#d8c0c8', '#c2202a'),
  charm7dark: heart('#2c1a3c', '#d58aff'),
};

export const drawCharm = (step: number, path?: Path) => CHARMS[itemId('charm', step, path)]();

/** The charm as the hero wears it on his chest. */
export function drawPendant(step: number, path?: Path) {
  line('M-8 -106C-4 -96 8 -96 14 -106', 2, '#5a3a24');
  px(3, -90, 0.3, () => drawCharm(step, path));
}
