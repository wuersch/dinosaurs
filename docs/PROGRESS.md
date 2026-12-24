# Progress

**Now:** stage 2, the vertical slice, on branch `slice` (local, never pushed). It plays from start to end but the bar is not met, see "Stage 2" below. The user has played it ("already pretty fun to play") and will give observations next: **take those first**, then the list under Stage 2. Stage 1 (the look test) is approved and live on `main`; `captures/final/` shows it before its last fixes.

Play: `http://localhost:5173/?new` (fresh save). Other flags: `?skip` no intro, `?gray` gray room, `?seed=`, `?rate=2` double speed (dev only). The dev server on port 5173 is usually the user's own: use it, don't stop it.

Run: `npm ci` once, then `npm run dev` (Node from Homebrew: `brew install node`).

## Publishing
Live at <https://dinosaurs.omnom.ch> (Azure Static Web Apps, Free plan). **Every push to `main` goes live**, through the workflow in `.github/workflows/`. Do unfinished work on a branch; a pull request gets its own public preview.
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
- `roam 60`: held run key in 8 directions; seconds running on the spot, longest leg stretch. `--wander` picks a new direction whenever he stops, `--only=E,W` limits it.
- `cases <tag> [names]`: staged problem spots (stuck, bump, legs, run, trees, faces, foliage). With `BASE=<url of an older build>` it prints before and after.
- `heads <tag>`: his face from the game camera, 16 views. `prod`: serves `dist/` as plain files and plays it.
- Also `smoke` (starts, prints console and state), `slide` (paper grain stays on the ground), `one` (one frame at any spot).
All tools use `http://localhost:5173/`; set `URL` for another port.

`shots` and `strips` can run together; run `perf`, `throughput` and `play` alone.

Two `shots` runs of the same code are not pixel-identical: the game runs in real time before the first jump. Seen on unchanged code: up to about 4% of pixels off by more than 16/255, worst in `stage` and `portrait`. For an exact comparison, cap `requestAnimationFrame` to a few frames with fixed timestamps before the page loads; captures are then byte-identical.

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

## Stage 2, the vertical slice (branch `slice`, local only, not finished)
Plays from waking up to the ending. Stopped at the turn limit with the bar NOT met.

Shown: `tools/slice.mjs` completes it from a new save with real keys and mouse (last run before the final lens and nest change); one fresh playtest (ending after about 12 minutes, caught 6 times) and its main points fixed, but not played again by anybody new; bookmarks held against `base2`; 60 fps in the home clearing; 0 console errors.

Not shown: every rubric line at 8; the real-time 30 minute soak (`tools/soak.mjs`, never run); performance in the camp; 20 minutes of play; a real iPad.

Fresh review: hero 8.4, painterly 8.2, composition 7.0, animation 7.6, movement feel 7.4, stealth clarity 6.8, density 7.8, humor 8.1, performance 8.2.

Do next, in this order:
1. Stealth clarity: one flat wash per watcher with one firm edge, no wavy lines inside, only the relevant cones strong, colour = state; marks on a paper patch above everything, tied to their owner; an eye icon that clearly differs between hidden and seen.
2. Smoke: translucent, soft, never over a character, the drum or the chief.
3. Camp composition: quiet, thin foreground reeds; darkest darks for hero, people, drum, food. Caves with an owner and signs of living.
4. Staging: hero steps back and faces the viewer at the trade; friend stays clear of his silhouette; wig pushed back so the eye shows, also in the ending.
5. Walk: shoulder and hip roll, head dip, late neck, tail counter-swing. Dust and squash on stops.
6. Nest: thicker, and find the stray black triangle on its right edge.
7. GPU p95 is 22 ms at a clean 60 Hz: explain it, and measure the camp at night in a chase.
8. Then: `slice`, `room`, `reach`, `touch`, `shots` + `compare`, a new playtester, a new reviewer, `soak`.

Decided by the user: the camp is a rocky hollow with cave mouths, fire pits and smoke, no huts, fences or totems (2026-12-24).

Open with the user:
- Another round on the list above?
- Is about 12 minutes long enough? Proposed if not: a second favor for the friend, no extra fetching.
- The opening bubble (drum, arrow, crossed-out Zzz = "the drum keeps me awake") had to be explained to the user, though the playtester got it. Proposed, not decided: sound waves round the drum and his own wide-open tired eye instead of the crossed-out Zzz.

Tools: `slice` whole game by real input (`--from=stone|drum` starts a section), `room` four ways of playing the stealth loop, `reach` can he get everywhere, `touch` iPad input, `chase` filmed sequence, `look` any staged view, `eyes` head close-ups, `soak` 30 real minutes against a built copy (`URL=`). Baseline for comparisons: `captures/base2/` (git-ignored, only on this machine).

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
