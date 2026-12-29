# Review: performance (2026-12-25, commit 37d38ab, branch `slice`)

**A record, not kept up to date.** The game of 2026-12-25; files and places it names may be gone. How the game works today is in [DESIGN.md](../DESIGN.md).

Question asked: the worst spots in each region and what costs the most there; load time; memory
over 30 minutes; how much reserve is left for two more regions and for weaker devices such as
an iPad.

Short answers:
- **On this MacBook Air the game holds 60 fps everywhere, but the frame is nearly full.** A whole
  frame at 1080p costs 9-11 ms in the clearing, 11-13 ms in the swamp and 13.5-16 ms in the camp,
  out of 16.7 ms. The existing `perf` tool could not show this (finding 1).
- **What costs the time is the GPU, not the CPU.** Plants are 30-55% of a frame, the 4x
  anti-aliasing about 30%, the paper and wash passes a fixed 3.6 ms. JavaScript needs 1.5-3 ms.
- **Load time:** 0.7 s from this machine, 2.5 s at 25 Mbit/s, 5.0 s at 10 Mbit/s. The budget of
  5 s holds today and will not hold with two more regions unless the downloads stop queueing
  (finding 6).
- **Memory over 30 minutes: fine.** 30 real minutes through all regions: 110,629 frames, none over 20 ms, JS
  heap 44.8 -> 45.9 MB, renderer process 536 -> 536 MB, GPU process 152 -> 163 MB, no growth in
  frame cost.
- **Reserve for two more regions:** the *world* can grow (what the game does per frame for places
  that are far away is close to nothing). What cannot grow is how much stands in one view. A
  region as dense as the swamp fits. One as dense as the camp has no reserve, and the brief calls
  the village "the densest". Findings 2 and 3 together would bring the camp from about 14 ms to
  about 10 ms.
- **iPad: not measured, and I expect it to miss 60 fps clearly** (finding 5). That part is an
  estimate and marked as one.

## How this was measured, and what it does not cover
- MacBook Air M4 (Mac16,12, 10-core GPU, 32 GB), on mains power, Chrome 159 **headed**, ANGLE
  Metal. Window 1920x1080 at device pixel ratio 1 like the existing tools, unless stated.
- A minified build with the debug API (`NODE_ENV=development vite build`) and a true production
  build, both written to a scratch folder and served with `vite preview`. No file of the repo was
  changed. The scripts and raw results are in `docs/reviews/performance-tools/` (new files).
- **True cost per frame:** the game frozen, frames rendered back to back, each followed by a
  one-pixel `readPixels` so the GPU has to finish. Checked against real 60 Hz pacing by drawing
  the whole frame several times per display frame and by enlarging the buffer until frames were
  late; the two methods agree (finding 1).
- **Noise:** one measurement of 48 frames varies by about +-1 ms from run to run, and about one
  in twenty is an outlier of up to twice the value (the GPU clocks down when idle). Numbers below
  are medians of repeats where it says so. Differences under 1 ms are not findings.
- **A mistake of mine that I caught:** two automated browsers left over from an earlier session
  (`node launch.mjs`, started 09:11 and 09:26) were still drawing the game and kept the GPU 75-87%
  busy. My first grid scan showed a median of 16.6 ms because of them. I threw that scan away,
  stopped the two processes with the user's permission, and measured everything here afterwards.
- Not covered: a real iPad, Safari or Firefox, a real touchpad, Linux, a screen faster than
  60 Hz, battery power, the cut scenes (catch, ending), a chase with several people on screen.
  The camera was at its default angle; Q/T was not swept.

## Measured: the worst spots
True cost of one frame in ms, 1920x1080, noon, everything painted. Grid of 6 m over all regions,
neck up and neck level (348 measurements), then the worst spots again with more repeats.

