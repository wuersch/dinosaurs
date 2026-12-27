# Backlog: Sauropod

Status: 27 December 2026. Ideas and open work, collected from the chats. Prompts and details for the map rework are in `claude/prompts-map-rework.md`. Items marked *(Claude)* are suggestions, not decisions.

## In progress

- **Rock run, closing:** frame time (looks good after the restart), three small flaws, fresh review, checks, docs.

## Map rework, remaining runs

| Run | What |
|---|---|
| 5b | Ridge at the camp in the same beds, the camp's higher floor, the two gaps in the stone ring |
| 6 | Deep forest, nest clearing shrunk (stops at the opening view), grass before the cave, the cypress out of the rill, the trial move of the caves road repeated |
| 7 | The jungle opens: no invisible lanes, trees in the east solid, the stream trail reopened |

## Michael's ideas, 27 December 2026

1. **Fireflies.** Birds fly away at dusk and are replaced by fireflies. No sophisticated models, just some glowing dots.
2. **Controls.** The current approach feels a bit clunky, which fits a sauropod. He is thinking of a World of Warcraft style all the same: mouse-look and mouse-steering, so the character can be aimed in a direction with the mouse.
3. **A game screen.** Start and restart instead of save-game management (keep it simple), settings (anti-aliasing 2x or 4x, difficulty and hints), the controls shown for viewing only, credits. With it, a loading bar at the beginning.
4. **Sound,** maybe.
5. **A Monet or impressionism shader.** Only as an addition; the current look stays the default. Michael runs a test on a separate branch.
6. **The cat goes,** or is not interactive at all.
7. **The bats go,** and their odd rocky stand too.

### Notes on these *(Claude)*

- **Fireflies:** small and safe. The game already has birds and flies as critters and a day with dusk and night.
- **Controls:** the largest item, with two things to settle first. The mouse is the neck today, which is the game's signature. And the camera looks north everywhere, with the world staged for that (the mountain's front, the cliff edges, roofs that lift off). Mouse-look in the World of Warcraft sense turns the camera. A version that fits both: the free cursor stays the neck, and holding the right button steers the body. Whether the camera may turn is the real decision. Try it as a spike with two variants in the gray room before deciding, and before Michael's full playthrough, since that is where feel is judged. The iPad with touch for the neck has to keep working.
- **Game screen:** fits with two items still open from stage 2: a message when WebGL2 is missing, and the visible start of the game. The game already has a plain and an easy mode for hints. The loading bar matters on slower connections and devices: the hero and the precomputed rock are each over a megabyte. On Michael's laptop the game starts in about 1.4 s.
- **Sound:** the story is about a drum that keeps him awake, and the game is silent. A drum that gets louder towards the camp and stops at the end would carry the story more than any visual addition. `docs/AUDIO_EVENTS.md` exists, and footsteps already report their surface. Open: where the sounds come from, synthesized or licensed.
- **Monet shader:** the riskiest for the look. The identity is ink lines with watercolour washes, and an impressionist filter works against the lines. If at all, as a spike with variants on one view, or as an optional mode in the settings.
- **Cat and bats:** this settles the question left open since the quest chain brief. The chain doesn't need either. To check when removing: the bats carry one secret (a bat settles on his head), mushrooms under them light them, and the glowing mushroom is the kitten's toy and a bonus lure at night. A cat asleep by the fire with the children would cost nothing and fit the story.

## Parked earlier

- **What colours the world.** Rule proposed: colour comes from what he has seen, so open places don't stay white. Details in `claude/prompts-map-rework.md`.
- **The volcano on the horizon,** after Michael's reference: steep cone, column of ash, glowing crater, lava in veins, belt of cloud.
- **The bath scene:** F in the warm pool, he lies back with his neck on the rim.
- **The burnt stump's shape:** a thin pole today, broader in the reference.
- **Stars into the jungle** *(Claude)*: the walkable ground nearly doubles; some optional secrets could move out there so that leaving the path pays off.
- **A hint after a miss** *(Claude)*: when something is put down with the head up, nothing reacts. Michael left the rule as it is.

## Before calling it done

- Michael's full playthrough from a new save. It was put off until the world feels seamless again.
- WebGL2 missing or loading failed: a message instead of an empty page.
- iPad: touch fine-tuning.
- Token use and share of the plan, for the article.

## Suggested order after the map runs *(Claude)*

1. What colours the world (affects every open view)
2. Cave clean-up: cat and bats (small)
3. Controls spike, two variants, Michael decides
4. Full playthrough
5. Game screen with loading bar, restart, settings, controls for viewing, credits, and the WebGL2 message
6. Sound
7. Fireflies, bath scene, volcano on the horizon, stump
8. Monet shader: Michael's test on a separate branch, any time, since it doesn't touch `dev`
