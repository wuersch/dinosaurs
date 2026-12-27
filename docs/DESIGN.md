# Design

- **Neck:** the mouse (or right stick, or T/G and Z/X) says where the head should go; each joint is a spring, softer towards the head. Up stretches him and reveals more of the map. It follows the mouse on screen whichever way he faces, and his chin cannot enter the ground.
- **Gaits** are data (`src/hero/gaits.ts`): idle, sneak, walk, run. Feet lock to the ground. Phase and gait follow the speed he really has, never the keys. The run is seven hand-set poses (`src/hero/run.ts`).
- **Obstacles:** he slides round small ones, pushes through soft plants and saplings, and stops with a sigh at large ones. A leg never reaches past 1.1 times its length; the foot is replanted instead.
- **Nothing hides him:** a tree in the way dissolves completely, only its shadow stays on the ground. The liana that the high fruit hangs on never fades.
- **He never emotes.** Slow blinks, sighs, a bored tail.
- **Birds judge speed.** Sneaking gets you much closer. First hint of stealth, no UI needed.
- **Exploring is painting:** colour washes in around body and head; plants plump up as it arrives.

Controls: W/S walk ahead and back up, A/D turn him (from his point of view, whatever the camera does), Shift run, C sneak, mouse (or a finger, or T/G and Z/X) neck, F mouth, Q/E or dragging with the right button camera, Space or Esc menu. V switches the keys to directions on the screen, where up means away from the camera; the gamepad stick always works that way. The choice is remembered. H in the menu switches between the plain and the easy game.

Adding a plant: one entry in `SPECIES` (`src/world/plants.ts`) and one `sow` line in the file of its region: `homewood.ts` (round the nest), `dressing.ts` (the west), `brook.ts` (stream and east), `bog.ts`, `cavern.ts`, and `deepwood.ts` (the forest between the places, sown last, which takes the room that is left).

**Sowing by place** (`src/world/sow.ts`): every 2 m square of the ground throws its own dice, so place, size, turn and shape of a plant come from where it stands. A bed says how many tries a square metre gets, and `ok` says where something takes. `ok` may only ask about what is near; then a change to a way moves only the plants beside it. Nothing is planted and taken out again: what must stay clear is said in `woods` (`dressing.ts`) and in `room` of the swamp and the rock. `census` counts kinds by region and compares; `census --move` shows how far a moved way reaches.

## How much is said: plain and easy
The user (2026-12-26): too much guidance kills the exploration. So the plain game is the default, and the easy one is for small children. `Session.easy` decides, `Session.pick` takes both versions; it is remembered like the steering, not in the save.

| | Plain | Easy |
|---|---|---|
| Pointer at the margin | never | to whatever is next |
| His thoughts | what he feels or what has just happened | also what to do next |
| Bubbles over people | what they want | also what for |
| Key prompts | until used twice, then only for what is new | always |
| Rings at the margin | sounds of the world, in both | |

New things are hinted at by people, places and pictures in the world first. Only then comes a sign.

## The chain: getting some sleep

He cannot sleep because the camp drums. One chain through every area, each step made by the one before it. No words anywhere: drawn keys, thought bubbles, marks over heads, and in the easy game one picture at the margin that points to whatever is next (`where` in `jungle.ts`).

1. **Gate.** The guard fills the only way into the camp and shakes his head, wig or not.
2. **Granny** in the glade to the west calls. Two foods buy the wig. In the easy game she also shows what it is for: the bread, and who is waiting for it.
3. **A frog** from any pond, put down within 14 m of the gate, sings: the guard moves out for good and sits with his frog under the trees east of the gate (`FROG_SEAT`). The way into the camp stays open from then on. Bread from the kitchen window. There is one way in and out; the old path in the west ends in a hollow.
4. **Caves.** Bread for the hungry one. Three children poke the armoured one, who therefore cannot sleep. Three shadow pictures bring them to the fire one by one, and there the shadow tells them the story: egg at the crocodile, warm stones at the volcano, somebody with a hard head, the drum, sleep. The story stays on the wall. As soon as they sleep the armoured one yawns, turns round and lies down by the wall, and the way to the outlook is free.
5. **Swamp.** Three little crocodiles for the egg.
6. **Volcano.** Egg into the ring of warm stones, lie down beside it, lie awake through a day and a night. Somebody hatches, sees the burnt stump (`STUMP`) and runs into it before he does anything else: it falls away from him, and the key is shown. That is how the player learns what a hard head is for.
7. **Camp.** Past the guard once more. The drum hangs on a totem of the same shape as the stump, broken top and all. The friend rams it, the whole camp runs after him to the water, he comes back alone. The totem leans, and the loop comes off over its top once the neck is right up.
8. **Home,** drum down, sleep, the friend beside him. The credits are pictures of everybody he met.