| Region | Median | Worst | Worst spot (x, z) | Draw calls | Triangles |
|---|---|---|---|---|---|
| Clearing | 9.4 | 13.6 | -18, -20 (the way to granny's stall) | 232 | 2.1 M |
| Glade | 9.9 | 10.7 | -30, 10 | 95 | 1.5 M |
| Back path | 11.2 | 13.2 * | -36, -20 | 215 | 2.1 M |
| Swamp | 10.9 | 12.8 | 48, -14 (the mere) and 54, -14 | 140 | 1.4 M |
| Stall | 13.5 | 13.6 | -12, -20 | 222 | 2.0 M |
| Camp | 12.6 | 16.1 | -24, -26 and -24, -32 (edge to middle) | 235-303 | 2.7-3.5 M |

\* The scan showed 19.4 at -42, -8 and 18.9 at -42, -14. Five later measurements at -42, -8 gave
10.8-12.9, so I count the 19.4 as an outlier; -42, -14 was not repeated.

Neck up or level makes little difference (medians 10.8 and 10.1). Night is not dearer than day
(camp middle 13.7 at 22 h against 15.2 at noon; swamp 12.7-13.9 at night). Swamp at dawn with the
most mist read 15.6 once; I could not repeat that cleanly, so it is a suspicion. Under water costs
less (10.0). An unpainted page costs the same as a painted one (11.1 against 11.7 at the nest).

Real 60 Hz pacing, frozen scene, 10 s each, three repeats: camp middle, stall and swamp all held
60 fps with 0 late frames. In one earlier run the camp middle gave 54.5 fps with 30 of 300 frames
late. So the camp is at the edge on this machine: usually fine, not always.

## Measured: what a frame is made of
Mean cost in ms with one part switched off (`ablate.mjs`; raw numbers in `ablate-result.json`).
Parts overlap, so the columns do not add up.

| Spot | Whole frame | Without plants | Without people and props | Without ground | 4x AA off | Only paper passes | Buffer at 30% |
|---|---|---|---|---|---|---|---|
| Clearing, pond | 9.9 | 5.9 | 8.5 | 8.8 | 6.7 | 3.6 | 4.8 |
| Glade | 10.2 | 5.4 | 10.1 | 9.9 | 7.8 | 3.3 | 5.4 |
| Back path | 10.8 | 6.0 | 9.9 | 10.2 | 8.0 | 3.5 | 5.8 |
| Swamp, mere | 11.9 | 8.7 | 10.4 | 11.2 (bog 10.8) | 8.4 | 3.5 | 5.5 |
| Stall | 13.5 | 7.0 | 11.1 | 13.4 | 9.5 | 3.7 | 7.2 |
| Camp, edge | 13.8 | 6.7 | 12.4 | 13.3 | 10.1 | 3.8 | 8.0 |
| Camp, middle | 15.2 | 7.0 | 12.7 | 13.9 | 10.7 | 3.7 | 8.0 |

Read as: in the camp, plants cost about 8 ms, people and props 2.5 ms, the hero under 1 ms, the
plant shadow map 1 ms on every fourth frame, his own shadow map 0.3-1.7 ms. "Buffer at 30%" is
what is left when almost no pixels are drawn: 5-8 ms that no change of resolution can remove.

CPU per frame in live play: simulation 0.7-1.3 ms on average, culling 0.3 ms, issuing the draw
calls 1.5-1.7 ms, the UI sheet 0.1-0.2 ms.

## Findings

### 1. The frame is 55-95% full, and the `perf` tool cannot see it
**Measured.** See the two tables. Cross-check with real pacing (`calib.mjs`): at the nest the
whole frame can be drawn twice per display frame and still hold 60 fps, three times cannot; on
the back path, in the swamp, at the stall and in the camp it cannot be drawn twice (30-46 fps). A buffer with 1.56
times the pixels holds 60 fps at the nest and on the back path, just not in the swamp (57.8), and not at the
stall or in the camp (46-54).
Both agree with a cost of 9-10 ms at the nest and 12-16 ms elsewhere.

`npm run perf` reports frame *intervals*. With vsync those read 16.7 ms until the budget is used
up completely, so "60 fps, worst frame 18.7 ms" was true and said nothing about reserve.
PROGRESS scored performance 8 to 9 on that basis.

This also answers item 7 of the to-do list ("GPU p95 is 22 ms at a clean 60 Hz: explain it").
The timer query measures from the start to the end of the frame's commands on the GPU's own
timeline, and that includes waiting behind the previous frame and the browser's compositor.
Its median (10-13 ms) matches the true cost. When I doubled the load the median jumped to
28-80 ms while frames were still on time. A p95 above 16.7 ms therefore means: frames already
queue up now and then. It is the early warning, not an artefact.

The tools also measure a smaller picture than the user plays. `Game.fit` renders 1200 lines
whatever the window. Full screen on this Air that is 1845x1200 (7% more pixels than 1080p); in a
normal browser window of 1470x800 points it is 2205x1200 (**28% more**). Measured there: swamp
11.8 -> 14.1 ms, back path 11.9 -> 13.5 ms, camp 15.3 -> 15.7 ms, all still 60 fps.

*Reproduce:* dev server running, nothing else on the GPU:
`node docs/reviews/performance-tools/calib.mjs`, `scan.mjs` then `node sum.js scan.json`.
*Fix:* let `perf` print the true cost (the method of `tools/throughput.mjs`, with a warm-up of
half a second) for a fixed list of spots that includes the camp middle, the stall and the mere,
and state reserve as "16.7 / cost". Add a window of 1470x800 at pixel ratio 2.
*Effort:* half a day.

### 2. 4x multisampling costs about 30% of every frame
**Measured.** Switching the G-buffer from 4 samples to none saved 2.4-4.6 ms at every one of
13 spots (table above, column "4x AA off"). Two samples saved 1.0-2.1 ms. Repeated with seven
rounds: camp middle 14.5 / 12.4 / 11.2 ms for 4 / 2 / 0 samples, mere 12.9 / 11.8 / 8.8.
The cost is high because two colour targets and a depth buffer are stored with four samples each
and then resolved (about 115 MB at 1080p, computed).

**Not judged by me:** how it looks. A still of the camp at 2 samples differs from 4 samples in
3.3% of pixels by more than 16/255, all along edges. Flicker of far line work is one of the traps
named in the brief, so this needs the motion strips and a fresh eye, not my opinion.

*Reproduce:* `ablate.mjs` (columns `msaa_off`, `msaa_2x`), `final.mjs` (lines T1236).
*Fix:* try `samples: 2` in `Pipeline.resize` and run `strips` and `shimmer` against the current
build. Most ink is already anti-aliased inside the surface with `fwidth`; what multisampling adds
is the silhouette of leaves and hulls. If 2 is not good enough, keep 4 and take the time from
finding 3 instead.
*Effort:* one line to try, an hour to compare. The owner of the shaders decides.

### 3. Every plant is drawn at full detail out to 36 m; the last 12 m are nearly invisible
**Measured.**
- Plants are 30-55% of the frame (table above).
- One fern is 2,304 triangles, a reed clump about 4,000, a big tree 17,500-21,700. There is one
  mesh per species and no simpler one for far away or for the shadow map (`Lod` in `clearing.ts`
  is a second instance list, not a second mesh). A view in the camp draws 1.6 M plant triangles
  and every fourth frame another 0.9 M into the shadow map; the worst view in the scan had
  3.5 M triangles in all.
- `cull` keeps plants within 36 m of the focus. The wash has faded out by 22-27 m and the ink is
  down to 7% at 33 m (`washFade`, `inkFade` in `glsl.ts`). Dropping everything beyond 24 m at run
  time changed **0.43% of the pixels** of a camp still and saved 1.4-1.7 ms there (camp middle
  13.5 -> 12.1, camp edge 14.7 -> 13.0). Beyond 18 m: 2.9 ms.
- Drawing near plants first (sorting instances and batches by distance) gave 13.5 -> 12.5 in the
  camp middle and 14.5 -> 12.5 at the stall, with an identical picture (0.04% of pixels). That is
  within the noise at other spots, and my test sorted in slow JavaScript inside the timed frame,
  so call it "probably 0.5-1 ms".
- All three together with 2 samples: camp middle 13.5 -> 9.8, camp edge 14.7 -> 10.6.

**Suspected:** the plant shader contains `discard`, which on Apple's tile-based GPUs turns off
hidden-surface removal, so every layer of overlapping leaves is shaded in full. That would explain
why near-first order helps. I did not measure overdraw.

*Reproduce:* `exper.mjs` (variants `R24`, `sort_order`, combinations), `census.mjs` for the
triangle counts.
*Fix,* in this order: (a) end the plants where the ink ends, with a short fade so nothing pops
(about 26 m; the constant in `cull`); (b) a second, much simpler mesh per species for the shadow
map and for anything beyond about 15 m (a fern as 200 triangles is still a fern at that size);
(c) pack instances near to far in `cull` and give batches a `renderOrder` by their nearest plant.
*Effort:* (a) an hour, (c) an hour, (b) two to three days because every species in `plants.ts`
needs its simple form.

### 4. The automatic resolution drop cannot tell a slow GPU from a slow clock, and never recovers
**Measured.**
- With the display capped to 30 Hz (simulated by passing on every second animation frame) the
  picture at the nest went from 1920x1080 to 1459x821 within 6 s and to 1248x702 within 9 s, and
  stayed there. Nothing was slow; every frame simply arrives 33 ms after the last, and `adapt`
  (`main.ts:27`) counts any interval over 20 ms as a slow frame.
- In my first soak the Mac's display went to sleep in minute 25 and the page got a quarter of its
  frames for a while. The game dropped to 88% and was still at 88% five minutes later, back at
  11.5 ms per frame at a spot that needs no help.
- While the two leftover browsers were running, the user's own game was sharing a GPU that was
  80% busy. I did not look at the user's window, so this is a **suspicion**: that session very
  likely played at reduced resolution without anything saying so.
- What the drop can buy is limited: camp middle 15.2 ms at 100%, 11.0 ms at 65% (the floor of
  `adapt`), 8.0 ms at 30%.

Where a 30 Hz cap is real: Low Power Mode on an iPad and on a MacBook on battery (Safari caps
animation frames at 30) and, as far as I know, Chrome's Energy Saver. I did not test those; the
effect of such a cap on this game is what is measured above.

*Reproduce:* `node docs/reviews/performance-tools/quick.mjs cap30`.
*Fix:* time the game's own work per frame (`step` + `render`, plus a GPU sync or timer query now
and then) instead of the interval, or first learn the display's rhythm from the median interval
and compare against that. Let the scale climb back one step after, say, 10 s of clear headroom,
and never more than once a minute so it cannot swing.
*Effort:* half a day including a test with the simulated cap.

