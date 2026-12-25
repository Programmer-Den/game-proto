import type { Translation } from '../../../../shared/i18n';
import type en from './en';

/** Only the texts spelled differently in US English. */
const enUS: Partial<Translation<typeof en>> = {
  'slot-armour': 'Armor',
  armour7light: 'Seraph armor',
  armour7neutral: 'Titan armor',
  armour2dark: 'Bone armor',
  armour7dark: 'Armor of the dead king',
  awayItems: 'Leveled up: {items}',
  'award-wanderer-text': 'Walk meters',
};

export default enUS;
