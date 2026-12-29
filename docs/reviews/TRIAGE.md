# Triage of the three reviews (2026-12-25, commit 37d38ab, branch `slice`)

**A record, not kept up to date.** The game of 2026-12-25; files and places it names may be gone. How the game works today is in [DESIGN.md](../DESIGN.md).

Every finding was tested again with new scripts, not the reviewers' own. No game code was changed.
G = gameplay.md, C = code-quality.md, P = performance.md, numbered as there. M = found during this triage.

**How it was tested**
- Gameplay: real keys and mouse in Chrome on the M4's GPU. Some situations were staged with `dbg.teleport` and `setTime`; this is said where it matters.
- Performance: headed Chrome at 1920x1080, dev server, a GPU sync after each frame, variants interleaved over 7 rounds, medians.
- Proposed fixes: tried by rewriting single lines on their way from the dev server to the browser. `src` stayed as it is.

**Effort:** S = a few lines and a check. M = several places, needs tuning or a review. L = restructuring in steps.

## Decided by the user (2026-12-25)
- **Neck:** option A, hiding looks like hiding. Belongs to the **now** group.
- **Look of the camp:** deferred.
- **Net (M3):** follow DESIGN, it takes what he carries.
- **iPad (M4):** played with a keyboard; touch controls wait until the game is feature complete.

## Result of the "now" group (branch `triage-now`)
Each item has its own commit. "Before" is commit 37d38ab, run with the same script.

| ID | Before | After | State |
|---|---|---|---|
| G7, M2 | Alarm beat missing at 6, 8 and 10 m; aim after 2.2 / 2.8 / 4.5 s | Beat of 1.0 s at every distance; aim after 3.2 / 3.8 / 5.5 s; 4 m unchanged | done |
| G4 | Hold N for 1.5 s: everything gone, picture shows nest and Zzz | 3 s, picture shows him struck out and an empty sheet, old game kept under `sauropod.save.aside` | done |
| C1 | 4 of 14 odd saves never start, others are silently lost | All 14 start; what cannot be read is set aside; a real old save loads unchanged | done |
| G3 | Walking: 26 stops, 99 s halted; running: 10 stops, 33 s (60 trips) | Walking: 8 stops, 26 s; running: 5 stops, 14 s | done, with a rest (below) |
| G3, stand | He walks through the pole (0.09 m) | Stops 1.26 m from it | done |
| P4 | 30 Hz: 65% after 7.5 s; after 5 s of trouble it stays there | Back at 100% in both cases after a short trial | done |
| P6 | 4.89 s at 10 Mbit/s, 2.40 s at 25 Mbit/s | 2.56 s, 1.40 s | done |
| P7 | 8.1 ms each time, at worst 10.2 ms | 0.1 ms, at worst 0.3 ms, same number | done |
| P8 | 321 of 540 frames take two steps | 0 of 540 | done |
| C9 | Two foods on one spot; README out of date; unused export | 0.7 m apart; README rewritten; export gone | done |
| M3 | Fruit, fish, frog and melon survive the net | All four are lost; camp things and his fruit are back in their place | done |
| G2, M1 (option A) | Reeds shrink and bend away: he looks exposed at 0% visible | Reeds of the clump he is in stay upright; rules and noise identical (same trace) | done |

**Nothing else got worse** (final code)
- Camp from a new save to the end with real keys: complete, 0 console errors. That run was caught 8 times, the one on the old build 3 times. The hardest part (the bread) was therefore repeated 6 times per build: caught 8 times in the new one, 9 in the old one.
- Swamp from a new save to the end: complete. All 19 bookmarks: 0.00% of pixels changed.
- Frame cost at home, mere, stall, camp edge, camp middle: 9.8 / 11.9 / 13.8 / 14.0 / 14.0 ms, before 9.9 / 12.3 / 13.8 / 14.1 / 14.0. Limit 16.7. One of the home readings was thrown off (19.9 ms) while that spot still held 60 fps drawn twice.
- Late frames running through the camp, five runs each: none in the new build, 3 in one run of the old one. In longer runs of `perf` both builds have some there (old 4 and 5, new 3 to 13): the camp has no reserve, see P1 to P3.

**What turned out differently**
- **P4:** comparing with the usual interval is not enough, a 30 Hz display and a weak GPU look the same. The game now tries a smaller sheet and takes it back if frames do not get faster (`src/render/sheet.ts`, checked by `node tools/sheet.mjs`).
- **P6:** the build packs the models itself, so it does not matter whether Azure compresses them.
- **Rest of G3:** running along the south side of the *pair* of rocks still stops him. Cause: he changes his mind about the side while already going round. Making him keep to one side was tried and undone: running then stopped 9 times instead of 5.
- **G2:** the first version made the reeds stiffer. That also made him quieter, because people hear strong rustling, so it was replaced: the reeds move as before and are only drawn upright.

