import { at, BONE, flat, glow, ink, line, px, shade, skull } from './brush';
import { GOLD_WING, WHITE_WING, wing, type WingColours } from './wings';
import { itemId, type Path } from '../game/items';

/** The twenty suits of armour, in the parts the hero is put together from. */

export interface Outfit {
  /** What the skirt, knees and gloves are cut like. */
  cut: 'cloth' | 'light' | 'neutral' | 'dark';
  main: string;
  arm: string;
  trim: string;
  leg: string;
  boot: string;
  glove: string;
  belt: string;
  chest: 'rags' | 'vest' | 'mail' | 'plate' | 'sun' | 'scale' | 'runes' | 'ribs' | 'spikes';
  shoulders?: 'plain' | 'fur' | 'skull' | 'spike';
  cape?: string;
  wings?: { colours: WingColours; size: number };
  aura?: string;
  skirt: string;
}

const SKIN = '#eeb68c';
const base = {
  cloth: { cut: 'cloth', main: '#ddd0ae', arm: '#ddd0ae', trim: '#c9d2dc', leg: '#6d5c43', boot: '#6e3f25', glove: SKIN, belt: '#6a3a20', chest: 'vest', skirt: '#ddd0ae' },
  light: { cut: 'light', main: '#f4efe4', arm: '#ece6da', trim: '#d99a2b', leg: '#e2dccf', boot: '#f1ece2', glove: '#ece6da', belt: '#9a5a2c', chest: 'plate', skirt: '#2f69b8', shoulders: 'plain' },
  neutral: { cut: 'neutral', main: '#357a50', arm: '#97a3b1', trim: '#c9d2dc', leg: '#4a4f58', boot: '#6e3f25', glove: '#7a4a2c', belt: '#6a3a20', chest: 'scale', skirt: '#2f6b47', shoulders: 'plain' },
  dark: { cut: 'dark', main: '#46424f', arm: '#4b4754', trim: '#77717f', leg: '#3b3743', boot: '#4b4754', glove: '#35313c', belt: '#2e2a34', chest: 'ribs', skirt: '#b01f28', shoulders: 'plain' },
} satisfies Record<string, Outfit>;

const OUTFITS: Record<string, Outfit> = {
  armour0: { ...base.cloth, chest: 'rags' },
  armour1: base.cloth,
  armour2light: { ...base.light, main: '#d5dbe2', arm: '#c9d0d8', leg: '#8a8f99', boot: '#8a5a34', chest: 'mail', trim: '#b9c2cc', skirt: '#4a7ab8' },
  armour3light: { ...base.light, trim: '#aab5c2', chest: 'plate' },
  armour4light: { ...base.light, chest: 'sun', cape: '#2f69b8' },
  armour5light: { ...base.light, main: '#f0cf72', arm: '#e8c25a', trim: '#fff3c0', boot: '#e8c25a', glove: '#e8c25a', chest: 'sun', cape: '#c23a3a', skirt: '#c23a3a' },
  armour6light: { ...base.light, chest: 'sun', cape: '#2f69b8', wings: { colours: WHITE_WING, size: 1 }, aura: '#ffd76a' },
  armour7light: { ...base.light, main: '#fffaf0', trim: '#ffcf4a', chest: 'sun', cape: '#7a5ad0', skirt: '#7a5ad0', wings: { colours: GOLD_WING, size: 1.18 }, aura: '#ffe15a' },
  armour2neutral: { ...base.neutral, main: '#8f99a5', arm: '#8a5a34', trim: '#6e7681', chest: 'mail', skirt: '#7a4a2c', shoulders: undefined },
  armour3neutral: { ...base.neutral, main: '#aab5c2', chest: 'plate', skirt: '#4a5a6a' },
  armour4neutral: { ...base.neutral, main: '#7fc4e0', arm: '#a4d8ee', leg: '#4a6a8a', boot: '#d9e8f0', trim: '#ffffff', chest: 'plate', skirt: '#3a6a9a', shoulders: 'fur', aura: '#4ec3ff' },
  armour5neutral: { ...base.neutral, shoulders: 'fur' },
  armour6neutral: { ...base.neutral, main: '#3a5a6a', arm: '#5a7a8a', chest: 'runes', skirt: '#1f7a88', shoulders: 'fur', cape: '#24505c', aura: '#1fa9b8' },
  armour7neutral: { ...base.neutral, main: '#c9862a', arm: '#d8a24a', leg: '#5a3a2a', trim: '#ffe15a', chest: 'runes', skirt: '#8a2c1c', shoulders: 'fur', cape: '#a8401c', aura: '#ff8a2a' },
  armour2dark: { ...base.dark, main: '#3a2f3a', arm: BONE, chest: 'ribs', trim: '#b9ac8c', boot: '#5a4038', skirt: '#5a4038', shoulders: undefined },
  armour3dark: { ...base.dark, main: '#3a3454', arm: '#4a4268', leg: '#2c2640', boot: '#3a3454', chest: 'mail', trim: '#6a5a9a', skirt: '#4a1a7a', cape: '#2c1a4a' },
  armour4dark: { ...base.dark, shoulders: 'skull', cape: '#b01f28' },
  armour5dark: { ...base.dark, main: '#3a4438', arm: '#4a5a44', chest: 'spikes', trim: '#8ab04a', skirt: '#3a5a2a', shoulders: 'spike', cape: '#2a3a24', aura: '#5a9a2a' },
  armour6dark: { ...base.dark, main: '#5a1c24', arm: '#4b2a34', chest: 'spikes', trim: '#ff6a3a', shoulders: 'skull', cape: '#b01f28', aura: '#c2202a' },
  armour7dark: { ...base.dark, main: '#241a34', arm: '#3a2c50', leg: '#241a34', boot: '#3a2c50', chest: 'ribs', trim: '#a06ad0', skirt: '#5a1a8a', shoulders: 'skull', cape: '#4a147a', aura: '#8a2ad0' },
};
export const outfit = (step: number, path?: Path) => OUTFITS[itemId('armour', step, path)];

