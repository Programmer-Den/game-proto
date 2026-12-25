import { at, BONE, circ, flame, flat, glow, glowEye, INK, ink, line, px, ring, shade, skull, spike } from './brush';
import { itemId, type Path } from '../game/items';

/** The hero's head, at its own origin between the eyes, under each of the twenty helmets. */

type Helmet = { col: string; eye?: string; trim?: string; flames?: readonly [string, string] } & (
  | { shape: 'hood' | 'cap' | 'circlet' | 'halo' | 'crown' | 'helm' | 'horned' | 'winged' | 'wolf' | 'dragon' | 'mask' | 'skullcap' | 'ram' }
);

const HELMETS: Record<string, Helmet> = {
  helmet0: { shape: 'hood', col: '#6a7a4a' },
  helmet1: { shape: 'cap', col: '#8a5230' },
  helmet2light: { shape: 'circlet', col: '#dbe2ea', trim: '#3f8fe0', eye: '#3f97ea' },
  helmet3light: { shape: 'helm', col: '#e8ecf2', trim: '#d99a2b', eye: '#3f97ea' },
  helmet4light: { shape: 'winged', col: '#e8ecf2', trim: '#d99a2b', eye: '#3f97ea' },
  helmet5light: { shape: 'halo', col: '#f2b52e', eye: '#3f97ea' },
  helmet6light: { shape: 'crown', col: '#ffcf4a', trim: '#ff8a5a', eye: '#3f97ea', flames: ['#ffb52e', '#fff3b0'] },
  helmet7light: { shape: 'halo', col: '#ffe15a', trim: '#8af0ff', eye: '#8af0ff' },
  helmet2neutral: { shape: 'helm', col: '#98a5b3', trim: '#c3ccd6' },
  helmet3neutral: { shape: 'horned', col: '#98a5b3', trim: '#c3ccd6' },
  helmet4neutral: { shape: 'wolf', col: '#7d828e' },
  helmet5neutral: { shape: 'crown', col: '#a4e8ff', trim: '#ffffff', eye: '#4ec3ff' },
  helmet6neutral: { shape: 'horned', col: '#3a6a7a', trim: '#35d0c0', eye: '#35d0c0' },
  helmet7neutral: { shape: 'dragon', col: '#3f8a4a', trim: '#ffe04a', eye: '#ffb03a' },
  helmet2dark: { shape: 'mask', col: BONE, eye: '#ff3a24' },
  helmet3dark: { shape: 'hood', col: '#3a2c54', eye: '#d58aff' },
  helmet4dark: { shape: 'skullcap', col: BONE, eye: '#ff3a24' },
  helmet5dark: { shape: 'ram', col: BONE, eye: '#ff3a24' },
  helmet6dark: { shape: 'crown', col: '#54404a', trim: '#ff3a24', eye: '#ff3a24', flames: ['#d01d24', '#ff6a3a'] },
  helmet7dark: { shape: 'crown', col: '#3a2c50', trim: '#d58aff', eye: '#d58aff', flames: ['#7a2ad0', '#d58aff'] },
};

