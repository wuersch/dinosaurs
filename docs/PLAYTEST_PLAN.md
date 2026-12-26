# Plan after the user's playtest of the quest chain

**Carried out on 2026-12-26, on what is now branch `dev`.** What was built differently is at the end; "today" and "now" in the text mean the state before.

Written 2026-12-26 on commit e9aed56. Every finding was checked in the code and in the running game. Coordinates are world x, z; north is -z, the viewer stands south.

The user's pictures are in `captures/playtest3/<number>.png`, the model references in `captures/playtest3/refs/`. Both are local only (git ignores them). The references are other people's work: look at them, never copy or commit them.

## Decisions
**From the user**
- Too much guidance: the signs always say exactly what to do and that kills the exploration. Full guidance may live on as an easy mode for young children.
- Interact on F, camera on Q and E, right mouse button and dragging turns the camera.
- Sneaking on C only. Space and Esc open the game menu.
- The armoured one must not wait for the egg: he has just been freed from the children.
- One fire in the hall, and a smaller hall.
- No geysers before the caves. A small stream with a pebbled bed, from a waterfall on the cave mountain to the swamp. Not a river.
- Armoured one bulkier, crocodile new (see Models). Own interpretation, own art direction.
- Once the frog has lured him away, the guard stays at the side **for good**. The gate is open from then on, in and out.
- **The cat stays as it is for now.** The user is not convinced by any change yet and wants to play it first.

**Proposed by Claude and not objected to; easy to turn round**
- Normal mode has no margin pointer at all. It exists only in easy mode.
- The rear exit of the camp goes: with the guard gone for good nobody can be shut in (phase 3).
- The wig becomes a part of the hero's model instead of a second hero (phase 5).
- Neck keys move from R/F to T/G.

## Rules for all phases
- No words in the game. Mauve only for the hero. Nobody hunts in the caves, no new stealth spaces. Prefer what is there to new mechanics.
- One commit per working state, on `dev`, not pushed while the plan was being carried out. The new models each on their own commit, so that before and after can be compared.
- The dev server on 5173 may be the user's: use it if it runs, never stop it. Vite allows one per project. At most two game windows at once, frame times alone.
- Before the first change: `node tools/shots.mjs pt3_base`, and `node tools/check.mjs`. Rules changed on purpose: look at the differences, then `check --accept`.
- Bookmark names stay. Old saves (version 7) must load; raise `VERSION` in `save.ts` only if a field changes its meaning.

---

## Phase 1: controls
Files: `src/core/input.ts`, `src/ui/icons.ts`, `src/ui/page.ts` (`help`), every `'keyE'` in `src/game`, `tools/`, README, DESIGN.

| Now | New |
|---|---|
| E, Enter, left click = mouth | **F**, Enter, left click |
| Q / T camera | **Q / E** |
| R / F neck up / down | **T / G** |
| Space, C, left Ctrl sneak | **C only** |
| Esc = menu | **Space or Esc**, the same key closes it |
| Right button does nothing | **Hold right and drag = camera** |

- While the right button is held the neck keeps its position (`aim` must not follow the pointer), and it must not jump when the button is let go: carry on from where the neck was. `contextmenu` is already suppressed. Letting go outside the window and `blur` must end the drag.
- Feed the drag into `camX` or straight into `Rig.yawT`; the limit of ±0.65 rad stays for now.
- Every `keySpace` prompt that teaches sneaking becomes `keyC` (`jungle.ts`, `swamp.ts`, help sheet), and the tools that sneak with Space or Ctrl press C. Space must not repeat while held, must not scroll the page, and must not open the menu during a scene in which Esc does not either. It also helps on iPad keyboards without Esc.
- Without Ctrl the known trap on Linux is gone (Ctrl+W closes the tab): take it out of PROGRESS.
- Make the key for the mouth one constant for the icon and one for the tools: `tools/bot.mjs` has the default `'e'`, and `cheat`, `slice`, `swamp`, `room`, `soak`, `touch`, `play` (`KeyE`), `denstrips` (`KeyE`) send it themselves.

