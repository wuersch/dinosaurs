# Progress

**Next session: start with `docs/NEXT.md`** (open changes, decisions, order).

**Newest (2026-12-26, branch `dev`):** the user's playtest worked through, `PLAYTEST_PLAN.md`; what differs from the plan and why is at its end. Waiting for the user's own play, above all of the kitten (its rules are unchanged on purpose).

**Before that:** one chain through every area to the ending. What it is: DESIGN, "The chain". Why it looks as it does, and every deviation from the plan: `QUEST_CHAIN_REVIEW.md`. Waiting for the user's own play.

Branches: `main` is what is live, `dev` is where the work happens. The branches `slice`, `triage-now`, `caves` and `quest-chain`, named in older texts, are all part of `dev` and gone.

Play: `http://localhost:5173/?new` (fresh save). Other flags: `?skip` no intro, `?gray` gray room, `?seed=`, `?rate=2` double speed (dev only). Keys 2 and 4 switch the anti-aliasing between 2x (default) and 4x until the next reload (dev only; `dbg.aa(2)` in the console does the same). The dev server on port 5173 is usually the user's own: use it, don't stop it.

Run: `npm ci` once, then `npm run dev` (Node from Homebrew: `brew install node`).

## Where the user plays
- MacBook Air, with the touchpad **and** with a mouse. All frame times in this file were measured on a MacBook Air M4 (Mac16,12), in Chrome.
- iPad, with a keyboard. Touch controls wait until the game is feature complete (user, 2026-12-25).
- Later: a desktop PC with CachyOS (Linux). Nothing has been tested there. To check then: Firefox as well as Chrome, screens faster than 60 Hz, another GPU and driver.
- Not tested yet: a real touchpad. The tools move a mouse pointer. A two-finger swipe may make the browser go back a page.

## Publishing
Live at <https://dinosaurs.omnom.ch> (Azure Static Web Apps, Free plan). **Every push to `main` goes live**, through the workflow in `.github/workflows/`. Unfinished work goes on `dev`, which publishes nothing; a pull request into `main` gets its own public preview.
- Azure runs `npm run build` and publishes `dist/`. It takes the Node version from `engines` in `package.json`.
- The game must sit at the root of a domain: it loads `/assets/hero.glb`.
- The domain is a CNAME record in Azure DNS. Keep it, the certificate depends on it.

## Checks (all in `tools/`, run as `npm run <task> -- <args>`, dev server must be running)
| Task | What it shows |
|---|---|
| `shots <tag>` | contact sheet of ten fixed bookmarks |
| `strips <tag> [names]` | motion strips: idle walk sneak run neck turn brush wash pan far |
| `play` | 32 s on real keys and mouse: latency, clipping, stuck time, events |
| `perf` | headed frame times, GPU timer, simulated 30 min soak |
| `throughput` | whole-frame cost without vsync; noisy on Apple silicon |
| `shimmer` | how much far line work flickers while the camera creeps |
| `compare <out> <tagA> <tagB> <shot,shot>` | side-by-side sheet of two capture tags |

No npm script, run with `node tools/<name>.mjs`:
- `check`: **run this first, 3 s.** Everything that can be checked without playing, and the same game as in the stored trace. Changed the rules on purpose? Look at the differences, then `check --accept`. `--only=men` and so on runs one part. `--only=lines` lists what is wrong with the ways and the water; for now these are notes and no failures.
- `exact <name>` before and after a change that must not be seen, then `exact --cmp <name> <other>`: 31 pictures, to the pixel.
- `census <name>` before and after a change to the planting, then `census --cmp <name> <other>`: every kind by region, marked when off by more than 5%. `census --move` moves ways by 5 m in the browser only and says how far the farthest changed plant is.
- `roam 60`: held run key in 8 directions; seconds running on the spot, longest leg stretch. `--wander` picks a new direction whenever he stops, `--only=E,W` limits it.
- `cases <tag> [names]`: staged problem spots (stuck, bump, legs, run, trees, faces, foliage). With `BASE=<url of an older build>` it prints before and after.
- `heads <tag>`: his face from the game camera, 16 views. `prod`: serves `dist/` as plain files and plays it.
- Also `smoke` (starts, prints console and state), `slide` (paper grain stays on the ground), `one` (one frame at any spot).
All tools use `http://localhost:5173/`; set `URL` for another port.

