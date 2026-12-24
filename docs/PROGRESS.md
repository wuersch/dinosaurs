# Progress

**Now:** look-and-feel test, one jungle clearing. No cavemen, quests or UI yet.
Nothing is committed: commits are SSH-signed and need the owner's approval on their machine.

Run: `npm ci` once, then `npm run dev` (Node from Homebrew: `brew install node`).

## Checks (all in `tools/`, run as `npm run <task> -- <args>`, dev server must be running)
| Task | What it shows |
|---|---|
| `shots <tag>` | contact sheet of ten fixed bookmarks |
| `strips <tag> [names]` | motion strips: idle walk sneak run neck turn brush wash pan far |
| `play` | 32 s on real keys and mouse: latency, clipping, stuck time, events |
| `perf` | headed frame times, GPU timer, simulated 30 min soak |
| `throughput` | whole-frame cost without vsync; noisy on Apple silicon |

`shots` and `strips` can run together; run `perf`, `throughput` and `play` alone.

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
