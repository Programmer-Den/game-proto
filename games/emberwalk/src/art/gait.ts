/**
 * How the hero walks: each leg's hip and knee over one stride, and how high and how fast that carries
 * him, so the foot on the ground stays where it is while the world passes.
 */

/** From hip to knee, and from the knee to the sole's heel and toe, in the hero's units. */
const THIGH = 27;
const HEEL = { x: -15, y: 42 };
const TOE = { x: 20, y: 41 };

/** Ground covered by one full stride (a step with each leg), in the hero's units. */
export const STRIDE = 143;

export interface Leg {
  /** Turn of the thigh at the hip, and of the shin on top of it at the knee; positive turns the foot back. */
  hip: number;
  knee: number;
}

/** Key poses of a stride: phase, hip, knee. The foot is down for the first half, then swings forward. */
const KEYS: readonly (readonly [number, number, number])[] = [
  [0, -0.5, 0.06],
  [0.12, -0.28, 0.14],
  [0.3, 0.07, 0.06],
  [0.5, 0.36, 0.2],
  [0.62, 0.22, 1],
  [0.75, -0.42, 1.2],
  [0.88, -0.66, 0.5],
];

/** A leg at `phase` of its stride (1 is a whole one), eased from one key pose to the next. */
export function legAt(phase: number): Leg {
  const p = phase - Math.floor(phase);
  const n = KEYS.length;
  const k = KEYS.filter(([at]) => at <= p).length - 1;
  // The poses before and after, a whole stride on past either end.
  const key = (i: number, v: 0 | 1 | 2) => KEYS[(i + n) % n][v] + (v === 0 ? Math.floor(i / n) : 0);
  const span = key(k + 1, 0) - key(k, 0);
  const t = (p - key(k, 0)) / span;
  const at = (v: 1 | 2) => {
    const slope = (i: number) => ((key(i + 1, v) - key(i - 1, v)) / (key(i + 1, 0) - key(i - 1, 0))) * span;
    const [a, b] = [key(k, v), key(k + 1, v)];
    return a + t * (slope(k) + t * (3 * (b - a) - 2 * slope(k) - slope(k + 1) + t * (2 * (a - b) + slope(k) + slope(k + 1))));
  };
  return { hip: at(1), knee: at(2) };
}

/** Where a leg touches lowest, from the hip: its heel or its toe. */
export function sole({ hip, knee }: Leg) {
  const turn = hip + knee;
  const at = ({ x, y }: { x: number; y: number }) => ({
    x: -THIGH * Math.sin(hip) + x * Math.cos(turn) - y * Math.sin(turn),
    y: THIGH * Math.cos(hip) + x * Math.sin(turn) + y * Math.cos(turn),
  });
  const [heel, toe] = [at(HEEL), at(TOE)];
  return heel.y > toe.y ? heel : toe;
}
