/**
 * The pen every picture is drawn with: a thick dark outline, flat colours, and hard shadow and light
 * shapes inside it. Pictures are drawn at the origin facing right, y up being negative and the
 * ground at 0, onto the canvas picked with `drawOn`; `bake.ts` turns them into textures.
 */

/** The canvas being drawn on. */
export let c: CanvasRenderingContext2D;
export function drawOn(context: CanvasRenderingContext2D) {
  c = context;
}

export const INK = '#0d0a10';
export const BONE = '#e6dabb';
export const TAU = Math.PI * 2;

export interface InkOptions {
  /** Width of the outline. */
  w?: number;
  /** No outline. */
  nl?: boolean;
  /** Colours of the shadow and light shapes, over ones worked out from the fill. */
  sc?: string;
  hc?: string;
}

/** A colour made darker (below 0) or lighter (above 0) by a share. */
export function shade(hex: string, by: number) {
  const n = parseInt(hex.slice(1), 16);
  const channel = (v: number) => Math.max(0, Math.min(255, Math.round(by < 0 ? v * (1 + by) : v + (255 - v) * by)));
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => channel(v).toString(16).padStart(2, '0')).join('');
}

/** An outlined shape with its shadow and light shapes, all SVG path text. */
export function ink(d: string | Path2D, col: string, shadows: string[] = [], lights: string[] = [], o: InkOptions = {}) {
  const p = typeof d === 'string' ? new Path2D(d) : d;
  c.save();
  c.lineJoin = 'round';
  c.lineWidth = o.w || 4.6;
  c.strokeStyle = INK;
  if (!o.nl) c.stroke(p);
  c.fillStyle = col;
  c.fill(p);
  c.clip(p);
  c.fillStyle = o.sc || shade(col, -0.38);
  for (const s of shadows) c.fill(new Path2D(s));
  c.fillStyle = o.hc || shade(col, 0.32);
  for (const s of lights) c.fill(new Path2D(s));
  c.restore();
}

/** A shape in one colour, without an outline. */
export function flat(d: string | Path2D, col: string, alpha = 1) {
  c.save();
  c.globalAlpha *= alpha;
  c.fillStyle = col;
  c.fill(typeof d === 'string' ? new Path2D(d) : d);
  c.restore();
}

export function line(d: string, w = 1.8, col = INK) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.lineWidth = w;
  c.strokeStyle = col;
  c.stroke(new Path2D(d));
  c.restore();
}

/** An outlined arm or leg along a path. */
export function limb(d: string, col: string, w: number) {
  line(d, w + 4, INK);
  line(d, w, shade(col, -0.35));
  px(1.5, -1.5, 1, () => line(d, w * 0.62, col));
}

/** A circle, or an ellipse `rx` times as wide as tall. */
export function circ(x: number, y: number, r: number, rx = 1) {
  const p = new Path2D();
  p.ellipse(x, y, r * rx, r, 0, 0, TAU);
  return p;
}

/** A soft light. */
export function glow(x: number, y: number, r: number, col: string, alpha = 0.6) {
  c.save();
  c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(0.45, col + '66');
  g.addColorStop(1, col + '00');
  c.globalAlpha = alpha;
  c.fillStyle = g;
  c.fill(circ(x, y, r));
  c.restore();
}

/** Draws `fn` turned by `angle` around a point it takes as its origin. */
export function at(x: number, y: number, angle: number, fn: () => void) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  fn();
  c.restore();
}

/** Draws `fn` scaled by `s` at a point; `sx` stretches it sideways (-1 mirrors it). */
export function px(x: number, y: number, s: number, fn: () => void, sx = 1) {
  c.save();
  c.translate(x, y);
  c.scale(s * sx, s);
  fn();
  c.restore();
}

/** Turns what `fn` draws around a point without moving the origin: a leg around its hip. */
export function swing(x: number, y: number, angle: number, fn: () => void) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.translate(-x, -y);
  fn();
  c.restore();
}

export function ring(x: number, y: number, r: number, w: number, col: string, ry = r) {
  c.save();
  c.lineWidth = w;
  c.strokeStyle = col;
  c.beginPath();
  c.ellipse(x, y, r, ry, 0, 0, TAU);
  c.stroke();
  c.restore();
}

/** A little skull with glowing eyes. */
export function skull(x: number, y: number, s: number, eye = '#ff3a24') {
  px(x, y, s, () => {
    ink('M-11 0C-14 -16 14 -16 11 0C11 4 8 5 7 7L6 13H-6L-7 7C-8 5 -11 4 -11 0Z', BONE, ['M-14 -14H-6C-10 -4 -8 4 -5 6L-6 14H-14Z'], ['M2 -10C7 -9 8 -5 8 -3L4 -6Z'], { w: 3.2 / s });
    flat('M-8.5 -1L-2 1L-3 5L-7 4ZM8.5 -1L2 1L3 5L7 4Z', INK);
    flat(circ(-5, 2, 1.1), eye);
    flat(circ(5, 2, 1.1), eye);
    flat('M0 4L-1.8 7.5H1.8Z', INK);
    line('M-3 9.5V13M0 9.5V13M3 9.5V13', 1.1);
  });
}

export function flame(x: number, y: number, s: number, angle: number, [outer, inner]: readonly [string, string] = ['#ff5a14', '#ffd23a']) {
  at(x, y, angle, () =>
    px(0, 0, s, () => {
      flat('M-8 5C-13 -5 -4 -12 -8 -24C0 -19 2 -13 2 -9C5 -13 5 -17 3 -22C12 -13 13 0 8 5Z', outer);
      flat('M-5 5C-7 -2 -1 -6 -3 -14C3 -9 7 -3 5 5Z', inner);
    }),
  );
}

/** A slanted, angry eye. */
export function glowEye(x: number, y: number, s: number, col: string) {
  px(x, y, s, () => {
    flat('M-7 -5L7 0L5 5L-6 4Z', INK);
    flat('M-5 -2.6L5 .6L3.5 3.2L-4 2.4Z', col);
  });
}

/** A horn or thorn. */
export function spike(x: number, y: number, angle: number, s: number, col = BONE) {
  at(x, y, angle, () => ink(`M${-5 * s} ${4 * s}L0 ${-18 * s}L${5 * s} ${4 * s}Z`, col, [`M${-6 * s} ${4 * s}V${-18 * s}H0V${4 * s}Z`], [], { w: 3.6 }));
}

/** The dark spot under a figure. */
export function shadow(x: number, r: number, w: number) {
  flat(circ(x, 1, r, w), '#000000', 0.38);
}

let seed = 1;
/** Starts the run of random numbers over, so a picture comes out the same every time. */
export function reseed(n: number) {
  seed = n;
}
export function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
