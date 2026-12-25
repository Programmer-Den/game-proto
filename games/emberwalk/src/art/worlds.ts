import { at, BONE, c, circ, flat, glow, INK, ink, limb, line, px, rand, reseed, shade, skull } from './brush';
import type { RegionId } from '../game/world';

/**
 * The eight regions' scenery in layers, each `TILE` wide: the sky, which stands still, far and near
 * scenery, and the ground. The scene scrolls the layers at their own pace and mirrors every second
 * tile, so the hills join up.
 */

export const TILE = 960;
const W = TILE;
/** How far down the ground reaches below its line, and how far up the scenery stands above it. */
export const GROUND_DEPTH = 180;
export const SCENERY = 575;

interface Theme {
  seed: number;
  /** The sky's colours from top to horizon. */
  sky: string[];
  /** The sun or moon: its colour, place (from the left and above the ground line) and radius. */
  sun?: [string, number, number, number];
  far(gy: number): void;
  near(gy: number): void;
  top: string;
  dirt: string;
  spots: string[];
  /** How ragged the ground's edge is. */
  jag?: number;
  /** What lies on the ground, before the path. */
  props(gy: number): void;
}

function castle(x: number, y: number, s: number, col: string, win: string) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  flat('M-70 0V-50H-60V-90L-50 -118L-40 -90V-60H-20V-120L-4 -165L12 -120V-66H34V-100L44 -130L54 -100V-46H72V0Z', col);
  for (const [a, b] of [
    [-52, -82],
    [-7, -110],
    [-7, -88],
    [41, -92],
    [8, -40],
    [-30, -36],
  ])
    flat(`M${a} ${b}h5v9h-5z`, win);
  c.restore();
}
function bareTree(x: number, y: number, s: number, col: string) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  flat(
    'M-10 0C-4 -40 -8 -70 -30 -104L-24 -108C-14 -92 -6 -86 -3 -80C-4 -110 -10 -130 -18 -146L-12 -148C0 -130 4 -108 5 -88C12 -98 24 -104 34 -122L38 -118C30 -96 12 -80 9 -62C8 -40 10 -20 16 0Z',
    col,
  );
  c.restore();
}
function ground(W: number, H: number, gy: number, { top, dirt, spots, jag }: Theme) {
  flat(`M0 ${gy}H${W}V${H}H0Z`, dirt);
  for (let i = 0; i < 46; i++) {
    const x = rand() * W,
      y = gy + 34 + rand() * (H - gy - 40);
    flat(circ(x, y, 3 + rand() * 4, 2), spots[i % spots.length]);
  }
  flat(`M0 ${gy + 16}H${W}V${gy + 34}H0Z`, shade(dirt, -0.25));
  const j = jag ?? 11;
  let d = `M-6 ${gy - 3}`;
  for (let x = 0; x <= W; x += 12) d += `L${x} ${gy - 3 - rand() * j}L${x + 6} ${gy - 1}`;
  d += `L${W + 6} ${gy + 16}`;
  for (let x = W; x >= 0; x -= 20) d += `L${x} ${gy + 16 + rand() * 4}L${x - 10} ${gy + 24 + rand() * 9}`;
  ink(d + 'Z', top, [`M0 ${gy + 9}H${W}V${gy + 40}H0Z`], [], { w: 4 });
}
const peaks = (gy: number, h: number, col: string, dark: string, cap?: string) => {
  const P = [
    [90, 190],
    [250, 215],
    [470, 170],
    [720, 180],
    [960, 200],
  ];
  flat(
    `M0 ${gy}V${gy - 120 * h}L90 ${gy - 190 * h}L150 ${gy - 140 * h}L250 ${gy - 215 * h}L350 ${gy - 120 * h}L470 ${gy - 170 * h}L590 ${gy - 110 * h}L720 ${gy - 180 * h}L830 ${gy - 130 * h}L960 ${gy - 200 * h}V${gy}Z`,
    col,
  );
  for (const [x, y] of P) {
    flat(`M${x} ${gy - y * h}L${x - 22} ${gy - (y - 72) * h}L${x + 30} ${gy - (y - 95) * h}L${x + 44} ${gy - (y - 46) * h}Z`, dark);
    if (cap)
      flat(
        `M${x} ${gy - y * h - 2}L${x - 34} ${gy - (y - 34) * h}L${x - 16} ${gy - (y - 28) * h}L${x - 4} ${gy - (y - 46) * h}L${x + 12} ${gy - (y - 26) * h}L${x + 38} ${gy - (y - 36) * h}Z`,
        cap,
      );
  }
};
const hills = (gy: number, a: string, b: string) => {
  flat(`M0 ${gy}V${gy - 92}C140 ${gy - 140} 240 ${gy - 70} 400 ${gy - 104}S720 ${gy - 150} 960 ${gy - 86}V${gy}Z`, a);
  flat(`M0 ${gy}V${gy - 52}C160 ${gy - 20} 300 ${gy - 94} 520 ${gy - 52}S820 ${gy - 40} 960 ${gy - 66}V${gy}Z`, b);
};
const cloud = (x: number, y: number, s: number, a: string, b: string) => {
  flat(
    `M${x - 70 * s} ${y}C${x - 66 * s} ${y - 20 * s} ${x - 40 * s} ${y - 22 * s} ${x - 34 * s} ${y - 18 * s}C${x - 26 * s} ${y - 46 * s} ${x + 16 * s} ${y - 46 * s} ${x + 22 * s} ${y - 20 * s}C${x + 44 * s} ${y - 30 * s} ${x + 68 * s} ${y - 16 * s} ${x + 70 * s} ${y}Z`,
    a,
    0.9,
  );
  flat(`M${x - 70 * s} ${y}C${x - 40 * s} ${y - 12 * s} ${x + 30 * s} ${y - 12 * s} ${x + 70 * s} ${y}Z`, b, 0.8);
};
const twisted = (col: string, leaf?: string) => () => {
  ink('M-20 0C-8 -30 -16 -70 -10 -110L-50 -150L-44 -156L-8 -128L-14 -190L-4 -192L6 -132L40 -170L48 -164L14 -108C10 -70 14 -30 28 0L10 -6L2 2L-8 -5Z', col, [
    'M-54 -196H-6C-10 -110 0 -50 -6 4H-54Z',
  ]);
  if (leaf) {
    for (const [x, y, s] of [
      [-52, -160, 1],
      [44, -176, 1],
      [-6, -200, 1.25],
    ])
      px(x, y, s, () =>
        ink('M-44 6C-56 -14 -34 -32 -18 -26C-8 -44 24 -40 26 -22C46 -24 52 2 36 10C10 18 -26 18 -44 6Z', leaf, ['M-56 0C-20 10 10 4 54 -6V24H-56Z']),
      );
  }
};
const trunk = (x: number, gy: number, w: number, col: string) =>
  flat(
    `M${x - w} ${gy}C${x - w * 0.5} ${gy - 120} ${x - w * 0.7} ${gy - 300} ${x - w * 0.9} 0H${x + w * 0.9}C${x + w * 0.6} ${gy - 300} ${x + w * 0.5} ${gy - 120} ${x + w * 1.1} ${gy}Z`,
    col,
  );