/** What hangs behind the hero: wings, a cape, or the beginner's scarf. */
export function drawBack(o: Outfit) {
  if (o.aura) glow(0, -100, 118, o.aura, 0.3);
  if (o.wings) {
    const { colours, size } = o.wings;
    px(-12, -104, size, () => wing(1, colours));
    px(18, -104, size, () => wing(-0.86, colours));
  }
  if (o.cut === 'cloth') return ink('M-8 -116C-32 -114 -42 -98 -70 -96L-60 -89L-76 -78L-62 -78L-66 -68C-44 -72 -30 -90 -10 -98Z', '#2f7a3c', ['M-76 -78L-50 -86C-34 -92 -22 -102 -8 -106V-90L-66 -64Z']);
  if (!o.cape) return;
  if (o.cut === 'dark')
    ink('M-16 -112C-42 -92 -50 -52 -84 -24L-66 -28L-74 -8L-54 -22L-50 -4L-36 -20L-24 -6L-10 -20L28 -16L24 -100Z', o.cape, ['M-32 -90C-38 -62 -50 -40 -62 -28L-54 -20L-50 -4L-38 -20C-32 -44 -26 -60 -20 -80ZM-14 -80L-24 -6L30 -10V-90Z'], ['M-44 -66C-52 -48 -64 -34 -76 -26L-70 -26C-56 -36 -46 -50 -40 -66Z']);
  else ink('M-16 -112C-40 -84 -44 -46 -70 -18C-54 -20 -48 -8 -36 -14C-24 -4 -8 -14 24 -12L24 -100Z', o.cape, ['M-30 -90C-36 -60 -44 -36 -54 -16L-36 -8C-30 -40 -26 -60 -20 -80ZM-14 -80L-20 -8L30 -8V-90Z'], ['M-40 -66C-46 -46 -56 -30 -64 -21L-60 -20C-50 -32 -42 -50 -38 -66Z']);
}

function knee(o: Outfit, x: number) {
  ink(`M${x - 13} -34L${x - 10} -48L${x + 1} -58L${x + 11} -48L${x + 13} -34L${x} -26Z`, o.cut === 'light' ? o.trim : shade(o.arm, 0.12), [`M${x - 14} -60H${x - 3}L${x - 2} -24H${x - 14}Z`], [`M${x + 3} -52L${x + 8} -46L${x + 6} -42Z`]);
}
const furTop = (x: number) =>
  ink(`M${x} -34L${x - 1} -40L${x + 5} -38L${x + 9} -43L${x + 13} -38L${x + 19} -42L${x + 22} -37L${x + 27} -38L${x + 25} -28L${x + 19} -31L${x + 15} -26L${x + 10} -31L${x + 5} -26Z`, '#d9c8a2', [`M${x} -32H${x + 28}V-24H${x}Z`]);

