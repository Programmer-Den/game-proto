import type { HowToPlay } from '../../../shared/howToPlay';
import { byLanguage } from '../../../shared/i18n';

const en: HowToPlay = {
  goal: 'Run a quiet recon agency: program a small drone, block by block, to slip through houses at night, photograph its target and fly home unseen.',
  controls: [
    { input: 'Tap a contract', action: 'Read its briefing, buy intel and plan the flight' },
    { input: 'Tap a block in the toolbox', action: 'Add it under the highlighted row of the program' },
    { input: 'Tap a row', action: 'Highlight it; new blocks go in under it' },
    { input: 'Tap a value on a block', action: 'Change it: tiles, turn, sensor, not, colour' },
    { input: 'Remove, Clear', action: 'Take out the highlighted block, or all of them' },
    { input: 'Launch, Stop, Speed', action: 'Fly the program, stop it, or fly it faster' },
    { input: 'Escape', action: 'Back to the contracts' },
  ],
  loop: [
    'Pick the next contract and read the briefing: the goal, the new command and the pay.',
    'Buy intel with your credits to see hidden rooms and the timing of hazards.',
    'Build the program from blocks and launch it. A contract with several maps must be flown by one program on all of them.',
    'Get paid for success, plus bonuses for using few blocks and for a clean flight.',
  ],
  tips: [
    'Every contract brings at most one new command; its briefing explains it.',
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
    { input: 'Einen Auftrag antippen', action: 'Das Briefing lesen, Infos kaufen und den Flug planen' },
    { input: 'Einen Block im Werkzeugkasten antippen', action: 'Ihn unter der markierten Programmzeile einfügen' },
    { input: 'Eine Zeile antippen', action: 'Sie markieren; neue Blöcke kommen darunter' },
    { input: 'Einen Wert auf einem Block antippen', action: 'Ihn ändern: Felder, Drehung, Sensor, nicht, Farbe' },
    { input: 'Entfernen, Leeren', action: 'Den markierten Block entfernen, oder alle' },
    { input: 'Starten, Stopp, Tempo', action: 'Das Programm fliegen, anhalten oder schneller fliegen' },
    { input: 'Escape', action: 'Zurück zu den Aufträgen' },
  ],
  loop: [
    'Wähle den nächsten Auftrag und lies das Briefing: das Ziel, den neuen Befehl und die Bezahlung.',
    'Kauf mit deinen Credits Infos, um versteckte Räume und den Takt der Gefahren zu sehen.',
    'Bau das Programm aus Blöcken und starte es. Ein Auftrag mit mehreren Karten muss von einem Programm auf allen geflogen werden.',
    'Werde für den Erfolg bezahlt, dazu Boni für wenige Blöcke und einen sauberen Flug.',
  ],
  tips: [
    'Jeder Auftrag bringt höchstens einen neuen Befehl; sein Briefing erklärt ihn.',
    'Kameras und Laser entdecken die Drohne, wenn sie in ihr Blickfeld kommt. Zu viele Sichtungen lösen den Alarm aus.',
    'Sensoren wie Kameras schauen weg oder Laser aus schauen nur zwei Felder um die Drohne herum.',
    'Im Dunkeln sehen die Wegsensoren nichts, bis die Lampe an ist.',
    'Der Akku sinkt mit jedem geflogenen Feld und ein wenig beim Schweben. Matten und Steckdosen laden ihn.',
    'Drohnen im Team warten mit Signalen aufeinander: grün und blau.',
    'Eine Wiederholung zahlt nur, was sie über deiner besten Bezahlung liegt, also hol alle drei Sterne.',
  ],
};

export const howToPlay = byLanguage({ en, de });
