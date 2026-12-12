import type { Block, Program, Sensor } from './program';
import { MAX_TICKS, Sim, TICKS_PER_SECOND, type Hazards } from './sim';
import { carve, maze } from './maps';
import type { District, Mission, Quality, Tag } from './missions';

/**
 * Contracts 31 to 100 on the main road and the side contracts beside them, made from a few families
 * of map with their solutions: corridors with hazards on the way (cameras, lasers, doors, sockets,
 * furniture), mazes followed by a wall or by markers, mirrored and stretched houses that one program
 * flies with sensors, alcoves for a routine and two drones at a gate. Every one brings no new command.
 * Each is made from a seed, so it is the same on every device; `e2e/missions.spec.ts` flies them all.
 * The time and battery goals are set from flying the solution, the first time they are asked for.
 */

/** The districts these contracts lie in, after the hand-made ones. */
export const LATER_DISTRICTS = ['market', 'campus', 'riverside', 'industry', 'museums', 'embassy', 'heights'] as const;
export type LaterDistrict = (typeof LATER_DISTRICTS)[number];

/** The ids of each district's contracts: ten on the main road, then four side contracts. */
const NAMES: Record<LaterDistrict, string[]> = {
  market: [
    'spiceStalls', 'fishmonger', 'cheeseCellar', 'flowerHall', 'toyBazaar', 'clockmaker', 'oldPharmacy', 'marketHall', 'teaMerchant', 'auctionHouse',
    'silkWeaver', 'pawnShop', 'bookbinder', 'candleShop',
  ],
  campus: [
    'lectureHall', 'chemistryLab', 'oldLibrary', 'studentHalls', 'botanicGarden', 'physicsTower', 'roboticsLab', 'deansOffice', 'archiveVault', 'greatHall',
    'rowingClub', 'refectory', 'planetarium', 'bellTower',
  ],
  riverside: [
    'boatSheds', 'waterMill', 'lockKeeper', 'fishingLodge', 'riverVilla', 'oldBrewery', 'swanIsland', 'ferryStation', 'pumpHouse', 'willowManor',
    'bridgeTavern', 'reedHuts', 'paperMill', 'dyeWorks',
  ],
  industry: [
    'steelWorks', 'glassFactory', 'railYard', 'powerStation', 'gasworks', 'cannery', 'tyreDepot', 'cablePlant', 'foundry', 'coalBunker',
    'sawmill', 'brickworks', 'waterTower', 'craneYard',
  ],
  museums: [
    'fossilHall', 'armourGallery', 'mapRoom', 'coinCabinet', 'sculptureCourt', 'naturalHistory', 'tapestryHall', 'modernArt', 'shipMuseum', 'crownJewels',
    'dollMuseum', 'musicMuseum', 'clockMuseum', 'glassMuseum',
  ],
  embassy: [
    'consulate', 'residence', 'tradeMission', 'cipherRoom', 'ballroom', 'visaOffice', 'gardenPavilion', 'pressRoom', 'guestWing', 'treatyHall',
    'courierOffice', 'embassyGarage', 'wineStore', 'radioRoom',
  ],
  heights: [
    'skyTower', 'penthouse', 'rooftopGarden', 'bankVault', 'glassPyramid', 'weatherStation', 'cableCar', 'summitHotel', 'mayorsMansion', 'midnightGala',
    'helipad', 'iceRink', 'antennaMast', 'spa',
  ],
};

/** The family of each of a district's ten main contracts, in road order, then its four side contracts. */
type Family = 'cams' | 'follow' | 'lasers' | 'fork' | 'energy' | 'markMaze' | 'doors' | 'boxes' | 'team' | 'mixed' | 'long' | 'dark' | 'stretch' | 'over';
const MAIN_FAMILIES: Family[] = ['cams', 'follow', 'lasers', 'fork', 'energy', 'markMaze', 'doors', 'boxes', 'team', 'mixed'];
const SIDE_FAMILIES: Family[] = ['long', 'dark', 'stretch', 'over'];

export interface Made {
  contract: Omit<Mission, 'par'>;
  solution: Program[];
}

// ---- blocks for the solutions --------------------------------------------------------------------