- **Camp** (`src/game/layout.ts`): a rocky hollow on high ground with one gate (`GATE`). Caves with a mouth for people, two of them with a kitchen window whose broad sill a long neck can reach, ridges of boulders, a rim of crags, three fires with smoke that show from afar where the camp is. All of it lies 3 m higher than the land around (`HIGH`). In the south it is a slope that he climbs to the gate, and uphill he gets slower; before the gate lies a forecourt of trodden earth. Towards the people's road the high ground ends in a face of layered rock (`face.ts`, made ahead into `wall.bin`) that runs from the gate into the mountain. He can walk right up to its foot, but not climb it. Beside it the camera stays on the open side, so that no rock comes between it and him.
- **The guard's place** is an obstacle for the hero only (`his`), and gone while he is away. A frog that sings within 14 m draws him off for good, a glowcap in the dark or a loud knock of the friend's head for a while. He steps aside to let the hero out. He never hunts, or the hero himself would be the best lure.
- **Sleepers** wear wool over their ears and hear nothing. The chief drums day and night.
- **Senses** (`senses.ts`): body and head are seen separately. Reeds hide what is inside and lower than they are, rock hides everything behind it. At night only firelight gives him away. Running is loud, the drum covers noise.
- **Disguise:** worn, nobody grows suspicious of him and steps are ignored, as long as he behaves like a person. Running, a neck held high, camp food in the mouth or being closer than 3.4 m gives him away again. Once a hunt is on it does not help. A catch knocks it off; it lies where he is dropped. What tells the player: people who see him wonder for a moment, then wave ("a man, how nice"); over his head stands a man (easy: the wig and a tick), or what is wrong and an exclamation mark; and the wig slips a little to one side as long as something is wrong and somebody near can see it.
- **Finding the way** (`walker.ts`): straight on and round small things; whoever gets nowhere or goes in circles plans a route once.
- **The friend** (`friend.ts`) hatches from the egg (`caves.brood`), follows, and rams on F: boulders, the totem, anything with a knock. His first run, into the stump, is his own idea: he waits until the player can see the stump, and goes round whoever stands in the way (`Friend.dash`). Netted or caught, the egg goes back to the crocodile; dropped, it stays where it is.
- **Granny's corner** (`CORNER`): fire, tent, bench and wig stand, a hide on a frame, stacked wood, in a half ring open to the viewer. Her price: two foods of any kind, but not the bread; she shakes it off with a picture of a melon.
- **The bread** from the kitchen window belongs to the hungry one at the caves (user, 2026-12-26). The wig makes fetching it much easier but is not enforced. There is only one bread at a time: eaten, she bakes another until he has had his; caught with it, it is back in the window.
- **The kitchen:** a real room in the rock with a stove whose light jumps on the walls. The girl bakes with her back half turned, and is proud of her loaf: nose over it, hands behind her back. Every few seconds she looks out; if she sees a dinosaur she dives under the sill, if she sees the wig she waves. She is no danger and calls nobody.
- **Signs:** whoever catches him hammers in the next "keep out" sign (`SIGNS` in `layout.ts`) while he gets up, dusts off his hands and stomps home, blind to everything else meanwhile. Four in all, bigger and crosser each time, in two staggered rows beside the way to the camp. From the fifth catch on the last one gets another beating.
- **Lying awake:** as long as the camp has its drum there is no sleep, only waiting. In his nest he lies with his eyes wide open, every beat jolts him, and the hands of a clock run on to the next part of the day. Without the drum he really sleeps.
- **Two dinosaurs** do not fit in one place: the friend gives way to the hero's body (`Friend.yield`).
- **Nest:** a bowl with a straw bed, a woven rim and leaves; lower in front, so that his feet stay clear.
- **Firelight** at night has three steps, ember orange at the flame. Fires are painted from the start, so the light has a visible source.
- **Cavemen** (`caveman.ts`, numbers in `RULES`): suspicion fills, then alarm, chase, lunge, search, shrug. They start fast and tire, so a chase can be won by distance or by breaking the line of sight.
- **Fairness:** a catch costs what he carried and nothing else, with 12 s of grace after it. Granny's fire is a safe place. Outside the gate nobody lays a hand on him: whoever is after him stops within reach, gets his breath back and goes home (`Ctx.out`).
- **Saving:** every few seconds and at each step, never in a chase, in `localStorage` under `sauropod.save`.

