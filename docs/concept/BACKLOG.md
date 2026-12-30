# Backlog: Sauropod

Status: 29 December 2026. Ideas and open work, collected from the chats. Items marked *(Claude)* are suggestions, not decisions.

## Done since the last version

- **Map rework,** all of it, the gameplay run included. The record is in `../MAP_PLAN.md`.
- **Michael's full playthrough** from a new save, on 29 December. What he found is repaired, see `../FINDINGS_PLAN.md`.
- **Loading page, title and menu,** and a message instead of an empty page when WebGL2 is missing, loading fails or the graphics card stops.
- **Fireflies,** scattered in loose handfuls; the birds and butterflies leave at dusk and come back in the morning.
- **The bath scene:** F in the warm pool. His head stays up; laid on the rim he looked dead.
- **The bats** and their rocky stand are gone, with their secret. **The cat stays** as it is.

## Michael's ideas, 27 December 2026

1. *(done)* Fireflies.
2. **Controls.** The current approach feels a bit clunky, which fits a sauropod. He is thinking of a World of Warcraft style all the same: mouse-look and mouse-steering, so the character can be aimed in a direction with the mouse.
3. *(done)* **A game screen.** Start and restart instead of save-game management (keep it simple), settings (anti-aliasing 2x or 4x, difficulty and hints), the controls shown for viewing only, credits. With it, a loading bar at the beginning.
4. *(begun)* **Sound.** What is there and what is planned: `../SOUND.md`.
5. **A Monet or impressionism shader.** Only as an addition; the current look stays the default. Michael runs a test on a separate branch.
6. *(settled)* The cat stays as it is.
7. *(done)* The bats go.

### Notes on these *(Claude)*

- **Controls:** the largest item, with two things to settle first. The mouse is the neck today, which is the game's signature. And the camera looks north everywhere, with the world staged for that (the mountain's front, the cliff edges, roofs that lift off). Mouse-look in the World of Warcraft sense turns the camera. A version that fits both: the free cursor stays the neck, and holding the right button steers the body. Whether the camera may turn is the real decision. Try it as a spike with two variants in the gray room before deciding. The iPad with touch for the neck has to keep working.
- **Sound:** the story is about a drum that keeps him awake, and the game is silent. A drum that gets louder towards the camp and stops at the end would carry the story more than any visual addition. `docs/AUDIO_EVENTS.md` exists, and footsteps already report their surface. Open: where the sounds come from, synthesized or licensed.
- **Monet shader:** the riskiest for the look. The identity is ink lines with watercolour washes, and an impressionist filter works against the lines. If at all, as a spike with variants on one view, or as an optional mode in the settings.

## Parked earlier

- **What colours the world.** Rule proposed: colour comes from what he has seen, so open places don't stay white.
- **The volcano on the horizon,** after Michael's reference: steep cone, column of ash, glowing crater, lava in veins, belt of cloud.
- **The burnt stump's shape:** a thin pole today, broader in the reference.
- **Stars into the jungle** *(Claude)*: the walkable ground nearly doubles; some optional secrets could move out there so that leaving the path pays off.
- **A hint after a miss** *(Claude)*: when something is put down with the head up, nothing reacts. Michael left the rule as it is.
- **The Pamir as ear warmers in a wintery area** (Michael, 25 December). Model `wool` in `props.ts` and icon `wool` in `icons.ts` are finished. Such an area is not in the brief yet.
- **The frogs help** (put off by Michael, 25 December): the concert earns only a star. Once they know the song they could croak when he raises and lowers his neck near them, and the fisherman poles over to look there.
- **Every area removes one disturbance of his sleep** *(Claude)*: first the drum, later something in the caves and at the volcano. He sleeps properly only at the very end.
- **A bigger camp** with more to see (Michael, 24 December). Too much happens in its front part.

## Before calling it done

- iPad: touch fine-tuning.

## Suggested order *(Claude)*

1. What colours the world (affects every open view)
2. Controls spike, two variants, Michael decides
3. Sound
4. Volcano on the horizon, stump
5. Monet shader: Michael's test on a separate branch, any time, since it doesn't touch `dev`
