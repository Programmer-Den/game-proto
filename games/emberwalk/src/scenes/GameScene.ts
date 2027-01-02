import Phaser from 'phaser';
import { playMusic, playSting, ui as sound } from '../../../../shared/audio';
import { viewPoint, viewSize } from '../../../../shared/scaling';
import { byDifficulty, settings } from '../../../../shared/settings';
import { award } from '../../../../shared/trophies';
import { SFX, SONG } from '../audio';
import { purse, reachAwards, STEP } from '../game/achievements';
import { collectAway, type AwayReport } from '../game/away';
import { BOSS_REACH, Fight, TICK_MS, type FightEvent, type Foe } from '../game/fight';
import { gainCoins, JOURNEY_BONUS, levelNeed } from '../game/hero';
import { FIRST_CHOICE, isTop, pathOf, PATHS, SLOTS, STEPS, type Path, type Slot } from '../game/items';
import { journeyBonus, setOut } from '../game/journey';
import { loadSave, SPEEDS, storeSave } from '../game/save';
import { canChange, changeItem, trainSkill } from '../game/shop';
import { COOLDOWN, skillCost, SKILLS, type SkillId } from '../game/skills';
import { isBossStage, JOURNEY_GROWTH, REGION_FOES, regionOf, STAGES, type RegionId } from '../game/world';
import { amount, percent, t, type TextKey } from '../i18n';
import { trophies } from '../trophies';
import { bakeFoe, dropFoes, FoeView } from './FoeView';
import { Hero, HERO_SCALE } from './Hero';
import { itemName, Panels, TABS, type Rect, type Tab } from './Panels';
import { Bar, C, TITLE_FONT, Ui } from './ui';
import { World } from './World';

/** The ground line of the drawings, from the top of the sky, in world units. */
const SKY = 575;
/** How far in front of the ground line everyone walks. */
const PATH = 12;
/** The hero's place from the left edge, and how fast he walks up to a boss and back, in world units. */
const HERO_LEFT = 185;
const TO_BOSS = 210;
const TO_LEFT = 130;
/** The longest stretch of time one frame makes up for. */
const MAX_FRAME_MS = 250;
const SAVE_MS = 5000;
const PANEL_W = 412;
/** The upright layout's bars under the world: the skills and, at the bottom, the tabs. */
const SKILL_BAR = 96;
const TAB_BAR = 64;
const TOAST_MS = 2600;

interface SkillButton {
  x: number;
  y: number;
  r: number;
  icon: Phaser.GameObjects.Image;
}

export class GameScene extends Phaser.Scene {
  private W = 960;
  private H = 540;
  readonly save = loadSave();
  readonly fight = new Fight(this.save, byDifficulty(0.8, 1, 1.25));
  ui!: Ui;
  panels!: Panels;
  /** Whether the panel shows; upright it always does. */
  panelOpen = false;
  /** The dialog up right now: the time away, or the next journey. The fight waits for it. */
  dialog: 'away' | 'journey' | null = null;

  private upright = false;
  /** Width of the world left free by the panel, the ground line, and view pixels a world unit. */
  private freeW = 960;
  private ground = 413;
  private zoom = 0.72;
  private world!: World;
  private region?: RegionId;
  private field!: Phaser.GameObjects.Container;
  private foeLayer!: Phaser.GameObjects.Container;
  private fx!: Phaser.GameObjects.Container;
  private hero!: Hero;
  private heroX = HERO_LEFT;
  /** World units walked on screen towards bosses, on top of the fight's. */
  private shift = 0;
  private walkedBefore = 0;
  private foes = new Map<number, FoeView>();
  private fire?: { image: Phaser.GameObjects.Image; at: number };
  private acc = 0;
  private saveIn = SAVE_MS;
  private hud?: Phaser.GameObjects.Container;
  private hudUpdates: (() => void)[] = [];
  private skillGfx?: Phaser.GameObjects.Graphics;
  private skillButtons = {} as Record<SkillId, SkillButton>;
  private dialogRoot?: Phaser.GameObjects.Container;
  private toasts: { text: string; colour: string }[] = [];
  private toast?: { root: Phaser.GameObjects.Container; left: number };

  constructor() {
    super('Game');
  }

