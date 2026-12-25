# Plan for the next session
Written 2026-12-25. Start here, then read `docs/DESIGN.md` and `docs/reviews/TRIAGE.md` (findings are named G, C, P, M there). Tick items off here, and delete this file when it is empty.

## Where things stand
| Branch | Contents | State |
|---|---|---|
| `main` | First clearing only | Live. Every push goes live |
| `dev` | Everything else: camp, swamp, the "now" group of the triage, and the changes from the user's first play of the swamp | The one working branch. Not pushed |

Newest in `dev`. The user has played the fisherman and the concert, **not yet the one story**:
- **Fisherman:** follows bubbles, waits over them with the net up; the second net sinks. Check: `node tools/fisher.mjs` (at 5 m, staying put ends in the net, swimming off never does). At 8 m, very short peeks still go unpunished.
- **Frog concert:** call and response. The bubble shows the notes so far and the next move.
- **One story for camp and swamp** (step 2): egg at the toad mother, bread in the kitchen window, the friend at the water.

## Step 1: play and tidy up
1. Done 2026-12-25: the user played the fisherman and the concert ("fine"). From it: with the heron on his head the fisherman now shows why he does nothing.
2. Done 2026-12-25: the three rough checks from the triage are now `check` (trace), `exact` (pictures) and `story` (old saves); `tools/triage/` is gone.

## Step 2: one story instead of two (decided by the user)
Built 2026-12-25, described in DESIGN. Proof: `slice` and `slice --first=swamp` both play to the end, `swamp`, `story` (old saves, lost things, granny's rule), `hints` and `room` are fine.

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
- [ ] Found on the way, not fixed: after his first meal the cavemen do not hear his steps for as long as the game had been running before it (`ate()` in `jungle.ts` sets `stepT` back to 0 but not `beatT`). The fix makes the camp a little harder after the first meal, so ask the user first.

## Later
- Look of the camp (deferred by the user) and the bigger camp (needs step 4 first). Touch controls, once the game is feature complete. C3, P5, P9.

## Open threads
- **What the wig and the bread are for** (user, 2026-12-25: too early to decide, more areas have to be built and connected first).
  - **Today:** two foods and the bread buy the wig. The wig is optional: whoever goes to the swamp first can steal the drum at night and never meets granny, the wig or the kitchen window. The script does it in about 3 minutes of game time. The bread is fetched without the wig, which is hard by day.
  - **The user's direction:** corn and fish buy the wig, the wig helps to get the bread, and the bread is needed for something else, perhaps in another area.
  - **Rejected by the user:** the friend insists on the wig. A dinosaur has no reason to ask for one.
  - **Until then:** granny keeps asking for the bread. Take this up again when the next area is planned.

## Ideas, not to be forgotten
- **The Pamir as ear warmers in a wintery area** (user's idea, 2026-12-25). Model `wool` in `props.ts` and icon `wool` in `icons.ts` are finished and look good, also together with the wig. Such an area is not in the brief yet.
- **Every area removes one disturbance of his sleep:** first the drum, later something in the caves and at the volcano. He sleeps properly only at the very end. Proposed by Claude, not decided.
- **The frogs help** (deferred by the user, 2026-12-25): the concert earns only a star. Once they know the song they could croak when he raises and lowers his neck near them, and the fisherman poles over to look there.
