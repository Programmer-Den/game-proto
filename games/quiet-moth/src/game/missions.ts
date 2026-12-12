import { type Op, type Program, type Sensor, programSize } from './program';
import { SOLUTIONS } from './solutions';
import type { Goal, Hazards } from './sim';

/**
 * The contracts. Each mission brings at most one new command (`unlock`), and offers the sensors
 * its hazards need. A mission with several `maps` must be solved by one program on every map, so
 * it can't be flown by heart. Its intel is free (the plan outside `hidden`, the entry and the
 * goal) or bought (`intel`). `solutions.ts` holds a program that solves each one.
 */

export type Tag = 'stealth' | 'timing' | 'dark' | 'energy' | 'maze' | 'team';
export type Quality = 'unseen' | 'battery' | 'time';
/** The parts of the city map, west to east, each with its own main contracts. */
export const DISTRICTS = ['suburbs', 'oldTown', 'nightQuarter', 'business', 'harbour', 'underground', 'uptown'] as const;
export type District = (typeof DISTRICTS)[number];
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** The rooms intel can show, for its name. */
export type Room = 'east' | 'west' | 'north' | 'south' | 'back' | 'upper';
export type Intel = { id: string; price: number } & ({ kind: 'area'; room: Room; rect: Rect } | { kind: 'timing' } | { kind: 'chargers' });

export interface Mission {
  id: string;
  /** Where on the city map it lies. */
  district: District;
  /**
   * A side contract: the id of the main contract it branches off. It opens once that one is done,
   * offers the same commands and never brings a new one. Main contracts leave it out.
   */
  after?: string;
  unlock?: Op;
  sensors: Sensor[];
  maps: string[][];
  hazards?: Hazards;
  goal: Goal;
  dark?: boolean;
  /** Starting battery in %; the battery doesn't run down without one. */
  battery?: number;
  /** Drones flown at once, each with its own program (1 when left out). */
  drones?: number;
  /** 1 to 5: sets the base pay. */
  difficulty: number;
  /** The most blocks for the blocks star: the expected solution's blocks plus `PAR_ROOM`. */
  par: number;
  /** What the third star asks: never seen, battery left (`qualityPar` %), or done within `qualityPar` seconds. */
  quality: Quality;
  qualityPar?: number;
  tags: Tag[];
  /** Parts of the plan not shown until intel is bought or a drone has flown there. */
  hidden?: Rect[];
  intel: Intel[];
}

/** A perfect maze `w` by `h` (both odd) from a seed, with `loops` walls knocked out; `W` at the top left. */
export function maze(w: number, h: number, seed: number, loops = 0, target: [number, number] = [w - 2, h - 2]): string[] {
  let r = seed;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const g = Array.from({ length: h }, () => Array<string>(w).fill('#'));
  const stack: [number, number][] = [[1, 1]];
  g[1][1] = '.';
  const D = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ];
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = D.map(([dx, dy]) => [x + dx * 2, y + dy * 2, dx, dy]).filter(([nx, ny]) => nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && g[ny][nx] === '#');
    if (!next.length) {
      stack.pop();
      continue;
    }
    const [nx, ny, dx, dy] = next[Math.floor(rnd() * next.length)];
    g[y + dy][x + dx] = '.';
    g[ny][nx] = '.';
    stack.push([nx, ny]);
  }
  for (let i = 0, tries = 0; i < loops && tries < 500; tries++) {
    const x = 1 + Math.floor(rnd() * (w - 2));
    const y = 1 + Math.floor(rnd() * (h - 2));
    if (g[y][x] !== '#') continue;
    if ((g[y][x - 1] === '.' && g[y][x + 1] === '.' && g[y - 1][x] === '#' && g[y + 1][x] === '#') || (g[y - 1][x] === '.' && g[y + 1][x] === '.' && g[y][x - 1] === '#' && g[y][x + 1] === '#')) {
      g[y][x] = '.';
      i++;
    }
  }
  g[1][0] = 'W';
  g[target[1]][target[0]] = 'T';
  return g.map((row) => row.join(''));
}