  create() {
    this.ui = new Ui(this);
    this.world = new World(this);
    this.hero = new Hero(this);
    this.foeLayer = this.add.container();
    this.fx = this.add.container();
    this.field = this.add.container(0, 0, [this.foeLayer, this.hero.root, this.fx]).setDepth(10);
    this.panels = new Panels(this, this.ui, this.fight, {
      change: (slot, path) => this.change(slot, path),
      train: (id) => this.train(id),
      journey: () => this.askJourney(),
    });
    const away = collectAway(this.save, Date.now());
    this.fight.refresh();
    this.layout();
    if (away) this.showAway(away);
    this.scale.on(Phaser.Scale.Events.RESIZE, () => this.layout());
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.tickle(viewPoint(pointer)));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      const skill = SKILLS[Number(e.key) - 1];
      if (skill && !e.repeat) this.useSkill(skill);
      if (e.key === 'Escape' && !this.dialog && !this.upright) this.showPanel(null);
    });
    window.addEventListener('pagehide', () => storeSave(this.save));
  }

  // ---- layout -----------------------------------------------------------------------------------

  /** Width in view pixels the shared corner buttons take at the bottom left. */
  private get corner() {
    const shown = this.game.canvas.getBoundingClientRect().width || this.W;
    return Phaser.Math.Clamp((92 * this.W) / shown, 60, 150);
  }

  private layout() {
    ({ width: this.W, height: this.H } = viewSize(this));
    this.upright = this.H > this.W;
    const strip = Math.min(440, this.H * 0.43);
    this.freeW = !this.upright && this.panelOpen ? this.W - PANEL_W : this.W;
    this.ground = this.upright ? strip - 64 : this.H - 127;
    this.zoom = this.ground / SKY;
    this.field.setScale(this.zoom).setY(this.ground + PATH * this.zoom);
    this.region = undefined;
    this.enterRegion();
    this.drawHud();
    if (this.dialog) this.redrawDialog?.();
  }

  /** The panel's inside. */
  private get panelArea(): Rect {
    if (!this.upright) return { x: this.W - PANEL_W + 10, y: 62, w: PANEL_W - 24, h: this.H - 76 };
    const top = Math.min(440, this.H * 0.43) + SKILL_BAR;
    return { x: 10, y: top + 6, w: this.W - 20, h: this.H - top - TAB_BAR - 10 };
  }

  private enterRegion() {
    const region = regionOf(this.save.stage);
    if (region === this.region) return;
    this.region = region;
    this.clearFoes();
    const { foes, boss } = REGION_FOES[region];
    dropFoes(this, []);
    for (const kind of [...foes, boss]) bakeFoe(this, kind, this.zoom);
    this.world.show(region, this.W, this.ground, this.zoom);
    this.hero.wear(this.save.gear, this.zoom);
    for (const foe of this.fight.foes) this.addFoe(foe);
  }

  private clearFoes() {
    for (const view of this.foes.values()) view.root.destroy();
    this.foes.clear();
    // Those still toppling go too, with their pictures.
    this.foeLayer.removeAll(true);
  }

  showPanel(tab: Tab | null) {
    this.panels.choosing = null;
    const open = tab !== null && (this.upright || !this.panelOpen || this.panels.tab !== tab);
    if (tab) this.panels.tab = tab;
    const moved = this.panelOpen !== open;
    this.panelOpen = open;
    if (moved && !this.upright) this.freeW = open ? this.W - PANEL_W : this.W;
    this.drawHud();
  }

  private drawHud() {
    this.hud?.destroy();
    this.skillGfx?.destroy();
    this.panels.close();
    this.hudUpdates = [];
    const { ui, save, fight, freeW, W, H } = this;
    const hud = (this.hud = this.add.container(0, 0).setDepth(40));
    const outlined = { stroke: '#0d0a10', strokeThickness: 5, fontStyle: 'bold' };

    // The hero's level, health and experience.
    hud.add(this.add.circle(34, 34, 23, C.gold).setStrokeStyle(4, C.ink));
    const level = ui.text(hud, 34, 34, '', 19, '#2a1c10', { fontStyle: 'bold' }).setOrigin(0.5);
    const health = new Bar(this, hud, 62, 16, 168, 17, C.red);
    const shield = this.add.rectangle(62, 29, 0, 4, 0xfff0b0).setOrigin(0);
    hud.add(shield);
    const xp = new Bar(this, hud, 62, 40, 168, 7, C.blue);
    const hp = ui.text(hud, 146, 24, '', 13, '#ffffff', { ...outlined, strokeThickness: 3 }).setOrigin(0.5);
    // Coins, and the loot carried to the next campfire.
    const coins = ui.text(hud, freeW - 14, 24, '', 20, C.goldText, outlined).setOrigin(1, 0.5);
    const coinIcon = ui.icon(hud, 'coin', 0, 24, 24);
    const loot = ui.text(hud, freeW - 14, 50, '', 15, '#e8cba0', outlined).setOrigin(1, 0.5);
    const lootIcon = ui.icon(hud, 'loot', 0, 49, 20);
    const speed = ui.button(hud, 'speed', 41, 88, 58, 40, `${save.speed}x`, () => {
      save.speed = SPEEDS[(SPEEDS.findIndex((s) => s === save.speed) + 1) % SPEEDS.length];
      speed.setText(`${save.speed}x`);
      storeSave(save);
    }, { size: 18 });
    // The region and its stages.
    const wide = freeW >= 760;
    const mid = freeW / 2;
    const top = wide ? 24 : 78;
    const title = ui.text(hud, mid, top, '', wide ? 21 : 19, C.text, { ...outlined, fontFamily: TITLE_FONT }).setOrigin(0.5);
    const dots = this.add.graphics();
    hud.add(dots);
    // The boss's health.
    const boss = this.add.container(0, 0);
    hud.add(boss);
    const bossW = Math.min(460, freeW - 60);
    const bossBar = new Bar(this, boss, mid - bossW / 2, top + 58, bossW, 16, 0xc23ad0);
    const bossName = ui.text(boss, mid, top + 48, '', 17, '#ffd0ff', { ...outlined, fontFamily: TITLE_FONT }).setOrigin(0.5);

    let shownStage = -1;
    let shownKills = -1;
    this.hudUpdates.push(() => {
      const set = (text: Phaser.GameObjects.Text, value: string) => text.text !== value && text.setText(value);
      set(level, String(save.level));
      if (level.width > 38) level.setScale(38 / level.width);
      health.set(fight.hp / fight.stats.health);
      shield.width = 168 * Math.min(1, fight.shield / fight.stats.health);
      set(hp, `${amount(Math.ceil(fight.hp))} / ${amount(Math.ceil(fight.stats.health))}`);
      xp.set(save.xp / levelNeed(save.level));
      set(coins, amount(save.coins));
      set(loot, amount(save.loot));
      coinIcon.x = freeW - 30 - coins.width;
      lootIcon.x = freeW - 28 - loot.width;
      const foe = fight.boss;
      boss.setVisible(!!foe);
      if (foe) {
        bossBar.set(foe.hp / foe.stats.hp);
        set(bossName, t(`boss-${foe.kind}` as TextKey));
      }
      if (shownStage === save.stage && shownKills === fight.slain) return;
      [shownStage, shownKills] = [save.stage, fight.slain];
      const n = (save.stage % STAGES) + 1;
      set(title, t('stage', { region: t(`region-${regionOf(save.stage)}`), n, all: STAGES }));
      dots.clear();
      for (let i = 0; i < STAGES; i++) {
        const x = mid + (i - (STAGES - 1) / 2) * 17;
        const r = i === STAGES - 1 ? 7 : 5;
        dots.fillStyle(C.ink).fillCircle(x, top + 21, r + 2.5);
        dots.fillStyle(i < n - 1 ? C.gold : i === n - 1 ? 0xffffff : i === STAGES - 1 ? 0xa03a4a : 0x5a4d66).fillCircle(x, top + 21, r);
      }
    });

    const { x, y, w } = this.panelArea;
    if (this.upright) {
      const strip = y - SKILL_BAR - 6;
      this.panelOpen = true;
      hud.add(this.add.rectangle(0, strip, W, H - strip, C.panel).setOrigin(0).setInteractive());
      hud.add(this.add.rectangle(0, strip, W, 4, C.ink).setOrigin(0));
    } else if (this.panelOpen) {
      hud.add(this.add.rectangle(x - 8, 8, w + 16, H - 16, C.panel).setOrigin(0).setInteractive());
      ui.box(hud, x - 8, 8, w + 16, H - 16, C.panel, { radius: 12, line: 4 });
    }
    this.drawSkills(hud);
    this.drawTabs(hud);
    this.refreshHud();
  }

  /** The buttons that open the panels: over the open panel, or else at the bottom right. */
  private drawTabs(hud: Phaser.GameObjects.Container) {
    const { ui, W, H } = this;
    const { x, w } = this.panelArea;
    const beside = !this.upright && this.panelOpen;
    const start = this.upright ? this.corner + 10 : beside ? x : W - 218;
    const room = this.upright ? W - start - 10 : beside ? w - 44 : 208;
    const h = this.upright ? 48 : beside ? 40 : 62;
    const y = this.upright ? H - TAB_BAR / 2 : beside ? 36 : H - 42;
    const tab = this.add.container(0, 0);
    hud.add(tab);
    TABS.forEach((id, i) => {
      const bw = room / TABS.length;
      const cx = start + (i + 0.5) * bw;
      const on = this.panelOpen && this.panels.tab === id;
      ui.box(tab, cx - bw / 2 + 3, y - h / 2, bw - 6, h, on ? C.button : C.cardLight, { line: 3 });
      const stacked = !this.upright && !beside;
      const icon = ui.icon(tab, id, stacked ? cx : cx - bw / 2 + 21, stacked ? y - 9 : y, stacked ? 32 : 24);
      const label = ui.text(tab, stacked ? cx : (cx + bw / 2 + icon.x + 13) / 2, stacked ? y + 20 : y, t(id), 13, C.text, { fontStyle: 'bold' }).setOrigin(0.5);
      const space = stacked ? bw - 12 : bw - 42;
      if (label.width > space) label.setScale(space / label.width);
      const badge = this.add.circle(cx + bw / 2 - 8, y - h / 2 + 5, 7, 0xff4a3a).setStrokeStyle(2.5, C.ink);
      tab.add(badge);
      ui.zone(tab, `tab-${id}`, cx, y, bw - 4, h + 4, () => {
        sound('click');
        this.showPanel(id);
      });
      this.hudUpdates.push(() => badge.setVisible(!on && this.canBuy(id)));
    });
    if (beside) ui.button(tab, 'close', x + w - 18, y, 34, 34, '✕', () => this.showPanel(null), { fill: C.buttonOff });
  }

  private canBuy(tab: Tab) {
    const { save } = this;
    if (tab === 'gear') return SLOTS.some((slot) => canChange(save, slot));
    return tab === 'skills' && SKILLS.some((id) => save.coins >= skillCost(save.skills[id]));
  }

  private drawSkills(hud: Phaser.GameObjects.Container) {
    const { ui, H } = this;
    const from = this.upright ? 0 : this.corner;
    const to = this.upright || this.panelOpen ? this.freeW : this.W - 224;
    const gap = Math.min(116, (to - from) / SKILLS.length);
    const y = this.upright ? this.panelArea.y - SKILL_BAR / 2 - 14 : H - 58;
    const r = 29;
    const middle = (from + to) / 2;
    SKILLS.forEach((id, i) => {
      const x = middle + (i - (SKILLS.length - 1) / 2) * gap;
      hud.add(this.add.circle(x, y, r + 3, C.ink));
      hud.add(this.add.circle(x, y, r, C.cardLight));
      const icon = ui.icon(hud, id, x, y, 42);
      ui.fitText(hud, x, y + r + 13, gap - 4, t(`skill-${id}`), 13, C.text, { fontStyle: 'bold', stroke: '#0d0a10', strokeThickness: 4 }).setOrigin(0.5);
      ui.zone(hud, `skill-${id}`, x, y + 6, Math.min(gap, 76), 84, () => this.useSkill(id));
      this.skillButtons[id] = { x, y, r, icon };
    });
    this.skillGfx = this.add.graphics().setDepth(41);
  }

  private refreshHud() {
    for (const update of this.hudUpdates) update();
    const g = this.skillGfx!.clear();
    for (const id of SKILLS) {
      const { x, y, r, icon } = this.skillButtons[id];
      const left = this.fight.readyIn[id];
      const usable = this.fight.usable(id);
      icon.setAlpha(usable ? 1 : 0.6);
      if (left > 0) {
        g.fillStyle(0x0d0a10, 0.62);
        g.slice(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, left / COOLDOWN[id]), false).fillPath();
      } else if (this.fight.goodMoment(id)) {
        const pulse = settings.reduceMotion ? 0.5 : (Math.sin(this.time.now / 90) + 1) / 2;
        g.lineStyle(5 + pulse * 3, C.gold, 1).strokeCircle(x, y, r + 4);
        g.lineStyle(3, 0xffffff, 0.8).strokeCircle(x, y, r + 1);
      } else g.lineStyle(3, usable ? 0xe8dcc0 : 0x8a7a94, 1).strokeCircle(x, y, r + 1);
    }
    if (this.panelOpen) this.panels.update(this.panelArea);
  }

  // ---- the walk ---------------------------------------------------------------------------------

  update(_time: number, delta: number) {
    const { fight, save } = this;
    const dt = Math.min(MAX_FRAME_MS, delta);
    // The page may have been paused or hidden for a while, which counts as time away.
    const away = this.dialog === 'away' ? null : collectAway(save, Date.now());
    if (away) {
      fight.refresh();
      this.showAway(away);
    }
    const gameDt = dt * save.speed;
    if (!this.dialog) {
      this.placeSpawn();
      this.acc += gameDt;
      while (this.acc >= TICK_MS) {
        this.acc -= TICK_MS;
        this.walkedBefore = fight.walked;
        fight.tick();
        for (const view of this.foes.values()) view.tick();
        for (const event of fight.events.splice(0)) this.show(event);
      }
      this.checkAwards();
    }
    this.moveWorld(gameDt);
    this.refreshHud();
    this.showToast(dt);
    this.saveIn -= dt;
    if (this.saveIn <= 0) {
      this.saveIn = SAVE_MS;
      storeSave(save);
    }
  }

  /** Where the hero fights a boss: the middle of the free part of the screen, with room for the boss. */
  private get bossX() {
    return Math.max(HERO_LEFT - 40, (this.freeW / this.zoom - BOSS_REACH) / 2);
  }
  private get leftX() {
    return this.upright ? HERO_LEFT - 40 : HERO_LEFT;
  }

  private placeSpawn() {
    const boss = isBossStage(this.save.stage);
    this.fight.spawnX = this.W / this.zoom - (boss ? this.bossX - 120 : this.leftX - 90);
  }

  private moveWorld(dt: number) {
    const { fight, hero, zoom } = this;
    const part = this.dialog ? 0 : this.acc / TICK_MS;
    const goal = isBossStage(this.save.stage) && fight.phase === 'walk' ? this.bossX : this.leftX;
    const before = this.heroX;
    if (goal > before) this.heroX = Math.min(goal, before + (TO_BOSS * dt) / 1000);
    else this.heroX = Math.max(goal, before - (TO_LEFT * dt) / 1000);
    // Walking up to a boss the world stands still; falling back to the left it passes faster.
    const ahead = Math.max(0, this.heroX - before);
    this.shift += ahead;
    const at = this.walkedBefore + (fight.walked - this.walkedBefore) * part + this.shift - this.heroX;
    this.world.scroll(at, zoom);

    hero.root.setPosition(this.heroX, 0).setScale(HERO_SCALE);
    const first = fight.foes[0];
    hero.update(dt, {
      walking: !this.dialog && fight.phase !== 'fallen' && fight.phase !== 'camp' && (fight.walking || ahead > 0),
      engaged: !!first && !fight.walking && !first.walking,
      fallen: fight.phase === 'fallen',
    });
    for (const view of this.foes.values()) {
      view.root.x = this.heroX + view.at(part);
      view.update(this.dialog ? 0 : dt);
      view.mark();
    }
    if (this.fire) {
      this.fire.image.x = this.fire.at - at;
      this.fire.image.setTexture(`icon-fire${settings.reduceMotion ? 0 : Math.floor(this.time.now / 180) % 2}`);
      if (this.fire.image.x < -120) {
        this.fire.image.destroy();
        this.fire = undefined;
      }
    }
  }

  private addFoe(foe: Foe) {
    const view = new FoeView(this, foe);
    this.foes.set(foe.id, view);
    // The nearest enemy stands in front.
    this.foeLayer.addAt(view.root, 0);
  }

  private show(event: FightEvent) {
    const { fight, hero, save } = this;
    const view = 'foe' in event && typeof event.foe === 'object' ? this.foes.get(event.foe.id) : undefined;
    const at = view ? { x: this.heroX + view.at(1), y: -view.top * 0.6 } : { x: this.heroX, y: -130 };
    switch (event.kind) {
      case 'spawn':
        return this.addFoe(event.foe);
      case 'boss':
        this.addFoe(event.foe);
        SFX('roar');
        return playMusic(SONG, 'boss');
      case 'swing':
        return hero.swing();
      case 'foeHurt':
        if (!view) return;
        view.flash();
        if (event.by === 'sword') SFX('hit');
        return this.floater(at.x, at.y - 40, amount(Math.max(1, event.amount)) + (event.crit ? '!' : ''), event.crit ? C.goldText : event.by === 'burn' ? '#ff9a4a' : '#ffffff', event.crit || (event.by !== 'sword' && event.by !== 'burn') ? 30 : 23);
      case 'foeHit':
        view?.hit();
        if (event.amount > 0) hero.flash();
        SFX('hurt');
        return this.floater(this.heroX, -175, event.amount >= 0.5 ? `-${amount(event.amount)}` : t('blocked'), event.amount >= 0.5 ? '#ff7a6a' : '#fff0b0', 22);
      case 'slain':
        this.foes.delete(event.foe.id);
        view?.die(this);
        SFX('slain');
        award(trophies, 'firstBlood');
        return this.dropCoins(at.x, event.coins, event.loot);
      case 'skill':
        return this.showSkill(event);
      case 'levelUp':
        SFX('levelUp');
        return this.floater(this.heroX, -215, t('levelUp', { n: save.level }), C.goldText, 30);
      case 'itemUp': {
        const item = save.gear[event.slot];
        SFX('itemUp');
        if (isTop(item) && item.step < STEPS - 1) this.addToast(t('itemReady', { item: itemName(event.slot, item.step, pathOf(item)) }), C.text);
        return;
      }
      case 'stage':
        return this.enterStage();
      case 'bossDown':
        playSting(SONG, 'win');
        if (!settings.reduceMotion) this.cameras.main.shake(320, 0.006);
        this.addToast(t('bossDown', { boss: t(`boss-${event.foe}` as TextKey) }), C.goldText);
        if (event.foe === 'goblinKing') award(trophies, 'kingSlayer');
        if (event.foe === 'fireDragon') award(trophies, 'dragonSlayer');
        if (event.foe === 'emberLord') award(trophies, 'emberLord');
        return;
      case 'camp':
        playMusic(SONG, 'calm');
        this.lightFire();
        if (event.sold <= 0) return;
        SFX('coin');
        return this.floater(this.heroX + 60, -170, t('sold', { n: amount(event.sold) }), C.goldText, 26, 1900);
      case 'fallen':
        playSting(SONG, 'lose');
        for (const other of fight.foes) this.foes.get(other.id)?.hit();
        return this.addToast(t('fallen'), '#ffb0a0');
    }
  }

  private enterStage() {
    const { save, fight } = this;
    // Whoever is left from before a fall is gone.
    for (const [id, view] of this.foes) {
      if (fight.foes.includes(view.foe)) continue;
      view.root.destroy();
      this.foes.delete(id);
    }
    if (fight.phase !== 'camp') playMusic(SONG, isBossStage(save.stage) ? 'boss' : 'battle');
    if (regionOf(save.stage) === this.region) return;
    this.enterRegion();
    this.cameras.main.fadeIn(500, 13, 10, 16);
  }

  private lightFire() {
    this.fire?.image.destroy();
    // Both pictures are painted, so the fire can flicker between them.
    this.ui.icon(null, 'fire1', 0, 0, 60).destroy();
    const image = this.ui.icon(null, 'fire0', 0, 0, 60);
    this.field.addAt(image, 0);
    const x = this.heroX + 105;
    this.fire = { image: image.setPosition(x, -2), at: this.fight.walked + this.shift - this.heroX + x };
    // The music picks up again as he sets off.
    this.time.delayedCall(2400, () => this.fight.phase === 'walk' && !this.fight.boss && playMusic(SONG, 'battle'));
  }

  // ---- effects ----------------------------------------------------------------------------------

  /** A number or word rising from a point in the world. */
  private floater(x: number, y: number, content: string, colour: string, size: number, ms = 750) {
    const text = this.ui
      .text(this.fx, x + Phaser.Math.Between(-12, 12), y, content, size, colour, { fontStyle: 'bold', stroke: '#0d0a10', strokeThickness: 6 })
      .setOrigin(0.5);
    this.tweens.add({ targets: text, y: y - 62, duration: ms, ease: 'Quad.out' });
    this.tweens.add({ targets: text, alpha: 0, delay: ms * 0.6, duration: ms * 0.4, onComplete: () => text.destroy() });
  }

  private dropCoins(x: number, coins: number, loot: boolean) {
    SFX('coin');
    this.floater(x, -30, `+${amount(coins)}`, C.goldText, 20);
    for (let i = 0; i < (loot ? 4 : 3); i++) {
      const image = this.ui.icon(this.fx, loot && i === 3 ? 'loot' : 'coin', x, -40, i === 3 ? 28 : 18);
      const to = x + (i - 1) * 26;
      this.tweens.add({ targets: image, x: to, duration: 260 });
      this.tweens.add({ targets: image, y: -8, duration: 260, ease: 'Bounce.out' });
      // Then it flies to the hero.
      this.tweens.add({ targets: image, x: this.heroX, y: -80, alpha: 0.2, delay: 420 + i * 60, duration: 240, ease: 'Quad.in', onComplete: () => image.destroy() });
    }
  }

  private showSkill(event: Extract<FightEvent, { kind: 'skill' }>) {
    const { hero, fight } = this;
    const { id, perfect } = event;
    SFX(id);
    if (perfect) {
      SFX('perfect');
      award(trophies, 'goodTiming');
      this.floater(this.heroX + 40, -235, t('perfect'), C.goldText, 30, 1000);
    }
    const path = fight.path;
    const glow = path === 'light' ? 0xffe9a8 : path === 'dark' ? 0xc07aff : 0xffffff;
    if (id === 'heal') {
      this.floater(this.heroX, -190, `+${amount(event.amount)}`, '#8affa8', 28);
      for (let i = 0; i < 9; i++) {
        const spark = this.add.star(this.heroX + Phaser.Math.Between(-46, 46), -Phaser.Math.Between(0, 60), 4, 4, 11, i % 2 ? 0x8affa8 : glow);
        this.fx.add(spark);
        this.tweens.add({ targets: spark, y: spark.y - 130, alpha: 0, angle: 180, delay: i * 45, duration: 700, onComplete: () => spark.destroy() });
      }
      return;
    }
    if (id === 'bolt') {
      const target = this.foes.get(fight.foes[0]?.id ?? -1);
      const ball = this.ui.icon(this.fx, 'fireball', this.heroX + 70, -95, perfect ? 74 : 54);
      this.tweens.add({ targets: ball, x: this.heroX + (target ? target.at(1) : 300), y: -70, duration: 170, onComplete: () => ball.destroy() });
      return;
    }
    hero.swing();
    const g = this.add.graphics();
    this.fx.add(g);
    if (id === 'whirl') {
      hero.spin();
      g.lineStyle(16, glow, 0.85).strokeEllipse(0, 0, 300, 74);
      g.lineStyle(6, 0x8ad8ff, 1).strokeEllipse(0, 0, 330, 84);
      g.setPosition(this.heroX, -62).setScale(0.3);
      this.tweens.add({ targets: g, scale: 1.5, alpha: 0, duration: 420, onComplete: () => g.destroy() });
      return;
    }
    // Heavy strike: a wide slash in front of the hero.
    g.fillStyle(glow, 0.95).beginPath();
    g.arc(0, 0, 120, -1.5, 0.9).arc(-34, -6, 108, 0.75, -1.3, true).closePath().fillPath();
    g.setPosition(this.heroX + 40, -80);
    this.tweens.add({ targets: g, alpha: 0, scale: 1.25, duration: 260, onComplete: () => g.destroy() });
    if (perfect && !settings.reduceMotion) this.cameras.main.shake(120, 0.004);
  }

  private addToast(text: string, colour: string) {
    // The same news twice in a row says nothing new.
    if (this.toasts.length < 5 && this.toasts.at(-1)?.text !== text) this.toasts.push({ text, colour });
  }

  private showToast(dt: number) {
    if (this.toast) {
      this.toast.left -= dt;
      this.toast.root.alpha = Phaser.Math.Clamp(this.toast.left / 250, 0, 1);
      if (this.toast.left > 0) return;
      this.toast.root.destroy();
      this.toast = undefined;
    }
    const next = this.toasts.shift();
    if (!next) return;
    const root = this.add.container(this.freeW / 2, this.upright || this.freeW < 760 ? 165 : 122).setDepth(60);
    const text = this.ui.text(null, 0, 0, next.text, 16, next.colour, { fontStyle: 'bold', align: 'center', wordWrap: { width: this.freeW - 80 } }).setOrigin(0.5);
    this.ui.box(root, -text.width / 2 - 16, -text.height / 2 - 8, text.width + 32, text.height + 16, C.panel, { alpha: 0.94 });
    root.add(text);
    this.toast = { root, left: TOAST_MS };
  }

  // ---- what the player does ---------------------------------------------------------------------

  private useSkill(id: SkillId) {
    if (this.dialog) return;
    if (!this.fight.tap(id)) return void sound('refuse');
    for (const event of this.fight.events.splice(0)) this.show(event);
  }

  private change(slot: Slot, path: Path) {
    if (!changeItem(this.save, slot, path)) return;
    const { step } = this.save.gear[slot];
    SFX('forge');
    if (step === FIRST_CHOICE) award(trophies, 'crossroads');
    if (step === STEPS - 1) award(trophies, 'legendary');
    this.fight.refresh();
    this.hero.wear(this.save.gear, this.zoom);
    storeSave(this.save);
  }

  private train(id: SkillId) {
    if (!trainSkill(this.save, id)) return;
    SFX('itemUp');
    storeSave(this.save);
  }

  private tickle({ x, y }: { x: number; y: number }) {
    const hx = (x - this.field.x) / this.zoom - this.heroX;
    const hy = (y - this.field.y) / this.zoom;
    if (this.dialog || Math.abs(hx) > 50 || hy > 0 || hy < -170) return;
    this.save.counts.tickles++;
    this.floater(this.heroX, -190, '😆', '#ffffff', 28);
  }

  private checkAwards() {
    for (const { achievement: a, level } of reachAwards(this.save)) {
      let reward: string;
      if (a.reward === 'gold') {
        const coins = purse(this.save);
        gainCoins(this.save, coins);
        reward = t('goldPaid', { n: amount(coins) });
      } else reward = t(`reward-${a.reward}`, { p: percent(STEP) });
      sound('trophy');
      this.addToast(`${a.icon} ${t(`award-${a.id}` as TextKey)} ${'★'.repeat(level)}  ${reward}`, C.goldText);
      this.fight.refresh();
    }
  }

  // ---- dialogs ----------------------------------------------------------------------------------

  private redrawDialog?: () => void;

  /** Opens a dialog over the waiting game: a title, lines of text and its buttons. */
  private openDialog(kind: 'away' | 'journey', title: string, lines: { text: string; colour?: string; size?: number }[], buttons: { id: string; label: string; fill?: number; act: () => void }[]) {
    this.dialog = kind;
    this.redrawDialog = () => {
      this.dialogRoot?.destroy();
      const { W, H, ui } = this;
      const root = (this.dialogRoot = this.add.container(0, 0).setDepth(80));
      const w = Math.min(470, W - 40);
      root.add(this.add.rectangle(0, 0, W, H, 0x08060c, 0.66).setOrigin(0).setInteractive());
      const body = this.add.container(0, 0);
      let y = 0;
      const heading = ui.text(body, W / 2, y, title, 28, C.goldText, { fontFamily: TITLE_FONT, fontStyle: 'bold' }).setOrigin(0.5, 0);
      y += heading.height + 14;
      for (const line of lines) {
        const text = ui.text(body, W / 2, y, line.text, line.size ?? 16, line.colour ?? C.text, { align: 'center', wordWrap: { width: w - 50 } }).setOrigin(0.5, 0);
        y += text.height + 9;
      }
      y += 26;
      const bw = Math.min(190, (w - 40) / buttons.length);
      buttons.forEach((b, i) => ui.button(body, b.id, W / 2 + (i - (buttons.length - 1) / 2) * (bw + 14), y, bw, 44, b.label, b.act, { fill: b.fill, size: 17 }));
      const h = y + 22 + 48;
      const top = (H - h) / 2;
      ui.box(root, (W - w) / 2, top, w, h, C.panel, { radius: 14, line: 5 });
      body.y = top + 24;
      for (const b of buttons) ui.buttons[b.id].y += body.y;
      root.add(body);
    };
    this.redrawDialog();
  }

  private closeDialog() {
    this.dialogRoot?.destroy();
    this.dialogRoot = undefined;
    this.redrawDialog = undefined;
    this.dialog = null;
  }

  private showAway(report: AwayReport) {
    if (this.dialog) return;
    const minutes = Math.floor(report.ms / 60_000);
    const h = Math.floor(minutes / 60);
    const time = h ? t('hoursMinutes', { h, m: minutes % 60 }) : t('minutes', { m: minutes });
    const lines: { text: string; colour?: string; size?: number }[] = [
      { text: t('awayText', { time }) },
      { text: t('awayCoins', { n: amount(report.coins) }), colour: C.goldText, size: 24 },
    ];
    if (report.levels) lines.push({ text: t('awayLevels', { n: report.levels }), colour: '#9ad0ff' });
    if (report.items.length) lines.push({ text: t('awayItems', { items: report.items.map((slot) => t(`slot-${slot}`)).join(', ') }), colour: '#9ad0ff' });
    this.openDialog('away', t('awayTitle'), lines, [{ id: 'ok', label: t('ok'), act: () => this.closeDialog() }]);
  }

  private askJourney() {
    const bonus = journeyBonus(this.save);
    const lines: { text: string; colour?: string; size?: number }[] = [{ text: t('journeyText', { p: percent(JOURNEY_GROWTH - 1) }) }];
    for (const path of PATHS) if (bonus[path]) lines.push({ text: t(`bonus-${path}`, { p: percent(bonus[path] * JOURNEY_BONUS) }), colour: C.goldText, size: 17 });
    this.openDialog('journey', t('journeyTitle'), lines, [
      { id: 'not-yet', label: t('notYet'), fill: C.buttonOff, act: () => this.closeDialog() },
      { id: 'set-out', label: t('setOut'), fill: 0x7a3fc0, act: () => this.startJourney() },
    ]);
  }

  private startJourney() {
    const pure = Object.values(journeyBonus(this.save)).some((share) => share > 1);
    setOut(this.save);
    this.closeDialog();
    award(trophies, 'newJourney');
    if (pure) award(trophies, 'truePath');
    this.clearFoes();
    this.fight.restart();
    this.heroX = this.leftX;
    this.hero.wear(this.save.gear, this.zoom);
    for (const event of this.fight.events.splice(0)) this.show(event);
    playSting(SONG, 'win');
    storeSave(this.save);
  }
}
