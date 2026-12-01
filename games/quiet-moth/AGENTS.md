# Quiet Moth: guide for agents

A block-coding stealth puzzle: program a recon drone (up to four) from blocks to fly through a house
at night, photograph its target and fly home. Read this before changing the game, and keep it up to
date in the same PR as the change (see the root `AGENTS.md`).

## Current state

- **Screens:** one scene, `GameScene`, with `screen` `contracts` or `program`. The contracts screen
  lists the 22 contracts (`MISSIONS` in `game/missions.ts`) on the left with their stars, and the
  picked one's **briefing** on the right: story, new command and its help, goal, drones and tags,
  the plan (`drawMap` with hidden areas hatched), the pay table and the intel to buy. A contract
  opens once the one before it is done (`isOpen`). **Plan the flight** opens the program screen:
  toolbox (left, the commands open so far, `commandsFor`, the new one outlined gold), the program
  (middle, with drone tabs and a Program / Routine switch once `call` is open) and the map (right)
  with Launch / Stop, Speed (×1, ×2, ×4) and the map tabs of a contract with several maps.
- **The rule of the game:** every contract brings **at most one new command** (`Mission.unlock`;
  the Greenhouse and the Harbour Villa bring none). Sensors are choices on the asking blocks, offered
  per contract (`Mission.sensors`), not commands. Keep it that way: `e2e/missions.spec.ts` checks it.
- **Blocks** (`game/program.ts`): `Op` is fly, turn, photo, home, repeat, wait, if, ifElse, while,
  lamp, hover, fast, charger, charge, signal, marker, back, over, lift, call. Numbers (`NUMBERED`):
  fly and fly fast 1 to 9 tiles, repeat 2 to 9, hover 1 to 9 s. The asking blocks (`ASKING`: wait,
  if, ifElse, while) hold a `sensor` and `not`. Containers hold `body` (and `alt` for ifElse).
- **Editor** (`game/editor.ts`): `rows(list)` turns a list into rows (hat, blocks, `else` and `end`
  rows). The highlighted row is the insertion point (`insert`): after the hat comes the first block,
  a container's header puts the block first inside it, `else` first in its alt list, `end` after the
  container. `remove` takes out a block (a container with all inside it). Chips on a row cycle its
  values. A program holds at most 200 blocks.
- **Sim** (`game/sim.ts`): ticks of 250 ms (`TICK_MS`); a tile takes 2 ticks (1 with fly fast),
  a turn 1, a photo 2, a lift 2. Tiles: `#` wall, `.` floor, `W` window (drones start at the
  windows in reading order and `home` flies to the nearest), `T` target, `K` camera (a cone that
  widens by one tile every two, stopped by walls; `Cam.dirs` in turn, `hold` ticks each), `L` laser,
  `S` sliding door, `F` fan (`Cycle` on/off/offset ticks each), `G` gate (open while a drone sits on
  `P`), `Q` camera power switch (cameras off while a drone sits on it), `Z` sleeping dog (its ring of
  8 tiles: the second pass wakes it and counts as seen), `f` low furniture (only `over` crosses it),
  `C` pad (charges a resting drone 2.5% a tick), `O` socket (`charge` takes 5% a tick), `1` to `4`
  lifts (pairs). Entering a camera's sight or a shining laser counts a sighting (`seen`); the alarm
  goes at `seenLimit` (`byDifficulty(3, 2, 1)`). Being on a fan tile outside its gap, or on a door
  or gate as it shuts, is a crash. Battery: 2% a tile (3% fast), 0.25% a tick when still, 0.25% more
  with the lamp. The path sensors are blind in the dark without the lamp; `camAway` and `laserOff`
  look within 2 tiles (Manhattan). `home`, `charger` and `back` route by BFS and wait at shut doors;
  `charger` keeps the drone's facing, `back` leaves it facing the way it flew. A drone that has run
  out of program stays where it is (holding a switch); the flight ends `unfinished` when every drone
  is home or out of program and the goal isn't met, `stuck` when a program loops without spending a
  tick, `time` after `MAX_TICKS` (15 minutes).
- **Missions** (`game/missions.ts`): `maps` holds one map or several (all must be flown by one
  program); `maze(w, h, seed, loops, target)`, `ell`, `room` and `hotel` make some of them. Goals:
  `reach`, `photo`, `photoHome` (every target photographed and every drone home). `hidden` rects
  and the whole of a `dark` map are unknown until bought (`Intel` kind `area`) or flown past (one
  tile round a drone, two with the lamp or outside the dark). Intel kinds: `area`, `timing` (on/off
  seconds on lasers, doors and fans) and `chargers` (pads and sockets show).
- **Pay and stars** (`payFor`, `starsFor`): base `100 × difficulty` for success, +30% within `par`
  blocks (all drones' programs and routines), +50% for the quality goal (`unseen`, `battery` left
  ≥ `qualityPar` %, or `time` ≤ `qualityPar` s). Over several maps the worst measure counts. Stars
  are kept as bits and only added to; a replay pays `max(0, pay − best)`.