Format before a commit, without adding a dependency: `npx prettier@3.10.3 --print-width 130 --single-quote --no-config --write "src/**/*.ts" "tools/*.mjs"`. `git config blame.ignoreRevsFile .git-blame-ignore-revs` lets `git blame` look past the commit that did it to everything.

Run one tool at a time; the tools themselves open one window at a time too (`roam --par=` is the exception, and off). On 2026-12-25 the MacBook Air went down while three playthroughs ran at once.

Two `shots` runs of the same code are not pixel-identical, because the game runs in real time before the first jump. For an exact comparison use `exact`.

Added with the one story for camp and swamp:
- `slice`: the whole chain from a new save; `--from=caves|swamp|volcano|camp` starts later. `cheat`: the shortcuts that must not work; `--part=camp|drum|caves` runs a third of it. `tools/bog.mjs` and `tools/den.mjs` hold what they share.
- `reserve`: true ms per frame and what is left of 16.7 at fifteen spots (corrected on 2026-12-27, older numbers were too high, see MAP_PLAN, run "rock"). `--compare`: draw range and anti-aliasing against each other. `--at=stall,camp` for some spots only.
- `feel`: how often rocks stop him, from how far his steps wake a sleeper, how often a prompt lies on his body. Fixed steps, 7 s.
- `story`: old saves (version 3) in six states, saves from places that are rock now, egg and bread come back when lost, what granny takes. Fixed steps, no walking.

Added with the mountain:
- `around`: walks against the mountain from every side and from inside, with the border of the land switched off. Only mouth and tunnel may let him through. `--map` draws every walk.
- `mount <dir>`: the spots round the mountain with the game's camera; `--model` from the air as well, `--cmp=<other dir>` side by side.

Added with the closed ring (run 5b):
- `ring`: floods the ground from the nest with the gate shut, then walks against the stone ring from every side with the border switched off. Only the gate may let him in. `--flood` only the first part, `--map` draws every walk. Two browsers side by side, about 45 s.

Added with the camp's high ground (run 5b):
- `high <dir>`: the face and the gate from the road, from the way up and from above, one sheet.
- `rock --of=wall`: makes the face into `wall.bin`, after a change to `face.ts`, `high.ts`, `terrain.ts` or `HIGH` in `lines.ts`. `MORE='&coloured'` before any tool that opens the game adds to its address.
- <http://localhost:5173/gray.html>: mountain, land, face and ring in plain gray, to work on their form. Every stone can be moved, turned, scaled and marked as deleted; "Copy changes" gives the positions as text.
- `check` compares with the stored trace without heights (`?legs=off`). All eight scenes are listed there as known to differ, so the trace proves nothing until the gameplay run records it anew.
- `reserve` also measures before the gate and on the road along the face.

Added with the deep forest (run 6):
- **Key M** (dev only, `src/dev/marker.ts`): marks where he stands and numbers the plants round him; the list with their places is copied, to say which plant is meant.
- `nest <out>`: the opening view unpainted and painted, the start of the trail without him in the way, and from above.
- `check` fails when something solid stands in stream or pond. `census --move` measures from the way as it is laid. `reserve` also measures four spots in the forest. `spot` lets trees before him fade as the game does.

