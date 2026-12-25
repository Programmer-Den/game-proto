import { gainCoins, gainHeroXp, gainItemXp, heroStats, type Stats } from './hero';
import { heroPath, type Slot } from './items';
import { trackPace } from './away';
import type { Save } from './save';
import { AUTO_AFTER, COOLDOWN, SKILLS, strength, type SkillId } from './skills';
import {
  campOf,
  CAMP_EVERY,
  foeStats,
  FOES_PER_STAGE,
  isBossStage,
  nextStage,
  REGION_FOES,
  REGIONS,
  regionOf,
  spawnEvery,
  STAGES,
  type FoeId,
  type FoeStats,
} from './world';

/**
 * The walk and the fights, in fixed steps of `TICK_MS`. It knows nothing of the screen: enemies have
 * a distance to the hero in world units, and everything that happens is told as events, which the
 * scene draws and plays.
 */

export const TICK_MS = 50;
/** World units the hero walks a second; 100 of them are a metre walked. */
export const HERO_PACE = 170;
/** How close an enemy has to be for the hero to hit it, and for it to stop. */
const REACH = 125;
export const BOSS_REACH = 215;
/** The room an enemy keeps to the one before it. */
const QUEUE_GAP = 105;
/** Only the first two in the queue can hit the hero. */
const ATTACKERS = 2;
const WHIRL_REACH = 340;
export const HERO_HIT_MS = 900;
/** The time an enemy raises its weapon before it hits: the moment to tap Heavy strike. */
export const WINDUP_MS = 700;
const FOE_REST_MS = 1500;
const BOSS_REST_MS = 1900;
const BURN_MS = 4000;
const CURSE_MS = 5000;
/** Health back a second while no enemy is near, and at the end of a stage. */
const WALK_REGEN = 0.04;
const STAGE_REGEN = 0.25;
/** The heal fires on its own below this share of health; below the second, a tap restores double. */
const HEAL_BELOW = 0.65;
export const LOW_HEALTH = 0.45;
const LOOT_CHANCE = 0.35;
const FALL_MS = 2600;
const CAMP_MS = 2400;
const CLEAR_MS = 900;

export interface Foe {
  id: number;
  kind: FoeId;
  boss: boolean;
  hp: number;
  stats: FoeStats;
  /** World units from the hero. */
  x: number;
  /** Counts down to the next hit; within `WINDUP_MS` of it the weapon is raised. */
  hitIn: number;
  walking: boolean;
  burnMs: number;
  burn: number;
  curseMs: number;
}

export type FightEvent =
  | { kind: 'spawn'; foe: Foe }
  | { kind: 'swing' }
  | { kind: 'foeHurt'; foe: Foe; amount: number; crit: boolean; by: SkillId | 'sword' | 'burn' }
  | { kind: 'foeHit'; foe: Foe; amount: number; blocked: boolean }
  | { kind: 'slain'; foe: Foe; coins: number; loot: boolean }
  | { kind: 'skill'; id: SkillId; perfect: boolean; amount: number }
  | { kind: 'levelUp' }
  | { kind: 'itemUp'; slot: Slot }
  | { kind: 'stage'; region: boolean }
  | { kind: 'boss'; foe: Foe }
  | { kind: 'bossDown'; foe: FoeId }
  | { kind: 'camp'; sold: number }
  | { kind: 'fallen' };

export type Phase = 'walk' | 'camp' | 'clear' | 'fallen';

export class Fight {
  stats: Stats;
  hp: number;
  foes: Foe[] = [];
  phase: Phase = 'walk';
  /** Milliseconds left of a rest, a cleared stage or a fall. */
  private phaseMs = 0;
  spawned = 0;
  slain = 0;
  /** World units walked since the page opened, for the scrolling world. */
  walked = 0;
  /** Whether the hero walks right now. */
  walking = true;
  /** Milliseconds until each skill is ready; below 0 it has been ready that long. */
  readyIn: Record<SkillId, number> = { strike: 3000, whirl: 6000, heal: 5000, bolt: 4000 };
  /** Damage the shield of a light hero still takes. */
  shield = 0;
  events: FightEvent[] = [];
  /** Where enemies appear, just past the right edge of the view. */
  spawnX = 1200;
  private spawnIn = 600;
  /** Milliseconds until the hero can hit again. */
  hitIn = 0;
  private nextId = 1;
  private paceMs = 0;
  private earned = { coins: 0, xp: 0, itemXp: 0 };