const mush = (col: string) => () => {
  ink('M-6 0L-5 -18H5L7 0Z', '#d8cdb0', ['M-8 2V-20H-1V2Z']);
  ink('M-20 -14C-20 -36 20 -36 20 -14C8 -9 -8 -9 -20 -14Z', col, ['M-22 -18C-6 -12 8 -14 22 -22V-6H-22Z']);
  for (const [x, y] of [
    [-8, -22],
    [4, -25],
    [11, -18],
  ])
    flat(circ(x, y, 2.6), '#fff4d8');
};
const forest: Theme = {
  seed: 12,
  sky: ['#0f2230', '#1d4248', '#4a7a62', '#a9c07a'],
  sun: ['#eaf6c8', 640, 190, 40],
  far(gy) {
    flat(`M0 ${gy}V${gy - 110}C200 ${gy - 150} 400 ${gy - 90} 960 ${gy - 130}V${gy}Z`, '#3c6a58');
    for (const [x, w] of [
      [50, 14],
      [170, 10],
      [300, 15],
      [430, 9],
      [560, 13],
      [700, 10],
      [820, 16],
      [930, 9],
    ])
      trunk(x, gy, w, '#2c5048');
    flat(`M0 0H${W}V60C880 100 840 50 760 84C690 110 640 60 560 80C480 104 420 50 340 82C260 108 200 56 120 88C70 104 30 80 0 92Z`, '#1a3a38');
  },
  near(gy) {
    for (const [x, w] of [
      [110, 20],
      [390, 17],
      [650, 22],
      [880, 18],
    ])
      trunk(x, gy, w, '#1d3634');
    flat(`M0 ${gy}V${gy - 36}C160 ${gy - 70} 300 ${gy - 20} 520 ${gy - 46}S820 ${gy - 60} 960 ${gy - 40}V${gy}Z`, '#2a4a34');
    flat(`M0 0H${W}V26C900 60 850 20 780 44C700 70 640 24 560 40C470 62 420 16 330 42C250 64 200 20 110 48C60 60 30 40 0 52Z`, '#0f2624');
    px(40, gy + 4, 1.05, twisted('#4a3428', '#2f5a38'));
    {
      px(760, gy + 4, 0.9, twisted('#4a3428', '#2f5a38'));
      c.save();
      c.globalAlpha = 0.7;
      for (const r of [14, 26, 38])
        line(
          `M700 ${gy - 150}m${-r} 0L${700 - r * 0.5} ${gy - 150 + r}L${700 + r * 0.7} ${gy - 150 + r * 0.8}L${700 + r} ${gy - 150 - r * 0.3}L${700 + r * 0.2} ${gy - 150 - r}L${700 - r * 0.8} ${gy - 150 - r * 0.7}Z`,
          1.5,
          '#dce8e0',
        );
      c.restore();
    }
  },
  top: '#4a7a3a',
  dirt: '#4a3a30',
  spots: ['#3a2c26', '#5f4c3e'],
  props(gy) {
    px(330, gy + 4, 1, mush('#c9403a'));
    px(356, gy + 5, 0.65, mush('#c9403a'));
    px(590, gy + 4, 0.9, mush('#7a4ac0'));
    px(890, gy + 4, 1.1, mush('#c9403a'));
    for (let i = 0; i < 14; i++) glow(rand() * W, gy - 30 - rand() * 170, 9, '#d8ff7a', 0.9);
  },
};
const swamp: Theme = {
  seed: 5,
  sky: ['#2a2440', '#4a4a5a', '#7a8a4a', '#c4c65a'],
  sun: ['#e8f0a0', 300, 170, 44],
  far(gy) {
    peaks(gy, 0.55, '#6a7a4e', '#5c6c48');
    for (const [x, s] of [
      [120, 1],
      [420, 0.8],
      [600, 1.1],
      [880, 0.9],
    ])
      bareTree(x, gy - 34, s, '#55643e');
  },
  near(gy) {
    flat(`M0 ${gy - 46}H${W}V${gy}H0Z`, '#6f8a34');
    for (let i = 0; i < 16; i++) {
      const x = rand() * W;
      flat(`M${x} ${gy - 40 + rand() * 34}h${40 + rand() * 50}v3h-60z`, '#a9c24a', 0.8);
    }
    for (const [x, s] of [
      [190, 1.1],
      [800, 1.2],
    ])
      px(x, gy + 2, s, twisted('#453a30'));
    {
      px(520, gy - 10, 1, () => {
        for (const x of [-34, 34]) limb(`M${x} 6V-40`, '#5a4030', 7);
        ink('M-44 -40H44V-92H-44Z', '#6a4a32', ['M-48 -40V-94H-22V-40Z']);
        ink('M-60 -86L0 -134L60 -86L48 -80H-48Z', '#6a6a30', ['M-64 -90L0 -94L64 -90V-76H-64Z']);
        ink('M-12 -40V-74H14V-40Z', '#ffe07a', [], [], { w: 3.4 });
        glow(0, -58, 50, '#b6ff4a', 0.4);
      });
    }
    for (let i = 0; i < 9; i++) {
      const x = rand() * W;
      line(`M${x} ${gy}V${gy - 34 - rand() * 18}`, 3, '#4a5a28');
      limb(`M${x} ${gy - 34}V${gy - 46}`, '#6a4326', 5);
    }
  },
  top: '#7a8a34',
  dirt: '#4a4230',
  spots: ['#3a3424', '#8ab03a'],
  props(gy) {
    for (const x of [90, 420, 700])
      px(x, gy + 14, 1, () => {
        ink('M-40 0C-36 -9 36 -9 40 0C36 9 -36 9 -40 0Z', '#9ac83a', ['M-40 2H40V10H-40Z'], [], { w: 3.4 });
        for (const [a, b, r] of [
          [-14, -2, 5],
          [8, 0, 4],
          [20, -3, 3],
        ])
          ink(circ(a, b, r), '#d0f06a', [], [], { w: 2 });
      });
  },
};
const pillar =
  (h: number, broken = false) =>
  () => {
    ink(`M-16 0V${-h}${broken ? `L-6 ${-h - 12}L2 ${-h - 2}L10 ${-h - 16}L16 ${-h - 4}` : `H16`}V0Z`, '#8d879a', [`M-18 2V${-h - 18}H-5V2Z`]);
    line(`M-1 -6V${-h + 8}M7 -6V${-h + 10}`, 2, '#5f5a70');
    ink('M-22 2V-10H22V2Z', '#9d97aa', ['M-24 -3H24V4H-24Z']);
    if (!broken) ink(`M-24 ${-h}V${-h - 13}H24V${-h}Z`, '#9d97aa', [`M-26 ${-h - 5}H26V${-h + 2}H-26Z`]);
  };