### 5. iPad: nobody has measured one, and the arithmetic says well under 60 fps
**Measured on the Mac:** an 11-inch iPad in landscape gets a 1717x1200 buffer from `Game.fit`,
the same number of pixels as 1080p, so the tables above apply to it unchanged, divided by how
much slower its GPU is. At the 65% floor the M4 still needs 7.5-11 ms, and 5-8 ms of the frame
does not shrink with resolution at all.

**Estimated, from my memory of public GPU benchmarks, not measured:** an iPad with M1 or M2 has
roughly half to three quarters of this GPU; an iPad with an A14 to A16 a quarter to a third.
That gives, after the automatic drop to 65%:

| Device class | Clearing | Swamp | Camp |
|---|---|---|---|
| iPad with M1/M2 | 10-15 ms (60 fps) | 12-17 ms (about 60) | 15-22 ms (45-60) |
| iPad with A14-A16 | 22-30 ms (30-45 fps) | 26-35 ms (about 30) | 33-44 ms (23-30) |

I do not know which iPad the user has, how Safari's WebGL compares with Chrome's, or how the
tablet behaves when warm. Treat the table as the reason to measure, not as the result.
There is also no reserve on such a device for two more regions; the reserve has to be made first
(findings 2 and 3 take about 30% off, and more of it off the part that does not scale).

