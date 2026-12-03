import type { Block, Colour, Program, Sensor } from './program';

/**
 * Runs a mission: the drones' programs, tick by tick, on a tile map with its hazards. A tick is
 * `TICK_MS` of game time. Everything is decided here, deterministically; the scene only draws the
 * sim's state between ticks and plays its events.
 *
 * Map tiles (`MapSpec.rows`, one character a tile):
 * `#` wall, `.` floor, `W` window (where drones come in and leave), `T` target, `K` a camera on the
 * wall, `L` laser, `S` sliding door, `F` fan, `G` gate (open while a drone is on a switch), `P` switch,
 * `Q` camera power switch (the cameras are off while a drone is on it), `Z` sleeping dog,
 * `f` low furniture (only `fly over` crosses it), `C` charging pad, `O` power outlet,
 * `1` to `4` lifts (a lift takes a drone to the other tile of its number).
 */

export const TICK_MS = 250;
/** Ticks a second, for `hover n s`. */
export const TICKS_PER_SECOND = 1000 / TICK_MS;
/** Ticks a tile takes at normal speed and with `fly fast`. */
export const MOVE_TICKS = 2;
export const FAST_TICKS = 1;
/** Blocks one drone may run without spending a tick before its program counts as stuck. */
const BUDGET = 2000;
/** The longest a flight may take: 15 minutes of game time. */
export const MAX_TICKS = 15 * 60 * 4;
/** How far (in tiles, either way) the `camera looks away` and `laser off` sensors look. */
const NEAR = 2;

export const DIRS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

export interface Cycle {
  /** Ticks on: a laser shining, a door open, a fan's gap. */
  on: number;
  off: number;
  offset?: number;
}
export interface Cam {
  /** The directions it looks in turn (0 east, 1 south, 2 west, 3 north). */
  dirs: number[];
  /** Ticks it looks each way. */
  hold: number;
  range: number;
  offset?: number;
}
export interface Hazards {
  cams?: Cam[];
  lasers?: Cycle[];
  doors?: Cycle[];
  fans?: Cycle[];
}
export type Goal = 'reach' | 'photo' | 'photoHome';

export interface SimSetup {
  rows: string[];
  hazards: Hazards;
  programs: Program[];
  goal: Goal;
  dark: boolean;
  /** Starting battery in %, or null where the battery doesn't run down. */
  battery: number | null;
  /** Sightings that set off the alarm. */
  seenLimit: number;
  maxTicks: number;
}

export type Fail = 'caught' | 'crash' | 'battery' | 'time' | 'stuck' | 'unfinished';
export type SimEvent =
  | { kind: 'move' | 'bump' | 'turn' | 'photo' | 'miss' | 'spotted' | 'crash' | 'signal' | 'marker' | 'lift' | 'home' | 'lamp' | 'charged' | 'noCharger' | 'dog' | 'blind'; drone: number }
  | { kind: 'done' }
  | { kind: 'fail'; why: Fail };

type Frame = { list: Block[]; i: number; kind: 'seq' | 'repeat' | 'while'; left?: number; block?: Block };
type Step = { x: number; y: number };
type Action =
  | { kind: 'move'; left: number; dir: number; ticks: number; over: boolean; t: number }
  | { kind: 'path'; steps: Step[]; t: number; then: 'home' | 'none'; facing: number | null }
  | { kind: 'wait'; block: Block }
  | { kind: 'idle'; t: number; then?: 'photo' | 'lift' }
  | { kind: 'charge' };

export interface Drone {
  id: number;
  x: number;
  y: number;
  dir: number;
  /** Where the drone flew from and when, for drawing it between ticks. */
  fromX: number;
  fromY: number;
  moveAt: number;
  moveLen: number;
  battery: number;
  lamp: boolean;
  home: boolean;
  /** The program has run out. */
  ended: boolean;
  stack: Frame[];
  action: Action | null;
  /** Marked tiles left behind, last on top, for `back to last marker`. */
  trail: Step[];
  inSight: boolean;
  inRing: boolean;
  routine: Block[];
  /** The block running now, for the editor to show; null before the first and after the last. */
  current: Block | null;
}

