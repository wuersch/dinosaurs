# A second look: impressionism

Assessment and trial, 2026-12-30, branch `impressionism`. Nothing here is decided. The ink look is the default and stays as it is; there is no setting and no unlock.

**See it:** `npx vite --port 5199 --strictPort`, then `/?skip&look=strokes` or `/?skip&look=pass`. Keys while playing: 7 ink, 8 pass, 9 strokes (dev only). Pictures: `docs/impressionism/`.

## How the current look is built, and what a second one can use

| Part | Where | For a second look |
|---|---|---|
| World, animation, culling, wind, dissolving trees | `src/world`, `src/hero`, vertex shaders | Reuse as it is |
| Picture layers: wash colour and density, ink, hero mask, depth | `Pipeline`, `put()` in `glsl.ts` | Reuse. They hold enough to paint from |
| Shadow maps, reveal map, page end | `shadowAt`, `revealAt`, `paintAt` | Reuse |
| Pigment as density on white paper, blur, bleeding, halo, grain | composite in `pipeline.ts` | Replace: paint on canvas is opaque |
| Colour script by hour, swamp and cave | `MOODS`, `BOG`, `DEN` | Replace with light, shade and sky colours |
| Hulls round everything | `uHull` meshes | Switch off. Saves 50 to 70 draw calls |
| Ink inside surfaces, hatching | plant, rock, hero shaders | Ignore, except eyes and mouths |
| Colour that thins out with distance | `washFade` | Switch off (`OIL`, a compile-time switch); air is put in afterwards |
| Firelight, lamps, glow, dark of the hall | composite in `pipeline.ts` | **Has to be written again**, it lives in the part that is replaced |
| Menu paper, portrait, title | `Pipeline.margin`, `portrait` | Needs its own answer |

## Three approaches

"Run" means one of this size. Times: M4 MacBook Air, 1920x1080, visible window, `tools/lookscost.mjs`. The limit is 16.7 ms.

| | A. A pass over the picture | B. Strokes on the things | C. New materials |
|---|---|---|---|
| What | One full-screen shader lays three sizes of strokes, held to the world by depth | Real strokes sown on every surface, moved by that thing's own vertex shader, coloured from the picture beneath | Every surface shader paints its own dabs |
| State | Built, trial | Built, trial | Not built, a judgement |
| Pond (ink 10.0 ms) | 15.4 ms | 15.3 ms | perhaps 9 to 13 ms |
| Path (ink 6.8 ms) | 12.0 ms | 11.6 ms | - |
| Nest (ink 8.9 ms) | 14.2 ms | 14.0 ms | - |
| First use | about 0.3 s | about 1.5 s, sowing and shaders | a second set of shaders |
| Download | about 10 kB for A and B together | same | perhaps 20 to 30 kB |
| Memory | a few screen-sized targets | **556 MB of strokes now**, 472 of it rock. Target under 80 | little |
| iPad (nothing measured) | Fill rate is the risk: it would run at a reduced sheet | Not possible with today's memory. After the repair the vertex load is the risk | Best of the three |
| Work for the whole game | **4 to 5 runs** | **7 to 9 runs** | **10 to 14 runs** |
| What can go wrong | Stays a filter: strokes ignore form, faces break | Memory, crowded places over the limit, small things lost | Edges stay cut out like 3D, and every later change is made twice |

B for the whole game, by run: 1 rock in pieces, packed strokes, culling, cost; 2 light: night, fire, lamps, glow; 3 the hall and its wall pictures; 4 canvas, first drawing, colour arriving, edge of the world; 5 him, people, things to pick up; 6 water, stream, falls, pools, steam; 7 menu, title, signs, switching, setting; 8 review over all bookmarks. One in reserve.

## The trap: strokes that stick or flicker

`tools/looksmove.mjs` steps the camera aside and finds small patches again.