Added with the open jungle (run 7):
- `water`: walks him into every water and says how far he got. Only the warm lake and the swamp's arm behind the jam may stop him. About two minutes.
- `page`: he runs and walks at the page's end in the west, south and east, straight and at a slant: does he slow down, halt, slide, and is he ever stuck? `atlas <dir> --only --box=x0,x1,z0,z1`: a piece of the map from above.
- `gaps`: pushes him from a grid in eight directions and names what holds him: the page's end, a thing, a face, a slit between two things, or something UNSEEN. `--trail` does it along the stream trail, `--grid=4` and `--box=x0,x1,z0,z1` set how fine and where.
- `peer [out]`: his look at the page's end (`?peer`, on trial) with real keys, in the west, south and east: how long it lasts, and how soon it breaks off when the player turns away.
- `slits`: every two solid things in the world that he almost fits between, and whether there is a way round. Five seconds.
- `chases`: 40 chases on fixed steps, 28 through the forest and 12 at the page's end, with the friend, and the whole camp's flight to the swamp. `--trace` prints each.
- `cheat --part=ring`: against the camp's ring from twelve sides, and from outside at everything that lies in the camp.
- A laptop that falls asleep makes long tools look as if they hang: put `caffeinate -ims` before them.

Added after the user's playtest:
- **To try the kitten:** <http://localhost:5173/?skip&kitten> starts in the hall with the three pictures done. Nothing is saved.
- `frog`: the guard and his frog at four distances, fixed steps. `poses`: measures the three shadows and writes `poses.json`. `places <dir>`: the places the user photographed, as they are now. `models <tag>`: the big animals and the eggshell from the game camera, enlarged. `map x0 x1 z0 z1`: the ground as letters. `pics out.jpg cols width a.png=label ...`: any pictures side by side.

Added with the swamp:
- `swamp`: the swamp from a new save with real keys and mouse, about 110 s. `--from=secrets|home|gift` runs one part alone (24-45 s). `bogstrips <dir>`: strips of heron, net, catch, dunk, swim.
- `fisher [metres]`: eight ways to play against the fisherman, fixed steps. Staying put should end in the net, swimming off should not.
- `spot <out> "x,z,yaw,neckY,hour;..."`: a sheet of any places; a leading `s` means relative to the middle of the swamp. The fisherman stands still there.
- `perf --at=x,z`: frame times at any spot, without the soak. `shots` now also has nine `bog_*` bookmarks.
- The slice bot sometimes prints STUCK in the camp: its 10 s limit while sneaking, nobody and nothing in his way. Same on the build before the swamp. How often it is caught varies from 1 to 6 on the same code.
- `node tools/sheet.mjs`: the rule that changes the size of the picture (`src/render/sheet.ts`) on nine made-up machines, no browser needed.
- Saves: `src/game/save.ts` checks every field when loading. When a field changes its meaning, raise `VERSION` and add a step to `MIGRATE`. A save that is replaced or unreadable is kept under `sauropod.save.aside`.
- Models: the build stores them packed as `.glb.gz` (`vite.config.js`), `src/core/model.ts` unpacks them.
- Rustling reeds are heard by people: changing how plants swing changes the sneaking. `LAIR_BEND` in `clearing.ts` therefore only changes how they are drawn.
- `node tools/hints.mjs`: prompts at his feet never cover each other, five situations at three window sizes. `page.hint` moves a prompt down past the ones already drawn (`Page.free`).
- To compare with an old build: `git worktree` plus `npx vite --port 5190`, then `URL=http://localhost:5190/ node tools/...`.

## Review rounds (fresh reviewer each time, same rubric)
| Round | Build | Hero | Painterly | Composition | Animation | Movement | Performance |
|---|---|---|---|---|---|---|---|
| 1 | r3 | 7 | 7 | 6.5 | 6 | 6 | not scored |
| 2 | r6 | 8 | 8 | 7 | 7 | 7 | 7 |
| 3 | r9 | 8 | 8 | 7 | 7 | 7 | 8 |
| 4 | final | 8 | 7.5 | 7.5 | 7 | 7 | 7.5 |

| 5 | f1 | 7.7 | 7.8 | 7.4 | | | |
| 6 | f3 | 8.0 | 7.8 | 7.7 | | | |
| 7 | f6 | 7.8 | 7.9 | 7.6 | | | |