## The table

| ID | Finding | Verdict | Group | Reason |
|---|---|---|---|---|
| M2, G7 | The fisherman decides in about 2 s | G7 partly right; the cause is a bug (M2) | **now**, S | One line gives the player the missing second |
| G4 | Holding N on the pause page deletes the save | confirmed | **now**, S | Loses everything, and the picture says "sleep" |
| C1 | A save the game cannot read stops it for good | confirmed | **now**, M | No player has a save yet; do it before `main` |
| G3 | Rocks stop him dead | confirmed | **now**, S | Noticed within minutes, also with the default steering |
| P4 | Resolution drops at 30 Hz and never recovers | confirmed | **now**, M | Blurs the picture for good on a machine that is not slow |
| P6 | Models load late and uncompressed | confirmed | **now**, S | Halves the load time on slow lines |
| P7 | A 9 ms step once a second | confirmed | **now**, S | A mask built once gives the same number in 0.2 ms |
| P8 | Most frames simulate twice | confirmed | **now**, S | Wasted work; small and easy to check |
| C9 | Rug, README, stray export | confirmed | **now**, S | Two foods lie in one spot after loading |
| M3 | The net does not take what he carries; DESIGN says it does | new | **now**, S | Game and design disagree; you choose which is right |
| G2, M1 | The neck is only a reach key in the camp | G2 partly right; M1 new | **your decision** | The hiding exists, but the picture hides it |
| Camp | The look of the camp | no review finding; checked | **your decision** | Options below |
| P1 | `perf` cannot see the reserve | confirmed, but its p95 explanation is wrong | **before the next region**, S | Every later change needs this number |
| P3 | Plants at full detail to 36 m | confirmed | **before the next region**, S (range), L (simple meshes) | The camp has no reserve; range first, meshes only if needed |
| P2 | 4x anti-aliasing costs about 30% | cost confirmed, look open | **before the next region**, S | Largest single gain, but must be judged in motion |
| C5 | No tests; rules read the picture counter | confirmed | **before the next region**, M | Makes the restructuring safe |
| C4 | Tables are full at nine watchers | confirmed by adding two people | **before the next region**, S | The tenth person watches without a visible fan |
| C2 | No place where a region plugs in | confirmed | **before the next region**, L | The third region would be the second copy |
| C6 | The fisherman is a second caveman | confirmed; ripple part negligible | **before the next region**, M | M2 is a bug that this copy produced |
| C8 | Tools reach into private parts | confirmed | **before the next region**, S | Must come before anything moves |
| C7 | Very dense code | confirmed | **before the next region**, S | One formatting commit directly before C2 |
| G1 | Sleeping switches the camp off | partly right | **before the next region**, S | Night is much easier, not free |
| G8 | Prompts sit on his body | confirmed | **before the next region**, S | Small, but it covers the hero |
| G6 | Walking loses the heron | confirmed | **before the next region**, S | Rule and DESIGN disagree; suggested fix makes it worse |
| C3 | Items are spread over `if` lines | confirmed | **later**, M | Hurts only with the next item that is not food |
| P9 | Long measurements need precautions | partly tested | **later**, S | Helps only whoever measures |
| P5 | iPad will miss 60 fps | can't be tested here | **later**, S | Needs ten minutes with your iPad |
| M4 | iPad: no walking or biting by touch | new, by design | **later**, M | Matters only if you play without a keyboard |
| G5 | A chase is not a decision | partly right | **won't do** as proposed | Faster men only punish a late start |

## Evidence, root causes, and the fixes

### Fisherman: M2, G7
- Time from the first sign to taking aim, him pacing with his neck up: 2.2 s at 6 m, 2.8 s at 8 m, 4.4 s at 10 m, 7.1 s at 12 m. The review measured only up to 6.7 m.
- **Root cause:** `Fisher.update` copies the timer (`const t = this.t`, `swamp.ts:49`) before the mood can change to `alarm`. If he was already curious for over a second, `alarm` ends in the same step (`swamp.ts:56`). His startled second with the big "!" never happens.
- With `this.t` read there instead: 3.2 s, 3.8 s and 5.6 s at 6, 8 and 10 m.
- **The review's fix** (slow the fill with distance) already exists in `Senses.see`. Fix the timer first, then play it again.

