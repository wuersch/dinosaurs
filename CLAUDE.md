# Sauropod: notes for Claude Code

A small browser game: a sauropod who can't sleep because the camp drums. Watercolour and ink, no words anywhere. TypeScript, Three.js on WebGL2, Vite. Michael decides on look and feel; you build, check and report.

## Where things are

| File | What it holds |
|---|---|
| `docs/MAP_PLAN.md` | The map rework and where it stands: its runs, each with a "done when" and its stops |
| `docs/DESIGN.md` | How the game works now. A run rewrites the lines it makes untrue |
| `docs/ART_BIBLE.md` | The look |
| `docs/PROGRESS.md` | All tools, one line each |
| `docs/concept/BACKLOG.md` | Ideas only. Nothing in it is built unless a prompt names it |
| `src/world/lines.ts` | Coordinates of places, ways, water and borders, nowhere else. What stands in the camp is in `src/game/layout.ts`, in the hall in `src/world/stone.ts` |
| `docs/concept/*-reference.*` | Michael's reference pictures. Never commit them |

## Git

- `main` is live, every push to it publishes. Don't touch it.
- Work on `dev`. Commit at every working state, don't push; Michael pushes.
- Commits are signed with Michael's SSH key. If it is locked, stage everything and ask him to run `ssh-add`. Never commit unsigned.

## How a run goes

- **One kind of change per run.** If something outside it turns out to be needed, note it and stop.
- **Stop where the plan says,** and show the evidence in the conversation.
- **Never lower a bar to pass it.** The stored trace (`check --accept`) is recorded anew only when the run was meant to change how the game plays, and then you say so.
- Where the plan turns out wrong on the ground, do what looks and plays right, and list it as a deviation.
- **End a report** with: what is done, the evidence, deviations with reasons, what was not done, run or explained, questions for Michael.

## Matters of look

- Show it on one view first, in two or three variants that differ in kind. Wait for Michael's choice before building the rest.
- For rock and land, form and look are one thing. Don't build plain shapes first and dress them later.
- When Michael describes a fault, the fix is yours to find. When he states a wish, build that.
- Approved, not touched unless he asks: the mountain's layered beds, the cave mouth, the waterfall, the tunnel and gate, the warm area with its terrace pools, the camp's rock.
- Pictures are judged by a fresh subagent that has seen neither the code nor the references. For before and after, don't tell it which is which.

## Rules of the game

- No words in the game. Drawn keys, thought bubbles, marks over heads.
- No invisible walls. What stops him is something he can see and understand: rock, water, a thicket.
- To give something away, his head has to be where it is taken: near the ground, or level with the hands. With his head up he just drops it.
- The camp has one gate, and its people lay no hand on him outside it. In the swamp the fisherman can net him. At the caves nobody hunts him.
- A path starts and ends at a place or another path. Nothing solid stands in a path, and paths cross water only at fords.
- The mouse is his neck. The iPad with a keyboard must keep working: neck by touch, the rest by keys.

## When something fails

When a test, a script or a shortcut into the middle of the game fails, suspect the setup first. Ask whether what you see is a rule of the game before you change the game.

## Running and measuring

- Most tools need the dev server on port 5173 (`npm run dev`). If one is running it is Michael's: use it, don't stop it.
- At most two game windows at once; three playthroughs have crashed the laptop.
- Don't edit `src/` or `public/` while a playthrough runs: Vite reloads the game under it.
- Measure frame time and loading with a visible window and nothing else running, never with `HEADLESS=1`. If the machine is busy or the screen locked, say so and leave the check open.
- The limit is 16.7 ms a frame. `reserve` gives the true cost; report the slowest frames too. Its numbers from before 2026-12-27 are too high.
- After a change to `rock.ts`, or to the mountain, falls or tarn in `lines.ts`: `node tools/rock.mjs`. After one to `warmrock.ts`, `warmland.ts` or the warm lines: the same with `--of=warm`. `check` says when it was forgotten.

## Tools you will use most

| Command | What it shows |
|---|---|
| `node tools/check.mjs` | Rules, tables, saves, the stored trace, the lines. No playing, about 20 s |
| `node tools/reach.mjs` | Whether he can walk everywhere he has to |
| `node tools/story.mjs` | Old saves, lost things coming back |
| `node tools/exact.mjs <name>` | The reference pictures; before and after a change, then `--cmp <name> <other>`, to the pixel |
| `node tools/spot.mjs <name> "x,z,yaw"` | A quick picture of any place |
| `node tools/slice.mjs` | The whole game with real keys. `--from=caves` and the like for a part; only the whole counts as proof |
| `node tools/cheat.mjs` | Whether the shortcuts stay shut |
| `node tools/reserve.mjs` | What a frame costs at nine spots |
| `npm run map`, `npm run walk` | The world from above; every path on foot with pictures |