## Rules everywhere
- **What he holds in his mouth:** whoever takes something from him gets it only when his head is where it is taken, near the ground or level with the hands. Otherwise F lays it on the ground before him, or, with his head up, he opens his mouth and it falls.
- **No invisible walls.** What stops him is something he can see and understand: rock, water, a thicket.
- **Paths** start and end at a place or at another path. Nothing solid stands in one, and one crosses water only at a ford. `check --only=lines` proves it.
- **iPad with a keyboard** works like a computer with a mouse: the neck by finger, everything else by keys, and the drawn hints show a hand instead of the mouse. `node tools/touch.mjs` tries it.

## Regions
**Lines:** places, ways, water and what stops him have their coordinates in `src/world/lines.ts` and nowhere else. The land files say how the ground is shaped along them. How a way lies on the ground (its bends, its uneven width, whose earth it is) comes from one place, `src/world/ways.ts`, and what is painted, where he can walk, what grows beside it, the map and the check all ask there. The people's roads are trodden brown earth, his own ways are pale with grass in the middle. Trails (`TRAILS`) are only a line of lower plants, and no sign leads to them. One is more: the trail behind the nest (`NEST_TRAIL`) is the only way to the caves. It starts as a gap in the ferns with bent leaves and a print, gets wider and browner every few metres (`grows`) and is the people's road by the time it passes the foot of the rock face. In the easy game the pointer leads along it. `check --only=lines` fails when a way ends nowhere, crosses water without a ford or has something solid in it.

What is true everywhere is in `src/game/session.ts`: the day, the save, his mouth and what is in it, thoughts, lamps, the sheet on top. What belongs to one place is in its region: `jungle.ts` (clearing, camp, friend, wig, drum, ending) and `swamp.ts`. To add one:
1. Its land: a `Ground` (`src/world/ground.ts`) like `MARSH` in `marsh.ts`, added to `GROUNDS` in `terrain.ts`. If it reaches past the present sheet, `buildTerrain` and `Reveal` must grow too.
2. Its rules and people: a class that implements `Region` (`src/game/region.ts`), added to the list in `regions.ts`. Methods it does not need are left out.
3. What it remembers: a `Part` with `fresh` and `read`, under its own name in `State` (`save.ts`). `MIGRATE` is not needed for a new part, only when an old field changes its meaning.
4. Its things in `LOOT`, its people in a table of its own, and its planting, called from `plantAll` in `homewood.ts` as `bog.ts` is.

Watchers share `watch.ts`, being caught `thrownout.ts`, the hours of night `src/core/clock.ts`.

## The swamp: only his neck
East of the clearing, round the south side of the pond; open from the first minute. The ground gets wetter over the last twelve metres. The stream opens into the frogs' pool, and in the east the water leaves behind a jam of fallen cypresses. Its place and pools in `src/world/lines.ts`, who and what is where in `src/world/marsh.ts`, planting in `src/world/bog.ts`, rules in `src/game/swamp.ts` (`BOG`), saved under `swamp` in the same save.

- **Mechanic, only possible here:** deep water swallows the body, so the neck is all there is of him. Up: a periscope that sees far and is seen from far. Level or low: hard to see. Down: under, on one breath (11 s, five bubbles), and the water is wiped off the page round him so that the bottom shows. Out of breath he pops up. Rejected: a living island to ride (B: a vehicle, says nothing about the neck) and marsh gas (C: needs a new verb).
- **The heron:** hold still in deep water and it takes him for a post. With a heron on his head nobody looks twice. The fisherman shows it when he is near: he turns to look and thinks of a post with a heron on it, and a tick. Only sneaking keeps it; walking, running or ducking scares it off, and the key for sneaking says so when it lands, until he has moved with it once.
- **The crocodile mother** lies low and heavy on her elbows, has more teeth than anybody and is mostly worried. She calls with her mouth wide open. She misses three children, and for want of them sits on an egg that is not hers. Bubble: three little ones for the egg, a tick for each that is back. They sit in sunk wicker traps marked by red gourd floats; duck and bite. They swim behind him in a row and walk over land. Close to her they go home one after the other. After the third the egg rolls out in front of her.
- **The fisherman** poles his raft round, is after the monster and has drawn it. Suspicion, alarm, a ring on the water where the net will land, throw. Duck and he hauls in the first one empty. Then he has learned: he follows the bubbles, waits over them with the net up, throws quicker at whoever comes up in front of him, and that net sinks, so the ring has to be left. **Staying put gets him caught, swimming off under water does not.** Bubbles give him away up to 6.5 m; short peeks add up. Caught: a bare page, "not a fish", and he lies on the nearest of three banks; the only cost is what he carried in his mouth (things of the camp are back in their place, his own fruit grows again). No nets near the crocodile mother. Put his own fish down beside him and he is content for 50 s. Come up under the raft and the man goes in the water, stays wet for 15 s and loses a fish.
- **Secrets (4, counted in stars):** a drowned relative, still standing; four frogs that sing to his neck, up and down nine times (call and response: their bubble shows the notes so far and the next move, a hint over his head shows how); the island that looks back, a staring match; the fisherman's three portraits, each bigger than the last.
- **What changes elsewhere:** the egg is what the friend comes out of. Frogs can be carried off; put down in the camp one croaks and somebody goes to look, then it hops home. The fish is a fourth kind of food for granny's rug. Her call shows as a crocodile in a ring at the margin.
- The friend does not swim. He waits where the water begins. A trail on the north side (`FERNWAY`), only a gap in the plants, leads over the lower ford to the people's road. No road leads from there to the camp.