const key = (x: number, y: number) => `${x},${y}`;

export class Sim {
  readonly w: number;
  readonly h: number;
  readonly grid: string[][];
  tick = 0;
  drones: Drone[] = [];
  seen = 0;
  result: 'won' | Fail | null = null;
  events: SimEvent[] = [];
  /** Tiles photographed, reached and marked, as `x,y`. */
  photos = new Set<string>();
  reached = new Set<string>();
  marks = new Set<string>();
  signals = new Set<Colour>();
  dogAwake = false;
  dogPasses = 0;
  /** The lowest battery any drone had. */
  lowBattery = 100;
  readonly targets: Step[] = [];
  private windows: Step[] = [];
  private camTiles: { x: number; y: number; cam: Cam; cones: Set<string>[] }[] = [];
  private cycled: Record<'L' | 'S' | 'F', Map<string, Cycle>> = { L: new Map(), S: new Map(), F: new Map() };
  private lifts = new Map<string, Step>();

  constructor(readonly setup: SimSetup) {
    this.grid = setup.rows.map((r) => r.split(''));
    this.h = this.grid.length;
    this.w = Math.max(...this.grid.map((r) => r.length));
    const counts = { L: 0, S: 0, F: 0 };
    const lists = { L: setup.hazards.lasers ?? [], S: setup.hazards.doors ?? [], F: setup.hazards.fans ?? [] };
    const liftEnds = new Map<string, Step[]>();
    let cams = 0;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const c = this.at(x, y);
        if (c === 'T') this.targets.push({ x, y });
        if (c === 'W') this.windows.push({ x, y });
        if (c === 'L' || c === 'S' || c === 'F') {
          const list = lists[c];
          this.cycled[c].set(key(x, y), list[Math.min(counts[c]++, list.length - 1)] ?? { on: 4, off: 4 });
        }
        if (c === 'K') {
          const cam = setup.hazards.cams?.[cams++] ?? { dirs: [1], hold: 8, range: 4 };
          this.camTiles.push({ x, y, cam, cones: [0, 1, 2, 3].map((d) => this.cone(x, y, d, cam.range)) });
        }
        if (c >= '1' && c <= '4') liftEnds.set(c, [...(liftEnds.get(c) ?? []), { x, y }]);
      }
    for (const ends of liftEnds.values())
      if (ends.length === 2) {
        this.lifts.set(key(ends[0].x, ends[0].y), ends[1]);
        this.lifts.set(key(ends[1].x, ends[1].y), ends[0]);
      }
    setup.programs.forEach((p, i) => {
      const start = this.windows[i % Math.max(1, this.windows.length)] ?? { x: 0, y: 0 };
      const dir = [0, 1, 2, 3].find((d) => this.passable(start.x + DIRS[d][0], start.y + DIRS[d][1])) ?? 0;
      this.drones.push({
        id: i,
        ...start,
        dir,
        fromX: start.x,
        fromY: start.y,
        moveAt: 0,
        moveLen: 1,
        battery: setup.battery ?? 100,
        lamp: false,
        home: false,
        ended: false,
        stack: [{ list: p.main, i: 0, kind: 'seq' }],
        action: null,
        trail: [],
        inSight: false,
        inRing: false,
        routine: p.routine,
        current: null,
      });
    });
  }

  at(x: number, y: number) {
    return this.grid[y]?.[x] ?? '#';
  }

  /** Whether a tile can be flown into at all, whatever its hazards are doing. */
  passable(x: number, y: number, over = false) {
    const c = this.at(x, y);
    if (c === 'f') return over;
    return c !== '#' && c !== 'K' && c !== 'Z';
  }

  // ---- hazards over time ----------------------------------------------------------------------

  private cycleOn(c: Cycle, t: number) {
    return (t + (c.offset ?? 0)) % (c.on + c.off) < c.on;
  }
  laserOn(x: number, y: number, t = this.tick) {
    const c = this.cycled.L.get(key(x, y));
    return !!c && this.cycleOn(c, t);
  }
  doorOpen(x: number, y: number, t = this.tick) {
    const c = this.cycled.S.get(key(x, y));
    if (c) return this.cycleOn(c, t);
    if (this.at(x, y) === 'G') return this.gateOpen();
    return true;
  }
  fanGap(x: number, y: number, t = this.tick) {
    const c = this.cycled.F.get(key(x, y));
    return !c || this.cycleOn(c, t);
  }
  gateOpen() {
    return this.drones.some((d) => !d.home && this.at(d.x, d.y) === 'P');
  }
  camsOff() {
    return this.drones.some((d) => !d.home && this.at(d.x, d.y) === 'Q');
  }
  /** The cycle of a laser, door or fan tile, for the timing intel. */
  cycleAt(x: number, y: number) {
    const c = this.at(x, y);
    return c === 'L' || c === 'S' || c === 'F' ? this.cycled[c].get(key(x, y)) : undefined;
  }
  /** Each camera's tile and the tiles it watches at tick `t` (none while the power is off). */
  cameras(t = this.tick) {
    const off = this.camsOff();
    return this.camTiles.map((c) => {
      const d = c.cam.dirs[Math.floor((t + (c.cam.offset ?? 0)) / c.cam.hold) % c.cam.dirs.length];
      return { x: c.x, y: c.y, dir: d, tiles: off ? new Set<string>() : c.cones[d], off };
    });
  }
  watched(x: number, y: number, t = this.tick) {
    if (this.camsOff()) return false;
    return this.cameras(t).some((c) => c.tiles.has(key(x, y)));
  }
  /** The dog's ring: the tiles next to a sleeping dog. */
  inRing(x: number, y: number) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.at(x + dx, y + dy) === 'Z') return true;
    return false;
  }

  /** The tiles a camera on (x, y) sees looking in `dir`: a cone `range` long, stopped by walls. */
  private cone(x: number, y: number, dir: number, range: number) {
    const out = new Set<string>();
    const [fx, fy] = DIRS[dir];
    const [sx, sy] = [-fy, fx];
    for (let d = 1; d <= range; d++) {
      const spread = Math.floor(d / 2);
      for (let l = -spread; l <= spread; l++) {
        const tx = x + fx * d + sx * l;
        const ty = y + fy * d + sy * l;
        if (!this.passable(tx, ty, true) || !this.sightLine(x, y, tx, ty)) continue;
        out.add(key(tx, ty));
      }
    }
    return out;
  }
  private sightLine(x0: number, y0: number, x1: number, y1: number) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 3;
    for (let i = 1; i < n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n);
      const y = Math.round(y0 + ((y1 - y0) * i) / n);
      if ((x !== x0 || y !== y0) && !this.passable(x, y, true)) return false;
    }
    return true;
  }

  // ---- sensors --------------------------------------------------------------------------------

  sense(d: Drone, s: Sensor): boolean {
    const ahead = (turn: number) => {
      const [dx, dy] = DIRS[(d.dir + turn + 4) % 4];
      return { x: d.x + dx, y: d.y + dy };
    };
    const seeing = !this.setup.dark || d.lamp;
    const look = (turn: number, unmarked = false) => {
      if (!seeing) {
        this.events.push({ kind: 'blind', drone: d.id });
        return false;
      }
      const a = ahead(turn);
      return this.passable(a.x, a.y) && (!unmarked || !this.marks.has(key(a.x, a.y)));
    };
    const near = (test: (x: number, y: number) => boolean) => {
      for (let dy = -NEAR; dy <= NEAR; dy++)
        for (let dx = -NEAR; dx <= NEAR; dx++) if (Math.abs(dx) + Math.abs(dy) <= NEAR && test(d.x + dx, d.y + dy)) return true;
      return false;
    };
    const now = this.tick;
    switch (s) {
      case 'pathAhead':
        return look(0);
      case 'pathLeft':
        return look(-1);
      case 'pathRight':
        return look(1);
      case 'unmarkedAhead':
        return look(0, true);
      case 'unmarkedLeft':
        return look(-1, true);
      case 'unmarkedRight':
        return look(1, true);
      case 'atTarget':
        return this.at(d.x, d.y) === 'T';
      case 'camAway':
        return !near((x, y) => this.watched(x, y, now));
      case 'laserOff':
        return !near((x, y) => this.laserOn(x, y, now));
      case 'doorOpen': {
        const a = ahead(0);
        return this.doorOpen(a.x, a.y, now);
      }
      case 'fanGap': {
        const a = ahead(0);
        return this.fanGap(a.x, a.y, now);
      }
      case 'gateOpen':
        return this.gateOpen();
      case 'batteryLow':
        return d.battery < 30;
      case 'signalGreen':
        return this.signals.has('green');
      case 'signalBlue':
        return this.signals.has('blue');
    }
  }
  private cond(d: Drone, b: Block) {
    return this.sense(d, b.sensor ?? 'pathAhead') !== !!b.not;
  }

  // ---- the interpreter ------------------------------------------------------------------------

  /** Runs a drone's program up to its next action that takes time; null when the program is over. */
  private nextAction(d: Drone): Action | null {
    for (let budget = 0; budget < BUDGET; budget++) {
      const f = d.stack[d.stack.length - 1];
      if (!f) {
        d.current = null;
        return null;
      }
      if (f.i >= f.list.length) {
        if (f.kind === 'repeat' && --f.left! > 0) f.i = 0;
        else if (f.kind === 'while' && this.cond(d, f.block!)) f.i = 0;
        else d.stack.pop();
        continue;
      }
      const b = f.list[f.i++];
      d.current = b;
      switch (b.op) {
        case 'repeat':
          if ((b.n ?? 0) > 0) d.stack.push({ list: b.body ?? [], i: 0, kind: 'repeat', left: b.n });
          continue;
        case 'while':
          if (this.cond(d, b)) d.stack.push({ list: b.body ?? [], i: 0, kind: 'while', block: b });
          continue;
        case 'if':
          if (this.cond(d, b)) d.stack.push({ list: b.body ?? [], i: 0, kind: 'seq' });
          continue;
        case 'ifElse':
          d.stack.push({ list: (this.cond(d, b) ? b.body : b.alt) ?? [], i: 0, kind: 'seq' });
          continue;
        case 'call':
          if (d.stack.length > 24) return this.stuck();
          d.stack.push({ list: d.routine, i: 0, kind: 'seq' });
          continue;
        case 'wait':
          if (this.cond(d, b)) continue;
          return { kind: 'wait', block: b };
        case 'fly':
        case 'fast':
        case 'over':
          return { kind: 'move', left: b.op === 'over' ? 1 : (b.n ?? 1), dir: d.dir, ticks: b.op === 'fast' ? FAST_TICKS : MOVE_TICKS, over: b.op === 'over', t: 0 };
        case 'turn':
          d.dir = (d.dir + (b.dir === 'left' ? 3 : 1)) % 4;
          this.events.push({ kind: 'turn', drone: d.id });
          return { kind: 'idle', t: 1 };
        case 'photo':
          return { kind: 'idle', t: 2, then: 'photo' };
        case 'home': {
          const steps = this.route(d, (x, y) => this.at(x, y) === 'W');
          return steps ? { kind: 'path', steps, t: 0, then: 'home', facing: d.dir } : { kind: 'idle', t: 1 };
        }
        case 'charger': {
          const steps = this.route(d, (x, y) => this.at(x, y) === 'C' || this.at(x, y) === 'O');
          if (!steps) this.events.push({ kind: 'noCharger', drone: d.id });
          return steps ? { kind: 'path', steps, t: 0, then: 'none', facing: d.dir } : { kind: 'idle', t: 1 };
        }
        case 'charge': {
          const c = this.at(d.x, d.y);
          if (c !== 'C' && c !== 'O') {
            this.events.push({ kind: 'noCharger', drone: d.id });
            return { kind: 'idle', t: 1 };
          }
          return { kind: 'charge' };
        }
        case 'hover':
          return { kind: 'idle', t: (b.n ?? 1) * TICKS_PER_SECOND };
        case 'lamp':
          d.lamp = true;
          this.events.push({ kind: 'lamp', drone: d.id });
          return { kind: 'idle', t: 1 };
        case 'signal':
          this.signals.add(b.colour ?? 'green');
          this.events.push({ kind: 'signal', drone: d.id });
          return { kind: 'idle', t: 1 };
        case 'marker': {
          this.marks.add(key(d.x, d.y));
          const top = d.trail[d.trail.length - 1];
          if (!top || top.x !== d.x || top.y !== d.y) d.trail.push({ x: d.x, y: d.y });
          this.events.push({ kind: 'marker', drone: d.id });
          return { kind: 'idle', t: 1 };
        }
        case 'back': {
          const top = d.trail[d.trail.length - 1];
          if (top && top.x === d.x && top.y === d.y) d.trail.pop();
          const goal = d.trail[d.trail.length - 1];
          const steps = goal ? this.route(d, (x, y) => x === goal.x && y === goal.y) : null;
          // Flying back leaves the drone facing the way it flew, away from the dead end.
          return steps?.length ? { kind: 'path', steps, t: 0, then: 'none', facing: null } : { kind: 'idle', t: 1 };
        }
        case 'lift':
          return { kind: 'idle', t: 2, then: 'lift' };
      }
    }
    return this.stuck();
  }

  private stuck(): null {
    this.finish('stuck');
    return null;
  }

  /** The shortest way from a drone to the nearest tile that `goal` accepts, by plain tiles. */
  private route(d: Drone, goal: (x: number, y: number) => boolean): Step[] | null {
    if (goal(d.x, d.y)) return [];
    const prev = new Map<string, Step | null>([[key(d.x, d.y), null]]);
    const queue: Step[] = [{ x: d.x, y: d.y }];
    while (queue.length) {
      const c = queue.shift()!;
      for (const [dx, dy] of DIRS) {
        const n = { x: c.x + dx, y: c.y + dy };
        const k = key(n.x, n.y);
        if (prev.has(k) || !this.passable(n.x, n.y)) continue;
        prev.set(k, c);
        if (goal(n.x, n.y)) {
          const steps: Step[] = [];
          for (let s: Step | null = n; s && (s.x !== d.x || s.y !== d.y); s = prev.get(key(s.x, s.y)) ?? null) steps.unshift(s);
          return steps;
        }
        queue.push(n);
      }
    }
    return null;
  }

  // ---- a tick ---------------------------------------------------------------------------------

  /** Moves one tile if it can; false and a bump when the way is shut. */
  private enter(d: Drone, x: number, y: number, ticks: number, over: boolean) {
    if (!this.passable(x, y, over) || !this.doorOpen(x, y)) {
      this.events.push({ kind: 'bump', drone: d.id });
      return false;
    }
    d.fromX = d.x;
    d.fromY = d.y;
    d.moveAt = this.tick;
    d.moveLen = ticks;
    d.x = x;
    d.y = y;
    const drain = this.setup.battery === null ? 0 : ticks === FAST_TICKS ? 3 : 2;
    d.battery -= drain;
    this.events.push({ kind: 'move', drone: d.id });
    if (this.at(x, y) === 'T') this.reached.add(key(x, y));
    return true;
  }

  private act(d: Drone) {
    let a = d.action;
    for (let guard = 0; guard < 4 && !this.result; guard++) {
      if (!a) {
        a = d.action = this.nextAction(d);
        if (!a) {
          d.ended = true;
          return;
        }
      }
      switch (a.kind) {
        case 'wait':
          if (this.cond(d, a.block)) {
            a = d.action = null;
            continue;
          }
          return;
        case 'idle':
          if (--a.t > 0) return;
          if (a.then === 'photo') {
            const ok = this.at(d.x, d.y) === 'T';
            if (ok) this.photos.add(key(d.x, d.y));
            this.events.push({ kind: ok ? 'photo' : 'miss', drone: d.id });
          }
          if (a.then === 'lift') {
            const to = this.lifts.get(key(d.x, d.y));
            if (to) {
              d.x = d.fromX = to.x;
              d.y = d.fromY = to.y;
              this.events.push({ kind: 'lift', drone: d.id });
            }
          }
          d.action = null;
          return;
        case 'charge':
          d.battery = Math.min(100, d.battery + (this.at(d.x, d.y) === 'O' ? 5 : 2.5));
          if (d.battery >= 100) {
            this.events.push({ kind: 'charged', drone: d.id });
            d.action = null;
          }
          return;
        case 'move':
          if (a.t === 0) {
            const [dx, dy] = DIRS[a.dir];
            if (!this.enter(d, d.x + dx, d.y + dy, a.ticks, a.over)) {
              d.action = null;
              return;
            }
            a.t = a.ticks;
          }
          if (--a.t > 0) return;
          if (--a.left <= 0) d.action = null;
          return;
        case 'path': {
          if (a.t === 0) {
            const s = a.steps[0];
            if (s) {
              // The autopilot waits at a shut door or gate rather than bumping it.
              if (!this.doorOpen(s.x, s.y)) return;
              const dir = DIRS.findIndex(([dx, dy]) => dx === s.x - d.x && dy === s.y - d.y);
              if (dir >= 0) d.dir = dir;
              if (!this.enter(d, s.x, s.y, MOVE_TICKS, false)) return;
              a.steps.shift();
              a.t = MOVE_TICKS;
            }
          }
          if (a.t > 0 && --a.t > 0) return;
          if (a.steps.length) return;
          // The autopilot leaves the drone facing the way it was before.
          if (a.facing !== null) d.dir = a.facing;
          if (a.then === 'home') {
            d.home = true;
            this.events.push({ kind: 'home', drone: d.id });
          }
          d.action = null;
          return;
        }
      }
    }
  }

  /** What the tile under a drone does to it this tick. */
  private hazards(d: Drone) {
    const c = this.at(d.x, d.y);
    const sighted = this.watched(d.x, d.y) || this.laserOn(d.x, d.y);
    if (sighted && !d.inSight) this.spot(d);
    d.inSight = sighted;
    const ring = this.inRing(d.x, d.y);
    if (ring && !d.inRing) {
      this.dogPasses++;
      if (this.dogAwake || this.dogPasses >= 2) {
        if (!this.dogAwake) this.events.push({ kind: 'dog', drone: d.id });
        this.dogAwake = true;
        this.spot(d);
      }
    }
    d.inRing = ring;
    if ((c === 'F' && !this.fanGap(d.x, d.y)) || ((c === 'S' || c === 'G') && !this.doorOpen(d.x, d.y))) {
      this.events.push({ kind: 'crash', drone: d.id });
      this.finish('crash');
    }
    if (this.setup.battery !== null) {
      const still = this.tick >= d.moveAt + d.moveLen;
      if (still && d.action?.kind !== 'charge') d.battery -= 0.25;
      if (d.lamp) d.battery -= 0.25;
      if (c === 'C' && still && d.action?.kind !== 'charge') d.battery = Math.min(100, d.battery + 2.5);
      this.lowBattery = Math.min(this.lowBattery, d.battery);
      if (d.battery <= 0) {
        d.battery = 0;
        this.finish('battery');
      }
    }
  }

  private spot(d: Drone) {
    this.seen++;
    this.events.push({ kind: 'spotted', drone: d.id });
    if (this.seen >= this.setup.seenLimit) this.finish('caught');
  }

  private finish(r: 'won' | Fail) {
    if (this.result) return;
    this.result = r;
    this.events.push(r === 'won' ? { kind: 'done' } : { kind: 'fail', why: r });
  }

  goalMet() {
    const g = this.setup.goal;
    const all = (set: Set<string>) => this.targets.every((t) => set.has(key(t.x, t.y)));
    if (g === 'reach') return all(this.reached);
    if (g === 'photo') return all(this.photos);
    return all(this.photos) && this.drones.every((d) => d.home);
  }

  /** One tick of game time. */
  step() {
    if (this.result) return;
    this.tick++;
    for (const d of this.drones) if (!d.home && !d.ended) this.act(d);
    for (const d of this.drones) if (!d.home && !this.result) this.hazards(d);
    if (this.result) return;
    if (this.goalMet()) return this.finish('won');
    if (this.drones.every((d) => d.home || (d.ended && !d.action))) return this.finish('unfinished');
    if (this.tick >= this.setup.maxTicks) this.finish('time');
  }

  /** Runs to the end; for tests and checks. */
  runAll() {
    while (!this.result) this.step();
    return this.result;
  }
}
