# Sound

**State, 2026-12-30:** eleven recordings chosen by Michael are in the game. Open are the "hey" (none of the first three pleased) and a shout for the chase, his idea, on trial. The made-up sounds of step 1 stand in git, commit `59a3c95`.

## Rules
- Recordings from freesound.org under **CC0** only, and nothing that is made of a sound with another licence, even if its own page says CC0.
- Previews are for judging. They stay in `captures/`, which git ignores.
- Michael downloads what ships from the website into **`sounds/`**, under the name it comes with: it begins with the sound's number and its author. Git ignores the folder. The game's own small files go to `public/sound/`, apart from `public/assets/`, which is under the artwork's licence.
- Before a file goes in, it is matched to its sound by the number and the licence is asked again. Not CC0, or no match: it stays out.
- No sound beyond those Michael has named: his foot, rustling, jungle by day and by night, frogs, a "hey", a rumble, the drum, and on trial the chase.

## Ledger
One entry for every sound file in the game. `node tools/cut.mjs` writes it, `check` compares it with the files.

<!-- ledger, written by tools/cut.mjs -->
| File in the game | Number | Title, page | Author | Licence, as freesound reports it | Checked | Original file | Changed |
|---|---|---|---|---|---|---|---|
| `step-grass.m4a` | 521587 | [Hiking Boot Footsteps on Grass](https://freesound.org/people/Fission9/sounds/521587/) | Fission9 | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `521587__fission9__hiking-boot-footsteps-on-grass.wav` | trimmed to 6 pieces, below 40 Hz taken away, faded, levelled, mono, AAC |
| `step-forest.m4a` | 75263 | [HeavyFootStompsInForest.wav](https://freesound.org/people/GaryBran/sounds/75263/) | GaryBran | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `75263__garybran__heavyfootstompsinforest.wav` | trimmed to 8 pieces, below 70 Hz taken away, faded, levelled, mono, AAC |
| `step-stone.m4a` | 521590 | [Hiking Boot Footsteps on Stone](https://freesound.org/people/Fission9/sounds/521590/) | Fission9 | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `521590__fission9__hiking-boot-footsteps-on-stone.wav` | trimmed to 6 pieces, below 40 Hz taken away, faded, levelled, mono, AAC |
| `step-shallow.m4a` | 490951 | [Footsteps_Walk.wav](https://freesound.org/people/Nox_Sound/sounds/490951/) | Nox_Sound | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `490951__nox_sound__footsteps_walk.wav` | trimmed to 5 pieces (only its steps with bare feet in water), below 60 Hz taken away, faded, levelled, mono, AAC |
| `step-wade.m4a` | 342932 | [Wading in Shallow Water.wav](https://freesound.org/people/ryansitz/sounds/342932/) | ryansitz | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `342932__ryansitz__wading-in-shallow-water.wav` | trimmed to 6 pieces, below 80 Hz taken away, faded, levelled, mono, AAC |
| `rustle.m4a` | 559082 | [Foley_Movement_High_Grass_Mono.wav](https://freesound.org/people/Nox_Sound/sounds/559082/) | Nox_Sound | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `559082__nox_sound__foley_movement_high_grass_mono.wav` | trimmed to 9 pieces, below 100 Hz taken away, faded, levelled, mono, AAC |
| `jungle-day.m4a` | 517485 | [SimSon_Hawaii2017_06.wav](https://freesound.org/people/simonlgr/sounds/517485/) | simonlgr | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `517485__simonlgr__simson_hawaii2017_06.wav` | trimmed to 4 pieces (a calm minute as the bed, and three calls of its bird by themselves), below 150 Hz taken away, faded, levelled, mono, AAC |
| `jungle-night.m4a` | 450537 | [Amazon jungle night crickets awesome loop.flac](https://freesound.org/people/kyles/sounds/450537/) | kyles | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `450537__kyles__amazon-jungle-night-crickets-awesome-loop.flac` | trimmed to one piece, below 150 Hz taken away, faded, levelled, mono, AAC |
| `frog.m4a` | 479833 | [R28-18-Single Frog Chirps.wav](https://freesound.org/people/craigsmith/sounds/479833/) | craigsmith | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `479833__craigsmith__r28-18-single-frog-chirps.wav` | trimmed to 7 pieces, below 150 Hz taken away, faded, levelled, mono, AAC |
| `rumble.m4a` | 870683 | [Earthquake Rumble, Low Frequency](https://freesound.org/people/CHallSmith/sounds/870683/) | CHallSmith | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `870683__challsmith__earthquake-rumble-low-frequency.wav` | trimmed to 3 pieces, below 35 Hz taken away, faded, levelled, mono, AAC |
| `drum.m4a` | 659911 | [Djembe Bass.wav](https://freesound.org/people/PanPiper5/sounds/659911/) | PanPiper5 | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `659911__panpiper5__djembe-bass.wav` | trimmed to one piece, below 35 Hz taken away, faded, levelled, mono, AAC |
<!-- /ledger -->

## Still open
Licence of each asked at freesound on 2026-12-30. The first round of candidates is in git, commit `e94da9d`. To try one in the running dev game: `?new&skip&try&chase=<number>` or `&hey=<number>`, the links are on the listening page. The dev server takes the preview out of `captures/`; nothing of it is in the build.

| For | Number | Title, page | Author | Licence | Length |
|---|---|---|---|---|---|
| "hey" | 572631 | [Itsatsutsots-AR03-0_01](https://freesound.org/people/AngeloRizzo/sounds/572631/) | AngeloRizzo | CC0 1.0 | 1.8 s |
| "hey" | 343977 | [strained gibberish.wav](https://freesound.org/people/Reitanna/sounds/343977/) | Reitanna | CC0 1.0 | 0.8 s |
| "hey" | 867185 | [caveman scream](https://freesound.org/people/riippumattog/sounds/867185/) | riippumattog | CC0 1.0 | 1.9 s |
| chase | 321971 | [AHHHHHHH GIBBERISH.wav](https://freesound.org/people/xtrgamr/sounds/321971/) | xtrgamr | **CC BY 4.0, may not ship** under the rule above | 2.8 s |
| chase | 447213 | [Agudo Corriendo.wav](https://freesound.org/people/Gamba_04/sounds/447213/) | Gamba_04 | CC0 1.0 | 3.2 s |
| chase | 613987 | [Mad Husband](https://freesound.org/people/vikuserro/sounds/613987/) | vikuserro | CC0 1.0, asks for a message if used | 3.5 s |
| chase | 353086 | [Weirdo Scream.wav](https://freesound.org/people/GreatNate98/sounds/353086/) | GreatNate98 | CC0 1.0 | 2.8 s |

**Thrown out, so that nobody picks them again:** 588655 *Giant Approaches in Forest* says CC0, but is made with 316690, which is CC BY 4.0. Its other half, 75263, is CC0 and among the candidates. 346225 has voices, 417635 and 804838 a low rumble of wind or a village, 583756 hiss, and 385098, 273805 and 737428 are so deep that a laptop plays nearly nothing of them.

## What is heard when
| Sound | Where and when | How often |
|---|---|---|
| His foot: grass, undergrowth, rock, shallow water, wading | under him, by the ground he is on | about every 1.3 s when he walks, not every foot; running a little more often, sneaking softer and less |
| Rustling | `foliage.rustle`, when he really pushes through | one stroke, then 14 to 32 s of rest |
| Jungle, day and night | a quiet bed out of doors that comes and goes; one turns into the other at dusk and dawn; half of it in the camp, less at the mountain and on the warm ground, none in the hall | always, and seldom noticed |
| The bird out of the day's recording | five spots in the forest, by day | every 50 to 130 s |
| Frogs | from the swamp's pads, more at night, and each `frog.croak` of the story's own frogs | every 18 to 55 s; the same frog rests 25 to 50 s, and beyond 28 m he is not heard |
| Rumble | from behind the edge of the warm ground, and only there | soon after he comes, then every 100 to 220 s |
| Drum | `camp.drum`: near the camp at any hour, at night as far as the nest | 3 to 5 beats, then 35 to 75 s of rest; from far 2 or 3, then 50 to 110 s |
| "Hey", chase | `caveman.suspicious`, `caveman.alarm` | not chosen; the cavemen are silent |

## How it works
- `audio.ts` plays it, `sounds.ts` says which files and how loud, `ground.ts` what he walks on, `places.ts` what lives where and when. `dsp.ts` holds what the tools measure with.
- The sound only listens, to the bus and to where he is. It sends no event, so the stored trace is the same with it and without.
- **Ears** are beside him, with the camera's left and right. Twice as far is 6 dB softer, and duller.
- **The first touch** of a key, the mouse or the screen wakes the sound, and only then are the files fetched: the start of the game does not wait for them. It comes up over about two seconds. In a hidden tab it is asleep.
- **Without a sound**, because the browser has none, never allows it or a file is missing, the game is silent.
- On an iPad the sound obeys the mute switch, as games there do.
- **Settings:** on or off, and low, medium, high. Behind the menu the world is further away.

## Instruments
| Tool | What it judges |
|---|---|
| `listen` | Opens the listening page. Fetches a preview that is missing |
| `ear` | A recording by its number: licence, picture, hiss in the pauses, cut tops, loudness, what a small speaker leaves of it, and what a network trained on real recordings hears in it |
| `freesound` | Asks freesound.org, with the key in `.env`; part of the others |
| `cut` | Makes `public/sound/`, `src/audio/takes.json` and the ledger out of `sounds/`. Matches number, author and size, and asks for the licence again |
| `check --only=sound` | Ledger, files, credits and game against each other. Part of `check` |
| `sound` | The running game with real keys: which ground, near and far, day and night, menu, mute, blocked |
| `places` | Records each place as it is heard, day and night, and measures the mix |
| `slice --rate=1` | The whole chain, and what was heard where: `captures/playthrough-sound.json` |
