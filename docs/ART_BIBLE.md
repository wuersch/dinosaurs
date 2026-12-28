# Art bible

**Test for every change:** would this survive as a page in a picture book, and can you still find him in half a second?

## How a frame is painted
Chosen after a spike of two approaches:
- **A, post:** ink from depth/normal/ID edges, Kuwahara washes. Rejected: foliage clogs to black, every edge weighs the same.
- **B, authored (used):** ink is drawn *inside* each surface. Leaves carry their own across/along coordinates; solids get a hull of varying width; his drawn strokes are ribbons modelled in Blender.

1. **G-buffer (MRT, 2x MSAA, 4x if the player wants it):** wash colour + density; ink, two wobble values, hero mask.
2. **Pigment is optical density,** never light. Overlaps multiply. Half-resolution blur drives pooling at edges, bleeding, and the halo of bare paper round the hero.
3. **Composite:** the brush misses the line by a few pixels, granulation settles in the paper's valleys, ink goes on last.

4. **His ink strokes are MIN-blended,** so ink only ever adds and never erases the paint under it.
5. **Shadows:** plants in one 2048 map refreshed every 5th frame (at once when the view or the sun has moved), him in a 1024 map every frame, and in the hall a 1536 map thrown from the fire. His body reads only the plant map; self-shadowing showed as blocky patches.

**Renderer: WebGL2.** Needs only two render targets and instancing, runs everywhere, and meets the budget on the test machine. WebGPU was not spiked, so this is a judgement, not a measured comparison.

## Rules
- Foliage in three sizes with rests between groups. Ink a few focal fronds along their real edges; the rest stay wash.
- In the jungle orange belongs to flowers. Birds and butterflies are blue-grey and straw.
- Fireflies are light, not paint: a small warm dot, few big and many tiny, and round it the night wash is lifted off the leaves with a wandering edge. They lie over the finished picture and are hidden by what stands before them. The only soft light besides the glowcaps.
- Plants stand in masses of one hue. The middle distance is quiet, and what is right behind him is paler still.
- Weary, not cross: the lid is level or drops outwards, never towards the snout. His eyes cheat towards the viewer in profile. Lids close only in a blink, asleep and in the bath.
- His legs are pillars: they squash, they do not fold.
- **Mauve is his alone.** No plant, prop or time-of-day glaze may approach it.
- Detail is spent near him. Veins, hatching and bark fade by pixel size; distance keeps outline, then paper.
- All noise is sampled in world or rest space through a rotated lattice. The paper sheet moves with the ground under the focus point. Nothing is fixed to the screen, except the edge of the menu's paper.
- **The menu's paper** (`Pipeline.margin`): the colour draws back from the right in three washes with a wet rim; the drawing stays, but keeps clear of the words, and so do the fireflies. He keeps his colour. No lamp falls on it; at night and in the dark of the hall it is as dark as a night sheet.
- **The handwriting** (`src/ui/hand.ts`) is no font: a few pen strokes for each letter, drawn for this game. What is chosen gets one pull of ochre, and nothing else does: the word over a group has a line of the pen under it, and a pen has gone round the setting that holds. What stands back is written with a thinner pen, not in grey. A key is drawn as a key, seen a little from above: its face is the bare paper, so that it gets dark with it, its front edge a shade.
- Moss, shade and blots have wandering hard edges. Smooth gradients look like 3D.
- Hatching only where it is dark, with spacing in blended octaves so lines never crawl.
- Unexplored = ink on paper. The wet front is darker than the dried wash behind it.

## Colour script, jungle
| Time | Paper | Glaze |
|---|---|---|
| Morning 8 | warm white | pale straw, 16% |
| Noon 12 | white | none |
| Dusk 19 | cream | split: gold glaze 30%, darks pulled to teal 55% (salmon was tried; it swallowed him) |
| Night 0 | cool grey | slate blue, 62% |

Plants: sap, fern and blue green, olive. Ground: ochre on bare paper. Accents, sparingly: rust, yellow.

