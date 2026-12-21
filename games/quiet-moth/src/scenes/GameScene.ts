import Phaser from 'phaser';
import { viewSize } from '../../../../shared/scaling';
import { byDifficulty, settings } from '../../../../shared/settings';
import { award } from '../../../../shared/trophies';
import { playMusic, playSting, ui } from '../../../../shared/audio';
import { formatNumber } from '../../../../shared/i18n';
import { t, type TextKey } from '../i18n';
import { trophies } from '../trophies';
import { SFX, SONG } from '../audio';
import {
  BLOCKS_SHARE,
  DISTRICTS,
  MAIN,
  MISSIONS,
  QUALITY_SHARE,
  UNDER_SHARE,
  PAR_ROOM,
  basePay,
  solutionOf,
  underPar,
  commandsFor,
  mainOf,
  payFor,
  sidesOf,
  starsFor,
  type District,
  type Mission,
  type Outcome,
} from '../game/missions';
import { type Program, ASKING, PATH_SENSORS, cloneProgram, emptyProgram, GROUP, MAX_BLOCKS, NUMBERED, programSize, type Op, type Sensor } from '../game/program';
import { MAX_TICKS, Sim, TICK_MS, TICKS_PER_SECOND, type SimEvent } from '../game/sim';
import { depthAfter, insert, move, remove, rows, type Row } from '../game/editor';
import { isOpen, loadProgress, saveProgress, starCount, STAR_BLOCKS, STAR_DONE, STAR_QUALITY, type Progress } from '../game/save';
import { C, drawMap, GROUP_COLOURS, DRONE_COLOURS, hex } from './art';

const FONT = '"Trebuchet MS", Verdana, sans-serif';
const SPEEDS = [1, 2, 4];
/** Contracts finished within par that earn the Tidy code trophy. */
const TIDY = 10;
const RICH = 5000;
/** A screen whose short side is under this many CSS pixels gets the phone layout. */
const PHONE = 480;
/** How far a press has to move, in view pixels, before it drags rather than taps. */
const DRAG_START = 8;
/** The tint of each district on the city map. */
const DISTRICT_COLOURS: Record<District, number> = {
  suburbs: 0x1f3d2f,
  oldTown: 0x3b3022,
  nightQuarter: 0x2f2643,
  business: 0x1f2d44,
  harbour: 0x1b3843,
  underground: 0x2c2c30,
  uptown: 0x3e2232,
  market: 0x3d3220,
  campus: 0x213a3a,
  riverside: 0x1d3446,
  industry: 0x34302b,
  museums: 0x382a3e,
  embassy: 0x2a3424,
  heights: 0x2b2f4a,
};

type Spot = { x: number; y: number; w: number; h: number };
type Rect = { x: number; y: number; w: number; h: number };
type Screen = 'contracts' | 'program';

interface Flight {
  variant: number;
  sim: Sim;
  /** Game time gathered towards the next tick. */
  acc: number;
  outcomes: Outcome[];
  done: boolean;
  /** Milliseconds until the next map starts, once this one is flown; counted in `update`, since a redraw clears the scene's timers. */
  nextIn?: number;
}

interface ResultBox {
  won: boolean;
  why?: string;
  variant: number;
  stars?: { done: boolean; blocks: boolean; quality: boolean };
  outcome?: Outcome;
  paid?: number;
}

type DragKind = { kind: 'map'; scroll0: number; node: number } | { kind: 'strip' } | { kind: 'tool'; op: Op } | { kind: 'row'; from: number };
/** A press that may become a drag: of the city map, its strip, a block from the toolbox or a program row. */
type Drag = { x0: number; y0: number; moved: boolean; x: number; y: number } & DragKind;

/** Where a node of the city map sits, in world pixels. */
interface Node {
  index: number;
  x: number;
  y: number;
  side: boolean;
}

export class GameScene extends Phaser.Scene {
  private W = 960;
  private H = 540;
  screen: Screen = 'contracts';
  /** Every button on screen by id, its middle and size in view pixels; read by the playthrough. */
  buttons: Record<string, Spot> = {};
  progress: Progress = loadProgress();
  /** The contract picked on the city map and planned on the program screen. */
  mission = 0;
  /** The programs being edited, one per drone. */
  programs: Program[] = [emptyProgram()];
  drone = 0;
  editRoutine = false;
  /** The highlighted row of the program; tapped blocks go in under it. */
  selected = 0;
  private scroll = 0;
  /** The map shown on the program screen while not flying. */
  variant = 0;
  speed = 1;
  flight: Flight | null = null;
  result: ResultBox | null = null;
  /** The phone layout: tabs, bigger buttons and rows, the briefing over the whole screen. */
  compact = false;
  /** How much bigger than on a desktop buttons, rows and text are drawn (1 on a desktop). */
  private u = 1;
  /** On a phone or an upright screen the toolbox is a drawer over the map; whether it is open. */
  drawer = false;
  /** How far the city map is scrolled, in world pixels; -1 to scroll to the picked contract. */
  mapScroll = -1;
  /** Whether the briefing shows (always on a desktop; on a phone once a contract is tapped). */
  briefingOpen = false;
  private drag: Drag | null = null;
  /** The open sensor list: the row it belongs to and where its chip sits. */
  private pick: { row: number; x: number; y: number; w: number; top: number } | null = null;
  /** The warning before the expected solution is shown is up. */
  asking = false;
  /** The tool tapped last, whose help shows under the toolbox. */
  private helpOp: Op | null = null;
  /** Tiles explored by flights on each map of the contract, as `x,y`. */
  private explored: Set<string>[] = [];
  private mapGfx?: Phaser.GameObjects.Graphics;
  private mapRect = { x: 0, y: 0, size: 16 };
  private statusText?: Phaser.GameObjects.Text;
  private previewSim?: Sim;
  // The city map.
  private world?: Phaser.GameObjects.Container;
  private nodes: Node[] = [];
  private worldW = 0;
  private mapArea: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private strip?: { rect: Rect; view: Phaser.GameObjects.Rectangle };
  // The program editor.
  private listBox: Rect & { rowH: number; indent: number; rows: number } = { x: 0, y: 0, w: 0, h: 0, rowH: 24, indent: 14, rows: 0 };
  /** Where a program block dropped is removed: the toolbox, or the map while the drawer is shut. */
  private binRect: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private mapPanel: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private rowSpots: { index: number; rect: Rect }[] = [];
  private dragGfx?: Phaser.GameObjects.Graphics;
  private dragLabel?: Phaser.GameObjects.Text;
  private binLabel?: Phaser.GameObjects.Text;
  private runGfx?: Phaser.GameObjects.Graphics;
  private autoScrollAt = 0;

  constructor() {
    super('Game');
  }

