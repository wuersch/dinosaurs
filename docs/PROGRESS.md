# Progress

**Now:** look-and-feel test, one jungle clearing. No cavemen, quests or UI yet. The fixes from the first play test are on branch `stage1-fixes`, not merged, waiting for review. `captures/final/` still holds the look approved before them.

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

## Next, in order
1. User's verdict on the run, the face and the foliage.
2. Face in right profile (`portrait`, `hero_card`): the lid still slopes towards the snout and can read as cross.
3. Dense jungle: fewer mid-greens of equal strength, one dark cluster in front, pale ground around him.
4. Redraw birds, butterflies, litter and log ends as simple ink shapes; angular pond edge.

## Known gaps
- Measured on one Apple M4 only.
- The shimmer metric does not separate good from bad; outline stability is judged by eye.
- Night has a palette but has never been captured or reviewed.
- Soft ferns can still cross his chest for a moment in dense planting.
- Striped ink-only fronds among coloured ones look like missing colour.
- GPU time at the 95th percentile varies between 13 and 18 ms from run to run; no frame was dropped on the test machine, but the reserve is thin.
