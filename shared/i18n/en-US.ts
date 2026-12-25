import type { Translation } from '../i18n';
import type en from './en';

/** The shared texts whose US English spelling differs from the British source in `en.ts`. */
const enUS: Partial<Translation<typeof en>> = {
  favouriteGame: 'Favorite {game}',
  genreFavourites: 'Favorites',
  tinyKingdomCard: 'Place farms, houses and towers on a small island. Each one scores against its neighbors, so plan the layout before the tiles run out.',
  emberwalkCard: 'Lead a little hero who walks and fights on his own through eight fantasy worlds: time his skills, forge flame swords and skull armor, and turn him to light or darkness.',
  emberwalkCover: 'A little hero in dark skull armor with a burning sword facing the Ember Lord under a cracked purple sky',
};

export default enUS;
