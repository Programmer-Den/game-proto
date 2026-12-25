import Phaser from 'phaser';
import { renderScale } from '../../../../shared/scaling';
import { settings } from '../../../../shared/settings';
import { bake, measure, type Box } from '../art/bake';
import { FOE_ART, pose } from '../art/foes';
import { WINDUP_MS, type Foe } from '../game/fight';
import type { FoeId } from '../game/world';

/** The legs of a walk, back and forth through these pictures, then the weapon raised and brought down. */
const STEPS = [-1, -0.5, 0, 0.5, 1];
const FRAMES = [...STEPS.map((step) => ({ step, arm: 0 })), { step: 0, arm: -0.85 }, { step: 0, arm: 0.5 }];
const STAND = 2;
const RAISED = 5;
const HIT = 6;
const WALK = [0, 1, 2, 3, 4, 3, 2, 1];

const boxes = new Map<FoeId, Box>();

/** Paints an enemy's pictures if they aren't there yet. */
export function bakeFoe(scene: Phaser.Scene, kind: FoeId, scale: number) {
  if (scene.textures.exists(`${kind}-0`)) return;
  const { draw, scale: size } = FOE_ART[kind];
  const posed = FRAMES.map((frame) => () => {
    Object.assign(pose, frame);
    draw();
  });
  const box = measure(posed);
  boxes.set(kind, box);
  const res = Math.min(3, scale * size * renderScale);
  posed.forEach((paint, i) => bake(scene, `${kind}-${i}`, box, res, paint));
  Object.assign(pose, { step: 0, arm: 0 });
}

/** Drops the pictures of enemies that can't come up for now. */
export function dropFoes(scene: Phaser.Scene, keep: readonly FoeId[]) {
  for (const kind of boxes.keys()) {
    if (keep.includes(kind)) continue;
    FRAMES.forEach((_, i) => scene.textures.remove(`${kind}-${i}`));
    boxes.delete(kind);
  }
}

/** An enemy on screen, with its health bar. */
export class FoeView {
  readonly root: Phaser.GameObjects.Container;
  private readonly image: Phaser.GameObjects.Image;
  private readonly bar?: Phaser.GameObjects.Rectangle;
  /** Where it stood at the last two ticks of the fight, to draw it in between. */
  private from: number;
  private to: number;
  private stride = Math.random() * 8;
  private flashMs = 0;
  private hitMs = 0;
  readonly top: number;
  private readonly size: number;

  constructor(
    scene: Phaser.Scene,
    readonly foe: Foe,
  ) {
    const { scale, top } = FOE_ART[foe.kind];
    const box = boxes.get(foe.kind)!;
    this.size = scale;
    this.top = top * scale;
    this.from = this.to = foe.x;
    this.image = scene.add
      .image(0, 0, `${foe.kind}-${STAND}`)
      .setFlipX(true)
      .setDisplaySize(box.w * scale, box.h * scale)
      // Mirrored, the origin counts from the other side.
      .setOrigin((box.x + box.w) / box.w, -box.y / box.h);
    this.root = scene.add.container(0, 0, [this.image]).setDepth(foe.boss ? 10 : 11);
    if (foe.boss) return;
    const y = -this.top - 14;
    this.bar = scene.add.rectangle(-28, y, 56, 6, 0xe2453a).setOrigin(0, 0.5);
    this.root.add([scene.add.rectangle(0, y, 62, 12, 0x0d0a10), this.bar]);
  }

  /** The fight moved on a tick. */
  tick() {
    this.from = this.to;
    this.to = this.foe.x;
  }

  /** Distance to the hero right now, `part` of the way to the next tick. */
  at(part: number) {
    return this.from + (this.to - this.from) * part + FOE_ART[this.foe.kind].room;
  }

  flash() {
    if (!settings.reduceMotion) this.flashMs = 80;
  }
  hit() {
    this.hitMs = 200;
  }

  update(dt: number) {
    const { foe, image } = this;
    this.stride += dt * (foe.stats.pace / 145) * 0.012;
    this.hitMs -= dt;
    const raising = !foe.walking && foe.hitIn < WINDUP_MS;
    const frame = this.hitMs > 0 ? HIT : raising ? RAISED : foe.walking ? WALK[Math.floor(this.stride) % WALK.length] : STAND;
    image.setTexture(`${foe.kind}-${frame}`);
    // It leans back to strike and lunges as it hits; standing, it breathes.
    const charge = raising ? 1 - Math.max(0, foe.hitIn) / WINDUP_MS : 0;
    const lunge = this.hitMs > 0 ? Math.sin((this.hitMs / 200) * Math.PI) : 0;
    image.x = charge * 14 - lunge * 34;
    image.rotation = charge * 0.09 - lunge * 0.1;
    const breath = Math.sin(this.stride * (foe.walking ? 1.57 : 0.5)) * (foe.walking ? 0.03 : 0.018);
    const box = boxes.get(foe.kind)!;
    image.setDisplaySize(box.w * this.size * (1 - breath), box.h * this.size * (1 + breath));
    if (this.bar) this.bar.width = 56 * Phaser.Math.Clamp(foe.hp / foe.stats.hp, 0, 1);
    if (this.flashMs <= 0) return;
    this.flashMs -= dt;
    // All white would be glaring on something as big as a boss.
    if (this.flashMs > 0) image.setTint(foe.boss ? 0xffb0a0 : 0xffffff).setTintMode(foe.boss ? Phaser.TintModes.MULTIPLY : Phaser.TintModes.FILL);
    else image.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
  }

  /** Burning and cursed enemies are tinted. */
  mark() {
    if (this.flashMs > 0) return;
    const { foe } = this;
    this.image.setTint(foe.burnMs > 0 ? 0xffb080 : foe.curseMs > 0 ? 0xc89aff : 0xffffff);
  }

  /** It topples and fades. */
  die(scene: Phaser.Scene) {
    if (this.bar) this.root.each((o: Phaser.GameObjects.GameObject) => o !== this.image && (o as Phaser.GameObjects.Rectangle).setVisible(false));
    this.image.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    scene.tweens.add({ targets: this.image, rotation: 0.9, y: 14, alpha: 0, duration: this.foe.boss ? 900 : 360, ease: 'Quad.in', onComplete: () => this.root.destroy() });
  }
}