**The bar of 8 is not met.** Rounds 5-7 all land just under it, so more tuning of the same things is unlikely to help. Movement is no longer scored by reviewers; the user judges it.

## Stage 2, the vertical slice (2026-12-24, not finished)
Plays from waking up to the ending. Stopped at the turn limit with the bar NOT met.

Shown: `tools/slice.mjs` completes it from a new save with real keys and mouse (last run before the final lens and nest change); one fresh playtest (ending after about 12 minutes, caught 6 times) and its main points fixed, but not played again by anybody new; bookmarks held against `base2`; 60 fps in the home clearing; 0 console errors.

Not shown: every rubric line at 8; the real-time 30 minute soak (`tools/soak.mjs`, never run); performance in the camp; 20 minutes of play; a real iPad.

Fresh review: hero 8.4, painterly 8.2, composition 7.0, animation 7.6, movement feel 7.4, stealth clarity 6.8, density 7.8, humor 8.1, performance 8.2.

### After the user's play (2026-12-24)
- Guard turning on the spot: he was wedged between a cave and a fire pit on his round. Walkers now plan a way round; `camp` checks it.
- Yellow patches: firelight at night whose fires were still blank paper. Fires are now painted from the start and the light is orange at the flame.
- Friend idle beside his egg: the hole is higher and he visibly fails to get it.
- Controls: keys steer from his point of view; V for the old way. Open: whether the camera should also swing behind him. The scenery is staged for one viewing side, so that is a large change.
- Signs after a catch were not understood: now four different ones, put up in front of the player. The nest is a woven bowl with a bed (this also settles item 6 below).
- Costume: its effect was not understood. Now people wonder and wave, the wig slips, and a sign over his head names what gives him away. Somebody who has just waved lets him pass closer.
- Friend celebrated inside the hero: he now gives way to the hero's body.
- The egg in a ring of stones made no sense: it now stands on a cave window's sill, with a girl who wants to fry it.
- The girl stood in the wall and stared at him: the kitchen is now a bigger rock with a room, a stove and flickering light; she cooks, looks out now and then, and ducks when she sees him.
- Key page: Shift shows a galloping dinosaur instead of a drop, and Q / T for the camera were missing.
- "Cannot sleep" and "sleep until dark" contradicted each other: with the drum in the camp he lies awake and waits (drum, running clock, open eye), without it he sleeps. This also replaces the crossed-out Zzz.
- Zzz letters are drawn further apart.

Future iteration, wished for by the user, not started: a bigger camp with more to see. Today too much happens in its front part.

Do next, in this order:
1. Stealth clarity: one flat wash per watcher with one firm edge, no wavy lines inside, only the relevant cones strong, colour = state; marks on a paper patch above everything, tied to their owner; an eye icon that clearly differs between hidden and seen.
2. Smoke: translucent, soft, never over a character, the drum or the chief.
3. Camp composition: quiet, thin foreground reeds; darkest darks for hero, people, drum, food. Caves with an owner and signs of living.
4. Staging: hero steps back and faces the viewer at the trade; friend stays clear of his silhouette; wig pushed back so the eye shows, also in the ending.
5. Walk: shoulder and hip roll, head dip, late neck, tail counter-swing. Dust and squash on stops.
6. (done) Nest.
7. GPU p95 is 22 ms at a clean 60 Hz: explain it, and measure the camp at night in a chase.
8. Then: `slice`, `room`, `reach`, `touch`, `shots` + `compare`, a new playtester, a new reviewer, `soak`.

Decided by the user: the camp is a rocky hollow with cave mouths, fire pits and smoke, no huts, fences or totems (2026-12-24).

Open with the user:
- Another round on the list above?
- Is about 12 minutes long enough? Proposed if not: a second favor for the friend, no extra fetching.

