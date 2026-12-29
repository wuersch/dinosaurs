# Review: code quality (2026-12-25, commit 37d38ab, branch `slice`)

**A record, not kept up to date.** The game of 2026-12-25; files and places it names may be gone. How the game works today is in [DESIGN.md](../DESIGN.md).

Question asked: could a new developer add a region, a character or an item without touching
the engine; structure, readability, duplication between jungle and swamp, save compatibility,
which logic most needs tests; a refactoring in small steps, each proven by the existing captures.

Short answers:
- **An item: nearly.** A new food is five small entries in four files and the compiler catches
  most omissions. Anything that behaves differently from food means editing `slice.ts` (finding 3).
- **A character: half.** A ninth caveman with an existing role is one entry in `PEOPLE`, as the
  comment promises. A new role, or any creature that is not a caveman, means edits in four
  engine files, and three fixed-size tables are already full or nearly so (finding 4).
- **A region: no.** The swamp changed 17 source files that existed before it, among them the
  hero, the shaders, the pipeline and the terrain. There is no place where a region plugs in;
  the swamp hangs inside the object that is the jungle's quest (finding 2).
- **Saves:** adding fields works and is done well. But a save the game cannot read stops the
  game from starting, for good, and there is no path from one version to the next (finding 1).
- **Tests:** none exist. The game is fully deterministic, measured, so they are cheap to add
  (finding 5, and "What is good").
- **Duplication:** the fisherman is a second, hand-copied caveman, and being thrown out exists
  twice (finding 6).

## How this was done, and what it does not cover
1. Read BRIEF, DESIGN, PROGRESS. Read in full: `main.ts`, `core/*`, `dev/debug.ts`, all of
   `game/` except the bodies of `props.ts`, `puppet.ts` and `friend.ts` (heads and outlines only),
   `world/marsh.ts`, `world/terrain.ts`, the constructor of `world/clearing.ts`, the head of
   `world/bog.ts`, `tools/lib.mjs`, `shots`, `compare`. **Not read:** the shader bodies in
   `render/materials.ts`, `hero/hero.ts` beyond its swamp lines, `plants.ts`, `critters.ts`,
   `dressing.ts`, the Blender scripts, most tools. Nothing below judges those.
2. Counted things with `grep`, `awk` and `git diff --stat`.
3. Ran three probes against the dev server on port 5173, in headless Chrome with a profile of
   its own, so the user's save was never touched. They are kept in
   `docs/reviews/code-quality-tools/` and run as `node docs/reviews/code-quality-tools/<name>.mjs`
   from the repository root:
   - `saves.mjs`: plants 14 odd saves and reports whether the game starts.
   - `same.mjs`: stops `requestAnimationFrame` before the page loads, plays 2,520 scripted
     steps twice on two fresh loads, compares state and picture.
   - `data.mjs`: checks the layout tables against what their comments claim.
4. `npx tsc --noEmit` passes, in under a second.

No existing file was changed. "Measured" below means one of the probes or a count; "read"
means I read it in the code and did not run it; "suspected" means neither.

## What is good and must not be changed
- **The game is the same game twice (measured).** 2,520 steps of forced input from a new save,
  with a chase, two catches and a sign hammered in: the state trace is identical in all six
  segments and the final picture is byte-identical on two separate page loads, in 15.6 s of
  wall time each. This rests on the seeded `Rng`, the fixed 1/60 step in `main.ts`, and on
  nothing in `src` calling `Math.random` (measured: no call). It is the most valuable property
  the code has and what makes the refactoring below safe. Every future change should keep it.
- **The data tables say the truth (measured).** `ROUND`: "every leg stays in deep water", the
  shallowest point on any leg is 1.89 m and the raft needs 0.7. All 40 stops of all people are
  free of solid things. Every loot spot has walkable ground beside it. Traps and frog pads lie
  in 1.9 to 2.3 m of water. 70 icons are drawn and the `Icon` type lists exactly those 70. All
  38 events in `events.ts` are in `AUDIO_EVENTS.md`. One friend link (`gate` to `yard`) passes
  0.34 m inside a small stone, which the walker slides round. This is fine; no finding.
- **`layout.ts` and `marsh.ts` are data only**, with the gray room and the painted camp built
  from the same numbers. Keep that rule.
