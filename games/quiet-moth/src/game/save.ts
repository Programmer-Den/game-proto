import { MAIN, MISSIONS } from './missions';
import { type Program, emptyProgram, readBlocks } from './program';

/**
 * Quiet Moth's progress, saved under `quiet-moth-progress`: the credits to spend on intel, the stars
 * and best pay of every mission, the intel bought, each mission's last programs and a few counts the
 * trophies read.
 */

export const PROGRESS_KEY = 'quiet-moth-progress';

/** A mission's stars as bits: done, within par, quality. */
export const STAR_DONE = 1;
export const STAR_BLOCKS = 2;
export const STAR_QUALITY = 4;
export const starCount = (bits: number) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);

export interface Progress {
  credits: number;
  /** Credits earned in all. */
  earned: number;
  /** Indexed like `MISSIONS` in memory; saved by mission id. */
  stars: number[];
  /** The best pay of each mission; a replay pays only what it beats it by. */
  best: number[];
  /** Intel bought, by mission id. */
  intel: Record<string, string[]>;
  /** Each mission's programs as last flown or edited, one per drone. */
  programs: Record<string, Program[]>;
  /** Missions whose expected solution was shown: they pay nothing from then on. */
  peeked: string[];
  flights: number;
}

export function emptyProgress(): Progress {
  return { credits: 0, earned: 0, stars: MISSIONS.map(() => 0), best: MISSIONS.map(() => 0), intel: {}, programs: {}, peeked: [], flights: 0 };
}

/**
 * The order of `MISSIONS` when the save kept stars and best pay as arrays by index. Saves since keep
 * them by mission id, so contracts can go anywhere on the road; an older save is read through this.
 */
const OLD_ORDER = [
  'gardenShed', 'pottingShed', 'boathouse', 'oldMill', 'stairHall', 'architect', 'twinCottages', 'rowHouses', 'longBarn', 'blackout',
  'laserLibrary', 'toyFactory', 'nightOffice', 'serverCellar', 'greenhouse', 'harbourWatch', 'harbourVilla', 'airDucts', 'deepDucts',
  'furnitureStore', 'clockTower', 'grandHotel', 'hedgeMaze', 'lighthouse', 'artGallery', 'farmhouses', 'wineCellar', 'laserVault',
  'printShop', 'canalDucts',
];

/** A saved per-mission number: by id, or from an older save's array by `OLD_ORDER`. */
function byId(raw: unknown, id: string): unknown {
  if (Array.isArray(raw)) return raw[OLD_ORDER.indexOf(id)];
  return raw && typeof raw === 'object' ? (raw as Record<string, unknown>)[id] : undefined;
}

const count = (v: unknown, max = Infinity) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);

export function loadProgress(): Progress {
  const p = emptyProgress();
  try {
    const raw = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? '{}') as Partial<Progress> | null;
    if (!raw || typeof raw !== 'object') return p;
    p.credits = count(raw.credits);
    p.earned = count(raw.earned);
    p.flights = count(raw.flights);
    p.stars = MISSIONS.map((m) => count(byId(raw.stars, m.id), 7));
    p.best = MISSIONS.map((m) => count(byId(raw.best, m.id)));
    if (Array.isArray(raw.peeked)) p.peeked = MISSIONS.filter((m) => raw.peeked!.includes(m.id)).map((m) => m.id);
    for (const m of MISSIONS) {
      const bought = raw.intel?.[m.id];
      if (Array.isArray(bought)) p.intel[m.id] = m.intel.filter((i) => bought.includes(i.id)).map((i) => i.id);
      const progs = raw.programs?.[m.id];
      if (Array.isArray(progs))
        p.programs[m.id] = Array.from({ length: m.drones ?? 1 }, (_, i) => {
          const r = progs[i] as Partial<Program> | undefined;
          return r && typeof r === 'object' ? { main: readBlocks(r.main), routine: readBlocks(r.routine) } : emptyProgram();
        });
    }
  } catch {
    // Unreadable: start afresh.
  }
  return p;
}

export function saveProgress(p: Progress) {
  try {
    // Stars and best pay are kept by mission id, in memory by index in `MISSIONS`.
    const keyed = (list: number[]) => Object.fromEntries(MISSIONS.flatMap((m, i) => (list[i] ? [[m.id, list[i]]] : [])));
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ ...p, stars: keyed(p.stars), best: keyed(p.best) }));
  } catch {
    // Storage can be blocked; the game still plays.
  }
}

/**
 * Whether a mission may be flown: the first on the main road, each main one after the main one before
 * it is done, and a side contract once the main contract it branches off is done.
 */
export function isOpen(p: Progress, index: number) {
  const after = MISSIONS[index].after;
  if (after) return (p.stars[MISSIONS.findIndex((m) => m.id === after)] & STAR_DONE) !== 0;
  const k = MAIN.indexOf(index);
  return k === 0 || (p.stars[MAIN[k - 1]] & STAR_DONE) !== 0;
}
