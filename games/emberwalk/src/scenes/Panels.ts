import type Phaser from 'phaser';
import { formatNumber } from '../../../../shared/i18n';
import { ACHIEVEMENTS, STEP } from '../game/achievements';
import { LOW_HEALTH, type Fight } from '../game/fight';
import { heroPath, isFinal, isTop, itemId, pathCounts, pathOf, PATHS, perkOf, SLOTS, STEPS, TOP_LEVEL, upgradeCost, xpNeed, FIRST_CHOICE, type Path, type Slot } from '../game/items';
import { canSetOut } from '../game/journey';
import { canChange } from '../game/shop';
import { skillCost, SKILLS, strength, type SkillId } from '../game/skills';
import { amount, percent, t, type TextKey } from '../i18n';
import { Bar, C, PATH_COLOUR, TITLE_FONT, type Ui } from './ui';

export const TABS = ['gear', 'skills', 'awards'] as const;
export type Tab = (typeof TABS)[number];
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PanelActions {
  change(slot: Slot, path: Path): void;
  train(id: SkillId): void;
  journey(): void;
}

export const itemName = (slot: Slot, step: number, path?: Path) => t(itemId(slot, step, path) as TextKey);

/** The three panels. One is drawn at a time, anew whenever something on it changes. */
export class Panels {
  tab: Tab = 'gear';
  /** The slot whose next version is being picked. */
  choosing: Slot | null = null;
  private page = 0;
  private root?: Phaser.GameObjects.Container;
  private drawn = '';
  private bars: (() => void)[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly ui: Ui,
    private readonly fight: Fight,
    private readonly actions: PanelActions,
  ) {}

  close() {
    this.root?.destroy();
    this.root = undefined;
    this.drawn = '';
  }

  /** Draws the open tab into `area`, unless it already shows just that. */
  update(area: Rect) {
    const key = JSON.stringify([area, this.tab, this.choosing, this.page, this.state()]);
    if (key !== this.drawn) {
      this.root?.destroy();
      this.root = this.scene.add.container(0, 0).setDepth(51);
      this.bars = [];
      this.drawn = key;
      if (this.tab === 'skills') this.drawSkills(this.root, area);
      else if (this.tab === 'awards') this.drawAwards(this.root, area);
      else if (this.choosing) this.drawChoice(this.root, area, this.choosing);
      else this.drawGear(this.root, area);
    }
    for (const bar of this.bars) bar();
  }

  /** What the open tab depends on, beside the bars. */
  private state(): unknown {
    const { save } = this.fight;
    if (this.tab === 'skills') return SKILLS.map((id) => [save.skills[id], save.coins >= skillCost(save.skills[id]), amount(this.skillAmount(id))]);
    if (this.tab === 'awards') return [save.awards, ...ACHIEVEMENTS.map((a) => amount(save.counts[a.count]))];
    return [SLOTS.map((slot) => [save.gear[slot].step, save.gear[slot].level, canChange(save, slot)]), amount(this.fight.stats.damage), amount(this.fight.stats.health)];
  }

  // ---- gear -------------------------------------------------------------------------------------