function hair() {
  ink('M-13 14Q-18 18 -22 17Q-19 13 -20 9Q-25 11 -29 8Q-24 5 -24 0Q-30 0 -34 -5Q-28 -7 -27 -12Q-33 -15 -35 -21Q-28 -20 -25 -23Q-27 -30 -25 -35Q-19 -30 -14 -33Q-10 -41 -2 -42Q-3 -38 1 -36Q10 -42 20 -38Q17 -36 18 -33Q27 -34 33 -28Q28 -27 28 -23Q33 -17 31 -7Q28 -13 25 -15Q26 -10 23 -6Q21 -12 17 -15Q17 -11 13 -7Q11 -12 8 -15Q6 -10 1 -7Q0 -11 -2 -14Q-5 -7 -9 -4Q-9 -9 -11 -11Q-13 -2 -11 6Z', '#7f4726', ['M-36 -21Q-26 -16 -22 -10Q-20 -2 -13 -4L-9 20H-36Z', 'M-14 -8Q-8 -20 -2 -17Q2 -14 1 -7Q6 -18 9 -17Q12 -13 13 -7Q15 -17 18 -17Q22 -12 23 -6Q23 -18 27 -17L33 -6V-14L26 -22Q8 -26 -8 -20L-16 -12Z', 'M-27 -36Q-20 -30 -16 -22Q-20 -26 -26 -23ZM-3 -43Q-4 -34 4 -30Q0 -34 2 -37Z'], ['M-12 -28Q-4 -36 6 -34Q0 -31 -3 -26Q-6 -29 -12 -28ZM12 -34Q20 -33 25 -27Q18 -29 15 -26Q15 -31 12 -34Z', 'M-22 -17Q-18 -24 -14 -25Q-17 -20 -17 -15Z'], { hc: '#a9663a' });
  ink('M-12 1C-18 -3 -21 3 -18 8C-16 13 -12 13 -11 9Z', '#f0b98f', [], [], { w: 3.2 });
  line('M-16 3C-14 3 -14 6 -15 8', 1.4, '#a85e42');
}

function face(eye: string) {
  ink('M-17 -14C-19 0 -16 13 -7 20C-1 26 7 28 12 25C19 20 23 11 23 2C24 -5 23 -12 21 -18L-12 -22Z', '#f0b98f', ['M-20 -16H-9C-10 4 -4 17 9 22C14 21 18 17 22 9L26 12L12 32H-24Z', 'M-20 -24H26V-8C14 -12 0 -11 -12 -3Z'], [], { sc: '#cf8a66' });
  flat('M-3 11L3 10L2 13L-3 14Z', '#e39a78');
  for (const [x, w] of [[4.5, 1], [17.5, 0.82]]) {
    flat(`M${x - 5 * w} 0L${x + 5 * w} 0L${x + 4.6 * w} 6C${x + 2 * w} 8.5 ${x - 2 * w} 8.5 ${x - 4 * w} 6Z`, '#fff8f0');
    flat(circ(x + 1.3 * w, 3.6, 4.4, 0.66 * w), eye);
    flat(circ(x + 1.5 * w, 4, 2.5, 0.62 * w), INK);
    flat(circ(x + 2.5 * w, 1.9, 1.1), '#ffffff');
    line(`M${x - 5.5 * w} 1.5L${x - 3 * w} -.8L${x + 5.5 * w} -.3`, 2.6);
    line(`M${x - 2.5 * w} 8.3L${x + 3 * w} 8.3`, 1.1, '#8a4a32');
  }
  line('M14 5L16.5 11.5L12.5 12.5', 1.6, '#8a4a32');
  line('M6 18.5L14 17.3', 2.1, '#6a3226');
  line('M8 21.5L12 21', 1.1, '#b06a4c');
}
const brows = () => flat('M-3 -8.5L9.5 -4.5L9.5 -1.6L-3.5 -4.8ZM13 -4.5L23.5 -8.5L23.5 -5L13 -1.6Z', '#3a1c10');

