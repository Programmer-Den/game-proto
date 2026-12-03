import { expect, test } from '@playwright/test';
import { MAIN, MISSIONS, commandsFor, starsFor } from '../src/game/missions';
import { type Block, type Program, programSize } from '../src/game/program';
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
    const programs = SOLUTIONS[m.id];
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

test('every mission brings at most one new command', () => {
  const seen = new Set<string>();
  for (const m of MISSIONS) {
    if (!m.unlock) continue;
    expect(seen.has(m.unlock), m.unlock).toBe(false);
    seen.add(m.unlock);
  }
});

// The new command of a mission should be needed: the obvious program without it falls short.
const follow: Block = {
  op: 'while',
  sensor: 'atTarget',
  not: true,
  body: [
    {
      op: 'ifElse',
      sensor: 'pathRight',
      body: [{ op: 'turn', dir: 'right' }, { op: 'fly', n: 1 }],
      alt: [{ op: 'ifElse', sensor: 'pathAhead', body: [{ op: 'fly', n: 1 }], alt: [{ op: 'turn', dir: 'left' }] }],
    },
  ],
};
const shortcuts: [string, Block[], (r: ReturnType<typeof fly>) => boolean][] = [
  ['blackout', [follow, { op: 'photo' }, { op: 'home' }], (r) => r.result !== 'won'],
  ['laserLibrary', [{ op: 'fly', n: 9 }, { op: 'fly', n: 1 }, { op: 'photo' }, { op: 'home' }], (r) => r.outcome.seen > 0],
  ['toyFactory', [{ op: 'fly', n: 9 }, { op: 'fly', n: 2 }, { op: 'photo' }, { op: 'home' }], (r) => r.result !== 'won'],
  ['serverCellar', [{ op: 'fly', n: 9 }, { op: 'fly', n: 5 }, { op: 'turn', dir: 'right' }, { op: 'fly', n: 4 }], (r) => r.result !== 'won'],
  ['airDucts', [follow, { op: 'photo' }, { op: 'home' }], (r) => r.result !== 'won'],
  ['artGallery', [{ op: 'fly', n: 9 }, { op: 'fly', n: 3 }, { op: 'turn', dir: 'right' }, { op: 'fly', n: 1 }, { op: 'photo' }, { op: 'home' }], (r) => r.outcome.seen > 0],
  ['laserVault', [{ op: 'fly', n: 9 }, { op: 'fly', n: 4 }, { op: 'photo' }, { op: 'home' }], (r) => r.outcome.seen > 0],
  ['printShop', [{ op: 'fly', n: 9 }, { op: 'fly', n: 8 }, { op: 'turn', dir: 'right' }, { op: 'fly', n: 2 }, { op: 'photo' }, { op: 'home' }], (r) => r.result !== 'won'],
  ['clockTower', [{ op: 'fly', n: 7 }, { op: 'lift' }, { op: 'fly', n: 5 }, { op: 'turn', dir: 'right' }, { op: 'fly', n: 2 }, { op: 'photo' }, { op: 'home' }], (r) => r.outcome.seen > 0],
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