Tools: `camp` everybody's behaviour with him at nine spots (spinning, walking nowhere), `steer` keys from his point of view (the bots use `?steer=screen`), `slice` whole game by real input (`--from` see above), `room` four ways of playing the stealth loop, `reach` can he get everywhere, `touch` iPad input, `chase` filmed sequence, `look` any staged view, `eyes` head close-ups, `soak` 30 real minutes against a built copy (`URL=`). Baseline for comparisons: `captures/base2/` (git-ignored, only on this machine).

Learned: run at most two game windows at once when measuring, more makes the bot late and the numbers wrong. Do not edit `src` during a run, the page reloads.

## Next, from stage 1
1. Face in right profile (`portrait`, `hero_card`): the lid still slopes towards the snout and can read as cross.
2. Dense jungle: fewer mid-greens of equal strength, one dark cluster in front, pale ground around him.
3. Redraw birds, butterflies, litter and log ends as simple ink shapes; angular pond edge.

## Known gaps
- Measured on one Apple M4 only.
- The shimmer metric does not separate good from bad; outline stability is judged by eye.
- Night has a palette but has never been captured or reviewed.
- Soft ferns can still cross his chest for a moment in dense planting.
- Striped ink-only fronds among coloured ones look like missing colour.
- GPU time at the 95th percentile varies between 13 and 18 ms from run to run; no frame was dropped on the test machine, but the reserve is thin.

## The chain (2026-12-26)
State before the user's playtest. Since then: the guard leaves for good with his frog, the picture over the free gate and the pointer exist only in the easy game, the armoured one no longer waits for the egg, the step behind the camp is closed, and a stream has replaced the geysers before the caves.

Four fresh playtests with real keys, none of the players had seen code or brief. What came out of them:

| Found | Now |
|---|---|
| Thrown out of the camp 8 times, a new frog from the pond each time | The frog moves in beside the gate once the guard has heard it; the camp looks away longer after a catch, the wig stands a closer look |
| Obstacles turned him round for good | He keeps the heading the player gave him (`Hero.aim`) |
| Pointer at the margin too small, and it led through rock, to a dead end with the egg | Larger, on paper, comes in big; follows the ways and the caves (`lead` in `stone.ts`); `check --only=way` walks it |
| "Bread to cave" was taken for the cave in the camp | A stone with a red hand, as they stand along the way |
| Signs stood in the gate, reeds beside it looked like a second one | Both moved |
| Nobody saw that the guard had left | A picture over the free gate |
| After the story a player went on to the outlook, with nothing to do there and the way back hard to find | The armoured one lets nobody by without the egg |
| A frog taken for a little crocodile, or picked up instead of the egg | The mother shakes it off; the egg comes first |

Shown on the final code: `slice` complete from a new save (648 s of game time, 324 s at double speed, caught 0 times, 0 console errors); `cheat`: all shortcuts shut; `check`, `story`, `reach`, `hints`, `touch`, build. Frame cost as before the change (camp edge 13 ms before and after); 60 fps at the outlook, the gate and in the camp, worst frame 17.7 ms. All bookmarks held against the build before; differences are content (crocodile, frog at the pond, children, rock nest).

Not shown: the state after the last fixes has not been played by anybody new, and nobody new has played the whole chain in one go: four players covered it in overlapping parts. A real iPad. The 30 minute soak. Known: `swamp --from=gift` fails, as it did on the build before.

Open from the playtests: he can run on the spot against things hidden by plants; open-looking ground ends without a sign beside the geyser steps; bubbles can cover each other; the step behind the camp looks passable from below; what the stars are for.

## Stage 4, the caves (2026-12-26)
What it is: `docs/DESIGN.md`, "The caves". Look: `docs/ART_BIBLE.md`, caves colour script. State before the chain; the hall has one fire and five secrets now.

Tools: `slice --from=caves` starts at the caves; `denstrips` films the big moments; bookmarks `den_*`. After moving the fire, the outlines in `poses.json` must be measured again (`poses`).

One fresh playtest (about 55 calls, reached the volcano view, 2 of 4 stars, no errors). Fixed since, not played again by anybody new: the painter shows the place and what is wrong, thresholds are clean, the back door can be seen, bats wake when poked, people step out from behind him.

