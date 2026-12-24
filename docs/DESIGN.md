# Design (current stage: look-and-feel test)

- **Neck:** the mouse (or right stick, or R/F and Z/X) says where the head should go; each joint is a spring, softer towards the head. Up stretches him and reveals more of the map. It follows the mouse on screen whichever way he faces, and his chin cannot enter the ground.
- **Gaits** are data (`src/hero/gaits.ts`): idle, sneak, walk, run. Feet lock to the ground. Phase and gait follow the speed he really has, never the keys. The run is seven hand-set poses (`src/hero/run.ts`).
- **Obstacles:** he slides round small ones, pushes through soft plants and saplings, and stops with a sigh at large ones. A leg never reaches past 1.1 times its length; the foot is replanted instead.
- **Nothing hides him:** a tree in the way dissolves to a pale ink outline.
- **He never emotes.** Slow blinks, sighs, a bored tail.
- **Birds judge speed.** Sneaking gets you much closer. First hint of stealth, no UI needed.
- **Exploring is painting:** colour washes in around body and head; plants plump up as it arrives.

Controls: WASD/arrows move, Shift run, Space/C/Ctrl sneak, mouse neck, Q/E camera. Up always means away from the camera, also after turning it.

Adding a plant: one entry in `SPECIES` (`src/world/plants.ts`) and one line in `src/world/clearing.ts`.