/** An L of corridors: `a` tiles east from the window, then `b` south (or north) to the target. */
function ell(a: number, b: number, north = false): string[] {
  const w = a + 3;
  const rows: string[][] = Array.from({ length: b + 3 }, () => Array<string>(w).fill('#'));
  rows[1][0] = 'W';
  for (let x = 1; x <= a; x++) rows[1][x] = '.';
  for (let y = 2; y <= b + 1; y++) rows[y][a] = '.';
  rows[b + 1][a] = 'T';
  if (north) rows.reverse();
  return rows.map((r) => r.join(''));
}

/** A staircase going down to the east: `n` steps of one tile east and one south from the window. */
function stairs(n: number): string[] {
  const rows = Array.from({ length: n + 3 }, () => Array<string>(n + 3).fill('#'));
  rows[1][0] = 'W';
  for (let i = 1; i <= n; i++) {
    rows[i][i] = '.';
    rows[i + 1][i] = '.';
  }
  rows[n + 1][n] = 'T';
  // A few dead-end landings off the stairs.
  rows[2][3] = rows[4][5] = '.';
  return rows.map((r) => r.join(''));
}

/** The Grand Hotel: three floors joined by lifts, each with a target in an alcove at another spot. */
function hotel(): string[] {
  return [
    '############',
    'W.........1#',
    '##.#########',
    '##T#########',
    '############',
    '1.........2#',
    '######.#####',
    '######T#####',
    '############',
    '2.........W#',
    '####.#######',
    '####T#######',
    '############',
  ];
}

/** An open room `w` by `h` inside its walls, the window at the top left and the target at (tx, ty). */
function room(w: number, h: number, tx: number, ty: number): string[] {
  const rows = Array.from({ length: h + 2 }, (_, y) => (y === 0 || y === h + 1 ? '#'.repeat(w + 2) : '#' + '.'.repeat(w) + '#').split(''));
  rows[1][0] = 'W';
  rows[ty][tx] = 'T';
  return rows.map((r) => r.join(''));
}

const STEP: Record<string, [number, number]> = { E: [1, 0], S: [0, 1], W: [-1, 0], N: [0, -1] };

/**
 * A corridor in from a window on the west wall along `moves` (`'E4 S2 E3'`: 4 tiles east, 2 south,
 * 3 east), the target at its end. `marks` puts other tiles on the way: `{ 6: 'L' }` makes the 6th
 * tile flown a laser. The same moves make its solution (`route` in `solutions.ts`).
 */
export function corridor(moves: string, marks: Record<number, string> = {}): string[] {
  const cells: [number, number, string][] = [[0, 0, 'W']];
  let x = 0;
  let y = 0;
  for (const m of moves.trim().split(/\s+/)) {
    const [dx, dy] = STEP[m[0]];
    for (let k = 0; k < Number(m.slice(1)); k++) {
      x += dx;
      y += dy;
      cells.push([x, y, marks[cells.length] ?? '.']);
    }
  }
  cells[cells.length - 1][2] = 'T';
  const ys = cells.map((c) => c[1]);
  const top = Math.min(...ys) - 1;
  const rows = Array.from({ length: Math.max(...ys) - top + 2 }, () => Array<string>(Math.max(...cells.map((c) => c[0])) + 2).fill('#'));
  for (const [cx, cy, c] of cells) rows[cy - top][cx] = c;
  return rows.map((r) => r.join(''));
}

const PATH: Sensor[] = ['pathAhead', 'pathLeft', 'pathRight', 'atTarget'];

