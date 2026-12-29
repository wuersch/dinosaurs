# Plan: findings before the human testers

Michael played the game from start to finish on 2026-12-29, is happy with it, and found the points below. Each was checked in the running game on the same day; nothing has been changed yet. This is one run of repairs: no new places, characters or quests, and nothing on the approved list in `CLAUDE.md` is touched.

"Checked" is what was seen or measured, "Fix" the way that looks right now, "Done when" the evidence to show.

**Done on 2026-12-29,** A to C, a commit each. What turned out differently from what is written below:
- **2:** the way round the north of his fire goes through boulders without a body, so he walks round the south.
- **4:** a fixed ring round the geyser would have closed two ways past it. How far he is kept off depends on which way he faces.
- **6:** a straight dome cannot clear head and wig, so the net has a shape of its own, like a sack.
- **10:** the three sit up to 1.4 m nearer to the wall than planned, or the smallest is cut off in the picture when the story is told.
- **11:** the egg's spots were blue, not grey-brown. A cypress knee went with the sedge.
- **C, egg:** ochre with dark bands (the user's choice).
- **C, outline:** none of the three. The user saw the real cause: on a first visit the wall is still bare paper, so the chalk is white on white. The hall now takes its colour as he steps in.
- **Frame time:** at most 11.2 ms by day and 11.6 at night, slowest tenth 11.4 and 11.9.

## A. Plain repairs

### 1. The flicker after the end
**Checked:** it is not the fireflies but the light of the camp's fires. `Session.lamps()` works out where a fire is in the picture during `update`, before the camera has finished moving (`rig.update` comes last in `Game.step`). With one step per frame it uses the last drawn camera and is right: the fires lie above the picture. With two steps per frame it uses a half-finished one: the first fire jumps from (102, 984) to (167, 848) in a picture 900 high, and orange pools appear at the top. Whenever the frame rate swings between one and two steps, they flash. It shows after the end because only there it is night and the camera is up (`rig.high`).
**Fix:** work the lamps out once per picture, after the camera stands: from `render()`/`draw`, after `cam.updateMatrixWorld()`, not in every step. They must still stand still behind the paused menu.
**Done when:** on the resting picture the lamps are in the same place with 1, 2 and 6 steps per frame, no orange pools at the top; the camp and the hall at night look the same as before (`exact --cmp`, or explained).

### 2. The hungry one and the bread
**Checked:** he walks through two boulders on his way to the fire: (15.4, -85.2) by 0.16 m and (14.0, -84.4) by 0.06 m, measured from his middle, so half of him is in the rock. The bread is taken with `as: 'gone'` and vanishes; he then eats with empty hands.
**Fix:** `Caves.hungry()`: out of the mouth to about (17.2, -82.4) first, then along z -82.6 to `SEAT`, clear of the boulders and of the `HEARTH`. The loaf is in his hand while he hops and walks (a `Prop` that follows `hand_R`), and he lays it down by the fire, where it stays, also after loading. It is only a picture of a loaf: it cannot be taken, and `loaf` itself stays `gone`, so that nobody bakes again. The second way in, bread left lying near him for 4 s, ends in the same way.
**Done when:** he keeps at least his own half width from everything solid on the whole way; pictures of the hop, the walk and the bread by the fire; `story` passes (saves with `fed` show the bread by the fire).

### 3. Shadow near the wall
**Checked:** the shadow goes out as soon as he is more than 10.8 m from the fire (`DEN.near`), which is about 2.5 m before the wall, and earlier at the sides. With the limit lifted in the running page it is there right up to the wall, and only a little larger than he is (1.07 to 1.32 times; at the right places for the three pictures about 1.8 times). **But** the comparison looks only at where head, body and tail are, not at the size: 4 of 108 poses close to the wall then passed as a finished picture.
**Fix:** raise `DEN.near` to about 15.5, and let a pose count only from a size of about 1.5 (`shade.size`). Too small means the old man goes on waiting. Nothing else in the poses changes.
**Done when:** a shadow everywhere between fire and wall; 0 of the 108 poses near the wall pass; the three right places pass as before; `slice` paints all three.

### 4. The geyser
**Checked:** nothing solid is there, he walks straight over its middle (`VENT` 70.2, -88.9, r 1.75).
**Fix:** a round obstacle, large enough that no foot lands on the coloured rings (about 2.2 m; settle it by the prints). Its size goes with `VENT` in `lines.ts`. A save that stands in it is moved out (`shelter`). The egg may still fall in and be spat out. The basins and the bath stay open.
**Done when:** walked at from eight sides, no print on the rings and he is never held for more than a moment; `reach` passes; the egg still comes back out.

### 5. The stone in the cave mouth
**Checked:** the block at (22.64, -90.06), size 0.53, is solid with r 0.42 and stands beside the way in.
**Fix:** it stays and is not solid. Do it by a rule in `cavern.ts`, small blocks of the 'hall block' row in the doorway, not by its number, and without a new throw of the dice: no other stone may move.
**Done when:** he walks in and out over it from several sides; `census` or the atlas shows that nothing else moved.

### 6. The net
**Checked:** on being caught it is put at the head's height minus 0.25 m, 0.85 in size, turning. It is a flat dome about 0.47 m high, so the ring cuts through head and wig.
**Fix:** pull it over him like a sack: ring at the neck below the beard, the dome stretched upwards until head and wig are inside (`Prop.follow` with a matrix of its own, instead of the even `place`). The throw stays as it is.
**Done when:** close pictures with and without the wig, head up, down and to the side: no rope runs through the head or the wig.

### 7. The bare page
**Checked:** a flat `#fbf8f0` in `src/ui/page.ts`, without the grain of the paper; the same colour in the turning page in `src/game/front.ts`. The loading page in `index.html` already has a paper with grain.
**Fix:** the same paper in all three places, from one source. The picture between the wave edges stays as it is.
**Done when:** pictures of being caught in the camp and in the swamp, of the nap and the end: grain, and no step in colour when one page turns into the other.

## B. People and places

### 8. The guard with his frog
**Checked:** `FROG_SEAT` (-4.9, -20.4): he sits under a fern behind a trunk, only his bubble shows.
**Fix:** frog to about (-8.6, -21.4), guard to (-9.7, -20.9), on the open grass right of the way. Tried in the page: clear to see from where he is put down, nothing solid there, and the signs stay in view. A caught hero must not land on him, and people on their way home must not walk through him.
**The bubble (user, 2026-12-29):** at the gate, before he has the frog, he thinks of a music note and a heart. Once the frog is his, it is the frog and the heart, as today: what he had really missed was a buddy. With hints shown it is the frog at the gate too.
**Done when:** pictures from the way, from the landing place and from the gate; `cheat --part=camp` and `reach` pass.

### 9. The children's father
**Checked:** he runs off as soon as the hero is 0.5 "in the dark" (z -88.5), so before anybody can see him with the children.
**Fix:** he stays beside the children, a little to one side of them and not in front of the armoured one, facing them. When the hero comes nearer (about 10 m, and he is in the picture), he looks at him, hands on his hips, and shakes his head for about 3 s. Then all goes on as today: he sees the shadow, runs to the wall, the bubble comes. The bubble must not come before he runs. "Hands on hips" is a new pose in `puppet.ts`; the shaking of the head can use the head's own turning.
**So that nobody gets stuck:** he also goes when the hero's shadow has been on the wall for a few seconds, or after about 15 s in the hall. A saved game with a picture already painted starts at the wall, as today.
**Done when:** a series of pictures from the mouth to the run; a hero who walks straight to the wall, and one who stands still at the mouth, still get him to the wall; `slice` passes.

### 10. The children by the fire
**Checked:** they sit 5.4 to 5.9 m from the fire, two of them one behind the other in the picture.
**Fix:** the marked one to about (17.4, -94.3), the others to about (16.0, -95.6) and (16.5, -97.1): 3 to 5 m from the fire, none hides another. Tried in the page. The smallest one's place is also the kitten's bed and the way of the kitten; the children's run round the fire ends there. **Meant is a loose, natural group (user, 2026-12-29):** not the old group moved as a whole, not one behind the other, and not in a straight line either. Each has a place of its own, at uneven distances, and is turned a little differently, all towards the wall. The numbers are a start; the picture decides. None may sit in the light so that his shadow falls on the pictures.
**Done when:** pictures while they sit, sleep and with the kitten: all three can be seen whole, and they form neither a row nor a line; nobody runs through the fire.

### 11. The egg
**Checked:** a sedge (45.57, -24.23) stands 0.1 m from where the egg comes to lie (45.5, -24.3), so in front of it. The egg is cream with grey-brown spots on sand of nearly the same colour.
**Fix:** that sedge goes, and nothing grows within about 1.5 m of the egg nor on its way from the mother. Take it out after sowing, not by a new rule in the sowing: otherwise other plants move.
**Colour:** see C. It has to fit the egg in the bubbles, on the wall of the hall, in the ring of stones and the shell that is left.

## C. Look: shown first, then Michael chooses
One view each, two or three variants that differ in kind. Then stop.

- **The egg:** for example warm red spots on cream; a blue-green egg; an ochre one with dark bands. Seen on the sand at midday and in the evening, and small, as an icon.
- **The first chalk outline,** far left (x 10.9 to 18.2): white chalk on pale sand and across the painted animals. For example a thin line of soot round the chalk; a darker wash behind it; bolder strokes. The wall itself stays.

## D. The three boards in the swamp
**Checked:** they are not the camp's signs. They are the fisherman's three portraits of the lake monster, that is of the hero, each bigger than the last: humps in the water and a neck. Looking at them for a moment is one of the four secrets of the swamp. They were there from the start on purpose. That they were taken for "keep out" signs is a fault all the same: same post, same plank, and from most sides only a zigzag is to be seen.
**Decided (user, 2026-12-29): they stay as they are.** They may well suggest that there was trouble with a dino here before. Nothing to do.

## Order
1. A, point by point, a commit each. Then B.
2. C: pictures, **stop for Michael's choice**.
3. Build what he chose.
4. Proof: `check`, `reach`, `story`, `cheat`, `chases`, `pointer`, `menu`, `pause`, and `slice` from the title, with the wig and with `--bare --stop`. A fresh subagent judges the before and after pictures without being told which is which.
5. Frame time by day and by night, still open from the gameplay run: `reserve` in a visible window with nothing else running. It only knows the day so far and needs a switch for the hour. By 16.7 ms, slowest frames too.
6. Last, the stored trace is recorded anew (`check --accept`), because Michael has now played. The list of known differences in `check.mjs` and `?legs=off` go with it.

`DESIGN.md` is corrected with each point that makes a line untrue: the guard's place, the hungry one, the father, the geyser, the first outline.

## Prompt for the new session
```
/goal Carry out docs/FINDINGS_PLAN.md. Read it, CLAUDE.md and docs/DESIGN.md first.
Follow its order and commit each point on dev. Stop where it says "stop for Michael's
choice" and show me the pictures. After my choice, build it and show every "Done when"
in the conversation. If a finding turns out differently from what the plan says, tell me.
Don't push. Stop at the end and tell me what to look at when I play.
```
