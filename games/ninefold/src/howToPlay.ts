import type { HowToPlay } from '../../../shared/howToPlay';
import { byLanguage } from '../../../shared/i18n';

const en: HowToPlay = {
  goal: 'Fill the board so every row, column and box holds each digit once. In Delve, clear floor after floor before your hearts run out.',
  controls: [
    { input: 'Click or tap a cell, or the arrow keys', action: 'Pick a cell' },
    { input: 'Number pad or keys 1-9', action: 'Write that digit in the picked cell' },
    { input: 'Notes or N', action: 'Switch to pencil marks: digits then toggle small notes' },
    { input: 'Erase or Backspace', action: 'Clear a wrong digit, or an empty cell\'s notes' },
    { input: 'Undo, U or Z', action: 'Take back the latest note, wrong digit or erase' },
    { input: 'Hint or H', action: 'Fill in the picked cell (or the easiest one) and name the technique it took' },
    { input: 'Menu', action: 'Leave the board for the menu' },
  ],
  loop: [
    'Pick the daily puzzle or its 6×6 daily mini, the weekly gauntlet, a Classic level or a Delve run.',
    'Pick a cell and write a digit; a right one stays, a wrong one shows in red and counts a mistake.',
    'Finish every row, column and box to solve the board.',
    'In Delve a mistake costs a heart; a cleared floor offers three relics, and the next floor is bigger.',
    'Solved boards unlock new art styles under Styles; each daily solved stamps the Calendar.',
  ],
  tips: [
    'Picking a digit highlights every place it already stands, and the pad shows how many of each are left.',
    'Delve starts on a 4×4 board, then 6×6, then 9×9 floors with fewer and fewer givens.',
    'From floor 4 each Delve floor has a twist (Diagonal, Parity, Killer, Thermo, Arrow, Kropki, Sandwich, Jigsaw, Clock or Sealed), and every 5th is a boss floor with two; beating one restores your hearts.',
    'Killer boards have dashed cages whose digits add up to the small sum in the corner, with no digit twice; on Thermo boards digits rise along each line from its round bulb.',
    'On Arrow boards the digits on an arrow add up to its circle. On Kropki boards a white dot joins digits one apart and a black dot digits where one is double the other; with no dot, neither. On Sandwich boards each sum outside the board adds up the digits between the 1 and the 9 of that row or column.',
    'On Jigsaw boards, odd-shaped regions fenced by bold lines take the place of the boxes: each holds every digit once.',
    'The Puzzle maker sets up your own board: set givens, then Check says if it has one solution and rates it by the hardest technique it takes. Play it, or copy its link to share it.',
    'The School teaches four techniques (hidden single, naked pair, pointing pair and X-wing), each on a small board with one step to find, and stamps each one you learn.',
    'The School\'s Rules tab has a small practice board for every special rule (Diagonal, Parity, Killer, Thermo, Arrow, Kropki, Sandwich and Jigsaw). The first time a board brings a new rule, a card explains it before the clock starts.',
    'Solve the daily puzzle every day of a month to fill a Calendar page and earn the Almanac style.',
    'Clear Delve floor 10 to open Ascension 1, a harder Delve with one rule more; each ascension cleared opens the next, up to 5. Pick one with the arrows beside Delve.',
    'The weekly gauntlet has one board a day, Monday to Sunday, the same for everyone. Each scores once, on its day: fewer mistakes, hints and seconds score more, and the week adds up.',
    'The daily puzzle is the same for everyone on the same day; solve it on days in a row for a daily streak.',
    'A board in play is saved as you go, so you can close the page and carry on later.',
    'Hard puzzles, flawless solves and fast solves each unlock a style of their own.',
  ],
};