| | Off from the world, median (pond / path) | Stuck to the screen | Pops (pond / path) |
|---|---|---|---|
| Ink | 0.5 / 0.6 px | 0% | 7.0 / 4.1% |
| A, pass | 0.4 / 0.5 px | 0% | 5.9 / 5.9% |
| B, strokes | 0.4 / 0.5 px | 0% | 2.7 / 3.2% |

That is a sideways step in still time. Turning the camera was not measured; A's strokes lie in the plane of the picture and will swim then. In B, strokes come and go at his feet and where a shadow's edge moves.

## Three questions

1. **What becomes of the ink lines?** They go. An edge is where a warm colour meets a cool one, and strokes hang over it. Eyes and mouths stay as touches of the darkest blue. What stands beside him turns lighter and yellow-green, which does the work of his outline.
2. **What are bare paper and colour washing in?** A primed canvas, warm and unevenly rubbed, with a thin blue-grey brush drawing of what stands there. Where he looks, the strokes land one after the other, large ones first. The trial has the canvas, but the drawing is lost in it (`places.jpg`, bottom row). That is a fault for play too: unexplored places must stay readable.
3. **How does he stay the only mauve one?** Shadows are cobalt, ultramarine and blue-green, never violet. A guard (`notHis`) turns any colour near his to blue unless it is his. His own shade may hold violet, and grass and sky shine back in it. By day this holds. **At night it does not yet:** the water goes violet.

## What needs its own treatment

- **Dusk:** works already, and is the best hour of this look.
- **Night:** too light and violet, without lantern, fire and wisps.
- **Caves:** the worst place. The hall is as bright as day and the pictures on the wall, which the story needs, cannot be read. Fine strokes there, or the pictures drawn over the paint.
- **Volcanic area:** the ground is close to right, a little too yellow. The beds, which are approved, dissolve; strokes should lie along them. The volcano sinks into the sky.
- **Water:** pond and swamp are done as a trial (reflections searched in the picture, so what is outside it is invented). Stream, falls, hot pools and rings are not.
- **Steam and smoke:** smooth white patches without strokes.
- **Fireflies:** lie over the picture and run as before; not looked at.
- **UI:** signs over heads, menu and handwriting are ink on paper. Proposal: leave them; the menu's paper could be a sheet pinned to the canvas.
- **Edge of the world:** strokes get sparser until bare canvas. Not built.
- **Small things to pick up:** fruit and basket turn into dark spots. They need finer strokes and purer colour.

## Side by side in the code

- `src/render/oil.ts` holds everything. It does not exist until asked for, so nobody pays for it in the ink look.
- `Pipeline.look` switches at any moment: `null`, `'pass'` or `'strokes'`. World, hero and saves know nothing of it.
- Shared materials are compiled with `OIL` while it paints and without it afterwards, so the ink look's shaders keep their own text. A first version used an `if` instead, and that alone changed up to 39 pixels in a picture.
- New things in the world get strokes by themselves, sorted by kind. That is what keeps B affordable: no place had to be painted by hand.
- Price: every later change of look has to be checked twice.

## The blind judgement

A fresh reviewer saw five pictures and the direction, nothing else. It saw him as he was before the last correction; he has since got larger strokes, flatter shading and colours from the grass. Nobody has judged that version.

- **B at the pond:** a painting (65% sure). **B at dusk in the pond:** a painting (70%), the most convincing.
- **B on the path:** the ground is a painting, he is a model; as a whole a filter (65%).
- **A at the pond:** 3D with a filter (75%).
- **What gives it away, worst first:** he is modelled and not painted; strokes are equally long, dense and crisp everywhere, with no rest for the eye; 3D shows through at the raft, the cast shadow and the cut-out trunk.

## Recommendation

B, and only as a reward after the ending, for the computer first. Do run 1 alone and then decide again: it settles memory and cost, which could end the idea, before anything is spent on beauty. Not A: it costs as many milliseconds and looks like a filter. If there is time for only one more thing in the game, sound does more for it than this.
