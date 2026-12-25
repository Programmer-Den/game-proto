import Phaser from 'phaser';
import { ui as sound } from '../../../../shared/audio';
import { renderScale } from '../../../../shared/scaling';
import { bake } from '../art/bake';
import { ICONS, type IconId } from '../art/icons';
import { drawItem, ITEM_BOX } from '../art/items';
import { itemId, type Path, type Slot } from '../game/items';

/** The look of Emberwalk's bars, buttons and panels, and what they are built from. */

export const FONT = '"Trebuchet MS", Verdana, sans-serif';
export const TITLE_FONT = '"Palatino Linotype", Palatino, Georgia, serif';
export const C = {
  ink: 0x0d0a10,
  panel: 0x221b2f,
  card: 0x32283f,
  cardLight: 0x43364f,
  gold: 0xffc93a,
  red: 0xd8402f,
  green: 0x4ad07a,
  blue: 0x4aa8ff,
  button: 0xb8552a,
  buttonOff: 0x4a4056,
  text: '#f6ecd8',
  dim: '#b3a5b8',
  goldText: '#ffd45a',
};
export const PATH_COLOUR: Record<Path, number> = { light: 0xffd76a, neutral: 0x46cdd8, dark: 0xb06aff };

export type Spot = { x: number; y: number; w: number; h: number };
type Group = Phaser.GameObjects.Container;

/** Icons and items are painted once, at this many view pixels across. */
const ICON_SIZE = 64;

export class Ui {
  /** Every button on screen by id, its middle and size in view pixels; read by the playthrough. */
  readonly buttons: Record<string, Spot> = {};

  constructor(private readonly scene: Phaser.Scene) {}

  text(to: Group | null, x: number, y: number, content: string, size: number, colour = C.text, style: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}) {
    const text = this.scene.add.text(x, y, content, { fontFamily: FONT, fontSize: `${size}px`, color: colour, ...style });
    to?.add(text);
    return text;
  }

  /** Text shrunk until it fits a width. */
  fitText(to: Group | null, x: number, y: number, width: number, content: string, size: number, colour = C.text, style: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}) {
    const text = this.text(to, x, y, content, size, colour, style);
    if (text.width > width) text.setScale(width / text.width);
    return text;
  }

  icon(to: Group | null, id: IconId, x: number, y: number, size: number) {
    const key = `icon-${id}`;
    if (!this.scene.textures.exists(key)) bake(this.scene, key, { x: -50, y: -64, w: 100, h: 100 }, (ICON_SIZE / 60) * renderScale, ICONS[id]);
    // The drawings are about 60 units big in a picture of 100, a little below its middle.
    const image = this.scene.add.image(x, y, key).setOrigin(0.5, 0.64).setDisplaySize((size / 60) * 100, (size / 60) * 100);
    to?.add(image);
    return image;
  }

  item(to: Group | null, slot: Slot, step: number, path: Path | undefined, x: number, y: number, size: number) {
    const key = `item-${itemId(slot, step, path)}`;
    const half = ITEM_BOX / 2;
    if (!this.scene.textures.exists(key)) bake(this.scene, key, { x: -half, y: -half, w: ITEM_BOX, h: ITEM_BOX }, (ICON_SIZE / ITEM_BOX) * renderScale, () => drawItem(slot, step, path));
    const image = this.scene.add.image(x, y, key).setDisplaySize(size, size);
    to?.add(image);
    return image;
  }

  box(to: Group | null, x: number, y: number, w: number, h: number, fill: number, { radius = 8, line = 3, stroke = C.ink, alpha = 1 } = {}) {
    const g = this.scene.add.graphics();
    g.fillStyle(fill, alpha).fillRoundedRect(x, y, w, h, radius);
    if (line) g.lineStyle(line, stroke).strokeRoundedRect(x, y, w, h, radius);
    to?.add(g);
    return g;
  }

  /** A button around a middle point. Tapped while `enabled` is false it only buzzes. */
  button(to: Group | null, id: string, x: number, y: number, w: number, h: number, label: string, act: () => void, { enabled = true, fill = C.button, size = 15 } = {}) {
    const g = this.scene.add.graphics();
    const colour = enabled ? fill : C.buttonOff;
    g.fillStyle(C.ink).fillRoundedRect(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, 9);
    g.fillStyle(Phaser.Display.Color.ValueToColor(colour).darken(28).color).fillRoundedRect(x - w / 2, y - h / 2, w, h, 7);
    g.fillStyle(colour).fillRoundedRect(x - w / 2, y - h / 2, w, h - 4, 7);
    to?.add(g);
    const text = this.text(to, x, y - 2, label, size, enabled ? '#ffffff' : C.dim, { fontStyle: 'bold', align: 'center' }).setOrigin(0.5);
    if (text.width > w - 10) text.setScale((w - 10) / text.width);
    this.zone(to, id, x, y, w, h, () => {
      sound(enabled ? 'click' : 'refuse');
      if (enabled) act();
    });
    return text;
  }

  /** A place to tap; at least 40 view pixels tall for a thumb where there is room. */
  zone(to: Group | null, id: string, x: number, y: number, w: number, h: number, act: () => void) {
    const zone = this.scene.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation();
      act();
    });
    const spot = { x, y, w, h };
    this.buttons[id] = spot;
    zone.once('destroy', () => {
      if (this.buttons[id] === spot) delete this.buttons[id];
    });
    to?.add(zone);
    return zone;
  }
}

/** A bar that fills from the left. */
export class Bar {
  private readonly fill: Phaser.GameObjects.Rectangle;
  constructor(scene: Phaser.Scene, to: Phaser.GameObjects.Container, x: number, y: number, private readonly w: number, h: number, colour: number) {
    to.add(scene.add.rectangle(x - 2, y - 2, w + 4, h + 4, C.ink).setOrigin(0));
    to.add(scene.add.rectangle(x, y, w, h, 0x4a3c50).setOrigin(0));
    this.fill = scene.add.rectangle(x, y, w, h, colour).setOrigin(0);
    to.add(this.fill);
    to.add(scene.add.rectangle(x, y, w, Math.max(1, h * 0.3), 0xffffff, 0.22).setOrigin(0));
  }
  set(share: number, colour?: number) {
    this.fill.width = this.w * Phaser.Math.Clamp(share, 0, 1);
    if (colour !== undefined) this.fill.fillColor = colour;
  }
}
