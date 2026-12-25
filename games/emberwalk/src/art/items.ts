import { drawBack, drawShoulders, drawTorso, outfit } from './armour';
import { at, px } from './brush';
import { drawCharm } from './charms';
import { drawHead } from './helmets';
import { drawWeapon } from './weapons';
import type { Path, Slot } from '../game/items';

/** An item's picture for the panels, drawn into a square of 100 around the origin. */
export const ITEM_BOX = 100;

export function drawItem(slot: Slot, step: number, path?: Path) {
  if (slot === 'weapon') return at(-24, 28, 0.72, () => px(0, 0, 0.62, () => drawWeapon(step, path)));
  if (slot === 'helmet') return px(-3, 12, 0.92, () => drawHead(step, path));
  if (slot === 'charm') return px(0, 0, 1.25, () => drawCharm(step, path));
  const o = outfit(step, path);
  px(-2, 88, 0.98, () => {
    if (o.wings) px(0, -50, 0.55, () => drawBack({ ...o, cape: undefined }));
    drawTorso(o);
    drawShoulders(o);
  });
}
