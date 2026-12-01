import type { TextKey } from '../i18n';
import type { BOARD_TWISTS } from './catalog';
import { EXTRAS, jigsawShape, makePuzzle, seeded, SHAPES, type Extra, type Puzzle } from './sudoku';
import type { Technique } from './techniques';

/**
 * The technique school's lessons, in order: each is a 6x6 board stopped at a spot where its
 * technique is the way on (found by `explain` from seeded boards, so `xWing` really needs the
 * X-wing and nothing easier). The board's filled cells are givens, every empty cell starts with
 * its candidates noted, `marks` are the cells that show the technique and `target` is the cell it
 * unlocks: placing its digit earns the lesson's stamp.
 */
export interface Lesson {
  id: Technique;
  /** The board as digits row by row, 0 empty, and its solution. */
  board: string;
  solution: string;
  target: number;
  marks: number[];
  /** What the technique is, shown before the board, and the one-line task under the heading. */
  text: TextKey;
  task: TextKey;
}

export const LESSONS: Lesson[] = [
  {
    id: 'hiddenSingle', board: '000240240305002050400000604000100430', solution: '563241241365312654456123634512125436',
    target: 17, marks: [15, 16, 17, 21, 22, 23], text: 'hiddenSingleLesson', task: 'hiddenSingleTask',
  },
  {
    id: 'nakedPair', board: '060040204600506304403060640031000406', solution: '361542254613516324423165645231132456',
    target: 10, marks: [13, 19], text: 'nakedPairLesson', task: 'nakedPairTask',
  },
  {
    id: 'pointingPair', board: '020000003026205003030250012000000002', solution: '426531153426245163631254312645564312',
    target: 5, marks: [18, 20], text: 'pointingPairLesson', task: 'pointingPairTask',
  },
  {
    id: 'xWing', board: '100400030102003010010304501000360001', solution: '152436436152643215215364521643364521',
    target: 33, marks: [8, 10, 20, 22], text: 'xWingLesson', task: 'xWingTask',
  },
];

/** A lesson's board as a puzzle: its filled cells are the givens. */
export function lessonPuzzle(lesson: Lesson): Puzzle {
  const digits = (s: string) => [...s].map(Number);
  const board = digits(lesson.board);
  return { ...SHAPES[6], solution: digits(lesson.solution), givens: board.map((v) => v !== 0) };
}

/** A rule the school teaches: every Delve twist that changes the board's rules. */
export type Rule = (typeof BOARD_TWISTS)[number];

/**
 * The school's rule lessons, in order: a small 6x6 board for each board rule (the Classic levels'
 * and the Delve and gauntlet twists'), dealt by `makePuzzle` from its `seed`, with `givens` asked
 * for. Each seed (but Jigsaw's) was picked so the board has more than one solution without its
 * rule, a few only, so the rule is needed but not everywhere. Solving the board earns the rule's stamp.
 */
export interface RuleLesson {
  id: Rule;
  seed: number;
  givens: number;
}

export const RULE_LESSONS: RuleLesson[] = [
  { id: 'diagonal', seed: 7, givens: 14 },
  { id: 'parity', seed: 4, givens: 14 },
  { id: 'killer', seed: 1, givens: 10 },
  { id: 'thermo', seed: 4, givens: 14 },
  { id: 'arrow', seed: 3, givens: 12 },
  { id: 'kropki', seed: 2, givens: 10 },
  { id: 'sandwich', seed: 4, givens: 12 },
  { id: 'jigsaw', seed: 6, givens: 16 },
];

/** A rule lesson's board: the same for everyone, since it is dealt from the lesson's seed. */
export function rulePuzzle(lesson: RuleLesson): Puzzle {
  const random = seeded(lesson.seed);
  const base = lesson.id === 'jigsaw' ? jigsawShape(6, random) : SHAPES[6];
  const shape = { ...base, ...(lesson.id === 'diagonal' ? { diagonal: true } : {}) };
  const extra = (EXTRAS as readonly string[]).includes(lesson.id) ? (lesson.id as Extra) : undefined;
  return makePuzzle(shape, lesson.givens, random, extra);
}
