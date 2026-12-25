import { advance, isTop, STEPS, upgradeCost, type Path, type Slot } from './items';
import { skillCost, type SkillId } from './skills';
import type { Save } from './save';

/** What the player buys; each returns false when it can't be bought. */

export const canChange = (save: Save, slot: Slot) => {
  const item = save.gear[slot];
  return isTop(item) && item.step < STEPS - 1 && save.coins >= upgradeCost(item);
};

export function changeItem(save: Save, slot: Slot, path: Path) {
  if (!canChange(save, slot)) return false;
  save.coins -= upgradeCost(save.gear[slot]);
  advance(save.gear[slot], path);
  save.counts.changes++;
  return true;
}

export function trainSkill(save: Save, id: SkillId) {
  const cost = skillCost(save.skills[id]);
  if (save.coins < cost) return false;
  save.coins -= cost;
  save.skills[id]++;
  save.counts.trained++;
  return true;
}
