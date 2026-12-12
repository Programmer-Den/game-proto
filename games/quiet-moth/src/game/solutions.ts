import type { Block, Colour, Program, Sensor } from './program';

/**
 * A program that solves each mission (one per drone), with only the commands open by then. The
 * mission check (`e2e/missions.spec.ts`) flies every one on every map, so a change to a map, a
 * hazard or the sim that makes a mission impossible fails there. They also set each mission's par.
 */

const F: Block = { op: 'fly' };
/** `n` tiles: one fly block, or a repeat round it. */
const fly = (n: number): Block => (n === 1 ? F : repeat(n, F));
const fast = (n: number): Block => (n === 1 ? { op: 'fast' } : repeat(n, { op: 'fast' }));
const R: Block = { op: 'turn', dir: 'right' };
const L: Block = { op: 'turn', dir: 'left' };
const photo: Block = { op: 'photo' };
const home: Block = { op: 'home' };
const lamp: Block = { op: 'lamp' };
const charger: Block = { op: 'charger' };
const charge: Block = { op: 'charge' };
const marker: Block = { op: 'marker' };
const back: Block = { op: 'back' };
const over: Block = { op: 'over' };
const lift: Block = { op: 'lift' };
const call: Block = { op: 'call' };
const hover = (n: number): Block => ({ op: 'hover', n });
const signal = (colour: Colour): Block => ({ op: 'signal', colour });
function repeat(n: number, ...body: Block[]): Block {
  return { op: 'repeat', n, body };
}
const wait = (sensor: Sensor, not = false): Block => ({ op: 'wait', sensor, not });
const when = (sensor: Sensor, body: Block[], not = false): Block => ({ op: 'if', sensor, not, body });
const either = (sensor: Sensor, body: Block[], alt: Block[], not = false): Block => ({ op: 'ifElse', sensor, not, body, alt });
/** An `if / else` on a path sensor that only counts unmarked tiles. */
const eitherUnmarked = (sensor: Sensor, body: Block[], alt: Block[]): Block => ({ op: 'ifElse', sensor, not: false, unmarked: true, body, alt });
const loop = (sensor: Sensor, body: Block[], not = false): Block => ({ op: 'while', sensor, not, body });
const main = (...list: Block[]): Program => ({ main: list, routine: [] });
const DIR = 'ESWN';
/** Flies the moves of a `corridor` (`'E4 S2 E3'`), starting east from its window. */
function route(moves: string): Block[] {
  const out: Block[] = [];
  let facing = 0;
  for (const m of moves.trim().split(/\s+/)) {
    const d = DIR.indexOf(m[0]);
    const turn = (d - facing + 4) % 4;
    if (turn === 1) out.push(R);
    else if (turn === 3) out.push(L);
    else if (turn === 2) out.push(R, R);
    facing = d;
    out.push(fly(Number(m.slice(1))));
  }
  return out;
}