  create() {
    ({ width: this.W, height: this.H } = viewSize(this));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (this.screen === 'program') this.toMap();
      else if (this.narrow && this.briefingOpen) this.closeBriefing();
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.dragMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.dragEnd(p));
    this.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => this.dragEnd(p));
    this.input.on('wheel', (_p: unknown, _o: unknown, dx: number, dy: number) => {
      if (this.screen === 'contracts' && !(this.narrow && this.briefingOpen)) this.scrollMap(this.mapScroll + dx + dy);
    });
    // Turned upright or sideways while it runs: lay the screen out again for the new shape.
    this.scale.on(Phaser.Scale.Events.RESIZE, () => {
      ({ width: this.W, height: this.H } = viewSize(this));
      this.drag = null;
      this.pick = null;
      if (this.screen === 'contracts') {
        this.mapScroll = -1;
        this.showContracts();
      } else this.layout();
    });
    const next = MAIN.find((i) => isOpen(this.progress, i) && !(this.progress.stars[i] & STAR_DONE));
    this.mission = next ?? 0;
    this.measure();
    this.briefingOpen = !this.narrow;
    this.showContracts();
  }

  // ---- what the playthrough reads ---------------------------------------------------------------

  get state() {
    const f = this.flight;
    return {
      screen: this.screen,
      mission: this.mission,
      credits: this.progress.credits,
      stars: this.progress.stars.map(starCount),
      intel: { ...this.progress.intel },
      drone: this.drone,
      selected: this.selected,
      compact: this.compact,
      drawer: this.drawer,
      upright: this.upright,
      briefing: this.briefingOpen,
      mapScroll: this.mapScroll,
      peeked: this.progress.peeked.includes(this.m.id),
      asking: this.asking,
      program: JSON.parse(JSON.stringify(this.programs)) as Program[],
      flight: f
        ? {
            variant: f.variant,
            tick: f.sim.tick,
            result: f.sim.result,
            seen: f.sim.seen,
            drones: f.sim.drones.map((d) => ({ x: d.x, y: d.y, dir: d.dir, home: d.home, battery: d.battery })),
          }
        : null,
      result: this.result ? { won: this.result.won, why: this.result.why ?? null, paid: this.result.paid ?? 0, stars: this.result.stars ?? null } : null,
    };
  }

  // ---- shared pieces ---------------------------------------------------------------------------

  private get m(): Mission {
    return MISSIONS[this.mission];
  }

  /** Picks the phone layout on a small screen, from the canvas's size on the page. */
  private measure() {
    const r = this.game.canvas.getBoundingClientRect();
    const short = Math.min(r.width, r.height);
    this.compact = short > 0 && short < PHONE;
    this.u = this.compact ? Phaser.Math.Clamp(this.H / short, 1, 1.7) : 1;
  }

  /** An upright screen: the map over the program, and the city map scrolling down. */
  get upright() {
    return this.H > this.W;
  }

  /** A phone or an upright screen: the toolbox is a drawer and briefings cover the screen. */
  private get narrow() {
    return this.compact || this.upright;
  }

  /** A size scaled up for the phone layout. */
  private s(n: number) {
    return Math.round(n * this.u);
  }

  private get top() {
    return this.s(44);
  }

  private clear() {
    this.tweens.killAll();
    this.time.removeAllEvents();
    for (const obj of this.children.list.slice()) obj.destroy();
    this.buttons = {};
    this.mapGfx = this.statusText = this.world = this.strip = this.dragGfx = this.dragLabel = this.binLabel = this.runGfx = undefined;
    this.rowSpots = [];
    this.measure();
  }

  private text(x: number, y: number, s: string, size: number, colour = C.ink, opts: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}) {
    return this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color: hex(colour), ...opts });
  }

  private button(
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    onTap: () => void,
    opts: { primary?: boolean; fill?: number; depth?: number; size?: number; enabled?: boolean; press?: (p: Phaser.Input.Pointer) => void } = {},
  ) {
    const enabled = opts.enabled ?? true;
    const fill = opts.fill ?? (opts.primary ? C.buttonHi : C.button);
    const depth = opts.depth ?? 10;
    const box = this.add.rectangle(x, y, w, h, fill, enabled ? 1 : 0.45).setStrokeStyle(opts.primary ? 2 : 1, opts.primary ? C.accent : C.panelEdge).setDepth(depth);
    const txt = this.text(x, y, label, opts.size ?? Math.min(this.s(15), h * 0.5), enabled ? C.ink : C.dim, { fontStyle: 'bold' }).setOrigin(0.5).setDepth(depth + 1);
    if (txt.width > w - 8) txt.setScale((w - 8) / txt.width);
    box.setInteractive({ useHandCursor: true });
    box.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!enabled) return ui('refuse');
      if (opts.press) opts.press(p);
      else onTap();
    });
    this.buttons[id] = { x, y, w, h };
    return [box, txt] as const;
  }

  private panel(x: number, y: number, w: number, h: number, depth = 0) {
    return this.add.rectangle(x, y, w, h, C.panel).setOrigin(0).setStrokeStyle(1, C.panelEdge).setDepth(depth);
  }

  /** The bar along the top; on the program screen of a phone it also holds the tabs and Launch. */
  private topBar(title: string, back = false) {
    const top = this.top;
    this.add.rectangle(0, 0, this.W, top, 0x111827).setOrigin(0).setDepth(20).setInteractive();
    let x = 16;
    if (back) {
      const bw = this.compact ? this.s(70) : 92;
      this.button('back', 8 + bw / 2, top / 2, bw, top - this.s(14), t('back'), () => this.toMap(), { depth: 21, size: this.s(13) });
      x = 18 + bw;
    }
    const tt = this.text(x, top / 2, title, this.s(this.compact ? 16 : 20), C.ink, { fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(21);
    // The corner buttons sit top right, so the credits stay left of them.
    const right = this.W - this.s(130);
    const credits = this.text(right, top / 2, t('credits', { n: formatNumber(this.progress.credits) }), this.s(16), C.gold, { fontStyle: 'bold' }).setOrigin(1, 0.5).setDepth(21);
    // A long title on a narrow screen shrinks to stay clear of the credits.
    let room = right - credits.width - 12 - x;
    if (tt.width * 0.7 > room) {
      // Too tight even shrunk: the title wins over the credits.
      credits.setVisible(false);
      room = right - x;
    }
    if (tt.width > room) tt.setScale(Math.max(0.4, room / tt.width));
    return { title: tt, titleEnd: x + tt.displayWidth, creditsStart: right - credits.width };
  }

  private save() {
    saveProgress(this.progress);
  }

  private missionName(i: number) {
    return t(`m-${MISSIONS[i].id}` as TextKey);
  }

  /** The contract's number on the road, or its number among the side contracts. */
  private missionLabel(i: number) {
    if (!MISSIONS[i].after) return t('missionNo', { n: MAIN.indexOf(i) + 1 });
    return t('sideContract', { n: MISSIONS.filter((m) => m.after).indexOf(MISSIONS[i]) + 1 });
  }

  private shortTitle(i: number) {
    return MISSIONS[i].after ? `◆ ${this.missionName(i)}` : `${MAIN.indexOf(i) + 1}. ${this.missionName(i)}`;
  }

  private bought(m: Mission, id: string) {
    return (this.progress.intel[m.id] ?? []).includes(id);
  }

  private newSim(map: string[], programs = this.programs) {
    const m = this.m;
    return new Sim({
      rows: map,
      hazards: m.hazards ?? {},
      programs: programs.map(cloneProgram),
      goal: m.goal,
      dark: !!m.dark,
      battery: m.battery ?? null,
      seenLimit: byDifficulty(3, 2, 1),
      maxTicks: MAX_TICKS,
    });
  }

  /** Whether the player knows a tile: shown on the plan, bought as intel or flown past. */
  private knows(m: Mission, v: number, x: number, y: number, sim: Sim) {
    const c = sim.at(x, y);
    if (c === 'W' || c === 'T') return true;
    if (this.explored[v]?.has(`${x},${y}`)) return true;
    const inRect = (r: { x: number; y: number; w: number; h: number }) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
    for (const i of m.intel) if (i.kind === 'area' && this.bought(m, i.id) && inRect(i.rect)) return true;
    if (m.dark) return false;
    return !(m.hidden ?? []).some(inRect);
  }

  private chargersShown(m: Mission, v: number, x: number, y: number) {
    if (!m.intel.some((i) => i.kind === 'chargers')) return true;
    return this.bought(m, 'chargers') || !!this.explored[v]?.has(`${x},${y}`);
  }

  // ---- the city map ------------------------------------------------------------------------------

  showContracts() {
    this.clear();
    this.screen = 'contracts';
    this.flight = null;
    this.result = null;
    this.drag = null;
    if (!this.narrow) this.briefingOpen = true;
    playMusic(SONG, 'calm');
    this.add.rectangle(0, 0, this.W, this.H, C.bg).setOrigin(0);
    const bar = this.topBar(this.upright ? t('contracts') : `${t('cityMap')} · ${t('contracts')}`);
    const top = this.top;
    if (!this.narrow) {
      const hint = this.text(bar.titleEnd + 20, top / 2, t('mapHint'), 12, C.dim).setOrigin(0, 0.5).setDepth(21);
      if (hint.x + hint.width > bar.creditsStart - 12) hint.destroy();
    }
    const briefW = this.narrow ? 0 : Math.min(460, Math.round(this.W * 0.46));
    this.mapArea = { x: 0, y: top, w: this.W - briefW, h: this.H - top };
    this.drawCity();
    if (this.mapScroll < 0) this.centreOn(this.mission);
    else this.scrollMap(this.mapScroll);
    if (this.briefingOpen) {
      if (this.narrow) this.briefing(0, top, this.W, this.H - top, true);
      else this.briefing(this.W - briefW, top, briefW, this.H - top, false);
    }
  }

  /**
   * Lays the nodes out along a winding road, district by district: west to east, or top to bottom
   * on an upright screen. `along` runs down the road and `across` over it; a node's x and y are in
   * the world (the container that scrolls) along the road and on the screen across it.
   */
  private layoutNodes() {
    const up = this.upright;
    const gap = this.s(up ? 118 : 124);
    const zoneGap = this.s(up ? 84 : 26);
    const a = this.mapArea;
    const bandTop = up ? a.x + this.s(70) : a.y + this.s(56);
    const bandH = up ? a.w - this.s(140) : a.h - this.s(150);
    const mid = bandTop + bandH / 2;
    const at = (along: number, across: number) => (up ? { x: across, y: along } : { x: along, y: across });
    this.nodes = [];
    let along = this.s(up ? 70 : 80);
    let last: District | null = null;
    MAIN.forEach((i, k) => {
      const d = MISSIONS[i].district;
      if (last && d !== last) along += zoneGap;
      last = d;
      const across = mid + Math.sin(k * 1.15) * bandH * 0.26;
      this.nodes.push({ index: i, ...at(along, across), side: false });
      // Side contracts sit in a lane beside the road, on the side away from their main node.
      sidesOf(i).forEach((si, n) => {
        const away = across > mid ? -1 : 1;
        this.nodes.push({ index: si, ...at(along + gap * ((up ? 0.4 : 0.5) + n * 0.4), mid + away * bandH * 0.5), side: true });
      });
      along += gap;
    });
    this.worldW = along - gap + this.s(up ? 150 : 120);
  }

  /** How far along the road a node is, and how much of the road the map shows at once. */
  private along(n: { x: number; y: number }) {
    return this.upright ? n.y : n.x;
  }

  private get roadShown() {
    return this.upright ? this.mapArea.h : this.mapArea.w;
  }

  private node(i: number) {
    return this.nodes.find((n) => n.index === i)!;
  }

  private districtSpan(d: District) {
    const ns = this.nodes.filter((n) => MISSIONS[n.index].district === d);
    if (!ns.length) return null;
    // Upright, the district's name sits above its first node, so the zone starts further up.
    return { x0: Math.min(...ns.map((n) => this.along(n))) - this.s(this.upright ? 88 : 58), x1: Math.max(...ns.map((n) => this.along(n))) + this.s(58) };
  }

  private drawCity() {
    this.layoutNodes();
    const a = this.mapArea;
    const world = this.add.container(0, 0).setDepth(1);
    this.world = world;
    const g = this.add.graphics();
    // The background takes drags, which scroll the map.
    const up = this.upright;
    const drag = (up ? this.add.rectangle(a.x, 0, a.w, this.worldW, 0x000000, 0.001) : this.add.rectangle(0, a.y, this.worldW, a.h, 0x000000, 0.001)).setOrigin(0).setInteractive();
    drag.on('pointerdown', (p: Phaser.Input.Pointer) => this.startDrag(p, { kind: 'map', scroll0: this.mapScroll, node: -1 }));
    world.add([drag, g]);
    // A night city: faint blocks of houses under everything, then the districts.
    const block = this.s(40);
    const [endX, endY] = up ? [a.x + a.w, this.worldW] : [this.worldW, a.y + a.h];
    for (let bx = up ? a.x : 0; bx < endX; bx += block)
      for (let by = up ? 0 : a.y; by < endY; by += block) g.fillStyle(0x131b2a, 0.9).fillRoundedRect(bx + 3, by + 3, block - 6, block - 6, 4);
    for (const d of DISTRICTS) {
      const span = this.districtSpan(d);
      if (!span) continue;
      // A zone across the whole map, along the road from the district's first node to its last.
      const z0 = up ? a.x + this.s(8) : a.y + this.s(12);
      const zl = up ? a.w - this.s(16) : a.h - this.s(60);
      const r = up ? { x: z0, y: span.x0, w: zl, h: span.x1 - span.x0 } : { x: span.x0, y: z0, w: span.x1 - span.x0, h: zl };
      g.fillStyle(DISTRICT_COLOURS[d], 0.75).fillRoundedRect(r.x, r.y, r.w, r.h, 14);
      g.lineStyle(1, 0xffffff, 0.08).strokeRoundedRect(r.x, r.y, r.w, r.h, 14);
      world.add(this.text(r.x + 12, r.y + 8, t(`d-${d}` as TextKey), this.s(15), C.dim, { fontStyle: 'bold' }));
    }
    // The road, then the side roads.
    const mains = this.nodes.filter((n) => !n.side);
    const line = (x1: number, y1: number, x2: number, y2: number, width: number, dashed: boolean, colour: number) => {
      if (!dashed) {
        g.lineStyle(width, colour).lineBetween(x1, y1, x2, y2);
        return;
      }
      const len = Math.hypot(x2 - x1, y2 - y1);
      const dash = this.s(9);
      for (let s = 0; s < len; s += dash * 2) {
        const e = Math.min(len, s + dash);
        g.lineStyle(width, colour).lineBetween(x1 + ((x2 - x1) * s) / len, y1 + ((y2 - y1) * s) / len, x1 + ((x2 - x1) * e) / len, y1 + ((y2 - y1) * e) / len);
      }
    };
    for (let k = 1; k < mains.length; k++) {
      const p = mains[k - 1];
      const n = mains[k];
      line(p.x, p.y, n.x, n.y, this.s(12), false, 0x2f3d58);
      line(p.x, p.y, n.x, n.y, 2, true, 0x8a7a50);
    }
    for (const n of this.nodes.filter((o) => o.side)) {
      const m = this.node(mainOf(n.index));
      line(m.x, m.y, n.x, n.y, this.s(4), true, 0x4a5c80);
    }
    for (const n of this.nodes) this.drawNode(world, g, n);
    this.drawStrip();
    // Scroll buttons, bottom right of the map.
    const bh = this.s(30);
    const bw = this.s(44);
    const by = a.y + a.h - bh / 2 - this.s(8);
    const step = () => this.roadShown * 0.6;
    this.button('map-left', a.x + a.w - bw * 1.5 - 14, by, bw, bh, up ? '▲' : '◀', () => this.scrollMap(this.mapScroll - step()), { depth: 12, size: this.s(14) });
    this.button('map-right', a.x + a.w - bw / 2 - 8, by, bw, bh, up ? '▼' : '▶', () => this.scrollMap(this.mapScroll + step()), { depth: 12, size: this.s(14) });
  }

  private drawNode(world: Phaser.GameObjects.Container, g: Phaser.GameObjects.Graphics, n: Node) {
    const i = n.index;
    const m = MISSIONS[i];
    const open = isOpen(this.progress, i);
    const bits = this.progress.stars[i];
    const done = (bits & STAR_DONE) !== 0;
    const picked = i === this.mission;
    const r = this.s(n.side ? 17 : 23);
    const ring = picked || (open && !done) ? C.accent : done ? C.gold : 0x3a4762;
    if (picked) g.fillStyle(C.accent, 0.18).fillCircle(n.x, n.y, r + this.s(12));
    if (n.side) {
      const pts = [new Phaser.Math.Vector2(n.x, n.y - r), new Phaser.Math.Vector2(n.x + r, n.y), new Phaser.Math.Vector2(n.x, n.y + r), new Phaser.Math.Vector2(n.x - r, n.y)];
      g.fillStyle(open ? (done ? 0x5867d8 : 0x2a3656) : 0x1a2233).fillPoints(pts, true);
      g.lineStyle(this.s(3), ring).strokePoints(pts, true);
    } else {
      g.fillStyle(open ? (picked ? 0x1d6b5f : 0x2b3a5c) : 0x1a2233).fillCircle(n.x, n.y, r);
      g.lineStyle(this.s(4), ring).strokeCircle(n.x, n.y, r);
    }
    if (picked) g.lineStyle(2, 0xffffff, 0.8).strokeCircle(n.x, n.y, r + this.s(7));
    if (!open) this.padlock(g, n.x, n.y, this.s(n.side ? 7 : 9));
    else if (!n.side) world.add(this.text(n.x, n.y, `${MAIN.indexOf(i) + 1}`, this.s(20), C.ink, { fontStyle: 'bold' }).setOrigin(0.5));
    else if (done) world.add(this.text(n.x, n.y, '★', this.s(16), C.ink).setOrigin(0.5));
    if (open) {
      const size = this.s(n.side ? 12 : 13);
      const name = this.text(n.x, n.y + r + this.s(5), this.missionName(i), size, n.side ? C.dim : C.ink).setOrigin(0.5, 0);
      const stars = [STAR_DONE, STAR_BLOCKS, STAR_QUALITY].map((b) => (bits & b ? '★' : '☆')).join('');
      const st = this.text(n.x, n.y + r + this.s(5) + name.height, stars, size, bits ? C.gold : C.dim).setOrigin(0.5, 0);
      world.add([name, st]);
    }
    if (!n.side && m.unlock && open) {
      const label = this.text(n.x, n.y - r - this.s(16), t(`op-${m.unlock}` as TextKey), this.s(12), C.accent).setOrigin(0.5);
      const pw = label.width + this.s(18);
      g.fillStyle(0x0d1d24, 0.95).fillRoundedRect(n.x - pw / 2, label.y - this.s(11), pw, this.s(22), this.s(11));
      g.lineStyle(1, 0x2a6b62).strokeRoundedRect(n.x - pw / 2, label.y - this.s(11), pw, this.s(22), this.s(11));
      world.add(label);
    }
    const hit = this.add.circle(n.x, n.y, r + this.s(8), 0x000000, 0.001).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', (p: Phaser.Input.Pointer) => this.startDrag(p, { kind: 'map', scroll0: this.mapScroll, node: i }));
    world.add(hit);
  }

  private padlock(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number) {
    g.lineStyle(Math.max(2, s * 0.3), 0x8494ad);
    g.beginPath();
    g.arc(x, y - s * 0.3, s * 0.55, Math.PI, 0);
    g.strokePath();
    g.lineBetween(x - s * 0.55, y - s * 0.3, x - s * 0.55, y + s * 0.1);
    g.lineBetween(x + s * 0.55, y - s * 0.3, x + s * 0.55, y + s * 0.1);
    g.fillStyle(0x8494ad).fillRoundedRect(x - s * 0.85, y, s * 1.7, s * 1.2, 2);
  }

  /** The strip at the bottom left: every district in small, and the part of the city on screen. */
  private drawStrip() {
    const a = this.mapArea;
    const w = Math.min(this.s(300), a.w * 0.5);
    const h = this.s(16);
    const rect = { x: a.x + 14, y: a.y + a.h - h - this.s(15), w, h };
    const g = this.add.graphics().setDepth(12);
    g.fillStyle(0x0b111c).fillRect(rect.x - 2, rect.y - 2, w + 4, h + 4);
    const k = w / this.worldW;
    for (const d of DISTRICTS) {
      const span = this.districtSpan(d);
      if (span) g.fillStyle(DISTRICT_COLOURS[d], 1).fillRect(rect.x + span.x0 * k, rect.y, (span.x1 - span.x0) * k, h);
    }
    for (const n of this.nodes)
      if (!n.side && isOpen(this.progress, n.index)) g.fillStyle(this.progress.stars[n.index] & STAR_DONE ? C.gold : C.accent, 0.8).fillRect(rect.x + this.along(n) * k - 1, rect.y + h * 0.4, 2, h * 0.2);
    const cur = this.node(this.mission);
    g.fillStyle(C.accent).fillCircle(rect.x + this.along(cur) * k, rect.y + h / 2, Math.max(2.5, h * 0.22));
    const view = this.add.rectangle(rect.x, rect.y - 1, this.roadShown * k, h + 2, 0, 0).setOrigin(0).setStrokeStyle(2, 0xffffff).setDepth(13);
    const hit = this.add.rectangle(rect.x, rect.y - 6, w, h + 12, 0x000000, 0.001).setOrigin(0).setDepth(14).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.startDrag(p, { kind: 'strip' });
      this.stripTo(p.worldX);
    });
    this.strip = { rect, view };
    this.buttons['map-strip'] = { x: rect.x + w / 2, y: rect.y + h / 2, w, h };
  }

  private stripTo(x: number) {
    if (!this.strip) return;
    const r = this.strip.rect;
    this.scrollMap(((x - r.x) / r.w) * this.worldW - this.roadShown / 2);
  }

  private centreOn(i: number) {
    this.scrollMap(this.along(this.node(i)) - this.roadShown * 0.4);
  }

  /** Scrolls the city map, and moves the contract buttons the playthrough reads with it. */
  private scrollMap(to: number) {
    if (!this.world) return;
    const up = this.upright;
    this.mapScroll = Math.round(Phaser.Math.Clamp(to, 0, Math.max(0, this.worldW - this.roadShown)));
    if (up) this.world.y = this.mapArea.y - this.mapScroll;
    else this.world.x = this.mapArea.x - this.mapScroll;
    if (this.strip) this.strip.view.x = this.strip.rect.x + (this.mapScroll / this.worldW) * this.strip.rect.w;
    for (const n of this.nodes) {
      const r = this.s(n.side ? 17 : 23) + this.s(4);
      this.buttons[`mission-${n.index}`] = { x: this.world.x + n.x, y: this.world.y + n.y, w: r * 2, h: r * 2 };
    }
  }

  private tapNode(i: number) {
    if (!isOpen(this.progress, i)) return ui('refuse');
    ui('click');
    this.mission = i;
    this.briefingOpen = true;
    this.showContracts();
  }

  private closeBriefing() {
    this.briefingOpen = false;
    ui('click');
    this.showContracts();
  }

  /** The picked contract's briefing: a panel beside the map, or over the whole screen on a phone. */
  private briefing(x0: number, y0: number, w: number, h: number, closable: boolean) {
    const m = this.m;
    const i = this.mission;
    const s = (n: number) => this.s(n);
    const D = 16;
    this.panel(x0, y0, w, h, 15).setInteractive();
    const pad = s(14);
    const x = x0 + pad;
    let y = y0 + s(10);
    const text = (tx: number, ty: number, str: string, size: number, colour: number, opts: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}) =>
      this.text(tx, ty, str, size, colour, opts).setDepth(D);
    text(x, y, `${this.missionLabel(i)} · ${t(`d-${m.district}` as TextKey)}`, s(13), C.dim);
    y += s(18);
    text(x, y, this.missionName(i), s(22), C.ink, { fontStyle: 'bold' });
    if (closable) this.button('brief-close', x0 + w - s(30), y0 + s(26), s(44), s(40), '✕', () => this.closeBriefing(), { depth: 18, size: s(18) });
    y += s(32);
    // On a wide phone screen the story sits on the left and the plan, pay and intel on the right.
    const wide = closable && !this.upright;
    // Upright, the plan sits over the pay and the intel instead of beside them.
    const stack = this.upright;
    const textW = wide ? Math.floor(w * 0.36) : w - pad * 2;
    const story = text(x, y, t((m.story ?? `s-${m.id}`) as TextKey), s(14), C.ink, { wordWrap: { width: textW } });
    y += story.height + s(10);
    if (m.unlock) {
      text(x, y, t('newCommand', { name: t(`op-${m.unlock}` as TextKey) }), s(15), C.accent, { fontStyle: 'bold' });
      y += s(20);
      const help = text(x, y, t(`help-${m.unlock}` as TextKey), s(13), C.dim, { wordWrap: { width: textW } });
      y += help.height + s(8);
    } else {
      const note = text(x, y, m.after ? t('sideNote') : t('noNewCommand'), s(14), C.accent, { fontStyle: 'bold', wordWrap: { width: textW } });
      y += note.height + s(8);
    }
    const tags = [t(`goal-${m.goal}` as TextKey), t('drones', { n: m.drones ?? 1 }), ...m.tags.map((g) => t(`tag-${g}` as TextKey))];
    if (m.maps.length > 1) tags.push(t('variants', { n: m.maps.length }));
    const goal = text(x, y, tags.join(' · '), s(13), C.ink, { wordWrap: { width: textW } });
    y += goal.height + s(10);

    // The plan, and beside it the pay and the intel.
    const planBtnH = s(36);
    let px = x;
    let py = y;
    let colW = Math.floor((w - pad * 2 - s(14)) / 2);
    if (wide) {
      px = x + textW + s(20);
      py = y0 + s(14);
      colW = Math.floor((x0 + w - pad - px - s(14) - s(40)) / 2);
    }
    if (stack) colW = w - pad * 2;
    const previewH = stack ? Math.min(s(300), Math.floor((y0 + h - py) * 0.38)) : y0 + h - py - planBtnH - s(24);
    this.previewSim = this.newSim(m.maps[0]);
    const sim = this.previewSim;
    const size = Math.max(4, Math.min(s(28), Math.floor(colW / sim.w), Math.floor(previewH / sim.h)));
    const g = this.add.graphics().setDepth(D);
    drawMap(g, {
      sim,
      x: px,
      y: py,
      size,
      visible: (tx, ty) => this.knows(m, 0, tx, ty, sim),
      showChargers: (tx, ty) => this.chargersShown(m, 0, tx, ty),
      frac: 0,
      live: false,
      reduceMotion: true,
    });
    if (this.bought(m, 'timing')) this.timingLabels(sim, px, py, size, D + 1);

    const rx = stack ? px : px + colW + s(14);
    let ry = stack ? py + size * sim.h + s(14) : py;
    const base = basePay(m);
    text(rx, ry, t('pay'), s(15), C.gold, { fontStyle: 'bold' });
    ry += s(22);
    const lines = [
      t('payBase', { n: base }),
      t('payBlocks', { par: m.par, n: Math.round(base * BLOCKS_SHARE) }),
      t(`payQuality-${m.quality}` as TextKey, { par: m.qualityPar ?? 0, n: Math.round(base * QUALITY_SHARE) }),
      t('payUnder', { n: Math.round(base * UNDER_SHARE), most: PAR_ROOM }),
    ];
    if (this.progress.peeked.includes(m.id)) lines.push(t('payPeeked'));
    for (const l of lines) {
      const tx = text(rx, ry, l, s(13), C.ink, { wordWrap: { width: colW } });
      ry += tx.height + 3;
    }
    if (this.progress.best[i]) {
      const tx = text(rx, ry, t('bestPay', { n: this.progress.best[i] }), s(12), C.dim, { wordWrap: { width: colW } });
      ry += tx.height + 3;
    }
    ry += s(8);
    text(rx, ry, t('intel'), s(15), C.gold, { fontStyle: 'bold' });
    ry += s(22);
    const free = text(rx, ry, t('freeIntel'), s(13), C.dim, { wordWrap: { width: colW } });
    ry += free.height + s(6);
    const buyW = s(100);
    const buyH = s(this.compact ? 30 : 24);
    for (const intel of m.intel) {
      const name =
        intel.kind === 'area' ? t('intelArea', { room: t(`room-${intel.room}` as TextKey) }) : intel.kind === 'timing' ? t('intelTiming') : t('intelChargers');
      const tx = text(rx, ry + buyH / 2 + 1, name, s(13), C.ink, { wordWrap: { width: colW - buyW - 10 } }).setOrigin(0, 0.5);
      const has = this.bought(m, intel.id);
      this.button(`buy-${intel.id}`, rx + colW - buyW / 2, ry + buyH / 2 + 1, buyW, buyH, has ? t('bought') : t('buy', { n: intel.price }), () => this.buy(intel.id), {
        enabled: !has && this.progress.credits >= intel.price,
        size: s(12),
        depth: 18,
      });
      ry += Math.max(buyH + 4, tx.height + 6);
    }
    const pw = s(210);
    this.button('plan', x0 + w - pad - pw / 2, y0 + h - planBtnH / 2 - s(10), pw, planBtnH, t('plan'), () => this.showProgram(), { primary: true, depth: 18 });
  }

  private timingLabels(sim: Sim, x: number, y: number, size: number, depth = 3) {
    if (size < 14) return;
    for (let ty = 0; ty < sim.h; ty++)
      for (let tx = 0; tx < sim.w; tx++) {
        const c = sim.cycleAt(tx, ty);
        if (!c) continue;
        const label = `${c.on / TICKS_PER_SECOND}/${c.off / TICKS_PER_SECOND}`;
        this.text(x + tx * size + size / 2, y + ty * size + size - 2, label, 9, C.ink, { backgroundColor: '#000a' }).setOrigin(0.5, 1).setDepth(depth);
      }
  }

  private buy(id: string) {
    const m = this.m;
    const intel = m.intel.find((i) => i.id === id);
    if (!intel || this.bought(m, id) || this.progress.credits < intel.price) return ui('refuse');
    this.progress.credits -= intel.price;
    this.progress.intel[m.id] = [...(this.progress.intel[m.id] ?? []), id];
    this.save();
    ui('coin');
    this.showContracts();
  }

  // ---- presses and drags -------------------------------------------------------------------------

  private startDrag(p: Phaser.Input.Pointer, d: DragKind) {
    this.drag = { ...d, x0: p.worldX, y0: p.worldY, x: p.worldX, y: p.worldY, moved: false };
  }

  private dragMove(p: Phaser.Input.Pointer) {
    const d = this.drag;
    if (!d || !p.isDown) return;
    d.x = p.worldX;
    d.y = p.worldY;
    if (!d.moved && Math.hypot(d.x - d.x0, d.y - d.y0) > DRAG_START) d.moved = true;
    if (!d.moved) return;
    if (d.kind === 'map') this.scrollMap(d.scroll0 - (this.upright ? d.y - d.y0 : d.x - d.x0));
    else if (d.kind === 'strip') this.stripTo(d.x);
    else this.drawDrag();
  }

  private dragEnd(p: Phaser.Input.Pointer) {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    d.x = p.worldX;
    d.y = p.worldY;
    if (d.kind === 'map') {
      if (!d.moved && d.node >= 0) this.tapNode(d.node);
      return;
    }
    if (d.kind === 'strip' || this.screen !== 'program') return;
    if (!d.moved) {
      if (d.kind === 'tool') this.addBlock(d.op);
      else this.selectRow(d.from);
      return;
    }
    const target = this.dropTarget(d.x, d.y);
    if (d.kind === 'tool') {
      if (target < 0) return this.layout();
      this.selected = target;
      this.addBlock(d.op);
      return;
    }
    if (this.inside(this.binRect, d.x, d.y)) {
      this.selected = d.from;
      this.removeBlock();
      return;
    }
    if (target < 0) return this.layout();
    const at = move(this.list(), d.from, target);
    if (at < 0) {
      ui('refuse');
      return this.layout();
    }
    this.selected = at;
    SFX('place');
    this.changed();
  }

  private inside(r: Rect, x: number, y: number) {
    return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
  }

  /** The row a dragged block would go in after, or -1 when it isn't over the program. */
  private dropTarget(x: number, y: number) {
    const b = this.listBox;
    if (!this.inside({ x: b.x, y: b.y - b.rowH / 2, w: b.w, h: b.h + b.rowH }, x, y)) return -1;
    const k = Math.round((y - b.y) / b.rowH) - 1;
    return Phaser.Math.Clamp(this.scroll + k, 0, b.rows - 1);
  }

  /** Draws the block being dragged under the finger, the line where it would land, or the bin. */
  private drawDrag() {
    const d = this.drag;
    if (!d || (d.kind !== 'tool' && d.kind !== 'row') || this.screen !== 'program') return;
    if (!this.dragGfx) this.dragGfx = this.add.graphics().setDepth(60);
    const g = this.dragGfx.clear();
    const b = this.listBox;
    const list = this.list();
    if (d.kind === 'row') {
      const spot = this.rowSpots.find((r) => r.index === d.from);
      if (spot) g.fillStyle(C.bg, 0.6).fillRect(spot.rect.x, spot.rect.y, spot.rect.w, spot.rect.h);
      // The toolbox turns into a bin while a program block is dragged.
      const over = this.inside(this.binRect, d.x, d.y);
      const tb = this.binRect;
      g.fillStyle(over ? 0x6b2b22 : 0x2a1a1f, 0.92).fillRoundedRect(tb.x + 4, tb.y + 4, tb.w - 8, tb.h - 8, 8);
      g.lineStyle(2, C.bad, over ? 1 : 0.6).strokeRoundedRect(tb.x + 4, tb.y + 4, tb.w - 8, tb.h - 8, 8);
      if (!this.binLabel)
        this.binLabel = this.text(tb.x + tb.w / 2, tb.y + tb.h / 2, t('dropToRemove'), this.s(15), C.ink, { fontStyle: 'bold', align: 'center', wordWrap: { width: tb.w - 30 } })
          .setOrigin(0.5)
          .setDepth(61);
    }
    const target = this.dropTarget(d.x, d.y);
    if (target >= 0) {
      const ly = b.y + (target - this.scroll + 1) * b.rowH;
      const lx = b.x + (depthAfter(list, target) - 1) * b.indent + 4;
      g.lineStyle(this.s(8), C.accent, 0.25).lineBetween(lx, ly, b.x + b.w - 4, ly);
      g.lineStyle(this.s(3), C.accent, 1).lineBetween(lx, ly, b.x + b.w - 4, ly);
      g.fillStyle(C.accent).fillCircle(lx, ly, this.s(5));
    }
    // The block itself, lifted above the finger on a phone so it can be seen.
    const row = d.kind === 'row' ? rows(list)[d.from] : null;
    const op = d.kind === 'tool' ? d.op : row && row.kind === 'block' ? row.block.op : 'fly';
    const label = t(`op-${op === 'ifElse' ? 'if' : op}` as TextKey);
    if (!this.dragLabel) this.dragLabel = this.text(0, 0, label, this.s(13), C.ink, { fontStyle: 'bold' }).setOrigin(0.5).setDepth(62);
    const gw = Math.max(this.s(90), this.dragLabel.width + this.s(20));
    const gh = b.rowH;
    const gx = d.x;
    const gy = d.y - (this.compact ? this.s(44) : 0);
    g.fillStyle(0x000000, 0.35).fillRoundedRect(gx - gw / 2 + 3, gy - gh / 2 + 4, gw, gh, 6);
    g.fillStyle(GROUP_COLOURS[GROUP[op]], 1).fillRoundedRect(gx - gw / 2, gy - gh / 2, gw, gh, 6);
    g.lineStyle(2, 0xffffff, 0.9).strokeRoundedRect(gx - gw / 2, gy - gh / 2, gw, gh, 6);
    this.dragLabel.setPosition(gx, gy);
  }

  // ---- the program screen ------------------------------------------------------------------------

  showProgram() {
    const m = this.m;
    const saved = this.progress.programs[m.id];
    this.programs = Array.from({ length: m.drones ?? 1 }, (_, i) => (saved?.[i] ? cloneProgram(saved[i]) : emptyProgram()));
    this.drone = 0;
    this.editRoutine = false;
    this.selected = rows(this.list()).length - 1;
    this.scroll = 0;
    this.variant = 0;
    this.drawer = false;
    this.explored = m.maps.map(() => new Set<string>());
    this.helpOp = m.unlock ?? null;
    this.flight = null;
    this.result = null;
    this.drag = null;
    this.pick = null;
    this.asking = false;
    playMusic(SONG, 'calm');
    this.layout();
  }

  /** The list of blocks being edited: the drone's main program or its routine. */
  private list() {
    const p = this.programs[this.drone];
    return this.editRoutine ? p.routine : p.main;
  }

  private changed() {
    this.pick = null;
    this.progress.programs[this.m.id] = this.programs.map(cloneProgram);
    this.save();
    this.layout();
  }

  private layout() {
    this.clear();
    this.screen = 'program';
    const top = this.top;
    this.add.rectangle(0, 0, this.W, this.H, C.bg).setOrigin(0);
    const flying = !!this.flight;
    this.topBar(this.shortTitle(this.mission), true);
    const h = this.H - top - 12;
    if (this.upright) {
      // Upright: the map on top, the program under it, the toolbox a drawer over the map.
      const mapH = Math.round((this.H - top) * 0.42);
      this.layoutMap(8, top + 4, this.W - 16, mapH, flying);
      this.layoutEditor(8, top + 4 + mapH + 6, this.W - 16, this.H - top - mapH - 18, flying);
    } else if (this.compact) {
      // A phone held sideways: the program on the left and the map beside it; the toolbox is a drawer over the map.
      const ew = Math.min(this.s(330), Math.round(this.W * 0.45));
      this.layoutEditor(8, top + 4, ew, h, flying);
      this.layoutMap(8 + ew + 8, top + 4, this.W - ew - 24, h, flying);
    } else {
      const ew = 204 + 8 + 288;
      this.layoutEditor(8, top + 4, ew, h, flying);
      this.layoutMap(8 + ew + 8, top + 4, this.W - ew - 24, h, flying);
    }
    if (flying || !this.narrow) this.drawer = false;
    if (this.drawer) this.drawDrawer();
    if (flying || this.result) this.pick = null;
    if (this.pick) this.drawSensorPick();
    if (this.result) this.showResult();
    if (this.asking) this.drawSolutionAsk();
    if (this.drag?.moved) this.drawDrag();
  }

  /** The toolbox and the program, in the rectangle given. */
  private layoutEditor(x0: number, y0: number, w: number, h: number, flying: boolean) {
    const m = this.m;
    const s = (n: number) => this.s(n);
    let tw = 0;
    if (!this.narrow) {
      tw = 204 + 8;
      this.panel(x0, y0, tw - 8, h);
      this.binRect = { x: x0, y: y0, w: tw - 8, h };
      const ty = y0 + 30;
      this.text(x0 + 10, y0 + 6, t('toolbox'), 14, C.dim, { fontStyle: 'bold' });
      const bottom = this.toolButtons(x0, ty, tw - 8, h - 150, 2);
      const help = this.helpOp ? `${t(`op-${this.helpOp}` as TextKey)}: ${t(`help-${this.helpOp}` as TextKey)}` : '';
      const ht = this.text(x0 + 10, bottom + 8, help, 12, C.dim, { wordWrap: { width: tw - 28 } });
      const hint = this.list().length ? t('hintSelected') : t('hintEmpty');
      this.text(x0 + 10, bottom + 8 + ht.height + (help ? 10 : 0), hint, 12, 0x6b7a93, { wordWrap: { width: tw - 28 }, fontStyle: 'italic' });
    }

    // The program.
    const px = x0 + tw;
    const pw = x0 + w - px;
    this.panel(px, y0, pw, h);
    let headY = y0 + 6;
    const tabH = s(this.compact ? 34 : 24);
    const drones = this.programs.length;
    if (drones > 1) {
      for (let d = 0; d < drones; d++) {
        const dw = (pw - 16) / drones;
        const [box] = this.button(`drone-${d}`, px + 8 + d * dw + dw / 2, headY + tabH / 2, dw - 4, tabH, t('droneTab', { n: d + 1 }), () => this.pickDrone(d), {
          primary: d === this.drone,
          size: s(12),
        });
        box.setStrokeStyle(2, DRONE_COLOURS[d]);
      }
      headY += tabH + 6;
    }
    if (this.narrow) {
      // The toolbox opens as a drawer over the map.
      const bw = Math.min(s(150), pw - 16);
      const [box] = this.button(this.drawer ? 'blocks-close' : 'blocks', px + 8 + bw / 2, headY + tabH / 2, bw, tabH, this.drawer ? t('blocksClose') : t('blocksOpen'), () => this.openDrawer(!this.drawer), {
        primary: this.drawer,
        size: s(12),
        enabled: !flying,
      });
      if (m.unlock && !this.drawer) box.setStrokeStyle(2, C.gold);
      // The expected solution sits beside it, once the contract has been done.
      if (this.progress.stars[this.mission] & STAR_DONE) {
        const sw = Math.min(s(120), pw - bw - 28);
        this.button('solution', px + pw - 8 - sw / 2, headY + tabH / 2, sw, tabH, t('solution'), () => this.askSolution(), { size: s(12), enabled: !flying });
      }
      headY += tabH + 6;
    }
    if (commandsFor(this.mission).includes('call')) {
      const rw = Math.min(s(132), (pw - 24) / 2);
      this.button('tab-main', px + 8 + rw / 2, headY + tabH / 2, rw, tabH, t('program'), () => this.pickRoutine(false), { primary: !this.editRoutine, size: s(12) });
      this.button('tab-routine', px + 16 + rw * 1.5, headY + tabH / 2, rw, tabH, t('routine'), () => this.pickRoutine(true), { primary: this.editRoutine, size: s(12) });
      headY += tabH + 6;
    } else if (!this.narrow) {
      this.text(px + 10, headY, t('program'), 14, C.dim, { fontStyle: 'bold' });
      headY += 24;
    }
    const footH = this.compact ? s(40) : 52;
    const rowH = this.compact ? s(40) : 24;
    const listTop = headY + 2;
    const listBottom = y0 + h - footH;
    const all = rows(this.list());
    const fit = Math.max(3, Math.floor((listBottom - listTop) / rowH));
    if (this.selected >= all.length) this.selected = all.length - 1;
    if (this.selected < this.scroll) this.scroll = this.selected;
    if (this.selected >= this.scroll + fit) this.scroll = this.selected - fit + 1;
    this.scroll = Math.max(0, Math.min(this.scroll, Math.max(0, all.length - fit)));
    const scrollW = all.length > fit ? s(this.compact ? 40 : 22) : 0;
    this.listBox = { x: px + 6, y: listTop, w: pw - 12 - scrollW, h: fit * rowH, rowH, indent: this.compact ? s(18) : 14, rows: all.length };
    const grips = this.add.graphics().setDepth(4);
    all.slice(this.scroll, this.scroll + fit).forEach((row, k) => this.drawRow(row, this.scroll + k, px + 6, listTop + k * rowH, pw - 12 - scrollW, rowH, flying, grips));
    if (scrollW) {
      const sh = Math.min(s(60), (fit * rowH) / 2 - 4);
      this.button('scroll-up', px + pw - 6 - scrollW / 2, listTop + sh / 2, scrollW - 4, sh, '▲', () => this.scrollBy(-3), { size: s(11) });
      this.button('scroll-down', px + pw - 6 - scrollW / 2, listTop + fit * rowH - sh / 2, scrollW - 4, sh, '▼', () => this.scrollBy(3), { size: s(11) });
    }
    const size = this.programs.reduce((n, p) => n + programSize(p), 0);
    const fy = y0 + h - footH / 2;
    if (this.compact) {
      const fbw = s(96);
      const fbh = footH - 8;
      this.text(px + 10, fy, t('blocksUsed', { n: size, par: m.par }), s(12), size <= m.par ? C.dim : C.bad).setOrigin(0, 0.5);
      this.button('remove', px + pw - fbw * 1.5 - 14, fy, fbw, fbh, t('remove'), () => this.removeBlock(), { size: s(12), enabled: !flying && this.selected > 0 });
      this.button('clear', px + pw - fbw / 2 - 8, fy, fbw, fbh, t('clear'), () => this.clearProgram(), { size: s(12), enabled: !flying && this.list().length > 0 });
    } else {
      this.text(px + 10, y0 + h - 50, t('blocksUsed', { n: size, par: m.par }), 12, size <= m.par ? C.dim : C.bad);
      this.button('remove', px + 60, y0 + h - 18, 104, 26, t('remove'), () => this.removeBlock(), { size: 12, enabled: !flying && this.selected > 0 });
      this.button('clear', px + 176, y0 + h - 18, 104, 26, t('clear'), () => this.clearProgram(), { size: 12, enabled: !flying && this.list().length > 0 });
    }
    this.runGfx = this.add.graphics().setDepth(5);
    this.drawRunning();
  }

  /** The map with its flight controls, in the rectangle given. */
  private layoutMap(x0: number, y0: number, w: number, h: number, flying: boolean) {
    const m = this.m;
    const s = (n: number) => this.s(n);
    const ctrlH = this.compact ? s(42) : 48;
    const mh = h - ctrlH;
    this.panel(x0, y0, w, mh);
    const v = this.flight?.variant ?? this.variant;
    const sim = this.flight?.sim ?? this.newSim(m.maps[v]);
    this.previewSim = sim;
    const tile = Math.max(4, Math.min(s(40), Math.floor((w - 12) / sim.w), Math.floor((mh - 12) / sim.h)));
    this.mapRect = { x: Math.round(x0 + (w - tile * sim.w) / 2), y: Math.round(y0 + (mh - tile * sim.h) / 2), size: tile };
    this.mapPanel = { x: x0, y: y0, w, h: mh };
    // With the toolbox in a drawer, a program block dropped on the map is removed.
    if (this.narrow) this.binRect = this.mapPanel;
    this.mapGfx = this.add.graphics();
    if (this.bought(m, 'timing')) this.timingLabels(sim, this.mapRect.x, this.mapRect.y, tile);
    this.drawMapNow(0);

    // The flight controls.
    const by = y0 + h - ctrlH / 2 + 2;
    const bh = this.compact ? ctrlH - 6 : 32;
    let sx = x0;
    const lw = this.compact ? s(100) : 120;
    this.button(flying ? 'stop' : 'launch', sx + lw / 2, by, lw, bh, flying ? t('stop') : t('launch'), () => (flying ? this.stopFlight() : this.launch()), { primary: !flying, size: s(14) });
    sx += lw + 8;
    const spw = this.compact ? s(64) : 96;
    this.button('speed', sx + spw / 2, by, spw, bh, this.compact ? `×${this.speed}` : t('speed', { n: this.speed }), () => this.nextSpeed(), { size: s(13) });
    sx += spw + 8;
    if (m.maps.length > 1)
      m.maps.forEach((_, i) => {
        this.button(`map-${i}`, sx + bh / 2, by, bh, bh, `${i + 1}`, () => this.pickVariant(i), { primary: i === v, size: s(13), enabled: !flying });
        sx += bh + 4;
      });
    // The expected solution, once the contract has been done.
    if (!this.narrow && this.progress.stars[this.mission] & STAR_DONE) {
      const sw = Math.min(110, x0 + w - sx - 4);
      this.button('solution', sx + sw / 2, by, sw, bh, t('solution'), () => this.askSolution(), { size: s(13), enabled: !flying });
      sx += sw + 8;
    }
    // On a phone held sideways the status runs along the controls; otherwise it sits over the top of the map.
    if (this.compact && !this.upright) this.statusText = this.text(sx + 8, by, '', s(12), C.dim, { wordWrap: { width: Math.max(80, x0 + w - sx - 16) } }).setOrigin(0, 0.5);
    else this.statusText = this.text(x0 + 8, y0 + 6, '', s(12), C.ink, { backgroundColor: '#0e1420cc', padding: { x: 6, y: 3 }, wordWrap: { width: w - 16 } }).setDepth(6);
    this.updateStatus();
  }

  /** The toolbox's blocks in `cols` columns from (x0, y0), sized to fit `room` tall; returns where they end. */
  private toolButtons(x0: number, y0: number, w: number, room: number, cols: number, depth = 10) {
    const s = (n: number) => this.s(n);
    const ops = commandsFor(this.mission);
    const bw = Math.floor((w - 12) / cols) - 4;
    const lines = Math.ceil(Math.max(ops.length, 1) / cols);
    const bh = Math.max(this.compact ? s(28) : 20, Math.min(this.compact ? s(44) : 28, Math.floor(room / lines) - 3));
    ops.forEach((op, i) => {
      const bx = x0 + 8 + (i % cols) * (bw + 4) + bw / 2;
      const by = y0 + Math.floor(i / cols) * (bh + 3) + bh / 2;
      const [box] = this.button(`tool-${op}`, bx, by, bw, bh, t(`op-${op}` as TextKey), () => this.addBlock(op), {
        fill: GROUP_COLOURS[GROUP[op]],
        size: s(12),
        depth,
        press: (p) => {
          if (this.flight) return ui('refuse');
          this.startDrag(p, { kind: 'tool', op });
        },
      });
      if (op === this.m.unlock) box.setStrokeStyle(2, C.gold);
    });
    return y0 + lines * (bh + 3);
  }

  /** The toolbox as a drawer over the map, on a phone or an upright screen. */
  private drawDrawer() {
    const r = this.mapPanel;
    const s = (n: number) => this.s(n);
    this.add.rectangle(r.x, r.y, r.w, r.h, C.panel, 0.97).setOrigin(0).setStrokeStyle(2, C.accent).setDepth(30).setInteractive();
    this.binRect = r;
    this.text(r.x + 10, r.y + s(8), t('toolbox'), s(14), C.dim, { fontStyle: 'bold' }).setDepth(31);
    this.button('drawer-close', r.x + r.w - s(26), r.y + s(20), s(40), s(32), '✕', () => this.openDrawer(false), { depth: 32, size: s(16) });
    const cols = Math.max(2, Math.min(4, Math.floor((r.w - 12) / s(104))));
    const top = r.y + s(42);
    const bottom = this.toolButtons(r.x, top, r.w, r.h - s(42) - s(48), cols, 31);
    const help = this.helpOp ? `${t(`op-${this.helpOp}` as TextKey)}: ${t(`help-${this.helpOp}` as TextKey)}` : t('hintDrawer');
    this.text(r.x + 10, bottom + s(6), help, s(12), C.dim, { wordWrap: { width: r.w - 20 } }).setDepth(31);
  }

  private drawRow(row: Row, index: number, x: number, y: number, w: number, rowH: number, flying: boolean, grips: Phaser.GameObjects.Graphics) {
    const indent = this.listBox.indent;
    const ix = x + Math.max(0, row.depth - 1) * indent;
    const iw = w - (ix - x);
    const sel = index === this.selected;
    const op = row.kind === 'hat' ? null : row.block.op;
    const fill = op ? GROUP_COLOURS[GROUP[op]] : 0x394660;
    const bg = this.add.rectangle(ix, y + 1, iw, rowH - 2, fill, row.kind === 'block' || row.kind === 'hat' ? 0.9 : 0.5).setOrigin(0).setDepth(2);
    if (sel) bg.setStrokeStyle(2, 0xffffff);
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (flying) return;
      // A block row can be dragged to move it; the others only select.
      if (row.kind === 'block') this.startDrag(p, { kind: 'row', from: index });
      else this.selectRow(index);
    });
    this.buttons[`row-${index}`] = { x: ix + iw / 2, y: y + rowH / 2, w: iw, h: rowH - 2 };
    this.rowSpots.push({ index, rect: { x: ix, y: y + 1, w: iw, h: rowH - 2 } });
    const cy = y + rowH / 2;
    const size = this.s(13);
    if (row.kind === 'hat') {
      this.text(ix + 8, cy, `▶ ${this.editRoutine ? t('routine') : t('start')}`, size, C.ink, { fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(3);
      return;
    }
    if (row.kind === 'else' || row.kind === 'end') {
      this.text(ix + 8, cy, t(row.kind), this.s(12), C.ink, { fontStyle: 'italic' }).setOrigin(0, 0.5).setDepth(3);
      return;
    }
    // The grip: two columns of dots that say the block can be dragged.
    const gs = Math.max(1.3, this.s(1.4));
    for (let gx = 0; gx < 2; gx++) for (let gy = -1; gy <= 1; gy++) grips.fillStyle(0xffffff, 0.55).fillCircle(ix + this.s(6) + gx * gs * 3, cy + gy * gs * 3, gs);
    const b = row.block;
    const label = b.op === 'ifElse' ? t('op-if') : t(`op-${b.op}` as TextKey);
    const lx = ix + this.s(15);
    const lt = this.text(lx, cy, label, size, C.ink, { fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(3);
    // The chips that set the block's values; squeezed together when they don't fit the row.
    const chips: { key: string; label: string; tap: () => void }[] = [];
    const num = NUMBERED[b.op];
    if (num) {
      const n = b.n ?? num.start;
      const word = b.op === 'repeat' ? t('times', { n }) : t('seconds', { n });
      chips.push({ key: 'n', label: word, tap: () => (b.n = n >= num.max ? num.min : n + 1) });
    }
    if (b.op === 'turn') chips.push({ key: 'dir', label: t(b.dir === 'left' ? 'left' : 'right'), tap: () => (b.dir = b.dir === 'left' ? 'right' : 'left') });
    if (b.op === 'signal') chips.push({ key: 'colour', label: t(b.colour === 'blue' ? 'blue' : 'green'), tap: () => (b.colour = b.colour === 'blue' ? 'green' : 'blue') });
    if (ASKING.includes(b.op)) {
      // Every asking block reads the same: [☐ not] [sensor ▾], and [☐ unmarked] on a path sensor once markers are open.
      const sensor = b.sensor ?? 'pathAhead';
      chips.push({ key: 'not', label: `${b.not ? '☑' : '☐'} ${t('not')}`, tap: () => (b.not = !b.not) });
      chips.push({ key: 'sensor', label: `${t(`sen-${sensor}` as TextKey)} ▾`, tap: () => {} });
      if (PATH_SENSORS.includes(sensor) && commandsFor(this.mission).includes('marker'))
        chips.push({ key: 'unmarked', label: `${b.unmarked ? '☑' : '☐'} ${t('unmarked')}`, tap: () => (b.unmarked = !b.unmarked) });
    }
    const widths = chips.map((c) => Math.min(this.s(150), Math.max(this.s(this.compact ? 36 : 22), c.label.length * this.s(7) + this.s(12))));
    let cx = lx + lt.width + 6;
    const room = ix + iw - 4 - cx - chips.length * 4;
    const fit = Math.min(1, room / Math.max(1, widths.reduce((a, w) => a + w, 0)));
    chips.forEach((c, k) => {
      const tw = Math.floor(widths[k] * fit);
      const left = cx;
      const [box] = this.button(`chip-${index}-${c.key}`, cx + tw / 2, cy, tw, rowH - this.s(6), c.label, () => {
        if (flying) return;
        this.selected = index;
        if (c.key === 'sensor') {
          // The sensor is picked from a list under the chip.
          this.pick = this.pick?.row === index ? null : { row: index, x: left, y: y + rowH, w: tw, top: y };
          ui('click');
          this.layout();
          return;
        }
        c.tap();
        ui('click');
        this.changed();
      }, { fill: 0x0e1420, size: this.s(12), depth: 4 });
      box.setStrokeStyle(1, 0xffffff, 0.5);
      cx += tw + 4;
    });
  }

  /** The list of the contract's sensors that opens under a sensor chip. */
  private drawSensorPick() {
    const pick = this.pick;
    const row = pick ? rows(this.list())[pick.row] : null;
    if (!pick || !row || row.kind !== 'block' || !ASKING.includes(row.block.op)) {
      this.pick = null;
      return;
    }
    const b = row.block;
    const offered = this.m.sensors.length ? this.m.sensors : (['pathAhead'] as Sensor[]);
    const close = () => {
      this.pick = null;
      this.layout();
    };
    this.add.rectangle(0, 0, this.W, this.H, 0x000000, 0.25).setOrigin(0).setDepth(40).setInteractive().on('pointerdown', close);
    const w = Math.max(pick.w, this.s(180));
    const h = this.s(this.compact ? 40 : 26);
    const x = Math.min(pick.x, this.W - w - 8);
    // Below the chip, or above it when the list would run off the bottom.
    const y = pick.y + offered.length * h + 8 <= this.H ? pick.y + 2 : Math.max(this.top, pick.top - offered.length * h - 2);
    this.add.rectangle(x - 3, y - 3, w + 6, offered.length * h + 6, C.panel).setOrigin(0).setStrokeStyle(1, C.accent).setDepth(41);
    offered.forEach((sen, k) => {
      this.button(`sensor-${sen}`, x + w / 2, y + k * h + h / 2, w, h - 2, t(`sen-${sen}` as TextKey), () => {
        b.sensor = sen;
        if (!PATH_SENSORS.includes(sen)) delete b.unmarked;
        this.pick = null;
        ui('click');
        this.changed();
      }, { primary: sen === (b.sensor ?? 'pathAhead'), depth: 42, size: this.s(12) });
    });
  }

  /** Outlines the block the shown drone is running, in flight. */
  private drawRunning() {
    const g = this.runGfx;
    if (!g) return;
    g.clear();
    const f = this.flight;
    const d = f?.sim.drones[this.drone];
    if (!f || !d?.current || f.sim.result) return;
    // The sim runs a copy of the program, laid out in the same rows.
    const p = f.sim.setup.programs[this.drone];
    const index = rows(this.editRoutine ? p.routine : p.main).findIndex((r) => r.kind === 'block' && r.block === d.current);
    const spot = this.rowSpots.find((r) => r.index === index);
    if (spot) g.lineStyle(3, C.gold).strokeRect(spot.rect.x - 1, spot.rect.y - 1, spot.rect.w + 2, spot.rect.h + 2);
  }

  private selectRow(index: number) {
    if (this.flight) return;
    this.selected = index;
    ui('click');
    this.layout();
  }

  private addBlock(op: Op) {
    if (this.flight) return ui('refuse');
    this.helpOp = op;
    const list = this.list();
    if (this.programs.reduce((n, p) => n + programSize(p), 0) >= MAX_BLOCKS) {
      ui('refuse');
      return this.layout();
    }
    this.selected = insert(list, this.selected, op, this.m.sensors);
    SFX('place');
    this.changed();
  }

  private removeBlock() {
    if (this.flight || this.selected <= 0) return ui('refuse');
    this.selected = remove(this.list(), this.selected);
    SFX('unplace');
    this.changed();
  }

  private clearProgram() {
    this.list().length = 0;
    this.selected = 0;
    SFX('unplace');
    this.changed();
  }

  private scrollBy(n: number) {
    const fit = Math.round(this.listBox.h / this.listBox.rowH);
    this.scroll = Phaser.Math.Clamp(this.scroll + n, 0, Math.max(0, rows(this.list()).length - fit));
    // Keep the selection on screen so the layout doesn't scroll back to it.
    this.selected = Phaser.Math.Clamp(this.selected, this.scroll, this.scroll + fit - 1);
    this.layout();
  }

  private openDrawer(open: boolean) {
    this.drawer = open;
    ui('click');
    this.layout();
  }

  private pickDrone(d: number) {
    this.drone = d;
    this.selected = rows(this.list()).length - 1;
    this.scroll = 0;
    this.layout();
  }

  private pickRoutine(on: boolean) {
    if (this.flight) return;
    this.editRoutine = on;
    this.selected = rows(this.list()).length - 1;
    this.scroll = 0;
    this.layout();
  }

  private pickVariant(i: number) {
    this.variant = i;
    this.layout();
  }

  private nextSpeed() {
    this.speed = SPEEDS[(SPEEDS.indexOf(this.speed) + 1) % SPEEDS.length];
    this.layout();
  }

  private drawMapNow(frac: number) {
    const g = this.mapGfx;
    const sim = this.previewSim;
    if (!g || !sim) return;
    const m = this.m;
    const v = this.flight?.variant ?? this.variant;
    g.clear();
    drawMap(g, {
      sim,
      ...this.mapRect,
      visible: (x, y) => this.knows(m, v, x, y, sim),
      showChargers: (x, y) => this.chargersShown(m, v, x, y),
      frac,
      live: !!this.flight,
      reduceMotion: settings.reduceMotion,
    });
  }

  private updateStatus() {
    if (!this.statusText) return;
    const f = this.flight;
    const m = this.m;
    if (!f) {
      this.statusText.setText('');
      return;
    }
    const parts = [t('flying')];
    const cur = f.sim.drones[this.drone]?.current;
    if (cur && !f.sim.result) parts[0] = t('running', { block: t(`op-${cur.op === 'ifElse' ? 'if' : cur.op}` as TextKey) });
    if (m.maps.length > 1) parts.push(t('mapOf', { n: f.variant + 1, total: m.maps.length }));
    parts.push(t('seen', { n: f.sim.seen, limit: f.sim.setup.seenLimit }));
    if (m.battery) parts.push(t('battery', { n: Math.max(0, Math.round(Math.min(...f.sim.drones.map((d) => d.battery)))) }));
    parts.push(t('time', { n: Math.floor(f.sim.tick / TICKS_PER_SECOND) }));
    this.statusText.setText(parts.join(' · '));
  }

  // ---- flying ------------------------------------------------------------------------------------

  private launch() {
    if (!this.programs.some((p) => p.main.length)) {
      ui('refuse');
      return;
    }
    SFX('launch');
    playMusic(SONG, 'battle');
    this.progress.flights++;
    this.save();
    this.drawer = false;
    this.startVariant(0, []);
  }

  private startVariant(v: number, outcomes: Outcome[]) {
    this.flight = { variant: v, sim: this.newSim(this.m.maps[v]), acc: 0, outcomes, done: false };
    this.result = null;
    this.see();
    this.layout();
  }

  private stopFlight() {
    this.flight = null;
    this.result = null;
    playMusic(SONG, 'calm');
    this.layout();
  }

  /** Marks the tiles around each drone as explored: one tile round it, two with the lamp on. */
  private see() {
    const f = this.flight;
    if (!f) return;
    const set = this.explored[f.variant];
    for (const d of f.sim.drones) {
      const r = d.lamp || !this.m.dark ? 2 : 1;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) set.add(`${d.x + dx},${d.y + dy}`);
    }
  }

  update(time: number, delta: number) {
    this.autoScroll(time);
    const f = this.flight;
    if (this.screen !== 'program' || !f) return;
    if (f.nextIn !== undefined && (f.nextIn -= delta) <= 0) return this.startVariant(f.variant + 1, f.outcomes);
    if (f.done) return;
    f.acc += Math.min(delta, 250) * this.speed;
    let steps = 0;
    while (f.acc >= TICK_MS && !f.sim.result && steps++ < 16) {
      f.acc -= TICK_MS;
      f.sim.events = [];
      f.sim.step();
      this.see();
      for (const e of f.sim.events) this.onEvent(e);
    }
    if (f.sim.result) {
      f.done = true;
      this.drawMapNow(0);
      this.updateStatus();
      this.endVariant();
      return;
    }
    this.drawMapNow(Math.min(1, f.acc / TICK_MS));
    this.drawRunning();
    this.updateStatus();
  }

  /** Scrolls the program while a block is held near its top or bottom edge. */
  private autoScroll(time: number) {
    const d = this.drag;
    if (!d?.moved || (d.kind !== 'tool' && d.kind !== 'row') || this.screen !== 'program' || time < this.autoScrollAt) return;
    const b = this.listBox;
    if (d.x < b.x || d.x > b.x + b.w) return;
    const edge = b.rowH * 0.6;
    const dir = d.y < b.y + edge ? -1 : d.y > b.y + b.h - edge ? 1 : 0;
    if (!dir) return;
    const fit = Math.round(b.h / b.rowH);
    const next = Phaser.Math.Clamp(this.scroll + dir, 0, Math.max(0, b.rows - fit));
    if (next === this.scroll) return;
    this.autoScrollAt = time + 160;
    this.scroll = next;
    // Keep the selection on screen so the layout doesn't scroll back to it.
    this.selected = Phaser.Math.Clamp(this.selected, next, next + fit - 1);
    this.layout();
  }

  private onEvent(e: SimEvent) {
    switch (e.kind) {
      case 'photo':
        SFX('photo');
        award(trophies, 'firstPhoto');
        break;
      case 'miss':
      case 'bump':
      case 'spotted':
      case 'crash':
      case 'signal':
      case 'marker':
      case 'lift':
      case 'home':
      case 'lamp':
      case 'charged':
      case 'dog':
        SFX(e.kind);
        if (e.kind === 'spotted' && !settings.reduceMotion) this.cameras.main.flash(120, 255, 200, 120);
        break;
    }
  }

  private endVariant() {
    const f = this.flight!;
    const sim = f.sim;
    const m = this.m;
    if (sim.result !== 'won') {
      playSting(SONG, 'lose');
      this.result = { won: false, why: sim.result!, variant: f.variant };
      this.showResult();
      return;
    }
    const outcome: Outcome = {
      won: true,
      blocks: this.programs.reduce((n, p) => n + programSize(p), 0),
      seen: sim.seen,
      battery: Math.min(...sim.drones.map((d) => d.battery)),
      seconds: sim.tick / TICKS_PER_SECOND,
    };
    const outcomes = [...f.outcomes, outcome];
    if (f.variant + 1 < m.maps.length) {
      f.outcomes = outcomes;
      f.nextIn = 700;
      return;
    }
    // Every map flown: the worst of each measure counts.
    const total: Outcome = {
      won: true,
      blocks: outcome.blocks,
      seen: Math.max(...outcomes.map((o) => o.seen)),
      battery: Math.min(...outcomes.map((o) => o.battery)),
      seconds: Math.max(...outcomes.map((o) => o.seconds)),
    };
    this.payOut(total, f.variant);
  }

  private payOut(o: Outcome, variant: number) {
    const m = this.m;
    const i = this.mission;
    const stars = starsFor(m, o);
    const bits = STAR_DONE | (stars.blocks ? STAR_BLOCKS : 0) | (stars.quality ? STAR_QUALITY : 0);
    const pay = payFor(m, stars, o.blocks);
    // Once its expected solution was shown, a contract pays nothing more.
    const peeked = this.progress.peeked.includes(m.id);
    const paid = peeked ? 0 : Math.max(0, pay - this.progress.best[i]);
    if (!peeked) this.progress.best[i] = Math.max(this.progress.best[i], pay);
    this.progress.stars[i] |= bits;
    this.progress.credits += paid;
    this.progress.earned += paid;
    this.save();
    playSting(SONG, 'win');
    if (paid) ui('coin');
    this.result = { won: true, variant, stars, outcome: o, paid };
    this.trophies(m, o);
    this.layout();
  }

  private trophies(m: Mission, o: Outcome) {
    const p = this.progress;
    award(trophies, 'firstFlight');
    if (m.tags.includes('stealth') && o.seen === 0) award(trophies, 'ghost');
    if (p.stars.filter((b) => b & STAR_BLOCKS).length >= TIDY) award(trophies, 'tidy');
    if (m.battery && o.battery >= 50) award(trophies, 'thrifty');
    if ((m.drones ?? 1) >= 4) award(trophies, 'team');
    if (m.id === 'deepDucts') award(trophies, 'mazeRunner');
    if (p.earned >= RICH) award(trophies, 'rich');
    if (p.stars.every((b) => b & STAR_DONE)) award(trophies, 'allContracts');
    if (p.stars.every((b) => b === 7)) award(trophies, 'allStars');
  }

  /** The next contract on the main road after this one (after the one a side contract hangs off). */
  private nextMain() {
    const k = MAIN.indexOf(mainOf(this.mission));
    return k + 1 < MAIN.length ? MAIN[k + 1] : -1;
  }

  private showResult() {
    const r = this.result;
    if (!r) return;
    const m = this.m;
    const s = (n: number) => this.s(n);
    const w = Math.min(this.W - 40, s(420));
    const under = r.won ? underPar(m, r.outcome!.blocks) : 0;
    const h = s(r.won ? (under ? 274 : 250) : 180);
    const x = this.W / 2;
    const y = this.H / 2;
    const depth = 40;
    this.add.rectangle(0, 0, this.W, this.H, 0x000000, 0.5).setOrigin(0).setDepth(depth).setInteractive();
    this.add.rectangle(x, y, w, h, C.panel).setStrokeStyle(2, r.won ? C.accent : C.bad).setDepth(depth);
    let ty = y - h / 2 + s(18);
    this.text(x, ty, r.won ? t('wonTitle') : t('failTitle'), s(22), r.won ? C.accent : C.bad, { fontStyle: 'bold' }).setOrigin(0.5, 0).setDepth(depth + 1);
    ty += s(36);
    const bh = s(34);
    if (!r.won) {
      const why = this.text(x, ty, t(`fail-${r.why}` as TextKey) + (m.maps.length > 1 ? ` ${t('failMap', { n: r.variant + 1 })}` : ''), s(15), C.ink, {
        wordWrap: { width: w - 40 },
        align: 'center',
      });
      why.setOrigin(0.5, 0).setDepth(depth + 1);
      this.button('result-retry', x, y + h / 2 - bh / 2 - s(12), s(220), bh, t('retry'), () => this.retry(), { primary: true, depth: depth + 2 });
      return;
    }
    const st = r.stars!;
    const o = r.outcome!;
    const lines: [boolean, string][] = [
      [st.done, t('star-done')],
      [st.blocks, t('star-blocks', { n: o.blocks, par: m.par })],
      [
        st.quality,
        m.quality === 'unseen'
          ? t('star-quality-unseen')
          : m.quality === 'battery'
            ? t('star-quality-battery', { n: Math.round(o.battery) })
            : t('star-quality-time', { n: formatNumber(o.seconds) }),
      ],
    ];
    for (const [ok, line] of lines) {
      this.text(x - w / 2 + s(40), ty, `${ok ? '★' : '☆'}  ${line}`, s(15), ok ? C.gold : C.dim).setDepth(depth + 1);
      ty += s(24);
    }
    if (under) {
      this.text(x - w / 2 + s(40), ty, `✦  ${t('underParDone', { n: under })}`, s(15), C.gold).setDepth(depth + 1);
      ty += s(24);
    }
    ty += s(6);
    const paidLine = r.paid
      ? t('earned', { n: r.paid })
      : this.progress.peeked.includes(m.id)
        ? t('earnedPeeked')
        : t('earnedNone', { n: this.progress.best[this.mission] });
    this.text(x, ty, paidLine, s(15), C.ink, { fontStyle: 'bold', wordWrap: { width: w - 40 }, align: 'center' }).setOrigin(0.5, 0).setDepth(depth + 1);
    const by = y + h / 2 - bh / 2 - s(12);
    const bw = Math.min(s(120), (w - 60) / 3);
    const next = this.nextMain();
    this.button('result-retry', x - bw - 20, by, bw, bh, t('retry'), () => this.retry(), { depth: depth + 2, size: s(12) });
    this.button('result-contracts', x, by, bw, bh, t('toContracts'), () => this.toMap(), { depth: depth + 2, size: s(13) });
    if (next >= 0)
      this.button('result-next', x + bw + 20, by, bw, bh, t('next'), () => {
        this.mission = next;
        this.toMap(true);
      }, { primary: true, depth: depth + 2, size: s(13) });
  }

  /** Shows the expected solution: at once if it was shown before, otherwise after a warning that it ends the pay. */
  private askSolution() {
    if (this.progress.peeked.includes(this.m.id)) return this.showSolution();
    this.asking = true;
    this.layout();
  }

  private drawSolutionAsk() {
    const s = (n: number) => this.s(n);
    const w = Math.min(this.W - 40, s(420));
    const h = s(165);
    const x = this.W / 2;
    const y = this.H / 2;
    const depth = 40;
    const close = () => {
      this.asking = false;
      this.layout();
    };
    this.add.rectangle(0, 0, this.W, this.H, 0x000000, 0.5).setOrigin(0).setDepth(depth).setInteractive().on('pointerdown', close);
    this.add.rectangle(x, y, w, h, C.panel).setStrokeStyle(2, C.gold).setDepth(depth).setInteractive();
    this.text(x, y - h / 2 + s(18), t('solutionAsk'), s(19), C.gold, { fontStyle: 'bold' }).setOrigin(0.5, 0).setDepth(depth + 1);
    this.text(x, y - h / 2 + s(54), t('solutionWarn'), s(14), C.ink, { wordWrap: { width: w - 40 }, align: 'center' }).setOrigin(0.5, 0).setDepth(depth + 1);
    const bh = s(34);
    const bw = Math.min(s(150), (w - 60) / 2);
    const by = y + h / 2 - bh / 2 - s(12);
    this.button('solution-no', x - bw / 2 - 10, by, bw, bh, t('cancel'), close, { depth: depth + 2, size: s(13) });
    this.button('solution-yes', x + bw / 2 + 10, by, bw, bh, t('solutionShow'), () => {
      this.progress.peeked.push(this.m.id);
      this.showSolution();
    }, { primary: true, depth: depth + 2, size: s(13) });
  }

  /** Puts the expected solution in the editor in place of the programs. */
  private showSolution() {
    this.asking = false;
    this.programs = solutionOf(this.m).map(cloneProgram);
    this.drone = 0;
    this.editRoutine = false;
    this.selected = 0;
    this.scroll = 0;
    ui('click');
    this.changed();
  }

  private retry() {
    this.stopFlight();
  }

  /** Back to the city map, scrolled to the picked contract; `brief` opens its briefing on a phone too. */
  private toMap(brief = false) {
    this.briefingOpen = !this.narrow || brief;
    this.mapScroll = -1;
    this.showContracts();
  }
}