**Done when:** `steer`, `touch`, `hints` pass; Space opens and closes the menu and never sneaks, Ctrl does nothing; a script shows that dragging right turns the camera and leaves the neck alone; no `keyE` prompt is left except on the help sheet for the camera.

## Phase 2: guidance, normal and easy
Files: `jungle.ts` (`where`, `plan`, `draw`, `hint`, `think` calls), `swamp.ts` (`page.point` near the end of `marks`, `think`), `caves.ts` (`marks`, `plan`, `hint`), `session.ts` (`teach`, idle thought after 9 s), `page.ts` (`help`).

Today four layers talk at once: bubbles over people, his thoughts, the margin pointer, key prompts.

| Layer | Normal (default) | Easy |
|---|---|---|
| Margin pointer (`page.point`) | never | as today |
| His thoughts | only feelings and what has just happened (tired, drum keeps me awake, too heavy). Never a recipe | as today |
| Bubbles over people | one thing: what this person wants or feels (guard: a frog and a heart; hungry one: bread; mother: three children). No arrows, no "bring this there" | as today |
| Key prompts | until used twice, then only when the thing is new. Range as in phase 4 | always |
| Shadow pictures | outline on the wall, brush filling up. No "turn", "up", "ring on the floor" unless he has stood there for 20 s | as today |
| Sounds at the margin (`page.ring`) | stay: they are the world, not a sign | stay |

- One switch on the menu (Space or Esc), a picture and a key (H), remembered in `localStorage` like the steering, not in the save.
- One place decides, for example `Session.easy` and a helper for bubbles that takes both versions. No scattered ifs.
- **Bug, made by the last fixes:** in the swamp `jungle.where()` and `swamp.marks()` both point at the same trap, with `trap` and `pup`. They lie on each other, and because `Page.way` sees a new icon in every frame both stay at their large size. Keep one.
- What the signs said, the world has to show: worn ground and footprints to where people go, the red hand on stones, smoke, the mural in the hall. The mural stays the one place that tells what the egg is for. Where a tester is lost, strengthen the place, not the signs.

**Done when:** a person who does not know the game gets through in normal mode. Test with a fresh subagent; list every place where it needed more than about 15 moves, and mend those places.

## Phase 3: camp, guard, bread
**The frog does nothing (pictures 5, 6).** Measured: put down at the guard's feet he moves 0 m, because `Caveman.charmed` stops 1.7 m from the frog; at 5 m he moves 3.6 m. The gate counts as free, but he still stands in it. After 22 s the frog vanishes (`++st.n > 9` in `swamp.frogs`) and comes back about 10 m away at `FROG_SEAT`. Beyond 14 m he does not hear it at all.
- A frog put down within his hearing sings once, then **hops away in visible hops** to a fixed place in the bushes about 9 m to the side of the gate. He goes after it, sits down beside it, and **stays there for good**, happy. The way through is clearly empty.
- The frog never vanishes in view and lives there with him from then on (`S.frog`, `FROG_SEAT`). Nobody has to fetch one a second time, also not for the visit with the friend.
- The gate stays open: after he has been thrown out, after loading, by day and night. Saves with `frog: true` start with the guard at the side. `gatekeep` puts `bar` away for good, and the script and `where()` no longer send anybody for a second frog.
- A light in the dark or a loud knock still draws him only for a while; only the frog settles it. Until then the wig does not get him past the guard.
- When the camp runs after the friend (`rout`), he stays with his frog.
- He does not raise the alarm from there, as now (`sus` stays 0).

