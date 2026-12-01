import type Phaser from 'phaser';
import { type Sim } from '../game/sim';

/** Quiet Moth's colours: a house at night, cool blues with warm targets and teal drones. */
export const C = {
  bg: 0x0e1420,
  panel: 0x161e2e,
  panelEdge: 0x2c3a55,
  ink: 0xe6ecf5,
  dim: 0x8494ad,
  accent: 0x3fe0c0,
  gold: 0xf2c14e,
  bad: 0xff8a5c,
  button: 0x223049,
  buttonHi: 0x2f4468,
  unknown: 0x0a0e16,
  wall: 0x2a3346,
  floor: 0x1a2232,
  floorLine: 0x212b3e,
  furniture: 0x5b4636,
  window: 0x7fb7ff,
  target: 0xf2c14e,
  photographed: 0x7ee081,
  camera: 0x9aa6b8,
  cone: 0xffe27a,
  laser: 0xff4fb0,
  door: 0x8a6f4d,
  fan: 0x7c8aa0,
  gate: 0xa0b6d6,
  plate: 0x6ad1ff,
  pad: 0x3fe0c0,
  dog: 0xa8774e,
  lift: 0xb89cff,
  marker: 0x3fe0c0,
};
/** The colour groups of the blocks (`GROUP` in `game/program.ts`). */
export const GROUP_COLOURS: Record<string, number> = {
  move: 0x2f6fd6,
  turn: 0x3f8fbf,
  loop: 0xd08a2c,
  cond: 0x9b59c9,
  sense: 0x2fa58a,
  act: 0xc75b7a,
  power: 0x8aa83a,
  team: 0x5a6fd8,
};
/** Each drone's colour, by its number. */
export const DRONE_COLOURS = [0x3fe0c0, 0xffb347, 0xc89bff, 0x9be36b];

export const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export interface MapView {
  sim: Sim;
  x: number;
  y: number;
  size: number;
  /** Whether a tile is known to the player. */
  visible: (x: number, y: number) => boolean;
  /** Whether a charging pad or socket shows where it is. */
  showChargers: (x: number, y: number) => boolean;
  /** The part of a tick gone by, for drawing drones between tiles. */
  frac: number;
  /** Whether hazards are shown as they are now (in flight) or at rest (the briefing). */
  live: boolean;
  reduceMotion: boolean;
}

/** Draws the map, its hazards as they are at the sim's tick, the markers and the drones. */
export function drawMap(g: Phaser.GameObjects.Graphics, v: MapView) {
  const { sim, size: s } = v;
  const px = (x: number) => v.x + x * s;
  const py = (y: number) => v.y + y * s;
  const cams = v.live ? sim.cameras() : [];
  const watched = new Set<string>();
  for (const c of cams) for (const k of c.tiles) watched.add(k);
  for (let y = 0; y < sim.h; y++)
    for (let x = 0; x < sim.w; x++) {
      const X = px(x);
      const Y = py(y);
      if (!v.visible(x, y)) {
        g.fillStyle(C.unknown).fillRect(X, Y, s, s);
        g.lineStyle(1, 0x121826).lineBetween(X, Y + s, X + s, Y);
        continue;
      }
      let c = sim.at(x, y);
      if ((c === 'C' || c === 'O') && !v.showChargers(x, y)) c = '.';
      if (c === '#') {
        g.fillStyle(C.wall).fillRect(X, Y, s, s);
        g.fillStyle(0x323d54).fillRect(X, Y, s, Math.max(2, s * 0.18));
        continue;
      }
      g.fillStyle(C.floor).fillRect(X, Y, s, s);
      g.lineStyle(1, C.floorLine).strokeRect(X + 0.5, Y + 0.5, s - 1, s - 1);
      if (watched.has(`${x},${y}`)) g.fillStyle(C.cone, 0.3).fillRect(X, Y, s, s);
      drawTile(g, sim, c, x, y, X, Y, s, v);
      if (sim.marks.has(`${x},${y}`)) g.fillStyle(C.marker, 0.9).fillCircle(X + s / 2, Y + s / 2, Math.max(2, s * 0.12));
    }
  for (const d of sim.drones) {
    if (d.home) continue;
    const p = Math.max(0, Math.min(1, (sim.tick - d.moveAt + v.frac) / d.moveLen));
    const dx = d.fromX + (d.x - d.fromX) * p;
    const dy = d.fromY + (d.y - d.fromY) * p;
    drawDrone(g, px(dx) + s / 2, py(dy) + s / 2, s, d.dir, DRONE_COLOURS[d.id % 4], d.lamp, v.reduceMotion ? 0 : sim.tick + v.frac);
  }
}