const CONTRACTS: readonly Omit<Mission, 'par'>[] = [
  {
    id: 'gardenShed',
    district: 'suburbs',
    unlock: 'fly',
    sensors: [],
    goal: 'reach',
    difficulty: 1,
    quality: 'time',
    qualityPar: 5,
    tags: [],
    intel: [],
    maps: [['#######', '#..f..#', 'W..T..#', '#.ff..#', '#######']],
  },
  {
    id: 'pottingShed',
    district: 'suburbs',
    unlock: 'repeat',
    sensors: [],
    goal: 'reach',
    difficulty: 1,
    quality: 'time',
    qualityPar: 6,
    tags: [],
    intel: [],
    maps: [['###########', '#ff.ff.ff.#', 'W.......T.#', '#ff.ff.ff.#', '###########']],
  },
  {
    id: 'boathouse',
    district: 'suburbs',
    unlock: 'turn',
    sensors: [],
    goal: 'reach',
    difficulty: 1,
    quality: 'time',
    qualityPar: 8,
    tags: [],
    intel: [],
    maps: [['##########', 'W....#.ff#', '####.#...#', '#ff#.#.f.#', '#.......T#', '##########']],
  },
  {
    id: 'oldMill',
    district: 'suburbs',
    unlock: 'photo',
    sensors: [],
    goal: 'photo',
    difficulty: 1,
    quality: 'time',
    qualityPar: 9,
    tags: [],
    intel: [],
    maps: [['###########', 'W....######', '####.#ff..#', '####....T.#', '###########']],
  },
  {
    id: 'stairHall',
    district: 'suburbs',
    unlock: 'home',
    sensors: [],
    goal: 'photoHome',
    difficulty: 2,
    quality: 'time',
    qualityPar: 20,
    tags: [],
    intel: [],
    maps: [['###########', 'W..########', '##.##..f###', '##...######', '####.##ff##', '####...####', '######.####', '######..T##', '###########']],
  },
  {
    id: 'bakery',
    district: 'suburbs',
    sensors: [],
    goal: 'photoHome',
    difficulty: 2,
    quality: 'time',
    qualityPar: 24,
    tags: [],
    intel: [],
    maps: [corridor('E4 S3 E5 N2 E3')],
  },
  {
    id: 'architect',
    district: 'oldTown',
    unlock: 'wait',
    sensors: ['camAway'],
    goal: 'photoHome',
    difficulty: 2,
    quality: 'unseen',
    tags: ['stealth'],
    hazards: { cams: [{ dirs: [3, 1], hold: 8, range: 3 }] },
    hidden: [{ x: 1, y: 1, w: 12, h: 1 }],
    intel: [
      { id: 'rooms', price: 40, kind: 'area', room: 'north', rect: { x: 1, y: 1, w: 12, h: 1 } },
      { id: 'timing', price: 60, kind: 'timing' },
    ],
    maps: [['##############', '##..ff###.f..#', '######K#######', 'W............#', '###########T.#', '###########W##']],
  },
  {
    id: 'twinCottages',
    district: 'oldTown',
    unlock: 'if',
    sensors: PATH,
    goal: 'photoHome',
    difficulty: 2,
    quality: 'time',
    qualityPar: 10,
    tags: [],
    intel: [],
    maps: [
      ['#########', '#####T###', '#####.###', 'W.....###', '#########'],
      ['#########', 'W.....###', '#####.###', '#####T###', '#########'],
    ],
  },
  {
    id: 'rowHouses',
    district: 'oldTown',
    unlock: 'ifElse',
    sensors: PATH,
    goal: 'photoHome',
    difficulty: 2,
    quality: 'time',
    qualityPar: 10,
    tags: [],
    intel: [],
    maps: [
      ['#######', '####T##', '####.##', '####.##', 'W....##', '#######'],
      ['#######', 'W....##', '####.##', '####.##', '####T##', '#######'],
      ['#########', '#...#####', '#.f.#####', 'W....####', '####.####', '####.####', '####T####', '#########'],
    ],
  },
  {
    id: 'cornerShops',
    district: 'oldTown',
    sensors: PATH,
    goal: 'photoHome',
    difficulty: 2,
    quality: 'time',
    qualityPar: 12,
    tags: [],
    intel: [],
    maps: [corridor('E3 N3 E2'), corridor('E3 S3 E2')],
  },
  {
    id: 'longBarn',
    district: 'oldTown',
    unlock: 'while',
    sensors: PATH,
    goal: 'photoHome',
    difficulty: 2,
    quality: 'time',
    qualityPar: 14,
    tags: [],
    intel: [],
    maps: [ell(5, 3), ell(8, 2), ell(3, 5)],
  },
  {
    id: 'tramDepot',
    district: 'oldTown',
    sensors: PATH,
    goal: 'photoHome',
    difficulty: 2,
    quality: 'time',
    qualityPar: 21,
    tags: [],
    intel: [],
    maps: [corridor('E5 S3 E4'), corridor('E3 S5 E2'), corridor('E7 S2 E6')],
  },
  {
    id: 'blackout',
    district: 'nightQuarter',
    unlock: 'lamp',
    sensors: PATH,
    goal: 'photoHome',
    dark: true,
    difficulty: 3,
    quality: 'time',
    qualityPar: 55,
    tags: ['dark', 'maze'],
    intel: [
      { id: 'west', price: 80, kind: 'area', room: 'west', rect: { x: 0, y: 0, w: 6, h: 9 } },
      { id: 'east', price: 80, kind: 'area', room: 'east', rect: { x: 6, y: 0, w: 5, h: 9 } },
    ],
    maps: [maze(11, 9, 77), maze(11, 9, 4242)],
  },
  {
    id: 'cinema',
    district: 'nightQuarter',
    sensors: PATH,
    goal: 'photoHome',
    dark: true,
    difficulty: 3,
    quality: 'time',
    qualityPar: 42,
    tags: ['dark', 'maze'],
    intel: [{ id: 'plan', price: 90, kind: 'area', room: 'back', rect: { x: 0, y: 0, w: 9, h: 9 } }],
    maps: [maze(9, 9, 515), maze(9, 9, 2024)],
  },
  {
    id: 'laserLibrary',
    district: 'nightQuarter',
    unlock: 'hover',
    sensors: ['laserOff', 'pathAhead'],
    goal: 'photoHome',
    difficulty: 3,
    quality: 'unseen',
    tags: ['stealth', 'timing'],
    hazards: { lasers: [{ on: 6, off: 6, offset: 6 }, { on: 6, off: 6 }] },
    hidden: [{ x: 10, y: 1, w: 3, h: 4 }],
    intel: [
      { id: 'timing', price: 80, kind: 'timing' },
      { id: 'reading', price: 50, kind: 'area', room: 'east', rect: { x: 10, y: 1, w: 3, h: 4 } },
    ],
    maps: [['##############', '#ff#ff#ff#...#', 'W...L..L..T..#', '#ff#ff#ff#...#', '##########.###', '##########W###']],
  },
  {
    id: 'toyFactory',
    district: 'nightQuarter',
    unlock: 'fast',
    sensors: ['fanGap', 'doorOpen', 'pathAhead'],
    goal: 'photoHome',
    difficulty: 3,
    quality: 'time',
    qualityPar: 8,
    tags: ['timing'],
    hazards: { fans: [{ on: 1, off: 3 }], doors: [{ on: 8, off: 8, offset: 8 }] },
    hidden: [{ x: 11, y: 1, w: 3, h: 3 }],
    intel: [
      { id: 'timing', price: 90, kind: 'timing' },
      { id: 'packing', price: 50, kind: 'area', room: 'east', rect: { x: 11, y: 1, w: 3, h: 3 } },
    ],
    maps: [['###############', '#fffffffff#...#', 'W...S...F..T..#', '#fffffffff#...#', '############W##']],
  },
  {
    id: 'bottlingPlant',
    district: 'nightQuarter',
    sensors: ['fanGap', 'doorOpen', 'pathAhead'],
    goal: 'photoHome',
    difficulty: 3,
    quality: 'time',
    qualityPar: 7,
    tags: ['timing'],
    hazards: { fans: [{ on: 1, off: 3 }, { on: 1, off: 4, offset: 2 }] },
    intel: [{ id: 'timing', price: 80, kind: 'timing' }],
    maps: [['##############', '#ffffffffff..#', 'W...F....F.T.#', '#ffffffffff#W#', '##############']],
  },
  {
    id: 'nightOffice',
    district: 'business',
    unlock: 'charger',
    sensors: ['batteryLow', 'pathAhead'],
    goal: 'photoHome',
    battery: 40,
    difficulty: 3,
    quality: 'battery',
    qualityPar: 45,
    tags: ['energy'],
    intel: [{ id: 'chargers', price: 70, kind: 'chargers' }],
    maps: [['################', 'W..............#', '#.ff.ff.ff.ff..#', '#.......C......#', '#.ff.ff.ff.ff..#', '#..............#', '##############.#', '#T.............#', '#W##############']],
  },
  {
    id: 'serverCellar',
    district: 'business',
    unlock: 'charge',
    sensors: ['batteryLow', 'pathAhead'],
    goal: 'photoHome',
    battery: 30,
    difficulty: 3,
    quality: 'battery',
    qualityPar: 65,
    tags: ['energy'],
    hidden: [{ x: 9, y: 4, w: 8, h: 4 }],
    intel: [
      { id: 'chargers', price: 70, kind: 'chargers' },
      { id: 'racks', price: 60, kind: 'area', room: 'back', rect: { x: 9, y: 4, w: 8, h: 4 } },
    ],
    maps: [['##################', 'W.............O..#', '#.fff.fff.fff....#', '#................#', '#.fff.fff.####.###', '#.........#......#', '#O........#.fff..#', '##########.....T.#', '##########W#######']],
  },
  {
    id: 'greenhouse',
    district: 'business',
    sensors: ['gateOpen', 'pathAhead'],
    goal: 'photoHome',
    drones: 2,
    difficulty: 3,
    quality: 'time',
    qualityPar: 20,
    tags: ['team'],
    intel: [{ id: 'glass', price: 60, kind: 'area', room: 'east', rect: { x: 9, y: 1, w: 5, h: 5 } }],
    hidden: [{ x: 9, y: 1, w: 5, h: 5 }],
    maps: [['###############', 'W......#...T..#', '#ff.ff.#.ff.ff#', 'W..P...G......#', '#ff.ff.#.ff.ff#', '#......#......#', '#############W#']],
  },
  {
    id: 'harbourWatch',
    district: 'harbour',
    unlock: 'signal',
    sensors: ['signalGreen', 'signalBlue', 'camAway', 'pathAhead'],
    goal: 'photoHome',
    drones: 2,
    hazards: { cams: [{ dirs: [1], hold: 99, range: 4 }] },
    difficulty: 4,
    quality: 'unseen',
    tags: ['team', 'stealth'],
    hidden: [{ x: 11, y: 1, w: 4, h: 5 }],
    intel: [
      { id: 'quay', price: 80, kind: 'area', room: 'east', rect: { x: 11, y: 1, w: 4, h: 5 } },
      { id: 'timing', price: 60, kind: 'timing' },
    ],
    maps: [['################', '#Q...#K####....#', 'W....#.........#', '#ff..#.ff.ff..T#', 'W..............#', '#ff.ff.ff.ff...#', '#############W##']],
  },
  {
    id: 'harbourVilla',
    district: 'harbour',
    sensors: ['signalGreen', 'signalBlue', 'gateOpen', 'camAway', 'pathAhead'],
    goal: 'photoHome',
    drones: 4,
    hazards: { cams: [{ dirs: [1], hold: 99, range: 4 }] },
    difficulty: 4,
    quality: 'unseen',
    tags: ['team', 'stealth'],
    hidden: [{ x: 12, y: 1, w: 6, h: 7 }],
    intel: [
      { id: 'wing', price: 120, kind: 'area', room: 'east', rect: { x: 12, y: 1, w: 6, h: 7 } },
      { id: 'timing', price: 60, kind: 'timing' },
    ],
    maps: [
      [
        '###################',
        'W......P#K###....T#',
        '#.ff.ff.#.........#',
        'W.......G.........#',
        '#.ff.ff.#.ff..ff..#',
        'W.......#.........#',
        '#.ff.ff.#.........#',
        'W..Q....#.......T.#',
        '################W##',
      ],
    ],
  },
  {
    id: 'airDucts',
    district: 'underground',
    unlock: 'marker',
    sensors: ['pathAhead', 'pathLeft', 'pathRight', 'atTarget'],
    goal: 'photoHome',
    difficulty: 4,
    quality: 'time',
    qualityPar: 85,
    tags: ['maze'],
    hidden: [{ x: 0, y: 0, w: 13, h: 9 }],
    intel: [{ id: 'ducts', price: 100, kind: 'area', room: 'upper', rect: { x: 0, y: 0, w: 13, h: 9 } }],
    maps: [room(11, 7, 6, 4), room(9, 9, 3, 5)],
  },
  {
    id: 'deepDucts',
    district: 'underground',
    unlock: 'back',
    sensors: ['pathAhead', 'pathLeft', 'pathRight', 'atTarget'],
    goal: 'photoHome',
    difficulty: 4,
    quality: 'time',
    qualityPar: 140,
    tags: ['maze'],
    hidden: [{ x: 0, y: 0, w: 25, h: 15 }],
    intel: [
      { id: 'west', price: 120, kind: 'area', room: 'west', rect: { x: 0, y: 0, w: 13, h: 15 } },
      { id: 'east', price: 120, kind: 'area', room: 'east', rect: { x: 13, y: 0, w: 12, h: 15 } },
    ],
    maps: [maze(25, 15, 9001, 12, [13, 7]), maze(25, 15, 31337, 12, [11, 7])],
  },
  {
    id: 'sewers',
    district: 'underground',
    sensors: ['pathAhead', 'pathLeft', 'pathRight', 'atTarget'],
    goal: 'photoHome',
    difficulty: 4,
    quality: 'time',
    qualityPar: 186,
    tags: ['maze'],
    hidden: [{ x: 0, y: 0, w: 19, h: 13 }],
    intel: [{ id: 'tunnels', price: 120, kind: 'area', room: 'west', rect: { x: 0, y: 0, w: 19, h: 13 } }],
    maps: [maze(19, 13, 4711, 8, [11, 5]), maze(19, 13, 1234, 8, [11, 7])],
  },
  {
    id: 'furnitureStore',
    district: 'uptown',
    unlock: 'over',
    sensors: ['pathAhead', 'batteryLow', 'atTarget'],
    goal: 'photoHome',
    battery: 36,
    difficulty: 4,
    quality: 'battery',
    qualityPar: 15,
    tags: ['energy', 'stealth'],
    hidden: [{ x: 1, y: 6, w: 14, h: 2 }],
    intel: [{ id: 'stock', price: 70, kind: 'area', room: 'south', rect: { x: 1, y: 6, w: 14, h: 2 } }],
    maps: [['################', 'W..............#', '#ffffffffffff..#', '#..............#', '#..ffffffffffff#', '#.Z............#', '#ffffffffffff..#', '#T.............#', '#W##############']],
  },
  {
    id: 'clockTower',
    district: 'uptown',
    unlock: 'lift',
    sensors: ['laserOff', 'pathAhead'],
    goal: 'photoHome',
    difficulty: 5,
    quality: 'unseen',
    tags: ['stealth', 'timing'],
    hazards: { lasers: [{ on: 4, off: 8, offset: 5 }] },
    hidden: [{ x: 9, y: 1, w: 7, h: 6 }],
    intel: [
      { id: 'belfry', price: 100, kind: 'area', room: 'upper', rect: { x: 9, y: 1, w: 7, h: 6 } },
      { id: 'timing', price: 60, kind: 'timing' },
    ],
    maps: [['################', 'W......1#......#', '#.ff.ff.#.ff.f.#', '#.......#1..L..#', '#.ff.ff.#.ff.f.#', '#.......#.....T#', '#.ff.ff.#.....W#', '################']],
  },
  {
    id: 'observatory',
    district: 'uptown',
    sensors: ['pathAhead'],
    goal: 'photoHome',
    difficulty: 4,
    quality: 'time',
    qualityPar: 10,
    tags: [],
    hidden: [{ x: 7, y: 3, w: 7, h: 1 }],
    intel: [{ id: 'dome', price: 60, kind: 'area', room: 'upper', rect: { x: 7, y: 3, w: 7, h: 1 } }],
    maps: [['##############', 'W.....1#######', '#.ff.f.#######', '#######1....TW', '##############']],
  },
  {
    id: 'grandHotel',
    district: 'uptown',
    unlock: 'call',
    sensors: ['pathAhead', 'atTarget'],
    goal: 'photoHome',
    difficulty: 5,
    quality: 'time',
    qualityPar: 34,
    tags: [],
    hidden: [{ x: 0, y: 4, w: 12, h: 9 }],
    intel: [{ id: 'floors', price: 120, kind: 'area', room: 'upper', rect: { x: 0, y: 4, w: 12, h: 9 } }],
    maps: [hotel()],
  },
  {
    id: 'operaHouse',
    district: 'uptown',
    sensors: ['pathAhead', 'atTarget'],
    goal: 'photoHome',
    difficulty: 5,
    quality: 'time',
    qualityPar: 34,
    tags: [],
    intel: [],
    maps: [['##############', 'W............#', '##.##.###.##.#', '##T##T###T##T#', '##############']],
  },
  // ---- side contracts: no new command, each after a main contract, kept at the end for old saves ----
  {
    id: 'hedgeMaze',
    district: 'suburbs',
    after: 'boathouse',
    sensors: [],
    goal: 'reach',
    difficulty: 1,
    quality: 'time',
    qualityPar: 10,
    tags: [],
    intel: [],
    maps: [['###########', 'W...###ff##', '###.###..T#', '###.###.###', '###.....###', '###########']],
  },
  {
    id: 'lighthouse',
    district: 'suburbs',
    after: 'stairHall',
    sensors: [],
    goal: 'photoHome',
    difficulty: 2,
    quality: 'time',
    qualityPar: 20,
    tags: [],
    intel: [],
    maps: [stairs(6)],
  },
  {
    id: 'artGallery',
    district: 'oldTown',
    after: 'architect',
    sensors: ['camAway'],
    goal: 'photoHome',
    difficulty: 2,
    quality: 'unseen',
    tags: ['stealth'],
    hazards: {
      cams: [
        { dirs: [1, 3], hold: 8, range: 3 },
        { dirs: [1, 3], hold: 6, range: 3, offset: 3 },
      ],
    },
    hidden: [{ x: 1, y: 1, w: 12, h: 1 }],
    intel: [
      { id: 'halls', price: 40, kind: 'area', room: 'north', rect: { x: 1, y: 1, w: 12, h: 1 } },
      { id: 'timing', price: 60, kind: 'timing' },
    ],
    maps: [['##############', '#ff..ff..ff..#', '####K####K####', 'W............#', '############T#', '############W#']],
  },
  {
    id: 'farmhouses',
    district: 'oldTown',
    after: 'longBarn',
    sensors: PATH,
    goal: 'photoHome',
    difficulty: 2,
    quality: 'time',
    qualityPar: 11,
    tags: [],
    intel: [],
    maps: [ell(4, 3), ell(6, 2, true), ell(3, 4, true)],
  },
  {
    id: 'wineCellar',
    district: 'nightQuarter',
    after: 'blackout',
    sensors: PATH,
    goal: 'photoHome',
    dark: true,
    difficulty: 3,
    quality: 'time',
    qualityPar: 45,
    tags: ['dark', 'maze'],
    intel: [
      { id: 'west', price: 80, kind: 'area', room: 'west', rect: { x: 0, y: 0, w: 7, h: 11 } },
      { id: 'east', price: 80, kind: 'area', room: 'east', rect: { x: 7, y: 0, w: 6, h: 11 } },
    ],
    maps: [maze(13, 9, 2024), maze(11, 11, 555)],
  },
  {
    id: 'laserVault',
    district: 'nightQuarter',
    after: 'laserLibrary',
    sensors: ['laserOff', 'pathAhead'],
    goal: 'photoHome',
    difficulty: 3,
    quality: 'unseen',
    tags: ['stealth', 'timing'],
    hazards: {
      lasers: [
        { on: 6, off: 6, offset: 6 },
        { on: 4, off: 6, offset: 3 },
        { on: 5, off: 5, offset: 7 },
      ],
    },
    hidden: [{ x: 11, y: 1, w: 4, h: 3 }],
    intel: [
      { id: 'timing', price: 80, kind: 'timing' },
      { id: 'vault', price: 50, kind: 'area', room: 'back', rect: { x: 11, y: 1, w: 4, h: 3 } },
    ],
    maps: [['################', '#ff#ff#ff#ff...#', 'W...L..L..L..T.#', '#ff#ff#ff#ff...#', '#############W##']],
  },
  {
    id: 'printShop',
    district: 'business',
    after: 'serverCellar',
    sensors: ['batteryLow', 'pathAhead'],
    goal: 'photoHome',
    battery: 30,
    difficulty: 3,
    quality: 'battery',
    qualityPar: 70,
    tags: ['energy'],
    intel: [{ id: 'chargers', price: 70, kind: 'chargers' }],
    maps: [['###################', 'W.........O.......#', '#fff.fff.fff.fff..#', '#..........#.....T#', '#################W#']],
  },
  {
    id: 'canalDucts',
    district: 'underground',
    after: 'deepDucts',
    sensors: ['pathAhead', 'pathLeft', 'pathRight', 'atTarget'],
    goal: 'photoHome',
    difficulty: 4,
    quality: 'time',
    qualityPar: 105,
    tags: ['maze'],
    hidden: [{ x: 0, y: 0, w: 25, h: 15 }],
    intel: [
      { id: 'west', price: 120, kind: 'area', room: 'west', rect: { x: 0, y: 0, w: 13, h: 15 } },
      { id: 'east', price: 120, kind: 'area', room: 'east', rect: { x: 13, y: 0, w: 12, h: 15 } },
    ],
    maps: [maze(25, 15, 4096, 12, [13, 7]), maze(25, 15, 777, 12, [15, 9])],
  },
];