  constructor(
    readonly save: Save,
    /** Times the enemies' health and damage, from the difficulty. */
    private readonly foePower = 1,
    private readonly random: () => number = Math.random,
  ) {
    this.stats = heroStats(save);
    this.hp = this.stats.health;
  }

  get stage() {
    return this.save.stage;
  }
  get boss() {
    return this.foes.find((f) => f.boss);
  }
  get path() {
    return heroPath(this.save.gear);
  }

  /** Works the hero's numbers out again after a purchase or a new level; his share of health stays. */
  refresh() {
    const share = this.hp / this.stats.health;
    this.stats = heroStats(this.save);
    this.hp = this.stats.health * share;
  }

  /** Starts the save's stage over with a rested hero, as on a new journey. */
  restart() {
    this.foes = [];
    this.stats = heroStats(this.save);
    this.hp = this.stats.health;
    this.shield = 0;
    this.enterStage();
  }

  tick() {
    const dt = TICK_MS;
    this.paceMs += dt;
    if (this.paceMs >= 5000) {
      trackPace(this.save, this.paceMs, this.earned);
      this.paceMs = 0;
      this.earned = { coins: 0, xp: 0, itemXp: 0 };
    }
    for (const id of SKILLS) this.readyIn[id] -= dt;
    if (this.phase !== 'walk') {
      this.phaseMs -= dt;
      this.walking = this.phase === 'clear';
      if (this.walking) this.walk(dt);
      if (this.phaseMs <= 0) this.endPhase();
      return;
    }
    this.spawn(dt);
    this.moveFoes(dt);
    this.heroActs(dt);
    this.foesAct(dt);
    this.autoSkills();
    if (this.hp <= 0) this.fall();
    else if (this.foes.length === 0 && this.spawned >= this.quota) this.clear();
  }

  private get quota() {
    return isBossStage(this.stage) ? 1 : FOES_PER_STAGE;
  }

  private spawn(dt: number) {
    if (this.spawned >= this.quota) return;
    this.spawnIn -= dt;
    if (this.spawnIn > 0) return;
    this.spawnIn = spawnEvery(this.stage);
    this.spawned++;
    const region = REGION_FOES[regionOf(this.stage)];
    const boss = isBossStage(this.stage);
    // The heavier enemies of a region join in stage by stage.
    const kinds = Math.min(3, 1 + Math.floor((this.stage % STAGES) / 2) + (this.stage >= STAGES ? 1 : 0));
    const kind = boss ? region.boss : region.foes[Math.floor(this.random() * kinds)];
    const stats = foeStats(kind, this.stage, this.save.journey);
    stats.hp *= this.foePower;
    stats.atk *= this.foePower;
    const last = this.foes[this.foes.length - 1];
    const foe: Foe = {
      id: this.nextId++,
      kind,
      boss,
      hp: stats.hp,
      stats,
      x: Math.max(this.spawnX, last ? last.x + QUEUE_GAP : 0),
      hitIn: WINDUP_MS + 300,
      walking: true,
      burnMs: 0,
      burn: 0,
      curseMs: 0,
    };
    this.foes.push(foe);
    this.events.push({ kind: boss ? 'boss' : 'spawn', foe });
  }

  private reachOf(foe: Foe) {
    return foe.boss ? BOSS_REACH : REACH;
  }

  private walk(dt: number) {
    const step = (HERO_PACE * dt) / 1000;
    this.walked += step;
    this.save.counts.metres += step / 100;
    return step;
  }

  private moveFoes(dt: number) {
    const first = this.foes[0];
    // The hero walks on until the first enemy is in reach; he waits for a boss where he stands.
    this.walking = !first || (!first.boss && first.x > this.reachOf(first));
    const step = this.walking ? this.walk(dt) : 0;
    if (!first || first.x > REACH * 2.5) this.heal(this.stats.health * WALK_REGEN * (dt / 1000));
    let stop = 0;
    for (const foe of this.foes) {
      stop = Math.max(stop, this.reachOf(foe));
      const before = foe.x - step;
      foe.x = Math.max(Math.min(stop, before), before - (foe.stats.pace * dt) / 1000);
      foe.walking = foe.x > stop;
      stop = foe.x + QUEUE_GAP;
    }
  }

