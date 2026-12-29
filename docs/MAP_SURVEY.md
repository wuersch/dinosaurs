# Map survey, 2026-12-26

**A record, not kept up to date.** The world as it was on 2026-12-26, before the map rework. What came of it is in [MAP_PLAN.md](MAP_PLAN.md). How the game works today is in [DESIGN.md](DESIGN.md).

Where the world does not read as one natural place. Nothing in the world was changed for this.

- **From above:** [map_before.jpg](survey/map_before.jpg), and [map_overlay_before.jpg](survey/map_overlay_before.jpg) with paths, walkable ground, stops, sight and names. Made by `npm run map` (5 s), which also writes the numbers to [map.json](survey/map.json). It draws the world of today into `map.jpg` and `map_overlay.jpg` beside them.
- **On foot:** `npm run walk` walks all nine paths with real keys and takes a picture every 4 m (1 min), into `captures/walk/`. The nine sheets of that day are listed in [survey/README.md](survey/README.md).
- Both need the dev server (`npm run dev`). Paths, places and regions for both are in `src/dev/atlas.ts`.
- Positions are x, z in metres; the nest is at 0, 0 and north is negative z. Pictures show the map on the left and the game on the right. "Red 1" is a number on the overlay.

**In one sentence:** the map is a set of round stages joined by strips, and paths, water, rock and borders each start and stop without a cause.

## Your findings

| Finding | Result | Where |
|---|---|---|
| The path below the pond ends suddenly and continues from within the pond | **Confirmed, but it is two paths.** The one below the pond is a dead end. The one to the swamp runs through the middle of the pond. | 1 |
| Cramped; the wig stand is where a path ends | **Confirmed** | 6 |
| A person outside the camp watches towards it, and a new sign goes up at the camp | **Confirmed** | 7 |
| The path to the cave is long and perfectly straight | **Nearly.** The first 27 m turn by only 6 degrees. After that it has two sharp bends. | 8 |
| The stream meets the pond unnaturally | **Confirmed.** It does not meet it at all, it stops on the bank. | 5 |
| The cave wall looks odd from the outside | **Confirmed.** It is a sheet without a hill behind it. | 4 |
| Right of the cave entrance a single boulder blocks the way like an invisible wall | **Confirmed.** The boulder is visible, but the 20 m of border beside it are not. | 3 |

## Everything, sorted by how much it hurts

### 1. The pond lies on the road, and the road beside it goes nowhere
**At** 7 to 16, -3 (pond) and 23, 3 (dead end). ![](survey/01_pond_and_paths.jpg)
- The way to the swamp is one straight line of 49.7 m from the nest to the middle of the swamp, right through the pond. The sand stops at one shore and starts again at the other.
- South of the pond a second path, just as wide and bright, stops after 24 m in front of ferns, with the swamp visible behind them. It is the obvious way round the pond, and it is shut.

### 2. The main road north does not begin anywhere
**At** 3, -19. ![](survey/05_caves_path_begins.jpg)
- The path to the caves starts as a round stub in the forest. Between it and the clearing lie 9 m of undergrowth with no trace of a path.
- He can push through, but nothing at the nest says that there is a way. *Not on your list; both reviewers saw it.*

### 3. The short way down: open ground that cannot be entered
**At** 26 to 60, -74 to -86 (red 1 to 4), boulder at 54.6, -85.2. ![](survey/02_short_way_down.jpg)
- The shelf is a corridor 4.6 m wide across open rock. On its south side he stops along 20 m at nothing, and the same rock goes on beyond.
- At the upper ford he is also stopped in the stream bed, both upstream and downstream, 6 m each.
- So the boulder does not read as a plug. The hot spring is in plain sight past it and there seems to be room on the right.

### 4. The cave has no mountain
**At** -9 to 50, -80 to -108. ![](survey/03_cliff.jpg)
- The cliff is a sheet of rock. Its west end sticks out into a flat green lawn (-9, -81), and its east end simply stops (48, -87). Behind it the ground is as low as in front.
- In the passage to the outlook the hall's back wall ends in a clean vertical edge (50, -102), like a black board with open ground beside it.
- From the way to the swamp the cliff shows over the trees as a strip with a square end.
- The waterfall has no water above it: behind its lip are the hall and dry rock.

