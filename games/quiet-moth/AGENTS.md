# Quiet Moth: guide for agents

A block-coding stealth puzzle: program a recon drone (up to four) from blocks to fly through a house
at night, photograph its target and fly home. Read this before changing the game, and keep it up to
date in the same PR as the change (see the root `AGENTS.md`).

## Current state

- **Screens:** one scene, `GameScene`, with `screen` `contracts` or `program`. The contracts screen
  is the **city map**: a world wider than the screen in a container (`world`), scrolled by dragging
  it, the mouse wheel, ◀ ▶ (`map-left`, `map-right`) or the strip at the bottom left (`map-strip`,
  every district in small with the part on screen framed). The 136 contracts (`MISSIONS` in
  `game/missions.ts`) lie along it: the 100 main contracts (`MAIN`) as numbered circles on a winding
  road through the 14 `DISTRICTS` (tinted zones), each with a pill naming its new command, and the
  36 side contracts as diamonds on dashed side roads, in a lane above or below the road
  (`layoutNodes`). Locked contracts show a padlock. The map opens scrolled to the picked contract
  (`mapScroll` -1, `centreOn`). The picked one's **briefing** sits in a panel on the right: story,
  new command and its help (or the side contract note), goal, drones and tags, the plan (`drawMap`
  with hidden areas hatched), the pay table and the intel to buy. **Plan the flight** opens the
  program screen: toolbox (left, the commands open so far, `commandsFor`, the new one outlined
  gold), the program (middle, with drone tabs and a Program / Routine switch once `call` is open)
  and the map (right) with Launch / Stop, Speed (×1, ×2, ×4), the map tabs of a contract with
  several maps, Solution and the status over the map. In flight the block the shown drone runs is outlined
  gold (`Drone.current`, `drawRunning`).
- **Main road and side contracts:** a main contract opens once the main contract before it is done;
  a side contract (`Mission.after`, the id of the main contract it branches off) opens once that one
  is done, offers the same commands (`commandsFor` follows `mainOf`) and never brings a new one. The save keeps
  stars and pay by mission id, so a contract can go anywhere in `MISSIONS`: the order of the main
  contracts is the road. Every command is open by the 30th main contract (`missions.spec` checks
  it); the ones after it bring none. **Next contract** goes to the next main contract (`nextMain`).
- **Drag and drop** (`startDrag`, `dragMove`, `dragEnd`, `drawDrag`): a press on a toolbox block, a
  program row, a map node, the map or the strip starts a `Drag`; it turns into a drag after
  `DRAG_START` pixels, otherwise the release is a tap as before (a tapped block goes in under the
  highlighted row, a tapped row is highlighted). A block dragged over the program shows a teal line
  where it would land (`dropTarget`: after the row above the line, `depthAfter` for its indent) and
  goes in there (`insert`); a row dragged keeps its place faded, moves with all inside it (`move`,
  refused into itself) or is removed when dropped on the toolbox, which shows **Drop here to remove**
  meanwhile. Holding a block at the program's top or bottom edge scrolls it (`autoScroll`).
- **Phone layout** (`compact`): when the canvas's short side is under `PHONE` (480) CSS pixels,
  sizes grow by `u` (view pixels per CSS pixel, 1 to 1.7, through `s(n)`) so buttons and rows are
  about 44 and 40 CSS pixels. A dragged block is drawn above the finger.
- **Upright** (`upright`, the view taller than wide): the game plays both ways round
  (`setupScaling(game, { fill: true, bothWays: true })`) and lays the screen out again on the scale
  manager's `resize` (turning the phone mid-flight keeps the flight). The city map runs top to
  bottom: `layoutNodes` places nodes by `along` the road and `across` it, a node's along being its y
  (`along(n)`, `roadShown`), the world scrolls in y, and ◀ ▶ turn into ▲ ▼. The program screen puts
  the map on top and the program under it, with the status over the map.