const F: Block = { op: 'fly' };
const R: Block = { op: 'turn', dir: 'right' };
const L: Block = { op: 'turn', dir: 'left' };
const photo: Block = { op: 'photo' };
const home: Block = { op: 'home' };
const repeat = (n: number, ...body: Block[]): Block => ({ op: 'repeat', n, body });
const fly = (n: number): Block[] => (n <= 0 ? [] : n === 1 ? [F] : [repeat(Math.min(9, n), F), ...fly(n - 9)]);
const wait = (sensor: Sensor, not = false): Block => ({ op: 'wait', sensor, not });
const either = (sensor: Sensor, body: Block[], alt: Block[], unmarked = false): Block => ({ op: 'ifElse', sensor, not: false, ...(unmarked ? { unmarked } : {}), body, alt });
const loop = (sensor: Sensor, body: Block[], not = false): Block => ({ op: 'while', sensor, not, body });
const main = (...list: Block[]): Program => ({ main: list, routine: [] });

/** A seeded random number in [0, 1), the same on every device. */
function rng(seed: number) {
  let r = seed % 2147483647 || 1;
  return () => (r = (r * 16807) % 2147483647) / 2147483647;
}
const between = (rnd: () => number, a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));

// ---- corridors with hazards ------------------------------------------------------------------------

/** What waits on a tile of a corridor: a camera above it, a laser, a sliding door, a socket or furniture. */
type Mark = 'K' | 'L' | 'S' | 'O' | 'f';

/**
 * A winding corridor east from the window: `turns` legs north or south between legs east, and
 * marks on tiles inside the legs east, at least `gap` tiles apart. Returns its moves and the marks
 * by the tile's place along the way.
 */
function windingWay(rnd: () => number, turns: number, kinds: Mark[], gap = 5) {
  const legs: string[] = [];
  const marks: Record<number, Mark> = {};
  let at = 0;
  let next = 0;
  // How far south of the window the way is: it never goes north of it, so the exit window by the
  // target comes after the way in (in reading order, which picks the window a drone starts at).
  let south = 0;
  for (let leg = 0; leg <= turns; leg++) {
    const east = between(rnd, 5, 8);
    legs.push(`E${east}`);
    // A mark inside the leg: not on its first or last tile, where the way turns.
    for (let k = at + 2; k <= at + east - 2; k++)
      if (next < kinds.length && k - (Object.keys(marks).map(Number).pop() ?? -gap) >= gap && rnd() < 0.6) marks[k] = kinds[next++];
    at += east;
    if (leg < turns) {
      const down = between(rnd, 2, 4);
      const north = south - down >= 0 && rnd() < 0.5;
      south += north ? -down : down;
      legs.push(`${north ? 'N' : 'S'}${down}`);
      at += down;
    }
  }
  return { moves: legs.join(' '), marks, placed: next };
}

const HAZARD_CYCLE = { on: 6, off: 6 };

/** A corridor with its marks in place, its hazards and the program that flies it. */
function hazardWay(moves: string, marks: Record<number, Mark>, extra: Block[] = [photo, home]) {
  const { grid, cells } = carve(moves, Object.fromEntries(Object.entries(marks).filter(([, c]) => c !== 'K')));
  const cams: Hazards['cams'] = [];
  const kinds = { L: 0, S: 0 };
  const lasers: Hazards['lasers'] = [];
  const doors: Hazards['doors'] = [];
  // Cameras sit in the wall above their tile and look up (into the wall) and down (onto the tile) in turn.
  const camAt = Object.entries(marks)
    .filter(([, c]) => c === 'K')
    .map(([k]) => cells[Number(k)]);
  for (const [x, y] of camAt) grid[y - 1][x] = 'K';
  // A window just past the target, so the way home skips the hazards.
  const [tx, ty] = cells[cells.length - 1];
  grid[ty][tx + 1] = 'W';
  // Hazards go to their tiles in reading order.
  for (let y = 0; y < grid.length; y++)
    for (let x = 0; x < grid[y].length; x++) {
      const c = grid[y][x];
      if (c === 'K') cams.push({ dirs: [3, 1], hold: 8, range: 2, offset: 4 * cams.length });
      if (c === 'L') lasers.push({ ...HAZARD_CYCLE, offset: 3 * kinds.L++ });
      if (c === 'S') doors.push({ ...HAZARD_CYCLE, offset: 4 * kinds.S++ });
    }
  // The program: fly leg by leg; one tile short of a hazard, wait for it to start its safe turn.
  const out: Block[] = [];
  let facing = 0;
  let tile = 0;
  let run = 0;
  const flush = () => {
    out.push(...fly(run));
    run = 0;
  };
  for (const m of moves.split(' ')) {
    const d = 'ESWN'.indexOf(m[0]);
    const turn = (d - facing + 4) % 4;
    if (turn) flush();
    if (turn === 1) out.push(R);
    if (turn === 3) out.push(L);
    facing = d;
    for (let k = 0; k < Number(m.slice(1)); k++) {
      tile++;
      const mark = marks[tile];
      if (mark === 'K' || mark === 'L' || mark === 'S') {
        flush();
        // Wait for the hazard to turn dangerous, then safe again: so the whole safe turn is left to pass.
        const sensor: Sensor = mark === 'K' ? 'camAway' : mark === 'L' ? 'laserOff' : 'doorOpen';
        out.push(wait(sensor, true), wait(sensor));
        run++;
      } else if (mark === 'f') {
        flush();
        out.push({ op: 'over' });
      } else if (mark === 'O') {
        run++;
        flush();
        out.push({ op: 'charge' });
      } else run++;
    }
  }
  flush();
  out.push(...extra);
  return { rows: grid.map((r) => r.join('')), hazards: { cams, lasers, doors }, program: out, tiles: tile };
}

