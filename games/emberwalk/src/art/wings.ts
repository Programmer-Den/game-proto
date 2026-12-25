import { c, ink } from './brush';

export interface WingColours {
  long: string;
  short: string;
  top: string;
  shade: string;
}
export const WHITE_WING: WingColours = { long: '#f1e9d6', short: '#fbf6ea', top: '#fffdf4', shade: '#c6b893' };
export const GOLD_WING: WingColours = { long: '#f0cf72', short: '#fbe9a8', top: '#fff6cf', shade: '#c08a2c' };
export const DARK_WING: WingColours = { long: '#4c465c', short: '#5c556e', top: '#6a627e', shade: '#2c2838' };

/** A feathered wing spread to the left of its shoulder; `sx` below 0 mirrors it. */
export function wing(sx: number, col: WingColours = WHITE_WING) {
  c.save();
  c.scale(sx, 1);
  const leaf = (x: number, y: number, tx: number, ty: number, w: number, fill: string) => {
    const a = Math.atan2(ty - y, tx - x),
      l = Math.hypot(tx - x, ty - y);
    c.save();
    c.translate(x, y);
    c.rotate(a);
    ink(
      `M0 ${-w * 0.5}C${l * 0.4} ${-w} ${l * 0.85} ${-w * 0.8} ${l} 0C${l * 0.85} ${w * 0.7} ${l * 0.4} ${w} 0 ${w * 0.5}Z`,
      fill,
      [`M0 0H${l}V${w}H0Z`],
      [],
      { w: 3.4, sc: col.shade },
    );
    c.restore();
  };
  const n = 9,
    arc = (t: number) => [-6 - 70 * t, -8 - 44 * Math.sin(t * 2.35)];
  for (let i = n - 1; i >= 0; i--) {
    const t = i / (n - 1),
      [x, y] = arc(t);
    leaf(x, y, -22 - 76 * t, 60 + 22 * t - 10 * (1 - t), 7, col.long);
  }
  for (let i = 6; i >= 0; i--) {
    const t = i / 6,
      [x, y] = arc(t);
    leaf(x, y, -18 - 66 * t, 22 + 18 * t, 6.5, col.short);
  }
  ink(
    'M0 -2C-8 -24 -28 -56 -52 -56C-70 -56 -84 -40 -84 -18C-74 -28 -64 -30 -56 -24C-50 -20 -44 -20 -40 -14C-34 -10 -28 -10 -24 -4C-16 0 -8 6 0 8Z',
    col.top,
    ['M0 8C-20 4 -40 -14 -60 -28L-84 -16V-24C-60 -40 -30 -20 0 -2Z'],
    [],
    { w: 3.8, sc: col.shade },
  );
  c.restore();
}
