import Phaser from 'phaser';
import { viewSize } from '../../../../shared/scaling';
import { byDifficulty, settings } from '../../../../shared/settings';
import { award } from '../../../../shared/trophies';
import { playMusic, playSting, ui } from '../../../../shared/audio';
import { formatNumber } from '../../../../shared/i18n';
import { t, type TextKey } from '../i18n';
import { trophies } from '../trophies';
import { SFX, SONG } from '../audio';
import { MISSIONS, basePay, BLOCKS_SHARE, commandsFor, payFor, QUALITY_SHARE, starsFor, type Mission, type Outcome } from '../game/missions';
import { type Program, ASKING, cloneProgram, emptyProgram, GROUP, NUMBERED, programSize, type Op, type Sensor } from '../game/program';
import { MAX_TICKS, Sim, TICK_MS, TICKS_PER_SECOND, type SimEvent } from '../game/sim';
import { insert, remove, rows, type Row } from '../game/editor';
import { isOpen, loadProgress, saveProgress, starCount, STAR_BLOCKS, STAR_DONE, STAR_QUALITY, type Progress } from '../game/save';
import { C, drawMap, GROUP_COLOURS, DRONE_COLOURS, hex } from './art';

const FONT = '"Trebuchet MS", Verdana, sans-serif';
const TOP = 44;
const ROW_H = 24;
const SPEEDS = [1, 2, 4];
/** Contracts finished within par that earn the Tidy code trophy. */
const TIDY = 10;
const RICH = 5000;

type Spot = { x: number; y: number; w: number; h: number };
type Screen = 'contracts' | 'program';

interface Flight {
  variant: number;
  sim: Sim;
  /** Game time gathered towards the next tick. */
  acc: number;
  outcomes: Outcome[];
  /** Tiles each drone has seen on this map. */
  done: boolean;
}

interface ResultBox {
  won: boolean;
  why?: string;
  variant: number;
  stars?: { done: boolean; blocks: boolean; quality: boolean };
  outcome?: Outcome;
  paid?: number;
}

export class GameScene extends Phaser.Scene {
  private W = 960;
  private H = 540;
  screen: Screen = 'contracts';
  /** Every button on screen by id, its middle and size in view pixels; read by the playthrough. */
  buttons: Record<string, Spot> = {};
  progress: Progress = loadProgress();
  /** The contract picked on the contracts screen and planned on the program screen. */
  mission = 0;
  /** The programs being edited, one per drone. */
  programs: Program[] = [emptyProgram()];
  drone = 0;
  editRoutine = false;
  /** The highlighted row of the program; new blocks go in under it. */
  selected = 0;
  private scroll = 0;
  /** The map shown on the program screen while not flying. */
  variant = 0;
  speed = 1;
  flight: Flight | null = null;
  result: ResultBox | null = null;
  /** The tool tapped last, whose help shows under the toolbox. */
  private helpOp: Op | null = null;
  /** Tiles explored by flights on each map of the contract, as `x,y`. */
  private explored: Set<string>[] = [];
  private mapGfx?: Phaser.GameObjects.Graphics;
  private mapRect = { x: 0, y: 0, size: 16 };
  private statusText?: Phaser.GameObjects.Text;
  private previewSim?: Sim;

  constructor() {
    super('Game');
  }