  private heroActs(dt: number) {
    this.hitIn -= dt;
    const first = this.foes[0];
    if (!first || first.x > this.reachOf(first) || this.hitIn > 0) return;
    this.hitIn = HERO_HIT_MS;
    this.events.push({ kind: 'swing' });
    this.strikeFoe(first, this.stats.damage, 'sword');
  }

  /** Hurts an enemy; a critical hit counts double and a curse a quarter more. */
  private strikeFoe(foe: Foe, damage: number, by: SkillId | 'sword' | 'burn') {
    if (foe.hp <= 0) return;
    const crit = by !== 'burn' && this.random() < this.stats.crit;
    const amount = damage * (0.9 + this.random() * 0.2) * (crit ? 2 : 1) * (foe.curseMs > 0 ? 1.25 : 1);
    foe.hp -= amount;
    this.events.push({ kind: 'foeHurt', foe, amount, crit, by });
    // Dark skills drain life on top of what the gear steals.
    const drain = this.stats.lifesteal + (this.path === 'dark' && by !== 'sword' && by !== 'burn' ? 0.06 : 0);
    if (drain) this.heal(Math.min(amount, foe.stats.hp) * drain);
    if (foe.hp <= 0) this.slay(foe, by);
  }

  private slay(foe: Foe, by: SkillId | 'sword' | 'burn') {
    const { save } = this;
    this.foes = this.foes.filter((f) => f !== foe);
    this.slain++;
    save.counts.slain++;
    if (foe.kind === 'slime') save.counts.slimes++;
    // A neutral hero's skills find half as many coins again.
    const lucky = this.path === 'neutral' && by !== 'sword' && by !== 'burn' ? 1.5 : 1;
    const coins = Math.max(1, Math.round(foe.stats.coins * this.stats.coins * lucky));
    const loot = foe.boss || this.random() < LOOT_CHANCE;
    if (loot) save.loot += foe.stats.loot * this.stats.coins;
    const itemXp = foe.stats.itemXp * this.stats.itemXp;
    gainCoins(save, coins);
    this.earned.coins += coins + (loot ? foe.stats.loot * this.stats.coins : 0);
    this.earned.xp += foe.stats.xp;
    this.earned.itemXp += itemXp;
    this.events.push({ kind: 'slain', foe, coins, loot });
    const levels = gainHeroXp(save, foe.stats.xp);
    const items = gainItemXp(save, itemXp);
    if (levels) this.events.push({ kind: 'levelUp' });
    for (const slot of items) this.events.push({ kind: 'itemUp', slot });
    if (levels || items.length) this.refresh();
    if (foe.boss) {
      save.counts.bosses++;
      this.events.push({ kind: 'bossDown', foe: foe.kind });
    }
  }

  private foesAct(dt: number) {
    for (const foe of [...this.foes]) {
      foe.curseMs -= dt;
      if (foe.burnMs > 0) {
        foe.burnMs -= dt;
        // Burning hurts once every half second.
        if (foe.burnMs % 500 < dt) this.strikeFoe(foe, foe.burn, 'burn');
      }
    }
    this.foes.slice(0, ATTACKERS).forEach((foe) => {
      if (foe.walking) return;
      foe.hitIn -= dt;
      if (foe.hitIn > 0) return;
      foe.hitIn = WINDUP_MS + (foe.boss ? BOSS_REST_MS : FOE_REST_MS);
      let amount = foe.stats.atk * (0.9 + this.random() * 0.2);
      const blocked = Math.min(this.shield, amount);
      this.shield -= blocked;
      amount -= blocked;
      this.hp -= amount;
      this.events.push({ kind: 'foeHit', foe, amount, blocked: blocked > 0 });
    });
  }

  private heal(amount: number) {
    this.hp = Math.min(this.stats.health, this.hp + amount);
  }

  // ---- skills -----------------------------------------------------------------------------------

  /** The enemies a whirl reaches. */
  private get near() {
    return this.foes.filter((f) => f.x <= WHIRL_REACH);
  }