- **`RULES` and `BOG`**: every number that decides difficulty in one named table each.
- **The typed event bus** and the rule that sound never touches gameplay.
- **`Intent`** as the only thing the hero and the rules see of the devices.
- **`Page` knows no rules**, `Senses` is small and has no state, `Walker` is self-contained.
  These three are the easiest files in the project to test and to reuse in a new region.
- **`Host` in `swamp.ts`**: the swamp says in one interface what it needs from the rest of the
  game. That is the right idea; finding 2 asks to turn it round and make it general, not to
  drop it.
- **How saves grow**: new fields get defaults by merging over `fresh()` and `freshSwamp()`,
  loot is saved by id and unknown ids are skipped, and `Reveal.unpack` still reads the smaller
  map from before the swamp. Measured: a save without the `swamp` key loads cleanly.
- **`satisfies` on `MAKE`, `ICONS`, `POOLS`**: a loot kind without a model does not compile.
- **The comments.** Short, in the game's voice, and they say why. Keep the habit.
- **The tools.** Real input, counts instead of impressions. The plan below adds to them.

## Findings

### 1. A save the game cannot read stops it from starting, and a reload does not help
**Measured** (`saves.mjs`). Planted in `localStorage` under `sauropod.save`, then loaded:

| Save | Result |
|---|---|
| `{"v":3}` | never starts: `undefined is not iterable`; still dead after reload |
| a real save without `loot` | never starts: `s.loot is not iterable`; still dead after reload |
| a real save without `hero` | never starts; still dead after reload |
| a real save with a `map` that is not base64 | never starts: `atob` throws; still dead after reload |
| a real save without `clock` | starts with the clock at `NaN`, and saves it back as `null` |
| a real save with `v: 2` or `v: 4` | starts as a new game |
| not JSON, or `null` | starts as a new game |
| a loot entry with a place that does not exist (`'orbit'`) | accepted as it is |
| the stone saved as `'mouth'` | in his mouth for good: shown there, but `carry` is empty |

The page stays blank because `restore` throws inside `Slice.load`, `main.ts` awaits it at the
top level, and the save is still there on the next visit. The only way out is `?new` in the
address, which no player knows.

**Read:** `slice.ts:43` accepts a save only if `s?.v === 3` and otherwise calls `begin`. The
old save is then overwritten by the first autosave. So a version bump today means every player
starts over, without a word, and a rollback to an older build wipes the newer save too. `v` has
been 3 since the first commit of the slice (measured in `git log`); the state grew with the
swamp without a bump. That worked, but there is no place to put the code for the day a field
changes its meaning.

**Read:** `restore` uses the raw `s.` in six places (`s.clock`, `s.hero`, `s.loot`, `s.pal`,
`s.done`, `s.caught`) instead of the merged `this.S`, which is why the defaults do not help.

**How likely is a broken save in practice?** Not from today's code alone: `save()` always
writes all fields. It becomes likely the first time a field is renamed or a list changes its
length. **Read:** `S.swamp.tads` is indexed by position in `TRAPS`; add a fourth trap and an old
save leaves `tads[3]` undefined, which `family()` treats as neither caught (0) nor free, so
that tadpole follows him and can never be brought home.

The moment is good: `main` has no save at all (measured: no `localStorage` in `src` on `main`),
so no player has a save yet. Do this before `slice` is merged.

**Fix:** one function `readSave(raw): State | null` in a file of its own, without Three.js:
parse, run a ladder of `migrate[v]` steps up to the current version, then check each field's
type and fall back to its default, and drop loot entries with unknown places. `restore` reads
only the result. Wrap `restore` in `try`; on failure move the text to `sauropod.save.bad` and
begin a new game. A save with a higher `v` than the build knows is kept aside the same way, not
overwritten. **Effort:** half a day with its test (step 2 of the plan).

### 2. There is no place where a region plugs in
**Measured:** `git diff --stat 718db48 HEAD -- src` (the last commit before the swamp, to now)
lists 20 files. Three are the swamp's own (`swamp.ts`, `bog.ts`, `marsh.ts`). The other 17
existed before:

| Expected: content tables | Not expected: engine |
|---|---|
| `layout.ts` (loot), `props.ts` (17 lines), `puppet.ts` (18), `icons.ts` (13), `cast.ts` (7), `events.ts` (4), `debug.ts` (bookmarks), `plants.ts` (8) | `hero.ts` (12), `terrain.ts` (20), `clearing.ts` (18), `materials.ts` (53), `glsl.ts` (13), `pipeline.ts` (4), `page.ts` (26), `gaze.ts` (5), `slice.ts` (75) |