const ruins: Theme = {
  seed: 23,
  sky: ['#1c1638', '#472a5c', '#8a4468', '#e88a62'],
  sun: ['#ffe6b0', 560, 170, 50],
  far(gy) {
    peaks(gy, 0.9, '#5c4270', '#4d3664');
    {
      castle(300, gy - 60, 1.5, '#3e2c58', '#8aff8a');
    }
    castle(790, gy - 60, 1, '#3e2c58', '#ffb84a');
  },
  near(gy) {
    hills(gy, '#4a3a5c', '#3c304c');
    px(120, gy + 4, 1, pillar(130, true));
    px(176, gy + 4, 1, pillar(74, true));
    {
      px(650, gy + 4, 1.05, pillar(150));
      px(770, gy + 4, 1.05, pillar(150));
      px(710, gy - 168, 1, () => ink('M-92 12V-12H-20L-10 4L6 -12H92V12Z', '#9d97aa', ['M-94 2H94V14H-94Z']));
    }
    px(910, gy + 4, 0.9, pillar(92, true));
  },
  top: '#6a7a4a',
  dirt: '#4f4058',
  spots: ['#3f3248', '#66566e'],
  jag: 8,
  props(gy) {
    const pile = () => {
      skull(-20, -10, 1.1, INK);
      skull(16, -9, 1, INK);
      skull(-2, -26, 1.15, INK);
      limb('M30 -2L52 -8', BONE, 4);
    };
    px(400, gy + 5, 1, pile);
    px(860, gy + 5, 0.85, pile);
  },
};
const pine = () => {
  ink('M-6 0V-24H7V0Z', '#5a4030', ['M-8 2V-26H-1V2Z']);
  for (const [y, w] of [
    [-14, 42],
    [-46, 34],
    [-76, 25],
  ]) {
    ink(`M${-w} ${y}L0 ${y - 52}L${w} ${y}C${w * 0.5} ${y + 7} ${-w * 0.5} ${y + 7} ${-w} ${y}Z`, '#2f6a6a', [
      `M${-w} ${y + 6}L0 ${y - 52}L${-w * 0.1} ${y + 8}Z`,
    ]);
    flat(`M${-w * 0.52} ${y - 25}L0 ${y - 52}L${w * 0.52} ${y - 25}L${w * 0.25} ${y - 17}L0 ${y - 28}L${-w * 0.25} ${y - 15}Z`, '#f2f9ff');
  }
};
const crystal = (col: string) => () => {
  ink('M-26 2L-34 -30L-22 -44L-12 -4Z', col, ['M-26 2L-34 -30L-26 -36L-20 0Z']);
  ink('M-14 2L-16 -58L0 -82L14 -56L12 2Z', col, ['M-14 2L-16 -58L0 -82L-2 2Z'], ['M4 -70L9 -56L8 -30L4 -34Z']);
  ink('M10 2L18 -34L30 -40L34 -22L24 2Z', col, ['M10 2L18 -34L22 -36L18 2Z']);
};
const frost: Theme = {
  seed: 31,
  sky: ['#2a4a82', '#6a9cc8', '#b8dcec', '#f2e6e0'],
  sun: ['#ffffff', 680, 190, 38],
  jag: 5,
  far(gy) {
    peaks(gy, 1.35, '#8fb0d0', '#7496bc', '#f4faff');
    {
      castle(330, gy - 70, 1, '#5c80a8', '#c8f8ff');
    }
  },
  near(gy) {
    hills(gy, '#c4dcec', '#dcecf6');
    for (const [x, s] of [
      [60, 1.25],
      [150, 0.9],
      [560, 1],
      [870, 1.15],
    ])
      px(x, gy + 3, s, pine);
    px(700, gy + 3, 1.1, crystal('#7fd8f4'));
  },
  top: '#f0f8ff',
  dirt: '#6a86a8',
  spots: ['#587496', '#9ab8d4'],
  props(gy) {
    px(420, gy + 4, 0.6, crystal('#7fd8f4'));
    for (let i = 0; i < 46; i++) flat(circ(rand() * W, rand() * gy, 1.5 + rand() * 2.5), '#ffffff', 0.85);
  },
};
const cactus = () => {
  ink('M-11 2V-84C-11 -102 11 -102 11 -84V2Z', '#4f8a4a', ['M-13 4V-104H-3V4Z']);
  ink('M-11 -34H-28C-40 -34 -38 -62 -38 -66C-36 -76 -24 -76 -24 -66V-52H-11Z', '#4f8a4a', ['M-42 -44H-11V-32H-42Z']);
  ink('M11 -46H26C40 -46 38 -74 38 -80C36 -90 24 -90 24 -80V-62H11Z', '#4f8a4a', ['M10 -54H42V-44H10Z']);
  line('M0 -84V-8M5 -78V-14', 1.6, '#2f5a30');
  ink(circ(0, -98, 5), '#ff6a8a', [], [], { w: 3 });
};
const pyramid = () => () => {
  flat('M-150 0L0 -170L150 0Z', '#d89a5a');
  flat('M-150 0L0 -170L-30 0Z', '#b8743e');
  for (let i = 1; i < 6; i++) line(`M${-150 + i * 25} ${-i * 28}H${150 - i * 25}`, 1.5, '#a86a3a');
};
const desert: Theme = {
  seed: 17,
  sky: ['#c84a32', '#ee8a3e', '#fcc05e', '#ffe6a4'],
  sun: ['#fff6d0', 610, 210, 58],
  jag: 3,
  far(gy) {
    peaks(gy, 0.6, '#d88a52', '#c47644');
    {
      px(300, gy - 60, 1, pyramid());
      px(470, gy - 62, 0.6, pyramid());
    }
  },
  near(gy) {
    hills(gy, '#e8b060', '#dca050');
    px(110, gy + 3, 1.1, cactus);
    {
      px(840, gy + 3, 0.9, cactus);
      px(700, gy + 3, 1.1, pillar(90, true));
    }
    for (let i = 0; i < 4; i++) limb(`M${520 + i * 26} ${gy + 4}C${510 + i * 26} ${gy - 50} ${524 + i * 26} ${gy - 66} ${544 + i * 26} ${gy - 60}`, BONE, 6);
  },
  top: '#f0c474',
  dirt: '#c08444',
  spots: ['#a06a34', '#d8a05e'],
  props(gy) {
    px(400, gy + 5, 1.2, () => {
      skull(0, -10, 1.2, INK);
    });
  },
};
const lavaFall = (x: number, y: number, h: number, w: number) => {
  flat(
    `M${x - w} ${y}C${x - w * 1.5} ${y + h * 0.4} ${x - w} ${y + h * 0.7} ${x - w * 2} ${y + h}H${x + w * 2}C${x + w} ${y + h * 0.7} ${x + w * 1.5} ${y + h * 0.4} ${x + w} ${y}Z`,
    '#ff5a14',
  );
  flat(
    `M${x - w * 0.4} ${y}C${x - w * 0.6} ${y + h * 0.4} ${x - w * 0.3} ${y + h * 0.7} ${x - w * 0.8} ${y + h}H${x + w * 0.8}C${x + w * 0.3} ${y + h * 0.7} ${x + w * 0.6} ${y + h * 0.4} ${x + w * 0.4} ${y}Z`,
    '#ffc53a',
  );
};
const rock = (col: string) => () => ink('M-34 2L-28 -40L-10 -74L6 -52L20 -62L36 2Z', col, ['M-36 4V-76H-8L-14 4Z'], ['M8 -48L18 -54L24 -26L16 -30Z']);
const volcano: Theme = {
  seed: 8,
  sky: ['#1c0c16', '#4a141c', '#9a2e1c', '#f0702a'],
  jag: 7,
  far(gy) {
    {
      glow(480, gy - 290, 240, '#ff6a1a', 0.75);
      for (const [x, y, s] of [
        [440, gy - 330, 1.5],
        [520, gy - 370, 1.9],
        [470, gy - 420, 1.5],
      ])
        cloud(x, y, s, '#3c1c22', '#6a2420');
    }
    peaks(gy, 0.8, '#4a1c22', '#3a141c');
    {
      flat(`M220 ${gy}L420 ${gy - 270}L452 ${gy - 262}L480 ${gy - 272}L540 ${gy - 264}L740 ${gy}Z`, '#3a1a22');
      flat(`M220 ${gy}L420 ${gy - 270}L452 ${gy - 262}L400 ${gy}Z`, '#2a1018');
      lavaFall(484, gy - 268, 210, 13);
    }
  },
  near(gy) {
    hills(gy, '#34161c', '#261016');
    flat(`M0 ${gy - 26}C200 ${gy - 34} 380 ${gy - 18} 560 ${gy - 28}S860 ${gy - 20} 960 ${gy - 27}V${gy}H0Z`, '#ff5a14');
    flat(`M0 ${gy - 16}C200 ${gy - 24} 380 ${gy - 10} 560 ${gy - 18}S860 ${gy - 12} 960 ${gy - 17}V${gy}H0Z`, '#ffb82e');
    for (const [x, s] of [
      [80, 1.2],
      [340, 0.8],
      [860, 1.1],
    ])
      px(x, gy + 4, s, rock('#4a3a42'));
    px(640, gy + 4, 1, rock('#4a3a42'));
  },
  top: '#5a4a50',
  dirt: '#33222a',
  spots: ['#ff6a1a', '#241820', '#4a343c'],
  props(gy) {
    for (let i = 0; i < 30; i++) {
      const x = rand() * W,
        y = rand() * gy;
      glow(x, y, 8, '#ff7a1a', 0.9);
      flat(circ(x, y, 1.8), '#ffd27a');
    }
  },
};
const isle = () => {
  ink('M-90 0C-70 -14 70 -14 90 0L60 26L40 22L18 62L0 40L-20 56L-40 24L-62 22Z', '#5c4a78', ['M-92 4H92V10L20 20L-10 64H-92Z']);
  ink('M-92 0C-70 -18 70 -18 92 0C70 10 -70 10 -92 0Z', '#8a7ab0', [], [], { w: 4 });
};
const sky: Theme = {
  seed: 29,
  sky: ['#120a2e', '#3c1e6a', '#8a3a8a', '#ffb06a'],
  sun: ['#fff0c0', 640, 230, 60],
  jag: 4,
  far(gy) {
    for (let i = 0; i < 50; i++) flat(circ(rand() * W, rand() * gy * 0.6, 1 + rand() * 1.5), '#ffffff', 0.8);
    {
      c.save();
      for (const d of [`M470 0L500 90L470 140L520 220L490 280`, `M500 90L560 130L550 180`, `M470 140L410 170L420 220`]) {
        line(d, 9, '#ff8a3a');
        line(d, 3.5, '#fff0b0');
      }
      c.restore();
      glow(490, 140, 170, '#ff7a3a', 0.45);
      px(250, gy - 250, 0.9, () => {
        castle(0, -6, 0.8, '#3a2a5c', '#ffd27a');
        isle();
      });
    }
    px(790, gy - 200, 0.7, () => {
      px(-20, -4, 0.5, pillar(110, true));
      px(30, -4, 0.5, pillar(80, true));
      isle();
    });
    for (const [x, y, s] of [
      [120, gy - 120, 1.6],
      [520, gy - 90, 2],
      [860, gy - 110, 1.7],
    ])
      cloud(x, y, s, '#b06aa8', '#7a4a90');
  },
  near(gy) {
    for (const [x, y, s] of [
      [0, gy + 10, 2],
      [230, gy + 16, 2.2],
      [470, gy + 8, 2],
      [720, gy + 16, 2.3],
      [960, gy + 10, 2],
    ])
      cloud(x, y, s, '#d890b8', '#a4609c');
    px(110, gy + 4, 1.1, pillar(150));
    px(200, gy + 4, 1.1, pillar(100, true));
    {
      px(720, gy + 4, 1.1, pillar(130, true));
      px(880, gy + 4, 1.1, pillar(160));
    }
  },
  top: '#d8cce8',
  dirt: '#5a4878',
  spots: ['#4a3a66', '#8a74ae'],
  props(gy) {
    for (const x of [360]) px(x, gy + 4, 0.7, crystal('#b07aff'));
    for (let i = 0; i < 14; i++) glow(rand() * W, rand() * gy, 8, '#ffc07a', 0.9);
  },
};
const meadow: Theme = {
  seed: 41,
  sky: ['#3f6fa8', '#8fb6c4', '#f3cf8a', '#f4a85e'],
  sun: ['#fff0b8', 672, 150, 52],
  far(gy) {
    for (const [x, y, s] of [
      [130, gy - 300, 1.1],
      [420, gy - 340, 0.8],
      [820, gy - 290, 1],
    ])
      cloud(x, y, s, '#fff4da', '#e8b98c');
    flat(
      `M0 ${gy}V${gy - 120}L90 ${gy - 190}L150 ${gy - 140}L250 ${gy - 215}L350 ${gy - 120}L470 ${gy - 170}L590 ${gy - 110}L720 ${gy - 180}L830 ${gy - 130}L960 ${gy - 200}V${gy}Z`,
      '#8fa6b8',
    );
    flat(
      `M90 ${gy - 190}L70 ${gy - 120}L110 ${gy - 100}L150 ${gy - 140}ZM250 ${gy - 215}L225 ${gy - 140}L290 ${gy - 100}L350 ${gy - 120}ZM470 ${gy - 170}L455 ${gy - 110}H590ZM960 ${gy - 200}L930 ${gy - 110}H960Z`,
      '#7a90a8',
    );
    castle(255, gy - 92, 0.82, '#63778f', '#ffd98a');
  },
  near(gy) {
    flat(`M0 ${gy}V${gy - 92}C140 ${gy - 140} 240 ${gy - 70} 400 ${gy - 104}S720 ${gy - 150} 960 ${gy - 86}V${gy}Z`, '#7fa565');
    flat(`M0 ${gy}V${gy - 52}C160 ${gy - 20} 300 ${gy - 94} 520 ${gy - 52}S820 ${gy - 40} 960 ${gy - 66}V${gy}Z`, '#5b8f48');
    for (const [x, s] of [
      [40, 1],
      [455, 0.62],
      [560, 0.5],
      [862, 1],
    ]) {
      c.save();
      c.translate(x, gy - (s < 0.8 ? 42 : 4));
      c.scale(s, s);
      ink('M-10 0C-4 -20 -6 -40 -8 -62H10C8 -40 8 -20 14 0Z', '#6a4326', ['M-12 2V-64H0V2Z']);
      ink(
        'M-58 -62C-76 -88 -56 -112 -38 -110C-36 -142 6 -152 20 -128C46 -138 70 -112 58 -92C74 -74 54 -50 34 -56C16 -42 -10 -44 -18 -54C-34 -46 -52 -50 -58 -62Z',
        '#3f8a3c',
        ['M-80 -100C-50 -70 -20 -80 0 -68C20 -60 50 -66 70 -80V-36H-80Z'],
        ['M4 -134C16 -132 24 -124 26 -114C18 -122 8 -126 0 -126ZM36 -118C46 -116 52 -108 52 -100C46 -106 40 -110 34 -110Z'],
      );
      c.restore();
    }
    for (const x of [150, 206, 262]) {
      const t = (x - 206) * 0.0016;
      at(x, gy + 4, t, () => ink('M-6 0L-7 -44L0 -52L7 -44L6 0Z', '#8a5c36', ['M-9 2V-54H-1V2Z']));
    }
    ink(`M136 ${gy - 34}L282 ${gy - 30}V${gy - 22}L136 ${gy - 25}Z`, '#9a6a40', [`M136 ${gy - 29}L282 ${gy - 26}V${gy - 20}H136Z`], [], { w: 4 });
    ink(`M138 ${gy - 16}L236 ${gy - 14}L232 ${gy - 7}L138 ${gy - 8}Z`, '#9a6a40', [], [], { w: 4 });
    for (const [x, t] of [
      [640, -0.08],
      [712, 0.1],
    ])
      at(x, gy + 4, t, () => {
        ink('M-20 0V-40C-20 -62 20 -62 20 -40V0Z', '#9298a3', ['M-24 2V-64H-8V2Z'], ['M10 -50L15 -42L12 -30Z']);
        line('M-6 -40H8M-6 -32H10M-6 -24H5', 2.2);
        flat('M-20 -4C-10 -12 10 -10 20 -3V2H-20Z', '#4f9a3c');
      });
  },
  top: '#6cb544',
  dirt: '#a8713f',
  spots: ['#8a5a32', '#c08a52'],
  props(gy) {
    for (let i = 0; i < 16; i++) {
      const x = rand() * W,
        y = gy + 2 + rand() * 10,
        k = ['#ff6a6a', '#fff0a0', '#c79bff'][i % 3];
      line(`M${x} ${y}V${y - 9}`, 1.8, '#2f6b2a');
      flat(circ(x, y - 11, 3.6), INK);
      flat(circ(x, y - 11, 2.6), k);
    }
  },
};

const THEMES: Record<RegionId, Theme> = { meadow, forest, swamp, ruins, peaks: frost, desert, volcano, sky };

/** The sky over a whole view, down to the ground line and a little past it. */
export function drawSky(region: RegionId, W: number, H: number, gy: number) {
  const t = THEMES[region];
  const g = c.createLinearGradient(0, gy - 575, 0, gy);
  t.sky.forEach((col, i) => g.addColorStop(i / (t.sky.length - 1), col));
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  if (!t.sun) return;
  const [col, x, y, r] = t.sun;
  const sx = (x / TILE) * W;
  flat(circ(sx, gy - y, r * 2), col, 0.13);
  flat(circ(sx, gy - y, r * 1.45), col, 0.22);
  flat(circ(sx, gy - y, r), col);
}

/** One layer's tile with the ground line at `SCENERY`. */
export function drawLayer(region: RegionId, layer: 'far' | 'near' | 'ground') {
  const t = THEMES[region];
  reseed(t.seed);
  if (layer !== 'ground') return t[layer](SCENERY);
  ground(TILE, SCENERY + GROUND_DEPTH, SCENERY, t);
  t.props(SCENERY);
}