/** The thighs end round at the knee, and the shins start round there; knee pads and patches cover the joint. */
export function drawBackThigh(o: Outfit) {
  ink('M-21 -72L-25 -42A10.5 10.5 0 0 0 -4 -42L1 -64Z', o.leg, ['M-28 -72H-16L-18 -30H-28Z', 'M-6 -66L-11 -30H4V-66Z']);
}

export function drawBackShin(o: Outfit) {
  ink('M-27 -26L-25 -42A10.5 10.5 0 0 1 -4 -42L-7 -26Z', o.leg, ['M-28 -54H-17L-18 -26H-28Z', 'M-9 -54L-12 -26H-2V-54Z']);
  if (o.cut === 'cloth') ink('M-27 -54L-4 -55L-3 -41L-26 -39Z', '#96734a', ['M-28 -56H-20L-19 -38H-28Z'], [], { w: 3 });
  ink('M-29 -34L-6 -34L-8 -16L-7 -2C-14 3 -28 3 -35 0C-37 -7 -29 -10 -28 -17Z', o.boot, ['M-36 -34H-22L-24 -14L-36 -4Z', 'M-36 -3H0V4H-36Z'], ['M-14 -30L-10 -30L-12 -16L-15 -14Z']);
  if (o.cut === 'cloth') {
    line('M-28 -26L-8 -21M-27 -18L-7 -13', 2);
    ink('M-32 -38H-4L-6 -28L-14 -32L-19 -25L-25 -31L-31 -27Z', '#8a5230', ['M-32 -38H-22V-24H-32Z']);
  } else if (o.cut === 'neutral') {
    furTop(-30);
    ink('M-25 -58C-18 -64 -8 -62 -5 -56L-8 -44C-14 -40 -20 -41 -24 -45Z', o.arm, ['M-28 -62H-18L-16 -40H-28Z']);
  } else {
    knee(o, -16);
    line('M-26 -13L-9 -13', 2.4, o.trim);
  }
}

export function drawFrontThigh(o: Outfit) {
  ink('M1 -70L6 -42A10.5 10.5 0 0 0 27 -42L22 -74Z', o.leg, ['M-2 -70H9L13 -30H4Z']);
}

export function drawFrontShin(o: Outfit) {
  ink('M9 -26L6 -42A10.5 10.5 0 0 1 27 -42L29 -26Z', o.leg, ['M4 -54H12L15 -26H4Z']);
  if (o.cut === 'cloth') ink('M5 -54L28 -55L29 -41L7 -39Z', '#96734a', ['M4 -56H12L14 -38H4Z'], [], { w: 3 });
  ink('M8 -34H31L29 -17C36 -11 47 -9 48 -2C42 3 17 3 10 0Z', o.boot, ['M6 -34H15L18 -14L12 0H6Z', 'M8 -3H50V4H8Z'], ['M24 -30L28 -30L27 -17L24 -16Z']);
  if (o.cut === 'cloth') {
    line('M9 -26L29 -21M10 -18L30 -13', 2);
    ink('M6 -38H34L32 -27L25 -32L19 -25L14 -31L8 -28Z', '#8a5230', ['M6 -38H14V-24H6Z']);
  } else if (o.cut === 'neutral') {
    furTop(7);
    ink('M7 -57C12 -64 22 -64 27 -58L26 -45C20 -40 14 -41 10 -44Z', o.arm, ['M4 -62H13L15 -40H6Z']);
  } else {
    knee(o, 18);
    line('M12 -13L30 -11', 2.4, o.trim);
  }
}

/** Colours of a sleeve below the elbow: bare skin for a beginner. */
const forearm = (o: Outfit) => (o.cut === 'cloth' ? { col: SKIN, ink: { sc: '#c98260' } } : { col: o.arm, ink: {} });