**Rear exit (picture 15: he walks through the stones).** It was there because the guard would have shut him in with the bread. With the guard gone for good it has no purpose, and a playtester spent 45 moves trying to climb it.
- Remove the step: `STEP`, the ridges in `furnish`, the block in `hero.ts` (`pastLedge`, `below`), the leg to `LEDGE` in `where()`. Close the back of the hollow with `CRAGS`, so that it looks shut from both sides.
- One case is left: whoever got in while a light or a knock held him, and wants out when he is back at his post. From inside he lets everybody out: `bar` is away while the hero is in the camp and comes back only when he is outside and more than 4 m off.
- The way from the bread to the caves gets shorter (194 m by the step, about 130 m by the gate).
- The path `BACK` from the glade then ends at rock. Let it end in a small overgrown clearing: the place for the mushroom ring (phase 6).

**The bread (pictures 14, 15).** Holding the key for 0.6 s eats it, with no prompt; new bread stands in the kitchen after 19 s, and the chain falls back to the frog.
- The bread cannot be eaten: he sniffs at it, his belly rumbles, he sighs. The child does not get it either (`dropped`). `bake` stays as a safety net, and it comes back when he is caught.

**Done when:** a scripted frog test at 1.7, 5, 10 and 13 m clears the gate every time, for good, also after being thrown out and after loading, and nothing vanishes in view; `cheat` proves that before the frog no way leads in, and that the drum still needs the friend; `reach` and `story` pass; holding the key never loses the bread.

## Phase 4: putting down needs the neck
Files: `session.ts` (`letGo`, `teach`), `wants` in `jungle.ts` and `caves.ts`, `hint(... 'mouth')`.

Today only picking up asks for the neck. The melon goes to the rug with the neck straight up (`wants` checks 5.2 m and nothing else), and the prompt shows from there.
- Low (rug, ground, rock nest, home nest): the head has to be near the ground and within about 1.6 m of the place. In somebody's hands: level with them, within 1.8 m.
- In range but wrong height: the small "neck down" prompt, only until it has been done once. The key only when it will work.
- Dropping something anywhere stays possible at any height, it falls.
- Same tolerance as picking up, so that a finger on the iPad manages it.

**Done when:** with the neck up nothing can be given; `slice`, `swamp`, `touch` pass with the bots lowering the neck.

## Phase 5: the wig
Found: the model sits well as long as it is straight. It tips by 0.72 rad (41°) through `slip` whenever he holds something from the camp, runs, or has his neck up (`slipWhy`), even 49 m from the camp. Then the beard cuts through his face and the bone stands up like a horn.

The user's idea: a second hero with the wig on, swapped for the first. It would work and not flicker, if both are loaded and share the pose. But there would be two heroes to keep alike and to load. **Same effect, less of it:** model wig and beard in `blender/build_hero.py` round his real head, as a mesh of their own in `hero.glb` on the same skeleton, with one more bone `wig` under `head`. Putting it on makes that mesh visible.
- Beard follows the jaw, does not cover the mouth where things are held, and stays clear of the eyes from all sides.
- Slip at most 0.2 rad, through the bone `wig`, only when somebody who could see through it is within about 15 m. In the clearing it sits straight.
- `props.ts` keeps `hat` for stand, rug and ground. Both must look like the same thing.
- It must be in the shadow on the cave wall and in the outline pass, and compile before it is first seen.

**Done when:** `heads` with the wig, 16 views, neck up, level and down, with and without bread: nothing cuts through his face, eyes always free. No hitch when it is put on.

