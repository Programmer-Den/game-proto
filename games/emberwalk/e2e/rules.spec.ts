import { expect, test } from '@playwright/test';
import { legAt, sole, STRIDE } from '../src/art/gait';
import { AWAY_CAP_MS, collectAway } from '../src/game/away';
import { Fight } from '../src/game/fight';
import { FIRST_CHOICE, gainXp, heroPath, isTop, itemId, PATHS, SLOTS, STEPS, TOP_LEVEL, upgradeCost, type Path } from '../src/game/items';
import { canSetOut, journeyBonus, PURE } from '../src/game/journey';
import { newSave, readSave, type Save } from '../src/game/save';
import { changeItem } from '../src/game/shop';
import { ALL_STAGES, CAMP_EVERY, nextStage, REGION_FOES, REGIONS } from '../src/game/world';
import en from '../src/i18n/en';

// Checks Emberwalk's rules without a browser, then the new journey through the real panels.

/** A save whose gear is complete, with the path of every choice picked by `path`. */
function complete(path: (choice: number) => Path): Save {
  const save = newSave();
  let n = 0;
  for (const slot of SLOTS) {
    while (save.gear[slot].step < STEPS - 1) {
      save.gear[slot].level = TOP_LEVEL;
      save.coins = upgradeCost(save.gear[slot]);
      expect(changeItem(save, slot, save.gear[slot].step + 1 < FIRST_CHOICE ? 'neutral' : path(n++))).toBe(true);
    }
    save.gear[slot].level = TOP_LEVEL;
  }
  return save;
}

test('an item changes only at its top level and for its price', () => {
  const save = newSave();
  const sword = save.gear.weapon;
  save.coins = 1e9;
  expect(changeItem(save, 'weapon', 'dark')).toBe(false);
  gainXp(sword, 1e6);
  expect(isTop(sword)).toBe(true);
  save.coins = upgradeCost(sword) - 1;
  expect(changeItem(save, 'weapon', 'dark')).toBe(false);
  save.coins++;
  expect(changeItem(save, 'weapon', 'dark')).toBe(true);
  expect(save.coins).toBe(0);
  expect(sword).toEqual({ step: 1, level: 1, xp: 0, choices: [] });
});

test('every one of the 80 items, regions and bosses has a name', () => {
  const ids = SLOTS.flatMap((slot) => Array.from({ length: STEPS }, (_, step) => (step < FIRST_CHOICE ? [itemId(slot, step)] : PATHS.map((path) => itemId(slot, step, path)))).flat());
  expect(ids).toHaveLength(80);
  for (const id of [...ids, ...REGIONS.map((r) => `region-${r}`), ...REGIONS.map((r) => `boss-${REGION_FOES[r].boss}`)]) expect(en, id).toHaveProperty([id]);
});

test('the choices make the hero and the bonus of the next journey', () => {
  const dark = complete(() => 'dark');
  expect(canSetOut(dark)).toBe(true);
  expect(heroPath(dark.gear)).toBe('dark');
  expect(journeyBonus(dark)).toEqual({ light: 0, neutral: 0, dark: PURE });
  const mixed = complete((n) => (n % 2 ? 'light' : 'dark'));
  expect(heroPath(mixed.gear)).toBe('neutral');
  expect(journeyBonus(mixed)).toEqual({ light: 0.5, neutral: 0, dark: 0.5 });
});

test('a fall loses nothing and wakes the hero at the last campfire', () => {
  const save = newSave();
  Object.assign(save, { stage: 78, coins: 500, loot: 40 });
  const fight = new Fight(save, 1, () => 0.5);
  for (let i = 0; i < 4000 && !save.counts.falls; i++) fight.tick();
  expect(save.counts.falls).toBe(1);
  for (let i = 0; i < 100 && fight.phase !== 'camp'; i++) fight.tick();
  expect(save.stage).toBe(78 - (78 % CAMP_EVERY));
  expect(save.coins, 'the loot is sold too').toBeGreaterThanOrEqual(540);
  expect(nextStage(ALL_STAGES - 1)).toBe(ALL_STAGES - CAMP_EVERY);
});

test('time away pays half the pace for at most 8 hours', () => {
  const at = Date.UTC(2026, 0, 1);
  const away = (ms: number) => {
    const save = newSave();
    Object.assign(save, { seen: at, pace: { coins: 2, xp: 0, itemXp: 0 } });
    return collectAway(save, at + ms)?.coins ?? 0;
  };
  expect(away(30_000)).toBe(0);
  expect(away(3600_000)).toBe(3600);
  expect(away(AWAY_CAP_MS * 5)).toBe(8 * 3600);
  expect(away(-3600_000), 'the clock set back').toBe(0);
});