### 5. The stream stops before the swamp
**At** 35, -30. ![](survey/04_stream_end.jpg)
- It ends on the bank, cut off at almost full width: no mouth, no shallows, no shared water. The stream is bright with white streaks and the pool is dark and still, and the two never mix.

### 6. Granny's corner stands in the way
**At** -41, 13 (wig stand), and -40 to -32, 11 to 15. ![](survey/06_grannys_corner.jpg)
- The path to the hollow leaves the glade between the wig stand and the tent, with 3 m between his line and the stand.
- Seven things and two paths share the north half. The south half of the glade is empty.

### 7. The man at his lunch guards a path he has nothing to do with
**At** -9.4, -11 (forager), sign at -9.5, -23.5. ![](survey/07_forager.jpg)
- He sits 15 m from the nest, outside the camp, and looks along the path towards the camp. His sight covers it nearly to the gate.
- Tried with real keys: walking past raises his suspicion to 61%, sneaking past to 84%, because that takes longer. Standing still on the path beside him gets the hero caught after 14 s.
- He then hammers in the "keep out" sign 12.5 m further north, at the camp. The hero lands at -12.6, -18.6, which is nearer to the camp than where he was caught.

### 8. The path to the caves is a strip
**At** 3, -19 to 14, -44. ![](survey/10_straight_path.jpg)
- The first two legs, 13 and 14 m, differ by 6 degrees. The width never changes and the edges are smooth. On foot, six pictures in a row look the same.
- After that it bends by 49 and 55 degrees, at 14, -44 and 7, -57, where nothing is in the way that would explain it.
- On the bare rock no path is drawn at all, and for 30 m the ground repeats itself. A loose block (12.6, -67.6) lies almost in the middle of the line.
- The way to the swamp is worse on paper, but the pond and the sway of the trodden ground hide it.

### 9. The regions are packed together
**At** the whole west half. ![](survey/09_regions_and_forest.jpg)
- Edge to edge: home to the swamp 4.5 m, home to the camp 5.5 m, camp to the bare rock 8.4 m.
- DESIGN promises about 26 m between the camp and the rock. The rock's ground has spread since, and the promise no longer holds.
- Within 12 m of -7, -21 lie the camp's gate, its four signs, the frog's seat, the man at lunch and the start of the path to the caves.

### 10. The rock is a carpet on a meadow
**At** the edges 0, -57 to 0, -105 and 30, -70 to 75, -85. ![](survey/08_rock_edge.jpg)
- Stone turns into flat green along a smooth curve. There is no step, no scree, no thinning of plants, and on the south-east side hardly a stone.
- Three more borders without anything to see lie here (red 6, 11, 15).

### 11. The outlook has no edge
**At** 66, -89 (red 5), also red 2, 16, 21. ![](survey/11_outlook.jpg)
- An outlook should end at a drop. Here the flat rock goes on, and he stops at a circle nobody can see.
- The two hot springs have the same shape and colours and lie one above the other, with no run-off.

### 12. The forest is a hem
**At** everywhere, see the picture at 9.
- Trees follow the borders of the walkable ground in a belt about 9 m deep. Beyond it is bare green. From the ground this is hardly ever visible.
- The camp is a ring of sand in a ring of rock in a ring of trees. Its hiding reeds are equal round tufts, evenly spaced.

### 13. Smaller things
- **Home, 0, 9:** a third stub of sand points south and leads nowhere.
- **Swamp, 24 to 28, -8:** sand turns to mud and the paper turns green within one picture. The ground does not get wetter first.
- **Old path, -42 and -48, -4 (red 7, 8), and beside the caves path, 4, -27 (red 9):** he stops where only low plants stand.
- **Caves, 12 to 45, -112 to -105:** boulders stand in a row behind the hall, evenly spaced, like fence posts.
- **Hollow, -46.5, -23.5:** ends 7 m from the camp's rim without a reason. As a secret it works.

## How far the borders can be trusted
Of about 1050 m of border, 606 m are solid things, 305 m have plants, 41 m have cliff and **97 m have nothing**. About 60 m of those 97 lie on the daylight rock around the caves. "Nothing" means no plant, rock or cliff within about a step and a half of where he stops. It is a rule of thumb: low plants count as nothing, and a single fern counts as something.