## Colour script, swamp
Laid over the hour by `Pipeline.bog`, following the place the camera looks at, so the page changes tone on the way in.
| Time | Paper | Glaze |
|---|---|---|
| Day | greenish cream | sulphur, 24%, darks pulled to bottle green |
| Dawn | same | most mist |
| Dusk | warm straw | gold |
| Night | the jungle's own | slate blue, a little darker than the jungle's; lantern, fire and wisps are the only warm spots |

Plants: sulphur, beard moss, bottle green, peat, a little rust, wool white for the accents. Orange stays with mushrooms and the floats. Silhouette: flared cypress feet, bare boles, flat ragged tiers, hanging moss; reeds as upright blocks; everything else lies flat. Water is dark with long strokes of bare paper, duckweed with crumbling edges, trunks and his neck mirrored as strokes that never hold still.
- Nothing tall stands on the viewer's side of deep water (`fore` in `bog.ts`).
- Lily pads drift aside from where the water is wiped away.

## Colour script, caves
Before the caves: warm sand and cool grey granite, much bare paper; the stream brings the only green, more of it the nearer the swamp. Its water is a flat pale blue with drifting strokes of bare paper, and where it falls it is mostly paper. Hall: umber paper, firelight in three steps, ochre and soot on the wall; where no light falls black ink with pale scratched lines, whatever the hour. Glow is green-blue and cold, and belongs to the glowcaps alone.

From outside the hall is dark up to the foot of its back wall, and the dark arrives together with the colour at the mouth. No paper shows between floor and wall.

## Where the page ends
In the west, the south and the east between swamp and warm ground (user, 2026-12-28).
- The paint gets thin and stops in an uneven line, never straight. Behind it nothing is coloured in any more, wherever he walks.
- Plants and trees go on as ink outlines, sparser and sparser, with thinner lines. Then bare paper.
- No row of things along it: a ring of trunks or rocks round the world looks worse than no border at all.
- Not where something real ends the land: the mountain, the rock face, the swamp's far shore.

## Rock of the mountain
- **Laid down in beds,** thick and thin by turns, never level: they lean and sag. Thin beds are soft, lie further back and are rust; thick ones stand out with a rounded rim. Every bed breaks off along its own line. No even steps.
- **Three washes with hard edges:** bare paper to sand in the light, cool granite on the far side, umber where rock hangs over rock. What lies flat is dusty and pale, with a little lichen.
- **Ink:** a bold broken line where one mass stands before another, dashes along the beds, hatching only under overhangs and here and there in the shade.
- The steps behind are paler than those in front. Moss and wet, dark rock only at the waterfall.
- **The mouth has thickness:** it gets darker inwards in three steps.
- **Colour climbs up the rock** with one closed, wandering edge: no white island stays behind it, no dark patch runs ahead.
- Nothing hangs in the air, and nothing from inside the mountain may show through its skin.

## Colour script, warm ground
Behind the tunnel. The same beds, but every one with a wash of its own: sand, ochre, rose, the thin ones rust. Ground ochre and rose, without blue: at the gate the last blue patches close, then comes plain ochre, then the first rose. No patch changes its colour half way.
- **Hot water is the loudest colour in the game's rock:** blue-green, then straw at the rim, orange, rust down the wall. The one geyser lies flat in the ground with rings of blue, green, straw, orange and rust. The basins are calm.
- Plants are few: rust and orange tufts at rocks and basins, one bare tree against the sky.
- White is only steam, and only over the water and the warm stones, never across a slab; the burnt stump smokes thin and grey. The far end of the lake and the land behind it run out into the paper as mist, without an edge. Horizon: blue-grey volcano, one line of orange.
- At night the gate is lit from within, and its light falls out over the ground: that is the way home.
- **Beside the camp** (fresh reviewer, 2026-12-27, see MAP_PLAN, run "rock"): the camp's rock is grey with moss, brown patches and slanting hatching, this one is cream and hatched along its beds. Decided by the user: both stay as they are. A ridge that blended the two was tried in run 5b and taken out again.