- **Narrow** (`narrow`: a phone or upright): the city map hides the briefing until a contract is
  tapped, then shows it over the whole screen with a ✕ (`brief-close`; upright, its plan sits over
  the pay and intel). The program screen always shows the program and the map at once (side by side
  on a sideways phone). The toolbox is a **drawer** over the map (`drawer`, `drawDrawer`), opened
  and shut by **+ Blocks** / **Hide blocks** in the program's header (`blocks`, `blocks-close`,
  `drawer-close`), with Solution beside it; tap or drag blocks from it into the program. While
  it is shut a program block dropped on the map is removed (`binRect`). Launch / Stop always sit on
  the map's controls.
- **The rule of the game:** every contract brings **at most one new command** (`Mission.unlock`;
  the Greenhouse, the Harbour Villa and the practice contracts (the Bakery, the Corner Shops, the
  Tram Depot, the Cinema, the Bottling Plant, the Sewers, the Observatory, the Opera House) bring none). Sensors are choices on the asking blocks, offered
  per contract (`Mission.sensors`), not commands. Keep it that way: `e2e/missions.spec.ts` checks it.
- **Blocks** (`game/program.ts`): `Op` is fly, turn, photo, home, repeat, wait, if, ifElse, while,
  lamp, hover, fast, charger, charge, signal, marker, back, over, lift, call. Numbers (`NUMBERED`):
  repeat 2 to 9, hover 1 to 9 s. Fly and fly fast always move one tile (an older save's tile count
  reads as a repeat round one fly, `readBlocks`), so repeat opens with the second contract. The asking blocks (`ASKING`: wait,
  if, ifElse, while) hold a `sensor`, `not` and, on a path sensor (`PATH_SENSORS`), `unmarked` (only
  a tile without a marker counts). All four read the same: **[☐ not] [sensor ▾]**, plus
  **[☐ unmarked]** on a path sensor once `marker` is open. Older saves' `unmarkedAhead`, `unmarkedLeft`
  and `unmarkedRight` sensors read as the path sensor with `unmarked` (`readBlocks`). Containers hold `body` (and `alt` for ifElse).
- **Editor** (`game/editor.ts`): `rows(list)` turns a list into rows (hat, blocks, `else` and `end`
  rows). The highlighted row is the insertion point (`insert`): after the hat comes the first block,
  a container's header puts the block first inside it, `else` first in its alt list, `end` after the
  container. `remove` takes out a block (a container with all inside it). Chips on a row cycle its
  values or tick a box; the sensor chip opens a list of the contract's sensors under it (`pick`,
  `drawSensorPick`, closed by a tap anywhere else). Chips that don't fit a row are squeezed. A contract's programs hold at most 200 blocks in all (`MAX_BLOCKS`).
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
- **Later contracts** (`game/generated.ts`): main contracts 31 to 100 and 28 side contracts, ten main
  and four side in each of the seven `LATER_DISTRICTS`, are built from seeded families (`MAIN_FAMILIES`:
  cams, follow, lasers, fork, energy, markMaze, doors, boxes, team, mixed; `SIDE_FAMILIES`: long,
  dark, stretch, over), each with its map and its solution (`MADE`, `MADE_SOLUTIONS`), getting
  harder along the road. They bring no new command. Their story is the family's (`Mission.story`,
  `story-<family>`), their name `m-<id>` from `NAMES`, and their time or battery goal is measured
  from the solution when first asked for (`measuredGoal`). Change a family's maker and its solver
  together; `missions.spec` flies every one.