**Read**, what each engine edit is:
- `terrain.ts`: `heightAt`, `openness`, `edgeAt` and `depthAt` name `CAMP`, `GLADE`, `STALL`
  and `SWAMP` one by one. A cave region means a fifth name in each of them.
- `glsl.ts:22`: `uSwamp` holds `46.5, -15.4`, a hand copy of `SWAMP` in `marsh.ts`. Move the
  swamp and the mist stays behind. Five swamp-only uniforms (`uSwamp`, `uLens`, `uNeck`,
  `uBeam`, `uRip`) are global.
- `pipeline.ts:61`: the swamp's palette is an `if (this.bog > 0)` inside `setTime`.
- `gaze.ts:14` knows the swamp's water level.
- `slice.ts`: 15 places ask `this.marsh.` something or read `S.swamp.`.

**Read**, the structural reason: `Game` owns exactly one `Slice`, and `Slice` is two things in
one class of 85 private members. It is the session (clock, save, pause, what is in his mouth,
loot, thoughts, the sheet on top) and it is the jungle's story (camp, friend, wig, drum, signs,
the ending). The swamp is a child of that class. A third region would have to become a second
child of the jungle's quest, and `Host` would grow by whatever it needs: it already carries
`dropFish`, `fishNear` and `frogs`, which are the swamp's own business handed up and back down.

`Swamp` itself already has the shape a region needs: `load`, `settle`, `steer`, `press`,
`update`, `draw`, `plate`, `lamps`, `mute`, `report`, `busy`, `inside`, and its own state under
one key. That is a list of methods, written down once, away from being an interface.

**Fix:** in steps 6 to 8 of the plan: split the session from the jungle story, declare
`Region` from what `Swamp` already offers, keep regions in a list that the session loops over,
and let `terrain.ts` fold over a list of region shapes. **Effort:** three to four days in all,
in steps of half a day. It is the only large item here, and worth doing before the caves, not
after: the swamp is one example of the pattern, the caves would be the second copy.

### 3. Items: food is data, everything else is `if (kind === ...)`
**Measured.** A new food needs: its name in `LootKind` and `FoodKind` (`layout.ts`), an entry
in `LOOT` (`layout.ts`), its name in `FOOD` (`slice.ts:18`, a second list of the same names as
`FoodKind`), a model in `MAKE` (`props.ts`), a drawing in `ICONS` and its name in the `Icon`
type (`icons.ts`, two hand-kept lists; they agree today). The compiler catches a missing model.
It does not catch a missing icon: `slice.ts` casts loot kinds to `Icon` in three places
(`c!.kind as Icon`, `S.given[i] as Icon`, `FOOD[...] as Icon`) and `ICONS` is typed as
`Record<string, Draw>`, so a food without a drawing fails when granny's bubble first shows it.

Anything that is not plain food is spread through `slice.ts`: 51 comparisons of a kind with a
name, of which `'drum'` 18, `'stone'` 14, `'frog'` 7, `'fruit'` 3. What a drum is (slower to
carry, lies flat, hangs lower from the mouth, drawn larger, reached from further away) is
written in `reachable`, `letGo`, `mouthMoves`, `pose`, `update` and `draw`. `save()` lists by name which kinds drop to the ground.

**Fix:** a table beside `LOOT`: per kind `{ food, scale, restY, mouthOffset, carrySpeed,
reach, icon }`, read by `reachable`, `letGo`, `pose` and `save`. Derive `FOOD` from it and
`Icon` from `keyof typeof ICONS`. The drum's and the stone's story (rope, post, friend, ending)
stays in the jungle's code; only their physical properties move. **Effort:** half a day
(step 5). Proof is exact: same trace, same pictures.

### 4. Characters: three tables are full, and roles live in the engine
**Read**, not run (running it needs a change to `layout.ts`):
- `Gaze` has room for `N = 9` fans. The eight people take 0 to 7 by their index in `PEOPLE`;
  the fisherman takes 8 by a literal in `swamp.ts:185`. Add a ninth person as `layout.ts:51`
  invites ("To add a person, add an entry") and his fan is overwritten by the fisherman's every
  frame; a tenth is dropped by `if (n >= N) return`. Nothing warns.