  private drawGear(to: Phaser.GameObjects.Container, { x, y, w, h }: Rect) {
    const { ui, scene } = this;
    const { save, stats } = this.fight;
    const foot = 74;
    const row = Math.min(112, (h - foot) / SLOTS.length);
    const values: Record<Slot, string> = {
      weapon: t('damage', { n: amount(stats.damage) }),
      armour: t('health', { n: amount(stats.health) }),
      helmet: t('health', { n: amount(stats.health) }),
      charm: t('skillPower', { n: formatNumber(stats.skill, { maximumFractionDigits: 2 }) }),
    };
    SLOTS.forEach((slot, i) => {
      const item = save.gear[slot];
      const path = pathOf(item);
      const top = y + i * row;
      const pic = row - 14;
      const bw = 104;
      const tx = x + pic + 14;
      const tw = w - pic - bw - 32;
      ui.box(to, x + 2, top + 3, w - 4, row - 6, C.card, { stroke: path ? PATH_COLOUR[path] : C.ink, line: 2 });
      ui.box(to, x + 7, top + 7, pic, pic, C.cardLight, { line: 2 });
      ui.item(to, slot, item.step, path, x + 7 + pic / 2, top + 7 + pic / 2, pic - 2);
      ui.fitText(to, tx, top + 9, tw, itemName(slot, item.step, path), 16, C.text, { fontStyle: 'bold' });
      ui.fitText(to, tx, top + 29, tw, `${t('level', { n: item.level })}/${TOP_LEVEL}  ·  ${values[slot]}`, 13, C.dim);
      if (row > 66) {
        const bar = new Bar(scene, to, tx, top + row - 19, tw, 6, C.blue);
        this.bars.push(() => bar.set(isTop(item) ? 1 : item.xp / xpNeed(item), isTop(item) ? C.gold : C.blue));
      }
      const mid = top + row / 2;
      if (isFinal(item) || item.step === STEPS - 1) {
        ui.fitText(to, x + w - 10 - bw / 2, mid, bw, isFinal(item) ? t('complete') : t('needLevel', { n: TOP_LEVEL }), 14, isFinal(item) ? C.goldText : C.dim, { fontStyle: 'bold' }).setOrigin(0.5);
        return;
      }
      const ready = isTop(item);
      const label = `${t('upgrade')}\n${ready ? amount(upgradeCost(item)) : t('needLevel', { n: TOP_LEVEL })}`;
      ui.button(to, `upgrade-${slot}`, x + w - 10 - bw / 2, mid, bw, Math.min(56, row - 18), label, () => this.pick(slot), { enabled: canChange(save, slot), size: 14 });
      if (ready) ui.icon(to, 'coin', x + w - 22, mid + 9, 13);
    });

    // The balance of the choices made, and the way to the next journey.
    const by = y + SLOTS.length * row + 6;
    const counts = pathCounts(save.gear);
    const all = SLOTS.length * (STEPS - FIRST_CHOICE);
    const path = heroPath(save.gear);
    ui.text(to, x + 4, by, t(path ? `hero-${path}` : 'hero'), 14, C.text, { fontStyle: 'bold' });
    if (save.journey) ui.text(to, x + w - 4, by, t('journeyNumber', { n: save.journey + 1 }), 13, C.dim).setOrigin(1, 0);
    const g = scene.add.graphics();
    g.fillStyle(C.ink).fillRect(x + 2, by + 20, w - 4, 12);
    g.fillStyle(0x4a3c50).fillRect(x + 4, by + 22, w - 8, 8);
    let bx = x + 4;
    for (const p of PATHS) {
      const bw = ((w - 8) * counts[p]) / all;
      g.fillStyle(PATH_COLOUR[p]).fillRect(bx, by + 22, bw, 8);
      bx += bw;
    }
    to.add(g);
    if (canSetOut(save)) ui.button(to, 'journey', x + w / 2, by + 52, w - 40, 30, t('newJourney'), this.actions.journey, { fill: 0x7a3fc0 });
    else ui.fitText(to, x + 4, by + 40, w - 8, t('journeyGoal', { n: SLOTS.filter((s) => isFinal(save.gear[s])).length }), 13, C.dim);
  }

  private pick(slot: Slot) {
    if (this.fight.save.gear[slot].step + 1 >= FIRST_CHOICE) this.choosing = slot;
    else this.actions.change(slot, 'neutral');
  }

  private drawChoice(to: Phaser.GameObjects.Container, { x, y, w, h }: Rect, slot: Slot) {
    const { ui } = this;
    const step = this.fight.save.gear[slot].step + 1;
    ui.fitText(to, x + 4, y + 4, w - 100, t('chooseNext'), 18, C.text, { fontFamily: TITLE_FONT, fontStyle: 'bold' });
    ui.fitText(to, x + 4, y + 28, w - 100, t('chooseHint'), 13, C.dim);
    ui.button(to, 'back', x + w - 44, y + 22, 80, 32, t('back'), () => (this.choosing = null), { fill: C.buttonOff + 0x101010 });
    const row = Math.min(130, (h - 54) / PATHS.length);
    PATHS.forEach((path, i) => {
      const top = y + 52 + i * row;
      const pic = Math.min(row - 14, 108);
      const bw = 92;
      const tx = x + pic + 18;
      const tw = w - pic - bw - 38;
      ui.box(to, x + 2, top + 3, w - 4, row - 6, C.card, { stroke: PATH_COLOUR[path], line: 3 });
      ui.item(to, slot, step, path, x + 9 + pic / 2, top + row / 2, pic);
      const mid = top + row / 2;
      ui.fitText(to, tx, mid - 32, tw, itemName(slot, step, path), 17, C.text, { fontStyle: 'bold' });
      ui.text(to, tx, mid - 10, t(`path-${path}`), 14, `#${PATH_COLOUR[path].toString(16)}`, { fontStyle: 'bold' });
      ui.text(to, tx, mid + 8, t(`perk-${path}`, { p: percent(perkOf(step)) }), 13, C.dim, { wordWrap: { width: tw } });
      ui.button(to, `choose-${path}`, x + w - 10 - bw / 2, mid, bw, 44, t('take'), () => {
        this.choosing = null;
        this.actions.change(slot, path);
      });
    });
  }

  // ---- skills -----------------------------------------------------------------------------------

