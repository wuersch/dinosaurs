# Progress

**Now:** look-and-feel test, one jungle clearing. No cavemen, quests or UI yet.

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

No npm script, run with `node tools/<name>.mjs`: `smoke` (starts, prints console and state), `slide` (paper grain stays on the ground), `one` (one frame at any spot).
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

**The bar (all six at 8) is not met.** Two rounds in a row without clear gains in animation and movement: change approach rather than tune.

## Next, in order
1. Foliage: design each plant as one drawn silhouette with 2-3 values, not a pile of leaf cards.
2. Run: author key poses (gathered, stretched, landing) instead of adding sine waves.
3. Redraw birds, butterflies, litter and log ends as simple ink shapes.
4. Bugs: far eye breaks up at 3/4 view; bare palms end in flat stubs before colour arrives; toes poke through fern; angular pond edge.

## Known gaps
- Measured on one Apple M4 only.
- The shimmer metric does not separate good from bad; outline stability is judged by eye.
- Night has a palette but has never been captured or reviewed.