Things I checked in the code that are **fine** for an iPad: WebGL2 only, two render targets,
half-float targets (Safari has had them since iOS 15), 4 samples is within every device's limit,
the canvas refuses touch scrolling, no feature the game needs is Chrome-only.

*Reproduce / fix:* put a small readout on the page behind a URL flag (`?fps`: work time per
frame, buffer size, current scale), open the pull-request preview on the iPad and walk nest,
stall, camp, mere. Ten minutes with the device answers what this section guesses. Decide then
whether the tablet targets 60 or a steady 30; a steady 30 with the full picture may look better
than a 65% picture that still stutters.
*Effort:* two hours for the readout, ten minutes per device.

### 6. The three model files download one after the other, uncompressed
**Measured** (production build, cold cache, three runs each, first frame fully drawn):

| Line | First frame |
|---|---|
| This machine, no limit | 0.70-0.71 s |
| 100 Mbit/s, 20 ms | 1.17-1.18 s |
| 25 Mbit/s, 40 ms | 2.49-2.51 s |
| 10 Mbit/s, 50 ms | 4.97-4.98 s |

Order of events on the unlimited run: script arrives at 40 ms; `hero.glb` is asked for at 107 ms;
then the world is built on the main thread for 0.4 s; only at 518 ms are `cast.glb` and
`swamp.glb` asked for (`Slice.load` runs after the `Clearing` constructor in `Game.load`). On a
slow line the two big files therefore start 0.7-1.5 s later than they could.
The first frame itself takes 130-140 ms of JavaScript (all 24 shader programs are compiled
there); the second 7 ms. After that I found **no hitch on first sight** of any region: longest
frame 17.8 ms on first and on second visit.