test('a broken save starts afresh where it is broken', () => {
  expect(readSave('nonsense')).toEqual(newSave());
  const save = readSave({ coins: -5, stage: 1e9, gear: { weapon: { step: 99, level: 'x', choices: ['light', 'red'] } }, counts: null });
  expect(save.coins).toBe(0);
  expect(save.stage).toBe(ALL_STAGES - 1);
  expect(save.gear.weapon).toMatchObject({ step: STEPS - 1, level: 1, choices: ['light', 'neutral', 'neutral', 'neutral', 'neutral', 'neutral'] });
  expect(save.gear.charm).toEqual(newSave().gear.charm);
  expect(readSave({ speed: 3 }).speed).toBe(1);
  expect(readSave({ speed: 4 }).speed).toBe(4);
});

test('a walking foot stays on the ground and the other one clears it', () => {
  const frames = 200;
  let ground = 0;
  for (let i = 0; i < frames; i++) {
    const [now, next] = [i, i + 1].map((f) => [0, 0.5].map((half) => sole(legAt(f / frames + half))));
    const down = now[0].y > now[1].y ? 0 : 1;
    // Rolling from heel to toe is a jump forward of the touching point, not a slide.
    if (next[down].x < now[down].x) ground += now[down].x - next[down].x;
    // The hips neither bounce nor drop.
    expect(now[down].y).toBeGreaterThan(67);
    expect(now[down].y).toBeLessThan(73);
  }
  // He moves on as fast as his feet carry him.
  expect(Math.abs(ground - STRIDE)).toBeLessThan(STRIDE * 0.05);
  // Halfway through its swing the foot is off the ground.
  expect(sole(legAt(0.1)).y - sole(legAt(0.6)).y).toBeGreaterThan(5);
});

test('the speed button goes through 1x, 2x and 4x and is kept', async ({ page }) => {
  await page.goto('/games/emberwalk/');
  const state = () => page.evaluate(() => { const s = (window as any).game.scene.getScene('Game'); return { speed: s.save.speed, kept: JSON.parse(localStorage.getItem('emberwalk-save') ?? '{}').speed }; });
  await page.waitForFunction(() => !!(window as any).game?.scene.getScene('Game')?.ui?.buttons.speed);
  for (const speed of [2, 4, 1]) {
    const at = await page.evaluate(() => { const { game } = window as any; const s = game.scene.getScene('Game'); const r = game.canvas.getBoundingClientRect(); const b = s.ui.buttons.speed; return { x: r.x + (b.x * r.width) / s.W, y: r.y + (b.y * r.height) / s.H }; });
    await page.mouse.click(at.x, at.y);
    await expect.poll(state).toEqual({ speed, kept: speed });
  }
});

test('picks a dark sword and sets out on a new journey', async ({ page }) => {
  const save = complete(() => 'dark');
  // One change is left: the last sword.
  save.gear.weapon.step--;
  save.gear.weapon.choices.pop();
  save.coins = upgradeCost(save.gear.weapon);
  save.stage = 70;
  await page.addInitScript((json) => localStorage.setItem('emberwalk-save', json), JSON.stringify(save));
  await page.goto('/games/emberwalk/');
  const read = <T>(fn: string) => page.evaluate(`(${fn})(window.game.scene.getScene('Game'))`) as Promise<T>;
  const press = async (id: string) => {
    await page.waitForFunction((b) => !!(window as any).game?.scene.getScene('Game')?.ui?.buttons[b], id);
    const spot = await read<{ x: number; y: number }>(`(s) => { const r = window.game.canvas.getBoundingClientRect(), b = s.ui.buttons['${id}']; return { x: r.x + b.x * r.width / s.W, y: r.y + b.y * r.height / s.H }; }`);
    await page.mouse.click(spot.x, spot.y);
  };
  await press('tab-gear');
  await press('upgrade-weapon');
  await press('choose-dark');
  expect(await read('(s) => s.save.gear.weapon.step')).toBe(STEPS - 1);
  // Fighting would bring the new sword to its top level.
  await read('(s) => { s.save.gear.weapon.level = 10; }');
  await press('journey');
  await press('set-out');
  expect(await read('(s) => ({ journey: s.save.journey, step: s.save.gear.weapon.step, stage: s.save.stage, dark: s.save.bonus.dark })')).toEqual({ journey: 1, step: 0, stage: 0, dark: PURE });
});