## What the fresh eyes saw
Two reviewers who saw neither code nor docs, only pictures. The first had both maps and all walks. That map still had a fault of the tool (plants and rocks missing in a circle in the middle of each tile), so remarks about gaps in the camp's rocks and empty lawns are left out here. The second saw only the two corrected maps.
- **Both, without knowing your list:** the pond on the road, the stub at 3, -19, the dead end south-east, the stream without a mouth, the cliff without a hill, the open rock that cannot be entered, the single boulder, granny's crowded corner, the straight strip to the caves, the regions too close together, the forest as a hem.
- **New from them:** the waterfall has no source, the two hot springs are copies, the row of boulders behind the hall, the third stub south of home, the abrupt change from sand to swamp, and the home pond that has nothing to do with the big swamp 20 m away.
- **Worth keeping, says the first:** the washing in of colour, which hides most of this on foot; the lower ford; the fire seen through the cave mouth; the view of the volcano. **Both:** the swamp is the most believable place, because its shore is irregular and it has islands and its own trees.

## What caused it, in the code

1. **A path is described several times over, and nobody compares.** `openness` paints it, `edgeAt` lets him walk on it, the sowing keeps it clear, and `lead` in `stone.ts` and the friend's nodes guide along it. The painted line sways, the walkable one is a straight lane between two points.
2. **New regions were tied to the nest with a ruler.** `marsh.ts` draws the way to the swamp as a line from `HOME` to `SWAMP`. The pond was already there, and no code knows both. The path to the caves begins at the first point of its own list, and nothing asks whether that point touches anything.
3. **Regions are circles.** Home, camp, glade, hollow, outlook and swamp are each a middle and a radius with a soft rim. That is why borders cut across open rock and the ground changes along smooth curves.
4. **The border and what is seen there are separate things.** `edgeAt` is a formula, cliffs are meshes, plants are sown by dice. `reach` checks that he gets everywhere, but nothing checks that he can see why he stops.
5. **Old ground must not move.** Plants are sown by dice that ask the land, so any change to the land would move every plant after it. New regions therefore keep the old answers alive (`openBefore`, `edgeBefore`, `edgeOld`, `rockEdgeBefore`, `BACK_ONCE`, `COVERS_ONCE`) and remove what is in the way afterwards. 326 of 3220 things have been planted and taken out again. This is the main reason why fixes stayed local: moving the pond was never cheap.
6. **Water is not part of the land.** The pond, the swamp and the stream are three kinds of water with their own code. The stream was ended before the frogs' pool on purpose, because further in it would have filled it.
7. **Nobody could see it.** The letter map shows one corner at a time.

## Would one description of the map be worth it?

| | What it is | Cost | What it solves |
|---|---|---|---|
| **A. Leave it, look more often** | Mend the places above one by one; `map` and `walk` after every change | Smallest. Every fix still needs its exception in the "before" functions | The places themselves, not the cause |
| **B. One file for the lines** | Places, paths (points and widths), water courses and barriers as data in one file. `openness`, `edgeAt`, `lead`, the friend's nodes and the tools read from it. Region heights and planting stay as they are | Medium. The four land files and what asks them (26 files use them). Plants near changed paths move once, so `exact`, the stored trace and the saves have to be looked at again | Causes 1, 2, 4 and 7. A check can then say "this path touches nothing", "this path crosses water", "this border has nothing to see" |
| **C. One file for everything** | As B, and also ground, height and planting per region; one sowing for the whole world | Large. Every region is sown anew and has to be judged anew; much tuned work in the camp and the swamp is at risk | All causes, also 3 and 5 |
| **D. A painted map** | The land as a picture that is edited by hand and read by the game | Large, plus an editor. Changes are hard to compare in git | 3 best of all, but names, widths and rules still need a file beside it |

**Recommendation: B, and before the volcano is built.** The next region has to be joined to this map, and it would add the next set of exceptions. B also does not need a new forest.

Two things belong with it:
- **Sow by place, not by order.** If the dice depend on the position instead of on what was sown before, land can change without moving plants elsewhere. That removes cause 5 and most of the "before" functions, but plants everywhere change once. It can come later and separately.
- **B alone repairs nothing.** Pond, path, cliff and stream still have to be designed. What it buys is that they can be moved.

If you would rather see results first, 1, 2 and 5 can be mended under A without wasting much, because their new lines would go into B unchanged.
