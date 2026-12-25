import { at, circ, flame, flat, glow, INK, ink, line, px, skull } from './brush';
import { drawWeapon } from './weapons';
import type { SkillId } from '../game/skills';

/** Small pictures for the buttons and the ground, drawn into about 60 units around the origin. */
export const ICONS = {
  strike() {
    flat('M-26 -14C-6 -30 22 -22 27 8C16 -8 -4 -14 -26 -14Z', '#ffe9a8');
    at(-14, 16, 0.78, () => px(0, 0, 0.42, () => drawWeapon(1)));
  },
  whirl() {
    for (let i = 0; i < 3; i++)
      at(0, 0, (i / 3) * Math.PI * 2, () => ink('M4 -4C10 -20 2 -28 -14 -27C-2 -36 24 -28 22 -4C18 2 8 2 4 -4Z', '#dbe6f2', ['M4 -4C10 -20 2 -28 -14 -27C6 -30 16 -20 12 0Z'], [], { w: 3.6 }));
    ink(circ(0, 0, 6), '#d9a53a', [], [], { w: 3.4 });
  },
  heal() {
    ink('M0 24C-32 2 -24 -22 -11 -21C-5 -20 0 -14 0 -10C0 -14 5 -20 11 -21C24 -22 32 2 0 24Z', '#4ad07a', ['M0 24C-32 2 -24 -22 -11 -21L-6 -19C-16 -10 -12 8 0 24Z'], ['M11 -15C17 -14 19 -8 17 -2L12 -8Z']);
    ink('M-4 -10H4V-3H11V5H4V12H-4V5H-11V-3H-4Z', '#ffffff', [], [], { w: 2.6 });
  },
  bolt() {
    at(0, 0, -0.9, () => {
      flame(0, 6, 1.7, 0);
      ink(circ(0, 6, 10), '#fff3b0', [], [], { nl: true });
      flat(circ(0, 6, 6), '#ffffff');
    });
  },
  coin() {
    ink(circ(0, 0, 22), '#ffc93a', ['M-24 -24H-6V24H-24Z'], ['M8 -16C14 -13 17 -7 17 0L11 -4Z']);
    ink('M0 -11L7 0L0 11L-7 0Z', '#ffe99a', ['M0 -11L-7 0L0 11Z'], [], { w: 2.6 });
  },
  loot() {
    ink('M-9 -14C-26 -2 -28 24 -14 24H15C28 24 26 -2 10 -14Z', '#a8713f', ['M-9 -14C-26 -2 -28 24 -14 24H-6C-14 10 -10 -4 -2 -14Z'], ['M10 -6C17 0 19 8 18 14L12 4Z']);
    ink('M-12 -24C-6 -20 6 -20 13 -24L9 -13H-8Z', '#c08a52', ['M-12 -24L-8 -13H-2L-4 -22Z']);
    line('M-10 -13H11', 4, '#ffe15a');
    px(1, 7, 0.75, () => skull(0, 0, 1, '#3a2a30'));
  },
  gear() {
    at(-15, 17, 0.8, () => px(0, 0, 0.44, () => drawWeapon(1)));
    ink('M-4 -4C4 -4 10 -8 12 -11C15 -8 21 -4 28 -4C30 12 22 24 12 29C2 24 -6 12 -4 -4Z', '#3f7fd0', ['M-4 -4C4 -4 10 -8 12 -11V29C2 24 -6 12 -4 -4Z']);
    line('M12 -4V20M3 6H21', 3.4, '#ffe15a');
  },
  skills() {
    ink('M0 -14C-8 -22 -20 -22 -28 -19V18C-20 15 -8 15 0 22C8 15 20 15 28 18V-19C20 -22 8 -22 0 -14Z', '#f1e3c0', ['M0 -14C-8 -22 -20 -22 -28 -19V18C-20 15 -8 15 0 22Z']);
    line('M0 -13V20', 2.6);
    px(14, 0, 0.45, () => flame(0, 6, 1.4, 0));
    line('M-22 -11C-16 -13 -10 -12 -6 -9M-22 -2C-16 -4 -10 -3 -6 0M-22 7C-16 5 -10 6 -6 9', 2, '#8a6a4a');
  },
  awards() {
    ink('M-16 -22H-28C-28 -6 -20 2 -10 3M16 -22H28C28 -6 20 2 10 3', '#d99a2b', [], [], { w: 4 });
    ink('M-17 -26H17C18 -6 12 6 4 9V16H13V25H-13V16H-4V9C-12 6 -18 -6 -17 -26Z', '#ffc93a', ['M-17 -26H-6C-6 -8 -4 4 0 9V25H-13V16H-4V9C-12 6 -18 -6 -17 -26Z'], ['M10 -21H13C13 -12 11 -6 8 -2Z']);
    flat('M0 -20L2.6 -13L10 -13L4 -8.5L6 -1L0 -5.5L-6 -1L-4 -8.5L-10 -13L-2.6 -13Z', INK, 0.75);
  },
  fire0: () => campfire(0),
  fire1: () => campfire(1),
  fireball() {
    glow(0, 0, 44, '#ff6a14', 0.8);
    at(4, 0, Math.PI / 2, () => {
      flame(0, 10, 1.9, Math.PI, ['#ff5a14', '#ffd23a']);
      flat(circ(0, 0, 11), '#ffd23a');
      flat(circ(0, 0, 6), '#ffffff');
    });
  },
} satisfies Record<SkillId | string, () => void>;
export type IconId = keyof typeof ICONS;

function campfire(lean: 0 | 1) {
  glow(0, -26, 90, '#ff8a2a', 0.55);
  flame(-13, -8, 1.3, lean ? -0.3 : -0.12);
  flame(14, -8, lean ? 1.5 : 1.2, 0.2);
  flame(0, -10, lean ? 2.1 : 2.4, lean ? 0.08 : -0.06);
  for (const r of [1.25, -1.25]) at(0, -5, r, () => ink('M-6 -28H6V28H-6Z', '#7a4a2c', ['M-8 -30H-1V30H-8Z'], [], { w: 4 }));
  for (const x of [-32, -18, 20, 33]) ink(circ(x, 2, 7, 1.3), '#8a8f99', [`M${x - 11} 2H${x + 11}V12H${x - 11}Z`], [], { w: 3.4 });
}
