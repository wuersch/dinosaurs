# History

How the game got here: old reports and plans, word for word as they were written, moved here on 2026-12-28 from `PROGRESS.md` and `NEXT.md`. **Nothing here is kept up to date.** Names, places, numbers and "open" points may be long gone: the big toad is a crocodile now, the tadpoles are little crocodiles, the bats are gone. How the game works today is in `DESIGN.md`, what is open in `PROGRESS.md` and `concept/BACKLOG.md`.

# From PROGRESS.md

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

# From NEXT.md (plan of 2026-12-25)

Start here, then read `docs/DESIGN.md` and `docs/reviews/TRIAGE.md` (findings are named G, C, P, M there). Tick items off here, and delete this file when it is empty.

## Where things stand
| Branch | Contents | State |
|---|---|---|
| `main` | First clearing only | Live. Every push goes live |
| `dev` | Everything else: camp, swamp, caves, the one chain to the ending, and the changes from the user's playtest | The one working branch. On GitHub since 2026-12-26; a push to it publishes nothing |

- **Newest (2026-12-26):** `docs/PLAYTEST_PLAN.md` is carried out; deviations at its end.
- **Before that:** the one chain through every area, see DESIGN, "The chain", and `QUEST_CHAIN_REVIEW.md` for the reasons.
- **Map survey (2026-12-26):** `docs/MAP_SURVEY.md`, waiting for the user's review. Nothing in the world was changed. `npm run map` draws the world from above, `npm run walk` walks every path.
- **Map plan (2026-12-26):** `docs/MAP_PLAN.md`, runs 1 (one file for the lines, `src/world/lines.ts`) and 2 (sowing by place, `src/world/sow.ts`) are done and reviewed. Run 3 (ways and water, `src/world/ways.ts`) is done. The trail along the stream is shut until run 6 or 7.
- **Next:** the user plays it, then decides about the kitten.

The steps below were written on 2026-12-25, before the chain and the caves. What is still open in them is still open unless it says otherwise.

## Step 1: play and tidy up
1. Done 2026-12-25: the user played the fisherman and the concert ("fine"). From it: with the heron on his head the fisherman now shows why he does nothing.
2. Done 2026-12-25: the three rough checks from the triage are now `check` (trace), `exact` (pictures) and `story` (old saves); `tools/triage/` is gone.

## Step 2: one story instead of two (replaced by the chain, 2026-12-26)
Kept for the reasons only. The toad mother is a crocodile now, the bread goes to the hungry one at the caves and is no food for the wig, and `slice` has no `--first` any more.

