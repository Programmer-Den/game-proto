# Quiet Moth

A block-coding stealth puzzle. You run a quiet recon agency: for each contract you build a small
drone's program from blocks, then launch it through a house at night to photograph its target and
fly home unseen. Twenty-two contracts, each bringing at most one new command, teach the drone to
time cameras and lasers, fly in the dark, find chargers on a low battery, explore mazes with
markers and work in teams of up to four drones.

![A team of two drones at the harbour: one cuts the camera's power, the other waits for the signal](docs/screenshots/team.webp)

## How to play

- **Contracts:** tap a contract to read its briefing: the story, the new command and what it does,
  the goal, the pay and the intel. Each contract done opens the next.
- **Plan the flight:** tap a block in the toolbox to put it in the program, under the highlighted
  row. Tap a row to highlight it; a new block after a container's header goes inside it. Tap a value
  on a block to change it: the tiles to fly, left or right, the sensor a condition asks, `not`, the
  signal's colour. **Remove** takes out the highlighted block, **Clear** all of them.
- **Launch** flies the program; **Stop** ends the flight and **Speed** flies it at ×1, ×2 or ×4.
  The drone flies only what the program says: it bumps into walls, and cameras and lasers spot it
  when it enters their sight. Too many sightings set off the alarm (3 on Easy, 2 on Normal, 1 on
  Hard).
- **Maps:** some contracts have several maps (houses built alike, or mazes): one program must fly
  all of them, so it has to look where it goes with `if`, `if / else` and `while`.
- Escape goes back to the contracts.

![The briefing of the Harbour Villa: four drones, pay and intel to buy](docs/screenshots/briefing.webp)

## Pay and intel

A contract pays a base for success that grows with its difficulty, plus 30% for a program within
its par of blocks and 50% for its quality goal: never seen, battery left or a quick flight. A
replay only pays what it beats your best pay by. Credits buy **intel** for a contract: the plan of
a hidden wing, the timing of every hazard, or where the chargers are. The way in and the target
are always free, and every tile a drone has flown past stays on the plan.

![The Grand Hotel: the same moves on every floor, put in a routine](docs/screenshots/routine.webp)

## The commands

One new command a contract, in this order: fly, turn, take photo, fly home, repeat, wait until, if,
if / else, while, lamp on, hover, fly fast, fly to charger, charge up, signal, drop marker, back to
marker, fly over, take lift and run routine. The Greenhouse and the Harbour Villa bring none and
use what you know.

- **Darkness:** the path sensors see nothing until the lamp is on, and the plan shows only what you
  bought or flew past.
- **Battery:** each tile costs 2% (3% fast), hovering a little; a wireless pad charges a drone
  resting on it, and **charge up** fills it on a pad or a socket.
- **Teams:** each drone has its own program. They wait for each other with **signal** and the
  green and blue signal sensors, and hold gates and camera power switches down by sitting on them.
- **Mazes:** **drop marker** leaves a mark the unmarked path sensors see, and **back to marker**
  flies back to the last one, out of a dead end.

![Blackout: the lamp lights the maze as the drone follows the wall](docs/screenshots/dark.webp)

## Code layout

- `src/main.ts` boots Phaser and the shared setup.
- `src/game/program.ts` is the block language; `src/game/editor.ts` the program's rows and where a
  new block goes; `src/game/sim.ts` runs the drones' programs tick by tick on a map with its
  hazards; `src/game/missions.ts` holds the contracts, their pay and stars; `src/game/solutions.ts`
  a program that solves each one; `src/game/save.ts` keeps the progress.
- `src/scenes/GameScene.ts` draws the contracts, the briefing, the program editor and the flight;
  `src/scenes/art.ts` paints the map, its hazards and the drones.
- `src/audio.ts` has the music and sound effects, `src/i18n/` the texts, `src/trophies/` the trophies.
- `e2e/playthrough.spec.ts` plays the first contract; `e2e/missions.spec.ts` flies every
  contract's solution on every map without a browser.