export function drawBackArm(o: Outfit) {
  const fore = forearm(o);
  ink('M-18 -114C-36 -112 -43 -94 -43 -80L-27 -75C-25 -86 -18 -92 -14 -98Z', o.arm, ['M-46 -100L-32 -96L-34 -74H-46ZM-20 -96L-26 -72H-32Z']);
  ink('M-42 -84L-26 -80L-28 -60L-42 -60Z', fore.col, ['M-46 -86H-37V-56H-46Z'], [], fore.ink);
  if (o.cut === 'cloth') ink('M-46 -88L-24 -82L-26 -73L-45 -78Z', '#ece2c6', ['M-46 -80L-24 -74V-70H-46Z']);
  else ink('M-46 -86L-26 -81L-28 -64L-36 -60L-44 -64Z', o.arm, ['M-48 -86H-38V-58H-48Z'], ['M-32 -80L-29 -79L-31 -67Z']);
  ink('M-43 -62C-46 -52 -42 -46 -35 -46C-28 -46 -25 -54 -28 -62Z', o.glove, ['M-46 -64H-38V-44H-46Z'], [], o.cut === 'cloth' ? { sc: '#c98260' } : {});
  line('M-38 -50V-55M-33 -49V-55', 1.5);
}

/** The weapon arm down to the hand; `weapon` is drawn in it, with the fingers closed over the grip. */
export function drawWeaponArm(o: Outfit, weapon: () => void) {
  const fore = forearm(o);
  ink('M17 -114C34 -112 41 -98 45 -86L32 -77C28 -86 18 -92 14 -98Z', o.arm, ['M12 -104L28 -88L32 -74H20Z']);
  ink('M32 -86L46 -88L63 -68L52 -57Z', fore.col, ['M28 -84L38 -84L54 -58H40Z'], [], fore.ink);
  if (o.cut === 'cloth') ink('M28 -84L45 -92L50 -83L34 -74Z', '#ece2c6', ['M30 -78L50 -86V-80L32 -72Z']);
  else ink('M29 -86L46 -92L60 -74L47 -62Z', o.arm, ['M26 -86L35 -88L51 -62H38Z'], ['M45 -88L55 -75L52 -73Z']);
  at(70, -57, 1.86, () => {
    weapon();
    const skin = o.cut === 'cloth' ? { sc: '#c98260' } : {};
    ink('M-10 -4C-11 4 -10 12 -8 17L4 18C10 18 11 14 10 10C12 7 12 3 10 1C11 -3 9 -6 5 -6L-5 -6Z', o.glove, ['M-12 -8H-5V20H-12Z', 'M-8 14H12V20H-8Z'], [], skin);
    line('M-2 .5H10M-2 6H11M-2 11.5H10', 1.7);
    ink('M-9 -5C-6 -9 2 -9 5 -5C6 -2 3 0 -1 -1L-8 1Z', o.glove, ['M-10 -2L4 -2V1H-10Z'], [], { ...skin, w: 3 });
  });
}

