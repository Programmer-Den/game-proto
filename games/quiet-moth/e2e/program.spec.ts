import { expect, test, type Page } from '@playwright/test';
import { MAIN, MISSIONS, solutionOf } from '../src/game/missions';

// The program screen in the browser, from a save each test brings: what a redraw must not break.
// Game state is only read, like in the playthrough.

type Spot = { x: number; y: number; w: number; h: number };
const read = <T>(page: Page, fn: (s: any) => T) => page.evaluate(`(${fn.toString()})(window.game.scene.getScene('Game'))`) as Promise<T>;

async function tap(page: Page, id: string) {
  const b = (await read(page, (s) => s.buttons) as Record<string, Spot>)[id];
  expect(b, `button ${id}`).toBeTruthy();
  await page.mouse.click(b.x, b.y);
}

/** Opens the program screen of the first contract not done in `save`. */
async function plan(page: Page, save: object) {
  await page.addInitScript((s) => localStorage.setItem('quiet-moth-progress', s), JSON.stringify(save));
  await page.goto('/games/quiet-moth/');
  await page.waitForFunction(() => (window as any).game?.scene.getScene('Game')?.buttons?.plan);
  await tap(page, 'plan');
  await expect.poll(() => read(page, (s) => s.screen)).toBe('program');
}

const flies = (n: number) => [{ main: Array.from({ length: n }, () => ({ op: 'fly' })), routine: [] }];

test('a redraw between two maps keeps the flight going', async ({ page }) => {
  const k = MAIN.findIndex((i) => MISSIONS[i].maps.length > 1);
  const m = MISSIONS[MAIN[k]];
  const stars = Object.fromEntries(MAIN.slice(0, k).map((i) => [MISSIONS[i].id, 1]));
  await plan(page, { stars, programs: { [m.id]: solutionOf(m) } });
  await tap(page, 'launch');
  // The speed button redraws the screen while the next map is about to start.
  await page.waitForFunction(() => (window as any).game.scene.getScene('Game').flight?.sim.result === 'won', null, { polling: 20 });
  await tap(page, 'speed');
  await expect.poll(() => read(page, (s) => s.state.flight?.variant), { message: 'the second map' }).toBe(1);
});

test('▲ scrolls up from the last row', async ({ page }) => {
  await plan(page, { programs: { gardenShed: flies(40) } });
  const top = () => read(page, (s) => Math.min(...Object.keys(s.buttons).filter((b) => b.startsWith('row-')).map((b) => Number(b.slice(4)))));
  const before = await top();
  expect(before).toBeGreaterThan(3);
  await tap(page, 'scroll-up');
  expect(await top()).toBe(before - 3);
});

test('a block dropped past the limit is refused and leaves nothing behind', async ({ page }) => {
  await plan(page, { programs: { gardenShed: flies(200) } });
  const spots = await read(page, (s) => [s.buttons['tool-fly'], s.listBox]) as Spot[];
  await page.mouse.move(spots[0].x, spots[0].y);
  await page.mouse.down();
  await page.mouse.move(spots[1].x + 60, spots[1].y + 100, { steps: 5 });
  expect(await read(page, (s) => !!s.dragGfx), 'the dragged block shows').toBe(true);
  await page.mouse.up();
  expect(await read(page, (s) => !!s.dragGfx), 'the dragged block is gone').toBe(false);
  expect(await read(page, (s) => s.state.program[0].main.length)).toBe(200);
});
