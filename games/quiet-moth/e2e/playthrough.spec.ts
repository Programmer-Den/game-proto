import { expect, test, type Page } from '@playwright/test';

// Plays the first contract with real inputs: opens its briefing, plans the flight by tapping the fly
// block into the program three times, launches the drone and watches it fly to the
// target. The payout comes up with all three stars, and back on the city map the second one is open.
// Game state is only read, through the `game` object the dev build puts on window.

interface Block {
  op: string;
  n?: number;
}
interface State {
  screen: 'contracts' | 'program';
  mission: number;
  credits: number;
  stars: number[];
  selected: number;
  program: { main: Block[]; routine: Block[] }[];
  flight: { variant: number; tick: number; result: string | null; drones: { x: number; y: number; home: boolean }[] } | null;
  result: { won: boolean; why: string | null; paid: number; stars: { done: boolean; blocks: boolean; quality: boolean } | null } | null;
}
type Spot = { x: number; y: number; w: number; h: number };

const VIEW = { w: 960, h: 540 };
/** Game time per animation frame, every frame the same length. */
const FRAME_MS = 64;
/** Game time advanced between checks: a few animation frames. */
const STEP_MS = 192;
/**
 * How many times faster than real time the game plays, so the recorded video runs at that speed.
 * CI plays at 4x. A machine that can't keep up plays as fast as it can; the end of the run logs the
 * speed it reached.
 */
const SPEED = Number(process.env.PLAYTHROUGH_SPEED ?? 4);

function scene(page: Page) {
  const read = <T>(fn: (s: any) => T) =>
    page.evaluate(`(${fn.toString()})(window.game.scene.getScene('Game'))`) as Promise<T>;
  return {
    state: () => read<State>((s) => s.state),
    /** Every button on screen by id: `mission-0`, `plan`, `tool-fly`, `chip-1-n`, `launch`. */
    buttons: () => read<Record<string, Spot>>((s) => s.buttons),
  };
}

