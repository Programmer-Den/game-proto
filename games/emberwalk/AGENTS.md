# Emberwalk: guide for agents

How Emberwalk is built and where things stand, for agents changing it. README.md covers how to play.
Keep this file up to date with any change to the game, per the root AGENTS.md.

## Current state

An idle role-playing game: the hero walks and fights alone, the player taps skills at the right
moment, buys gear and training, and picks a path. Built: all eight regions with three enemies and a
boss each, 80 items, four skills, journeys, sixteen achievements, time away, landscape and upright,
English and German.

Design rules from the owner, to keep: enemies never drop gear, only coins and loot; items level by
fighting and coins only change them at the top level; there is no single light or dark choice, the
gear choices decide it; enemies come by time, not by how many are on screen; the hero stands near the
left edge and walks to the middle for a boss; a fall loses nothing.

## Rules (`src/game/`, no Phaser, no sound)

- `fight.ts`: `Fight` runs in steps of `TICK_MS` (50 ms). Enemies hold their distance to the hero in
  world units (`x`); everything that happens goes into `events`, which the scene shows and empties.
  `phase` is `walk`, `clear`, `camp` or `fallen`. `tap(id)` uses a skill, `goodMoment(id)` says
  whether a tap would count as well timed, and `autoSkills` fires one `AUTO_AFTER` after it is ready.
  Only the first two enemies in the queue hit. `refresh()` after anything that changes the stats.
- `world.ts`: `REGIONS`, `REGION_FOES`, `STAGES` (10 a region), `CAMP_EVERY` (5), `foeStats` (all
  growth per stage and `JOURNEY_GROWTH`) and `spawnEvery`. Past the last boss, `nextStage` goes back to
  the last campfire.
- `items.ts`: `SLOTS`, eight `STEPS`, `FIRST_CHOICE` (2, counted from 0), `TOP_LEVEL` (10), `power`,
  `xpNeed`, `upgradeCost`, `heroPath` (the path with the most choices), `perks`. `itemId` names an
  item (`weapon0`, `weapon2light`) for its texts and its picture.
- `hero.ts` adds gear, level, bonuses, awards and perks up in `heroStats`; `shop.ts` buys;
  `skills.ts` has the cooldowns, strengths and prices; `journey.ts` the bonus and the reset
  (`setOut`); `away.ts` the time away, paid from `save.pace`, a moving average of what play earned.
- `achievements.ts`: each counts one of the save's lifetime `COUNTS` and pays by `reward`.
- Balance: a journey takes about 2.5 hours with well-timed taps and 4 hours without any (simulated,
  not played). Difficulty scales enemy health and damage: `byDifficulty(0.8, 1, 1.25)` in `GameScene`.

## Art (`src/art/`)

Graphic vector style: black outlines, flat colours, one shade. `brush.ts` holds the pen: `drawOn(ctx)`
aims it, and the shape helpers draw on that context. Every drawing is code, baked to a texture by
`bake.ts` at the size it is shown.

- `hero.ts`: the hero in parts with joints (`HERO_PARTS`, `drawHeroPart`), dressed from `weapons.ts`,
  `armour.ts`, `helmets.ts`, `charms.ts` and `wings.ts`. The arm lies behind the sword's handle with
  only the fingers over it, and the head sits centred between the shoulders: the owner asked for both.
- `gait.ts`: the walk. `legAt(phase)` gives a leg's hip and knee from key poses (`KEYS`), `sole` its lowest
  point, which carries the body (`walk` in `scenes/Hero.ts`), and `STRIDE` the ground a stride covers, so
  the feet don't slide. Change a pose and `rules.spec.ts` says whether `STRIDE` still fits.
- `foes.ts`: `FOE_ART` by enemy, drawn for a `pose` (`step`, `arm`).
- `worlds.ts`: each region's sky and its `far`, `near` and `ground` layers, `TILE` wide; every second
  tile is mirrored so the edges meet.
- `items.ts` draws an item for the panel, `icons.ts` the skill and tab icons.

## Screens (`src/scenes/`)

- `GameScene.ts`: `layout()` picks the shape from `viewSize` (upright keeps the panel open under the
  world) and runs again on `resize`; it draws the HUD, plays the fight's events, and holds the
  dialogs (`dialog`: `away` or `journey`, the fight waits), toasts, autosave and trophies.
- The speed button (`speed`, kept as `Save.speed`, one of `SPEEDS`) runs the fight and everyone's movement
  that many times as fast; toasts and effects keep their time. Time away pays at 1x whatever it is set to.
- `World.ts` scrolls the scenery, `Hero.ts` and `FoeView.ts` animate, `Panels.ts` draws Gear (with the
  choice of three), Skills and Awards (in pages), `ui.ts` the buttons and bars.

## Storage and test hooks

- `emberwalk-save` (`Save` in `save.ts`; `readSave` takes any broken field afresh), and
  `emberwalk-trophies`. A new field needs its default in `newSave` and its line in `readSave`.
- `window.game.scene.getScene('Game')` gives `fight` (with `save`), `dialog`, `W`, `H` and
  `ui.buttons`, each button's centre in view pixels by id: `skill-<id>`, `tab-gear`, `tab-skills`,
  `tab-awards`, `close`, `upgrade-<slot>`, `choose-<path>`, `back`, `train-<skill>`, `page-back`,
  `page-next`, `speed`, `journey`, `not-yet`, `set-out`, `ok`.
- The playthrough covers the first enemy, a well-timed skill, opening the gear and the first campfire
  where loot is sold, and buys nothing.

## Sound

`src/audio.ts`: `SONG` has `calm` (campfire), `battle` (road), `boss`, and the stings `win` (a boss
beaten, a new journey) and `lose` (a fall). `SFX`: `hit`, `hurt`, `slain`, `coin`, the four skills,
`perfect`, `levelUp`, `itemUp`, `forge` (a new item) and `roar` (a boss appears).

## Trophies

`src/trophies/`: bronze `firstBlood`, `goodTiming`, `kingSlayer`; silver `crossroads` (first choice of a
path), `dragonSlayer`, `legendary`; gold `emberLord`, `newJourney`, `truePath` (hidden: a journey on
one path). The achievements in the Awards panel are separate.

## Common changes

- **A region:** its id in `REGIONS` and `REGION_FOES`, its enemies in `FoeId` and `FOE_ART`, its scenery
  in `worlds.ts`, and names in `i18n/en.ts` and `de.ts` (`rules.spec.ts` checks the names).
- **An item step:** `STEPS`, three versions in the slot's art file and three names in each language.
- **An achievement:** a row in `ACHIEVEMENTS`, a count in `COUNTS` if it needs a new one, and its texts.
- **Balance:** the growth numbers in `foeStats`, `GROWTH`, `xpNeed`, `upgradeCost` and `STRENGTH`; change
  one at a time, since they are tuned against each other.