function drawTile(g: Phaser.GameObjects.Graphics, sim: Sim, c: string, x: number, y: number, X: number, Y: number, s: number, v: MapView) {
  const cx = X + s / 2;
  const cy = Y + s / 2;
  switch (c) {
    case 'f':
      g.fillStyle(C.furniture).fillRoundedRect(X + s * 0.12, Y + s * 0.12, s * 0.76, s * 0.76, s * 0.12);
      g.fillStyle(0x6e5642).fillRect(X + s * 0.2, Y + s * 0.2, s * 0.6, s * 0.18);
      break;
    case 'W':
      g.fillStyle(0x10203a).fillRect(X + 2, Y + 2, s - 4, s - 4);
      g.lineStyle(2, C.window).strokeRect(X + 3, Y + 3, s - 6, s - 6);
      g.lineBetween(cx, Y + 3, cx, Y + s - 3);
      break;
    case 'T': {
      const done = sim.photos.has(`${x},${y}`) || (sim.setup.goal === 'reach' && sim.reached.has(`${x},${y}`));
      const col = done ? C.photographed : C.target;
      g.lineStyle(2, col).strokeCircle(cx, cy, s * 0.34);
      g.fillStyle(col).fillTriangle(cx, cy - s * 0.2, cx + s * 0.2, cy, cx, cy + s * 0.2).fillTriangle(cx, cy - s * 0.2, cx - s * 0.2, cy, cx, cy + s * 0.2);
      break;
    }
    case 'K': {
      g.fillStyle(C.wall).fillRect(X, Y, s, s);
      const cam = v.live ? sim.cameras().find((k) => k.x === x && k.y === y) : undefined;
      g.fillStyle(cam?.off ? 0x4a5160 : C.camera).fillCircle(cx, cy, s * 0.3);
      g.fillStyle(cam?.off ? 0x333333 : 0xff6a3d).fillCircle(cx, cy, s * 0.1);
      break;
    }
    case 'L': {
      const on = v.live && sim.laserOn(x, y);
      g.fillStyle(0x3a2033).fillRect(cx - s * 0.08, Y, s * 0.16, s * 0.18).fillRect(cx - s * 0.08, Y + s * 0.82, s * 0.16, s * 0.18);
      if (on) {
        g.lineStyle(Math.max(2, s * 0.08), C.laser).lineBetween(cx, Y + s * 0.15, cx, Y + s * 0.85);
        g.fillStyle(C.laser, 0.18).fillRect(X, Y, s, s);
      } else g.lineStyle(1, C.laser, 0.35).lineBetween(cx, Y + s * 0.15, cx, Y + s * 0.85);
      break;
    }
    case 'S': {
      const open = !v.live || sim.doorOpen(x, y);
      g.fillStyle(C.door);
      if (open) g.fillRect(X, Y, s, s * 0.14).fillRect(X, Y + s * 0.86, s, s * 0.14);
      else g.fillRect(X + s * 0.1, Y, s * 0.8, s);
      break;
    }
    case 'F': {
      const gap = v.live && sim.fanGap(x, y);
      const a = v.reduceMotion ? 0 : sim.tick * 1.3 + v.frac;
      g.lineStyle(2, C.fan).strokeCircle(cx, cy, s * 0.42);
      g.fillStyle(gap ? 0x2e3a4f : C.fan);
      for (let i = 0; i < 3; i++) {
        const t = a + (i * Math.PI * 2) / 3;
        g.fillTriangle(cx, cy, cx + Math.cos(t) * s * 0.4, cy + Math.sin(t) * s * 0.4, cx + Math.cos(t + 0.6) * s * 0.4, cy + Math.sin(t + 0.6) * s * 0.4);
      }
      if (gap) g.lineStyle(2, C.accent).strokeCircle(cx, cy, s * 0.46);
      break;
    }
    case 'G': {
      const open = v.live && sim.gateOpen();
      g.lineStyle(2, C.gate);
      if (open) g.lineBetween(X + 2, Y + 2, X + 2, Y + s - 2).lineBetween(X + s - 2, Y + 2, X + s - 2, Y + s - 2);
      else for (let i = 1; i < 4; i++) g.lineBetween(X + (s * i) / 4, Y + 2, X + (s * i) / 4, Y + s - 2);
      break;
    }
    case 'P':
    case 'Q':
      g.fillStyle(c === 'P' ? C.plate : C.gold, 0.85).fillRoundedRect(X + s * 0.2, Y + s * 0.2, s * 0.6, s * 0.6, s * 0.1);
      g.fillStyle(C.floor).fillRect(X + s * 0.32, Y + s * 0.32, s * 0.36, s * 0.36);
      if (c === 'Q') g.lineStyle(2, C.gold).lineBetween(cx, Y + s * 0.36, cx, Y + s * 0.6);
      break;
    case 'Z':
      g.fillStyle(C.dog).fillEllipse(cx, cy + s * 0.08, s * 0.7, s * 0.44);
      g.fillStyle(C.dog).fillCircle(cx + s * 0.24, cy - s * 0.08, s * 0.18);
      g.fillStyle(0x6e4b30).fillTriangle(cx + s * 0.14, cy - s * 0.2, cx + s * 0.2, cy - s * 0.36, cx + s * 0.26, cy - s * 0.2);
      if (sim.dogAwake) g.fillStyle(C.bad).fillCircle(cx + s * 0.3, cy - s * 0.1, s * 0.05);
      break;
    case 'C':
      g.fillStyle(C.pad, 0.25).fillCircle(cx, cy, s * 0.4);
      g.lineStyle(2, C.pad).strokeCircle(cx, cy, s * 0.4).strokeCircle(cx, cy, s * 0.22);
      break;
    case 'O':
      g.fillStyle(0xd6dbe4).fillRoundedRect(X + s * 0.25, Y + s * 0.25, s * 0.5, s * 0.5, s * 0.08);
      g.fillStyle(0x222222).fillRect(X + s * 0.37, Y + s * 0.38, s * 0.07, s * 0.2).fillRect(X + s * 0.56, Y + s * 0.38, s * 0.07, s * 0.2);
      break;
    case '1':
    case '2':
    case '3':
    case '4':
      g.lineStyle(2, C.lift).strokeRect(X + s * 0.15, Y + s * 0.15, s * 0.7, s * 0.7);
      g.fillStyle(C.lift).fillTriangle(cx, Y + s * 0.25, cx - s * 0.15, Y + s * 0.45, cx + s * 0.15, Y + s * 0.45).fillTriangle(cx, Y + s * 0.75, cx - s * 0.15, Y + s * 0.55, cx + s * 0.15, Y + s * 0.55);
      break;
  }
}