- Lamps: six slots. `slice.ts:186` fills 0 to 5 by hand; `swamp.ts:182` overwrites the same six
  when he is in the swamp. A new fire has no slot.
- `this.men[0]` is the chief because he is first in `PEOPLE` (`slice.ts:75`, `108`). The guard,
  the forager, the kid and the girl are looked up by name with `!`; rename or remove one and
  the game stops at load or in the first frame.
- Roles are comparisons, measured: 30 of `p.kind` or `p.id` with a name, in `caveman.ts`
  (14) and `slice.ts` (16). What makes a kid a kid (cannot raise the alarm, adores instead, is
  quieted by food, walks faster) is spread over both files.
- A creature that is not a caveman needs a method in `Puppet` (one per rig: `man`, `toad`,
  `heron`, `turtle`, `pal`, in one class of 94 long lines), a method in `Cast`, and its GLB
  name in the list in `Cast.load`.

**Fix:** size `Gaze` and the lamps from what is asked for (nearest six lamps, fans handed out
by `gaze.claim()`); look people up once at load into named fields and fail there with a clear
message; a `ROLE` table per kind `{ hears, alarms, noticeK, leash, walkK, aside }` for the
plain differences, leaving `kitchen()` and the granny as the two real special cases; one pose
file per rig. **Effort:** slots and lookups two hours (step 4); roles half a day (step 9);
poses an hour of moving code.

### 5. No tests, and where they would pay most
**Measured:** `package.json` has no test script, no test file exists, the Azure workflow runs
`npm run build` only. The gate today is `tsc` and the bots. The bots take minutes, vary from
run to run by their own account in PROGRESS ("caught varies from 1 to 6 on the same code"),
and tell you that something broke, not what.

Most in need, in this order. All of it runs without a picture:
1. **Saves** (finding 1): every old shape loads; save, reload, save again gives the same text.
2. **The data claims** that `data.mjs` checked by hand today: raft legs deep enough, stops and
   loot reachable, icons complete, friend links free, events documented. Each new region adds
   such claims in comments, and they rot silently.
3. **`Senses`**: hidden in a fern with the neck down; neck up shows the head only; rock blocks,
   a plant only below its height; nothing beyond range. Stealth clarity scores lowest in the
   reviews, and these few functions decide it.
4. **`Caveman` and `Fisher` as state machines** with a hand-made `Ctx`: suspicion fills at the
   documented rate, alarm leads to chase, out of sight for `RULES.lose` leads to search, `safe`
   always ends in shrug, the wig fails inside `CLOSE`, a kid never raises the alarm.
5. **`Walker.route`**: finds the way round a wall, ends at the nearest free cell.
6. **`Reveal.pack` and `unpack`**: round trip, and the old smaller map.
7. **The whole game twice**: `same.mjs` as it stands, with a stored trace per commit.

**Read**, one thing that will surprise whoever writes item 4: the rules read the render
counter. `slice.ts:107` updates far people only `if (active || g.frames % 2)`, and `g.frames`
counts pictures, not steps. `dbg.step(600)` draws once, so far people get all 600 steps or
none; real play gives them half. **Suspected:** this is part of why bot runs differ between
machines and loads. Use a step counter instead.

**Fix:** the project's own way needs no new dependency: a tool `tools/check.mjs` that opens the
page as the other tools do and imports the modules from the dev server (`data.mjs` does exactly
this in 30 lines), prints one line per check and exits non-zero. The alternative is `vitest`,
one more dev dependency, which runs items 1 to 6 without a browser in about a second; ask the
user. **Effort:** half a day for items 1, 2, 6 and 7; a day for 3 to 5.

### 6. The fisherman is a caveman written a second time
**Read**, side by side:

