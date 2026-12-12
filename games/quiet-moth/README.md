# Quiet Moth

A block-coding stealth puzzle. You run a quiet recon agency: for each contract you build a small
drone's program from blocks, then launch it through a house at night to photograph its target and
fly home unseen. 136 contracts across a city map teach the drone to time cameras and lasers, fly
in the dark, find chargers on a low battery, explore mazes with markers and work in teams of up to
four drones: a hundred along the main road, the first thirty each bringing at most one new command
and the rest testing what you know, and 36 side contracts that bring none.

![A team of two drones at the harbour: one cuts the camera's power, the other waits for the signal](docs/screenshots/team.webp)

![The last stretch of the road: the Heights, with the hundredth contract and its side contracts](docs/screenshots/later-contracts.webp)

## How to play

- **The city map:** the contracts lie along a road through fourteen districts, from the Suburbs to
  the Heights. Drag or scroll the map to look round; the strip at the bottom left shows the whole city,
  and ◀ ▶ jump along it. Each contract done on the road opens the next, and the diamonds that branch
  off it are side contracts, opened by the contract they hang off. Tap a contract to read its
  briefing: the story, the new command and what it does, the goal, the pay and the intel.
- **Plan the flight:** drag a block from the toolbox into the program: a line shows where it will
  land, inside a container too. Drag a block by its grip to move it (a container with all inside
  it), or onto the toolbox to remove it. Tapping still works: a tapped block goes in under the
  highlighted row, and a tapped row is highlighted. Fly moves one tile; put it in a **repeat** to fly
  further. Tap a value on a block to change it: the times to repeat, left or right, the signal's
  colour. Every condition reads **[☐ not] [sensor ▾]**: tick `not`, and pick the sensor from a list
  (path sensors also get **[☐ unmarked]** once markers are open). **Remove** takes
  out the highlighted block, **Clear** all of them.
- **Launch** flies the program; **Stop** ends the flight and **Speed** flies it at ×1, ×2 or ×4.
  The drone flies only what the program says: it bumps into walls, and cameras and lasers spot it
  when it enters their sight. Too many sightings set off the alarm (3 on Easy, 2 on Normal, 1 on
  Hard).
- **Maps:** some contracts have several maps (houses built alike, or mazes): one program must fly
  all of them, so it has to look where it goes with `if`, `if / else` and `while`.
- **On a phone** the program and the map stay on screen together, side by side when it's held
  sideways and the map over the program when it's upright, with bigger buttons and rows. **+ Blocks**
  opens the toolbox as a drawer over the map; tap or drag blocks from it into the program. Briefings
  open over the whole screen.
- **Upright** (a phone or a tall window) the city map runs top to bottom, and the game lays itself
  out again when the screen turns.
- Escape goes back to the city map.

![The city map: the main road through the Old Town, a side contract picked and its briefing beside the map](docs/screenshots/briefing.webp)

![Dragging a block into a repeat: the teal line shows where it lands, and the toolbox becomes a bin](docs/screenshots/drag-drop.webp)

![The city map on an upright phone, running top to bottom](docs/screenshots/city-map.webp)

![The program on an upright phone: the map on top and the program under it](docs/screenshots/phone.webp)

![A phone held sideways: the program beside the map, with the toolbox drawer open over the map](docs/screenshots/phone-drawer.webp)

## Pay and intel

A contract pays a base for success that grows with its difficulty, plus 30% for a program within
its par of blocks, 10% more for each block under par (up to 2), and 50% for its quality goal:
never seen, battery left or a quick flight. Par is always the expected solution plus two blocks. A
replay only pays what it beats your best pay by. Once a contract is done, **Solution** shows the
expected program in the editor, but from then on that contract pays nothing. Credits buy **intel** for a contract: the plan of
a hidden wing, the timing of every hazard, or where the chargers are. The way in and the target
are always free, and every tile a drone has flown past stays on the plan.

![The Grand Hotel: the same moves on every floor, put in a routine](docs/screenshots/routine.webp)

## The commands

One new command a contract, in this order: fly, repeat, turn, take photo, fly home, wait until, if,
if / else, while, lamp on, hover, fly fast, fly to charger, charge up, signal, drop marker, back to
marker, fly over, take lift and run routine. Every command is open by the 30th contract on the
road. The Greenhouse, the Harbour Villa and eight practice contracts (the Bakery, the Corner Shops,
the Tram Depot, the Cinema, the Bottling Plant, the Sewers, the Observatory and the Opera House)
bring none and use what you know, and so do the side contracts: the Hedge Maze, the Lighthouse, the Art Gallery,
the Farmhouses, the Wine Cellar, the Laser Vault, the Print Shop and the Canal Ducts. Contracts 31
to 100 and their side contracts, through the Market Quarter, the University, the Riverside, the Industrial Park,
the Museum Mile, Embassy Row and the Heights, mix it all: camera corridors, mazes, lasers and
doors, low batteries, boxes for a routine and teams.

- **Darkness:** the path sensors see nothing until the lamp is on, and the plan shows only what you
  bought or flew past.
- **Battery:** each tile costs 2% (3% fast), hovering a little; a wireless pad charges a drone
  resting on it, and **charge up** fills it on a pad or a socket.
- **Teams:** each drone has its own program. They wait for each other with **signal** and the
  green and blue signal sensors, and hold gates and camera power switches down by sitting on them.
- **Mazes:** **drop marker** leaves a mark that a path sensor with **unmarked** ticked looks past, and **back to marker**
  flies back to the last one, out of a dead end.

![Blackout: the lamp lights the maze as the drone follows the wall](docs/screenshots/dark.webp)

## Code layout

- `src/main.ts` boots Phaser and the shared setup.
- `src/game/program.ts` is the block language; `src/game/editor.ts` the program's rows and where a
  new block goes; `src/game/sim.ts` runs the drones' programs tick by tick on a map with its
  hazards; `src/game/missions.ts` holds the contracts, their pay and stars; `src/game/solutions.ts`
  a program that solves each one; `src/game/generated.ts` builds contracts 31 to 100 and their side
  contracts with their solutions, from the mazes and corridors in `src/game/maps.ts`; `src/game/save.ts` keeps the progress.
- `src/scenes/GameScene.ts` draws the city map, the briefing, the program editor (with drag and
  drop, and the phone layout) and the flight;
  `src/scenes/art.ts` paints the map, its hazards and the drones.
- `src/audio.ts` has the music and sound effects, `src/i18n/` the texts, `src/trophies/` the trophies.
- `e2e/playthrough.spec.ts` plays the first contract; `e2e/missions.spec.ts` flies every
  contract's solution on every map without a browser; `e2e/editor.spec.ts` checks moving blocks.
