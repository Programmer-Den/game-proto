import { expect, test } from '@playwright/test';

// The save, without a browser: stars and best pay are kept by mission id, and an older save that kept
// them as arrays by index still reads.

const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
});

test('keeps stars by mission id and reads the older arrays', async () => {
  const { loadProgress, saveProgress, PROGRESS_KEY } = await import('../src/game/save');
  const { MISSIONS } = await import('../src/game/missions');
  const at = (id: string) => MISSIONS.findIndex((m) => m.id === id);
  // An older save: by index, in the order MISSIONS had then (the Stair Hall 5th, the Hedge Maze 23rd).
  const old = Array(30).fill(0);
  old[4] = 7;
  old[22] = 3;
  store.set(PROGRESS_KEY, JSON.stringify({ credits: 50, stars: old, best: old.map((b) => b * 10) }));
  const p = loadProgress();
  expect(p.stars[at('stairHall')]).toBe(7);
  expect(p.stars[at('hedgeMaze')]).toBe(3);
  expect(p.best[at('stairHall')]).toBe(70);
  expect(p.stars[at('bakery')], 'a new contract starts undone').toBe(0);
  saveProgress(p);
  const saved = JSON.parse(store.get(PROGRESS_KEY)!);
  expect(saved.stars).toEqual({ stairHall: 7, hedgeMaze: 3 });
  expect(loadProgress().stars).toEqual(p.stars);
});
