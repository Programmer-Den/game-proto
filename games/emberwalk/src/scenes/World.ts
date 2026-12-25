import type Phaser from 'phaser';
import { renderScale } from '../../../../shared/scaling';
import { bake } from '../art/bake';
import { drawLayer, drawSky, GROUND_DEPTH, SCENERY, TILE } from '../art/worlds';
import type { RegionId } from '../game/world';

/** How fast each layer passes, as a share of the hero's pace, from back to front. */
const LAYERS = [
  { id: 'far', speed: 0.12 },
  { id: 'near', speed: 0.4 },
  { id: 'ground', speed: 1 },
] as const;

/** The scenery of the region the hero is in, scrolling past him. */
export class World {
  private sky?: Phaser.GameObjects.Image;
  private tiles: Phaser.GameObjects.Image[][] = [];
  private region?: RegionId;

  constructor(private readonly scene: Phaser.Scene) {}

  /** Paints a region for a view `w` wide with the ground line at `ground`, at `scale` view pixels a unit. */
  show(region: RegionId, w: number, ground: number, scale: number) {
    this.sky?.destroy();
    this.tiles.flat().forEach((image) => image.destroy());
    const { scene } = this;
    const wide = w / scale;
    const tall = ground / scale;
    // The sky is smooth, so it needs few pixels.
    bake(scene, 'sky', { x: 0, y: 0, w: wide, h: tall + 60 }, Math.min(1, scale * renderScale), () => drawSky(region, wide, tall + 60, tall));
    this.sky = scene.add.image(0, 0, 'sky').setOrigin(0).setDisplaySize(w, ground + 60 * scale).setDepth(0);
    this.tiles = LAYERS.map(({ id }, depth) => {
      const h = id === 'ground' ? SCENERY + GROUND_DEPTH : SCENERY + 40;
      // On a region change only; a new shape of the same region keeps its pictures.
      // The tile is a whole number of pixels wide, or its half-covered last column shows as a seam.
      const res = Math.ceil(TILE * Math.min(3, scale * renderScale)) / TILE;
      if (region !== this.region) bake(scene, id, { x: 0, y: 0, w: TILE, h }, res, () => drawLayer(region, id));
      return Array.from({ length: Math.ceil(wide / TILE) + 1 }, () =>
        scene.add.image(0, ground - SCENERY * scale, id).setOrigin(0).setDisplaySize(TILE * scale + 1.5, h * scale).setDepth(depth + 1),
      );
    });
    this.region = region;
  }

  /** Moves the layers to where the view has come, in world units. */
  scroll(at: number, scale: number) {
    this.tiles.forEach((row, i) => {
      const x = at * LAYERS[i].speed;
      const first = Math.floor(x / TILE);
      row.forEach((image, k) => {
        // Every second tile is mirrored, so its edges meet the next one's.
        image.setFlipX((first + k) % 2 !== 0).setX(((first + k) * TILE - x) * scale);
      });
    });
  }
}
