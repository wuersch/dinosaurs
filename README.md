# Sauropod
![Lines of code](https://img.shields.io/badge/TypeScript-25k_lines-3178C6?logo=typescript&logoColor=fff)

[![Claude](https://img.shields.io/badge/Claude-D97757?logo=claude&logoColor=fff)](#)

A browser game about a weary young sauropod who is far too big to be sneaky, and convinced he is sneaky anyway. It is real-time 3D, drawn to look like an ink-and-watercolour picture book.

He can't sleep, because the camp drums. So he sets out to do something about it. It takes 5 to 20 minutes.

**[Play it in your browser](https://dinosaurs.omnom.ch)** (needs a keyboard and a mouse or touchpad, or a gamepad)

Tested on desktop Chrome on one MacBook Air (M4). An iPad needs a keyboard. The menu is in English, the game itself has no words.

![The hero standing in his nest in the jungle](docs/stage.png)

**Status:** [version 1.1.0](https://github.com/wuersch/dinosaurs/releases/tag/v1.1.0). There is an open jungle with a caveman camp to rob, a swamp, a cave full of paintings and warm volcanic ground behind it, tied together by one story from beginning to end. It has a few sounds and no music.

| | |
|---|---|
| ![Hidden in the reeds of the camp, but for his neck](docs/view_camp.jpg) | ![Up to his neck in the swamp](docs/view_swamp.jpg) |
| ![His shadow on the painted wall of the cave](docs/view_hall.jpg) | ![The warm ground, and the volcano behind it](docs/view_warm_ground.jpg) |

## What works today

- **The neck is the toy.** You steer it separately from the body: stretch up to see further, duck down into the ferns.
- **Exploring is painting.** Unvisited places are bare ink on paper, and colour washes in as he walks through.
- **The jungle reacts.** Plants bend and rustle, footprints stay, and birds flee, though sneaking gets you closer. At dusk they leave, and later the fireflies come.
- **You can walk anywhere.** Water, rock and trees are what they look like, and where the world ends, the drawing simply runs out.
- **Cavemen watch, listen and chase.** Tall reeds hide his body, his neck is his own problem. A wig may help.
- **The game explains itself in pictures.** There is no text to read; only the menu has words.
- **He never emotes.** Slow blinks, the odd sigh, a bored tail.

It is meant as a small open-world stealth comedy: pilfer food from cavemen, wear terrible disguises, and find out how to get some sleep. The original idea is in the [brief](docs/BRIEF.md).

## Run it

You need [Node.js](https://nodejs.org), 22.18 or later in version 22, or 23.6 and up, and a browser with WebGL2. The scripts in `tools/` also need Google Chrome, and rebuilding the models needs [Blender](https://www.blender.org).

```sh
npm ci
npm run dev
```

Then open <http://localhost:5173/>. `npm run build` type-checks and writes a production build to `dist/`.

## Controls

| Action | Keyboard and mouse | Gamepad |
|---|---|---|
| Walk ahead, back up | W, S or up, down | Left stick (directions on the screen) |
| Turn left, right | A, D or left, right | |
| Neck | Mouse, or T/G (up/down) and Z/X (left/right) | Right stick |
| Run | Shift | L2 (LT) |
| Sneak | C | L3, a click of the left stick; another click or running ends it |
| Mouth: bite, drop, give, nap, ask the friend for help (hold to eat) | F, Enter or click | R2 or X (RT or A) |
| Turn camera | Q/E, or hold the right mouse button and drag | L1, R1 (LB, RB) or D-pad left, right |
| Switch to directions on the screen and back | V | |
| Menu | Space or Esc; in it the arrows and Enter, or the mouse. Hints can be shown or hidden under Settings | Options (Menu) opens it; in it the D-pad or the left stick, X (A) to choose, circle (B) to go back |

A gamepad works in the menu and in the game. Names are those of a PlayStation pad, with an Xbox pad's in brackets. The browser sees a gamepad only after a button has been pressed.

Only in the dev version (`npm run dev`):

| Key | Does |
|---|---|
| 2 | Edge smoothing (anti-aliasing) 2x, the default |
| 4 | Edge smoothing 4x: slightly smoother, about 1.6 ms more per frame |
| M | Marks where he stands, numbers the plants round him and copies the list |

The edge smoothing lasts until the page is reloaded.

## How it is made

TypeScript, [Three.js](https://threejs.org) on WebGL2, and [Vite](https://vite.dev). Plants, rock and terrain are generated in code. The characters and the inside of the caves are modelled and rigged by Blender scripts, `blender/build_*.py`. The [concept drawing](docs/concept/hero.png) the hero is modelled on was generated with Google's Gemini.

| The drawing | The hero in the game |
|---|---|
| ![The concept drawing of the hero](docs/concept/hero.png) | ![The hero in the game, standing in his nest](docs/view_hero.jpg) |

The ink is drawn inside each surface rather than added by an edge filter, and paint is treated as pigment density, so overlapping washes darken like real watercolour. The [art bible](docs/ART_BIBLE.md) explains how a frame is painted.

| Folder | Contents |
|---|---|
| `src/` | The game: hero, world, people, story, camera and rendering |
| `tools/` | Scripts that capture, playtest and measure the game in Chrome |
| `blender/` | Source of the models |
| `docs/` | [Brief](docs/BRIEF.md), [design](docs/DESIGN.md), [art bible](docs/ART_BIBLE.md), [progress](docs/PROGRESS.md) |

The capture and test scripts are listed in [docs/PROGRESS.md](docs/PROGRESS.md), along with what is still open.

## Who made it

Michael directed; Claude wrote the code, planned and reviewed. The first commit is from 24 December 2026, and six days later the story could be played to its end. The record is all here, in reading order:

1. [The brief](docs/BRIEF.md)
2. [The working rules](CLAUDE.md) Claude follows
3. [A survey](docs/MAP_SURVEY.md) of what was wrong with the world, and [the plan](docs/MAP_PLAN.md) that came of it, run by run
4. [Reviews by fresh eyes](docs/reviews/TRIAGE.md), and what became of them
5. [The choices](docs/survey/README.md), in pictures
6. [The review before publishing](docs/REVIEW.md)

## Licence

The code is under the [MIT licence](LICENSE). The hero character, the artwork and the documents are not: they are [all rights reserved](LICENSE-ARTWORK.md). That covers `blender/`, `public/assets/`, `docs/` and the paintings of him in `src/ui/loading/`.

The sounds in `public/sound/` are neither: they are recordings by other people from [freesound.org](https://freesound.org), under [CC0, one under CC BY 4.0 and one under CC BY-NC 4.0](LICENSE-SOUND.md): "AHHHHHHH GIBBERISH" by xtrgamr, and "Child Laughing" by SergeQuadrado, which may not be used commercially. The [ledger](docs/SOUND.md#ledger) names each one, its author and its page.

The game contains [Three.js](https://threejs.org), under the MIT licence too; its notice is in [public/licenses.txt](public/licenses.txt) and is published with the game.

To build on the code, bring your own character and art.