The files are 1.28 + 2.05 + 1.47 = 4.8 MB. The live site sends `hero.glb` as
`application/octet-stream` with no `content-encoding`, while the HTML comes with Brotli. Gzip
would make the three files 2.2 MB, Brotli 1.9 MB. Everything is served with `max-age=30`, so a
returning player revalidates each file.

Two more regions with their own creatures at the size of `swamp.glb` add about 3 MB: about
7.4 s at 10 Mbit/s as things are.

*Reproduce:* `node docs/reviews/performance-tools/load.mjs` against a production build.
*Fix:* (a) start all three downloads at once, before building the world: three
`<link rel="preload" as="fetch" crossorigin>` lines in `index.html` or kick off the loaders at
the top of `Game.load`; (b) make Azure compress them: a `staticwebapp.config.json` with
`"mimeTypes": { ".glb": "model/gltf-binary" }` (check that this type is in Azure's compressed
list; if not, quantise and meshopt-compress in the Blender export); (c) long cache lifetime for
the hashed script; (d) later, fetch a region's creatures when he first walks towards it.
*Effort:* (a) 15 minutes, (b) an hour with a check on the preview, (d) a day.
*Estimated gain:* (a) and (b) together bring 10 Mbit/s from 5.0 s to 2.5-3 s.

### 7. Once a second one simulation step takes 9-12 ms
**Measured** (`t7.mjs`, live play, 30 s per region): `Reveal.measure()` is called 31-32 times in
30 s and takes 8.5-9.6 ms on average, 11.2 ms at worst. Every other part of a step stays under
4 ms. It walks 36,864 cells and calls the terrain function `edgeAt` for each one, every time, to
compute one number for the `region.color` event, which today only the silent audio service hears.
(`docs/AUDIO_EVENTS.md` says "twice a second"; the code does once.)

On this Mac the spike fits into the frame because the rest of the CPU work is 3 ms. On a tablet
CPU it is the difference between a frame on time and a late one, every second.

*Reproduce:* `node docs/reviews/performance-tools/t7.mjs`.
*Fix:* which cells lie inside the world never changes: compute that mask once in the constructor
and count over it. Or count inside `splash` as cells cross 0.5.
*Effort:* 20 minutes.

### 8. More than half of all frames run the simulation twice
**Measured.** 162-183 of every 300 frames call `step` twice (1.56-1.58 steps per frame over the
whole soak). The loop in `Game.start` cuts the frame time into slices of at most 1/60 s; a frame
of 16.8 ms becomes one step of 16.67 ms and one of 0.1 ms. The second step does all the work of
a step (every soft plant, every person) for a tenth of a millisecond of game time.
Cost today: about 0.5 ms per frame on this Mac. Not a visible problem here.
**Suspected:** steps with a `dt` near zero are also a place where springs and timers can
misbehave; I saw no symptom.

*Reproduce:* `node docs/reviews/performance-tools/quick.mjs adapt` (column `twoSteps`).
*Fix:* one step when the frame is shorter than about 1/50 s; split only above that.
*Effort:* 10 minutes, then `play`, `roam` and `slice` to confirm the feel is unchanged.

### 9. A long measurement on this Mac needs two precautions the tools do not take
**Measured.**
- The display sleeps after 10 minutes without a human. Scripted keys do not count. My first soak
  lost minutes 25-30 to that (frames per minute fell from 3,600 to 700-900). `tools/soak.mjs`
  has never been run and would hit the same thing.
- Browsers left running by an earlier tool run keep drawing. Two of them made every number of
  mine wrong by 60% until I noticed.

*Fix:* start long runs with `caffeinate -d -i`; let `tools/lib.mjs` refuse to start, or at least
warn, when another Chrome with a Playwright profile is alive; print the GPU's idle load before a
perf run (`ioreg -r -d 1 -w 0 -c IOAccelerator | grep "Device Utilization"`, second reading).
*Effort:* an hour.

## Memory and 30 minutes
**Measured** (`soak2.mjs`, results in `soak-run2.jsonl`): 30 minutes of real time on the minified
build, real keys and mouse pressed at random, a jump to another region every 3 minutes (nest, camp
edge, mere, stall, back path, swamp gate, camp middle, glade, swamp east, pond), three game days,
caught 10 times, display sleep held off with `caffeinate`.