  /** Whether using a skill does anything right now. */
  usable(id: SkillId) {
    if (this.phase !== 'walk' || this.readyIn[id] > 0) return false;
    const first = this.foes[0];
    if (id === 'heal') return this.hp < this.stats.health * 0.95;
    if (!first) return false;
    if (id === 'strike') return first.x <= this.reachOf(first);
    if (id === 'whirl') return this.near.length > 0;
    return first.x <= this.spawnX - 60;
  }

  /** Whether a tap right now would be well timed. */
  goodMoment(id: SkillId) {
    if (!this.usable(id)) return false;
    if (id === 'strike') return this.foes.slice(0, ATTACKERS).some((f) => !f.walking && f.hitIn <= WINDUP_MS);
    if (id === 'whirl') return this.near.length >= 2 || !!this.boss;
    if (id === 'heal') return this.hp < this.stats.health * LOW_HEALTH;
    return this.foes[0].burnMs <= 0;
  }

  /** The player taps a skill; false when it isn't ready or has nothing to do. */
  tap(id: SkillId) {
    if (!this.usable(id)) return false;
    const perfect = this.goodMoment(id);
    if (perfect) this.save.counts.perfect++;
    this.use(id, perfect);
    return true;
  }

  private autoSkills() {
    for (const id of SKILLS) {
      if (this.readyIn[id] > -AUTO_AFTER || !this.usable(id)) continue;
      if (id === 'heal' && this.hp > this.stats.health * HEAL_BELOW) continue;
      this.use(id, false);
    }
  }

  private use(id: SkillId, perfect: boolean) {
    this.readyIn[id] = COOLDOWN[id];
    const force = strength(id, this.save.skills[id]);
    const damage = this.stats.damage * force * this.stats.skill;
    const first = this.foes[0];
    const path = this.path;
    const event: FightEvent = { kind: 'skill', id, perfect, amount: 0 };
    this.events.push(event);
    if (id === 'heal') {
      event.amount = Math.min(this.stats.health - this.hp, this.stats.health * force * this.stats.healing * (perfect ? 2 : 1));
      this.heal(event.amount);
      if (path === 'light') this.shield = this.stats.health * 0.15;
      return;
    }
    const hit = id === 'whirl' ? this.near : [first];
    for (const foe of hit) {
      if (path === 'dark') foe.curseMs = CURSE_MS;
      if (id === 'bolt' && perfect) {
        foe.burnMs = BURN_MS;
        foe.burn = damage * 0.12;
      }
      this.strikeFoe(foe, damage * (id === 'strike' && perfect ? 2 : 1), id);
      if (id === 'whirl' && perfect) this.strikeFoe(foe, damage, id);
    }
    // Light skills mend the hero a little.
    if (path === 'light') this.heal(this.stats.health * 0.04);
  }

  // ---- stages -----------------------------------------------------------------------------------

  private clear() {
    this.phase = 'clear';
    this.phaseMs = CLEAR_MS;
    this.heal(this.stats.health * STAGE_REGEN);
  }

  private fall() {
    this.hp = 0;
    this.save.counts.falls++;
    this.phase = 'fallen';
    this.phaseMs = FALL_MS;
    this.events.push({ kind: 'fallen' });
  }

  private endPhase() {
    if (this.phase === 'camp') {
      this.phase = 'walk';
      return;
    }
    const { save } = this;
    if (this.phase === 'fallen') {
      save.stage = campOf(save.stage);
      this.foes = [];
      this.hp = this.stats.health;
    } else save.stage = nextStage(save.stage);
    this.enterStage();
  }

  private enterStage() {
    const { save } = this;
    this.spawned = 0;
    this.slain = 0;
    this.spawnIn = 600;
    this.phase = 'walk';
    save.counts.regions = Math.max(save.counts.regions, REGIONS.indexOf(regionOf(save.stage)) + 1);
    this.events.push({ kind: 'stage', region: save.stage % STAGES === 0 });
    if (save.stage % CAMP_EVERY !== 0) return;
    // A campfire: the loot is sold and the hero rests.
    const sold = Math.round(save.loot);
    save.loot = 0;
    gainCoins(save, sold);
    this.hp = this.stats.health;
    this.phase = 'camp';
    this.phaseMs = CAMP_MS;
    this.walking = false;
    this.events.push({ kind: 'camp', sold });
  }
}