## Phase 6: jungle, placing things
| Finding | Where | Do |
|---|---|---|
| Mushroom ring on the path (2) | `clearing.ts`, 11 mushrooms round (-17, 7.2), on the west trail | Move to the end of the old back path, or another small clearing beside a way. Visible from the way, no explanation, no star, no prompt. The user likes that it is a mystery |
| Bush on the path (4) | Hiding place `{ x: -5, z: -10.4 }` in `layout.ts`, on the lane to the camp | To the edge of the lane. The man at lunch (-9.4, -11) must still be reachable from it unseen |
| Signs hidden (7) | `SIGNS` in `layout.ts`, behind ferns and broadleaf | Onto the open ground to the right of the way, all four visible at once from where he lands after being thrown out (-12.6, -18.6). Thin what grows in front |
| Too many plants before the camp (7) | `wilds`, z -18 to -30 | Lower and fewer on the viewer's side. The gate readable from 12 m |
| Stones look random (8) | `pebble` in `clearing.ts` and `dressing.ts` | Groups of a big one and small ones, at bends of the way, against rocks and trunks, at water. None in the middle of open ground |
| Granny's corner bland (9) | `GRAN`, `RUG`, `stand`, `flame`, `pit` in `dressing.ts` | Fire in the middle as the heart of it. Round it: a small hide tent, a rack with a hide on it, a work bench with half a wig, wood. Wig stand clear of the fire against plain ground. She sits facing it, the rug in front of her. Keep the 5 m in front of the rug free to walk |

New plantings change the random numbers for everything after them: add at the end, or with an `Rng` of their own.

**Done when:** side by side with the user's pictures from the same places each point is gone, and `exact` or `shots` shows no change elsewhere.

## Phase 7: stream instead of geysers
Files: `stone.ts` (`SPRINGS`, `GEYSERS`, `rockHeight`, `STEPS`), `cavern.ts`, `clearing.ts` (steam), `caves.ts` (`steam`, `call`, `quiet` with the secret `bath`), `materials.ts` (`uSpring`), icons.

- Remove springs 0 and 1 and geysers 0 and 1 at the steps. Those at the outlook stay: there they announce the volcano. The code uses positions in the lists (`i < 2`, `heat`, `SPRINGS[0]`, `uBlow`): give them names.
- The secret `bath` moves to the first spring at the outlook, which then does not blow. Saves that have it keep it.
- **Waterfall** out of the cliff east of the mouth, about (33, -86), narrow, two or three steps, a little mist. It is the landmark of the place now. The sound at home (`call`) becomes water.
- **Stream**, 1.5 to 2.5 m wide, ankle deep: about (33, -84), (31, -76), (33, -62), (30, -48), (29, -40.5), (40, -34), into the swamp. It crosses the short way down and the way from the swamp, both at a **ford of flat stones**. In between it runs through forest where nobody can walk: only needs to look right from the two crossings.
- The ground there lies up to 1.9 m high, at the steps 0.4 and in the swamp 0. Cut a soft valley, falling all the way. Bed of pebbles, bigger stones at the edge, ferns and moss, less stone and more green towards the swamp.
- Water in the style of the pond: flat wash, a few white strokes that drift downstream. He splashes and leaves rings. The friend can cross.
- The steps themselves need something instead of the pools: boulders fallen from the cliff, the fire and the seat, open ground.

**Done when:** seen at the steps, at both fords and at the swamp's edge by day and at night; `reach` passes; frame time at the fords within budget.

## Phase 8: the hall
Files: `stone.ts` (`HALL`, `FIRES`, `MURAL`, `HERD`, `PLUG`, `ROOST`, `PRINTS`, `TOY`), `caves.ts` (`SPOTS`, `MATS`, `POKES`, `light`, `children`, `gate`, `press`), `poses.json`, `mural.ts`, `tools/den.mjs`.

