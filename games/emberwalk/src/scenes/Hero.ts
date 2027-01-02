import Phaser from 'phaser';
import { renderScale } from '../../../../shared/scaling';
import { bake, measure } from '../art/bake';
import { legAt, sole, STRIDE } from '../art/gait';
import { drawHeroPart, HERO_PARTS, type HeroPart } from '../art/hero';
import { HERO_HIT_MS, HERO_PACE } from '../game/fight';
import { itemId, pathOf, SLOTS, type Gear } from '../game/items';

const PARTS = Object.keys(HERO_PARTS) as HeroPart[];
export const HERO_SCALE = 0.86;
/** Strides a millisecond, so that the foot on the ground keeps up with it. */
const STRIDES = HERO_PACE / 1000 / HERO_SCALE / STRIDE;
const LEGS = [
  { thigh: 'frontThigh', shin: 'frontShin', half: 0 },
  { thigh: 'backThigh', shin: 'backShin', half: 0.5 },
] as const;
/** The parts that ride on the hips. */
const UPPER = ['back', 'backArm', 'torso', 'arm', 'shoulders', 'head'] as const;
/** How long the weapon takes up before a hit and back after it. */
const RAISE_MS = 240;
const RECOVER_MS = 300;

/** The hero on screen: his parts, put together and moved by what he does. */
export class Hero {
  readonly root: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Container;
  private readonly parts: Record<HeroPart, Phaser.GameObjects.Image>;
  private worn = '';
  private baked = 0;
  /** Strides walked; the front foot lands at every whole one. */
  private stride = 0;
  /** 0 standing to 1 in full stride. */
  private gait = 0;
  private sinceHit = 9999;
  private spinMs = 0;
  private flashMs = 0;
  /** 0 standing to 1 lying on the ground. */
  private down = 0;

  constructor(private readonly scene: Phaser.Scene) {
    const shadow = scene.add.ellipse(4, 1, 96, 18, 0x000000, 0.36);
    this.parts = Object.fromEntries(PARTS.map((part) => [part, scene.add.image(...HERO_PARTS[part], '__DEFAULT')])) as Record<HeroPart, Phaser.GameObjects.Image>;
    this.body = scene.add.container(0, 0, PARTS.map((part) => this.parts[part]));
    this.root = scene.add.container(0, 0, [shadow, this.body]).setDepth(12);
  }

  /** Paints the parts anew when the gear (or the size on screen) changed. */
  wear(gear: Gear, scale: number) {
    const res = Math.min(3, scale * HERO_SCALE * renderScale);
    const worn = SLOTS.map((slot) => itemId(slot, gear[slot].step, pathOf(gear[slot]))).join() + res;
    if (worn === this.worn) return;
    this.worn = worn;
    this.baked++;
    for (const part of PARTS) {
      const image = this.parts[part];
      const old = image.texture.key;
      const draw = () => drawHeroPart(part, gear);
      const box = measure([draw]);
      const key = `hero-${part}-${this.baked}`;
      bake(this.scene, key, box, res, draw);
      const [x, y] = HERO_PARTS[part];
      image.setTexture(key).setDisplaySize(box.w, box.h).setOrigin((x - box.x) / box.w, (y - box.y) / box.h);
      if (old.startsWith('hero-')) this.scene.textures.remove(old);
    }
  }

  swing() {
    this.sinceHit = 0;
  }
  spin() {
    this.spinMs = 420;
  }
  flash() {
    this.flashMs = 90;
  }

  /** Sets the legs to where the stride is and the body to the height they carry it at; returns how far it is lifted. */
  private walk() {
    const { parts, gait } = this;
    let height = 0;
    for (const { thigh, shin, half } of LEGS) {
      const { hip, knee } = legAt(this.stride + half);
      const pose = { hip: hip * gait, knee: knee * gait };
      height = Math.max(height, sole(pose).y);
      const [hx, hy] = HERO_PARTS[thigh];
      const [kx, ky] = HERO_PARTS[shin];
      parts[thigh].rotation = pose.hip;
      const cos = Math.cos(pose.hip);
      const sin = Math.sin(pose.hip);
      parts[shin].setPosition(hx + (kx - hx) * cos - (ky - hy) * sin, hy + (kx - hx) * sin + (ky - hy) * cos).setRotation(pose.hip + pose.knee);
    }
    // Standing, his back foot points back; walking, both point ahead.
    parts.backShin.scaleX = Math.abs(parts.backShin.scaleX) * (gait > 0.15 ? -1 : 1);
    const lift = height - sole({ hip: 0, knee: 0 }).y;
    this.body.y = -lift;
    // The rest of him bobs a little more than the hips.
    for (const part of UPPER) parts[part].y = HERO_PARTS[part][1] - lift * 1.2;
    return lift;
  }

  /** `engaged` is whether an enemy is in reach, so the next hit is coming. */
  update(dt: number, state: { walking: boolean; engaged: boolean; fallen: boolean }) {
    const { parts } = this;
    this.sinceHit += dt;
    this.spinMs = Math.max(0, this.spinMs - dt);
    // He sets off from the pose in which the front foot passes under him.
    if (this.gait < 0.02) this.stride = 0.25;
    this.gait += ((state.walking ? 1 : 0) - this.gait) * (1 - 0.8 ** (dt / 16));
    if (state.walking) this.stride += dt * STRIDES;
    const lift = this.walk();
    // 1 with the front leg ahead, -1 with the back leg ahead.
    const step = Math.cos(this.stride * Math.PI * 2) * this.gait;
    const ease = 1 - 0.72 ** (dt / 16);
    const turn = (part: HeroPart, to: number) => (parts[part].rotation += (to - parts[part].rotation) * ease);
    // Each arm swings against the leg on its side.
    parts.backArm.rotation = -step * 0.55;
    turn('back', Math.sin(this.scene.time.now / 420) * 0.03 + this.gait * (0.07 + lift * 0.02));
    turn('head', this.gait * 0.03 + Math.sin(this.scene.time.now / 700) * 0.02 * (1 - this.gait));

    const next = HERO_HIT_MS - this.sinceHit;
    let arm = state.walking ? step * 0.14 : Math.sin(this.scene.time.now / 600) * 0.04;
    if (this.sinceHit < RECOVER_MS) arm = 0.55 * (1 - this.sinceHit / RECOVER_MS);
    else if (state.engaged && next < RAISE_MS && next > -80) arm = -1.9 * Phaser.Math.Clamp(1 - next / RAISE_MS, 0, 1);
    parts.arm.rotation = this.sinceHit < 70 ? 0.55 : parts.arm.rotation + (arm - parts.arm.rotation) * (1 - 0.5 ** (dt / 16));

    this.body.scaleX = this.spinMs > 0 ? Math.cos((this.spinMs / 420) * Math.PI * 4) : 1;
    this.down += ((state.fallen ? 1 : 0) - this.down) * (1 - 0.86 ** (dt / 16));
    this.body.rotation = -this.down * 1.45;
    if (this.flashMs > 0) {
      this.flashMs -= dt;
      for (const part of PARTS) if (this.flashMs > 0) parts[part].setTint(0xff8a7a);
      else parts[part].clearTint();
    }
  }
}
