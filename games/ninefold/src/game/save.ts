import { BOARD_TWISTS, OPEN_STYLES, STYLES, TWISTS } from './catalog';
import { decode, encode } from './maker';
import type { Shape } from './sudoku';
import { TECHNIQUES } from './techniques';
import { ASCEND_FLOOR, GAUNTLET, newProgress, unlock, type GameState, type Progress } from './state';

// Ninefold keeps two keys: the progress that unlocks the styles (with the style worn, the
// calendar's stamps and the school's), and the board in play (with a Delve run's relics, or its
// relic offer between floors, and the puzzle maker's board), so a reload goes on where it stood.
const KEY = 'ninefold-progress';
const BOARD_KEY = 'ninefold-board';
const MAKER_KEY = 'ninefold-maker';

/** The parts of `GameState` a reload restores: everything but the progress and the events. */
const BOARD_FIELDS = [
  'phase', 'mode', 'level', 'puzzle', 'values', 'notes', 'selected', 'notesMode', 'mistakes', 'hintsLeft', 'hintsUsed',
  'timeMs', 'hearts', 'maxHearts', 'floor', 'plan', 'upcoming', 'dailyDate', 'relics', 'relicOffer', 'warded', 'streak',
  'keyHealed', 'undo', 'doneUnits',
] as const;
/** Fields added later: a save from before them loads with their defaults from `newGame`. */
const LATER_FIELDS = ['week', 'weekDay', 'ascent', 'ascended'] as const;

export function loadProgress(): Progress {
  const p = newProgress();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved && typeof saved === 'object') {
      for (const key of ['solved', 'flawless', 'noHint', 'hard', 'fast', 'bestFloor', 'bosses', 'daily', 'dailyStreak', 'bestStreak', 'climbed', 'week', 'bestWeek', 'mini', 'miniBest'] as const) {
        if (Number.isFinite(saved[key])) p[key] = saved[key];
      }
      if (Array.isArray(saved.weekScores) && saved.weekScores.length === GAUNTLET.length && saved.weekScores.every(Number.isFinite)) p.weekScores = saved.weekScores;
      if (Array.isArray(saved.dailyDays)) p.dailyDays = [...new Set<number>(saved.dailyDays.filter(Number.isFinite))].sort((a, b) => a - b);
      if (Array.isArray(saved.lessons)) p.lessons = TECHNIQUES.filter((t) => saved.lessons.includes(t));
      if (Array.isArray(saved.rules)) p.rules = BOARD_TWISTS.filter((r) => saved.rules.includes(r));
      if (Array.isArray(saved.met)) p.met = TWISTS.filter((r) => saved.met.includes(r));
      if (Array.isArray(saved.unlocked)) p.unlocked = STYLES.filter((s) => OPEN_STYLES.includes(s) || saved.unlocked.includes(s));
      if (p.unlocked.includes(saved.style)) p.style = saved.style;
    }
  } catch {
    // A broken or blocked save starts fresh.
  }
  // A save from before the calendar stamps the last daily it solved.
  if (p.daily && !p.dailyDays.includes(p.daily)) p.dailyDays = [...p.dailyDays, p.daily].sort((a, b) => a - b);
  // A save from before ascensions that cleared floor `ASCEND_FLOOR` has Ascension 1 open.
  if (p.bestFloor >= ASCEND_FLOOR && p.climbed < 1) p.climbed = 1;
  unlock(p);
  return p;
}

export function saveProgress(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Storage can be full or blocked (private mode); the game keeps running unsaved.
  }
}

/** Saves the board in play, or clears the save when there is none to come back to. */
export function saveBoard(s: GameState) {
  try {
    // A lesson is short and starts over from the school, so it isn't kept.
    // The maker's board stays saved under its check card, which reopens as the board, and a board
    // under its rules card is kept as in play (the card has done its job once shown).
    const phase = s.phase === 'checked' || s.phase === 'rules' ? 'playing' : s.phase;
    if ((phase === 'playing' || phase === 'relic') && s.mode !== 'lesson' && s.mode !== 'rule') {
      const fields = Object.fromEntries([...BOARD_FIELDS, ...LATER_FIELDS].map((k) => [k, s[k]]));
      localStorage.setItem(BOARD_KEY, JSON.stringify({ ...fields, phase }));
    } else localStorage.removeItem(BOARD_KEY);
  } catch {
    // Storage can be full or blocked; the board just isn't kept.
  }
}

/** Puts a saved board back into the state; false (and nothing changed) when there is none or it doesn't fit. */
export function loadBoard(s: GameState) {
  try {
    const saved = JSON.parse(localStorage.getItem(BOARD_KEY) ?? 'null');
    const p = saved?.puzzle;
    const n = p?.size * p?.size;
    const ok = (saved?.phase === 'playing' || saved?.phase === 'relic') && [4, 6, 9].includes(p?.size)
      && [p.solution, p.givens, saved.values, saved.notes].every((a) => Array.isArray(a) && a.length === n)
      && BOARD_FIELDS.every((k) => k in saved);
    if (!ok) return false;
    if (p.regions && !(Array.isArray(p.regions) && p.regions.length === n)) return false;
    Object.assign(s, Object.fromEntries(BOARD_FIELDS.map((k) => [k, saved[k]])));
    for (const k of LATER_FIELDS) if (Number.isFinite(saved[k])) s[k] = saved[k];
    s.events.push({ type: 'board' });
    return true;
  } catch {
    return false;
  }
}

/** Keeps the puzzle maker's board, as a share code, so it waits in the maker after leaving it. */
export function saveMaker(made: { shape: Shape; grid: number[] } | null) {
  try {
    if (made) localStorage.setItem(MAKER_KEY, encode(made.shape, made.grid));
  } catch {
    // Storage can be full or blocked; the maker starts blank next time.
  }
}

/** The puzzle maker's board as it was left, if any. */
export function loadMaker() {
  try {
    return decode(localStorage.getItem(MAKER_KEY) ?? '');
  } catch {
    return null;
  }
}