### The save: G4, C1, part of C9
- G4: with three foods and the wig, one hold of N of about 1.6 s started a new game. Shorter holds do nothing. The page shows N, a nest and Zzz.
- C1: a save without `loot` or `hero`, with a broken map, or `{v:3}` alone never starts, not even after a reload. A save with another version number is silently replaced by a new game.
- C9: two foods on the rug both load at (-9.92, -20.55).
- **Root cause:** `restore` trusts the raw save, and nothing keeps a copy before a save is replaced or deleted.
- **Fixes:** right. Add one thing: put the old save aside under a second key in *all* cases, N included.

### Rocks: G3
- Boulder at (-5.2, 4.6), walking: stopped at 8 of 11 offsets. With the default steering: 6 of 9.
- **Root cause:** `Hero.steer` refuses to go round a big thing when it is hit in the middle half (`r0.off < 0.5`). A second rock to the south also pushes him into that zone.
- At 0.25 instead of 0.5: walking stops at 3 of 11. On a scripted walk of 60 trips, halted time fell from 99 to 26 s. Running past the *pair* of rocks still stops him.
- **The review's fix** is right for the angle. The wig stand has no collider at all, so it cannot be what stopped him there. I found no rock hidden under ferns east of the pond.

### Frame timing: P4, P8, part of C5
- P4: at a simulated 30 Hz the picture fell to 65% within 7.5 s, although JavaScript needed under 4 ms a frame. After a 5 s disturbance it was still at 65% after 12 clean seconds.
- P8: 436 of 714 frames ran two steps, nearly all with one step under 1 ms.
- C5: people far away are updated every second *picture* with a single step's time, so they live at half speed. With 600 steps per picture they stand still.
- **Root cause:** all three use the display's rhythm as if it were the game's.
- **Fixes:** right. For P4, compare with the display's usual interval; that is the simpler of the two proposals.

### Loading: P6
| Line | today | preload | compressed | both |
|---|---|---|---|---|
| 10 Mbit/s | 4.95 s | 4.35 s | 2.9 s | 2.6 s |
| 25 Mbit/s | 2.5 s | 2.0 s | 1.6 s | 1.4 s |

- The live site sends `hero.glb` uncompressed as `application/octet-stream`.
- **Fix:** right, but compression is the main gain. Not checked: whether Azure compresses `.glb` once it has a proper type. That needs a look at a pull request preview.

### Once a second: P7
- `Reveal.measure` takes 8.6 ms (median), 9.6 ms at worst. With the mask built once: 0.2 ms and the identical number. **Fix:** right.

### Frame cost: P1, P2, P3, P5
| ms per frame | Home | Mere | Stall | Camp edge | Camp middle |
|---|---|---|---|---|---|
| today | 9.8 | 11.9 | 13.5 | 14.0 | 14.9 |
| plants to 26 m | 9.7 | 11.8 | 12.9 | 12.7 | 12.8 |
| 2x instead of 4x | 9.1 | 10.0 | 11.7 | 12.3 | 12.0 |
| both | 8.3 | 10.0 | 11.1 | 11.2 | 11.2 |

- Cross-check: drawn twice per display frame, home holds 60 fps and the camp middle falls to 48.
- P1, wrong part: the high GPU p95 is not "frames already queue up". With only every second frame drawn, the p95 *rose* (19 to 29 ms at home, 26 to 32 in the camp). A changing GPU clock is more likely; I did not prove that.
- P3: ending plants at 26 m changes under 1% of the pixels against a control. Not checked: whether plants visibly pop in while he runs.
- P2: 2x looks almost the same in a still; thin lines on the ground break up a little. My flicker measurement could not tell the variants apart, so this needs motion strips and your eye.
- P5: the review's iPad table is an estimate. The readout it proposes is the right next step.
- Memory: 200 s through eight places, heap 50.2 to 51.1 MB, no late frame. I did not repeat the 30 minutes.

### Night: G1
| Trips for food, always running | Brought home |
|---|---|
| Day | 0 of 12 |
| Night, straight in | 4 of 14 |
| Night, waiting for the guard to pass | 6 of 9 |

- Sleepers do wake: the chief, cook, sweeper and forager took part in catching him. The review saw nobody wake in its one run.
- One nap from the morning leads to 17.6 h, still day. Night takes two naps, or about 5.4 minutes of play.
- **Fix:** a wider hearing radius for running is right and small (a running step reaches a sleeper from 2.5 m today). Moving the food indoors can wait until the neck decision.

### Chase: G5
- One man, open ground, away from the rug. From 3.5 m on, holding Shift always wins. At 2.5 m he is caught.
- In the daytime camp with several people, running was caught 12 times out of 12.
- **The review's fix** (5.5 m/s) changed nothing for a player who runs at once. It only caught those who started 0.8 s late, at 3.5 and 5 m. It does not make cover or the neck matter; option A below does more for that.

