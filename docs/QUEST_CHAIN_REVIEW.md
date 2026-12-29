# Quest chain: the ideas against the game

**A record, not kept up to date.** Written on 2026-12-26, before the quest chain was built. How the game works today is in [DESIGN.md](DESIGN.md).

Written 2026-12-26, before building, on commit 01c83b3. Basis: the current game played from a new save with real keys and mouse (`slice`, complete in 280 s of game time, caught once), and the code of camp, friend, swamp, caves, save and walking. Distances are measured along the ways in `terrain.ts`, `marsh.ts` and `stone.ts`. He walks 2.3 m/s and runs 5 m/s.

**In short:** the chain works, and most of it needs less code than it sounds. Three ideas do not survive contact with the map: the walk home while the egg hatches, a camp with one door and no way out, and a painter who stands 25 m from his paintings.

**Changed again after the user's playtest** (`PLAYTEST_PLAN.md`): the step out of the back of the camp is closed, the guard stays away for good after the first frog, the armoured one makes room without the egg, and a stream has replaced the geysers before the caves. DESIGN says how it is now.

## Today
Three blockers stand in a row and nothing needs them: the hungry one wants bread, the armoured one wants a light, and behind them is only a view. The drum is solved with swamp and camp alone. The friend turns up by timer. The wig can be skipped.

## Every idea
**F** fits as it is, **A** adapted, **R** replaced.

| Idea | | What and why |
|---|---|---|
| Drum keeps him awake, guard at the only entrance | A | Today the "entrance" is a 7 m gap, with a corridor round the outside of the south ridge and small gaps in the east. All that has to be shut, and the gap narrowed to about 3.5 m so that one man fills it |
| Close the rear entrance | A | With a single door he is trapped: inside, with bread in his mouth (which voids the wig), and the guard back at his post. So the rear becomes a **ledge: down and out, never in** |
| A frog lures the guard by day, a glowing mushroom by night | A | Both work at any hour the mechanic allows (mushrooms only glow in the dark). A lure tied to the clock would be a rule nobody can see. The only frogs live 80 m from the gate, so **one frog moves to the pond at home** |
| Wig does not get him past the guard | F | The guard is made solid at his post, like the hungry one in the cave mouth |
| Granny to the west, outside the camp | F | The glade: 41 m from the nest, 8.5 m across, on a way that exists, and empty once the friend comes from the egg. But nobody passes there by chance any more, so she has to be heard and shown |
| Wig: one easy food, one fish | A | Any two foods, as now. One fruit already hangs in her glade, so it is one errand. Demanding a fish means a 170 m round trip before the game has begun |
| No granny food from inside the camp | A | Not needed, not forbidden: a player who steals corn has earned it |
| Wig needed for the bread | A | Not enforced. It helps a great deal, and **granny now says what it is for**: the bread, and who is waiting for it. Without her the bread has no reason |
| Wig must not solve the drum | F | Already so: the rope holds, and what belongs to the camp gives the wig away |
| King awake and drumming round the clock | F | Simplifies: one man fewer walking about, and his noise always covers steps. The joke of drumming in his sleep goes |
| Sleepers with ear defenders, deaf | F | The model lies finished in `props.ts`. The spare pair to try on is left out: it leads nowhere |
| Hungry one | F | Unchanged |
| Three kids poke the armoured one, a parent shouts | A | They are at x 46, the painted wall is at x 13 to 23. The parent **starts beside the kids, then runs to the wall** and does the drawing there |
| Shadow paintings bring the kids to the fire one by one | F | Outlines, ring and hints stay. The kids run 26 m through the picture, so it can be seen |
| Story in pictures, with the rest of the chain | F | The most useful idea in the plan: it is the only place that can say what the egg is for. The pictures also **stay on the wall**, to be read again |
| Mats round the fire | A | In front of the middle fire; behind it would be in the way of the shadows |
| Armoured one: E moves him aside | F | Existing scene, other trigger |
| Glowing mushroom only for the night | F | It stays the kitten's toy |
| Cat and bats | A | Close to your second option. The smallest one cannot sleep because of the bats. The kitten already follows him once it has caught his shadow four times, so nothing new is needed: **make friends, walk to the mats, it curls up with the child**. Shooing bats with a burning stick would be a new verb for one use |
| Mama croc and little crocs | A | Same rig and rules, new model. |
| Egg visibly not hers, nudged over | F | Already rolls out in front of her |
| Rock nest in steam | F | Room at the outlook. Added: the two springs there are geysers already, and an egg put into one is **thrown out again** |
| A night passes: home, fail to sleep, back | R | See below |
| Friend sits in cracked shells, no pop-in | F | The change happens while the page is blank |
| Friend rams the post, it cracks and tilts | F | Post becomes a thing of its own with two states |
| Loop on the stump, lifted with the neck | F | Hold on, neck up |
| Everybody runs after him, to the swamp, for good | A | They run in the open until out of sight, then stand at the water. Following seven people through 90 m of forest nobody looks at is not worth the trouble |
| No threat on the walk home, E, sleep, credits | A | The credits are pictures too: everybody he met |
| Friend as hatchling | A | Tried on its own commit |

