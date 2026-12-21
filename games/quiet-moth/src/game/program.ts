/**
 * The block language: the commands a drone's program is built from, the sensors its `wait until`,
 * `if`, `if / else` and `while` blocks ask about, and helpers to count, copy and walk a program.
 * The editor (`game/editor.ts`) builds programs; the sim (`game/sim.ts`) runs them.
 */

/** A command block. Each unlocks with a mission (`Mission.unlock`), at most one a mission. */
export type Op =
  | 'fly'
  | 'turn'
  | 'photo'
  | 'home'
  | 'repeat'
  | 'wait'
  | 'if'
  | 'ifElse'
  | 'while'
  | 'lamp'
  | 'hover'
  | 'fast'
  | 'charger'
  | 'charge'
  | 'signal'
  | 'marker'
  | 'back'
  | 'over'
  | 'lift'
  | 'call';

/** What a sensor asks. A condition is a sensor, or `not` one. */
export type Sensor =
  | 'pathAhead'
  | 'pathLeft'
  | 'pathRight'
  | 'atTarget'
  | 'camAway'
  | 'laserOff'
  | 'doorOpen'
  | 'fanGap'
  | 'gateOpen'
  | 'batteryLow'
  | 'signalGreen'
  | 'signalBlue';

/** The sensors that look at the tile next to the drone; they can also ask that it is `unmarked`. */
export const PATH_SENSORS: readonly Sensor[] = ['pathAhead', 'pathLeft', 'pathRight'];

export type Colour = 'green' | 'blue';
export type TurnDir = 'left' | 'right';

export interface Block {
  op: Op;
  /** Times to repeat or seconds to hover. */
  n?: number;
  dir?: TurnDir;
  sensor?: Sensor;
  not?: boolean;
  /** On a path sensor: only a tile without a marker counts. */
  unmarked?: boolean;
  colour?: Colour;
  /** The blocks inside a `repeat`, `while`, `if` or `if / else`. */
  body?: Block[];
  /** The `else` blocks of an `if / else`. */
  alt?: Block[];
}

/** One drone's program: the main list, run on Launch, and the routine the `routine` block calls. */
export interface Program {
  main: Block[];
  routine: Block[];
}

export const CONTAINERS: readonly Op[] = ['repeat', 'if', 'ifElse', 'while'];
/** Blocks that hold a number, and its range. */
export const NUMBERED: Partial<Record<Op, { min: number; max: number; start: number }>> = {
  repeat: { min: 2, max: 9, start: 2 },
  hover: { min: 1, max: 9, start: 1 },
};
/** Blocks that ask a sensor. */
export const ASKING: readonly Op[] = ['wait', 'if', 'ifElse', 'while'];

/** The colour group of each block, for drawing. */
export type Group = 'move' | 'turn' | 'loop' | 'cond' | 'sense' | 'act' | 'power' | 'team';
export const GROUP: Record<Op, Group> = {
  fly: 'move',
  fast: 'move',
  over: 'move',
  turn: 'turn',
  photo: 'act',
  home: 'act',
  lamp: 'act',
  marker: 'act',
  back: 'act',
  lift: 'act',
  call: 'act',
  repeat: 'loop',
  while: 'loop',
  if: 'cond',
  ifElse: 'cond',
  wait: 'sense',
  hover: 'sense',
  charger: 'power',
  charge: 'power',
  signal: 'team',
};

/** A fresh block as the toolbox hands it out. */
export function newBlock(op: Op, sensors: readonly Sensor[]): Block {
  const b: Block = { op };
  const num = NUMBERED[op];
  if (num) b.n = num.start;
  if (op === 'turn') b.dir = 'right';
  if (op === 'signal') b.colour = 'green';
  if (ASKING.includes(op)) {
    b.sensor = sensors[0] ?? 'pathAhead';
    b.not = false;
  }
  if (CONTAINERS.includes(op)) b.body = [];
  if (op === 'ifElse') b.alt = [];
  return b;
}

/** How many blocks a list holds, the ones inside containers included. */
export function countBlocks(list: readonly Block[]): number {
  let n = 0;
  for (const b of list) n += 1 + countBlocks(b.body ?? []) + countBlocks(b.alt ?? []);
  return n;
}

export const programSize = (p: Program) => countBlocks(p.main) + countBlocks(p.routine);

export function cloneBlocks(list: readonly Block[]): Block[] {
  return list.map((b) => ({ ...b, body: b.body ? cloneBlocks(b.body) : undefined, alt: b.alt ? cloneBlocks(b.alt) : undefined }));
}

export const cloneProgram = (p: Program): Program => ({ main: cloneBlocks(p.main), routine: cloneBlocks(p.routine) });
export const emptyProgram = (): Program => ({ main: [], routine: [] });

const OPS = new Set<Op>(Object.keys(GROUP) as Op[]);
const SENSORS = new Set<string>([
  'pathAhead',
  'pathLeft',
  'pathRight',
  'atTarget',
  'camAway',
  'laserOff',
  'doorOpen',
  'fanGap',
  'gateOpen',
  'batteryLow',
  'signalGreen',
  'signalBlue',
]);
/** The sensors older saves held, which are a path sensor with `unmarked` now. */
const OLD_UNMARKED: Record<string, Sensor> = { unmarkedAhead: 'pathAhead', unmarkedLeft: 'pathLeft', unmarkedRight: 'pathRight' };

/** The most blocks a contract's programs may hold in all, so also the deepest they can nest. */
export const MAX_BLOCKS = 200;

/** Reads a saved list of blocks, dropping anything that isn't one. */
export function readBlocks(raw: unknown, depth = 0): Block[] {
  if (!Array.isArray(raw) || depth > MAX_BLOCKS) return [];
  const out: Block[] = [];
  for (const r of raw.slice(0, MAX_BLOCKS)) {
    if (!r || typeof r !== 'object' || !OPS.has((r as Block).op)) continue;
    const s = r as Block;
    const b: Block = { op: s.op };
    const num = NUMBERED[s.op];
    if (num) b.n = typeof s.n === 'number' && s.n >= num.min && s.n <= num.max ? Math.floor(s.n) : num.start;
    if (s.op === 'turn') b.dir = s.dir === 'left' ? 'left' : 'right';
    if (s.op === 'signal') b.colour = s.colour === 'blue' ? 'blue' : 'green';
    if (ASKING.includes(s.op)) {
      const old = OLD_UNMARKED[s.sensor as string];
      b.sensor = old ?? (SENSORS.has(s.sensor as string) ? s.sensor : 'pathAhead');
      b.not = s.not === true;
      if ((old || s.unmarked === true) && PATH_SENSORS.includes(b.sensor!)) b.unmarked = true;
    }
    if (CONTAINERS.includes(s.op)) b.body = readBlocks(s.body, depth + 1);
    if (s.op === 'ifElse') b.alt = readBlocks(s.alt, depth + 1);
    // Fly and fly fast used to take a tile count; an older save's count becomes a repeat round one tile.
    const tiles = typeof s.n === 'number' ? Math.min(9, Math.floor(s.n)) : 1;
    if ((s.op === 'fly' || s.op === 'fast') && tiles > 1) out.push({ op: 'repeat', n: tiles, body: [b] });
    else out.push(b);
  }
  return out;
}
