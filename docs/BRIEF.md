# Brief

**A record, not kept up to date.** The original brief, before anything was built. How the game works today is in [DESIGN.md](DESIGN.md).

## What we are making
A small open-world stealth-comedy adventure that runs in the browser. You are a
weary young sauropod: far too big to be sneaky, and convinced he is sneaky anyway.
You pilfer food from cavemen, wear terrible disguises, befriend other dinosaurs,
and slowly open up a prehistoric world of jungle, swamp, caves and volcano.

The reference for *feel* is Sneaky Sasquatch: a dense, playful world, low-stakes
stealth, silly jobs and disguises, and always something to poke at. Take the
spirit only. Characters, missions, names, UI and jokes must be our own.

Quality target: a stranger who sees one screenshot asks what game it is, and a
stranger who plays for ten minutes doesn't want to stop. Get there through a strong
style, excellent feel and density. A small world full of surprises beats a large
empty one.

## The hero
`docs/concept/hero.png` is the source of truth. Look at it before any work on him.
- Chunky body, thick pillar legs with visible toenails, long upright neck, small
  blunt head, short tapering tail.
- Heavy half-closed eyelids, bags under the eyes, flat and slightly downturned
  mouth. He is tired and deadpan. He never mugs for the camera; the comedy comes
  from his lack of reaction.
- Confident black ink outline of uneven width, small hatching strokes in the
  shadows, dusty mauve watercolor that pools, granulates and spills past the line.

He must be recognizable as this drawing from the gameplay camera, in motion.

## The signature mechanic: the neck
The neck is the toy, and what makes this game its own. The player controls it
separately from the body:
- Raise it to scout over the canopy, at the cost of being seen.
- Lower it to hide in ferns, or use it as a periscope in the swamp.
- Snake it through a hut window or over a fence to grab things while the body
  stays outside.
- His body can be perfectly hidden while his neck very obviously is not.

Moving, sneaking and using the neck must be fun in an empty gray room before we
build content on top of them.

## The loop
Scout, sneak, steal or forage, get chased or get away, then eat or trade the loot
for disguises, tools and favors, which open new places and new trouble.
- Cavemen have routines, vision, hearing, suspicion and memory. The player must be
  able to read all of it from body language and simple marks, without a tutorial.
- Being caught is funny and costs little. Never a game-over screen.
- Every other dinosaur is a character who wants something, not a generic mob.
- A day and night cycle changes who is where and what is possible.
- Systems should interact. Prefer five that combine over fifteen that don't.

## The world
One continuous world, no menus between regions. Each region has its own palette,
silhouette, inhabitants, and one thing you can only do there.
- Jungle (home): dense cover, a caveman camp at the edge.
- Swamp: wading, periscope neck, fog, things under the surface.
- Caves: darkness, light sources, cave paintings, tight spaces for a long neck.
- Volcano: heat, ash, moving lava, vistas over everywhere you have been.
- Caveman village: the densest stealth space and the home of the disguise jokes.

## Art direction: a living ink-and-watercolor painting
Real-time 3D that reads as a hand-painted picture-book page, not as 3D with a filter.
- Ink outlines with varying weight, hatching in the shadows, pigment that pools at
  edges, granulation, washes that miss the line a little, paper grain.
- The distance dissolves into bare white paper instead of fog. Leave white space on
  purpose.
- Undiscovered places are bare ink on paper. Color washes in as he explores them.
- Write a color script: one limited palette per region and time of day. Mauve is
  reserved for the hero, so he always reads instantly.
- Everything lives: foliage bends as he pushes through, water reacts, footprints
  stay, small animals flee, ash and pollen drift.
- UI is part of the page: hand-drawn, minimal, mostly absent.

Known traps in this style. Check for each one explicitly:
- paper or brush texture stuck to the screen and sliding over the world as the
  camera moves
