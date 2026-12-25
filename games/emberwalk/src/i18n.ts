import { formatNumber, locale, translator } from '../../../shared/i18n';
import en from './i18n/en';
import enUS from './i18n/en-US';
import de from './i18n/de';

/** Emberwalk's texts in the hub's language (`shared/i18n.ts`); the sources are in `i18n/en.ts`. */
export const t = translator({ en, 'en-US': enUS, de });

/** A key of Emberwalk's texts. */
export type TextKey = keyof typeof en;

/** An amount as a player reads it: whole up to 99,999, then short, such as 1.25M. */
export function amount(n: number) {
  if (n < 100_000) return formatNumber(Math.floor(n));
  return n.toLocaleString(locale(), { notation: 'compact', maximumSignificantDigits: 4 });
}
export const percent = (share: number) => share.toLocaleString(locale(), { style: 'percent', maximumFractionDigits: 1 });
