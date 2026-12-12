/** Map makers shared by the hand-made contracts (`missions.ts`) and the made ones (`generated.ts`). */

/** A perfect maze `w` by `h` (both odd) from a seed, with `loops` walls knocked out; `W` at the top left. */
export function maze(w: number, h: number, seed: number, loops = 0, target: [number, number] = [w - 2, h - 2]): string[] {
  let r = seed;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const g = Array.from({ length: h }, () => Array<string>(w).fill('#'));
  const stack: [number, number][] = [[1, 1]];
  g[1][1] = '.';
  const D = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ];
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = D.map(([dx, dy]) => [x + dx * 2, y + dy * 2, dx, dy]).filter(([nx, ny]) => nx > 0 && ny > 0 && nx < w - 1 && ny < h - 1 && g[ny][nx] === '#');
    if (!next.length) {
      stack.pop();
      continue;
    }
    const [nx, ny, dx, dy] = next[Math.floor(rnd() * next.length)];
    g[y + dy][x + dx] = '.';
    g[ny][nx] = '.';
    stack.push([nx, ny]);
  }
  for (let i = 0, tries = 0; i < loops && tries < 500; tries++) {
    const x = 1 + Math.floor(rnd() * (w - 2));
    const y = 1 + Math.floor(rnd() * (h - 2));
    if (g[y][x] !== '#') continue;
    if ((g[y][x - 1] === '.' && g[y][x + 1] === '.' && g[y - 1][x] === '#' && g[y + 1][x] === '#') || (g[y - 1][x] === '.' && g[y + 1][x] === '.' && g[y][x - 1] === '#' && g[y][x + 1] === '#')) {
      g[y][x] = '.';
      i++;
    }
  }
  g[1][0] = 'W';
  g[target[1]][target[0]] = 'T';
  return g.map((row) => row.join(''));
}

const STEP: Record<string, [number, number]> = { E: [1, 0], S: [0, 1], W: [-1, 0], N: [0, -1] };

/**
 * A corridor in from a window on the west wall along `moves` (`'E4 S2 E3'`: 4 tiles east, 2 south,
 * 3 east), the target at its end. `marks` puts other tiles on the way: `{ 6: 'L' }` makes the 6th
 * tile flown a laser. The same moves make its solution (`route` in `solutions.ts`).
 */
export function corridor(moves: string, marks: Record<number, string> = {}): string[] {
  return carve(moves, marks).rows;
}

/** A `corridor`'s rows, and where each tile of the way lies in them (the window first). */
export function carve(moves: string, marks: Record<number, string> = {}) {
  const cells: [number, number, string][] = [[0, 0, 'W']];
  let x = 0;
  let y = 0;
  for (const m of moves.trim().split(/\s+/)) {
    const [dx, dy] = STEP[m[0]];
    for (let k = 0; k < Number(m.slice(1)); k++) {
      x += dx;
      y += dy;
      cells.push([x, y, marks[cells.length] ?? '.']);
    }
  }
  cells[cells.length - 1][2] = 'T';
  const ys = cells.map((c) => c[1]);
  const top = Math.min(...ys) - 1;
  const grid = Array.from({ length: Math.max(...ys) - top + 2 }, () => Array<string>(Math.max(...cells.map((c) => c[0])) + 2).fill('#'));
  for (const [cx, cy, c] of cells) grid[cy - top][cx] = c;
  return { grid, rows: grid.map((r) => r.join('')), cells: cells.map(([cx, cy]) => [cx, cy - top] as [number, number]) };
}