## The caves: his shadow is bigger than he is
`src/world/stone.ts` (shape), `src/world/cavern.ts` (what stands there), `src/game/caves.ts` (rules, all numbers in `DEN`), `src/game/mural.ts` (the painted wall).

- **No stealth** (user, 2026-12-26: "gets boring after two areas"). Nobody there watches, hunts or catches him.
- **Room to breathe** (user, 2026-12-26: the world must not feel packed). About 26 m lie between the camp's rim and the clearing before the caves, and the camp's rock face stands between them. The way from the nest to the caves winds: the forest thins out, granite comes through, stones with a red hand mark it. The next region should keep the same distance.
- **The stream** (`stream.ts` shape, `brook.ts` water and planting) comes from a tarn on the mountain, falls down the cliff in three steps, runs through the forest, over the way from the swamp and into the frogs' pool, where it gets wide and slow. A ford of flat stones (`FORDS`); ankle deep, so everybody can cross. It is heard at home as a ring at the margin. It is a `Ground` of its own whose water has a height along its course (`surface`).
- **The mountain** (`mountain.ts`, its foot in `MOUNTAIN`) is a solid body over hall and tunnel, with two holes: the mouth and the rock gate (`GATES`). `node tools/around.mjs` proves it. In the clearing before it the camera steps back and looks up.
- **Three places in a row:** a grass clearing under a waterfall, with bare rock only at the mouth, a dark hall, and an outlook over the volcano, where the next region will begin. Hot springs and the geyser are only at the outlook, where the volcano is.
- **The mechanic, only possible there:** one big log fire (`FIRE`) in the middle throws his real shadow (rendered from the flame, so it is his true outline) over the floor and up a painted wall. Near the flame it is a monster, near the wall it is small. Neck and place are the controls; there is no new key. Rejected: finding the way by echo (hides the picture), carrying light in the mouth (kept as the glowcap).
- **The hungry one** sits in the mouth of the cave and thinks of bread. With it he goes to his fire outside and waves from then on.
- **The three children** poke the armoured one. Their father shouts, gives up, and runs to the wall to draw instead. He is so short-sighted that he only ever sees the shadow. He draws an outline in chalk; whoever fits his shadow into it and holds it for a second gets painted, and one child leaves its stick, runs along the wall between him and his picture, hops once and sits down on the mats beside the fire. The three outlines are measured from real poses (`node tools/poses.mjs` writes `poses.json`), so they can always be reached; after moving the fire, the wall or `SPOTS`, run it again. Finished pictures stay as big as his shadow was and where it was (user, 2026-12-28); only a head that lay on the floor is put at the foot of the wall.
- **The story** (`TALE` in `mural.ts`): five pictures made of the same drawings as the bubbles, shown one after the other and left on the wall, two to the left of the neck in the second great picture and three to the right (`TALE_X`). The only place in the game that can say what the egg is for.
- **The kitten,** sabre teeth and all, sits on a glowcap. It hunts the shadow of his head. Four pounces, and it follows him; led to the mats it curls up with the smallest child, who cannot sleep for the bats.
- **The armoured one** lies in the only way out, within the light of the fire. Once nobody pokes him he makes room by himself when the hero comes near; no egg, no key.
- **The outlook:** a ring of stones in the steam (`BOWL`). The one geyser, flat in the ground with coloured rings (`VENT`), spits an egg out again; the basins are calm. The only way there and back is the tunnel.
- **Five secrets:** the kitten in bed, the print of his nose among the hands, a bat that takes his head for a good place (a poke with the head only wakes them), the herd that runs while he carries the light past it, and the hot spring that is just right.
- **What it changes elsewhere:** the glowcap from the hall is a lure for the night and needed for nothing. Put down outside, one glows for 45 s. At night whoever is awake within 17 m walks up to it and sees nothing else: guard, sweeper, and the fisherman from his raft. By day nobody cares.
- **Seen from outside:** the cliff and everything tall in front of the hall lift off the page once he is inside. In the dark the page turns over: black ink all over, lines scratched out of it.