| | Jungle | Swamp |
|---|---|---|
| suspicion | `caveman.ts:60`: `sus += (gain > .02 ? gain : unseen > .8 ? -forget : 0) * dt` | `swamp.ts:50`: the same line with `rest` added |
| numbers | `RULES` notice .72, forget .20, curious .34 | `BOG` notice .75, forget .22, curious .34 |
| modes | curious, alarm, chase, lunge, search, shrug | curious, alarm, hunt, aim, throw, haul, search, shrug |
| marks over the head | `slice.ts:192`: bang 92/62, ask at `.25 + sus * .8` size 68, dots 52, ask at `sus` size 54 | `swamp.ts:187`: the same ladder with the same sizes |
| fan on the ground | `.55 + .45 * smooth(.3, .9, sus)` | the same expression |
| the eye over his head | `slice.ts:196`, thresholds .05 / .05 | `swamp.ts:193`, thresholds .05 / .1 / .3 / .6 |
| thrown out | `trip`: page blank 1.1 to 2.6 s, moved at 1.9, lies, sighs at 3.1, save | `out`: blank 1.2 to 3.0, moved at 2.2, lies, sighs at 3.6, save |
| is it night | `slice.ts:98`: after 20.2 or before 5.2; `night()`: a ramp from 18.6 to 20.6 | `swamp.ts:108`: after 19.6 or before 5.2 |

Smaller copies: `seg` in `terrain.ts` and `segD` in `marsh.ts` are the same function; the
`Item` interface is declared in `clearing.ts` and again in `bog.ts`; `Math.hypot(a.x - b.x,
a.z - b.z)` is written out 63 times (measured) although `Walker.dist` and `Fisher.dist` exist;
`senses.exposed` is called twice in a row at `slice.ts:101` and the first result thrown away.

**Suspected**, from reading only: `clearing.ts:86` and `swamp.ts:109` each keep their own
counter into the same ten ripple slots in `U.uRip`, so a footstep ring can erase a net's ring.
**Suspected:** three answers to "is it night" mean that between 19.6 and 20.2 the fisherman
already sees at night range while the camp still sees by day. It may be meant; it is not said.

Why it matters now and not later: the third region will bring a third watcher. Whoever writes
it will copy one of the two, and the marks, which are the player's whole reading of stealth,
will drift apart.

**Fix:** in this order, smallest first: one `night(clock)` in one place; one
`drawWatcher(page, id, top, state)` for the marks; one `Watch` class holding `sus`, `unseen`,
`last` and the fill rule, used by both; one "thrown out" scene with place, timings and plate as
arguments. `Fisher` keeps its own modes. **Effort:** an hour, an hour, half a day, two hours
(steps 3 and 7).

### 7. The code is written to be dense, and a new reader pays for it
**Measured:** `src` is 2,402 lines and 420,200 characters: 175 characters per line on average.
956 lines are longer than 160 characters, 247 longer than 400, the longest (`materials.ts`) is
1,353. `slice.ts` holds 3.5 statements per line; `update` is 22 lines and 5,042
characters. No formatter or linter is configured.

What that costs, concretely:
- A diff shows whole lines. The swamp's "75 lines changed" in `slice.ts` is about 17,000
  characters at that file's average of 227 per line; changing one number shows 700 characters as changed. Review by eye is not
  possible, and `git blame` points at a line with thirty statements.
- Fields are declared where they were first needed, in the middle of the class, after the
  methods that use them (`slice.ts:66`, `117`, `119`, `123`). There are eight leftover
  `void x;` statements that silence unused names.
- One-letter names carry different meanings a few lines apart: in `slice.ts` `f` is the friend,
  in `swamp.ts` the fisherman; `h` is the hero, a height and an hour; `S` is the state and
  `Math.sin`.

To be fair: the density is consistent, the files are well cut by subject, and the comments are
good. For an agent that reads the whole file each time it costs little. The question was about
a new developer, and for a person this is the first wall.

**Fix:** a formatter with a width of 120 to 140, as a commit that contains nothing else
(step 1), with its hash in `.git-blame-ignore-revs`. Then, only in files as they are touched:
fields at the top of the class, and names of three letters or more for anything that lives
longer than one expression. **Effort:** an hour for the formatting; the rest costs nothing
extra if done along the way. **Not measured:** I did not run a formatter, because it would
change files; the proof that nothing changes is step 1 itself.

### 8. The tools reach into the rooms that the refactoring will move
**Measured:** the tools use about 40 different paths below `dbg.game`, among them
`slice.S`, `slice.marsh.man`, `slice.loot.find(...)`, `slice.counts`, `hero.blinkT`,
`pipe.shadowScene.children`. `debug.ts` itself writes to private fields by string
(`game.hero['rng']`). The tools are `.mjs` and outside `tsconfig`, so `tsc` cannot see any of
it: rename `marsh` and `swamp.mjs` fails 40 seconds into its run with `undefined`.

