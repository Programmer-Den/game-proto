import type Phaser from 'phaser';
import { drawOn } from './brush';

/** Turns the drawings into textures, cut to what they cover. */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The area any drawing may cover around its origin. */
const FIELD: Box = { x: -380, y: -460, w: 760, h: 520 };
/** How small a drawing is first drawn to find its edges. */
const LOOK = 0.25;

/** The box all of these drawings fit in. */
export function measure(draws: (() => void)[]): Box {
  const canvas = document.createElement('canvas');
  canvas.width = FIELD.w * LOOK;
  canvas.height = FIELD.h * LOOK;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  drawOn(context);
  context.scale(LOOK, LOOK);
  context.translate(-FIELD.x, -FIELD.y);
  for (const draw of draws) draw();
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  let [left, top, right, bottom] = [width, height, 0, 0];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3] > 2) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
  if (right < left) return { x: 0, y: 0, w: 1, h: 1 };
  const px = (v: number) => v / LOOK;
  return { x: px(left - 1) + FIELD.x, y: px(top - 1) + FIELD.y, w: px(right - left + 3), h: px(bottom - top + 3) };
}

/** Paints a drawing's box into a texture with `res` pixels a unit. */
export function bake(scene: Phaser.Scene, key: string, box: Box, res: number, draw: () => void) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(box.w * res);
  canvas.height = Math.ceil(box.h * res);
  const context = canvas.getContext('2d')!;
  drawOn(context);
  context.scale(res, res);
  context.translate(-box.x, -box.y);
  draw();
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, canvas);
}