  private skillAmount(id: SkillId) {
    const { stats, save } = this.fight;
    const force = strength(id, save.skills[id]);
    return id === 'heal' ? stats.health * force * stats.healing : stats.damage * force * stats.skill;
  }

  private drawSkills(to: Phaser.GameObjects.Container, { x, y, w, h }: Rect) {
    const { ui } = this;
    const { save } = this.fight;
    const row = Math.min(112, h / SKILLS.length);
    SKILLS.forEach((id, i) => {
      const top = y + i * row;
      const mid = top + row / 2;
      const pic = Math.min(60, row - 20);
      const bw = 96;
      const tx = x + pic + 20;
      const tw = w - pic - bw - 38;
      const cost = skillCost(save.skills[id]);
      ui.box(to, x + 2, top + 3, w - 4, row - 6, C.card, { line: 2 });
      ui.icon(to, id, x + 10 + pic / 2, mid, pic * 0.86);
      ui.fitText(to, tx, top + 9, tw, `${t(`skill-${id}`)}  ·  ${t('level', { n: save.skills[id] })}`, 16, C.text, { fontStyle: 'bold' });
      const does = ui.text(to, tx, top + 31, t(`does-${id}`, { n: amount(this.skillAmount(id)), p: percent(LOW_HEALTH) }), 13, C.dim, { wordWrap: { width: tw }, lineSpacing: -1 });
      if (does.height > row - 40) does.setScale((row - 40) / does.height);
      ui.button(to, `train-${id}`, x + w - 10 - bw / 2, mid, bw, 50, `${t('train')}\n${amount(cost)}`, () => this.actions.train(id), { enabled: save.coins >= cost, size: 14 });
      ui.icon(to, 'coin', x + w - 22, mid + 9, 13);
    });
  }

  // ---- achievements -----------------------------------------------------------------------------

  private drawAwards(to: Phaser.GameObjects.Container, { x, y, w, h }: Rect) {
    const { ui, scene } = this;
    const { save } = this.fight;
    const perPage = Math.max(3, Math.floor((h - 40) / 58));
    const pages = Math.ceil(ACHIEVEMENTS.length / perPage);
    this.page = Math.min(this.page, pages - 1);
    const row = (h - 40) / perPage;
    ACHIEVEMENTS.slice(this.page * perPage, (this.page + 1) * perPage).forEach((a, i) => {
      const top = y + i * row;
      const level = save.awards[a.id] ?? 0;
      const done = level >= a.levels.length;
      const secret = a.hidden && !level;
      const goal = a.levels[Math.min(level, a.levels.length - 1)];
      const count = Math.min(save.counts[a.count], goal);
      const right = 118;
      ui.box(to, x + 2, top + 2, w - 4, row - 4, done ? 0x4a3d2a : C.card, { line: 2, stroke: level ? C.gold : C.ink });
      ui.text(to, x + 30, top + row / 2, secret ? '❔' : a.icon, 24).setOrigin(0.5);
      ui.fitText(to, x + 56, top + 6, w - 70 - right, secret ? t('awardHidden') : t(`award-${a.id}` as TextKey), 15, C.text, { fontStyle: 'bold' });
      ui.fitText(to, x + 56, top + 25, w - 70 - right, secret ? t('awardHiddenText') : t(`award-${a.id}-text` as TextKey), 13, C.dim);
      a.levels.forEach((_, k) => ui.text(to, x + w - 14 - (a.levels.length - 1 - k) * 17, top + 14, '★', 15, k < level ? C.goldText : '#5d5068').setOrigin(0.5));
      if (secret) return;
      ui.fitText(to, x + w - 10, top + 24, right, done ? t('awardDone') : `${amount(count)} / ${amount(goal)}`, 13, done ? C.goldText : C.text).setOrigin(1, 0);
      const reward = a.reward === 'gold' ? t('reward-gold') : t(`reward-${a.reward}`, { p: percent(STEP) });
      if (row > 60) ui.fitText(to, x + w - 10, top + 41, right, reward, 12, C.dim).setOrigin(1, 0);
      const bar = new Bar(scene, to, x + 56, top + row - 13, w - 70 - right, 4, C.gold);
      bar.set(done ? 1 : count / goal);
    });
    const by = y + h - 18;
    const turn = (by: number) => (this.page = (this.page + by + pages) % pages);
    ui.button(to, 'page-back', x + w / 2 - 80, by, 48, 30, '◀', () => turn(-1));
    ui.text(to, x + w / 2, by, t('page', { n: this.page + 1, all: pages }), 14).setOrigin(0.5);
    ui.button(to, 'page-next', x + w / 2 + 80, by, 48, 30, '▶', () => turn(1));
  }
}