**Fix:** before the structure moves, give `dbg` the few answers the tools really ask for
(`dbg.state()`, `dbg.loot(id)`, `dbg.fisher()`, `dbg.people()`), switch the tools to them, and
keep `dbg.game` for one-off digging only. **Effort:** two to three hours (step 4).

### 9. Small defects found on the way
- **Measured:** two foods given to granny, save, reload: both lie on the same spot of the rug
  (`-9.92, -20.55`). `slice.ts:52` calls `onRug(l, 0)` for each. Use its place in `S.given`.
  Ten minutes.
- **Read:** `README.md` still describes stage 1 ("There are no cavemen, quests, UI or sound
  yet", "`blender/`: Source of the hero model"). It is the first thing a new developer reads.
  Update it when `slice` goes to `main`. Twenty minutes.
- **Read:** `slice.ts:224` re-exports `FORAGER` from `layout.ts` for no reader in `src`.

## Refactoring in small steps
Each step is one commit, or a few, and leaves the game running. "Same" means: `same.mjs`
prints the identical trace and picture hash as before the step. Where behaviour is meant to
change, the step says what replaces that proof.

| # | Step | Changes behaviour? | Proven by |
|---|---|---|---|
| 0 | Move `same.mjs` and `data.mjs` to `tools/` as `same` and `check`. Extend the script of `same` by a swamp part (teleport, dive, a net, a catch), a night part, and one save and reload in the middle. Store the trace per commit under `captures/same/`. No change to `src`. | no | it prints the same twice |
| 1 | **Formatting only.** Formatter over `src` and `tools`, nothing else in the commit. | no | `tsc`; same; `shots` byte-identical under the stopped clock |
| 2 | Saves: `readSave` with ladder and field checks, `restore` reads only its result, bad saves set aside. Fix the rug. | only for broken saves | same; `saves.mjs`: all 14 cases start; new check "save, reload, save gives the same text" |
| 3 | One `night(clock)`. One `drawWatcher` for the marks of both watchers. Step counter instead of `g.frames` in the rules. | night: maybe, between 19.6 and 20.2, ask first. Counter: yes, far people | marks: same. Counter: `camp`, `room` 3 of 3, `slice` completes; then a new stored trace |
| 4 | `dbg` answers for the tools; tools switched over. People looked up once by name at load. `Gaze` and lamps sized by demand. | no | same; `swamp`, `slice`, `room`, `reach`, `hints` run as before |
| 5 | Item table; `FOOD` and `Icon` derived. | no | same; `tsc` now fails on a food without an icon (try it once) |
| 6 | Cut `Slice` in two: `Session` (clock, save, pause, mouth and loot, thoughts, sheet) and `Jungle` (camp, friend, wig, drum, signs, ending). Move code only, in three or four commits: loot and mouth first, then scenes, then drawing. | no | same after each commit |
| 7 | `Watch` shared by `Caveman` and `Fisher`. One "thrown out" scene. | no, if the numbers are passed through unchanged | same, which by now includes a chase and a net; `room`; `swamp` |
| 8 | `Region` interface from what `Swamp` offers; `Jungle` implements it too; `Session` loops over a list; state under `S.regions[name]` with a save migration from `S.swamp` (the ladder from step 2 gets its first real step). `terrain.ts` folds over region shapes; swamp uniforms set from `marsh.ts`. | no | same; a check that `heightAt`, `edgeAt` and `openness` give the same numbers at 10,000 fixed points before and after; old save loads |
| 9 | `ROLE` table for people; one pose file per rig. | no | same; `camp` |

After step 8 the test of the whole exercise is the caves: they should need a folder of their
own, entries in the content tables, and no edit in `hero`, `render`, `terrain` or `Session`
beyond what is truly new in the engine (darkness and light sources will be).

Order and size: steps 0 to 2 are a day and remove the only finding that can hurt a player.
Steps 3 to 5 are a day and a half. Steps 6 to 8 are the three to four days of finding 2.
Step 9 can wait for the next character.

Two cautions:
- PROGRESS says the bar of 8 is not met and the user has yet to play both stages. None of this
  raises a rubric line. Steps 0 to 2 are worth doing now whatever comes next; 6 to 8 belong
  directly before the third region, not in the middle of polishing the swamp.
- Do not combine a step with a visual or tuning change. The proof "same" is only worth
  something while nothing else moves.
