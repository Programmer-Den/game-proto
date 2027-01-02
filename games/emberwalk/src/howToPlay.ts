import type { HowToPlay } from '../../../shared/howToPlay';
import { byLanguage } from '../../../shared/i18n';

const en: HowToPlay = {
  goal: 'Lead a little hero through eight fantasy worlds. He walks and fights on his own; you time his skills, forge his gear and choose whether he turns to light or darkness.',
  controls: [
    { input: 'Tap a skill, or 1 to 4', action: 'Use it now; when it glows gold the moment is right and it does more' },
    { input: '1x, 2x, 4x', action: 'Switch how fast the game runs' },
    { input: 'Gear, Skills, Awards', action: 'Open the panels; the hero fights on meanwhile' },
    { input: 'Upgrade', action: 'Change an item at level 10 into the next one' },
    { input: 'Train', action: 'Make a skill stronger' },
    { input: 'Escape', action: 'Close the panel' },
  ],
  loop: [
    'The hero slays enemies for coins, loot and experience. The loot is sold at the next campfire.',
    'Every item gains levels by fighting. At level 10, coins change it into the next item.',
    'From the third item on you pick a light, neutral or dark version, and the hero changes with your choices.',
    'Every tenth stage is a boss, and past it lies a new world.',
    'Once all four items are complete, start a new journey with a lasting bonus from the path you took and stronger enemies.',
  ],
  tips: [
    'Skills fire on their own a moment after they are ready. Tap before that to time them.',
    'Heavy strike hits twice as hard while an enemy raises its weapon.',
    'Save the whirl for two enemies close together, and the heal for when your health is low.',
    'If you fall you lose nothing and wake at the last campfire. Upgrade and try again.',
    'The hero walks on at half pace for up to 8 hours while the game is closed.',
    'Staying on a single path for a whole journey makes its bonus a fifth bigger.',
  ],
};

const de: HowToPlay = {
  goal: 'Führe einen kleinen Helden durch acht Fantasywelten. Er läuft und kämpft allein; du triffst den richtigen Moment für seine Fähigkeiten, schmiedest seine Ausrüstung und wählst, ob er sich Licht oder Dunkelheit zuwendet.',
  controls: [
    { input: 'Eine Fähigkeit antippen oder 1 bis 4', action: 'Sie sofort einsetzen; leuchtet sie golden, passt der Moment und sie bewirkt mehr' },
    { input: '1x, 2x, 4x', action: 'Umschalten, wie schnell das Spiel läuft' },
    { input: 'Ausrüstung, Fähigkeiten, Erfolge', action: 'Die Tafeln öffnen; der Held kämpft derweil weiter' },
    { input: 'Aufwerten', action: 'Ein Item auf Stufe 10 in das nächste verwandeln' },
    { input: 'Trainieren', action: 'Eine Fähigkeit stärker machen' },
    { input: 'Escape', action: 'Die Tafel schließen' },
  ],
  loop: [
    'Der Held besiegt Gegner für Münzen, Beute und Erfahrung. Die Beute wird am nächsten Lagerfeuer verkauft.',
    'Jedes Item steigt durchs Kämpfen auf. Auf Stufe 10 verwandeln es Münzen in das nächste Item.',
    'Ab dem dritten Item wählst du eine helle, neutrale oder dunkle Version, und der Held verändert sich mit deiner Wahl.',
    'Jeder zehnte Abschnitt ist ein Boss, und dahinter liegt eine neue Welt.',
    'Sind alle vier Items vollendet, beginne eine neue Reise mit einem bleibenden Bonus deines Weges und stärkeren Gegnern.',
  ],
  tips: [
    'Fähigkeiten lösen kurz nach dem Aufladen von selbst aus. Tippe vorher, um den Moment zu bestimmen.',
    'Der Wuchtschlag trifft doppelt so hart, während ein Gegner ausholt.',
    'Heb dir den Wirbel für zwei nahe Gegner auf und die Heilung für wenig Leben.',
    'Fällst du, verlierst du nichts und erwachst am letzten Lagerfeuer. Werte auf und versuch es noch einmal.',
    'Der Held zieht bis zu 8 Stunden halb so schnell weiter, während das Spiel geschlossen ist.',
    'Bleibst du eine ganze Reise auf einem Weg, wird ihr Bonus ein Fünftel größer.',
  ],
};

export const howToPlay = byLanguage({ en, de });
