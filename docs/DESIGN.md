# Design (current stage: look-and-feel test)

- **Neck:** the mouse (or right stick, or R/F and Z/X) says where the head should go; each joint is a spring, softer towards the head. Up stretches him and reveals more of the map. It follows the mouse on screen whichever way he faces, and his chin cannot enter the ground.
- **Gaits** are data (`src/hero/gaits.ts`): idle, sneak, walk, run. Feet lock to the ground. Phase and gait follow the speed he really has, never the keys. The run is seven hand-set poses (`src/hero/run.ts`).
- **Obstacles:** he slides round small ones, pushes through soft plants and saplings, and stops with a sigh at large ones. A leg never reaches past 1.1 times its length; the foot is replanted instead.
- **Nothing hides him:** a tree in the way dissolves to a pale ink outline.
- **He never emotes.** Slow blinks, sighs, a bored tail.
- **Birds judge speed.** Sneaking gets you much closer. First hint of stealth, no UI needed.
- **Exploring is painting:** colour washes in around body and head; plants plump up as it arrives.

Controls: WASD/arrows move, Shift run, Space/C/Ctrl sneak, mouse (or a finger) neck, E mouth, Q/T camera, Esc pause. Up always means away from the camera, also after turning it.

Adding a plant: one entry in `SPECIES` (`src/world/plants.ts`) and one line in `src/world/clearing.ts`.

## The slice: getting some sleep

He cannot sleep because the camp drums, so he steals the drum. Wake, eat the hanging fruit, steal the forager's lunch, trade three foods on granny's rug for a terrible disguise, meet the friend, fetch their "egg" out of a cave, have them headbutt the post the drum is tied to, carry it home, sleep. No words anywhere: drawn keys, thought bubbles and marks over heads.

- **Camp** (`src/game/layout.ts`): a rocky hollow. Caves with a mouth for people and a hole for a neck, ridges of boulders, a rim of crags, three fires with smoke that show from afar where the camp is.
- **Senses** (`senses.ts`): body and head are seen separately. Reeds hide what is inside and lower than they are, rock hides everything behind it. At night only firelight gives him away. Running is loud, the drum covers noise.
- **Cavemen** (`caveman.ts`, numbers in `RULES`): suspicion fills, then alarm, chase, lunge, search, shrug. They start fast and tire, so a chase can be won by distance or by breaking the line of sight.
- **Fairness:** a catch costs what he carried and nothing else, with 12 s of grace after it. Granny's fire is a safe place. The forager goes home once his lunch is gone.
- **Saving:** every few seconds and at each step, never in a chase, in `localStorage` under `sauropod.save`.
