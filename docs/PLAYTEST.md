# Playtest of 2026-12-29: where it stands

Nine reports from human testers, played on the live version (`ffadea0`). All were checked in the running game. Work is on `dev`. What is built is described in `DESIGN.md`; this file says what is left and can go when nothing is.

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
| + | Controller in the menu | built, `892c885` |
| + | Controller layout | **open**, changed again by Michael, see below |

## Tested
On the state before the last small change: `slice` (whole game, COMPLETE), `swamp`, `cheat` (all four parts), `story`, `menu` (all parts). After it: `check` (trace unchanged), `frog`, and a test of that change alone. It is `Swamp.pressFull`: F pressed again while he bites a trap does not drop what he holds. The controller was only tried with an emulated pad (`node tools/menu.mjs --only=pad`); Michael tried a real PS5 pad before these changes, not since.

## Next: the controller layout
Michael, 2026-12-29, after `892c885`: turning the camera with the D-pad is ok, but L1/R1 are better for it, with the D-pad kept in addition. F goes on the trigger, R2.

| | Now (`PAD` in `src/core/input.ts`) | Wanted |
|---|---|---|
| Mouth (F) | X, L1, R1 | R2; X was his button from the start, and he has not asked to take it away |
| Camera | D-pad left, right | L1, R1, and D-pad left, right |
| Run | R2 | **not said: R2 is taken now** |
| Sneak | L2 | not mentioned |

- **To ask Michael first:** where does run go? A suggestion: run on L2, sneak on a click of the left stick (L3). Both thumbs stay on their sticks. He has not seen this suggestion decided on.
- To change with it: `PAD`, the pad part of `tools/menu.mjs` (it expects L1 and R1 to be the mouth and to turn no camera), the table in `README.md`, and in `DESIGN.md` the line on controls that starts with "Controls:".
- R2 is analogue: `read` counts it from 0.4 on. `padMenu` goes by `pressed`, so check that an R2 held while the menu closes does not become a bite.
- Asked, not answered: the prompts in the game show F and the mouse also when he plays with a pad. Should they show the pad's button and stick? If so, together with report 3.

## Then: ledge and skeleton (7, 8)
- **Ledge.** `faceBodies` in `src/world/face.ts` puts the bodies along the foot of the face, pushed outward where the wall juts out (`JUTS`, near z = -52 and z = -70). Behind those two bulges nothing stops him from above, and there the ground drops inside the rock (`high.ts`): he stands about 3 m deep, up to 4.7 m under the top of the rock.
  - Tried at runtime, not in the source: a second row, the same bodies without the jut (0.55 m inside the foot, r 0.95, every second point of `FOOT`, from 3 m along it on). Sunken spots 96 -> 0 on a grid of 0.25 m; the ground he can reach below the face stayed the same (3978 cells).
  - `CLAUDE.md` asks for `node tools/rock.mjs --of=wall` after a change to `face.ts`. The shape itself does not change. Then `check`, `reach`, `ring`, `gaps`, and pictures there.
- **Skeleton.** `F('bones', -13.8, -8.6, 0.8, ...)` in `FURNITURE`, `src/game/layout.ts`, world -37.0, -48.3. The boulder behind it is at -38.8, -50.2 with r 2.4; two of five pairs of ribs are inside. About 1.3 m forward along its own heading: around `-12.8, -7.6`. Not tried.

## Then: sneak symbol and egg (3, 9)
Look: two or three variants that differ in kind on one view, then Michael chooses.
- **Sneak symbol.** The hint `sneak` in `Jungle.hint`: C, plus, mouse or hand, down, shut eye. The hand with the finger is the touch version of the mouse. C alone sneaks. Proposed: C and a sneaking sauropod, without hand or mouse.
- **Egg.** Small and brown on sand, and his own head can hide it. With hints hidden the mother's bubble shows three ticks and never the egg (`croc` bubble in `Swamp.draw`). Proposed: her bubble changes to egg and heart, and she nudges it now and then. A glow was Michael's first idea; the art bible keeps soft light for fireflies and glowcaps, so a drawn sign would fit better.

## Settled by Michael, 2026-12-29
- With his neck up F puts nothing down, anywhere, also where nobody wants the thing.
- He may open a cage with something in his mouth.