- **Missions** (`game/missions.ts`): each has a `district` (a side contract its main contract's)
  and `maps`, one map or several (all must be flown by one program); `maze(w, h, seed, loops,
  target)`, `ell` (bending south, or north), `stairs`, `room`, `hotel` and `corridor(moves, marks)`
  (a corridor from a window along moves like `'E4 S2 E3'`, flown by `route` in `solutions.ts`) make
  some of them. Goals:
  `reach`, `photo`, `photoHome` (every target photographed and every drone home). `hidden` rects
  and the whole of a `dark` map are unknown until bought (`Intel` kind `area`) or flown past (one
  tile round a drone, two with the lamp or outside the dark). Intel kinds: `area`, `timing` (on/off
  seconds on lasers, doors and fans) and `chargers` (pads and sockets show).
- **Pay and stars** (`payFor`, `starsFor`): base `100 × difficulty` for success, +30% within `par`
  blocks (all drones' programs and routines), +10% (`UNDER_SHARE`) for each block under par up to
  `PAR_ROOM` (`underPar`), +50% for the quality goal (`unseen`, `battery` left
  ≥ `qualityPar` %, or `time` ≤ `qualityPar` s). Over several maps the worst measure counts. Stars
  are kept as bits and only added to; a replay pays `max(0, pay − best)`.
- **Solutions** (`game/solutions.ts`): the expected program per contract (`solutionOf`), using only
  its open commands. `par` is computed from it: its blocks plus `PAR_ROOM` (2), so a contract has no
  `par` of its own. The time and battery goals are set from it with some room. Once a contract is
  done, **Solution** (`solution`, on the map's controls) puts it in the editor, after a warning
  (`asking`, `drawSolutionAsk`) the first time: the contract is then in `Progress.peeked` and pays
  nothing again (`payOut`), which its briefing and result box say.
- **Difficulty:** the alarm's sighting limit, 3 / 2 / 1.
- **Trophies** (`src/trophies/`): `firstFlight` (a contract done), `firstPhoto`, `ghost` (a stealth
  contract unseen), `tidy` (10 contracts within par), `thrifty` (a battery contract with half left),
  `team` (a four-drone contract), `mazeRunner` (the Deep Ducts), `rich` (5,000 credits earned),
  `allContracts` and the hidden `allStars`.
- **Layout:** fills the screen either way round: on a wide screen the toolbox and program keep
  their widths and the map panel takes the rest; the map's tiles grow to fit (4 to 40 pixels). The
  corner buttons sit top right, so the credits sit left of them.
- **Reduce motion:** no flash when a drone is spotted, and rotors and fans hold still.

## Architecture

- `GameScene.clear()` destroys every object and timer and measures the screen again (`measure`);
  every change of screen or program redraws the screen (`showContracts`, `layout`, which splits into
  `layoutEditor` and `layoutMap`, side by side or the map over the program, and the toolbox
  drawer); so does a turn of the screen. Drags live on the scene
  (`drag`, with scene-level `pointermove` and `pointerup`), so a redraw during a drag keeps it. In flight, `update` gathers game time × speed into ticks,
  calls `sim.step()`, plays the sim's `events` (`onEvent`) and redraws only the map graphics
  (`drawMapNow`) with the drones between tiles.
- `endVariant` runs the next map after 700 ms (`Flight.nextIn`, counted in `update`, as a redraw
  clears the scene's timers), or pays out (`payOut`) once every map is flown;
  a failure shows the result box at once.
- Buttons are `button(id, ...)`, recorded in `buttons[id]` (middle and size in view pixels); a
  button with `press` starts a drag instead of tapping on press. The city map's `mission-<i>`
  entries move with its scroll (`scrollMap`).

## Save keys

- `quiet-moth-progress`: `{ credits, earned, stars: { [missionId]: bits } (1 done, 2 within par, 4 quality), best: { [missionId]: credits }, intel: { [missionId]: intelId[] }, programs: { [missionId]: Program[] }, peeked: missionId[], flights }`. In memory `stars` and `best` are arrays indexed like `MISSIONS`; `saveProgress` keys them by id. An older save kept arrays by index, read through `OLD_ORDER` in `save.ts`; a contract it lacks reads as not done.
- `quiet-moth-trophies`: kept by `shared/trophies.ts`.

## Test hooks

The dev build puts `game` on `window`; the playthrough reads `game.scene.getScene('Game')`:

- `state`: `screen`, `mission`, `credits`, `stars` (counts), `intel`, `drone`, `selected` (row),
  `compact`, `upright`, `drawer` (open), `briefing` (open), `mapScroll`, `peeked` (this contract's solution was shown),
  `asking` (the solution warning is up),
  `program` (every drone's `main` and `routine`), `flight` (`variant`, `tick`, `result`, `seen`,
  `drones` with `x`, `y`, `dir`, `home`, `battery`) and `result` (`won`, `why`, `paid`, `stars`).
- `buttons`: `mission-<i>` (where it is on screen now), `map-left`, `map-right`, `map-strip`,
  `brief-close`, `buy-<intelId>`, `plan`, `back`, `blocks`, `blocks-close`, `drawer-close`, `tool-<op>`, `row-<i>`, `chip-<row>-<n|dir|not|sensor|unmarked|colour>`, `sensor-<sensor>` (in the open sensor list),
  `drone-<i>`, `tab-main`, `tab-routine`, `scroll-up`, `scroll-down`, `remove`, `clear`, `launch`,
  `stop`, `speed`, `map-<i>`, `solution`, `solution-yes`, `solution-no`, `result-retry`, `result-contracts`, `result-next`.

The playthrough taps `mission-1` (locked, nothing happens), `plan`, `tool-fly` three times (three
tiles) and `launch`, and checks the drone reaches the target with all three stars, 200 credits (2
under par) and the `firstFlight` trophy, and that `mission-1` then opens. `e2e/missions.spec.ts` (no
browser) flies every solution on every map and checks the stars, that par is the solution plus 2
and the under-par pay, that each contract brings at most
one new command, and that the obvious program without the new command falls short on Blackout,
the Laser Library, the Toy Factory, the Server Cellar, the Air Ducts, the Clock Tower and the Deep
Ducts, and without waiting or charging on the Art Gallery, the Laser Vault and the Print Shop. It
also checks that side contracts bring no new command and share their main contract's commands and
district, and that every command is open by the 30th main contract. `e2e/save.spec.ts` (no
browser) checks the save by id and reading an older one. `e2e/editor.spec.ts` (no browser) checks `move`, `depthAfter` and reading saves (deep nesting, older unmarked sensors, fly with a tile count).
`e2e/program.spec.ts` checks in the browser that a redraw between two maps keeps the flight going, that
▲ scrolls up from the last row and that a block refused at the limit leaves nothing behind.

## Sound

`src/audio.ts`: a hushed tune in D minor (`calm`) on the contracts and the program, a ticking
`battle` part in flight, and `win` and `lose` stings. Effects: `place` and `unplace` in the editor,
`launch`, `photo`, `miss`, `bump`, `spotted`, `crash`, `signal`, `marker`, `lift`, `home`, `lamp`,
`charged` and `dog`. Buttons play the shared `click`, intel bought and pay earned `coin`, and a
locked contract, an empty launch or a block refused `refuse`.

## Common changes

- **A new side contract:** add it to `MISSIONS` with `after` (a main contract's id), that
  contract's `district`, no `unlock`, and its solution and texts as below; the city map places it.
- **A new contract:** add it to `MISSIONS` where it goes on the road (at most one `unlock`, the
  sensors it needs), its
  solution to `SOLUTIONS`, and `m-<id>` and `s-<id>` texts (a made one only `m-<id>`). Run `npx playwright test missions.spec
  --project=quiet-moth` and set `qualityPar` from what it prints (par follows the solution).
- **A new command:** add it to `Op`, `GROUP` (and `NUMBERED`, `CONTAINERS` or `ASKING` if it
  takes a value), run it in `Sim.nextAction`, give it `op-<op>` and `help-<op>` texts, and unlock it
  with a contract that has none yet.
- **A new tile or hazard:** handle it in `Sim` (`passable`, `hazards`), draw it in `drawTile` and
  give the timing intel its cycle if it has one.
- **Contract 1** is what the playthrough plays: changing its map, its solution or its pay
  means updating the playthrough.