- **One fire** in the middle instead of three (x 11, 20.5, 31). The poses use the first two only; the third does nothing.
- **Smaller:** today 47 x 19 m. About a third shorter, the armoured one at its east end within sight of the fire.
- All three outlines have to be thrown by the one fire: choose three places round it and measure them again with `Caves.outline()`. The finished pictures must not cover each other; painting them smaller or shifted on the wall is fine.
- **The children are seen.** Today the first one runs 25 m in 6 s behind him while he looks at the wall, and the mats lie at the bottom edge of the picture. Let each cross between him and the wall or beside the fire, in the light, hop once, and sit down on a mat that is in the frame while he does the next pose. The mats may not lie in the way of the shadow.
- **The armoured one** makes room as soon as the children sleep and he comes near, no key, no egg (`gate`, `press`, `hint`). He yawns, turns round once, lies down by the wall.
- That makes the outlook reachable without the egg. It has to be worth it and not a trap: the volcano, the empty warm nest with a hollow the shape of an egg, and light from the hall that shows the way back. An earlier tester lost 80 moves here: look at this place in the playtest.
- **Mushrooms (16, 17):** keep the kitten's toy. Remove `glow2` and `glow3` and those sown at the outlook and behind the armoured one; the ones under the bats stay, they light them. The frog lures at any hour, so the light for the guard is only a bonus with the toy. Check `story` and saves that hold a removed one.
- **Water drop (13):** the icon `sweat` over the hungry one at the mouth. Remove it. He holds his belly and it rumbles, visibly.
- **Volcano view (22):** `quiet` tilts the camera only while `bowl === 'none'`. Always at that place, except while he lies beside the egg.
- **Cat (18):** rules stay as they are. Only its places move with the hall. For the user to try: a dev flag that starts in the hall after the three pictures (the saves for that are in `tools/slice.mjs`). Known, for the talk afterwards: the kitten is won in 28 s without trying, because it hunts every moving shadow, and he had the star without understanding why.

**Done when:** `den`, `slice --from=caves`, `cheat --part=caves` pass (its case "past the armoured one after the story, without the egg" is now meant to be open); a strip shows a child arriving with him and the wall in the same picture.

## Phase 9: models
Read `docs/ART_BIBLE.md` first. Build in the scripts, export, keep `.blend`. Keep the names of rigs and bones, `puppet.ts` moves them. Look at each from the game camera, at its place, by day or in cave light, next to the hero. About the triangles of today.

### Armoured one (`blender/build_caves.py`, rig `Anky`)
Today flat: a low dome with small scallops, no neck and no legs to speak of. Lying in the dark he reads as a rock.
- From the references: **mass**. A high, steep back, about as high as the hero's shoulder; broad chest; forelegs like barrels with thick blunt toenails; a thick neck and a small, grumpy, beaked head carried low, small eyes under a heavy brow. One is a big fantasy turtle: large overlapping plates standing up in rows and a thick rolled rim round the shell. The other a high-backed ankylosaur: banded plates, big blunt cones in rows, smaller to the tail.
- Ours: few, large, uneven plates that read in ink at 20 m; four or five rows of blunt cones with paler tips; a rolled edge; a tail club. Stone grey and ochre washes, no blue skin, no mauve.
- Three poses have to work: awake with the children at him, shuffling with a turn, asleep with the head on the ground. He is kind and dead tired.
- He fills the passage (`PLUG`, radius 2.5) and must fit through his turn to `BED`.

### Crocodile mother (`blender/build_swamp.py`, rig `Croc`)
Today a frog in disguise: ball eyes on top, a throat that swells to double size when she calls, a water lily like a crown. Leftovers of the toad.
- From the references: a **long heavy muzzle** with a bulb and two big nostrils at the end; a huge jaw with jowls and a curled corner of the mouth; crooked single teeth over the lip; eyes half shut under thick brows, set into the head, not on it; a pale banded belly; thick forearms with spread fingers; a row of plates down the back; a big curled tail. One stands upright and is smug, the other lies low and is massive.
- Ours: **low and massive**, on her elbows on her mound, the chin nearly on the ground. Dark moss green, pale ochre belly. Three missing children: worried, not wicked. Her smile comes when they are back.
- No throat sac: `puppet.croc` moves the throat with `sing`; the call becomes a wide open jaw, and a rumble that shakes the water. No lily. No long lashes as a sign for mother.
- The little ones (`pup` in `props.ts`) and the icons `croc` and `pup` have to match her.

### Eggshell (`shell` in `props.ts`, 23)
Today three flat blobs. A lower half standing in the nest with a jagged edge, thick enough to show the inside, the pattern of the egg on it, two or three pieces beside it. Colour and spots like the egg and like the lid on the hatchling's head. In Blender or in code, whichever looks better.

