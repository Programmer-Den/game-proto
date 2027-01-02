import { drawBack, drawBackArm, drawBackShin, drawBackThigh, drawFrontShin, drawFrontThigh, drawShoulders, drawTorso, drawWeaponArm, outfit } from './armour';
import { drawPendant } from './charms';
import { drawHead } from './helmets';
import { drawWeapon } from './weapons';
import { px } from './brush';
import { pathOf, type Gear } from '../game/items';

/**
 * The hero in the gear he wears, as parts the scene moves on their own. All parts are drawn at the
 * same origin (between his feet, facing right) and turn around their joint.
 */
export type HeroPart = 'back' | 'backThigh' | 'backShin' | 'frontThigh' | 'frontShin' | 'backArm' | 'torso' | 'arm' | 'shoulders' | 'head';
/** The parts from back to front, each with its joint. */
export const HERO_PARTS: Record<HeroPart, readonly [number, number]> = {
  back: [-4, -108],
  backThigh: [-11, -69],
  backShin: [-15, -42],
  frontThigh: [12, -69],
  frontShin: [17, -42],
  backArm: [-26, -106],
  torso: [0, -66],
  arm: [22, -104],
  shoulders: [0, -108],
  head: [2, -118],
};

export function drawHeroPart(part: HeroPart, gear: Gear) {
  const { weapon, armour, helmet, charm } = gear;
  const o = outfit(armour.step, pathOf(armour));
  switch (part) {
    case 'back':
      return drawBack(o);
    case 'backThigh':
      return drawBackThigh(o);
    case 'backShin':
      return drawBackShin(o);
    case 'frontThigh':
      return drawFrontThigh(o);
    case 'frontShin':
      return drawFrontShin(o);
    case 'backArm':
      return drawBackArm(o);
    case 'torso':
      drawTorso(o);
      return;
    case 'arm':
      return drawWeaponArm(o, () => drawWeapon(weapon.step, pathOf(weapon)));
    case 'shoulders':
      drawShoulders(o);
      return drawPendant(charm.step, pathOf(charm));
    case 'head':
      return px(-4, -143, 1.07, () => drawHead(helmet.step, pathOf(helmet)));
  }
}