Added: the friend learns to break things **before** the camp. A loose boulder at the outlook blocks a short way down. He rams it, it breaks, and the verb is known when it matters.

Rejected: a new stealth space at the volcano ("boring after two areas"), a riddle about the right temperature, one more thing to fetch.

## To verify in the code
**How long is the walk from the volcano to the nest and back?** 146 m each way: 29 s running, 64 s walking. There and back is one to two minutes over ground he has just crossed, with nothing to do. It drags. So he **lies down beside the rock nest**. The drum can be heard even there, he lies awake, the hands of the clock run through a day and a night, he blinks once, and somebody sits in the shells. Going home works too: the egg counts the hours wherever he is.

| Other ways | Length | Running / walking |
|---|---|---|
| Nest to gate | 32 m | 6 / 14 s |
| Nest to granny | 41 m | 8 / 18 s |
| Bread window to cave mouth, by the ledge | 194 m | 39 / 84 s |
| Mother in the swamp to rock nest, by the nest | 202 m | 40 / 88 s |
| The same, with a new way from the swamp's north side | 151 m | 30 / 66 s |
| Volcano to gate, with the short way down | 137 m | 27 / 60 s |

The last two ways are built. The story comes in the caves, the egg is in the swamp, and the nest is behind the caves: without a direct way he would cross the home clearing three times for nothing.

**Does time pass by itself?** Yes: 26 s for an hour by day, 16 s by night, about nine minutes for a whole day. E at the nest jumps to late afternoon, nightfall or morning. The night itself lasts only about 160 s, so the hatching ends in the afternoon and he reaches the camp as it gets dark. By day it works as well.

**Has granny's corner enough room, and does it read from the nest?** Room yes. Read no: 41 m is beyond the 36 m up to which things are drawn. Her call at the margin does it, as for the swamp and the geysers, and only when she is next in the chain.

**Can the guard be bypassed once the rear is closed?** Today yes, in four places: the overgrown path, the corridor south of the ridge, a 1.4 m gap east of the gate and a 1.7 m gap in the east ridge. All are closed and then checked twice: by flooding the ground in his width, and by a script that tries them with real keys. The guard must also not run after him, or the hero himself is the best lure.

**Do old saves migrate?** Yes, version 6 to 7, not a reset. Wig, foods, bread, pictures, children and stars stay. Whoever had the friend keeps him. A light already given to the armoured one means that he has moved aside. A finished game stays finished.

## Order of building
1. Chain with placeholder art (kids with the child's model, the toad as mother), script from a new save.
2. Shortcuts shut and tested.
3. A fresh playtester, fixes.
4. Look of the new pieces: crocs, post, rock nest, pictures on the wall.
5. Hatchling, on its own commit.

## Deviations from the plan
What was built differently from `QUEST_CHAIN.md`, and why.

| Plan | Built | Reason |
|---|---|---|
| Rear entrance closed | A step: down and out, never in | With one door he is trapped inside with the bread, and the guard back at his post |
| Frog by day, mushroom by night | Frog at any hour, mushroom in the dark, a loud knock too | A rule tied to the clock would be invisible |
| Frogs only in the swamp | One sits at the pond at home | 80 m each way before the game has begun |
| Granny wants a fish | Any two foods | 170 m for one errand |
| Wig needed for the bread | It only helps, but granny says what it is for | Whoever manages without has earned it |
| Father at the painted wall | Starts beside the children, runs to the wall, draws there | 25 m lie between the two places |
| Burning stick against the bats | The kitten, once it is a friend, goes to bed with the smallest child | Your second option without a new verb |
| Home, a night, back | He lies down beside the egg; a day and a night pass in one blink | Twice 146 m with nothing to do |
| Hatches in the early evening | Hatches at 14:30 | The walk to the camp then ends at dusk |
| Nothing at the volcano but the nest | Geysers throw the egg out again | They are there and look like the obvious place |
| Friend's hard head first used on the post | First on a boulder that blocks a short way home | The verb is known when it matters |
| Whole camp runs to the swamp | They run until out of sight, then stand at the water | Nobody looks at seven people crossing 90 m of forest |
| Ear defenders to try on | Only the sleepers have them | Leads nowhere |
| Glowing mushroom for the armoured one | Nobody pokes him, and he sees the egg | The children are the reason he is awake. Without the egg he stays: a playtester went past him to the outlook, where there was nothing to do, and needed 80 moves to find the way back |
| Credits | Small pictures of everybody he met | Nothing needs text |
| Friend as he was | He can no longer swim badly, ask or carry the egg on his head | He has only just hatched |
| Not in the plan | After its first job the frog lives beside the gate | A playtester fetched it from the pond six times |
| Not in the plan | Two new ways: swamp to geyser steps, outlook to the wood | Otherwise he crosses the home clearing three times for nothing |