### Heron: G6
- Walking in deep water reaches 1.98 m/s, the bird leaves above 1.45: gone after 0.3 s. Sneaking keeps it.
- Standing still for 40 s with his neck up: suspicion stayed 0, with the raft as near as 0.4 m.
- **The review's first fix** (let it bear walking) would make him invisible on the move too. Better: show the Space key when it lands, correct DESIGN, and let the man see through it from very near.

### Prompts: G8
- For things on the ground, the E lay on his body in 13 of 15 sampled positions (body approximated by spheres).
- **Fix:** the prompt is already tied to the thing (`slice.ts:209`). Only the second half is needed: move it to his free side.

### Structure: C2 to C8
- **C2:** 17 existing files changed for the swamp; `glsl.ts:22` holds a hand copy of its position. The `Region` idea is right. Stop after step 8 of the review's plan and let the next region prove it.
- **C4:** I added a ninth and a tenth person. The ninth's fan was overwritten by the fisherman's. The tenth became suspicious without any fan, which is unfair to the player.
- **C5:** the same script twice gave the identical game, so a stored trace works as a test. A page-based check is enough; no `vitest` needed.
- **C6:** the shared ripple slots are real but harmless: 3 of 94 rings cut short in 30 s.
- **C3, C7, C8:** the counts are correct (51 comparisons, 175 characters per line, about 40 private paths). A one-off formatter run needs no new dependency.

### Not in the reviews
- **M1:** see the neck, below.
- **M3:** netted with a fruit in his mouth, he still has it afterwards. `Swamp.scene` never drops it.
- **M4:** a finger only moves the neck. Walking and biting need a keyboard.
- **P9:** the display does sleep after 10 minutes. A single reading of the GPU load is useless: it jumped between 10 and 90% on an idle machine. Not testable here: whether a stray cursor disturbs the project's tools.

## For you to decide 1: the underused neck

**What is true**
- Head height hardly matters in the open. At 6 m a man raises the alarm after 4.8 s with the neck down and 4.6 s with it up.
- **But the review is wrong that the body must go where the loot is.** All seven things to steal in the camp (six foods and the egg) can be taken with his whole body inside a plant. I did each with a real E press from a staged pose, and the berries completely on foot, by day, with no suspicion at all.
- **M1, why nobody notices:** while the rules count his body as 0% visible, the picture shows him standing plainly on top of the reeds. Plants between him and the camera shrink to 40% (`clearing.ts:80`) and bend away from him (`clearing.ts:98`).

| Option | What changes in play | Effort, risk |
|---|---|---|
| **A. Hiding looks like hiding** (recommended first) | Reeds stay up around him; only back and neck show. The player sees that the body is safe and the neck does the stealing. No rule changes. | M. He is covered a little more; the hero must stay readable |
| **B. Head height counts in the open** | Low is seen from less far, high from further, as in the swamp. Every crossing becomes a neck decision. | M. The whole camp must be tuned again |
| **C. Food behind ridges and gaps** | Some food can only be had from above or through a gap. The trips stop feeling alike. | M to L. New places, and it costs frame time |

The review's 5.5 m reach is not advisable: his neck is 2.4 m from chest to head, and 3.9 m already stretches it.
I tried A roughly in one spot, and it reads at once. My advice: A, then play, then B if it is still thin.

## For you to decide 2: the look of the camp

**What I saw** (day, dusk, night, fully painted)
- Night and dusk are strong: firelight gives one clear centre.
- By day it is weak. The reeds are the largest and strongest shapes and cover the guard and the sweeper. The smoke hangs in front of the chief's face. People, pots and stools have the same size and strength, so food does not stand out.
- The three caves look alike; nothing says who lives there.

| Option | What changes | Cost |
|---|---|---|
| **1. Calm it** (recommended first) | Fewer, paler reeds in front; smoke beside the chief; the darkest tones only for him, people, drum and food | M; probably saves frame time |
| **2. Give each cave an owner** | Tools, laundry, drawings, a bed: places to recognise and jokes to find | M; adds things to the most expensive view |
| **3. A bigger camp** (your earlier wish) | More room and routes, less happening at the front | L; only after P2 and P3, the camp has no reserve |

Option 1 and neck option A touch the same reeds and should be done together.

## Suggested order
1. The **now** group: saves and N first, then the fisherman, rocks, P7, P8, P4, loading, the rest.
2. Your two decisions, played before anything else is tuned.
3. P1, P3 (range), P2. Then C5, C8, C7, C4, C6, C2, each with the stored trace as proof.