/** Par is always the expected solution's blocks plus this many. */
export const PAR_ROOM = 2;
/** The expected solution of a mission, one program per drone (`game/solutions.ts`). */
export const solutionOf = (m: { id: string }): Program[] => SOLUTIONS[m.id] ?? [];
export const MISSIONS: readonly Mission[] = CONTRACTS.map((m) => ({ ...m, par: solutionOf(m).reduce((n, p) => n + programSize(p), 0) + PAR_ROOM }));

export const MISSION_COUNT = MISSIONS.length;

/** Whether a contract is a side contract, off the main road. */
export const isSide = (m: Mission) => !!m.after;
/** The main contracts' indexes in their order along the road. */
export const MAIN = MISSIONS.flatMap((m, i) => (m.after ? [] : [i]));
/** The side contracts branching off each main contract, by its index. */
export const sidesOf = (main: number) => MISSIONS.flatMap((m, i) => (m.after === MISSIONS[main].id ? [i] : []));
/** The main contract a contract hangs off: itself, or the one a side contract branches off. */
export const mainOf = (index: number) => {
  const after = MISSIONS[index].after;
  return after ? MISSIONS.findIndex((m) => m.id === after) : index;
};

/** The commands open in a mission: every one unlocked along the main road up to and including it. */
export function commandsFor(index: number): Op[] {
  const upTo = MAIN.indexOf(mainOf(index));
  return MAIN.slice(0, upTo + 1).flatMap((i) => (MISSIONS[i].unlock ? [MISSIONS[i].unlock!] : []));
}