const de: HowToPlay = {
  goal: 'Fülle das Feld so, dass jede Zeile, Spalte und jedes Kästchen jede Ziffer genau einmal enthält. Im Abstieg schaffst du Ebene um Ebene, bevor dir die Herzen ausgehen.',
  controls: [
    { input: 'Feld klicken oder antippen, oder Pfeiltasten', action: 'Ein Feld wählen' },
    { input: 'Ziffernfeld oder Tasten 1-9', action: 'Die Ziffer ins gewählte Feld schreiben' },
    { input: 'Notizen oder N', action: 'Zu Bleistiftnotizen wechseln: Ziffern setzen dann kleine Notizen' },
    { input: 'Löschen oder Rücktaste', action: 'Eine falsche Ziffer oder die Notizen einer leeren Zelle löschen' },
    { input: 'Zurück, U oder Z', action: 'Die letzte Notiz, falsche Ziffer oder Löschung zurücknehmen' },
    { input: 'Tipp oder H', action: 'Das gewählte (oder leichteste) Feld ausfüllen und die Technik dafür nennen' },
    { input: 'Menü', action: 'Das Rätsel verlassen und zum Menü gehen' },
  ],
  loop: [
    'Wähle das Tagesrätsel oder sein 6×6-Tagesmini, die Wochenprüfung, eine klassische Stufe oder einen Abstieg.',
    'Wähle ein Feld und schreibe eine Ziffer; eine richtige bleibt, eine falsche wird rot und zählt als Fehler.',
    'Vervollständige jede Zeile, Spalte und jedes Kästchen, um das Rätsel zu lösen.',
    'Im Abstieg kostet ein Fehler ein Herz; eine geschaffte Ebene bietet drei Relikte, und die nächste ist größer.',
    'Gelöste Rätsel schalten unter Stile neue Grafikstile frei; jedes gelöste Tagesrätsel stempelt den Kalender.',
  ],
  tips: [
    'Eine gewählte Ziffer leuchtet überall dort auf, wo sie schon steht, und das Ziffernfeld zeigt, wie viele noch fehlen.',
    'Der Abstieg beginnt auf einem 4×4-Feld, dann 6×6, dann 9×9-Ebenen mit immer weniger Vorgaben.',
    'Ab Ebene 4 hat jede Ebene eine Wendung (Diagonale, Gerade, Killer, Thermo, Pfeil, Kropki, Sandwich, Puzzle, Uhr oder Versiegelt), und jede 5. ist eine Bossebene mit zweien; wer sie schafft, bekommt alle Herzen zurück.',
    'Killer-Rätsel haben gestrichelte Käfige, deren Ziffern die kleine Summe in der Ecke ergeben, ohne doppelte Ziffer; bei Thermo steigen die Ziffern entlang jeder Linie ab der runden Kugel.',
    'Bei Pfeil ergeben die Ziffern auf einem Pfeil zusammen seinen Kreis. Bei Kropki verbindet ein weißer Punkt Ziffern mit Abstand eins und ein schwarzer Ziffern, von denen eine das Doppelte der anderen ist; ohne Punkt keins von beiden. Bei Sandwich zählt jede Summe am Rand die Ziffern zwischen der 1 und der 9 dieser Zeile oder Spalte zusammen.',
    'Bei Puzzle ersetzen unregelmäßige, fett umrandete Gebiete die Kästchen: jedes enthält jede Ziffer einmal.',
    'Der Rätselbauer baut dein eigenes Rätsel: setze Vorgaben, dann sagt Prüfen, ob es genau eine Lösung hat, und bewertet es nach der schwersten Technik, die es braucht. Spiele es oder kopiere seinen Link zum Teilen.',
    'Die Schule lehrt vier Techniken (versteckter Einer, nacktes Paar, zeigendes Paar und X-Flügel), jede auf einem kleinen Feld mit einem Schritt zum Finden, und stempelt jede gelernte.',
    'Unter Regeln hat die Schule ein kleines Übungsfeld für jede Sonderregel (Diagonale, Gerade, Killer, Thermo, Pfeil, Kropki, Sandwich und Puzzle). Bringt ein Rätsel zum ersten Mal eine neue Regel, erklärt sie eine Karte, bevor die Uhr läuft.',
    'Löse das Tagesrätsel an jedem Tag eines Monats, um eine Kalenderseite zu füllen und den Stil Almanach zu verdienen.',
    'Schaffe Ebene 10 des Abstiegs, um Stufe 1 zu öffnen, einen schwereren Abstieg mit einer Regel mehr; jede geschaffte Stufe öffnet die nächste, bis 5. Wähle sie mit den Pfeilen neben Abstieg.',
    'Die Wochenprüfung hat ein Rätsel pro Tag, Montag bis Sonntag, für alle gleich. Jedes zählt einmal, an seinem Tag: weniger Fehler, Tipps und Sekunden geben mehr Punkte, und die Woche wird zusammengezählt.',
    'Das Tagesrätsel ist am selben Tag für alle gleich; löse es an aufeinanderfolgenden Tagen für eine Tagesserie.',
    'Ein laufendes Rätsel wird laufend gespeichert, du kannst die Seite schließen und später weitermachen.',
    'Schwere Rätsel, fehlerfreie und schnelle Lösungen schalten jeweils einen eigenen Stil frei.',
  ],
};

export const howToPlay = byLanguage({ en, 'en-US': en, de });
