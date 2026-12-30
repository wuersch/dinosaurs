# Playtest of 2026-12-29: where it stands

Nine reports from human testers, played on the live version (`ffadea0`), and two from Michael (10, 11). All were checked in the running game. Work is on `dev`; `main`, and so the live version, is still `ffadea0` and has every fault in this list (seen 2026-12-30). What is built is described in `DESIGN.md`; this file says what is left and can go when nothing is.

| # | Report | State |
|---|---|---|
| 1 | Egg dropped with the neck up, no hatching | built, `ddf3c74` |
| 2 | Croc cages: nobody knew what to do | built, `ddf3c74` |
| 3 | The sneak symbol is confusing | built, 2026-12-30: him standing, C, him sneaking (Michael's choice of three) |
| 4 | The friend is blocked by the sauropod | built, `ddf3c74` |
| 5 | Bread lost at the drum, save stuck | built, `ddf3c74` |
| 6 | The drum snaps back when he walks off with it | built, `ddf3c74` |
| 7 | He sinks in at the ledge | built, 2026-12-30 |
| 8 | A skeleton stands in a boulder | built, 2026-12-30 |
| 9 | The egg at the crocodile is overlooked | built, 2026-12-30: she pushes it towards him with her paw; with the hints shown also a bubble (Michael's choice of three) |
| 10 | Food dropped in the nest cannot be picked up, he naps instead (Michael) | built, `727259a` |
| 11 | Raft, crocodile and traps stand in the nest after opening the game again (Michael) | built, `79081c8` |
| + | Controller in the menu | built, `892c885` |
| + | Controller layout | built, `73550f0`, tried on a real PS5 pad and approved by Michael |
| + | Hints and the page Controls show the device used last | built, `41780ee`; Michael approved the drawings |

## Tested
With ledge and skeleton, 2026-12-30: `slice` (whole game at `--rate=2`, no window, COMPLETE), `check` (trace unchanged), `reach`, `ring`, `camp`, `exact` (31 pictures the same), and `gaps` round the face and the skeleton only. On `ee66f17`: `cheat` (all shut) and `swamp` (COMPLETE; the bot was netted twice). With the sneak symbol: `check`, `hints`, `touch`. With the egg: `check`, `story`, `swamp` and `slice` (whole game, COMPLETE; caught once, in the camp with the bread). On `c04a9ae`: `gaps` over the whole world, no unseen border. As it is the tool names 66 that are none: a push that ends at the end of the page leaves him looking out, and the next begins standing still. With that cleared before each push there are 0. Before that:

On `41780ee`: `slice` (whole game at `--rate=2`, no window, COMPLETE). On the same code just before the commit: `check` (trace unchanged), `menu` (all parts), `hints`, `steer`, `touch`. `story` ran on `79081c8`, `frog` on `727259a`.

- Hints and page switching between a real pad and the mouse: checked by Michael, 2026-12-30.
- `menu --only=title` failed once on 2026-12-29 and passed every time after. Suspected, not proven: the test's browser saw Michael's real pad while he played. Since then `tools/lib.mjs` hides real pads from the tools.
- Michael's screenshots of that day are from Safari; the tools run in Chrome only.

## Settled by Michael, 2026-12-29
- With his neck up F puts nothing down, anywhere, also where nobody wants the thing.
- He may open a cage with something in his mouth.
- Controller: mouth on R2 and X, camera on L1, R1 and the D-pad, run on L2, sneak on a click of the left stick that begins and ends it.
- Hints and the page Controls follow the device used last. The pad's buttons are drawn each in its own shape; key caps with names and a small whole controller were the other two kinds.
