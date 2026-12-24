# Design (current stage: look-and-feel test)

- **Neck:** the mouse (or right stick, or R/F and Z/X) says where the head should go; each joint is a spring, softer towards the head. Up stretches him and reveals more of the map. It follows the mouse on screen whichever way he faces, and his chin cannot enter the ground.
- **Gaits** are data (`src/hero/gaits.ts`): idle, sneak, walk, run. Feet lock to the ground. Phase and gait follow the speed he really has, never the keys. The run is seven hand-set poses (`src/hero/run.ts`).
- **Obstacles:** he slides round small ones, pushes through soft plants and saplings, and stops with a sigh at large ones. A leg never reaches past 1.1 times its length; the foot is replanted instead.
- **Nothing hides him:** a tree in the way dissolves to a pale ink outline.
- **He never emotes.** Slow blinks, sighs, a bored tail.
- **Birds judge speed.** Sneaking gets you much closer. First hint of stealth, no UI needed.
- **Exploring is painting:** colour washes in around body and head; plants plump up as it arrives.

Controls: W/S walk ahead and back up, A/D turn him (from his point of view, whatever the camera does), Shift run, Space/C/Ctrl sneak, mouse (or a finger) neck, E mouth, Q/T camera, Esc pause. V switches the keys to directions on the screen, where up means away from the camera; the gamepad stick always works that way. The choice is remembered.

Adding a plant: one entry in `SPECIES` (`src/world/plants.ts`) and one line in `src/world/clearing.ts`.

## The slice: getting some sleep

He cannot sleep because the camp drums, so he steals the drum. Wake, eat the hanging fruit, steal the forager's lunch, trade three foods on granny's rug for a terrible disguise, meet the friend, fetch their "egg" from a kitchen window, have them headbutt the post the drum is tied to, carry it home, sleep. No words anywhere: drawn keys, thought bubbles and marks over heads.

- **Camp** (`src/game/layout.ts`): a rocky hollow. Caves with a mouth for people, two of them with a kitchen window whose broad sill a long neck can reach, ridges of boulders, a rim of crags, three fires with smoke that show from afar where the camp is.
- **Senses** (`senses.ts`): body and head are seen separately. Reeds hide what is inside and lower than they are, rock hides everything behind it. At night only firelight gives him away. Running is loud, the drum covers noise.
- **Disguise:** worn, nobody grows suspicious of him and steps are ignored, as long as he behaves like a person. Running, a neck held high, camp food in the mouth or being closer than 3.4 m gives him away again. Once a hunt is on it does not help. A catch knocks it off; it lies where he is dropped. What tells the player: people who see him wonder for a moment, then wave ("a man, how nice"); over his head stand the wig and a tick, or the wig, what is wrong and an exclamation mark; and the wig slides off to one side as long as something is wrong.
- **Finding the way** (`walker.ts`): straight on and round small things; whoever gets nowhere or goes in circles plans a route once.
- **The egg:** it stands on the sill of a kitchen: a real room in the rock with a stove whose light jumps on the walls. The girl inside cooks with her back half turned and thinks of a fried egg. Every few seconds she looks out; if she sees a dinosaur she dives under the sill, if she sees the wig she waves. She is no danger and calls nobody. The sill is too high for the friend. While he waits he jumps for it, rams the rock, sees stars, and then asks the one with the neck.
- **Signs:** whoever catches him hammers in the next "keep out" sign (`SIGNS` in `layout.ts`) while he gets up, dusts off his hands and stomps home, blind to everything else meanwhile. Four in all, bigger and crosser each time: small, larger, a portrait, a huge one with bones and tally marks. From the fifth catch on the last one gets another beating.
- **Lying awake:** as long as the camp has its drum there is no sleep, only waiting. In his nest he lies with his eyes wide open, every beat jolts him, and the hands of a clock run on to the next part of the day. The chief drums on in his sleep. Without the drum he really sleeps.
- **Two dinosaurs** do not fit in one place: the friend gives way to the hero's body (`Friend.yield`).
- **Nest:** a bowl with a straw bed, a woven rim and leaves; lower in front, so that his feet stay clear.
- **Firelight** at night has three steps, ember orange at the flame. Fires are painted from the start, so the light has a visible source.
- **Cavemen** (`caveman.ts`, numbers in `RULES`): suspicion fills, then alarm, chase, lunge, search, shrug. They start fast and tire, so a chase can be won by distance or by breaking the line of sight.
- **Fairness:** a catch costs what he carried and nothing else, with 12 s of grace after it. Granny's fire is a safe place. The forager goes home once his lunch is gone.
- **Saving:** every few seconds and at each step, never in a chase, in `localStorage` under `sauropod.save`.