const CHESTS: Record<Outfit['chest'], (o: Outfit) => void> = {
  rags() {
    ink('M-18 -98L-6 -100L-5 -86L-17 -85Z', '#96734a', [], [], { w: 2.2 });
    line('M0 -100L6 -94M6 -100L0 -94M12 -90L18 -84M12 -84L18 -90', 1.8);
  },
  vest() {
    ink('M-22 -116C-31 -98 -24 -80 -25 -66L-6 -62L-7 -86L-12 -114Z', '#8a4f2c', ['M-32 -118H-18C-24 -96 -18 -80 -19 -60H-32Z']);
    ink('M22 -116C30 -98 22 -82 24 -66L13 -63L13 -90L14 -114Z', '#8a4f2c', ['M20 -118L30 -112L24 -62H18Z']);
    ink('M-20 -92L-10 -94L-9 -82L-19 -80Z', '#b08a55', [], [], { w: 2 });
    line('M0 -98L6 -92M6 -98L0 -92M3 -92V-82', 1.8);
  },
  mail(o) {
    for (let j = 0; j < 6; j++) for (let i = 0; i < 9; i++) line(`M${-20 + i * 5 + (j % 2) * 2.5} ${-104 + j * 7}q2 3 4 0`, 1.3, shade(o.main, -0.5));
  },
  plate(o) {
    line('M3 -100V-70M-14 -84C-6 -78 0 -80 3 -84C6 -80 14 -78 20 -84', 1.8, shade(o.main, -0.42));
    ink('M-20 -114C-10 -100 14 -100 20 -114L22 -106C14 -94 -10 -94 -22 -106Z', o.trim, ['M-24 -106C-8 -94 12 -94 24 -106V-90H-24Z'], [], { w: 3 });
  },
  sun(o) {
    line('M3 -100V-70M-14 -84C-6 -78 0 -80 3 -84C6 -80 14 -78 20 -84', 1.8, shade(o.main, -0.42));
    flat('M3 -98L7 -92L3 -78L-1 -92ZM-10 -96L1 -91L-1 -88ZM16 -96L5 -91L7 -88Z', o.trim);
    ink('M-20 -114C-10 -100 14 -100 20 -114L22 -106C14 -94 -10 -94 -22 -106Z', o.trim, ['M-24 -106C-8 -94 12 -94 24 -106V-90H-24Z'], [], { w: 3 });
  },
  scale(o) {
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 7; i++) {
        const x = -20 + i * 7 + (j % 2) * 3.5;
        const y = -104 + j * 8;
        if (Math.abs(x) < 21) line(`M${x - 3.5} ${y}L${x} ${y + 5}L${x + 3.5} ${y}`, 1.5, shade(o.main, -0.42));
      }
    ink('M-22 -108L-17 -113L22 -74L19 -68Z', '#8a5230', ['M-24 -106L20 -66H16L-24 -104Z'], [], { w: 3 });
  },
  runes(o) {
    line('M-14 -84C-6 -78 0 -80 3 -84C6 -80 14 -78 20 -84', 1.8, shade(o.main, -0.42));
    const col = o.aura ?? o.trim;
    for (const [w, k] of [[4.5, col], [1.8, shade(col, 0.65)]] as const) line('M3 -106V-90M-4 -102L3 -96L10 -102M-14 -76L-9 -70L-4 -76M10 -76L15 -70L20 -76', w, k);
    glow(3, -96, 20, col, 0.5);
  },
  ribs(o) {
    line('M2 -92V-68', 2);
    for (const y of [-88, -80]) line(`M-16 ${y - 4}C-8 ${y + 4} -4 ${y + 2} 1 ${y}M20 ${y - 4}C12 ${y + 4} 8 ${y + 2} 3 ${y}`, 2.2, o.trim);
    flat('M2 -106L6 -99L16 -104L8 -92L2 -80L-4 -92L-12 -104L-2 -99Z', '#dccfae');
  },
  spikes(o) {
    for (const x of [-12, 3, 17]) ink(`M${x - 4} -84L${x} -100L${x + 4} -84Z`, BONE, [`M${x - 5} -84V-101H${x}V-84Z`], [], { w: 3 });
    line('M-18 -80C-8 -74 14 -74 22 -80', 3, o.trim);
  },
};

export function drawTorso(o: Outfit) {
  ink('M-22 -116C-30 -98 -22 -82 -24 -64H23C21 -82 29 -98 22 -116Z', o.main, ['M-32 -118H-14C-20 -96 -14 -80 -16 -62H-32Z', 'M-20 -112H20V-106C8 -98 -8 -98 -20 -104Z'], o.cut === 'light' ? ['M10 -96C16 -92 16 -84 14 -78L9 -80Z'] : []);
  CHESTS[o.chest](o);
  const s = o.skirt;
  if (o.cut === 'cloth') {
    ink('M-24 -68H24L27 -52L18 -56L12 -46L4 -56L-4 -47L-12 -55L-26 -50Z', s, ['M-28 -70H28V-60H-28Z', 'M-28 -70H-16L-18 -44H-28Z']);
    ink('M-27 -66L-13 -64L-14 -46L-28 -48Z', '#7a4526', ['M-30 -68H-22V-44H-30Z'], [], { w: 3 });
    line('M-27 -58L-14 -56', 2);
  } else if (o.cut === 'light') {
    ink('M-24 -68L-6 -66L-10 -48L-26 -46Z', o.arm, ['M-28 -70H-16L-20 -44H-28Z']);
    ink('M24 -68L10 -66L14 -48L28 -48Z', o.arm, ['M8 -68H15L18 -46H10Z']);
    ink('M-6 -68H13L12 -44L4 -36L-5 -44Z', s, ['M-8 -70H0V-34H-8Z']);
    line('M-3.5 -62L-3 -45L4 -39.5L10 -45L10.5 -62', 2, '#f0bb48');
  } else if (o.cut === 'neutral') {
    ink('M-25 -68L-5 -66L-8 -44L-28 -48Z', s, ['M-30 -70H-18L-20 -42H-30Z']);
    ink('M25 -68L7 -66L10 -44L31 -48Z', s, ['M6 -68H14L17 -42H8Z']);
    ink('M-6 -68H9L10 -40L2 -36L-6 -42Z', '#7a4526', ['M-8 -70H-1V-34H-8Z']);
    line('M-25 -51L-10 -48M12 -48L28 -51', 2.2, '#c9a24a');
  } else {
    ink('M-22 -68H25L27 -50L20 -54L16 -36L10 -46L4 -26L-2 -44L-8 -32L-13 -52L-24 -48Z', s, ['M-24 -70H28V-60H-24Z', 'M-8 -62L-4 -28H-14L-24 -46V-62Z']);
    ink('M-25 -70L-10 -66L-14 -50L-28 -46Z', o.arm, ['M-30 -72H-20L-22 -44H-30Z']);
    ink('M26 -70L14 -66L18 -50L31 -46Z', o.arm, ['M12 -68H20L22 -44H14Z']);
  }
  ink('M-25 -72C-8 -66 10 -66 25 -72L25 -62C10 -57 -8 -57 -25 -62Z', o.belt, ['M-26 -65C-8 -60 10 -60 26 -65V-56H-26Z']);
  if (o.cut === 'dark') skull(3, -65, 0.85);
  else ink('M-3 -70H9V-59H-3Z', o.cut === 'cloth' ? '#aeb4bd' : '#d9a53a', [], [], { w: 2.6 });
}