- **Solutions** (`game/solutions.ts`): a program per contract using only its open commands; `par`
  and the time and battery goals are set from them, with some room.
- **Difficulty:** the alarm's sighting limit, 3 / 2 / 1.
- **Trophies** (`src/trophies/`): `firstFlight` (a contract done), `firstPhoto`, `ghost` (a stealth
  contract unseen), `tidy` (10 contracts within par), `thrifty` (a battery contract with half left),
  `team` (a four-drone contract), `mazeRunner` (the Deep Ducts), `rich` (5,000 credits earned),
  `allContracts` and the hidden `allStars`.
- **Layout:** fills the screen (`setupScaling(game, { fill: true })`): the toolbox and program keep
  their widths and the map panel takes the rest; the map's tiles grow to fit (4 to 40 pixels). The
  corner buttons sit top right, so the credits sit left of them.
- **Reduce motion:** no flash when a drone is spotted, and rotors and fans hold still.

## Architecture

- `GameScene.clear()` destroys every object and timer; every change of screen or program redraws
  the screen (`showContracts`, `layout`). In flight, `update` gathers game time × speed into ticks,
  calls `sim.step()`, plays the sim's `events` (`onEvent`) and redraws only the map graphics
  (`drawMapNow`) with the drones between tiles.
- `endVariant` runs the next map after 700 ms, or pays out (`payOut`) once every map is flown;
  a failure shows the result box at once.
- Buttons are `button(id, ...)`, recorded in `buttons[id]` (middle and size in view pixels).

## Save keys

- `quiet-moth-progress`: `{ credits, earned, stars: number[22] (bits: 1 done, 2 within par, 4 quality), best: number[22], intel: { [missionId]: intelId[] }, programs: { [missionId]: Program[] }, flights }`.
- `quiet-moth-trophies`: kept by `shared/trophies.ts`.

## Test hooks

The dev build puts `game` on `window`; the playthrough reads `game.scene.getScene('Game')`:

- `state`: `screen`, `mission`, `credits`, `stars` (counts), `intel`, `drone`, `selected` (row),
  `program` (every drone's `main` and `routine`), `flight` (`variant`, `tick`, `result`, `seen`,
  `drones` with `x`, `y`, `dir`, `home`, `battery`) and `result` (`won`, `why`, `paid`, `stars`).
- `buttons`: `mission-<i>`, `buy-<intelId>`, `plan`, `back`, `tool-<op>`, `row-<i>`, `chip-<row>-<n|dir|not|sensor|colour>`,
  `drone-<i>`, `tab-main`, `tab-routine`, `scroll-up`, `scroll-down`, `remove`, `clear`, `launch`,
  `stop`, `speed`, `map-<i>`, `result-retry`, `result-contracts`, `result-next`.

The playthrough taps `mission-1` (locked, nothing happens), `plan`, `tool-fly`, `chip-1-n` seven
times (fly 8 tiles) and `launch`, and checks the drone reaches the target with all three stars, 180
credits and the `firstFlight` trophy, and that `mission-1` then opens. `e2e/missions.spec.ts` (no
browser) flies every solution on every map and checks the stars, that each contract brings at most
one new command, and that the obvious program without the new command falls short on Blackout,
the Laser Library, the Toy Factory, the Server Cellar, the Air Ducts, the Clock Tower and the Deep
Ducts.

## Sound

`src/audio.ts`: a hushed tune in D minor (`calm`) on the contracts and the program, a ticking
`battle` part in flight, and `win` and `lose` stings. Effects: `place` and `unplace` in the editor,
`launch`, `photo`, `miss`, `bump`, `spotted`, `crash`, `signal`, `marker`, `lift`, `home`, `lamp`,
`charged` and `dog`. Buttons play the shared `click`, intel bought and pay earned `coin`, and a
locked contract, an empty launch or a block refused `refuse`.

## Common changes

- **A new contract:** add it to `MISSIONS` (at most one `unlock`, the sensors it needs), its
  solution to `SOLUTIONS`, and `m-<id>` and `s-<id>` texts. Run `npx playwright test missions.spec
  --project=quiet-moth` and set `par` and `qualityPar` from what it prints.
- **A new command:** add it to `Op`, `GROUP` (and `NUMBERED`, `CONTAINERS` or `ASKING` if it
  takes a value), run it in `Sim.nextAction`, give it `op-<op>` and `help-<op>` texts, and unlock it
  with a contract that has none yet.
- **A new tile or hazard:** handle it in `Sim` (`passable`, `hazards`), draw it in `drawTile` and
  give the timing intel its cycle if it has one.
- **Contract 1** is what the playthrough plays: changing its map, the fly block's range or its pay
  means updating the playthrough.
