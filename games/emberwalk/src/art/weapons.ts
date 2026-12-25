import { at, BONE, circ, flame, flat, glow, ink, line, px, ring, shade, skull, spike } from './brush';
import { itemId, type Path } from '../game/items';

/** The twenty weapons, held at the origin with the blade up. */

type Shape = 'rusty' | 'sword' | 'broad' | 'jagged' | 'axe' | 'mace' | 'hammer' | 'cleaver' | 'scythe';
interface Weapon {
  shape: Shape;
  blade: string;
  guard: string;
  grip: string;
  /** A light down the blade. */
  core?: string;
  flames?: readonly [string, string];
  glow?: string;
  runes?: string;
  /** A skull or a gem on the guard. */
  skull?: string;
  gem?: string;
  size?: number;
}

const HOLY = ['#ff9d1e', '#ffe15a'] as const;
const HELL = ['#d01d24', '#ff6a3a'] as const;
const DRAGONFIRE = ['#ff5a14', '#ffd23a'] as const;
const SOUL = ['#7a2ad0', '#d58aff'] as const;

const WEAPONS: Record<string, Weapon> = {
  weapon0: { shape: 'rusty', blade: '#c3c9d2', guard: '#8d7a66', grip: '#6b4027' },
  weapon1: { shape: 'sword', blade: '#c9d0da', guard: '#7d828c', grip: '#6b4027' },
  weapon2light: { shape: 'sword', blade: '#eef3f8', guard: '#d9a53a', grip: '#2f5fa8', gem: '#3f8fe0' },
  weapon3light: { shape: 'mace', blade: '#e8c25a', guard: '#d9a53a', grip: '#2f5fa8', glow: '#ffd76a' },
  weapon4light: { shape: 'broad', blade: '#ffe9a8', guard: '#d9a53a', grip: '#2f5fa8', core: '#ffffff', gem: '#ff9d5a', glow: '#ffd76a' },
  weapon5light: { shape: 'axe', blade: '#f6f1e2', guard: '#d9a53a', grip: '#e8dcc0', core: '#ffd76a', gem: '#5ab0ff', glow: '#ffe9a8' },
  weapon6light: { shape: 'broad', blade: '#ffd13f', guard: '#e0a02c', grip: '#2f5fa8', core: '#fff6c8', flames: HOLY, gem: '#3f8fe0', glow: '#ff9d1e' },
  weapon7light: { shape: 'broad', blade: '#fff3c0', guard: '#ffd13f', grip: '#7a4ac0', core: '#ffffff', flames: ['#ffd13f', '#ffffff'], gem: '#8af0ff', glow: '#ffe15a', size: 1.12 },
  weapon2neutral: { shape: 'axe', blade: '#aab5c2', guard: '#7a4a2c', grip: '#7a4a2c' },
  weapon3neutral: { shape: 'axe', blade: '#a4e8ff', guard: '#5a7ab0', grip: '#5a4a6a', core: '#ffffff', glow: '#4ec3ff' },
  weapon4neutral: { shape: 'hammer', blade: '#8f9bb0', guard: '#7a4a2c', grip: '#7a4a2c', runes: '#ffe15a', glow: '#6ab0ff' },
  weapon5neutral: { shape: 'broad', blade: '#46cdd8', guard: '#aab5c2', grip: '#7a4a2c', runes: '#e8ffff', gem: '#35d0c0', glow: '#1fa9b8' },
  weapon6neutral: { shape: 'jagged', blade: '#5fae6a', guard: '#c9a24a', grip: '#2f6b47', core: '#d0ffb0', gem: '#ffe04a', glow: '#4ad07a' },
  weapon7neutral: { shape: 'jagged', blade: '#d8e0ea', guard: '#c9a24a', grip: '#7a2c1c', core: '#ff8a2a', flames: DRAGONFIRE, runes: '#ff6a1a', glow: '#ff6a14', size: 1.12 },
  weapon2dark: { shape: 'cleaver', blade: BONE, guard: '#5b5367', grip: '#4a2c2c' },
  weapon3dark: { shape: 'jagged', blade: '#6a9a3a', guard: '#5b5367', grip: '#3a2a44', core: '#c8ff5a', glow: '#7aff4a' },
  weapon4dark: { shape: 'axe', blade: '#6a6478', guard: '#4a4456', grip: '#4a2c2c', core: '#ff4a2a', skull: '#ff3a24' },
  weapon5dark: { shape: 'jagged', blade: '#4a1a24', guard: '#5b5367', grip: '#7d1b26', core: '#ff4a2a', flames: HELL, skull: '#ff3a24', glow: '#d01d24' },
  weapon6dark: { shape: 'scythe', blade: '#8a7aa8', guard: '#5b5367', grip: '#3a2a44', core: '#d58aff', skull: '#d58aff', glow: '#7a2ad0' },
  weapon7dark: { shape: 'jagged', blade: '#241a34', guard: '#6a5a7e', grip: '#5a1030', core: '#d58aff', flames: SOUL, skull: '#ff3a24', glow: '#a02ad0', size: 1.14 },
};

