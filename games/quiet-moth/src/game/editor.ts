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
  return place(list, at, newBlock(op, sensors));
}

/** The indent of a block put in after row `at`, for drawing where a dragged block would land. */
export function depthAfter(list: Block[], at: number): number {
  const all = rows(list);
  const row = all[Math.max(0, Math.min(at, all.length - 1))];
  if (row.kind === 'hat') return 1;
  if (row.kind === 'else' || (row.kind === 'block' && CONTAINERS.includes(row.block.op))) return row.depth + 1;
  return row.depth;
}

/** Whether `inner` is `outer` or anywhere inside it. */
function within(outer: Block, inner: Block): boolean {
  return outer === inner || [...(outer.body ?? []), ...(outer.alt ?? [])].some((b) => within(b, inner));
}

/**
 * Moves the block of row `from` (with all inside it) to after row `to`, as dragging it there does.
 * Returns the row index it ends on, or -1 when it can't go there (into or right after itself).
 */
export function move(list: Block[], from: number, to: number): number {
  const all = rows(list);
  const src = all[from];
  const dst = all[Math.max(0, Math.min(to, all.length - 1))];
  if (!src || src.kind !== 'block' || !dst) return -1;
  const b = src.block;
  if (dst.kind !== 'hat' && within(b, dst.block)) return -1;
  src.list.splice(src.index, 1);
  const again = rows(list);
  const at = again.findIndex((r) => r.kind === dst.kind && (r.kind === 'hat' || (dst.kind !== 'hat' && 'block' in r && r.block === dst.block)));
  return place(list, at, b);
}

/** Puts block `b` in after row `at` of `list`; returns its row index. */
function place(list: Block[], at: number, b: Block): number {
  const all = rows(list);
  const row = all[Math.max(0, Math.min(at, all.length - 1))];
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
