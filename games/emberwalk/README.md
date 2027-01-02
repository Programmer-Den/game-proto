# Emberwalk

An idle fantasy adventure. A little hero walks through eight worlds and slays what is in his way on
his own; you time his skills, forge his gear and decide, item by item, whether he becomes a hero of
the light, of the middle or of darkness.

![The dark forest: one enemy in the fight and the next on its way, with the speed button at the top left](docs/screenshots/fight.webp)

![The Ember Lord, the last of the eight bosses, against a hero of darkness](cover.png)

## How to play

- **The walk:** the hero walks and fights by himself. A new enemy comes every few seconds, however many
  are still alive, so a weak hero soon faces a queue. Enemies drop coins and loot, never gear.
- **Skills:** Heavy strike, Whirl, Heal and Fire bolt fire on their own a moment after they are
  ready. Tap one (or press 1 to 4) while it glows gold and it does more: strike while an enemy raises
  its weapon, whirl with two enemies near, heal below 45% health, and bolt a target that isn't
  burning yet. Coins train them.
- **Speed:** the button at the top left switches between 1x, 2x and 4x.
- **Gear:** weapon, armour, helmet and charm each gain levels by fighting. At level 10, coins change
  an item into the next one; each slot has eight steps. From the third on, every step comes in a
  light, a neutral and a dark version.
- **The path:** light gives health and healing, neutral coins and item experience, darkness damage and
  life stealing. The path you chose most shapes the hero and what his skills add.
- **Worlds:** ten stages each, the tenth a boss the hero meets in the middle of the screen. Every
  fifth stage starts at a campfire, where he sells his loot and rests. If he falls he loses nothing
  and wakes at the last campfire.
- **A new journey:** once all four items are complete, set out again without gear, skills and coins,
  against enemies 30% stronger, with a lasting bonus mixed from the choices you made. A single path
  the whole way makes it a fifth bigger.
- **Awards:** sixteen achievements in several levels pay coins or a small lasting bonus.
- **Time away:** the hero goes on earning at half his pace for up to 8 hours while the game is closed.

It plays sideways and upright; upright, the panels sit under the world all the time.

![Choosing the next weapon: a light, a neutral and a dark version](docs/screenshots/choice.webp)

![Upright: the world on top and the gear under it](docs/screenshots/upright.webp)

## Code layout

- `src/main.ts` boots Phaser and the shared setup.
- `src/game/` has the rules, free of Phaser: the fight, items, skills, worlds, journeys,
  achievements, the time away and the save.
- `src/art/` draws everything in code: the hero and his 80 items, 32 enemies and eight worlds.
- `src/scenes/` puts it on screen: the world, the hero, the enemies, the panels and the HUD.
- `src/audio.ts` has the music and sound effects, `src/i18n/` the texts, `src/trophies/` the trophies.
- `e2e/playthrough.spec.ts` plays the first round; `e2e/rules.spec.ts` checks the rules, a dark
  choice and a new journey.