function flamesAlong(col: readonly [string, string], width: number) {
  const spots = [[-9, -26, 0.6, -0.7], [-9, -46, 0.8, -0.6], [-10, -66, 0.9, -0.5], [-7, -86, 0.8, -0.4], [9, -36, 0.5, 0.7], [9, -60, 0.65, 0.6], [7, -82, 0.65, 0.5], [0, -104, 0.8, 0]];
  for (const [x, y, s, r] of spots) flame(x * width, y, s, r, col);
}

function guard(w: Weapon) {
  if (w.skull) {
    ink('M-4 -8C-16 -6 -26 -12 -24 -28C-19 -20 -12 -18 0 -18C12 -18 19 -20 24 -28C26 -12 16 -6 4 -8Z', w.guard, ['M-24 -28C-26 -12 -16 -6 -4 -8H4C16 -6 26 -12 24 -28C23 -16 12 -12 0 -12C-12 -12 -23 -16 -24 -28Z']);
    skull(0, -14, 0.78, w.skull);
  } else {
    ink('M0 -9C-10 -8 -19 -11 -24 -22C-16 -20 -8 -19 0 -19C8 -19 16 -20 24 -22C19 -11 10 -8 0 -9Z', w.guard, ['M-24 -22C-19 -11 -10 -8 0 -9C10 -8 19 -11 24 -22C18 -15 8 -13 0 -13C-8 -13 -18 -15 -24 -22Z'], ['M-14 -18L-4 -18L-4 -16L-12 -16Z']);
    if (w.gem) ink('M0 -22L6 -14.5L0 -7L-6 -14.5Z', w.gem, ['M0 -22L-6 -14.5L0 -7Z'], [], { w: 3 });
  }
}

function haft(w: Weapon, top: number) {
  ink(`M-3.6 ${top}H3.6L3.2 27H-3.2Z`, w.grip, [`M-5 ${top - 2}H-1V28H-5Z`]);
}

