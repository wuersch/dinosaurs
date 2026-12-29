# Playtest of 2026-12-29: where it stands

Nine reports from human testers, played on the live version (`ffadea0`), and two from Michael (10, 11). All were checked in the running game. Work is on `dev`; `main`, and so the live version, is still `ffadea0` and has every fault in this list (seen 2026-12-30). What is built is described in `DESIGN.md`; this file says what is left and can go when nothing is.

| # | Report | State |
|---|---|---|
| 1 | Egg dropped with the neck up, no hatching | built, `ddf3c74` |
| 2 | Croc cages: nobody knew what to do | built, `ddf3c74` |
| 3 | The sneak symbol is confusing | **open**, a matter of look |
| 4 | The friend is blocked by the sauropod | built, `ddf3c74` |
| 5 | Bread lost at the drum, save stuck | built, `ddf3c74` |
| 6 | The drum snaps back when he walks off with it | built, `ddf3c74` |
| 7 | He sinks in at the ledge | **open**, cause and fix known |
| 8 | A skeleton stands in a boulder | **open**, cause and fix known |
| 9 | The egg at the crocodile is overlooked | **open**, a matter of look |
| 10 | Food dropped in the nest cannot be picked up, he naps instead (Michael) | built, `727259a` |
| 11 | Raft, crocodile and traps stand in the nest after opening the game again (Michael) | built, `79081c8` |
| + | Controller in the menu | built, `892c885` |
| + | Controller layout | built, `73550f0`, tried on a real PS5 pad and approved by Michael |
| + | Hints and the page Controls show the device used last | built, `41780ee`; Michael approved the drawings |

## Tested
On `41780ee`: `slice` (whole game at `--rate=2`, no window, COMPLETE). On the same code just before the commit: `check` (trace unchanged), `menu` (all parts), `hints`, `steer`, `touch`. `story` ran on `79081c8`, `frog` on `727259a`. `swamp` and `cheat` last ran before `ddf3c74` was finished, not since.

- **Not tried on a real pad:** whether hints and page switch cleanly from the pad to the mouse and back. The tests use an emulated one.
- `menu --only=title` failed once on 2026-12-29 and passed every time after. Suspected, not proven: the test's browser saw Michael's real pad while he played. Since then `tools/lib.mjs` hides real pads from the tools.
- Michael's screenshots of that day are from Safari; the tools run in Chrome only.

## Next: ledge and skeleton (7, 8)
- **Ledge.** `faceBodies` in `src/world/face.ts` puts the bodies along the foot of the face, pushed outward where the wall juts out (`JUTS`, near z = -52 and z = -70). Behind those two bulges nothing stops him from above, and there the ground drops inside the rock (`high.ts`): he stands about 3 m deep, up to 4.7 m under the top of the rock.
  - Tried at runtime, not in the source: a second row, the same bodies without the jut (0.55 m inside the foot, r 0.95, every second point of `FOOT`, from 3 m along it on). Sunken spots 96 -> 0 on a grid of 0.25 m; the ground he can reach below the face stayed the same (3978 cells).
  - `CLAUDE.md` asks for `node tools/rock.mjs --of=wall` after a change to `face.ts`. The shape itself does not change. Then `check`, `reach`, `ring`, `gaps`, and pictures there.
- **Skeleton.** `F('bones', -13.8, -8.6, 0.8, ...)` in `FURNITURE`, `src/game/layout.ts`, world -37.0, -48.3. The boulder behind it is at -38.8, -50.2 with r 2.4; two of five pairs of ribs are inside. About 1.3 m forward along its own heading: around `-12.8, -7.6`. Not tried.

## Then: sneak symbol and egg (3, 9)
Look: two or three variants that differ in kind on one view, then Michael chooses.
- **Sneak symbol.** The hint `sneak` in `Jungle.hint`: C, plus, mouse or hand, down, shut eye. The hand with the finger is the touch version of the mouse. C alone sneaks. Proposed: C and a sneaking sauropod, without hand or mouse. With a gamepad `Page.hint` turns the keys into its buttons (`ON_PAD` in `src/ui/icons.ts`): C becomes the pushed stick with L3 next to it, so the variants have to be shown for both. L3 stands next to the stick, not on it (Michael).
- **Egg.** Small and brown on sand, and his own head can hide it. With hints hidden the mother's bubble shows three ticks and never the egg (`croc` bubble in `Swamp.draw`). Proposed: her bubble changes to egg and heart, and she nudges it now and then. A glow was Michael's first idea; the art bible keeps soft light for fireflies and glowcaps, so a drawn sign would fit better.

## Settled by Michael, 2026-12-29
- With his neck up F puts nothing down, anywhere, also where nobody wants the thing.
- He may open a cage with something in his mouth.
- Controller: mouth on R2 and X, camera on L1, R1 and the D-pad, run on L2, sneak on a click of the left stick that begins and ends it.
- Hints and the page Controls follow the device used last. The pad's buttons are drawn each in its own shape; key caps with names and a small whole controller were the other two kinds.