/** A recon drone seen from above: four rotors on crossed arms, a body and its camera eye ahead. */
export function drawDrone(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, dir: number, colour: number, lamp: boolean, spin: number) {
  const r = s * 0.42;
  if (lamp) g.fillStyle(0xfff1b0, 0.12).fillCircle(x, y, s * 2.2);
  g.lineStyle(Math.max(1.5, s * 0.07), 0x2a3346);
  g.lineBetween(x - r * 0.7, y - r * 0.7, x + r * 0.7, y + r * 0.7).lineBetween(x - r * 0.7, y + r * 0.7, x + r * 0.7, y - r * 0.7);
  for (const [ax, ay] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const rx = x + ax * r * 0.7;
    const ry = y + ay * r * 0.7;
    g.fillStyle(0x9fb4d0, 0.55).fillCircle(rx, ry, r * 0.36);
    const a = spin * 2.4 * ax;
    g.lineStyle(1, 0xdfe8f5).lineBetween(rx - Math.cos(a) * r * 0.34, ry - Math.sin(a) * r * 0.34, rx + Math.cos(a) * r * 0.34, ry + Math.sin(a) * r * 0.34);
  }
  g.fillStyle(colour).fillCircle(x, y, r * 0.42);
  const ex = [1, 0, -1, 0][dir];
  const ey = [0, 1, 0, -1][dir];
  g.fillStyle(0x0d1117).fillCircle(x + ex * r * 0.3, y + ey * r * 0.3, r * 0.16);
}