// ---- the families ----------------------------------------------------------------------------------

interface Slot {
  id: string;
  district: LaterDistrict;
  family: Family;
  /** 0 to 69 along the road for a main contract (its place after the 30th); a side contract's main contract's. */
  step: number;
  after?: string;
}

const PATH: Sensor[] = ['pathAhead', 'pathLeft', 'pathRight', 'atTarget'];

function make(slot: Slot): Made {
  const rnd = rng(9173 + slot.step * 7919 + slot.family.length * 104729 + (slot.after ? 31 : 0));
  // How far along: 0 at contract 31, 1 at contract 100.
  const t = slot.step / 69;
  const size = Math.round(t * 4);
  const base = {
    id: slot.id,
    district: slot.district as District,
    ...(slot.after ? { after: slot.after } : {}),
    difficulty: 5 + Math.round(t * 5) - (slot.after ? 1 : 0),
    intel: [] as Mission['intel'],
    story: `story-${slot.family}`,
  };
  const contract = (c: Partial<Omit<Mission, 'par'>> & Pick<Mission, 'sensors' | 'goal' | 'maps' | 'tags'>, solution: Program[], quality: Quality = 'time'): Made => ({
    contract: { ...base, quality, ...c },
    solution,
  });
  switch (slot.family) {
    case 'cams':
    case 'lasers':
    case 'doors':
    case 'mixed':
    case 'over':
    case 'long': {
      const kinds: Record<string, Mark[]> = {
        cams: ['K', 'K', 'K', 'K', 'K'],
        lasers: ['L', 'L', 'L', 'L', 'L'],
        doors: ['S', 'S', 'S', 'S', 'S'],
        mixed: ['K', 'L', 'f', 'S', 'K', 'L'],
        over: ['f', 'f', 'f', 'f', 'f'],
        long: [],
      };
      const want = slot.family === 'long' ? 0 : 2 + Math.min(3, size);
      const way = windingWay(rnd, 2 + size, kinds[slot.family].slice(0, want));
      const h = hazardWay(way.moves, way.marks);
      const sensors: Sensor[] =
        slot.family === 'cams' ? ['camAway', 'pathAhead'] : slot.family === 'lasers' ? ['laserOff', 'pathAhead'] : slot.family === 'doors' ? ['doorOpen', 'pathAhead'] : slot.family === 'mixed' ? ['camAway', 'laserOff', 'doorOpen', 'pathAhead'] : ['pathAhead'];
      const tags: Tag[] = slot.family === 'cams' || slot.family === 'mixed' ? ['stealth'] : slot.family === 'lasers' || slot.family === 'doors' ? ['stealth', 'timing'] : [];
      const quality: Quality = slot.family === 'cams' || slot.family === 'lasers' || slot.family === 'mixed' ? 'unseen' : 'time';
      const timing = slot.family === 'lasers' || slot.family === 'doors' || slot.family === 'mixed';
      return contract({ sensors, goal: 'photoHome', maps: [h.rows], hazards: h.hazards, tags, ...(timing ? { intel: [{ id: 'timing', price: 40 + 10 * size, kind: 'timing' }] } : {}) }, [main(...h.program)], quality);
    }
    case 'energy': {
      // A long way with a socket on it; the battery holds less than the flight there and back.
      const length = (moves: string) => moves.split(' ').reduce((n, m) => n + Number(m.slice(1)), 0);
      let way = windingWay(rnd, 3 + Math.min(1, size), []);
      while (length(way.moves) > 44 || length(way.moves) < 26) way = windingWay(rnd, 3 + Math.min(1, size), []);
      const tiles = length(way.moves);
      // Charged full halfway, the rest of the way is easy; without charging the battery runs out.
      const socket = Math.ceil(tiles / 2);
      const h = hazardWay(way.moves, { [socket]: 'O' });
      const battery = Math.min(95, 2 * socket + 12);
      return contract(
        { sensors: ['batteryLow', 'pathAhead'], goal: 'photoHome', maps: [h.rows], battery, tags: ['energy'], intel: [{ id: 'chargers', price: 50 + 10 * size, kind: 'chargers' }] },
        [main(...h.program)],
        'battery',
      );
    }
    case 'follow':
    case 'dark': {
      const w = 9 + 2 * Math.min(4, size + (slot.family === 'dark' ? 0 : 1));
      const h = 9 + 2 * Math.min(2, size);
      const dark = slot.family === 'dark';
      const program = main(...(dark ? [{ op: 'lamp' } as Block] : []), loop('atTarget', [either('pathRight', [R, F], [either('pathAhead', [F], [L])])], true), photo, home);
      return contract(
        { sensors: PATH, goal: 'photoHome', maps: [maze(w, h, between(rnd, 1, 99999)), maze(w, h, between(rnd, 1, 99999))], tags: dark ? ['dark', 'maze'] : ['maze'], dark, ...(dark ? {} : { hidden: [{ x: 0, y: 0, w, h }] }), intel: [{ id: 'plan', price: 60 + 15 * size, kind: 'area', room: 'back', rect: { x: 0, y: 0, w, h } }] },
        [program],
      );
    }
    case 'markMaze': {
      const w = 15 + 2 * size;
      const h = 11 + 2 * Math.min(2, size);
      const odd = (n: number) => n - (n % 2 === 0 ? 1 : 0);
      const target = (): [number, number] => [odd(between(rnd, 5, w - 4)), odd(between(rnd, 3, h - 3))];
      const program = main(
        loop('atTarget', [{ op: 'marker' }, either('pathRight', [R, F], [either('pathAhead', [F], [either('pathLeft', [L, F], [{ op: 'back' }], true)], true)], true)], true),
        photo,
        home,
      );
      return contract(
        { sensors: PATH, goal: 'photoHome', maps: [maze(w, h, between(rnd, 1, 99999), 6 + 2 * size, target()), maze(w, h, between(rnd, 1, 99999), 6 + 2 * size, target())], tags: ['maze'], hidden: [{ x: 0, y: 0, w, h }], intel: [{ id: 'plan', price: 80 + 15 * size, kind: 'area', room: 'west', rect: { x: 0, y: 0, w, h } }] },
        [program],
      );
    }
    case 'fork': {
      // Two houses, built mirror-wise: one program turns where the way does.
      const a = between(rnd, 3, 6 + size);
      const b = between(rnd, 2, 4);
      const c = between(rnd, 3, 6 + size);
      const program = main(...fly(a), either('pathLeft', [L], [R]), ...fly(b), either('pathRight', [R], [L]), ...fly(c), photo, home);
      return contract({ sensors: PATH, goal: 'photoHome', maps: [carve(`E${a} N${b} E${c}`).rows, carve(`E${a} S${b} E${c}`).rows], tags: [] }, [program]);
    }
    case 'stretch': {
      // Three houses with legs of different lengths: fly on while the way is clear.
      const north = rnd() < 0.5;
      const leg = () => between(rnd, 3, 7 + size);
      const maps = [0, 1, 2].map(() => carve(`E${leg()} ${north ? 'N' : 'S'}${between(rnd, 2, 5)} E${leg()}`).rows);
      const on = loop('pathAhead', [F]);
      const program = main(on, north ? L : R, on, north ? R : L, on, photo, home);
      return contract({ sensors: PATH, goal: 'photoHome', maps, tags: [] }, [program]);
    }
    case 'boxes': {
      // Targets in alcoves south of one corridor, at uneven gaps: a routine photographs each.
      const n = 4 + Math.min(2, size);
      const depth = between(rnd, 1, 3);
      const xs: number[] = [];
      let x = 0;
      for (let i = 0; i < n; i++) xs.push((x += between(rnd, 2, 5)));
      const w = x + 2;
      const rows = [
        '#'.repeat(w),
        'W' + '.'.repeat(w - 2) + '#',
        ...Array.from({ length: depth }, (_, k) => [...Array(w)].map((_, i) => (xs.includes(i) ? (k === depth - 1 ? 'T' : '.') : '#')).join('')),
        '#'.repeat(w),
      ];
      const calls: Block[] = [];
      let at = 0;
      for (const bx of xs) {
        calls.push(...fly(bx - at), { op: 'call' });
        at = bx;
      }
      return contract({ sensors: ['pathAhead', 'atTarget'], goal: 'photoHome', maps: [rows], tags: [] }, [{ main: [...calls, home], routine: [R, ...fly(depth), photo, R, R, ...fly(depth), R] }]);
    }
    case 'team': {
      // One drone holds the gate switch; the other flies through, takes the photo and signals it can go.
      const c = between(rnd, 3, 6 + size);
      const a = between(rnd, 3, 6 + size);
      const b = between(rnd, 2, 5 + size);
      const w = Math.max(c + 3, a + b + 4);
      const row = (s: string) => s + '#'.repeat(w - s.length);
      const rows = [
        '#'.repeat(w),
        row('W' + '.'.repeat(c) + 'P'),
        '#'.repeat(w),
        row('W' + '.'.repeat(a) + 'G' + '.'.repeat(b) + 'T'),
        row('#'.repeat(a + b + 2) + 'W'),
        '#'.repeat(w),
      ];
      const holder = main(...fly(c + 1), wait('signalGreen'), home);
      const flier = main(...fly(a), wait('gateOpen'), ...fly(b + 2), photo, { op: 'signal', colour: 'green' }, home);
      return contract({ sensors: ['gateOpen', 'signalGreen', 'signalBlue', 'pathAhead'], goal: 'photoHome', maps: [rows], drones: 2, tags: ['team'] }, [holder, flier]);
    }
  }
}

