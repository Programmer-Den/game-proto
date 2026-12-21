import { expect, test } from '@playwright/test';
import { depthAfter, insert, move, rows } from '../src/game/editor';
import { type Block, readBlocks } from '../src/game/program';

// The editor's drag and drop, without a browser: moving a block (a container with all inside it) to
// after another row, and refusing to drop a container into itself.

const ops = (list: Block[]) => rows(list).map((r) => (r.kind === 'hat' ? 'start' : r.kind === 'block' ? r.block.op : r.kind));

test('moves a block after another row', () => {
  const list: Block[] = [];
  insert(list, 0, 'fly', []);
  insert(list, 1, 'turn', []);
  insert(list, 2, 'photo', []);
  expect(ops(list)).toEqual(['start', 'fly', 'turn', 'photo']);
  // Drag photo to after the start: it goes first.
  expect(move(list, 3, 0)).toBe(1);
  expect(ops(list)).toEqual(['start', 'photo', 'fly', 'turn']);
  // Drag photo to after turn: it goes last.
  expect(move(list, 1, 3)).toBe(3);
  expect(ops(list)).toEqual(['start', 'fly', 'turn', 'photo']);
});

test('moves blocks into and out of containers, never into themselves', () => {
  const list: Block[] = [];
  insert(list, 0, 'fly', []);
  insert(list, 1, 'repeat', []);
  expect(ops(list)).toEqual(['start', 'fly', 'repeat', 'end']);
  // Drop fly after the repeat's header: it goes inside, one step in.
  expect(depthAfter(list, 2)).toBe(2);
  expect(move(list, 1, 2)).toBe(2);
  expect(ops(list)).toEqual(['start', 'repeat', 'fly', 'end']);
  expect(list[0].body).toHaveLength(1);
  // The repeat can't go inside itself, nor after its own end.
  expect(move(list, 1, 2)).toBe(-1);
  expect(move(list, 1, 3)).toBe(-1);
  // Fly back out, after the end.
  expect(move(list, 2, 3)).toBe(3);
  expect(ops(list)).toEqual(['start', 'repeat', 'end', 'fly']);
  expect(list[0].body).toHaveLength(0);
});

test('reads the old unmarked sensors as a path sensor with unmarked ticked', () => {
  const [b] = readBlocks([{ op: 'ifElse', sensor: 'unmarkedLeft', not: true, body: [], alt: [] }]);
  expect(b).toMatchObject({ sensor: 'pathLeft', not: true, unmarked: true });
  // Unmarked only sticks to a path sensor.
  expect(readBlocks([{ op: 'if', sensor: 'atTarget', unmarked: true, body: [] }])[0].unmarked).toBeUndefined();
});

test('reads an old fly with a tile count as a repeat round one fly', () => {
  expect(readBlocks([{ op: 'fly', n: 4 }, { op: 'fast', n: 1 }])).toEqual([{ op: 'repeat', n: 4, body: [{ op: 'fly' }] }, { op: 'fast' }]);
});

test('keeps blocks nested as deep as the editor allows', () => {
  const list: Block[] = [];
  for (let at = 0; at < 20; at++) insert(list, at, 'repeat', []);
  expect(readBlocks(JSON.parse(JSON.stringify(list)))).toEqual(list);
});