export const SOLUTIONS: Record<string, Program[]> = {
  gardenShed: [main(F, F, F)],
  pottingShed: [main(fly(8))],
  boathouse: [main(fly(4), R, fly(3), L, fly(4))],
  oldMill: [main(fly(4), R, fly(2), L, fly(4), photo)],
  stairHall: [main(repeat(3, fly(2), R, fly(2), L), fly(2), photo, home)],
  architect: [main(fly(4), wait('camAway'), fly(7), R, fly(1), photo, home)],
  twinCottages: [main(fly(5), when('pathLeft', [L]), when('pathRight', [R]), fly(2), photo, home)],
  rowHouses: [main(fly(4), either('pathLeft', [L], [R]), fly(3), photo, home)],
  longBarn: [main(loop('pathAhead', [fly(1)]), R, loop('pathAhead', [fly(1)]), photo, home)],
  blackout: [main(lamp, loop('atTarget', [either('pathRight', [R, fly(1)], [either('pathAhead', [fly(1)], [L])])], true), photo, home)],
  laserLibrary: [main(fly(3), hover(2), fly(7), photo, home)],
  toyFactory: [main(fast(3), wait('doorOpen'), fast(4), wait('fanGap'), fast(4), photo, home)],
  nightOffice: [main(charger, hover(9), fly(6), R, fly(4), R, fly(9), fly(4), photo, home)],
  serverCellar: [main(fly(9), fly(5), charge, R, fly(4), L, fly(1), R, fly(2), photo, home)],
  greenhouse: [main(fly(6), R, fly(2), L, wait('gateOpen'), fly(5), L, fly(2), photo, home), main(fly(3), hover(9), home)],
  harbourWatch: [
    main(fly(1), L, fly(1), signal('green'), wait('signalBlue'), home),
    main(wait('signalGreen'), fly(9), fly(5), L, fly(1), photo, signal('blue'), home),
  ],
  harbourVilla: [
    main(fly(7), wait('signalGreen'), wait('signalBlue'), home),
    main(wait('gateOpen'), fly(9), fly(8), L, fly(2), photo, signal('green'), home),
    main(fly(1), L, fly(2), R, wait('gateOpen'), fly(9), fly(6), R, fly(4), photo, signal('blue'), home),
    main(fly(3), wait('signalGreen'), wait('signalBlue'), home),
  ],
  airDucts: [main(loop('atTarget', [marker, eitherUnmarked('pathAhead', [fly(1)], [R])], true), photo, home)],
  deepDucts: [
    main(
      loop('atTarget', [marker, eitherUnmarked('pathRight', [R, fly(1)], [eitherUnmarked('pathAhead', [fly(1)], [eitherUnmarked('pathLeft', [L, fly(1)], [back])])])], true),
      photo,
      home,
    ),
  ],
  furnitureStore: [main(fly(1), R, over, fly(3), over, fly(1), photo, home)],
  clockTower: [main(fly(7), lift, fly(1), wait('laserOff'), fly(4), R, fly(2), photo, home)],
  grandHotel: [
    {
      main: [fly(2), call, fly(8), lift, fly(6), call, fly(4), lift, fly(4), call, home],
      routine: [R, fly(2), photo, R, R, fly(2), R],
    },
  ],
  bakery: [main(...route('E4 S3 E5 N2 E3'), photo, home)],
  cornerShops: [main(fly(3), either('pathLeft', [L], [R]), fly(3), either('pathRight', [R], [L]), fly(2), photo, home)],
  tramDepot: [main(loop('pathAhead', [F]), R, loop('pathAhead', [F]), L, loop('pathAhead', [F]), photo, home)],
  cinema: [main(lamp, loop('atTarget', [either('pathRight', [R, F], [either('pathAhead', [F], [L])])], true), photo, home)],
  bottlingPlant: [main(fast(3), wait('fanGap'), fast(5), wait('fanGap'), fast(3), photo, home)],
  sewers: [
    main(
      loop('atTarget', [marker, eitherUnmarked('pathRight', [R, F], [eitherUnmarked('pathAhead', [F], [eitherUnmarked('pathLeft', [L, F], [back])])])], true),
      photo,
      home,
    ),
  ],
  observatory: [main(fly(6), lift, fly(5), photo, home)],
  operaHouse: [{ main: [fly(2), call, fly(3), call, fly(4), call, fly(3), call, home], routine: [R, fly(2), photo, R, R, fly(2), R] }],
  hedgeMaze: [main(fly(3), R, fly(3), L, fly(4), L, fly(2), R, fly(2))],
  lighthouse: [main(repeat(6, fly(1), R, fly(1), L), photo, home)],
  artGallery: [main(fly(3), wait('camAway'), fly(5), wait('camAway'), fly(4), R, fly(1), photo, home)],
  farmhouses: [main(loop('pathAhead', [fly(1)]), either('pathLeft', [L], [R]), loop('pathAhead', [fly(1)]), photo, home)],
  wineCellar: [main(lamp, loop('atTarget', [either('pathRight', [R, fly(1)], [either('pathAhead', [fly(1)], [L])])], true), photo, home)],
  laserVault: [main(fly(3), wait('laserOff'), fly(3), wait('laserOff'), fly(3), wait('laserOff'), fly(4), photo, home)],
  printShop: [main(fly(9), fly(1), charge, fly(7), R, fly(2), photo, home)],
  canalDucts: [
    main(
      loop('atTarget', [marker, eitherUnmarked('pathRight', [R, fly(1)], [eitherUnmarked('pathAhead', [fly(1)], [eitherUnmarked('pathLeft', [L, fly(1)], [back])])])], true),
      photo,
      home,
    ),
  ],
};