/** Contracts 31 to 100 and their side contracts, in road order (a district's side contracts after its main ones). */
export const MADE: Made[] = LATER_DISTRICTS.flatMap((district, d) => {
  const ids = NAMES[district];
  const mains = MAIN_FAMILIES.map((family, k) => make({ id: ids[k], district, family, step: d * 10 + k }));
  // Side contracts branch off the 2nd, 4th, 7th and 9th main contract of the district.
  const sides = SIDE_FAMILIES.map((family, k) => {
    const off = [1, 3, 6, 8][k];
    return make({ id: ids[10 + k], district, family, step: d * 10 + off, after: ids[off] });
  });
  return [...mains, ...sides];
});

export const MADE_SOLUTIONS: Record<string, Program[]> = Object.fromEntries(MADE.map((m) => [m.contract.id, m.solution]));

/** Flies a made contract's solution on every map, for its time or battery goal: the worst map counts. */
export function measuredGoal(c: Omit<Mission, 'par' | 'qualityPar'>, solution: Program[]) {
  let seconds = 0;
  let battery = 100;
  for (const rows of c.maps) {
    const sim = new Sim({ rows, hazards: c.hazards ?? {}, programs: solution, goal: c.goal, dark: !!c.dark, battery: c.battery ?? null, seenLimit: 3, maxTicks: MAX_TICKS });
    sim.runAll();
    seconds = Math.max(seconds, sim.tick / TICKS_PER_SECOND);
    battery = Math.min(battery, ...sim.drones.map((dr) => dr.battery));
  }
  // Some room over the solution, as the hand-made contracts have.
  return c.quality === 'battery' ? Math.max(5, Math.floor(battery / 5) * 5 - 5) : Math.ceil(seconds * 1.3);
}