Built 2026-12-25. Proof: `slice` and `slice --first=swamp` both play to the end, `swamp`, `story` (old saves, lost things, granny's rule), `hints` and `room` are fine.

**Chain:** friend wants their egg -> the toad mother sits on it -> bring her three tadpoles -> egg to the friend -> friend knocks the drum loose -> carry it home -> sleep.

Still open:
- The wig and the kitchen window can be skipped by going to the swamp first. Left as it is on purpose, see "Open threads".
- [ ] The bread has to be fetched without the wig, the egg used to be fetched with it on. By day the script is caught 4 to 7 times on the way. Does it feel too hard? The user plays it.
- [ ] A person who does not know the game finds the egg.

**Done when:** a new save plays to the end in both orders (camp first, swamp first), saves from before the change load in all four cases, and a person who does not know the game finds the egg.

**Decided by the user (2026-12-25):** the bread from the kitchen window is mandatory, one of the three foods for the wig. That way everybody uses the neck at the window once.

## Step 3: small gameplay fixes
Built 2026-12-25, not yet played by the user. Numbers: `node tools/feel.mjs`.
- [x] G1: running wakes a sleeper up to 3 m away. Walking and sneaking past do not (`RULES.wake` in `caveman.ts`).
- [x] G8: the key moves to a free place beside the thing. On his body in 1 to 2 of 24 positions, before 7.
- [x] G6: the Space key shows when the heron lands, until he has sneaked with it once. Only sneaking keeps it; DESIGN now says so too.
- [x] G3, rest: the second rock of the pair no longer stops him while he goes round the first, and he takes a short gap if there is no long one. Running straight at the pair: 12 stops instead of 19. Along the south side: 7 instead of 10, all head-on into the big rock, which is meant to stop him. Walking hardly changed.
- [ ] Neck in the camp: option A (reeds stay up) is in. If the neck still feels thin after playing, option B, head height counts in the open.

## Step 4: frame time
Built 2026-12-25. `node tools/reserve.mjs` shows the true cost of a frame and what is left of the 16.7 ms at five spots; `--compare` lets the variants below take turns (42 s, or less with `--at=camp`).

| ms left | Home | Mere | Stall | Camp edge | Camp middle |
|---|---|---|---|---|---|
| Before | 6.5 | 4.4 | 5.0 | 3.1 | 3.4 |
| Brush to 26 m | 7.0 | 4.4 | 5.0 | 3.6 | 3.8 |
| Brush to 26 m and 2x (now) | 8.1 | 6.3 | 6.7 | 5.2 | 5.5 |

- [x] P1: the reserve is measured (`reserve`, a tool of its own beside `perf`).
- [x] P3: soft plants end at 26 m, leaf by leaf over the last 4. Trees, rocks and houses stay to 36, they are landmarks. Saves about 0.5 ms in the camp, not the 2 ms of the triage; ending everything at 26 m would save 0.2 to 0.5 ms more.
- [x] P2: 2x instead of 4x anti-aliasing. Saves 1.5 to 1.7 ms in the camp. The user compared both in motion and saw no difference. Keys 2 and 4 still switch it in the dev version (`samples` in `pipeline.ts`).

## Step 5: code, before the next region, in this order
- [x] C5: `node tools/check.mjs` checks rules, tables, saves, sight, walking and the cavemen, and plays a stored trace (`tools/trace.json`), 3 s. `node tools/exact.mjs` compares 19 pictures to the pixel, 20 s a set. It found three bugs, all fixed:
  - People far away were updated by the number of pictures, not by time, and lived at half speed.
  - Whoever lost him to a safe place (granny's rug) raised the alarm once more: 5 of the 15 alarms in the trace.
  - A way round could end inside an obstacle, and he pushed against it for good.
- [x] C8: the tools ask `dbg.story` (typed, in `src/dev/debug.ts`) instead of reaching into the game. When something moves, only that place changes, and the type check finds it.
- [x] C7: formatting only, commit `ae865cb`. The build was the same to the byte. Run it again after changes: see PROGRESS.
- [x] C4: `Gaze` hands out fans as they are asked for, the six lamps go to the nearest lights, and a missing chief, guard or forager is named when the game loads.
- [x] C6: `watch.ts` (suspicion, marks, fans), `thrownout.ts` (caught and put down elsewhere) and `core/clock.ts` (night) are shared by the cavemen and the fisherman. The camp still turns in at 20.2 and the swamp at 19.6, now written down side by side.
- [x] C2: camp and swamp are both a `Region`; how to add one is in DESIGN, "Regions". Nothing was built ahead for the next one: it has to show whether the cut is right.
- [x] Found on the way: after his first meal the cavemen did not hear his steps for as long as the game had been running before it. Fixed, `story` checks it. The camp is a little harder after the first meal than when it was last tuned.

## Later
- Look of the camp (deferred by the user) and the bigger camp (needs step 4 first). Touch controls, once the game is feature complete. C3, P5, P9.

## Open threads
- What the stars are for.

## Ideas, not to be forgotten
- **The Pamir as ear warmers in a wintery area** (user's idea, 2026-12-25). Model `wool` in `props.ts` and icon `wool` in `icons.ts` are finished and look good, also together with the wig. Such an area is not in the brief yet.
- **Every area removes one disturbance of his sleep:** first the drum, later something in the caves and at the volcano. He sleeps properly only at the very end. Proposed by Claude, not decided.
- **The frogs help** (deferred by the user, 2026-12-25): the concert earns only a star. Once they know the song they could croak when he raises and lowers his neck near them, and the fisherman poles over to look there.
