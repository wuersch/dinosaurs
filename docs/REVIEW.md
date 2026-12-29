# Review before publishing

2026-12-29, branch `dev` at a07b353 (equal to `origin/dev`). This run read, measured and reported. Nothing in the code, the docs or the captures was changed; this file is the only thing committed.

## In short

The code is in good order: the type check and the build are clean, `check`, `reach`, `story`, `cheat` and `smoke` pass on today's code, the whole playthrough (`slice`) completes, frames cost at most 11.7 ms against a limit of 16.7, memory stays flat over 15 minutes, and the developer handle is not in the published build. There is very little dead code.

Five things stand in the way of publishing and advertising:

1. The repository is **already public**, and `origin/dev` carries the reference pictures.
2. The loading page stays up for ever when one packed model fails to arrive, and the live host has never served a packed model yet.
3. The ending is not saved until the player presses Continue after the credits.
4. The README's front page says three things that are not so (the link's game, a key, the gamepad).
5. The published bundle carries no licence notice for three.js.

Everything else is clean-up: six leftover tools, a handful of dead lines, stale state lines in the docs, 11.7 GB of captures that are in no git, and a few small structural changes.

## How this was done, and what happened on the way

- Seven readers worked in parallel on dead code, tools, docs, captures, structure and two bug hunts. None of them opened the game. Their tools: knip 6.59, the TypeScript language service over all 492 exports and 1178 class members, jscpd 4.3.1 at 60 and 35 tokens, a type check of all tools against the game's real types, and a script over the import graph.
- I ran the project's checks, built a copy outside the repository, tried the address switches on it, and measured frame cost, loading and memory.
- Every finding of the first two groups was then given, as a bare claim without the reasoning, to one of two fresh reviewers whose task was to refute it. Of 37 claims, 25 held as stated, 10 held in part and were corrected, and 2 were dropped. The corrections are worked into the findings below; what was dropped is listed at the end.
- **The laptop went down at about 15:35.** At that moment two game windows were open, which is the limit in `CLAUDE.md`: the whole playthrough (`slice`, visible) and a tester running the bug candidates in headless Chrome, a few minutes after the 15-minute soak. The reboot emptied the scratch folder. Lost: the tester's results, the `slice` run, the built copy and the helpers' working files. Not lost: every number and finding in this report, which were already in the conversation. Two game windows are one too many on this machine; the clean-up runs should use one.
- **After the reboot** the open proofs were done again, one window at a time: five bug candidates were tried in the running game (all five reproduced, each with a control run), and the whole playthrough was run (chapter 6). Michael's decisions on the questions are at the end.

## 1. Must fix before publishing

### M1. The reference pictures are in the public repository

- **Where:** `docs/concept/bath-reference` (35 kB), `burnt-tree-reference.png` (2.2 MB), `volcano-mountain-reference.avif` (83 kB), `volcano-reference.png` (12.7 MB), added in 9e8438c (2026-12-29, "He no longer walks over the geyser"); `docs/concept/map-sketch.jpg` (1.7 MB), added in 6a89dc4 (2026-12-26).
- **Evidence:** `gh repo view wuersch/dinosaurs --json visibility` prints `PUBLIC`. `gh api "repos/wuersch/dinosaurs/contents/docs/concept?ref=dev"` lists all five live on GitHub. They are in the tip of `origin/dev`, not only in its history; in the working folder they are unstaged deletions since Michael moved them out today. They are not in `origin/main`. The metadata of `bath-reference` reads "Vector illustration of Cute dinosaur cartoon take a bath", which looks like a stock illustration. `CLAUDE.md` says "Never commit them"; the commit that added them was about the geyser, so they came in with a `git add` of everything.
- **Fixing it takes:** a decision by Michael, then a rewrite of `dev` from 9e8438c on (19 commits; for instance `git filter-repo --invert-paths --path ...`), a forced push of `dev`, and a line `docs/concept/*-reference*` in `.gitignore` so it cannot happen again. The map sketch is the project's own drawing (its metadata says Claude provided it) and no document links to it; taking it out as well makes the rewrite 147 commits long, so I would leave it or delete it with a normal commit. After the forced push GitHub still serves the old commits by hash until it collects them; the repository has no forks, stars or pull requests, so nothing else holds them. Asking GitHub support to collect, or deleting and recreating the repository, closes that too.
- **Risk:** every rewritten commit gets a new hash and must be signed again with Michael's key. No document cites a hash from 9e8438c on (`.git-blame-ignore-revs` names an older one). It has to happen **before** `dev` is merged into `main`, or `main` needs the same treatment. If the pictures turn out to be free to publish, this drops to "worth doing" (15 MB of weight).

### M2. The loading page never opens when a packed model fails

- **Where:** `index.html:73` (the page opens only when `seen === 1`), `index.html:96-97` (a file counts only when its whole body has been read), `src/core/model.ts:7` (falls back from `x.glb.gz` to `x.glb`).
- **Evidence, reproduced on a built copy of today's code:** with `/assets/hero.glb.gz` answered by 404, the network log shows `hero.glb.gz 404` and then `hero.glb 200`, the game starts behind the picture, and after 30 s the loading picture is still on top at 91% (`share` 0.913) with no message. The control without the block opens normally (`share` 1, overlay gone). A request that breaks off half way behaves the same by the arithmetic (96%). `?new`, `?skip` and `?play` hide the fault, because they remove the picture at once, so no tool sees it.
- **Why it is in this group:** the live site is still the build of 12-24, which has no packed models. The path "Azure serves a `.glb.gz`" has never run. If the host refuses or renames that file type, every visitor gets a loading page that never ends.
- **Fixing it takes:** a few lines in `index.html`: count a file as done when its request has settled either way, or let `done()` open the page whatever the count says. And one check that costs nothing: a pull request into `main` gets its own preview, so `curl -I <preview>/assets/hero.glb.gz` must answer 200 before the merge.
- **Risk:** low. `check` paints the loading picture anew and compares; `tools/prod.mjs` plays the built files. A case with a blocked request should be added to `prod`.

### M3. The ending is not saved until Continue