/** Shoulder plates and what the hero wears round his neck, over his arms. */
export function drawShoulders(o: Outfit) {
  if (o.shoulders) {
    const plate = (x: number, m: number) =>
      px(x, -106, 1, () => {
        if (o.shoulders === 'skull' || o.shoulders === 'spike') ink('M-20 -4L-32 -30L-12 -14Z', '#dccfae', ['M-32 -30L-20 -4L-26 -6Z'], [], { w: 3.4 });
        if (o.shoulders === 'spike') ink('M-8 -12L-10 -34L2 -12Z', '#dccfae', ['M-10 -34L-8 -12H-4Z'], [], { w: 3.4 });
        ink('M-24 10C-28 -10 -10 -20 6 -12C8 -4 4 4 0 8C-8 4 -16 6 -24 10Z', o.arm, ['M-28 12V-4C-20 -4 -8 -2 2 4L0 12Z'], ['M-14 -10C-10 -14 -4 -14 0 -12C-6 -10 -10 -8 -13 -4Z']);
        line('M-22 7C-15 3 -8 1 0 5', 2.6, o.trim);
        if (o.shoulders === 'skull') skull(-6, -1, 0.72);
      }, m);
    plate(-19, 1);
    plate(24, -1);
  }
  if (o.cut === 'cloth')
    ink('M-22 -118C-18 -128 -8 -122 2 -126C12 -122 20 -128 24 -118C28 -108 16 -98 2 -98C-12 -98 -26 -106 -22 -118Z', '#2f7a3c', ['M-26 -112C-10 -100 12 -100 27 -114V-94H-26Z', 'M-18 -122C-6 -112 12 -114 22 -122L20 -116C10 -108 -8 -108 -20 -116Z'], ['M-14 -112C-6 -106 6 -106 12 -109C4 -104 -8 -104 -14 -112Z']);
  else if (o.cut === 'light') ink('M-16 -120H22L18 -108H-12Z', shade(o.skirt, -0.25), ['M-18 -114H24V-104H-18Z']);
  else if (o.cut === 'dark') ink('M-20 -120L26 -120L20 -106L3 -100L-14 -106Z', '#35313c', ['M-22 -112L3 -104L28 -112V-96H-22Z']);
  else ink('M-14 -122H20L16 -104H-10Z', '#2f7a3c', ['M-16 -114H22V-100H-16Z']);
  if (o.shoulders !== 'fur') return;
  const fur = (x: number, m: number) =>
    px(x, -112, 1, () => {
      ink('M10 -8L2 -14L-2 -10L-10 -15L-12 -9L-21 -10L-19 -3L-27 1L-21 5L-24 12L-16 10L-13 17L-7 11L-1 16L2 8L10 10Z', '#d9c8a2', ['M-27 1L-21 5L-24 12L-16 10L-13 17L-7 11L-1 16L2 8L10 10V2C-4 6 -12 0 -20 -2Z'], [], { w: 4 });
      line('M-14 -6L-12 0M-6 -8L-4 -2M2 -6L2 0', 1.5, '#9a8558');
    }, m);
  fur(-14, 1);
  fur(20, -1);
}