  create() {
    ({ width: this.W, height: this.H } = viewSize(this));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.screen === 'program') this.showContracts();
    });
    const next = MISSIONS.findIndex((_, i) => isOpen(this.progress, i) && !(this.progress.stars[i] & STAR_DONE));
    this.mission = next < 0 ? 0 : next;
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

  private clear() {
    this.tweens.killAll();
    this.time.removeAllEvents();
    for (const obj of this.children.list.slice()) obj.destroy();
    this.buttons = {};
    this.mapGfx = this.statusText = undefined;
  }

  private text(x: number, y: number, s: string, size: number, colour = C.ink, opts: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}) {
    return this.add.text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color: hex(colour), ...opts });
  }

  private button(id: string, x: number, y: number, w: number, h: number, label: string, onTap: () => void, opts: { primary?: boolean; fill?: number; depth?: number; size?: number; enabled?: boolean } = {}) {
    const enabled = opts.enabled ?? true;
    const fill = opts.fill ?? (opts.primary ? C.buttonHi : C.button);
    const depth = opts.depth ?? 10;
    const box = this.add.rectangle(x, y, w, h, fill, enabled ? 1 : 0.45).setStrokeStyle(opts.primary ? 2 : 1, opts.primary ? C.accent : C.panelEdge).setDepth(depth);
    const txt = this.text(x, y, label, opts.size ?? Math.min(15, h * 0.5), enabled ? C.ink : C.dim, { fontStyle: 'bold' }).setOrigin(0.5).setDepth(depth + 1);
    if (txt.width > w - 8) txt.setScale((w - 8) / txt.width);
    box.setInteractive({ useHandCursor: true });
    box.on('pointerdown', () => {
      if (!enabled) return ui('refuse');
      onTap();
    });
    this.buttons[id] = { x, y, w, h };
    return [box, txt] as const;
  }

  private panel(x: number, y: number, w: number, h: number, depth = 0) {
    return this.add.rectangle(x, y, w, h, C.panel).setOrigin(0).setStrokeStyle(1, C.panelEdge).setDepth(depth);
  }

  private topBar(title: string, back = false) {
    this.add.rectangle(0, 0, this.W, TOP, 0x111827).setOrigin(0);
    if (back) this.button('back', 54, TOP / 2, 92, 28, t('back'), () => this.showContracts());
    this.text(back ? 112 : 16, TOP / 2, title, 20, C.ink, { fontStyle: 'bold' }).setOrigin(0, 0.5);
    // The corner buttons sit top right, so the credits stay left of them.
    this.text(this.W - 130, TOP / 2, t('credits', { n: formatNumber(this.progress.credits) }), 16, C.gold, { fontStyle: 'bold' }).setOrigin(1, 0.5);
  }

  private save() {
    saveProgress(this.progress);
  }

  private missionName(i: number) {
    return t(`m-${MISSIONS[i].id}` as TextKey);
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

  // ---- the contracts ---------------------------------------------------------------------------

  showContracts() {
    this.clear();
    this.screen = 'contracts';
    this.flight = null;
    this.result = null;
    playMusic(SONG, 'calm');
    this.add.rectangle(0, 0, this.W, this.H, C.bg).setOrigin(0);
    this.topBar(t('contracts'));
    const listW = 320;
    const rowH = Math.min(26, Math.floor((this.H - TOP - 12) / MISSIONS.length));
    MISSIONS.forEach((m, i) => {
      const y = TOP + 6 + i * rowH;
      const open = isOpen(this.progress, i);
      const picked = i === this.mission;
      const box = this.add.rectangle(12, y, listW, rowH - 2, picked ? C.buttonHi : C.panel).setOrigin(0).setStrokeStyle(1, picked ? C.accent : C.panelEdge);
      box.setInteractive({ useHandCursor: true });
      box.on('pointerdown', () => {
        if (!open) return ui('refuse');
        ui('click');
        this.mission = i;
        this.showContracts();
      });
      this.buttons[`mission-${i}`] = { x: 12 + listW / 2, y: y + (rowH - 2) / 2, w: listW, h: rowH - 2 };
      const size = Math.min(14, rowH * 0.58);
      this.text(20, y + (rowH - 2) / 2, `${i + 1}`, size, C.dim).setOrigin(0, 0.5);
      this.text(46, y + (rowH - 2) / 2, open ? this.missionName(i) : '· · ·', size, open ? C.ink : C.dim).setOrigin(0, 0.5);
      const bits = this.progress.stars[i];
      const stars = [STAR_DONE, STAR_BLOCKS, STAR_QUALITY].map((b) => (bits & b ? '★' : '☆')).join('');
      if (open) this.text(12 + listW - 8, y + (rowH - 2) / 2, stars, size, bits ? C.gold : C.dim).setOrigin(1, 0.5);
      if (m.unlock && open && !(bits & STAR_DONE)) this.add.circle(36, y + (rowH - 2) / 2, 3, C.accent);
    });
    this.briefing(12 + listW + 16);
  }

  private briefing(x0: number) {
    const m = this.m;
    const i = this.mission;
    const w = this.W - x0 - 16;
    this.panel(x0, TOP + 6, w, this.H - TOP - 12);
    const x = x0 + 14;
    let y = TOP + 16;
    this.text(x, y, t('missionNo', { n: i + 1 }), 13, C.dim);
    y += 18;
    this.text(x, y, this.missionName(i), 22, C.ink, { fontStyle: 'bold' });
    y += 32;
    const story = this.text(x, y, t(`s-${m.id}` as TextKey), 14, C.ink, { wordWrap: { width: w - 28 } });
    y += story.height + 10;
    if (m.unlock) {
      this.text(x, y, t('newCommand', { name: t(`op-${m.unlock}` as TextKey) }), 15, C.accent, { fontStyle: 'bold' });
      y += 20;
      const help = this.text(x, y, t(`help-${m.unlock}` as TextKey), 13, C.dim, { wordWrap: { width: w - 28 } });
      y += help.height + 8;
    } else {
      this.text(x, y, t('noNewCommand'), 14, C.accent, { fontStyle: 'bold' });
      y += 24;
    }
    const tags = [t(`goal-${m.goal}` as TextKey), t('drones', { n: m.drones ?? 1 }), ...m.tags.map((g) => t(`tag-${g}` as TextKey))];
    if (m.maps.length > 1) tags.push(t('variants', { n: m.maps.length }));
    const goal = this.text(x, y, tags.join(' · '), 13, C.ink, { wordWrap: { width: w - 28 } });
    y += goal.height + 10;

    // The plan on the left, the pay and intel on the right.
    const colW = Math.floor((w - 42) / 2);
    const previewH = this.H - y - 64;
    this.previewSim = this.newSim(m.maps[0]);
    const sim = this.previewSim;
    const size = Math.max(4, Math.min(28, Math.floor(colW / sim.w), Math.floor(previewH / sim.h)));
    const g = this.add.graphics();
    drawMap(g, {
      sim,
      x,
      y,
      size,
      visible: (tx, ty) => this.knows(m, 0, tx, ty, sim),
      showChargers: (tx, ty) => this.chargersShown(m, 0, tx, ty),
      frac: 0,
      live: false,
      reduceMotion: true,
    });
    if (this.bought(m, 'timing')) this.timingLabels(sim, x, y, size);

    const rx = x + colW + 14;
    let ry = y;
    const base = basePay(m);
    this.text(rx, ry, t('pay'), 15, C.gold, { fontStyle: 'bold' });
    ry += 22;
    const lines = [
      t('payBase', { n: base }),
      t('payBlocks', { par: m.par, n: Math.round(base * BLOCKS_SHARE) }),
      t(`payQuality-${m.quality}` as TextKey, { par: m.qualityPar ?? 0, n: Math.round(base * QUALITY_SHARE) }),
    ];
    for (const l of lines) {
      const tx = this.text(rx, ry, l, 13, C.ink, { wordWrap: { width: colW } });
      ry += tx.height + 3;
    }
    if (this.progress.best[i]) {
      const tx = this.text(rx, ry, t('bestPay', { n: this.progress.best[i] }), 12, C.dim, { wordWrap: { width: colW } });
      ry += tx.height + 3;
    }
    ry += 8;
    this.text(rx, ry, t('intel'), 15, C.gold, { fontStyle: 'bold' });
    ry += 22;
    const free = this.text(rx, ry, t('freeIntel'), 13, C.dim, { wordWrap: { width: colW } });
    ry += free.height + 6;
    for (const intel of m.intel) {
      const name =
        intel.kind === 'area' ? t('intelArea', { room: t(`room-${intel.room}` as TextKey) }) : intel.kind === 'timing' ? t('intelTiming') : t('intelChargers');
      const tx = this.text(rx, ry + 13, name, 13, C.ink, { wordWrap: { width: colW - 110 } }).setOrigin(0, 0.5);
      const has = this.bought(m, intel.id);
      this.button(`buy-${intel.id}`, rx + colW - 50, ry + 13, 100, 24, has ? t('bought') : t('buy', { n: intel.price }), () => this.buy(intel.id), {
        enabled: !has && this.progress.credits >= intel.price,
        size: 12,
      });
      ry += Math.max(28, tx.height + 6);
    }
    this.button('plan', x0 + w - 120, this.H - 34, 210, 34, t('plan'), () => this.showProgram(), { primary: true });
  }

  private timingLabels(sim: Sim, x: number, y: number, size: number) {
    if (size < 14) return;
    for (let ty = 0; ty < sim.h; ty++)
      for (let tx = 0; tx < sim.w; tx++) {
        const c = sim.cycleAt(tx, ty);
        const cam = sim.at(tx, ty) === 'K';
        if (!c && !cam) continue;
        const label = c ? `${c.on / TICKS_PER_SECOND}/${c.off / TICKS_PER_SECOND}` : '';
        if (label) this.text(x + tx * size + size / 2, y + ty * size + size - 2, label, 9, C.ink, { backgroundColor: '#000a' }).setOrigin(0.5, 1).setDepth(3);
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
    this.explored = m.maps.map(() => new Set<string>());
    this.helpOp = m.unlock ?? null;
    this.flight = null;
    this.result = null;
    playMusic(SONG, 'calm');
    this.layout();
  }

  /** The list of blocks being edited: the drone's main program or its routine. */
  private list() {
    const p = this.programs[this.drone];
    return this.editRoutine ? p.routine : p.main;
  }

  private changed() {
    this.progress.programs[this.m.id] = this.programs.map(cloneProgram);
    this.save();
    this.layout();
  }

  private layout() {
    this.clear();
    this.screen = 'program';
    const m = this.m;
    this.add.rectangle(0, 0, this.W, this.H, C.bg).setOrigin(0);
    this.topBar(`${this.mission + 1}. ${this.missionName(this.mission)}`, true);
    const flying = !!this.flight;

    // The toolbox.
    const tx = 8;
    const tw = 204;
    this.panel(tx, TOP + 4, tw, this.H - TOP - 12);
    this.text(tx + 10, TOP + 10, t('toolbox'), 14, C.dim, { fontStyle: 'bold' });
    const ops = commandsFor(this.mission);
    const bw = 96;
    const bh = Math.min(28, Math.floor((this.H - TOP - 160) / Math.ceil(Math.max(ops.length, 1) / 2)));
    ops.forEach((op, i) => {
      const bx = tx + 8 + (i % 2) * (bw + 4) + bw / 2;
      const by = TOP + 34 + Math.floor(i / 2) * (bh + 3) + bh / 2;
      const [box] = this.button(`tool-${op}`, bx, by, bw, bh, t(`op-${op}` as TextKey), () => this.addBlock(op), {
        fill: GROUP_COLOURS[GROUP[op]],
        size: 12,
      });
      if (op === m.unlock) box.setStrokeStyle(2, C.gold);
    });
    const helpY = TOP + 34 + Math.ceil(ops.length / 2) * (bh + 3) + 8;
    const help = this.helpOp ? `${t(`op-${this.helpOp}` as TextKey)}: ${t(`help-${this.helpOp}` as TextKey)}` : t('hintEmpty');
    this.text(tx + 10, helpY, help, 12, C.dim, { wordWrap: { width: tw - 20 } });

    // The program.
    const px = tx + tw + 8;
    const pw = 288;
    this.panel(px, TOP + 4, pw, this.H - TOP - 12);
    let headY = TOP + 10;
    const drones = this.programs.length;
    if (drones > 1)
      for (let d = 0; d < drones; d++) {
        const w = (pw - 16) / drones;
        const [box] = this.button(`drone-${d}`, px + 8 + d * w + w / 2, headY + 12, w - 4, 24, t('droneTab', { n: d + 1 }), () => this.pickDrone(d), {
          primary: d === this.drone,
          size: 12,
        });
        box.setStrokeStyle(2, DRONE_COLOURS[d]);
      }
    if (drones > 1) headY += 30;
    if (ops.includes('call')) {
      this.button('tab-main', px + 8 + 66, headY + 12, 132, 24, t('program'), () => this.pickRoutine(false), { primary: !this.editRoutine, size: 12 });
      this.button('tab-routine', px + 8 + 206, headY + 12, 132, 24, t('routine'), () => this.pickRoutine(true), { primary: this.editRoutine, size: 12 });
      headY += 30;
    } else {
      this.text(px + 10, headY, t('program'), 14, C.dim, { fontStyle: 'bold' });
      headY += 24;
    }
    const listTop = headY + 4;
    const listBottom = this.H - 56;
    const all = rows(this.list());
    const fit = Math.max(3, Math.floor((listBottom - listTop) / ROW_H));
    if (this.selected >= all.length) this.selected = all.length - 1;
    if (this.selected < this.scroll) this.scroll = this.selected;
    if (this.selected >= this.scroll + fit) this.scroll = this.selected - fit + 1;
    this.scroll = Math.max(0, Math.min(this.scroll, Math.max(0, all.length - fit)));
    all.slice(this.scroll, this.scroll + fit).forEach((row, k) => this.drawRow(row, this.scroll + k, px + 6, listTop + k * ROW_H, pw - 30, flying));
    if (all.length > fit) {
      this.button('scroll-up', px + pw - 12, listTop + 12, 18, 22, '▲', () => this.scrollBy(-3), { size: 10 });
      this.button('scroll-down', px + pw - 12, listBottom - 12, 18, 22, '▼', () => this.scrollBy(3), { size: 10 });
    }
    const size = this.programs.reduce((n, p) => n + programSize(p), 0);
    this.text(px + 10, this.H - 54, t('blocksUsed', { n: size, par: m.par }), 12, size <= m.par ? C.dim : C.bad);
    this.button('remove', px + 60, this.H - 22, 104, 26, t('remove'), () => this.removeBlock(), { size: 12, enabled: !flying && this.selected > 0 });
    this.button('clear', px + 176, this.H - 22, 104, 26, t('clear'), () => this.clearProgram(), { size: 12, enabled: !flying && this.list().length > 0 });

    // The map.
    const mx = px + pw + 8;
    const mw = this.W - mx - 8;
    const mh = this.H - TOP - 60;
    this.panel(mx, TOP + 4, mw, mh);
    const v = this.flight?.variant ?? this.variant;
    const sim = this.flight?.sim ?? this.newSim(m.maps[v]);
    this.previewSim = sim;
    const tile = Math.max(4, Math.min(40, Math.floor((mw - 12) / sim.w), Math.floor((mh - 12) / sim.h)));
    this.mapRect = { x: Math.round(mx + (mw - tile * sim.w) / 2), y: Math.round(TOP + 4 + (mh - tile * sim.h) / 2), size: tile };
    this.mapGfx = this.add.graphics();
    if (this.bought(m, 'timing')) this.timingLabels(sim, this.mapRect.x, this.mapRect.y, tile);
    this.drawMapNow(0);

    // The flight controls.
    const by = this.H - 30;
    this.button(flying ? 'stop' : 'launch', mx + 66, by, 120, 32, flying ? t('stop') : t('launch'), () => (flying ? this.stopFlight() : this.launch()), { primary: !flying });
    this.button('speed', mx + 66 + 128, by, 110, 32, t('speed', { n: this.speed }), () => this.nextSpeed(), { size: 13 });
    let sx = mx + 66 + 128 + 66;
    if (m.maps.length > 1)
      m.maps.forEach((_, i) => {
        this.button(`map-${i}`, sx + 18, by, 32, 32, `${i + 1}`, () => this.pickVariant(i), { primary: i === v, size: 13, enabled: !flying });
        sx += 36;
      });
    this.statusText = this.text(sx + 8, by, '', 12, C.dim, { wordWrap: { width: Math.max(80, this.W - sx - 20) } }).setOrigin(0, 0.5);
    this.updateStatus();
    if (this.result) this.showResult();
  }

  private drawRow(row: Row, index: number, x: number, y: number, w: number, flying: boolean) {
    const depth = row.depth;
    const ix = x + depth * 14;
    const iw = w - depth * 14;
    const sel = index === this.selected;
    const op = row.kind === 'hat' ? null : row.block.op;
    const fill = op ? GROUP_COLOURS[GROUP[op]] : 0x394660;
    const bg = this.add.rectangle(ix, y + 1, iw, ROW_H - 2, fill, row.kind === 'block' || row.kind === 'hat' ? 0.9 : 0.5).setOrigin(0).setDepth(2);
    if (sel) bg.setStrokeStyle(2, 0xffffff);
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerdown', () => {
      if (flying) return;
      this.selected = index;
      ui('click');
      this.layout();
    });
    this.buttons[`row-${index}`] = { x: ix + iw / 2, y: y + ROW_H / 2, w: iw, h: ROW_H - 2 };
    const cy = y + ROW_H / 2;
    if (row.kind === 'hat') {
      this.text(ix + 8, cy, `▶ ${this.editRoutine ? t('routine') : t('start')}`, 13, C.ink, { fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(3);
      return;
    }
    if (row.kind === 'else' || row.kind === 'end') {
      this.text(ix + 8, cy, t(row.kind), 12, C.ink, { fontStyle: 'italic' }).setOrigin(0, 0.5).setDepth(3);
      return;
    }
    const b = row.block;
    const label = b.op === 'ifElse' ? t('op-if') : t(`op-${b.op}` as TextKey);
    const lt = this.text(ix + 8, cy, label, 13, C.ink, { fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(3);
    let cx = ix + 8 + lt.width + 6;
    const chip = (key: string, s: string, tap: () => void) => {
      const tw = Math.min(140, Math.max(22, s.length * 7 + 10));
      const [box] = this.button(`chip-${index}-${key}`, cx + tw / 2, cy, tw, ROW_H - 6, s, () => {
        if (flying) return;
        this.selected = index;
        tap();
        ui('click');
        this.changed();
      }, { fill: 0x0e1420, size: 12, depth: 4 });
      box.setStrokeStyle(1, 0xffffff, 0.5);
      cx += tw + 4;
    };
    const num = NUMBERED[b.op];
    if (num) {
      const n = b.n ?? num.start;
      const word = b.op === 'repeat' ? t('times', { n }) : b.op === 'hover' ? t('seconds', { n }) : t('tiles', { n });
      chip('n', word, () => (b.n = n >= num.max ? num.min : n + 1));
    }
    if (b.op === 'turn') chip('dir', t(b.dir === 'left' ? 'left' : 'right'), () => (b.dir = b.dir === 'left' ? 'right' : 'left'));
    if (b.op === 'signal') chip('colour', t(b.colour === 'blue' ? 'blue' : 'green'), () => (b.colour = b.colour === 'blue' ? 'green' : 'blue'));
    if (ASKING.includes(b.op)) {
      chip('not', b.not ? t('not') : '·', () => (b.not = !b.not));
      const offered = this.m.sensors.length ? this.m.sensors : (['pathAhead'] as Sensor[]);
      chip('sensor', t(`sen-${b.sensor ?? 'pathAhead'}` as TextKey), () => {
        const i = offered.indexOf(b.sensor ?? 'pathAhead');
        b.sensor = offered[(i + 1) % offered.length];
      });
    }
  }

  private addBlock(op: Op) {
    if (this.flight) return ui('refuse');
    this.helpOp = op;
    const list = this.list();
    if (this.programs.reduce((n, p) => n + programSize(p), 0) >= 200) return ui('refuse');
    this.selected = insert(list, this.selected, op, this.m.sensors);
    SFX('place');
    this.changed();
  }

  private removeBlock() {
    if (this.selected <= 0) return ui('refuse');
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
    this.scroll = Math.max(0, this.scroll + n);
    const all = rows(this.list()).length;
    this.selected = Math.max(this.scroll, Math.min(this.selected, all - 1));
    this.layout();
  }

  private pickDrone(d: number) {
    if (this.flight) return;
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
      this.statusText.setText(this.list().length ? t('hintSelected') : t('hintEmpty'));
      return;
    }
    const parts = [t('flying')];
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

  update(_time: number, delta: number) {
    const f = this.flight;
    if (this.screen !== 'program' || !f || f.done) return;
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
    this.updateStatus();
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
      this.time.delayedCall(700, () => this.startVariant(f.variant + 1, outcomes));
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
    const pay = payFor(m, stars);
    const paid = Math.max(0, pay - this.progress.best[i]);
    this.progress.best[i] = Math.max(this.progress.best[i], pay);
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

  private showResult() {
    const r = this.result;
    if (!r) return;
    const m = this.m;
    const w = 420;
    const h = r.won ? 250 : 180;
    const x = this.W / 2;
    const y = this.H / 2;
    const depth = 40;
    this.add.rectangle(0, 0, this.W, this.H, 0x000000, 0.5).setOrigin(0).setDepth(depth).setInteractive();
    this.add.rectangle(x, y, w, h, C.panel).setStrokeStyle(2, r.won ? C.accent : C.bad).setDepth(depth);
    let ty = y - h / 2 + 18;
    this.text(x, ty, r.won ? t('wonTitle') : t('failTitle'), 22, r.won ? C.accent : C.bad, { fontStyle: 'bold' }).setOrigin(0.5, 0).setDepth(depth + 1);
    ty += 36;
    if (!r.won) {
      const why = this.text(x, ty, t(`fail-${r.why}` as TextKey) + (m.maps.length > 1 ? ` ${t('failMap', { n: r.variant + 1 })}` : ''), 15, C.ink, {
        wordWrap: { width: w - 40 },
        align: 'center',
      });
      why.setOrigin(0.5, 0).setDepth(depth + 1);
      this.button('result-retry', x, y + h / 2 - 30, 220, 34, t('retry'), () => this.stopFlight(), { primary: true, depth: depth + 2 });
      return;
    }
    const s = r.stars!;
    const o = r.outcome!;
    const lines: [boolean, string][] = [
      [s.done, t('star-done')],
      [s.blocks, t('star-blocks', { n: o.blocks, par: m.par })],
      [
        s.quality,
        m.quality === 'unseen'
          ? t('star-quality-unseen')
          : m.quality === 'battery'
            ? t('star-quality-battery', { n: Math.round(o.battery) })
            : t('star-quality-time', { n: formatNumber(o.seconds) }),
      ],
    ];
    for (const [ok, line] of lines) {
      this.text(x - w / 2 + 40, ty, `${ok ? '★' : '☆'}  ${line}`, 15, ok ? C.gold : C.dim).setDepth(depth + 1);
      ty += 24;
    }
    ty += 6;
    const paidLine = r.paid ? t('earned', { n: r.paid }) : t('earnedNone', { n: this.progress.best[this.mission] });
    this.text(x, ty, paidLine, 15, C.ink, { fontStyle: 'bold', wordWrap: { width: w - 40 }, align: 'center' }).setOrigin(0.5, 0).setDepth(depth + 1);
    const by = y + h / 2 - 30;
    const last = this.mission === MISSIONS.length - 1;
    this.button('result-retry', x - 140, by, 120, 34, t('retry'), () => this.stopFlight(), { depth: depth + 2, size: 12 });
    this.button('result-contracts', x, by, 120, 34, t('toContracts'), () => this.showContracts(), { depth: depth + 2, size: 13 });
    if (!last)
      this.button('result-next', x + 140, by, 120, 34, t('next'), () => {
        this.mission++;
        this.showContracts();
      }, { primary: true, depth: depth + 2, size: 13 });
  }
}
