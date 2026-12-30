# Sound

**State, 2026-12-30:** twenty recordings chosen by Michael are in the game. After his first round of listening in it, his steps follow one foot, large plants rustle all the way, every ring of a frog sounds, and his shout for the chase is in. Then came the camp fire, the kitten, his snoring at the end, the fisherman's splash and, after his playthrough, the laughing children, the breaking trunk, the click of the menu, which is also heard when he picks something up, and a plop when he puts it down. Nothing is open. The made-up sounds of step 1 stand in git, commit `59a3c95`.

## Rules
- Recordings from freesound.org under **CC0**, and nothing that is made of a sound with another licence, even if its own page says CC0. **Two exceptions by Michael's word (2026-12-30):** 321971, the shout of the chase, under CC BY 4.0, and 636955, the laughing children, under CC BY-NC 4.0. Author, page, licence and what was changed stand in `public/licenses.txt`, which is published with the game, and in `LICENSE-SOUND.md`. The page Credits names every author and links to `licenses.txt`, where every file stands with author and page; `cut` writes the CC0 part of it. `cut` and `check` let no other one through. CC BY-NC forbids commercial use, for everybody who takes the game further too: nothing here is commercial, and should that ever change, `laugh.m4a` goes first.
- Previews are for judging. They stay in `captures/`, which git ignores.
- Michael downloads what ships from the website into **`sounds/`**, under the name it comes with: it begins with the sound's number and its author. Git ignores the folder. The game's own small files go to `public/sound/`, apart from `public/assets/`, which is under the artwork's licence.
- Before a file goes in, it is matched to its sound by the number and the licence is asked again. Not CC0, or no match: it stays out.
- No sound beyond those Michael has named: his foot, rustling, jungle by day and by night, frogs, a rumble, the drum, the chase, the kitten, the fires, the armoured one's steps, his snoring, picking up and putting down, breaking trunks, the children in the hall, the fisherman in the water and a click in the menu.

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
| `chase.m4a` | 321971 | [AHHHHHHH GIBBERISH.wav](https://freesound.org/people/xtrgamr/sounds/321971/) | xtrgamr | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 2026-12-30 | `321971__xtrgamr__ahhhhhhh-gibberish.wav` | trimmed to one piece, below 100 Hz taken away, faded, levelled, mono, AAC |
| `fire.m4a` | 729396 | [Campfire 02](https://freesound.org/people/HECKFRICKER/sounds/729396/) | HECKFRICKER | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `729396__heckfricker__campfire-02.wav` | trimmed to one piece (only its very loudest cracks rounded), below 200 Hz taken away, faded, levelled, mono, AAC |
| `meow.m4a` | 877612 | [tiny meow 2](https://freesound.org/people/Ineedfreesoundeffectspls/sounds/877612/) | Ineedfreesoundeffectspls | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `877612__ineedfreesoundeffectspls__tiny-meow-2.wav` | trimmed to one piece, below 250 Hz taken away, faded, levelled, mono, AAC |
| `splash.m4a` | 316744 | [Big Splash.wav](https://freesound.org/people/Bird_man/sounds/316744/) | Bird_man | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `316744__bird_man__big-splash.wav` | trimmed to one piece, below 60 Hz taken away, faded, levelled, mono, AAC |
| `laugh.m4a` | 636955 | [Child Laughing](https://freesound.org/people/SergeQuadrado/sounds/636955/) | SergeQuadrado | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) | 2026-12-30 | `636955__sergequadrado__child-laughing.wav` | trimmed to 4 pieces, below 150 Hz taken away, faded, levelled, mono, AAC |
| `crack.m4a` | 867699 | [Dead tree cracking & falling to the ground in forest #1](https://freesound.org/people/ozymandias37/sounds/867699/) | ozymandias37 | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `867699__ozymandias37__dead-tree-cracking-falling-to-the-ground-in-forest-1.wav` | trimmed to 2 pieces (the whole fall, and the cracking before it by itself), below 40 Hz taken away, faded, levelled, mono, AAC |
| `click.m4a` | 342200 | [Videogame Menu BUTTON CLICK](https://freesound.org/people/Christopherderp/sounds/342200/) | Christopherderp | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `342200__christopherderp__videogame-menu-button-click.wav` | trimmed to one piece, below 100 Hz taken away, faded, levelled, mono, AAC |
| `plop.m4a` | 691906 | [Mouth pop 1](https://freesound.org/people/hollandm/sounds/691906/) | hollandm | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `691906__hollandm__mouth-pop-1.wav` | trimmed to one piece, below 80 Hz taken away, faded, levelled, mono, AAC |
| `snore.m4a` | 512982 | [snoring 1.wav](https://freesound.org/people/Vital_Sounds/sounds/512982/) | Vital_Sounds | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `512982__vital_sounds__snoring-1.wav` | trimmed to 4 pieces, below 60 Hz taken away, faded, levelled, mono, AAC |
| `drum.m4a` | 659911 | [Djembe Bass.wav](https://freesound.org/people/PanPiper5/sounds/659911/) | PanPiper5 | [CC0 1.0](http://creativecommons.org/publicdomain/zero/1.0/) | 2026-12-30 | `659911__panpiper5__djembe-bass.wav` | trimmed to one piece, below 35 Hz taken away, faded, levelled, mono, AAC |
<!-- /ledger -->

## Trying out
Nothing is open. A new candidate gets an entry in `src/dev/candidates.json` and a line in `src/dev/tryout.ts`; then it stands on the listening page and can be heard in the running dev game: `?new&skip&try&<name>=<number>`. The dev server takes the preview out of `captures/`; nothing of it is in the build. What the first rounds looked like is in git, commits `e94da9d` and `8039e36`.

**Thrown out, so that nobody picks them again:** 572631, 343977 and 867185, a "hey" for a caveman who grows suspicious: none worked, so he says nothing and only the shout of the chase stays. 872112 and 616085, laughing children: they do not fit the three. 354096 and 452109, breaking trunks. 822565 and 495645, picking up and putting down. 535220 and 535222, steps for the small one: tried in the game, did not work. 619040, a camp fire with a steady hiss (its crackling stands 10 dB over it; in 729396 it is 25), and 879510, a grown cat. 588655 *Giant Approaches in Forest* says CC0, but is made with 316690, which is CC BY 4.0. Its other half, 75263, is CC0 and among the candidates. 346225 has voices, 417635 and 804838 a low rumble of wind or a village, 583756 hiss, and 385098, 273805 and 737428 are so deep that a laptop plays nearly nothing of them.

## What is heard when
| Sound | Where and when | How often |
|---|---|---|
| His foot: grass, undergrowth, rock, shallow water, wading | under him, by the ground he is on | each time his left forefoot comes down, 2.3 times a second when he walks. All four come down nine times a second and would patter |
| Rustling | as long as he pushes through plants of a fern's height or more; softer when he sneaks | one stroke over the other. Grass and standing still are silent |
| Jungle, day and night | a quiet bed out of doors that comes and goes; one turns into the other at dusk and dawn; half of it in the camp, less at the mountain and on the warm ground, none in the hall | always, and seldom noticed |
| The bird out of the day's recording | five spots in the forest, by day | every 50 to 130 s |
| Frogs | every `frog.croak`: wherever a ring is drawn. Besides, unseen ones in the swamp, more at night | as often as the rings; the unseen ones every 18 to 55 s |
| Rumble | from behind the edge of the warm ground, and only there | soon after he comes, then every 100 to 220 s |
| Drum | every `camp.drum`, so every ring one sees, by day and a little louder by night: in the camp, all over the jungle and in the swamp, softer the further off. Not inside the mountain, and gone on the warm ground | one beat, 0.95 s apart: beside him each one arrives, from 22 m every second, from 40 m every fourth |
| Chase | `caveman.alarm`, from where he starts, and he runs while he shouts | once for each alarm, at least 12 s apart |
| Fire | the nearest of the six open fires: three in the camp, the big one in the hall, the old woman's by her tent in the forest, the fisherman's embers | from about 13 m on, louder with every step, full beside it. It goes on, but its pieces never come in the same order |
| Meow | `kitten.pounce`, where the kitten lands | at most every 7 to 12 s |
| The armoured one | `giant.step`: the big one's step on rock, a little deeper | eleven times, once in the game |
| Snoring | `hero.snore`, at the end from the first Z until the pictures of everybody are over | every 4.4 s, 7 times |
| Splash | `fisher.dunked`: the raft turns over and the fisherman goes in | each time |
| Picking up | `item.grab`: the click of the menu | each time |
| Putting down | `item.place`, `item.give`: a plop, as his mouth lets go | each time |
| Breaking trunk | `trunk.break`: the stump cracks and crashes down; the totem only cracks, for it does not fall | twice in the game |
| Children | `kid.laugh`: as one runs past him, and now and then while they poke | each time one runs past; else every 14 to 28 s |
| Click | `Sound.click`, straight from the menu and not over the bus, for the menu leaves no trace in the game: whatever is chosen in the menu, and going back. Not the sound's own settings, which answer with a frog. As loud with the world waiting as without | each time |
| Tick | `Sound.move`: from one line of the menu to the next, with keys, mouse or gamepad. The same recording, 10 dB softer, higher and duller | each time, but not together with a click |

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
| `cues` | What is heard only at certain points of the story: the armoured one, the trunk, picking up, the children, the end |
| `places` | Records each place as it is heard, day and night, and measures the mix |
| `slice --rate=1` | The whole chain, and what was heard where: `captures/playthrough-sound.json` |