| Round | Hero | Painterly | Composition | Animation | Movement (from strips) | Density | Humor |
|---|---|---|---|---|---|---|---|
| 1 | 8 | 7 | 5.5 | 5.5 | 6 | 6 | 7.5 |
| 2 | 8.5 | 7.5 | 6.5 | 7 | 6.5 | 8 | 8.5 |
| 3 | 8.5 | 8 | 7 | 7 | 6.5 | 8 | 8.5 |

Round 3 came before the last fixes (shorter gap when the shadow changes fires, clearer painter bubble), which nobody new has judged.

Shown on the final code: `slice --caves` complete twice from a new save (3 pictures, 4 of 4 secrets, caught 0 times), `swamp` complete twice, `slice` in both orders, `story`, `check`, `reach`, `hints`, `room`, build; 60 fps in the hall, worst frame 17.8 ms; 0 console errors. Home views differ from before only by the cliff and waymarks far off; `bog_dusk` and `bog_under` were changed on purpose.

Found on the way, older than the caves: a fish lost by the dunked fisherman could lie beside the egg and be picked up instead of it, every time. Egg and drum now come first (`Session.nearest`).

Open: composition, animation and movement are below 8. While he walks he can still cover the painter for a moment; small faces clot with ink; the floor shadow away from the wall has hard edges; the cave mouth has no thickness; he does not react to geysers; what the four stars are for is unclear. Not shown: a second fresh playtest, frame times in the caves on the iPad.

Changed in older regions as well: fires everywhere are painted anew (pale heart, red tips), dusk in the swamp is deeper amber, and under water a strip of surface stays along the bank, so it no longer looks like a dry pit.

## Stage 3, the swamp (2026-12-25)
What it is: `docs/DESIGN.md`, "The swamp". Look: `docs/ART_BIBLE.md`, "Colour script, swamp".

Shown on the final code: `swamp` completes from a new save (all goals, 4 of 4 secrets, wool, frog decoy); `slice` completes from a new save with every step; `room` sneaking gets the food 3 of 3, strolling, fleeing and hiding all raise the alarm and get none; everything reachable; 60 fps in the swamp, worst frame 18.7 ms there and in the clearing; 0 console errors; `camp` still reports a child spinning for 2 s; ten old bookmarks held against `base3`, with two intended differences (reflections in the pond; the tree right of the pond is gone, it stood in the way to the swamp).

Two fresh playtests. The first was netted 5 times and got stuck at invisible trees; the second finished everything in 6.5 minutes. Fixed since the second, not played again by anybody new: the nest shows its key, the skeleton and the signs no longer vanish, no net near the toad mother, the fish can be given back, easier first frog, wider way in.

| Round | Hero | Painterly | Composition | Animation | Movement (from strips) | Stealth | Density | Humor | Performance |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 8.5 | 7.5 | 6.5 | 7 | 6.5 | 6.5 | 8 | 8.5 | 9 |
| 2 | 8.5 | 8 | 6.5 | 7 | 7 | 7.5 | 8.5 | 8.5 | 9 |
| 3 | 8.5 | 8 | 7 | 7 | 7 | 8 | 8.5 | 8.5 | 9 |

Round 3 judged commit 8d0400d. After it, and not judged by anybody new: cattails redrawn (fewer, pointed blades, inked heads), plainer skin on people seen from afar, darker raft, smoke moved off the largest sign.

Open from round 3: the underwater view looks like a dry pit with an abrupt edge; dusk in the swamp is too close to day; little white paper; the dunk needs more in-betweens; what the four stars are for is unclear; the fisherman's face is still small.

Not shown: performance in the camp at night, the real-time soak, a real iPad, a real touchpad, Linux, anybody finding the swamp without being told.

Known: a tadpole can lie on dry sand after a catch. GPU p95 is 23 ms at a clean 60 Hz.
