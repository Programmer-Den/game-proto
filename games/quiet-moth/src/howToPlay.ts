import type { HowToPlay } from '../../../shared/howToPlay';
import { byLanguage } from '../../../shared/i18n';

const en: HowToPlay = {
  goal: 'Run a quiet recon agency: program a small drone, block by block, to slip through houses at night, photograph its target and fly home unseen.',
  controls: [
    { input: 'Drag the city map', action: 'Look round the districts; the strip and arrows jump along' },
    { input: 'Tap a contract', action: 'Read its briefing, buy intel and plan the flight' },
    { input: 'Drag a block into the program', action: 'Drop it where the line shows; tapping it adds it under the highlighted row' },
    { input: 'Drag a block by its grip', action: 'Move it, or drop it on the toolbox to remove it' },
    { input: 'Tap a row', action: 'Highlight it; new blocks go in under it' },
    { input: 'Tap a value on a block', action: 'Change it: times, seconds, turn, colour; tick not or unmarked' },
    { input: 'Tap a sensor ▾', action: 'Pick what the block asks from the list' },
    { input: 'Remove, Clear', action: 'Take out the highlighted block, or all of them' },
    { input: 'Launch, Stop, Speed', action: 'Fly the program, stop it, or fly it faster' },
    { input: '+ Blocks', action: 'On a phone or upright: open the toolbox over the map' },
    { input: 'Escape', action: 'Back to the city map' },
  ],
  loop: [
    'Pick the next contract on the road through the city and read the briefing: the goal, the new command and the pay.',
    'Buy intel with your credits to see hidden rooms and the timing of hazards.',
    'Build the program from blocks and launch it. A contract with several maps must be flown by one program on all of them.',
    'Get paid for success, plus bonuses for using few blocks (more under par) and for a clean flight.',
  ],
  tips: [
    'Every contract on the main road brings at most one new command; its briefing explains it.',
    'Fly moves one tile. Put it inside a repeat to fly further.',
    'Par is the expected solution plus two blocks, and each block under par pays 10% more.',
    'Once a contract is done, Solution shows the expected program, but the contract pays nothing after that.',
    'Diamonds off the road are side contracts: no new command, extra pay for practising what you know.',
    'Cameras and lasers spot the drone when it enters their sight. Too many sightings set off the alarm.',
    'Sensors such as cameras look away or lasers off only look two tiles around the drone.',
    'In the dark, the path sensors see nothing until the lamp is on.',
    'The battery drains with every tile flown and a little while hovering. Pads and sockets charge it.',
    'Drones in a team wait for each other with signals: green and blue.',
    'A replay only pays what it beats your best pay by, so go for all three stars.',
  ],
};

const de: HowToPlay = {
  goal: 'Führe eine leise Aufklärungsagentur: Programmiere eine kleine Drohne Block für Block, damit sie nachts durch Häuser schlüpft, ihr Ziel fotografiert und ungesehen heimfliegt.',
  controls: [
    { input: 'Die Stadtkarte ziehen', action: 'Sich in den Vierteln umsehen; Leiste und Pfeile springen weiter' },
    { input: 'Einen Auftrag antippen', action: 'Das Briefing lesen, Infos kaufen und den Flug planen' },
    { input: 'Einen Block ins Programm ziehen', action: 'Ihn dort ablegen, wo die Linie zeigt; angetippt kommt er unter die markierte Zeile' },
    { input: 'Einen Block am Griff ziehen', action: 'Ihn verschieben oder zum Entfernen auf den Werkzeugkasten ziehen' },
    { input: 'Eine Zeile antippen', action: 'Sie markieren; neue Blöcke kommen darunter' },
    { input: 'Einen Wert auf einem Block antippen', action: 'Ihn ändern: Mal, Sekunden, Drehung, Farbe; nicht oder unmarkiert anhaken' },
    { input: 'Einen Sensor ▾ antippen', action: 'Aus der Liste wählen, was der Block abfragt' },
    { input: 'Entfernen, Leeren', action: 'Den markierten Block entfernen, oder alle' },
    { input: 'Starten, Stopp, Tempo', action: 'Das Programm fliegen, anhalten oder schneller fliegen' },
    { input: '+ Blöcke', action: 'Auf dem Handy oder hochkant: den Werkzeugkasten über der Karte öffnen' },
    { input: 'Escape', action: 'Zurück zur Stadtkarte' },
  ],
  loop: [
    'Wähle den nächsten Auftrag auf der Straße durch die Stadt und lies das Briefing: das Ziel, den neuen Befehl und die Bezahlung.',
    'Kauf mit deinen Credits Infos, um versteckte Räume und den Takt der Gefahren zu sehen.',
    'Bau das Programm aus Blöcken und starte es. Ein Auftrag mit mehreren Karten muss von einem Programm auf allen geflogen werden.',
    'Werde für den Erfolg bezahlt, dazu Boni für wenige Blöcke (mehr unter Par) und einen sauberen Flug.',
  ],
  tips: [
    'Jeder Auftrag auf der Hauptstraße bringt höchstens einen neuen Befehl; sein Briefing erklärt ihn.',
    'fliege bringt die Drohne ein Feld weiter. Steck es in ein wiederhole, um weiter zu fliegen.',
    'Par ist die erwartete Lösung plus zwei Blöcke, und jeder Block unter Par zahlt 10 % mehr.',
    'Ist ein Auftrag geschafft, zeigt Lösung das erwartete Programm, aber danach zahlt der Auftrag nichts mehr.',
    'Rauten abseits der Straße sind Nebenaufträge: kein neuer Befehl, extra Lohn fürs Üben dessen, was du kennst.',
    'Kameras und Laser entdecken die Drohne, wenn sie in ihr Blickfeld kommt. Zu viele Sichtungen lösen den Alarm aus.',
    'Sensoren wie Kameras schauen weg oder Laser aus schauen nur zwei Felder um die Drohne herum.',
    'Im Dunkeln sehen die Wegsensoren nichts, bis die Lampe an ist.',
    'Der Akku sinkt mit jedem geflogenen Feld und ein wenig beim Schweben. Matten und Steckdosen laden ihn.',
    'Drohnen im Team warten mit Signalen aufeinander: grün und blau.',
    'Eine Wiederholung zahlt nur, was sie über deiner besten Bezahlung liegt, also hol alle drei Sterne.',
  ],
};

export const howToPlay = byLanguage({ en, de });