| | Minutes 1-5 | Minutes 26-30 | Whole run |
|---|---|---|---|
| Frames per second | 60.0 | 60.0 | 110,629 frames |
| Frames over 20 ms / over 50 ms | 0 / 0 | 0 / 0 | 0 / 0 |
| Longest frame interval | 18.7 ms | 18.8 ms | 18.8 ms |
| JS heap after a forced collection | 45.1 MB | 45.9 MB | 44.8 -> 45.9 MB |
| Renderer process (resident) | 536 MB | 537 MB | 536-537 MB |
| GPU process (resident) | 152-158 MB | 163 MB | 152 -> 164 MB, level from minute 19 |
| GPU time per frame, median (timer query) | 12.4 ms | 11.7 ms | 10.9-13.4 ms |
| Render resolution | 100% | 100% | never dropped |
| Geometries / textures / shader programs | 226-240 / 47-57 / 24 | 249 / 61 / 24 | level once every place was seen |
| Console errors | | | 0 |

Simulation time per step reads 1.0 ms at the start and 1.9 ms at the end, which is the place and
not the time: every swamp minute costs 1.8-2.1 ms (minutes 7-8 the same as minutes 25-30), every
other minute 1.0-1.2 ms. The last six minutes were all in the swamp; the jump to the pond in
minute 28 did not take (he was in the water with the fisherman about; I did not look into why).

The budget line "no frame-time or memory growth over a 30-minute session" is **met on this
machine**. The first run (`soak-run1.jsonl`) agrees for its 24 valid minutes: 88,000 frames, none
over 20 ms, heap 44.5 -> 45.9 MB.

Two things that grow and then stop, both fine: the UI keeps one small canvas per icon and
wobble frame (34 at the start, 138 at the end, about 0.2 MB each, bounded by the number of icons
times three), and the save grows from 4.5 to 5.2 kB as the map is painted.

**Computed, not measured:** the render targets take about 180 MB of GPU memory at 1080p (115 MB
of it the multisampled G-buffer, 42 MB the two shadow maps) and about 230 MB in a 2205x1200
window. `performance.memory` does not see this, and the GPU process figure above is resident
memory, which on Apple silicon does not count all of it. Whether an iPad tab can afford it is
part of what finding 5 asks to be measured.

## What is good and must not be changed
- **Instancing with one shared uniform set.** 2,385 plants in 100 batches, 24 shader programs
  for the whole game, 130-310 draw calls. Culling all of them costs 0.3 ms. This is why the world
  can grow.
- **Nothing is created while playing.** Geometries, textures and programs stop growing after the
  first visit to each place; the heap is flat. No pools to add, no leaks to chase.
- **All shaders are compiled in the first frame.** 130 ms once, then no hitch anywhere. Do not
  move to lazy materials per region without keeping this.
- **Plant shadows every fourth frame, his own every frame.** Measured at about 1 ms on the
  fourth frame. A good trade; leave it.
- **The 1200-line cap in `Game.fit`.** It is why a Retina screen does not cost four times the
  pixels. Finding 1 only asks that the tools measure what it produces.
- **The paper passes are cheap and fixed:** 3.3-3.8 ms for clear, resolve, half-size blur and
  composite, the same in every region and at night with six fires.
- **The CPU side as a whole.** Simulation, people, path finding, UI sheet: 1.5-3 ms. Apart from
  findings 7 and 8 there is nothing to gain there and I would not spend time on it.
- **The save:** 4.4-5.4 kB, written in 0.1 ms.

## Looked at and fine
- Night, firelight, under water, the unpainted page: none costs more than day (table above).
- First sight of a region: no hitch.
- The UI sheet is a second full-screen canvas (2940x1912 on this Air). Its drawing costs
  0.1-0.2 ms. What the browser pays to lay it over the picture I could not measure from inside
  the page; frames held 60 fps at that size.
- Empty plant batches still go through the renderer every frame. I tried hiding them and the
  result was inside the noise. No finding.
- The two shadow maps carry colour targets nobody reads (about 21 MB, computed). Harmless on
  this machine; worth removing only if an iPad turns out to be short of memory.

## Order I would do things in
7 and 8 (half an hour, no risk). 6a and 6b (an hour, halves the load time on slow lines).
1 (so that every later change can be seen). 3a and 3c. Then 2 with the shader owner. 4. Then the
iPad with the readout from 5, and only after that decide about 3b.
