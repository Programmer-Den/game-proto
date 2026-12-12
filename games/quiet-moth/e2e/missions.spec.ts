import { expect, test } from '@playwright/test';
import { MAIN, MISSIONS, PAR_ROOM, commandsFor, payFor, solutionOf, starsFor } from '../src/game/missions';
import { type Block, GROUP, type Program, programSize } from '../src/game/program';
import { MAX_TICKS, Sim, TICKS_PER_SECOND } from '../src/game/sim';
import { SOLUTIONS } from '../src/game/solutions';

// Flies the reference program of every mission on every map, without a browser: each mission has to
// be solvable with the commands open by then, within its par and with its quality star.

function walk(list: readonly Block[], f: (b: Block) => void) {
  for (const b of list) {
    f(b);
    walk(b.body ?? [], f);
    walk(b.alt ?? [], f);
  }
}

export function fly(index: number, programs: Program[], map: string[]) {
  const m = MISSIONS[index];
  const sim = new Sim({
    rows: map,
    hazards: m.hazards ?? {},
    programs,
    goal: m.goal,
    dark: !!m.dark,
    battery: m.battery ?? null,
    seenLimit: 2,
    maxTicks: MAX_TICKS,
  });
  const result = sim.runAll();
  const battery = Math.min(...sim.drones.map((d) => d.battery));
  return { result, sim, outcome: { won: result === 'won', blocks: programs.reduce((n, p) => n + programSize(p), 0), seen: sim.seen, battery, seconds: sim.tick / TICKS_PER_SECOND } };
}

for (const [index, m] of MISSIONS.entries()) {
  test(`mission ${index + 1} ${m.id} is solvable`, () => {
    const programs = solutionOf(m);
    expect(programs, 'a solution').toBeTruthy();
    expect(programs.length).toBe(m.drones ?? 1);
    const open = new Set(commandsFor(index));
    for (const p of programs)
      for (const list of [p.main, p.routine])
        walk(list, (b) => {
          expect(open.has(b.op), `${b.op} is open`).toBe(true);
          if (b.sensor) expect(m.sensors, `${b.sensor} is offered`).toContain(b.sensor);
        });
    for (const [i, map] of m.maps.entries()) {
      const { result, outcome } = fly(index, programs, map);
      console.log(`${m.id} map ${i + 1}: ${result}, ${outcome.blocks} blocks (par ${m.par}), seen ${outcome.seen}, battery ${outcome.battery}, ${outcome.seconds}s (${m.quality} ${m.qualityPar ?? ''})`);
      expect(result, `map ${i + 1}`).toBe('won');
      const stars = starsFor(m, outcome);
      expect(stars.blocks, 'blocks star').toBe(true);
      expect(stars.quality, 'quality star').toBe(true);
    }
  });
}

test('par is the expected solution plus two, and each block under it pays 10% more', () => {
  for (const m of MISSIONS) expect(m.par, m.id).toBe(solutionOf(m).reduce((n, p) => n + programSize(p), 0) + PAR_ROOM);
  const m = MISSIONS[0];
  const all = { blocks: true, quality: true };
  expect(payFor(m, all, m.par)).toBe(180);
  expect(payFor(m, all, m.par - 1)).toBe(190);
  expect(payFor(m, all, m.par - 2)).toBe(200);
  expect(payFor(m, all, m.par - 5), 'no more than the expected solution earns').toBe(200);
});

test('side contracts bring no new command and branch off a main contract', () => {
  for (const [i, m] of MISSIONS.entries()) {
    if (!m.after) continue;
    expect(m.unlock, m.id).toBeUndefined();
    const main = MISSIONS.findIndex((o) => o.id === m.after);
    expect(MAIN, `${m.id} hangs off a main contract`).toContain(main);
    expect(commandsFor(i)).toEqual(commandsFor(main));
    expect(m.district).toBe(MISSIONS[main].district);
  }
});

test('every command is open by the 30th main contract', () => {
  const all = Object.keys(GROUP);
  expect(new Set(commandsFor(MAIN[29])).size, 'commands open at the 30th').toBe(all.length);
});

test('every mission brings at most one new command', () => {
  const seen = new Set<string>();
  for (const m of MISSIONS) {
    if (!m.unlock) continue;
    expect(seen.has(m.unlock), m.unlock).toBe(false);
    seen.add(m.unlock);
  }
});

// The new command of a mission should be needed: the obvious program without it falls short.
/** Flies `n` tiles straight on: fly moves one tile, so a repeat round it. */
const go = (n: number): Block => ({ op: 'repeat', n, body: [{ op: 'fly' }] });
const follow: Block = {
  op: 'while',
  sensor: 'atTarget',
  not: true,
  body: [
    {
      op: 'ifElse',
      sensor: 'pathRight',
      body: [{ op: 'turn', dir: 'right' }, { op: 'fly' }],
      alt: [{ op: 'ifElse', sensor: 'pathAhead', body: [{ op: 'fly' }], alt: [{ op: 'turn', dir: 'left' }] }],
    },
  ],
};
const shortcuts: [string, Block[], (r: ReturnType<typeof fly>) => boolean][] = [
  ['blackout', [follow, { op: 'photo' }, { op: 'home' }], (r) => r.result !== 'won'],
  ['laserLibrary', [go(9), { op: 'fly' }, { op: 'photo' }, { op: 'home' }], (r) => r.outcome.seen > 0],
  ['toyFactory', [go(9), go(2), { op: 'photo' }, { op: 'home' }], (r) => r.result !== 'won'],
  ['serverCellar', [go(9), go(5), { op: 'turn', dir: 'right' }, go(4)], (r) => r.result !== 'won'],
  ['airDucts', [follow, { op: 'photo' }, { op: 'home' }], (r) => r.result !== 'won'],
  ['artGallery', [go(9), go(3), { op: 'turn', dir: 'right' }, { op: 'fly' }, { op: 'photo' }, { op: 'home' }], (r) => r.outcome.seen > 0],
  ['laserVault', [go(9), go(4), { op: 'photo' }, { op: 'home' }], (r) => r.outcome.seen > 0],
  ['printShop', [go(9), go(8), { op: 'turn', dir: 'right' }, go(2), { op: 'photo' }, { op: 'home' }], (r) => r.result !== 'won'],
  ['clockTower', [go(7), { op: 'lift' }, go(5), { op: 'turn', dir: 'right' }, go(2), { op: 'photo' }, { op: 'home' }], (r) => r.outcome.seen > 0],
];
for (const [id, list, fails] of shortcuts)
  test(`${id} needs its command`, () => {
    const index = MISSIONS.findIndex((m) => m.id === id);
    expect(MISSIONS[index].maps.some((map) => fails(fly(index, [{ main: list, routine: [] }], map)))).toBe(true);
  });

test('deep ducts need more than marking the way', () => {
  const index = MISSIONS.findIndex((m) => m.id === 'deepDucts');
  const prev = SOLUTIONS.airDucts;
  for (const tryIt of [[{ main: [follow], routine: [] }], prev]) expect(MISSIONS[index].maps.some((map) => fly(index, tryIt, map).result !== 'won')).toBe(true);
});