**Done when:** before and after of each from the game camera in one picture; a fresh reviewer who gets only pictures names both animals without help, and does not say "frog" or "rock".

---

## Final proof
1. `check`, `story`, `reach`, `hints`, `touch`, `steer`, `npm run build`.
2. `slice` from a new save in normal mode: complete, with counts and time, 0 console errors.
3. `cheat`: the camp only through the gate and only after the frog (or while a light or a knock holds the guard), the drum only with the friend.
4. A **fresh playtester** (no code, no docs) in normal mode, from a new save, the whole chain if possible in one go. What confused, bored or stopped them is mended, and the mended parts are played again by another one.
5. `reserve` and `perf` at the clearing, camp, fords, hall, outlook: 60 fps at 1080p. Before this plan: camp edge 13.0 ms, camp middle 12.1 ms.
6. `shots pt3_final` against `pt3_base`: only what this plan changes looks different.
7. The user's pictures 2 to 23 beside the same places now.
8. DESIGN, PROGRESS, NEXT, README (controls) and AUDIO_EVENTS up to date. Deviations from this plan with their reason at the end of this file.

## Traps already known
- `slice`: stand clear of the corn before asking the friend, or the key takes the corn.
- `swamp --from=gift` failed before this work.
- An edit in `src` reloads every page on the dev server, also a tester's.
- `shots` may fail while putting its sheet together; the single pictures are there.
- Text changes by regular expression in `props.ts` have destroyed props before.

## Deviations from this plan
- **Choir and painter:** in the plain game the frogs' "how" bubble only comes for the first two notes. The painter keeps his `shadow, heart` bubble and the arrows in his story, because the story is the one place that says what the egg is for. A thought of his own comes every 45 s at most.
- **Taking and giving:** whoever takes something has to have the lowered head within 1.8 m, measured flat. The key only shows when it would work.
- **The hungry one** picks the bread up from the ground after 4 s, so that nobody has to find the exact place.
- **The guard's seat** is about 10 m east of the gate, not beside it: next to the gate he still looked like a guard. Before the frog he steps aside to let the hero out, or one could be locked in.
- **The wig as a thing** (on the stand, on the ground) is made from the same mesh as the one on his head, so the two cannot drift apart.
- **Granny:** tent, bench, wood and hide stand in a half ring open to the camera, the wig stand on the left. The bush went east of the lane. The signs stand in two staggered rows, so that none hides another.
- **Stream:** it comes out of the cliff at x 33, falls in three steps and ends at the rim of the swamp, just before the singing frogs: further in it would have filled their pool. Ground, water and planting are generated, there is no Blender part.
- **Outlook:** two springs and two geysers stay there, because the volcano explains them. The bath that is just right moved there from the caves' forecourt.
- **Hall:** one fire instead of three, about 32 m long instead of 47. Finished pictures are half as big as the shadow and stand side by side; at full size they covered each other. The herd runs above the hands on the left, where nothing is painted over it.
- **Children** run along the wall between him and his picture and hop there, instead of coming round behind him.
- **The passage to the outlook** is daylight, with a small fire at its end. Darkened like the hall it was worse to read.
- **Crocodile mother** lies turned by about 35 degrees, or her long nose points straight at the camera and cannot be seen. The reeds in front of her are gone.
- **Commits:** home corner, stream and hall share one commit; they changed the same files.

### After the first fresh playtest

- **Caught while pulling at the drum:** his neck went on reaching for the drum for minutes, wherever he was. Mended. What he learns from the rope (post, bump, question) comes again outside, after the sign is hammered in, and the key is shown at the drum during a chase too.
- **The egg in his own nest:** it is a good guess and used to get no answer. Now he thinks: egg, fire, question.
- **Left as it is:** the player was caught about seven times in the camp by day and found that tiresome. The rules of the camp are not part of this plan, so that is for the review.