- **Where:** `src/game/session.ts:143` (`save()` returns while a region is `midway`), `src/game/jungle.ts:279-283` (`midway` is true while `fin >= 0`), `jungle.ts:1132-1134` (the finale sets `S.done = true` and calls `save()`, which does nothing), `jungle.ts:1148-1154` (`fin = -1` and the first save that writes, 3.4 s after Continue).
- **Evidence:** reproduced in Node against the real `Session.save` and the real `Jungle.midway`: at second 6 of the finale `S.done` is true in memory and false in storage; ten minutes later on the Credits page a `pagehide` still writes nothing; only after Continue is `done` in storage. The fresh reviewer confirmed the path by reading. **Seen in the running game** (dev server, new game, the ending started through `dbg` by setting the jungle's `fin = 0`, not played up to): 9 s into the ending `done` is true in memory, `midway` is true and the stored save says false; a `pagehide` changes nothing; at second 34 it is still false; after a reload the game loads `done: false`. `tools/story.mjs` only loads a hand-written finished save and `tools/slice.mjs` checks the step, not the stored save, so neither would notice.
- **What a player meets:** he lays the drum in the nest, watches the ending and the credits, closes the tab, and next time the game is unfinished with the drum beside the nest.
- **Fixing it takes:** let the finale's own save through, for instance `midway` false once `S.done` is set. Small.
- **Risk:** a save written during the finale must load sensibly. `story` ("drum home, stays finished") covers loading such a save; the whole `slice` is the proof. This changes what is stored, not how the game plays, so the trace should stay as it is.
- **To see it:** `http://localhost:5173/?new`, then in the console `dbg.game.session.regions[0].fin = 0`, wait 9 s, and compare `dbg.game.session.S.jungle.done` with `JSON.parse(localStorage['sauropod.save']).jungle.done`.

### M4. The front page says three things that are not so

- **Where and evidence:**
  - `README.md:10`, the link to play: `origin/main` is b1c4a6b of 2026-12-24, 239 commits behind `dev`, with 16 files under `src/`. The link plays one clearing; the README describes camp, swamp, caves and an ending. This mends itself with the merge, which is the publication. It is listed so that nobody advertises before merging.
  - `README.md:51`, "H for the easy game with more hints": no `KeyH` exists outside `src/dev/gray.ts`; `src/ui/menu.ts:396-411` handles arrows, Tab, Enter, Space and Escape. Hints are a line in Settings (`src/game/front.ts:136`).
  - `README.md:10`, "or a gamepad": the Gamepad API is used only in `src/core/input.ts`; nothing maps a pad button to "Start" or to the menu. With a pad alone nobody leaves the title. Reproduced with an emulated pad (`navigator.getGamepads` replaced): the title stays through all 17 buttons, Enter starts the game, and the same pad's stick then walks him 7.6 m, which shows the emulation works. Not tried with a real pad. `DESIGN.md:23` itself says the gamepad "works but is not mentioned".
- **Fixing it takes:** two lines in the README. Michael's decision: correct the README, leave the menu as it is.
- **Risk:** none.

### M5. No licence notice for three.js in what is published

- **Where:** the built `assets/index-*.js` and `index.html`.
- **Evidence:** a search of the bundle for `license`, `copyright`, `Three.js Authors`, `SPDX` and `@license` gives 0 each. `node_modules/three/build/three.module.js` begins with an MIT `@license` comment, and MIT asks for the notice in copies. The bundle contains three and its `GLTFLoader`. The credits name Three.js, which is attribution but not the notice. Nothing else from other people ships: no fonts, no sounds, no textures, no outside addresses.
- **Fixing it takes:** one file `public/licenses.txt` with three's notice, or a build setting that keeps legal comments.
- **Risk:** none. I list it here because it is cheap and because it is the kind of thing a stranger points out in public; the legal weight is not mine to judge.

## 2. Worth doing

### Bugs

W1, W3 and W4 were reproduced in the running game after the reboot. W2 is reproduced in Node only, W5 by reading only; by the rule of this review those two do not count until somebody has seen them.

- **W1. Every morning puts back the fisherman's second fish and the loaf that was given away.**
  - Where: `src/game/session.ts:384-387` (`morning()` sends every food home unless carried, on the rug, or bread on the ground), against `src/game/swamp.ts:512` (`fish2` vanishes "until the fisherman loses it") and `swamp.ts:558-563` (`dropFish` does nothing unless the fish is `gone`).
  - Evidence: reproduced in Node with the real `Session.morning` over the real `LOOT`: before six `{ fish2: 'gone', loaf: 'gone' }`, after `{ fish2: 'place', loaf: 'place' }`, the fish at (59.1, -13). Confirmed by reading. So about nine minutes into a new game the reward for coming up under the raft lies there for the taking, and dunking the fisherman then drops nothing.
  - In the game: reproduced. In a new game `fish2` is `gone` at 8 o'clock and still `gone` at 5:30 (control); after the clock passes six it is `place` at (59.1, -13), and the picture taken there shows the fish on the bank with the F prompt over it.
  - Fix: two exceptions in `morning()`. Risk: the trace, only if a traced run passes six o'clock; `story` has bread cases.
- **W2. The rope breaking during a tug hands him the drum.**
  - Where: `src/game/jungle.ts:311-319` and `373-374`, `src/game/session.ts:445-459`.
  - Evidence: reproduced in Node with the real `takes`, `tug` and `mouthMoves`: rope breaks at 0.60 s, result `carry: 'drum', lifted: false`. A player gets there by sending the friend and tugging himself within the same second and a half. Nothing breaks afterwards; he only skips the lift.
  - Fix: end the grab in `tug` when the rope has gone. Tiny. Risk: low.
- **W3. Where the browser refuses storage, the game does not start and blames the internet connection.**
  - Where: `src/game/session.ts:91` reads `localStorage.getItem` without a `try`; every other storage access is guarded. `src/main.ts:217-218` shows the sentence.
  - Evidence: reproduced on the dev server with a page whose `localStorage` getter throws a `SecurityError`: the loading page stays and says "The game couldn't be loaded. Please check your internet connection and reload the page." The control without it reaches the title. A player meets it with a browser set to refuse site data, or with the game embedded in another site.
  - Fix: one guarded read. Risk: low.
- **W4. A lost WebGL context shows no message.**
  - Where: nothing in `src/` listens for `webglcontextlost`.
  - Evidence: reproduced with `WEBGL_lose_context`: while the context is lost he walks 6.3 m behind a frozen picture and the page shows no text. After `restoreContext()` the picture comes back right (paint, shadows and grain were there in the screenshot), so three.js mends it unaided. What is left is the case where the context does not come back (a GPU crash, an iPad short of memory): a frozen picture with the game running on behind it.
  - Fix: on loss, halt and show one sentence through the loading page's `fail`. Risk: low.
- **W5. After the camp has run off, lying down in the nest is still "lying awake to the drum".**
  - Where: `src/game/jungle.ts:984` (`loud` asks only whether the drum hangs at its place) against `jungle.ts:661`.
  - Evidence: by reading. Michael's decision: yes, he may sleep then, but the camp and its drumming come back soon after. So this is a small piece of story to build, not a one-line fix, and belongs in a run of its own.

### What ships

- **W6. The gray room is reachable on the published site.**
  - Where: `src/main.ts:35`, `readonly gray = params.has('gray')`; its neighbours `rate` and `coloured` are behind `import.meta.env.DEV`.
  - Evidence: on the built copy `/?gray` opens the bare tuning room (picture seen). It leaves the save alone (tested: the stored save was identical before and after).
  - Fix: one line. Risk: none for the tools; `tools/room.mjs` runs against the dev server, `tools/prod.mjs` opens `/` without switches. The room's shapes stay in the bundle either way, because they are registered by a side effect; taking them out is a larger change that is not worth it.
- **W7. The three rock files travel unpacked.**
  - Where: `vite.config.js` packs only `.glb`.
  - Evidence, measured: the page downloads 6.81 MB, of which `rock.bin`, `wall.bin` and `warm.bin` are 2.98 MB. `gzip -9` brings them to 1.97 MB. The live host sends `application/octet-stream` without any content encoding (seen on `hero.glb`), so it will not pack them itself. On a 10 Mbit line the page took 8.8 s; a megabyte less is close to one second of that.
  - Fix: pack them in the build as the models are, and unpack in `src/world/mountain.ts:66`. Also touches `src/dev/gray.ts:36`, which fetches `rock.bin` directly.
  - Risk: low to medium; `tools/rock.mjs` and `check` read and write the plain files and must keep doing so. Do it together with M2, because both touch how the loading page counts.

### Dead code

All of it small. The net for each is `npm run typecheck` and `node tools/check.mjs` with the trace unchanged.

- **W8. `gray.html` redirects itself to `?camp=wall`, which nothing reads.** `src/dev/gray.ts:5-9`. The switch went in commit 2088eb8. Replace the five lines by `void run();`. Open `gray.html` once by hand afterwards, since no tool covers it.
- **W9. Exports nobody uses:** `WADE` and `DIP` (`src/world/marsh.ts:19-20`), `share` (`src/world/stone.ts:224`), and `edgeAt, edgeOut, openness, heightAt` in the re-export at `src/dev/atlas.ts:383` (`CELL` on that line is used). The import of `edgeOut` at `atlas.ts:15` must go with it or the type check fails.
- **W10. Class members nobody reads:** `footSlide` (`hero.ts:123`), `get plantShadowsDue` (`pipeline.ts:241`), `bonks` in `jungle.ts:145,199` (only counted up; the counter that is read is `s.counts.bonks`), `teach` in `swamp.ts:439,767`, `Reveal.fraction` (`terrain.ts:256,373`), `Input.down` (`input.ts:124`), `get fans` (`gaze.ts:52`), `get size` (`clearing.ts:457`). Each was searched by name in `src/` and `tools/`, including use through `dbg`.
- **W11. Unused parameters:** `l` in `caves.ts:1431`, `it` in `jungle.ts:955`, `i` in `brook.ts:220`, `s` in `cavern.ts:344`.
- **W12. `Walker.go(..., inside = 0)` is never passed** (`src/game/walker.ts:125`, conditions at 170 and 212; 19 call sites). With it die `Obstacle.cave` (`hero.ts:66`) and the `cave` argument in `dressing.ts:98-99`. It looks like a feature that was dropped (owners walking into their caves). Michael does not know what it was for and is happy with how the game is, so it can go.

### Tools

- **W13. Six leftover tools:** `play` (still prints "no cavemen yet", never fails), `cases` (22 spots of the first clearing, needs a second server with an old build), `throughput` (measures in the way `reserve`'s header calls up to three times too high), `compare` (13 lines, a subset of `pics`), `places` (17 spots photographed on 12-26, compared with captures that exist only locally), `nest` (the sheet for a choice that is made).
  - Evidence: none is imported or started by another tool or by `src/`.
  - Fix: delete them, the npm scripts `play`, `throughput` and `compare`, their names in `docs/PROGRESS.md` (lines 37, 66, 86, 88, 89, 90, 100), and reword the comment at `src/dev/debug.ts:201`. `MAP_PLAN.md:236` and `PLAYTEST_PLAN.md:52` name them as history and can stay.
  - Risk: none for the game.
- **W14. Small dead spots in live tools:** `tools/story.mjs:257` assigns `s.work = null` to an object that has no `work`, so it does nothing (making it work would change what `story` tests, so decide which is meant); `tools/slice.mjs:69` takes a `map` out of the save, which has none; `tools/heads.mjs:42` calls `blinkNow?.()`, which is gone; `tools/soak.mjs` writes `captures/soak.json` without making the folder, so on a fresh clone it fails after its 30 minutes (the summary is printed before that; the rows are lost).
- **W15. `loader` is missing from the tools tables** in `docs/PROGRESS.md`, although the build fails without what it writes.
- **W16. The seven oldest npm scripts** (`shots`, `strips`, `play`, `perf`, `throughput`, `shimmer`, `compare`) are aliases nobody uses, while none of the tools `CLAUDE.md` names has a script. Either drop them or give `check`, `reach`, `story` and `slice` one.

### Docs

- **W17. `docs/PROGRESS.md` states a position two steps behind,** and the README sends visitors there for "what is still open". Line 3: "next are his findings"; they are done (`FINDINGS_PLAN.md:7`). Line 122: "The stored trace proves nothing"; it was recorded anew in 9a4beaa and `check` passes on today's code. Line 5: "`main` still holds the first clearing only", false after the merge. Lines 99 and `CLAUDE.md:63`: "19 spots"; `reserve` measures 21. The address table lacks `?steer=`.
- **W18. `docs/concept/BACKLOG.md` lists finished work as open** (the gameplay run, the full playthrough, the message when WebGL2 is missing or loading failed, the loading page) and points twice to `claude/prompts-map-rework.md`, which is not in the repository. Line 46 is a private note ("Token use and share of the plan, for the article").
- **W19. Two documents call the redrawn map "Before".** `docs/MAP_PLAN.md:5` and `docs/MAP_SURVEY.md:5` link `survey/map.jpg`, which `npm run map` has rewritten eleven times since, last on 12-28. The fault is in the documents, not in the tool. Fix: restore the map of the survey from history under its own name (`git show d3bba46:docs/survey/map.jpg`, likewise the overlay) and point the two documents at it.
- **W20. Mark the history as history.** `BRIEF.md`, `QUEST_CHAIN.md`, `QUEST_CHAIN_REVIEW.md`, `MAP_SURVEY.md`, `MAP_PLAN.md` and the four files in `docs/reviews/` carry no line saying they are a record; `PLAYTEST_PLAN.md`, `FINDINGS_PLAN.md` and `HISTORY.md` do. One line at the head of each is enough. `CLAUDE.md:9` still presents `MAP_PLAN.md` as the live plan.
- **W21. The licence paragraphs name `captures/`** (`README.md:80`, `LICENSE-ARTWORK.md:10`), which is not in the repository on `dev`. They do not mention the paintings of the hero in `src/ui/loading/`, which sit inside the MIT-covered `src/`.
- **W22. "No words anywhere" is said three times** (`README.md:23`, `CLAUDE.md:3`, `DESIGN.md:46`) and the menu has words since 12-28 (`DESIGN.md:15`).
- **W23. Small stale lines:** `DESIGN.md:113` ("where the next region will begin"; the warm ground is built), `MAP_PLAN.md:283, 316, 444, 491` ("waiting for the user's review", each overtaken), `README.md:14` ("in development").
- **W24. The README for visitors:** see chapter 8.

### Structure

A handful, each small enough for one run. For a finished proof of concept I would do the first four and take the cheap way out of the fifth.

- **W25. Comments that say what is no longer so.** `src/world/plants.ts:298` ("a line in clearing.ts"; nothing is sown there, the calls are in `homewood`, `bog`, `deepwood`, `dressing`, `cavern`, `brook`). `src/world/lines.ts:579` (the outer edge "as it is planned"; it is built). `src/game/layout.ts:5` ("positions are relative to its fire", above absolute ones and above `LOOT` for every region). `plants.ts` has no head saying that it also holds `Pen`, the mesh writer everything uses, and about 800 lines of rock, camp furniture and fire. Fix: reword. Risk: none.
- **W26. The class for the whole world is called `Clearing`.** `src/world/clearing.ts:51` builds terrain, water and all planting and owns the map, the obstacles and the culling; `CLEARING` in `lines.ts:11` means the open ground round the nest. Fix: `world/world.ts`, class `World`; three lines in `main.ts`, the comment in `plants.ts:298`, `PROGRESS.md:118`. The tools reach it as `dbg.game.world`, which does not change. Risk: none at run time. A constant `WORLD` already exists in `lines.ts`, which is close but legal.
- **W27. `Obstacle` is declared in the hero's file,** so five world files import from the hero (`hero/hero.ts:57-68`; `clearing`, `face`, `homewood`, `mountain`, `sow`), and these are all the edges from world to hero. Fix: move the interface to `world/ground.ts`; eleven import lines in all, since five game files import it too. Risk: none, the type is erased.
- **W28. In the swamp and the caves the session is called `h`, beside a hero called `h`.** `swamp.ts:452`, `caves.ts:271` (`private h: Session`), with locals `h` for the hero in the same files; `swamp.ts:1504-1505` has `h.sunk` (hero) directly above `this.h.hints` (session). `jungle.ts` and `front.ts` call it `s`. Fix: rename, about 207 replacements of `this.h.`. No tool reaches `.h.` through `dbg`. Risk: low; `check` and `story` after it.
- **W29. Places of the story stand in rule files, and one border is written three times as bare numbers.** `caves.ts:103-107, 137-141, 168-174` (`SPOTS`, `MATS`, `POSTED`, `HIS_WAY`; `stone.ts` already holds the other half of the hall's places), `jungle.ts:871` (where he is put down after a catch), `dressing.ts:224-225` (a way point). The warm ground's border is `x > 49 && z < -79` in `camera.ts:195` and `216` and `x > 50 && z < -79` in `materials.ts:348`: the same border with two numbers, and nothing says which is meant. The sheet's size is in `terrain.ts:249-251` and again as literals in `glsl.ts:68-71`.
  - Cheap way: leave the code and make `CLAUDE.md` and `lines.ts:2` say what is true ("places, ways, water and borders; where people stand is with their rules"), and give the warm border one name.
  - Full way: move the data, no value altered. About an hour; a mistyped number is the risk, and only `check`, `reach`, `exact` to the pixel and the whole `slice` together catch it.
- **W30. The same logic twice.** `find(id)` for a secret in `caves.ts:456-466` and `swamp.ts:582-593` (seven of nine lines the same); `clump` character for character in `bog.ts:893`, `dressing.ts:256` and `homewood.ts:21`; the closed curve through `MOUNTAIN` in `mountain.ts:26-30` and `rock.ts:72-76` (mountain also sets `arcLengthDivisions = 1200`: check that the rock comes out the same before sharing, `check` compares `rock.bin`); five identical entries in the two lists of bare rock in `stone.ts:176-186` and `192-205`. Worth one helper each for the first three. Risk: planting and rock must stay identical; `exact`, `census` and the rock key say so.

## 3. Leave as is

- **The other address switches in the build.** `?skip`, `?play`, `?new`, `?seed=`, `?steer=` work on the published site. Tested on the built copy: `?skip` and `?play` continue the save, `?new` starts afresh and keeps the old game under `sauropod.save.aside`, `?new=title` is the game's own "Start over". None harms a player; `?steer=` is a setting.
- **Each model ships twice** (`.glb` and `.glb.gz`). The plain one is the fallback for browsers that cannot unpack. It costs room on the host, not download.
- **`Game` in the file that starts the program** (`src/main.ts`). The argument that a value import would start the game twice did not hold; what is left is tidiness.
- **Frame-rate dependent fading of plants in front of him** (`src/world/clearing.ts:243-271`, per-frame constants without `dt`). True by reading: twice as fast at 120 Hz. Cosmetic, and a fix changes pictures.
- **A change of screen sharpness without a resize** is not noticed (`src/main.ts:62-77`). Only for windows under 1200 px high dragged between screens; the next resize mends it. Not tried.
- **Key hints say W A S D on every keyboard,** while the game reads key positions (`src/ui/icons.ts`). On AZERTY the hint is wrong and the Controls page is right. Not reproduced; Swiss and German keyboards are not affected. Worth a line in the README instead.
- **Save migrations from version 3, the `sauropod.easy` key, `tools/old-save.json`.** No visitor can have such a save, since the live build stores nothing. They are tested and cost nothing; removing them would set aside Michael's own saves.
- **The larger structural facts:** world and render depend on each other (shaders have world coordinates baked in, world builders make their materials); `jungle.ts` is the main story and reads the other regions' state; `world` imports `game/layout.ts`; `SPECIES` is filled at import; half-true file names (`homewood.ts` plants every region, `terrain.ts` holds the painted map, `rock.ts` holds generator and run-time helpers). This is how the picture is painted and how one chain is told; untangling it would be a redesign.
- **Duplicated frames among the tools** (`high` and `mount`; `slice` and `swamp`; the five strip tools; twelve tools that launch Chrome themselves). They are the safety net; leave them alone while they are needed.
- **The cache header of the host** (`max-age=30, must-revalidate`): unhashed names such as `rock.bin` can never be out of step with new code for more than half a minute. Good as it is.
- **Names:** "Michael" in the docs, three first names in the credits (word for word from Michael), the machine and the hosting plan in `PROGRESS.md`. No e-mail address, no path of the owner's machine, no token in any tracked file; the `.blend` and `.glb` files contain no such string either. One author in the history under two GitHub noreply addresses.
- **`docs/HISTORY.md` saying the soak was never run:** true on the dates of those reports.

## 4. Measurements

MacBook Air M4, Chrome, 1920x1080, visible window. While frame cost was measured one reader was still at work and the load average was 2.2 to 2.3; the numbers are in line with those in `PROGRESS.md`, so I trust them, but they were not taken on a silent machine.

| What | Result |
|---|---|
| Frame cost by day, 21 spots (`reserve`) | 2.5 to 11.7 ms; slowest: camp edge 11.7 (slowest tenth 11.8), edge west 10.8, forest west and east 10.4. Limit 16.7. 0 console errors |
| Frame cost at night (`reserve --hour=22`) | slowest: camp edge 11.5 (slowest tenth 11.7), edge west 11.4 (11.8), title 11.2 (12.4) |
| Loading, built copy, local, 3 cold runs | 3.7, 3.7, 3.9 s until the loading picture is gone |
| Loading on a 10 Mbit line (40 ms latency), 2 runs | 8.8 s both |
| Download | 6.81 MB in 14 requests: models 3.43 MB packed, rock files 2.98 MB unpacked, script 0.34 MB, page 0.06 MB |
| Published build | `index.html` 79 kB, script 1,110 kB (335 kB gzip, 282 kB brotli; the host sends brotli), 16 MB in `dist/` because each model is there twice |
| Memory, 15 minutes of real keys on the built copy (`soak 15`) | heap 74.7 MB in the first minute, 75.5 MB in the last, between 74.7 and 75.5 throughout. 60 fps in every minute, worst frame 18.8 ms, 0 of 55,325 frames over 20 ms, 0 console errors |
| Heap after loading | 73.4 MB |

No performance finding counts: nothing measured is over a limit. W7 is the only measured thing worth changing.

Not measured: GPU memory, anything on an iPad, Firefox, Safari, Linux, or a screen faster than 60 Hz.

## 5. What ships to players

Checked on a build of today's code, by searching the bundle and by opening the built copy.

| Thing | In the build? | Should it be? |
|---|---|---|
| `dbg` handle, bookmarks, `src/dev/*` | no (0 hits for `dbg`, `BOOKMARKS`, `OrbitControls`, `TransformControls`) | right |
| Developer keys 2, 4, M | no (0 hits for `Digit2`, `Digit4`, `KeyM`) | right |
| `?rate`, `?coloured`, `?kitten` | no | right |
| `?gray` and the gray room's shapes | yes, opens the tuning room | no: W6 |
| `?skip`, `?play`, `?new`, `?seed=`, `?steer=` | yes | harmless, leave |
| `gray.html`, the modelling tool | no; `dist/` holds `index.html` and `assets/` only | right |
| `console.warn('save not usable')` and three.js's own warnings | yes | fine |
| Source maps | no | right |
| Shader comments | yes, in the script | fine; they cost a few kB |
| three.js licence notice | no | should be: M5 |
| Plain `.glb` beside `.glb.gz` | yes | fallback, leave |

`tools/prod.mjs` already asserts that `dbg` is not in the built page.

## 6. The tools and the npm scripts

All 73 `.mjs` files parse, every import resolves, and every `dbg` member, bookmark, id and address switch they use still exists in `src/` (type-checked as JavaScript against the game's real types, then two sweeps by name). That proves names, not that a staged scene still shows what the tool's name says.

**Run for real in this review, on today's code:**

| Tool | Result |
|---|---|
| `npm run typecheck`, `vite build` (to a folder outside the repo) | clean |
| `check` | all fine, 18 s; includes the trace, the lines, the three rock files, the loading picture |
| `reach` | passes, 5 s |
| `story` | all as expected, 77 s |
| `cheat` | all shut, 0 console errors, 527 s |
| `smoke` | starts, no errors, first frame after 3.5 s |
| `reserve`, `reserve --hour=22` | see chapter 4 |
| `soak 15` against the built copy | see chapter 4 |
| `sheet` | 9 of 9 |
| `slice`, the whole game, after the reboot, the only game window | **COMPLETE**, exit 0, 349 s, every step from "awake" to "the morning after", caught 0 times |

**By reading only:**

- Leftovers, delete: `play`, `cases`, `throughput`, `compare`, `places`, `nest` (W13).
- One-offs of closed runs that still work: `high` (run 5b), `mount` (run 5), `around --map` (writes into `captures/run5/`). Keep or delete with the leftovers; nothing depends on them.
- `one` is not a duplicate of `spot`: it holds an input for a number of frames and writes one raw picture. Keep.
- Parts of other tools: `lib`, `bot`, `bog`, `den`, `rockkey`.
- Sound by reading but untouched since 12-25 or 12-26 while the map moved, so only a run can tell whether they still say anything: `swamp` (overlaps `slice --from=swamp`), `room`, `fisher`, `camp`, `feel`, `hints`, `steer`, `touch`, `roam`, `strips`, `bogstrips`, `denstrips`, `moments`, `chase`, `models`, `eyes`, `heads`, `perf`, `shimmer`, `slide`. Twenty tools; one at a time this is about an hour.
- Tools that write into tracked files, to be run on purpose only: `atlas` / `npm run map` (`docs/survey`), `poses` (`src/game/poses.json`), `rock` (`public/assets/*.bin`), `loader` without `--check` (`src/ui/loading`), `check --accept` (`tools/trace.json`).
- What a visitor needs to know to run any of them: Google Chrome installed (`playwright-core` brings no browser), started from the repository's root, `trailer` needs `ffmpeg`.
- `docs/reviews/performance-tools/` and `code-quality-tools/` hold 19 more scripts of the reviews of 12-25. They parse; they are history and aim at the code of that day.

## 7. Traces and stored references

| Reference | In git? | State | Renewing takes |
|---|---|---|---|
| `tools/trace.json` | yes | **current**: recorded anew in 9a4beaa (12-29 13:30); three later commits changed rules, and `check` still passes on a07b353 | `check --accept`, only when a run meant to change how the game plays |
| `public/assets/rock.bin`, `warm.bin`, `wall.bin` | yes | current; `check` says they fit `rock.ts`, `warmrock.ts`, `face.ts` | `node tools/rock.mjs`, `--of=warm`, `--of=wall` |
| `src/ui/loading/*` | yes | current; `check` paints him anew and compares | `node tools/loader.mjs` |
| `src/game/poses.json` | yes | not checked by any tool I ran | `node tools/poses.mjs` after the fire, the wall or `SPOTS` moved |
| `tools/old-save.json` | yes | current on purpose: a version 3 save for `story` and `menu` | nothing |
| `docs/survey/map.jpg`, `map_overlay.jpg`, `map.json` | yes | of 12-28 20:03; three later commits moved things the overlay labels (signs, the geyser, the frog's seat) | `npm run map`, 5 s. See W19 first |
| `docs/stage.png` | yes | current: same view and planting as a capture of today, only the birds sit elsewhere | `node tools/spot.mjs` |
| `captures/exact/*`, 56 sets, 3.5 GB | **no** | **prove nothing any more**: the newest two are from 12-29 12:00, seven commits ago, and no document names a standing set | `node tools/exact.mjs <name>`, 31 pictures, about a minute |
| `captures/census/*.json` | no | outdated, from 12-26/27 | `node tools/census.mjs <name>` |
| `captures/<tag>/` for `compare` and `mount --cmp` | no | working material of closed runs | run the tool again |

The point to take from this: **no picture reference is in git.** Everything `exact` compares against lives on one laptop. That is fine as a way of working (record before, change, compare), as long as each clean-up run starts by recording its own "before".

## 8. The docs

| File | Verdict | Reason |
|---|---|---|
| `README.md` | outdated in places | M4, W21, W22; otherwise true to the code: the controls table matches `KEYS` in `src/core/input.ts`, "no sound yet" is true, the dev keys are right |
| `CLAUDE.md` | current, three small errors | "19 spots" (21), `MAP_PLAN.md` as the live plan, "no words anywhere". Its rule about the reference pictures was broken by 9e8438c. Michael's to change |
| `LICENSE` | current | MIT, code only |
| `LICENSE-ARTWORK.md` | current, one dead entry | names `captures/` |
| `docs/DESIGN.md` | current | every file and name in it resolves; one stale phrase at line 113 |
| `docs/ART_BIBLE.md` | current | names resolve; the look itself was not compared with the game |
| `docs/AUDIO_EVENTS.md` | current | its 43 events equal the 43 keys in `src/core/events.ts` |
| `docs/PROGRESS.md` | outdated in its state lines | W17; the tools table is right but for `loader` |
| `docs/concept/BACKLOG.md` | outdated | W18 |
| `docs/BRIEF.md` | history, not marked | the original brief |
| `docs/QUEST_CHAIN.md`, `QUEST_CHAIN_REVIEW.md` | history, not marked | of 12-26, with options still "open" that `DESIGN.md` has settled |
| `docs/MAP_SURVEY.md` | history, not marked | the survey of 12-26; W19 |
| `docs/MAP_PLAN.md` | history, not marked | all runs done |
| `docs/PLAYTEST_PLAN.md`, `FINDINGS_PLAN.md`, `HISTORY.md` | history, marked | |
| `docs/reviews/*.md` and their tools | history, not marked | of 12-25, commit 37d38ab; they name `slice.ts`, which is gone |
| `docs/survey/01..11_*.jpg` | history | the survey's pictures, all linked |
| `docs/survey/*_before_after.jpg`, `map_plan.jpg`, `plan_forest_try.jpg`, `rock_leftovers.jpg` | history | linked from `MAP_PLAN.md`, but for `rock_leftovers.jpg` |
| `docs/survey/run5b_two_faces.jpg` | history, orphan | linked from nowhere; belongs to run 5b in `MAP_PLAN.md` |
| `docs/concept/hero.png` | current | the drawing the hero was made from |
| `docs/concept/map-sketch.jpg` | history, orphan | linked from nowhere; M1 |

`NEXT.md` is gone since 48a4def; the two mentions left are in `HISTORY.md` and correct there. No link in the README is broken.

**What a README for visitors still lacks**

| Head | Has | Lacks |
|---|---|---|
| What the game is | two good opening sentences, a list of what works | the story in one line (he can't sleep because the camp drums: it is in `CLAUDE.md`, not here); how long it takes to play; that it is a finished proof of concept, not "in development"; that the menu is in English |
| The link to play | prominent, line 10 | what it was tested on: desktop Chrome on one M4. The iPad needs a keyboard, a gamepad cannot start it |
| How to run it | `npm ci`, `npm run dev`, the port, the build | the Node version (`engines`: `^22.18.0 \|\| >=23.6.0`); that the tools need Chrome installed; that the Blender scripts need Blender |
| How it was made | the stack, the two rendering ideas, a folder table | everything about how: the game's own credits say "Development: Claude Opus", "Planning & Review: Claude Fable, Claude Opus", "Concept Art: Gemini", testers "and many Claudes who had never seen it before", and the README says none of it, only a badge. The record is the most unusual thing in the repository: the brief, the working rules (`CLAUDE.md`), survey then plan then runs with "done when" and deviations, reviews by fresh reviewers and their triage, 73 measuring and playing tools, 260 commits in six days. A short section with links in reading order is what is missing |
| Pictures | one, the nest | the camp, the swamp, the hall with its paintings, the warm ground, the map; the concept drawing beside the game's hero. In the repository already: `docs/concept/hero.png`, `docs/survey/rock_before_after.jpg`, `docs/survey/map_plan.jpg` and `map.jpg`. A camp, a swamp and a hall picture would have to be made (`spot`); no trailer film is stored anywhere |

**The badges** in `README.md` are Michael's own edit, committed as they were at his word (1e30fe1). Three notes: all three have the alt text "LOC", and two of them are a COCOMO cost and effort estimate, which reads oddly beside a game made in six days with an agent unless that is the point; the Claude badge links to `#`; the counting service presumably counts the default branch, which is the one clearing until the merge.

**Two things a visitor will ask about the concept drawing:** `docs/concept/hero.png` carries a manifest readable by anyone ("Created by Google Generative AI"), the credits say "Concept Art: Gemini", and `LICENSE-ARTWORK.md` reserves all rights in "the concept drawing". One sentence in the README on how the drawing was made answers it; what can be reserved is not mine to judge.

## 9. The captures

`captures/` holds 5,168 files in 175 folders, 11.8 GB. **None of it is in git** (`.gitignore`; `git ls-files captures` is empty on `dev`), so the sentence "leftovers can be deleted, they remain in git" does not hold here: a deleted capture is gone. Tool pictures can be made again from an old commit; Michael's own screenshots cannot. `origin/main` still tracks 22 capture pictures of 12-24 (81 MB, `captures/final/*` and `spike_A_vs_B.png`), which stay in the public history after the merge; the two of them that were looked at show only the game.

About 950 of the 5,061 pictures were looked at (19%), most as thumbnails on contact sheets; all 5,061 were measured, because hand screenshots give themselves away by odd sizes. The per-file inventory was in the scratch folder and went with the crash; the sorting below is by folder and family and can be carried out from this list.

### Flags: pictures that show more than the game

| Picture | What is visible |
|---|---|
| `captures/playtest3/11.png` (2409x1512) | the top of a Safari window: sidebar and navigation buttons, two extension icons, the address field reading "localhost", and the favourites bar with four site names. No profile picture, no account name, no desktop |
| `captures/tmp/u/11.png` | the same picture reduced |
| `captures/playtest3/refs/` (4 pictures) | other people's work with stock-site watermarks and credits. Not in git |
| `captures/tmp/stone.txt`, `ab.sh`, `ab2.sh` | text files containing the path `/Users/michael` |
| the credits pages (`cred_*.png`, `end_2_credits.png`) | the names from the credits, as in the game |
| the trailer's end card in `captures/trailer/` | a site address; the reader took it for `dinosaurs.cmncm.ch`, the README says `dinosaurs.omnom.ch`. Check it before any trailer picture is used |

**No tracked picture shows more than the game:** all 22 pictures in `docs/` were looked at one by one (the 11 survey strips, the maps, the plan, the before-and-after sheets, `stage.png`, `hero.png`), plus the map sketch from git. No browser frame, desktop, dock, cursor or file path; no camera, place or author in their metadata. The other 20 pictures of `playtest3/` are cut to the game. Developer overlays (the marker's box, the gray tool's buttons, coordinate lines under sheet cells) appear in some captures and are fine.

### Keep

| Path | Size | Why |
|---|---|---|
| `docs/survey/` (tracked) | 16 MB | already the record |
| `captures/playtest3/2..23.png` (21 files) | 39 MB | Michael's own pictures of faults; cannot be made again. Local only. They can go once `places_final_a/b.jpg` are moved, which show all 21 beside the repaired state |
| `captures/soak.json` | 1 kB | the soak of 12-28; today's 15-minute soak in chapter 4 replaces it, so it can go too |

### Move to `docs/survey`

Seventeen pictures, 74 MB as they are, which is too much for git; re-encoded as JPEG like the sheets already there about 25 MB (the one pair that exists in both forms shrinks to 0.29). Rows 1 to 10 are the ones with a decision named in the docs: about 19 MB as JPEG.

| # | Path | Shows | Decision |
|---|---|---|---|
| 1 | `spike_A_vs_B.png` | the first look test: A black ink, B watercolour | 12-24; B is the game |
| 2 | `rock/choice.png` | cave front: today / A beds / B sinter / C blocks | run "rock": the layered beds |
| 3 | `rock/fall_sheet.png` | the waterfall before and now, whole, dusk, night | run "rock" |
| 4 | `warm_step1.png` | warm ground: before / A hollow / B shore | run "rock", the terrace pools |
| 5 | `run5b/ridge_from_road.png` | the face by the road: before / ledges / slabs / blocks | run 5b: "neither" |
| 6 | `run5b/run5b_before_after.png` | run 5b before and after | run 5b, second try |
| 7 | `nest6_choice.png` | nest clearing: before / a / b / c | run 6: look B |
| 8 | `choice/egg.png` | the egg in four colourings | findings C: ochre with dark bands |
| 9 | `choice/outline.png` | the first chalk outline in the hall, four ways | findings C: none of the three |
| 10 | `places_final_a.jpg`, `places_final_b.jpg` | each of Michael's 21 pictures beside the same place after the fixes | playtest 3 |
| 11 | `menu/sheet.png` | loading page and menu in three kinds | 12-28; A is the game; no document names the choice |
| 12 | `models_ba.jpg` | the big animals and the wig, before and now | playtest 3 |
| 13 | `pt3_cmp.jpg`, `pt3_cmp2.jpg` | all bookmarks before and now | playtest 3 |
| 14 | `run2_sheet_a.jpg`, `run2_sheet_b.jpg` | the 21 places before and after run 2 | run 2 |

Already in `docs/survey`, so not to be moved again: `h_final.png` (it is `run5b_two_faces.jpg`), the map pairs of runs 3 and 5. A further 73 comparison pictures exist (320 MB as they are): the single views behind the rows above, the high-ground and warm-ground sheets, the menu variants, the reviewers' pictures, before-and-after pairs of single fixes. I would not move them. The one exception to consider is `walk/sheet_*.jpg` (nine sheets, 5 MB): they are the on-foot half of the survey of 12-26 and of survey kind.

### Delete

About 5,125 files, 11.7 GB.

| Path | Size | What |
|---|---|---|
| `exact/` (56 sets) | 3.5 GB | bookmark pictures before and after past changes; none matches today's code |
| 70 bookmark sets: `base*`, `before6`, `r0`..`r11`, `s*`, `f1`..`f6`, `v*`, `final*`, `caves1`, `pt3_*`, `qc_*`, `bog*`, `den*`, `fin*`, `review*`, `spike*`, `nest_*`, `e1`, `wig1` | 3.6 GB | frames, strips and sheets of working rounds |
| `slice`, `slice_wig`, `swamp` | 0.6 GB | a picture per step of test playthroughs |
| `rc_*`, `rj_*`, `rl_*`, `rm_after`, `loose_*`, `rock_v0`, `warm_*`, `reel*`, `base_bath` | 0.6 GB | mountain and warm ground, try by try |
| `h*`, `high1`, `k*`, `p1*`, `p2*`, `q*` | 0.6 GB | high ground, try by try |
| `rock/` but for rows 2 and 3 | 0.4 GB | 48 folders of tries |
| `trailer/` | 0.3 GB | shot studies and single frames; no film |
| `run5/`, `run5b/` but for rows 5 and 6 | 0.4 GB | views, logs, three scripts |
| `tmp/` | 0.2 GB | pictures, 23 logs, scripts, reduced copies of `playtest3` |
| `menu/` but for row 11 | 0.1 GB | a mock page with two fonts of other people (their licence beside them) and its screenshots |
| `i*`, `f*c`, `p8`; `start`, `pages1`, `pages2`, `run4`, `run7`, `m`; `walk`; `map*`, `r3*`, `page_*`, `places1`, `run2_*`; `peer` (with three short films); `census` | 0.4 GB | cases, loading and menu sheets, old walks and maps, frames of films, old plant counts |
| `playtest3/refs/` | 2 MB | other people's pictures |
| `private/tmp/.../bare.png.png`, empty `rock_close/`, empty `exact/captures/`, `.DS_Store` | 5 MB | strays; the first is a sheet written to a wrong path |
| about 265 loose files not in the move list | 0.95 GB | sheets and frames of single questions (`bath*`, `dusk*`, `morn*`, `fly*`, `tree*`, `cmp*`, `sw*`, `slits*`, `gs*`, `st*`, `try*`, ...), and tool outputs that are rewritten on the next run (`loader.png`, `prod.png`, `ring.png`, `play_end.png`) |

`docs/PROGRESS.md:115` points to `captures/loader.png`; the line should go with it.

## 10. Proposed order of clean-up runs

**State on 2026-12-29:** runs 0 to 2 and 4 to 11 are done, but for what is listed here; line numbers and names in this report are those from before. Open:
- **Run 3:** the pictures are in [docs/survey](survey/README.md). Deleting the rest of `captures/` waits for Michael's word.
- **Run 7:** W5 is confirmed by playing: he lies awake to seven beats of a drum nobody is at, by day and in the evening, and the camp stays away. How he sleeps and the camp comes back is Michael's choice; nothing is built.
- **Run 8:** the README for visitors (W24) is a draft Michael has.
- **Run 9:** the third item of W30, the crest curve in `mountain.ts` and `rock.ts`, is left. Touching `rock.ts` means making `rock.bin` again, and that gives other data today even from untouched code: the stored file is from 2026-12-27, what counts as visible depends on the ground, and the ground has changed since. The key does not cover that. Tried on a copy: 7 of the 31 reference pictures change, at most 0.11% of a picture clearly.
- **Run 11:** the warm ground begins at x 49 for the camera and at 50 for the ink (`WARM_SIDE` in `lines.ts`). Which is meant is Michael's to say.

One kind of change per run, one game window at a time. Before the first run that touches `src/`: `node tools/exact.mjs base` on the untouched code, so that there is a "before" to compare with.

| # | Run | Contains | Safety net |
|---|---|---|---|
| 0 | **History** (decided: rewrite) | M1: rewrite `dev`, sign, force-push, `.gitignore` line. Needs Michael's go and his key | `git log --all -- docs/concept` shows none of the four; `git diff` of the tree before and after is empty but for them |
| 1 | **Two bugs before publishing** | M2 (loading page), M3 (ending saved); see M3 in the game first | `check` with the trace unchanged, `story`, `prod` with a blocked request added, then the whole `slice`; a save taken during the credits loads as finished |
| 2 | **Front page and notice** | M4, M5, W21, W22, the status line | read the README against `src/core/input.ts`; search the new build for the notice |
| | *Merge and publish here; check `/assets/hero.glb.gz` on the preview first* | | |
| 3 | **Captures** | move the chosen pictures as JPEG, delete the rest | none, and none wanted: Michael needs no copy. Look at each moved picture once more for a browser frame before it enters git |
| 4 | **Leftover tools** | W13 with `high` and `mount`, W14, W15, W16 (drop the seven aliases) | `node --check` on all tools, `check`, `story`, `grep` for the deleted names in docs and scripts |
| 5 | **Dead code in `src/`** | W8 to W12 | type check, `check` with the trace unchanged (no `--accept`), `exact --cmp` to the pixel, `reach`; `gray.html` opened once by hand |
| 6 | **What ships** | W6, then W7 as its own commit | `prod`, the search of the bundle from chapter 5, the download measured again, `check` (rock files) |
| 7 | **Smaller bugs** | W1, W2, W3, W4; W5 as its own small piece of story (he sleeps, the camp and the drumming come back soon after) | each seen in the game first and gone afterwards; `story`, `check`. W1 and W2 change how the game plays in a corner: if the trace differs, say so and record it anew on purpose |
| 8 | **Docs** | W17 to W20, W23, W24 | every link and file name checked against `git ls-files`; `CLAUDE.md` changes are Michael's |
| 9 | **Twice the same** | W30 | `exact --cmp` to the pixel, `census` identical, `check` (the rock key) |
| 10 | **Names** | W25 to W28 | type check, `check`, `story`, `exact --cmp` |
| 11 | **Where the places stand** | W29, the full way | `check`, `reach`, `exact --cmp` on the hall, the outlook and the gate, and the whole `slice` |

## 11. Dropped after the fresh check

- "`fisher`'s argument does nothing": wrong. The tool puts `dd=` into the address and reads it back itself.
- "The two border tests pass silently when their patch fails": wrong. Both throw (`around.mjs:9`, `ring.mjs:19`).
- "`one` duplicates `spot`": wrong, see chapter 6.
- "`npm run map` should not write into `docs/survey`": the default is the practice the commits show; the fault is in two documents (W19).
- "`HISTORY.md` is wrong about the soak": it is a dated report.
- "A value import of `main.ts` would start the game twice": it would not.

## 12. What I did not look at

- **The playthrough's variants.** The whole `slice` ran once and completed on a07b353. `--bare` (the bread without the wig) and `--stop` (reloading twice on the way) were not run.
- **Some bug candidates in the running game.** Reproduced in a browser: M2 (built copy), M3, the gamepad in M4, W1, W3, W4. Reproduced in Node only: W2. By reading only: W5 and the three in "leave as is" (plant fading, screen sharpness, key hints on AZERTY). By the rule of this review those four do not count yet. The ending in M3 was started through `dbg`, not played up to.
- **Any machine but this one.** No iPad, no Safari, no Firefox, no Linux, no real gamepad, no screen faster than 60 Hz, no touchpad gesture. Whether the shaders compile on Safari and whether the multisampled target works on iOS can only be seen there.
- **The live host with the new build.** Whether Azure serves `.glb.gz` is unknown until a preview exists.
- **Twenty older tools** were not run (chapter 6).
- **The reference pictures** were not opened, by instruction; whose work they are is unknown to me beyond the one metadata line quoted in M1.
- **Captures:** 81% of the pictures were classified by size, name and sample, not by looking. `exact/` (56 of 1,631 seen), `slice/` (2 of 254), `slice_wig/` (2 of 202), `peer/` and `walk/` by sample. The three short films were not watched. Of the 22 capture pictures on `origin/main`, two were looked at.
- **Code not read by the bug hunts:** `src/game/props.ts`, `puppet.ts`, `cast.ts`, `portrait.ts`, `mural.ts`, `gaze.ts`; most of `src/world/*`, `render/materials.ts` and `glsl.ts` only by search; `src/hero/run.ts`, `gaits.ts`, `ui/hand.ts`, `ui/icons.ts` only by search; parts of `caveman.ts`, `caves.ts`, `swamp.ts`, `camera.ts`.
- **Dead things no static tool sees:** table entries nobody looks up (species never sown, icons never drawn, events never heard), unused uniforms and branches in the shaders, dead code inside the tools, members of the `dbg` handle that no tool calls (`dbg.seed`, `dbg.view` and `?kitten` are used by none).
- **Inside the models:** the `.glb` and `.blend` files were searched for personal strings only; the Blender scripts were not run.
- **The look.** Nothing here judges how the game looks.
- **Legal questions** (M5, the concept drawing, the reference pictures) are flagged, not judged.

## Michael's decisions (2026-12-29, after reading the report)

1. **M1, the reference pictures:** rewrite `dev` and force-push; nobody has seriously used the repository yet.
2. **W5, sleeping after the camp has run off:** he may sleep, but the camp and the drumming are restored soon after.
3. **W12, `inside` in `Walker.go`:** nobody knows what it was for; the game is right as it is, so it can go.
4. **Captures:** no copy needed. Salvage to `docs/survey` what is worth it, delete the rest.
5. **Gamepad:** correct the README; the menu stays as it is, there is no easy way to test a pad now.
6. **Open proofs:** done after the reboot, see chapters 2 and 6.

Second round, the same day:

7. **The map sketch** (`docs/concept/map-sketch.jpg`) stays. Run 0 takes out only the four reference pictures; the sketch has to be put back into the working folder (`git checkout -- docs/concept/map-sketch.jpg`), and it wants a link from `MAP_PLAN.md` in the docs run.
8. **Old commits on GitHub after the forced push:** Michael lives with them being reachable by hash until GitHub collects them.
9. **The README's status line** ("in development") is Michael's; leave it.
10. **Captures:** all seventeen pictures of the move list and the nine walk sheets go to `docs/survey` as JPEG. Michael's 21 screenshots in `captures/playtest3/` can go with the rest.
11. **W1:** mend the fish only. The loaf coming back in the morning stays as it is.
12. **W29:** the full way. Move the data into the data files, no value altered.
13. **W14:** `tools/story.mjs:257` goes. It was meant to cancel the making of a warning sign after a catch, so that granny is tested in a quiet camp; it has done nothing since the tools got a view of the story instead of the story itself, and `story` passes without it.
14. **W16:** the seven old npm scripts go; `dev`, `build`, `typecheck`, `map` and `walk` stay.
15. **The one-off tools** `high` and `mount` are deleted with the six leftovers.
16. **The concept drawing:** one sentence in the README on how it was made.
17. **`CLAUDE.md`** holds invariants only, no temporary rules. Changed on 2026-12-29 at Michael's word: one game window at a time, 21 spots, words only in the menu, and the row for `MAP_PLAN.md` is gone. The handover's paragraph on two windows is thereby settled.

## Handover: what the next session needs to know

**State of the branch.** `dev` is ahead of `origin/dev` by everything from ce28efc on, all signed, none pushed: this report and its updates, and 1e30fe1 with Michael's badges in the README (`git log origin/dev..dev`). In the working folder the five files of M1 show as deleted and unstaged, because Michael moved them out by hand. Do not stage those deletions with `git add -A` or `git commit -a`; run 0 deals with them. Commit by path.

**One game window at a time.** `CLAUDE.md` still says "at most two". Two took the laptop down on 2026-12-29 (a visible `slice` and a helper running headless Chrome tests). A helper that tests in a browser counts as a window. A reboot empties the session's scratch folder, so results that matter belong in the conversation or the repository before a long browser run starts. Changing the line in `CLAUDE.md` is Michael's.

**Run tools without touching `captures/`.** The tools write `captures/...` relative to where they are started. Started from a scratch folder (`cd <scratch> && node /path/to/repo/tools/slice.mjs`) they leave the repository's captures alone. That is how every run in this review was made.

**Run 0 in concrete terms.**
- Paths to take out of history: `docs/concept/bath-reference`, `docs/concept/burnt-tree-reference.png`, `docs/concept/volcano-mountain-reference.avif`, `docs/concept/volcano-reference.png`. All four came in with 9e8438c; `git log --all --diff-filter=A --name-only -- docs/concept` shows it.
- `docs/concept/map-sketch.jpg` (6a89dc4) is the project's own and can go with a normal deleting commit, or stay.
- After the rewrite: every commit from 9e8438c on has a new hash and needs Michael's SSH signature (if the key is locked, ask him to run `ssh-add`); add `docs/concept/*-reference*` to `.gitignore`; check that the tree is identical but for the four files (`git diff <old tip> <new tip> --stat`); Michael pushes with force himself.
- `main` does not contain them, so it needs nothing. Merge `dev` into `main` only after this.

**Recipes that are not written out above.**
- *M2, the stuck loading page:* build (`npx vite build --outDir <scratch>/dist`), serve it (`npx vite preview --outDir <scratch>/dist --port 5390`, reachable as `localhost`, not `127.0.0.1`), and in Playwright before `goto('/')`: `page.route('**/assets/hero.glb.gz', r => r.fulfill({ status: 404 }))`. After 30 s read `!!document.querySelector('[aria-valuenow]')` and `loading.share`. Faulty: overlay there, share 0.913. Do not use `?new`, `?skip` or `?play`, which hide it.
- *W2, the rope:* `http://localhost:5173/?play`, then in the console `const s = dbg.game.session, d = s.thing('drum'); s.S.jungle.empty = true; dbg.teleport(d.p.x + 3, d.p.z, -Math.PI / 2); addEventListener('keydown', (e) => e.code === 'KeyF' && setTimeout(() => (s.S.jungle.rope = false), 600), { once: true })`. Press F once with the neck level. Faulty: he walks off with the drum. Right: it stays on the leaning totem until the neck goes up. This recipe has not been tried.
- *W5, the nap:* `?play`, then `const s = dbg.game.session; s.S.jungle.rope = false; s.S.jungle.empty = true; dbg.teleport(0, 0.5)` and press F. Today, by reading: wide eyes, seven jolts, rings from the camp. Not tried.
- *W3, storage refused:* an init script `Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError') } })`, then open `/`.
- *W4, the lost context:* `const x = dbg.game.r.getContext().getExtension('WEBGL_lose_context'); x.loseContext()`, hold W, then `x.restoreContext()`.
- *The gamepad:* replace `navigator.getGamepads` in an init script by a function returning one pad with 17 buttons and 4 axes; `dbg.game.session.front.title` says whether the title is still up.
- *Loading time and download:* three cold loads of the built copy in a fresh Chrome each, the time from `goto('/?new')` until `[aria-valuenow]` is gone, bytes from the CDP events `Network.loadingFinished` (`encodedDataLength`). For the slow line: `Network.emulateNetworkConditions` with 40 ms latency and 10 Mbit down. For memory: `URL=http://localhost:5390/ node tools/soak.mjs 15` from a scratch folder that has a `captures/` folder.
- *Searching the bundle (chapter 5):* count `dbg`, `BOOKMARKS`, `Digit2`, `KeyM`, `OrbitControls`, `license` in the built `assets/index-*.js`, and list the switches with `grep -o 'has(`[a-z]*`)'` and `get(`.

**Captures.** The per-file inventory is gone, so the run that sorts them lists the folder anew. The families and names in chapter 9 are enough to carry it out. Three things to do by eye in that run: look once more at every picture that enters git; check the address on the trailer's end card; and remember that `captures/playtest3/11.png` has the Safari bar, while `places_final_a.jpg` shows the same picture with the bar cut off.

**Things noticed that belong to no finding.**
- `dist/` in the repository's folder is ignored and older than the code; rebuild before using it with `tools/prod.mjs`.
- `tools/prod.mjs` serves `dist/` only; it has no case for a failed request yet (run 1 should add one).
- The live host answers 404 for `/assets/hero.glb.gz` and `/assets/rock.bin` today, which is expected: `main` is the build of 12-24.
- `docs/PROGRESS.md` "Good to know" still says "one tool at a time, or two".
