import type { Translation } from '../../../../shared/i18n';
import type en from './en';

/** Only the texts spelled differently in US English. */
const enUS: Partial<Translation<typeof en>> = {
  'm-harbourWatch': 'Harbor Watch',
  'm-harbourVilla': 'The Harbor Villa',
  'd-harbour': 'Harbor',
  's-blackout': 'The power is out and the drone flies blind. Switch on the lamp and follow the wall to the strong room.',
};

export default enUS;