- outlines that flicker, pop or turn to noise at a distance
- everything equally detailed, so that nothing reads
- generic low-poly toon shading with a paper overlay on top
- beautiful stills that fall apart in motion

## Camera and controls
Elevated follow camera, composed like an illustration, with gentle automatic framing
and limited player rotation. It pulls back when the neck goes up. Keyboard and mouse
plus gamepad, with input abstracted so that touch can be added later.

## Tech
- TypeScript, Vite, Three.js. Choose the renderer path (WebGPU or WebGL2) after a
  short spike with the actual painterly shader, and record why.
- You choose the rest. Prefer few dependencies. Check current docs rather than
  relying on what you remember of an API.
- Data-driven content: adding an item, a disguise, a character or a quest must not
  require engine changes.
- Saves are versioned and survive updates.
- Budget: 60 fps at 1080p on a normal laptop, first playable frame in under 5
  seconds on broadband, no frame-time or memory growth over a 30-minute session.

### Assets
- The hero and the main creatures need real modeling, a rig and expressive
  animation. If Blender MCP is connected, use it for them and export GLB. Keep the
  Blender scripts or .blend files in the repo so that every asset can be regenerated.
- Without Blender, build skinned meshes in code to the same standard.
- Foliage, rocks and terrain are probably better generated in code and instanced.
- No third-party assets without asking me first.

### Sound: later, but prepared
Ship silent. Gameplay emits semantic events (`footstep {surface, weight}`,
`caveman.suspicious`, `region.enter`) through one event bus, with a no-op audio
service subscribed to it. Keep a list of all events in `docs/AUDIO_EVENTS.md`.
Adding sound later must not touch gameplay code.

## How you check your work
Nothing is done because the code looks right. It is done when you have seen it and
played it in a real browser.

**Build the instruments first.** Before any content, create:
- A dev-only debug API: teleport, set time of day, fix the random seed, freeze and
  step time, force AI states, jump to named camera bookmarks.
- One command that captures all bookmarks into a contact sheet.
- One command that records short sequences as frame strips, because stills cannot
  show you animation, camera or feel.
- One command that plays through real keyboard input rather than by calling game
  functions, and reports counts: stuck time, clipping frames, detections, quest
  completion, console errors.
- One command that measures frame time, draw calls, triangles and memory. Use a
  headed browser with the real GPU. Headless software rendering gives meaningless
  frame rates.
Keep each of these to about a minute or less.

**The loop, for every visual or system:**
1. Say what good looks like, concretely, before building.
2. Build it. Look at it and play it in the browser.
3. Give a fresh subagent only the captures, `hero.png` and the art direction above,
   not the code or your explanations. Ask it for the three things that most make
   this look or feel amateur, and for a score per rubric line.
4. Fix the biggest problem first. Recapture from the same bookmarks and compare
   before and after side by side.
5. Repeat until the bar below is met. If two rounds in a row bring no clear
   improvement, change the approach instead of tuning the numbers.

**Rubric (1 to 10, where 7 is a decent game jam entry and 9 is a celebrated indie
release):** hero fidelity, painterly rendering, composition and readability,
animation, movement feel, stealth clarity, world density, humor and charm,
performance.

**The bar:** every line at 8 or higher from a fresh reviewer, no console errors, and
performance within budget. Never lower the bar or reword the rubric to pass. If
something can't get there, say so and show me.

Small fixes don't need the full loop. Use judgment.

## How we work
- `docs/DESIGN.md`, `docs/ART_BIBLE.md` and `docs/PROGRESS.md` are your memory across
  sessions. Keep them short and current. PROGRESS holds the state, the next step,
  known problems, and what you tried that did not work.
- Commit at every working state. The main branch always runs.
- Decide small things yourself and note them. Ask me about anything that changes the
  character, the core mechanic or the art direction.
- One agent owns the shaders and the art bible. Parallelize content only after the
  vertical slice is approved.
- Finish and polish before you widen. No placeholder content outside the current
  stage.