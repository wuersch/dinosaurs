# Sound

**State, 2026-12-30:** eighteen recordings chosen by Michael are in the game. After his first round of listening in it, his steps follow one foot, large plants rustle all the way, every ring of a frog sounds, and his shout for the chase is in. Then came the camp fire, the kitten, the steps of the small one his snoring at the end and the fisherman's splash. Open are the "hey", picking up and putting down, the breaking trunk and the laughing children: each has its moment in the game, and candidates that can be tried there. The made-up sounds of step 1 stand in git, commit `59a3c95`.

## Rules
- Recordings from freesound.org under **CC0**, and nothing that is made of a sound with another licence, even if its own page says CC0. **Three exceptions by Michael's word (2026-12-30), all CC BY 4.0:** 321971, the shout of the chase, and 535220 and 535222, the steps of the small one. Their authors, pages, licences and what was changed stand in the credits, in `public/licenses.txt`, which is published with the game, and in `LICENSE-SOUND.md`. `cut` and `check` let no other one through. CC BY-NC is no exception of that kind: it forbids commercial use, for everybody who takes the game further too.
- Previews are for judging. They stay in `captures/`, which git ignores.
- Michael downloads what ships from the website into **`sounds/`**, under the name it comes with: it begins with the sound's number and its author. Git ignores the folder. The game's own small files go to `public/sound/`, apart from `public/assets/`, which is under the artwork's licence.
- Before a file goes in, it is matched to its sound by the number and the licence is asked again. Not CC0, or no match: it stays out.
- No sound beyond those Michael has named: his foot, rustling, jungle by day and by night, frogs, a "hey", a rumble, the drum, the chase, the kitten, the fires, the small one's steps, the armoured one's, his snoring, picking up and putting down, breaking trunks, the children in the hall and the fisherman in the water.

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
| `step-little-left.m4a` | 535220 | [Grass Step Left](https://freesound.org/people/spycrah/sounds/535220/) | spycrah | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2026-12-30 | `535220__spycrah__grass-step-left.wav` | trimmed to one piece, below 100 Hz taken away, faded, levelled, mono, AAC |
| `step-little-right.m4a` | 535222 | [Grass Step Right](https://freesound.org/people/spycrah/sounds/535222/) | spycrah | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2026-12-30 | `535222__spycrah__grass-step-right.wav` | trimmed to one piece, below 100 Hz taken away, faded, levelled, mono, AAC |
| `rustle.m4a` | 559082 | [Foley_Movement_High_Grass_Mono.wav](https://freesound.org/people/Nox_Sound/sounds/559082/) | Nox_Sound | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `559082__nox_sound__foley_movement_high_grass_mono.wav` | trimmed to 9 pieces, below 100 Hz taken away, faded, levelled, mono, AAC |
| `jungle-day.m4a` | 517485 | [SimSon_Hawaii2017_06.wav](https://freesound.org/people/simonlgr/sounds/517485/) | simonlgr | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `517485__simonlgr__simson_hawaii2017_06.wav` | trimmed to 4 pieces (a calm minute as the bed, and three calls of its bird by themselves), below 150 Hz taken away, faded, levelled, mono, AAC |
| `jungle-night.m4a` | 450537 | [Amazon jungle night crickets awesome loop.flac](https://freesound.org/people/kyles/sounds/450537/) | kyles | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `450537__kyles__amazon-jungle-night-crickets-awesome-loop.flac` | trimmed to one piece, below 150 Hz taken away, faded, levelled, mono, AAC |
| `frog.m4a` | 479833 | [R28-18-Single Frog Chirps.wav](https://freesound.org/people/craigsmith/sounds/479833/) | craigsmith | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `479833__craigsmith__r28-18-single-frog-chirps.wav` | trimmed to 7 pieces, below 150 Hz taken away, faded, levelled, mono, AAC |
| `rumble.m4a` | 870683 | [Earthquake Rumble, Low Frequency](https://freesound.org/people/CHallSmith/sounds/870683/) | CHallSmith | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `870683__challsmith__earthquake-rumble-low-frequency.wav` | trimmed to 3 pieces, below 35 Hz taken away, faded, levelled, mono, AAC |
| `chase.m4a` | 321971 | [AHHHHHHH GIBBERISH.wav](https://freesound.org/people/xtrgamr/sounds/321971/) | xtrgamr | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2026-12-30 | `321971__xtrgamr__ahhhhhhh-gibberish.wav` | trimmed to one piece, below 100 Hz taken away, faded, levelled, mono, AAC |
| `fire.m4a` | 729396 | [Campfire 02](https://freesound.org/people/HECKFRICKER/sounds/729396/) | HECKFRICKER | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `729396__heckfricker__campfire-02.wav` | trimmed to one piece (only its very loudest cracks rounded), below 200 Hz taken away, faded, levelled, mono, AAC |
| `meow.m4a` | 877612 | [tiny meow 2](https://freesound.org/people/Ineedfreesoundeffectspls/sounds/877612/) | Ineedfreesoundeffectspls | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `877612__ineedfreesoundeffectspls__tiny-meow-2.wav` | trimmed to one piece, below 250 Hz taken away, faded, levelled, mono, AAC |
| `splash.m4a` | 316744 | [Big Splash.wav](https://freesound.org/people/Bird_man/sounds/316744/) | Bird_man | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `316744__bird_man__big-splash.wav` | trimmed to one piece, below 60 Hz taken away, faded, levelled, mono, AAC |
| `snore.m4a` | 512982 | [snoring 1.wav](https://freesound.org/people/Vital_Sounds/sounds/512982/) | Vital_Sounds | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `512982__vital_sounds__snoring-1.wav` | trimmed to 4 pieces, below 60 Hz taken away, faded, levelled, mono, AAC |
| `drum.m4a` | 659911 | [Djembe Bass.wav](https://freesound.org/people/PanPiper5/sounds/659911/) | PanPiper5 | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `659911__panpiper5__djembe-bass.wav` | trimmed to one piece, below 35 Hz taken away, faded, levelled, mono, AAC |
<!-- /ledger -->

## Still open
Licence of each asked at freesound on 2026-12-30. The first round of candidates is in git, commit `e94da9d`. To try one in the running dev game: `?new&skip&try&hey=<number>`, likewise `pick`, `crack` and `laugh`, the links are on the listening page. The dev server takes the preview out of `captures/`; nothing of it is in the build.

| For | Number | Title, page | Author | Licence | Length |
|---|---|---|---|---|---|
| "hey" | 572631 | [Itsatsutsots-AR03-0_01](https://freesound.org/people/AngeloRizzo/sounds/572631/) | AngeloRizzo | CC0 1.0 | 1.8 s |
| "hey" | 343977 | [strained gibberish.wav](https://freesound.org/people/Reitanna/sounds/343977/) | Reitanna | CC0 1.0 | 0.8 s |
| "hey" | 867185 | [caveman scream](https://freesound.org/people/riippumattog/sounds/867185/) | riippumattog | CC0 1.0 | 1.9 s |
| picking up, putting down | 691906 | [Mouth pop 1](https://freesound.org/people/hollandm/sounds/691906/) | hollandm | CC0 1.0 | 0.5 s |
| picking up, putting down | 822565 | [Picking Up A Small Item](https://freesound.org/people/qubodup/sounds/822565/) | qubodup | CC0 1.0 | 0.3 s |
| picking up, putting down | 495645 | [mug_wood1.wav](https://freesound.org/people/robbeman/sounds/495645/) | robbeman | CC0 1.0 | 0.2 s |
| breaking trunk | 867699 | [Dead tree cracking & falling to the ground in forest #1](https://freesound.org/people/ozymandias37/sounds/867699/) | ozymandias37 | CC0 1.0 | 7.6 s |
| breaking trunk | 354096 | [Rotten tree trunk splits, close up, H6.wav](https://freesound.org/people/Bini_trns/sounds/354096/) | Bini_trns | CC0 1.0 | 7.4 s |
| breaking trunk | 452109 | [branch break snap crunch nice.wav](https://freesound.org/people/kyles/sounds/452109/) | kyles | CC0 1.0 | 2.8 s |
| children in the hall | 636955 | [Child Laughing](https://freesound.org/people/SergeQuadrado/sounds/636955/) | SergeQuadrado | **CC BY-NC 4.0** | 10 s |
| children in the hall | 872112 | [Child Laughing sound Effects-13](https://freesound.org/people/SignatureSoundsOrg/sounds/872112/) | SignatureSoundsOrg | CC0 1.0 | 2 s |
| children in the hall | 616085 | [Child's laugh 4 - medyk3D.wav](https://freesound.org/people/medyk3D/sounds/616085/) | medyk3D | CC0 1.0 | 4.5 s |

**Thrown out, so that nobody picks them again:** 619040, a camp fire with a steady hiss (its crackling stands 10 dB over it; in 729396 it is 25), and 879510, a grown cat. 588655 *Giant Approaches in Forest* says CC0, but is made with 316690, which is CC BY 4.0. Its other half, 75263, is CC0 and among the candidates. 346225 has voices, 417635 and 804838 a low rumble of wind or a village, 583756 hiss, and 385098, 273805 and 737428 are so deep that a laptop plays nearly nothing of them.

## What is heard when
| Sound | Where and when | How often |
|---|---|---|
| His foot: grass, undergrowth, rock, shallow water, wading | under him, by the ground he is on | each time his left forefoot comes down, 2.3 times a second when he walks. All four come down nine times a second and would patter |
| Rustling | as long as he pushes through plants of a fern's height or more; softer when he sneaks | one stroke over the other. Grass and standing still are silent |
| Jungle, day and night | a quiet bed out of doors that comes and goes; one turns into the other at dusk and dawn; half of it in the camp, less at the mountain and on the warm ground, none in the hall | always, and seldom noticed |
| The bird out of the day's recording | five spots in the forest, by day | every 50 to 130 s |
| Frogs | every `frog.croak`: wherever a ring is drawn. Besides, unseen ones in the swamp, more at night | as often as the rings; the unseen ones every 18 to 55 s |
| Rumble | from behind the edge of the warm ground, and only there | soon after he comes, then every 100 to 220 s |
| Drum | `camp.drum`: near the camp at any hour, at night as far as the nest | 3 to 5 beats, then 35 to 75 s of rest; from far 2 or 3, then 50 to 110 s |
| Chase | `caveman.alarm`, from where he starts, and he runs while he shouts | once for each alarm, at least 12 s apart |
| Fire | the nearest of the six open fires: three in the camp, the big one in the hall, the old woman's by her tent in the forest, the fisherman's embers | from about 13 m on, louder with every step, full beside it. It goes on, but its pieces never come in the same order |
| Meow | `kitten.pounce`, where the kitten lands | at most every 7 to 12 s |
| The small one | `friend.step`, each of his two feet, left and right with their own recording; on rock and in water the big one's steps, quicker and much softer | about 4 a second as he runs along |
| The armoured one | `giant.step`: the big one's step on rock, a little deeper | eleven times, once in the game |
| Snoring | `hero.snore`, at the end from the first Z until the pictures of everybody are over | every 4.4 s, 7 times |
| Splash | `fisher.dunked`: the raft turns over and the fisherman goes in | each time |
| "Hey" | `caveman.suspicious` | on trial |
| Picking up, putting down | `item.grab`, `item.place`, `item.give`: one sound for all | on trial |
| Breaking trunk | `trunk.break`: the stump, and the totem as it gives way | on trial, twice in the game |
| Children | `kid.laugh`: as one runs past him, and now and then while they poke | on trial, every 14 to 28 s |

## How it works
- `audio.ts` plays it, `sounds.ts` says which files and how loud, `ground.ts` what he walks on, `places.ts` what lives where and when. `dsp.ts` holds what the tools measure with.
- The sound only listens, to the bus and to where he is. It sends no event, so the stored trace is the same with it and without.
- **Ears** are beside him, with the camera's left and right. Twice as far is 6 dB softer, and duller.
- **The first touch** of a key, the mouse, the screen or a gamepad's button (its stick does not count) wakes the sound, for no browser plays before it. The files are fetched when the first picture is there, so the start of the game does not wait for them and the first touch is heard at once. A browser that allows this page to play anyway begins behind the title. It begins softly and is up after about a second and a half. In a hidden tab it is asleep.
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
| `sync` | Whether what is heard fits what is seen: foot and step, plants and rustling, ring and frog |
| `cues` | What is heard only at certain points of the story: the small one, the armoured one, the trunk, picking up, the children, the end |
| `places` | Records each place as it is heard, day and night, and measures the mix |
| `slice --rate=1` | The whole chain, and what was heard where: `captures/playthrough-sound.json` |