/** An open steel helm with a brow band and a nose guard. */
function helm(h: Helmet) {
  const trim = h.trim ?? h.col;
  ink('M-23 19C-31 -14 -21 -35 3 -36C25 -35 33 -16 28 10L23 18L21 7L23 -3L-7 -3L-10 6L-7 17L-14 23Z', h.col, ['M-32 24V-16C-24 -24 -16 -14 -17 -4L-15 26Z', 'M21 -36C36 -20 32 6 24 20V-4L26 -10C28 -18 26 -28 21 -36Z'], ['M6 -31C14 -30 19 -25 21 -17L13 -19Z', 'M-16 2L-12 1L-13 13L-16 14Z']);
  ink('M-27 -11C-10 -16 14 -16 30 -11L29 -3C14 -7 -8 -7 -27 -3Z', trim, ['M-28 -6C-8 -10 14 -10 30 -6V0H-28Z'], [], { w: 3.4 });
  for (const x of [-21, -12, -3, 21]) flat(circ(x, -9.5 - (x === -3 ? 0.8 : 0), 1.3), INK);
  ink('M1 -37H7C12 -30 15 -20 15.5 -12L15 4L12 9L9 4L8 -12C7 -21 5 -30 1 -37Z', trim, ['M0 -38H4C8 -28 11 -14 11.5 10L7 6Z'], [], { w: 3.2 });
}
/** A dark or furry hood round the face. */
function cowl(col: string) {
  ink('M-23 19C-31 -14 -21 -34 3 -34C25 -34 33 -16 28 10L23 18L21 7L23 -5L-7 -5L-10 6L-7 17L-14 23Z', col, ['M-32 24V-16C-24 -24 -16 -14 -17 -4L-15 26Z'], ['M-16 2L-12 1L-13 13L-16 14Z']);
}