const SHAPES: Record<Shape, (w: Weapon) => void> = {
  rusty(w) {
    ink('M-5 -12L-6 -50L-4 -54L-6 -60L-5 -84L1 -99L6 -84L6 -44L4 -40L6 -36L5 -12Z', w.blade, ['M-8 -12V-100H0V-12Z'], ['M3 -82L5 -80V-50L3 -52Z']);
    flat('M1 -99L6 -84V-68L1 -74L-3 -66L-5 -80ZM-5 -34L0 -30L-1 -22L-5 -24ZM2 -56L6 -60V-48Z', '#a8602c');
    line('M0 -16V-76', 1.4, '#7d848f');
    ink('M-17 -15C-19 -19 -13 -20 -11 -16L11 -16C13 -20 19 -19 17 -15L15 -8C9 -10 -9 -10 -15 -8Z', w.guard, ['M-20 -11H20V-5H-20Z'], ['M-10 -15H6V-13H-10Z']);
  },
  sword(w) {
    ink('M-6 -12L-6 -84L0 -100L6 -84L6 -12Z', w.blade, ['M-8 -12V-102H0V-12Z'], ['M3 -20V-80L5 -78V-20Z']);
    guard(w);
  },
  broad(w) {
    if (w.flames) flamesAlong(w.flames, 1);
    ink('M-8 -12L-9 -84L0 -106L9 -84L8 -12Z', w.blade, ['M-10 -12V-106H-2V-12Z'], ['M4 -20V-82L7 -80V-20Z']);
    if (w.core) line('M1 -16V-92', 3, w.core);
    if (w.runes) for (let i = 0; i < 5; i++) ring(1, -28 - i * 13, 3, 2, w.runes);
    guard(w);
  },
  jagged(w) {
    if (w.flames) flamesAlong(w.flames, 1);
    ink('M-7 -12L-9 -30L-14 -36L-8 -42L-10 -62L-15 -70L-8 -76L0 -108L8 -76L14 -68L9 -60L8 -40L13 -32L8 -26L7 -12Z', w.blade, ['M-16 -12V-110H-3V-12Z'], ['M3 -88L6 -74L5 -52L3 -52Z']);
    if (w.core) {
      line('M1 -16L-1 -34L2 -50L0 -70L1 -96', 4, w.core);
      line('M1 -16L-1 -34L2 -50L0 -70L1 -96', 1.6, shade(w.core, 0.6));
    }
    guard(w);
  },
  cleaver(w) {
    ink('M-6 -12L-7 -30L-12 -36L-6 -42L-8 -96L8 -102C24 -88 26 -56 14 -34L8 -28L6 -12Z', w.blade, ['M-14 -10V-104H0L-1 -10Z'], ['M12 -92C18 -84 19 -68 14 -54L10 -56Z']);
    for (const y of [-52, -66, -80]) flat(circ(2, y, 3), '#5b4a44');
    guard({ ...w, skull: undefined });
  },
  axe(w) {
    haft(w, -100);
    ink('M3 -98C28 -110 42 -78 32 -52C22 -62 12 -64 3 -62Z', w.blade, ['M3 -80L38 -62L32 -50L3 -62Z'], ['M12 -96C22 -98 28 -88 30 -78L22 -84Z']);
    ink('M-3 -96C-18 -100 -26 -84 -24 -66C-16 -72 -10 -72 -3 -70Z', w.blade, ['M-26 -66V-84L-3 -78V-68Z']);
    if (w.core) line('M31 -88C35 -78 34 -66 31 -58', 3, w.core);
    ink('M-6 -102H6V-58H-6Z', w.guard, ['M-8 -104H0V-56H-8Z']);
    if (w.skull) skull(0, -80, 0.9, w.skull);
    else if (w.gem) ink('M0 -88L6 -80L0 -72L-6 -80Z', w.gem, ['M0 -88L-6 -80L0 -72Z'], [], { w: 3 });
  },
  mace(w) {
    haft(w, -78);
    for (let i = 0; i < 7; i++) spike(Math.cos((i / 7) * 6.283) * 15, -90 + Math.sin((i / 7) * 6.283) * 15, (i / 7) * 6.283 + Math.PI / 2, 0.8, '#f6f1e2');
    ink(circ(0, -90, 17), w.blade, ['M-20 -90H20V-70H-20Z'], ['M4 -103C11 -101 14 -96 14 -90L9 -92Z']);
    ink('M0 -99L6 -90L0 -81L-6 -90Z', '#fff6c8', [], [], { w: 3 });
    guard(w);
  },
  hammer(w) {
    haft(w, -96);
    ink('M-26 -104H28V-68H-26Z', w.blade, ['M-28 -84H30V-66H-28Z'], ['M10 -100H24V-94H10Z']);
    ink('M-32 -108H-20V-64H-32Z', w.guard, ['M-34 -84H-18V-62H-34Z']);
    ink('M20 -108H33V-64H20Z', w.guard, ['M18 -84H35V-62H18Z']);
    if (w.runes) line('M4 -98L-6 -84H4L-4 -72', 3, w.runes);
  },
  scythe(w) {
    haft(w, -100);
    ink('M-6 -98C20 -116 58 -96 62 -54C46 -74 22 -82 -4 -78Z', w.blade, ['M-6 -88C24 -96 50 -82 62 -54C46 -74 22 -82 -4 -78Z'], ['M10 -102C28 -102 42 -92 48 -82C36 -92 22 -96 10 -96Z']);
    if (w.core) line('M4 -83C26 -86 46 -76 57 -62', 2.4, w.core);
    skull(0, -90, 0.95, w.skull);
  },
};

export function drawWeapon(step: number, path?: Path) {
  const w = WEAPONS[itemId('weapon', step, path)];
  px(0, 0, w.size ?? 1, () => {
    if (w.glow) glow(0, -62, 80, w.glow, 0.5);
    SHAPES[w.shape](w);
  });
  // The grip in the hand, wound with leather, and its end.
  ink('M-3.6 -8H3.6L3.2 27H-3.2Z', w.grip, ['M-5 -9H-1V28H-5Z']);
  for (let y = -5; y < 27; y += 5) line(`M-3.4 ${y}L3.4 ${y + 3}`, 1.5);
  if (path === 'dark') ink('M-6 27H6L4 33L0 41L-4 33Z', BONE, ['M-7 26H-1V42H-7Z'], [], { w: 3.6 });
  else at(0, 31, 0, () => ink(circ(0, 0, 5.6), w.guard, ['M-7 -6H-2V7H-7Z'], [], { w: 3.6 }));
}