/** The base pay of a mission, for success at all. */
export const basePay = (m: Mission) => 100 * m.difficulty;
/** What each star after the first adds: the blocks star and the quality star. */
export const BLOCKS_SHARE = 0.3;
export const QUALITY_SHARE = 0.5;
/** What each block under par adds, for up to `PAR_ROOM` blocks (as few as the expected solution). */
export const UNDER_SHARE = 0.1;
/** How many blocks under par a program of `blocks` blocks is, as far as the pay counts them. */
export const underPar = (m: Mission, blocks: number) => Math.max(0, Math.min(PAR_ROOM, m.par - blocks));
export function payFor(m: Mission, stars: { blocks: boolean; quality: boolean }, blocks = m.par) {
  const base = basePay(m);
  return (
    base +
    (stars.blocks ? Math.round(base * BLOCKS_SHARE) : 0) +
    (stars.quality ? Math.round(base * QUALITY_SHARE) : 0) +
    Math.round(base * UNDER_SHARE) * underPar(m, blocks)
  );
}

/** How a flight went, for the stars. */
export interface Outcome {
  won: boolean;
  blocks: number;
  seen: number;
  /** The lowest battery a drone ended on, in %. */
  battery: number;
  seconds: number;
}
export function starsFor(m: Mission, o: Outcome) {
  const quality = m.quality === 'unseen' ? o.seen === 0 : m.quality === 'battery' ? o.battery >= (m.qualityPar ?? 0) : o.seconds <= (m.qualityPar ?? 0);
  return { done: o.won, blocks: o.won && o.blocks <= m.par, quality: o.won && quality };
}