/** The drawings under (`false`) and over the face. */
const SHAPES: Record<Helmet['shape'], (h: Helmet) => void> = {
  hood(h) {
    ink('M-20 22C-34 -8 -26 -42 4 -44C30 -44 38 -14 28 14L22 20L22 2C22 -12 14 -18 4 -18C-6 -18 -12 -10 -12 0L-8 18Z', h.col, ['M-36 24V-20C-26 -36 -12 -40 4 -40C-16 -28 -18 -8 -12 24Z', 'M22 2C22 -12 14 -18 4 -18C-6 -18 -12 -10 -12 0L-17 -4C-12 -24 24 -26 26 -2L28 14Z'], ['M10 -38C20 -34 26 -26 28 -16L22 -22Z']);
  },
  cap(h) {
    hair();
    ink('M-26 -10C-30 -34 -12 -46 4 -45C22 -44 32 -30 29 -13C12 -20 -10 -19 -26 -10Z', h.col, ['M-32 -8V-40H-12C-20 -30 -20 -18 -18 -10Z'], ['M10 -39C18 -37 23 -31 24 -25L17 -28Z']);
    line('M4 -44C2 -34 2 -26 3 -18M-14 -37C-12 -28 -11 -22 -11 -16M21 -36C20 -28 20 -22 19 -17', 1.8);
    ink('M-28 -8C-10 -18 14 -19 31 -12L30 -5C14 -11 -10 -10 -27 -1Z', shade(h.col, 0.15), ['M-28 -3C-10 -13 14 -14 31 -8V0H-28Z'], [], { w: 3.4 });
  },
  circlet(h) {
    hair();
    ink('M-24 -13C-8 -20 14 -20 28 -14L27 -8C14 -13 -8 -13 -23 -6Z', h.col, ['M-24 -9C-8 -16 14 -16 28 -11V-6H-24Z'], [], { w: 3 });
    ink('M8 -25L14 -16L8 -8L2 -16Z', h.trim ?? h.col, ['M8 -25L2 -16L8 -8Z'], [], { w: 3 });
  },
  halo(h) {
    hair();
    glow(3, -55, 40, h.col, 0.55);
    for (const [w, col] of [[8, INK], [5.5, h.col], [2.2, '#fff3b0']] as const) ring(1, -54, 23, w, col, 6);
    if (!h.trim) return;
    // A second ring of stars.
    for (let i = 0; i < 5; i++) {
      const x = -26 + i * 13.5;
      px(x, -64 - Math.sin((i / 4) * Math.PI) * 14, i === 2 ? 1.1 : 0.8, () => ink('M0 -9L2.6 -2.6L9 0L2.6 2.6L0 9L-2.6 2.6L-9 0L-2.6 -2.6Z', i % 2 ? h.col : (h.trim ?? h.col), [], [], { w: 3 }));
    }
  },
  crown(h) {
    hair();
    if (h.flames) for (const [x, y, s, r] of [[-16, -30, 0.9, -0.3], [-3, -36, 1.2, -0.05], [11, -36, 1.05, 0.15], [23, -28, 0.8, 0.4]]) flame(x, y, s, r, h.flames);
    ink('M-24 -12L-29 -36L-15 -25L-7 -44L3 -27L14 -44L20 -26L33 -35L29 -13C13 -20 -8 -20 -24 -12Z', h.col, ['M-31 -46H-13L-11 -10H-31Z', 'M-26 -17C-8 -24 13 -24 31 -17V-6H-26Z'], ['M13 -38L17 -25L10 -25Z']);
    ink('M4 -25L9 -18.5L4 -12L-1 -18.5Z', h.trim ?? h.col, [], [], { w: 2.6 });
  },
  helm,
  horned(h) {
    for (const [x, y, m] of [[-20, -8, 1], [25, -9, -0.86]])
      px(x, y, 1, () => {
        ink('M8 -6C-8 -3 -21 -10 -22 -24C-22 -31 -19 -37 -14 -42C-15 -31 -8 -21 9 -19Z', BONE, ['M-14 -42C-26 -30 -24 -14 -10 -7L8 -5V-10C-8 -9 -19 -18 -14 -42Z'], [], { w: 4.2 });
        line('M1 -6L2 -18M-6 -7L-3 -19M-13 -11L-8 -21', 1.5, '#9a8a62');
      }, m);
    helm(h);
  },
  winged(h) {
    helm(h);
    const wing = 'M4 4C-8 2 -18 -8 -22 -30L-13 -22L-13 -34L-5 -24L-3 -34L4 -20C8 -12 8 -4 4 4Z';
    px(-20, -8, 1, () => ink(wing, '#fbf6ea', ['M4 4C-8 2 -18 -8 -22 -30C-14 -14 -4 -8 6 -6Z'], [], { w: 3.8 }));
    px(27, -9, 0.9, () => ink(wing, '#fbf6ea', ['M4 4C-8 2 -18 -8 -22 -30C-14 -14 -4 -8 6 -6Z'], [], { w: 3.8 }), -1);
  },
  wolf(h) {
    cowl(shade(h.col, -0.1));
    for (const [x, r] of [[-15, -0.35], [21, 0.3]]) at(x, -30, r, () => ink('M-9 6L-3 -20L9 4Z', h.col, ['M-9 6L-3 -20L-2 6Z']));
    ink('M-24 -10C-28 -32 -10 -43 6 -42C22 -40 30 -30 32 -20L44 -13L41 -6L30 -5L24 -9L-4 -8Z', h.col, ['M-28 -4V-32C-16 -16 4 -14 44 -11V0H-28Z'], ['M4 -37C12 -37 19 -33 22 -28L12 -30Z']);
    flat('M39 -14L45 -12L41 -9Z', INK);
    glowEye(14, -22, 0.8, '#ffe04a');
    flat('M36 -6L33 2L30 -5ZM28 -6L25 1L22 -7ZM18 -8L15 0L12 -8ZM6 -8L3 0L0 -8Z', '#fff4d8');
  },
  dragon(h) {
    cowl(shade(h.col, -0.25));
    for (const [x, y, r, s] of [[-20, -26, -0.9, 1.5], [-10, -36, -0.55, 1.7]]) spike(x, y, r, s, '#c9b98a');
    ink('M-24 -8C-30 -32 -12 -45 6 -44C24 -42 32 -30 34 -22L48 -14L44 -6L31 -4L24 -9L-6 -8Z', h.col, ['M-28 -2V-32C-16 -16 4 -14 48 -11V0H-28Z'], ['M4 -39C12 -39 20 -35 24 -29L12 -31Z']);
    line('M-6 -40L-2 -30M4 -42L8 -32M-16 -34L-10 -26', 1.8, shade(h.col, -0.45));
    glowEye(16, -23, 0.95, h.trim ?? '#ffe04a');
    flat('M41 -6L38 3L34 -5ZM30 -5L27 3L23 -8ZM16 -9L13 0L10 -9ZM2 -9L-1 0L-4 -9Z', '#fff4d8');
  },
  mask(h) {
    hair();
    ink('M-9 -10C2 -16 18 -16 27 -10C28 2 26 8 22 12L16 9L10 13L4 9L-3 12C-8 6 -10 -2 -9 -10Z', h.col, ['M-10 -14H-2C-4 -4 0 6 6 14H-10Z'], [], { w: 3.6 });
    flat('M-3 -4L10 0L8 6C3 7 -2 4 -3 -4ZM26 -5L15 0L16 6C22 6 26 2 26 -5Z', INK);
    flat(circ(5, 2, 1.9), h.eye ?? '#ff3a24');
    flat(circ(19, 2, 1.7), h.eye ?? '#ff3a24');
  },
  skullcap(h) {
    cowl('#4b4754');
    px(4, -26, 1.75, () => skull(0, 0, 1, h.eye));
  },
  ram(h) {
    cowl('#4b4754');
    const horn = (x: number, y: number, m: number, s: number) =>
      px(x, y, s, () => {
        ink('M8 -10C-6 -26 -36 -22 -38 2C-39 22 -18 28 -11 14C-7 4 -16 -2 -22 3C-22 -10 -8 -8 2 6Z', '#a58a64', ['M-38 2C-39 22 -18 28 -11 14C-16 18 -28 18 -30 4C-30 -6 -20 -14 -10 -12L4 -2V6C-8 -8 -22 -10 -22 3L-28 4Z'], [], { w: 4.4 / s });
        line('M-2 -15L-4 -4M-12 -20L-12 -9M-23 -18L-18 -8M-32 -10L-23 -4M-37 1L-27 4M-34 14L-24 8M-24 21L-20 9', 1.7, '#5d4830');
      }, m);
    horn(24, -22, -1, 0.55);
    ink('M-22 -13C-26 -33 -10 -42 5 -41C19 -40 27 -33 28 -24L38 -13L36 -6L29 -5L26 0L22 -6L18 -1L14 -7L9 -2L5 -8L-1 -5L-4 -10C-11 -7 -17 -8 -22 -13Z', h.col, ['M-26 -6V-32C-19 -18 -8 -13 6 -12L38 -9V2H-26Z', 'M26 -30L38 -13L31 -14Z'], ['M2 -37C11 -37 18 -34 21 -29C14 -32 7 -32 1 -31Z']);
    flat('M3 -26C8 -31 16 -28 16 -21C12 -14 4 -15 2 -19ZM22 -27C26 -28 28 -24 27 -20L23 -18C20 -20 20 -24 22 -27Z', INK);
    flat('M32 -15L35 -11L31 -10.5Z', INK);
    line('M-8 -36L-4 -30L-7 -26', 1.5, '#8d8266');
    horn(-15, -20, 1, 0.8);
  },
};

export function drawHead(step: number, path?: Path) {
  const h = HELMETS[itemId('helmet', step, path)];
  // Helms and cowls stand open in front of a dark lining.
  if (['helm', 'horned', 'winged', 'wolf', 'dragon', 'skullcap', 'ram', 'hood'].includes(h.shape)) ink('M-24 -10C-27 12 -19 23 -8 27L20 24L26 -10Z', shade(h.shape === 'helm' || h.shape === 'horned' ? h.col : '#4b4754', -0.42));
  face(h.eye ?? '#5a3a22');
  if (h.shape === 'mask') return SHAPES.mask(h);
  if (['helm', 'horned', 'winged', 'skullcap', 'ram', 'wolf', 'dragon'].includes(h.shape)) brows();
  SHAPES[h.shape](h);
  if (['hood', 'cap', 'circlet', 'halo', 'crown'].includes(h.shape)) brows();
  if (path === 'dark') {
    glow(5, 4, 9, h.eye ?? '#ff3a24', 0.5);
    glow(18, 4, 8, h.eye ?? '#ff3a24', 0.5);
  }
}