test('plays the first round', async ({ page }, testInfo) => {
  // Seeded like the other games' tests; the sim itself uses no randomness.
  await page.addInitScript(() => {
    let seed = 1234567;
    Math.random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  if (process.env.CPU_THROTTLE) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.CPU_THROTTLE) });
  }
  // The test owns the clock: game time only moves when the test advances it, one FRAME_MS
  // animation frame at a time, so the round plays the same on a slow runner as on a fast one.
  const start = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1_000));
  await page.addInitScript((frameMs) => {
    window.requestAnimationFrame = (cb) => window.setTimeout(() => cb(performance.now()), frameMs);
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
    // Phaser falls back to its canvas renderer, as CI has no GPU; the game looks the same either way.
    const getContext = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, id: string, ...rest: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string, ...rest: unknown[]) {
      return /webgl/i.test(id) ? null : getContext.call(this, id, ...rest);
    } as typeof HTMLCanvasElement.prototype.getContext;
  }, FRAME_MS);
  await page.goto('/games/quiet-moth/');
  const game = scene(page);
  const canvas = page.locator('canvas');

  let gameMs = 0;
  let startedAt = 0;

  /**
   * Advances game time in steps of `step` until `done` holds; returns false if `ms` ran out first. Once
   * the game has started, each step waits until real time catches up with game time / SPEED.
   */
  async function play(ms: number, done: () => Promise<boolean>, step = STEP_MS) {
    for (let t = 0; t <= ms; t += step) {
      if (await done()) return true;
      await page.clock.runFor(step);
      if (!startedAt) continue;
      gameMs += step;
      const ahead = gameMs / SPEED - (Date.now() - startedAt);
      if (ahead > 0) await new Promise((r) => setTimeout(r, ahead));
    }
    return done();
  }

  expect(
    // The contracts' buttons are made before the first frame is drawn; the loading screen goes once it is.
    await play(10_000, () =>
      page.evaluate(() => !!(window as any).game?.scene.getScene('Game')?.buttons?.['mission-0'] && !!document.querySelector('.game-overlay')?.hasAttribute('hidden')),
    ),
    'contracts drawn',
  ).toBe(true);
  startedAt = Date.now();

  const snap = async (name: string) =>
    await testInfo.attach(name, { body: await page.screenshot({ path: testInfo.outputPath(`${name}.png`) }), contentType: 'image/png' });

  /** Where a point in the 960x540 view is on the page. */
  async function onPage(at: { x: number; y: number }) {
    const box = (await canvas.boundingBox())!;
    const scale = box.width / VIEW.w;
    return { x: box.x + at.x * scale, y: box.y + at.y * scale };
  }
  /** Lets a frame draw, as a player's next tap would. */
  const frame = () => play(FRAME_MS, async () => false, FRAME_MS);
  async function press(id: string) {
    const spot = (await game.buttons())[id];
    expect(spot, `${id} on screen`).toBeTruthy();
    const p = await onPage(spot);
    await page.mouse.click(p.x, p.y);
    await frame();
  }

  // The city map: only the first contract is open, nothing is done and there are no credits yet.
  let s = await game.state();
  expect(s.screen).toBe('contracts');
  expect(s.mission).toBe(0);
  expect(s.credits).toBe(0);
  expect(s.stars.every((n) => n === 0)).toBe(true);
  await snap('playthrough-0-contracts');
  // The second contract is still locked: tapping it keeps the first picked.
  await press('mission-1');
  expect((await game.state()).mission).toBe(0);

  // The briefing's Plan the flight opens the program, empty.
  await press('plan');
  s = await game.state();
  expect(s.screen).toBe('program');
  expect(s.program).toHaveLength(1);
  expect(s.program[0].main).toHaveLength(0);

  // Tap the fly block in: it goes in under the start and is highlighted.
  await press('tool-fly');
  s = await game.state();
  expect(s.program[0].main).toEqual([{ op: 'fly' }]);
  expect(s.selected).toBe(1);
  // Fly moves one tile and the target is 3 tiles ahead of the window: two more, each under the last.
  await press('tool-fly');
  await press('tool-fly');
  s = await game.state();
  expect(s.program[0].main).toEqual([{ op: 'fly' }, { op: 'fly' }, { op: 'fly' }]);
  expect(s.selected).toBe(3);
  await snap('playthrough-1-program');

  // Launch: the drone flies the program, tile by tile.
  await press('launch');
  s = await game.state();
  expect(s.flight, 'the flight is under way').not.toBeNull();
  let shot = false;
  const done = await play(30_000, async () => {
    const now = await game.state();
    if (!shot && now.flight && now.flight.drones[0].x >= 2) {
      shot = true;
      await snap('playthrough-2-flying');
    }
    return !!now.result;
  });
  expect(done, 'flight over').toBe(true);
  s = await game.state();
  expect(s.flight!.result).toBe('won');
  expect(s.flight!.drones[0]).toMatchObject({ x: 3, y: 2 });
  expect(s.result!.won, 'the contract is done').toBe(true);
  expect(s.result!.stars, 'all three stars: done, within par and quick').toEqual({ done: true, blocks: true, quality: true });
  // 3 blocks is the expected solution, 2 under par (5): 10% of the base pay for each.
  expect(s.result!.paid, 'base pay, both bonuses and the under-par bonus').toBe(200);
  expect(s.credits).toBe(200);
  expect(s.stars[0]).toBe(3);
  await frame();
  await snap('playthrough-3-paid');

  // Back on the city map the second contract is open.
  await press('result-contracts');
  await press('mission-1');
  s = await game.state();
  expect(s.screen).toBe('contracts');
  expect(s.mission, 'the second contract is open').toBe(1);

  // The first contract earns its trophy (src/trophies/).
  const trophies = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('quiet-moth-trophies') ?? '{}')));
  expect(trophies, 'trophies earned in the first contract').toEqual(['firstFlight']);

  expect(errors).toEqual([]);
  const real = (Date.now() - startedAt) / 1000;
  console.log(`Played ${Math.round(gameMs / 1000)}s of game time at ${(gameMs / 1000 / real).toFixed(1)}x`);
});
