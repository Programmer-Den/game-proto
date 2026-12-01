import { type Block, CONTAINERS, newBlock, type Op, type Sensor } from './program';

/**
 * The program editor's rows and where a new block goes. A program shows as rows: its start (the
 * hat), each block, and the `else` and `end` rows of containers. The selected row sets the
 * insertion point: after the hat comes the first block, a block's next block (a container's first
 * inner block), after `else` the first `else` block and after `end` the block after the container.
 */

export type Row =
  | { kind: 'hat'; depth: 0 }
  | { kind: 'block'; block: Block; list: Block[]; index: number; depth: number }
  | { kind: 'else' | 'end'; block: Block; list: Block[]; index: number; depth: number };

export function rows(list: Block[]): Row[] {
  const out: Row[] = [{ kind: 'hat', depth: 0 }];
  const walk = (l: Block[], depth: number) =>
    l.forEach((block, index) => {
      out.push({ kind: 'block', block, list: l, index, depth });
      if (!CONTAINERS.includes(block.op)) return;
      walk(block.body ?? [], depth + 1);
      if (block.op === 'ifElse') {
        out.push({ kind: 'else', block, list: l, index, depth });
        walk(block.alt ?? [], depth + 1);
      }
      out.push({ kind: 'end', block, list: l, index, depth });
    });
  walk(list, 1);
  return out;
}

/** Puts a new `op` block in after row `at` of `list`; returns the row index of the new block. */
export function insert(list: Block[], at: number, op: Op, sensors: readonly Sensor[]): number {
  const all = rows(list);
  const row = all[Math.max(0, Math.min(at, all.length - 1))];
  const b = newBlock(op, sensors);
  if (row.kind === 'hat') list.unshift(b);
  else if (row.kind === 'block' && CONTAINERS.includes(row.block.op)) row.block.body!.unshift(b);
  else if (row.kind === 'else') row.block.alt!.unshift(b);
  else row.list.splice(row.index + 1, 0, b);
  return rows(list).findIndex((r) => r.kind === 'block' && r.block === b);
}

/** Takes out the block of row `at` (a container with all inside it); returns the row to select. */
export function remove(list: Block[], at: number): number {
  const row = rows(list)[at];
  if (!row || row.kind === 'hat') return 0;
  row.list.splice(row.index, 1);
  // Select the row before the block that went, which is where a new block would go back in.
  const before = row.index > 0 ? row.list[row.index - 1] : null;
  const after = rows(list);
  if (!before) return Math.max(0, Math.min(at - 1, after.length - 1));
  const i = after.findIndex((r) => r.kind === (CONTAINERS.includes(before.op) ? 'end' : 'block') && 'block' in r && r.block === before);
  return Math.max(0, i);
}
