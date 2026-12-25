import { expect, test, type Page } from '@playwright/test';

// Plays the first round of Emberwalk with real inputs: the hero walks into the meadow and meets his
// first enemy, a tap on Heavy strike as it raises its weapon counts as well timed, the enemies slain
// bring coins, loot and item experience, a look at the Gear panel shows it, and four stages on he
// sells the loot at the first campfire. Game state is only read, through the `game` object the dev
// build puts on window.

type SkillId = 'strike' | 'whirl' | 'heal' | 'bolt';
interface State {
  coins: number;
  loot: number;
  stage: number;
  slain: number;
  perfect: number;
  falls: number;
  weapon: { step: number; level: number; xp: number };
  phase: 'walk' | 'camp' | 'clear' | 'fallen';
  foes: { kind: string; hp: number }[];
}
type Spot = { x: number; y: number; w: number; h: number };

const VIEW = { w: 960, h: 540 };
/** The rules the first round goes through, from src/game/world.ts. */
const FOES_PER_STAGE = 8;
const CAMP_EVERY = 5;
const FIRST_FOE = 'slime';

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
  const read = <T>(fn: (s: any) => T) => page.evaluate(`(${fn.toString()})(window.game.scene.getScene('Game'))`) as Promise<T>;
  return {
    state: () =>
      read<State>((s) => ({
        coins: s.save.coins,
        loot: s.save.loot,
        stage: s.save.stage,
        slain: s.save.counts.slain,
        perfect: s.save.counts.perfect,
        falls: s.save.counts.falls,
        weapon: { step: s.save.gear.weapon.step, level: s.save.gear.weapon.level, xp: s.save.gear.weapon.xp },
        phase: s.fight.phase,
        foes: s.fight.foes.map((f: any) => ({ kind: f.kind, hp: f.hp })),
      })),
    /** The skills glowing gold right now. */
    ready: () => read<SkillId[]>((s) => ['strike', 'whirl', 'heal', 'bolt'].filter((id) => s.fight.goodMoment(id)) as SkillId[]),
    /** Every button on screen by id: `skill-strike`, `tab-gear`, `close`.. */
    buttons: () => read<Record<string, Spot>>((s) => s.ui.buttons),
  };
}

test('plays the first round', async ({ page }, testInfo) => {
  // Seeded like the other games' tests, so the same enemies come from run to run.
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
  // animation frame at a time, so fights run the same on a slow runner as on a fast one.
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
  await page.goto('/games/emberwalk/');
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
    await play(10_000, () => page.evaluate(() => (window as any).game?.scene.getScene('Game')?.fight?.walked > 0)),
    'meadow drawn',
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
  /** Taps a spot by its id and lets a frame draw. */
  async function press(id: string) {
    const spot = (await game.buttons())[id];
    expect(spot, `${id} on screen`).toBeTruthy();
    const p = await onPage(spot);
    await page.mouse.click(p.x, p.y);
    await frame();
  }

  /** Plays on, tapping every skill as it glows gold like an attentive player, until `done` holds. */
  const fight = (ms: number, done: (s: State) => boolean) =>
    play(ms, async () => {
      if (done(await game.state())) return true;
      for (const id of await game.ready()) await press(`skill-${id}`);
      return false;
    });

  // The hero sets out with nothing and meets his first enemy.
  await snap('playthrough-0-meadow');
  let state = await game.state();
  expect(state).toMatchObject({ coins: 0, stage: 0, slain: 0, weapon: { step: 0, level: 1 } });
  expect(await play(8_000, async () => (await game.state()).foes.length > 0), 'first enemy').toBe(true);
  expect((await game.state()).foes[0].kind).toBe(FIRST_FOE);

  // A skill tapped as it glows is well timed, and hurts more than waiting for it.
  expect(await fight(20_000, (s) => s.perfect > 0), 'a well-timed skill').toBe(true);
  await snap('playthrough-1-well-timed');
  expect(await fight(20_000, (s) => s.slain > 0), 'first enemy slain').toBe(true);
  state = await game.state();
  expect(state.coins, 'coins from the first enemy').toBeGreaterThan(0);
  expect(state.weapon.xp, 'experience for the sword').toBeGreaterThan(0);

  // The Gear panel opens beside the fight, which goes on, and closes again.
  await press('tab-gear');
  await snap('playthrough-2-gear');
  expect(Object.keys(await game.buttons())).toEqual(expect.arrayContaining(['upgrade-weapon', 'upgrade-armour', 'upgrade-helmet', 'upgrade-charm']));
  await press('close');
  expect((await game.buttons())['upgrade-weapon'], 'panel closed').toBeUndefined();

  // Eight enemies clear a stage.
  expect(await fight(60_000, (s) => s.stage === 1), 'second stage').toBe(true);
  expect((await game.state()).slain).toBe(FOES_PER_STAGE);

  // Four stages on, the loot is sold at the campfire.
  let loot = 0;
  let coins = 0;
  expect(
    await fight(200_000, (s) => {
      if (s.stage === CAMP_EVERY) return true;
      ({ loot, coins } = s);
      return false;
    }),
    'first campfire',
  ).toBe(true);
  state = await game.state();
  await snap('playthrough-3-campfire');
  expect(state.phase).toBe('camp');
  expect(loot, 'loot found on the way').toBeGreaterThan(0);
  expect(state.loot, 'loot sold').toBe(0);
  expect(state.coins).toBeGreaterThanOrEqual(coins + Math.round(loot));
  expect(state.slain).toBe(FOES_PER_STAGE * CAMP_EVERY);
  expect(state.falls, 'never fell').toBe(0);
  expect(state.weapon.level, 'the sword gained levels').toBeGreaterThan(1);

  // The first enemy slain and the first well-timed skill earn their trophies (src/trophies/).
  const trophies = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('emberwalk-trophies') ?? '{}')));
  expect(trophies.sort(), 'trophies earned in the first round').toEqual(['firstBlood', 'goodTiming']);

  expect(errors).toEqual([]);
  const seconds = gameMs / 1000;
  console.log(`Played ${seconds.toFixed(0)}s of game time at ${(seconds / ((Date.now() - startedAt) / 1000)).toFixed(1)}x`);
});
