# Progress

**State (2026-12-30):** the game plays from waking up to the ending, and since version 1.1.0 it has its sounds (`SOUND.md`) and a new page Credits. The map rework, the gameplay run and the repairs after the user's own playthrough are done. The clean-up before publishing is in `REVIEW.md`, chapter 10. Ideas are in `concept/BACKLOG.md`, old reports and plans in `HISTORY.md` and in the files marked as a record at their head.

Branches: `dev` is where the work happens, `main` is live. Version 1.0.0 is the tag `v1.0.0` (2026-12-30), the first with the whole story; 1.1.0 is the one with sound.

## Play
`npm ci` once, then `npm run dev`. The dev server on port 5173 is usually the user's own: use it, don't stop it.

| Address | What it does |
|---|---|
| `/?new` | fresh save, straight into the game |
| `/?new=title` | fresh save, from the title on; this is where Start over leads |
| `/?skip` | no intro and no menu |
| `/?play` | no menu; the tools use it |
| `/?steer=screen` | the keys walk in directions on the screen, as after V; the tools use it |
| `/?gray` | gray room (dev only) |
| `/?seed=` | another planting |
| `/?rate=2` | double speed (dev only) |
| `/?coloured` | everything painted (dev only) |
| `/?skip&kitten` | in the hall with the three pictures done; nothing is saved (dev only) |
| `/?new&skip&try=stump` | a moment one hears seldom, on its spot; the others are named in `src/dev/debug.ts`, and `/listen.html` links to them; nothing is saved (dev only) |
| `/listen.html` | the listening page (dev only) |
| `/gray.html` | mountain, land and rock face in plain gray, to work on their form: move, turn and scale stones, copy the changes as text |

Dev keys: 2 and 4 switch the anti-aliasing until the next reload, past the setting. M marks where he stands and numbers the plants round him; the list is copied.

## Where the user plays
- MacBook Air M4, with the touchpad and with a mouse, in Chrome. All frame times in these files were measured there.
- iPad, with a keyboard. Touch controls wait until the game is feature complete (user, 2026-12-25).
- Later: a desktop PC with CachyOS (Linux). Nothing has been tested there. To check then: Firefox as well as Chrome, screens faster than 60 Hz, another GPU and driver.

## Publishing
Live at <https://dinosaurs.omnom.ch> (Azure Static Web Apps, Free plan). **Every push to `main` goes live**, through the workflow in `.github/workflows/`. A push to `dev` publishes nothing; a pull request into `main` gets its own public preview.
- Azure runs `npm run build` and publishes `dist/`. It takes the Node version from `engines` in `package.json`.
- The game must sit at the root of a domain: it loads `/assets/hero.glb`.
- The domain is a CNAME record in Azure DNS. Keep it, the certificate depends on it.

## Tools
Run with `node tools/<name>.mjs`. Most need the dev server; set `URL` for another port, and `MORE='&coloured'` adds to the address. How to use each one is in the first lines of its file. `npm run map` is `atlas.mjs`, `npm run walk` is `walk.mjs`.

**First of all**
| Tool | What it does |
|---|---|
| `check` | Everything that can be checked without playing, about 20 s. `--only=<part>` runs one part, `--accept` stores a new trace |
| `reach` | Can he walk everywhere he has to |
| `story` | Old saves, lost things coming back, what granny takes |
| `slice` | The whole chain from a new save with real keys. `--from=caves`, `swamp`, `volcano` or `camp` for a part; only the whole counts as proof. `--bare` fetches the bread without the wig, `--stop` reloads twice and goes on from the menu |
| `cheat` | The shortcuts that must not work. `--part=camp`, `ring`, `drum` or `caves` |
| `smoke` | Starts the game, prints console and state |
| `menu` | The menu and its three pages with keys, mouse and an emulated gamepad: ways back, settings kept, old saves, the world untouched after Credits |
| `pause` | The menu opened in the camp, in a chase, after being caught and in the water: the game stands still and nothing in it changes. `--only=camp`, `chase`, `out` or `water` |
| `pointer` | Follows the easy game's pointer through the whole chain |
| `bread` | Fetches the bread by day, `--way=walk`, `sneak` or `wig`: how often it works, how often he is caught |
| `prod` | Plays `dist/` as plain files, after `npm run build`; then loads it four times with a packed file that does not arrive, a model and a rock file |

**Playing, by region and rule**
| Tool | What it does |
|---|---|
| `swamp` | The swamp from a new save. `--from=secrets`, `home` or `gift` for a part |
| `fisher` | Eight ways to play against the fisherman |
| `camp` | Everybody in the camp for minutes: spinning, walking nowhere |
| `room` | The stealth loop in the gray room, played four ways |
| `frog` | The guard and his frog at any distance |
| `outside` | Chases out of the gate: nobody may lay a hand on him beyond the line 8 m before it |
| `chases` | 52 chases: where they stop, when they go home, how often one man raises the alarm; and the whole camp's run to the swamp |
| `warm` | The warm ground: what stops him, the geyser, the bath and lying down in it |
| `water` | Walks him into every water, about two minutes |
| `roam` | Long runs in eight directions: running on the spot, stretched legs |
| `feel` | How often rocks stop him, whom his steps wake, prompts on his body |
| `steer`, `touch` | Keys from his point of view; iPad with a keyboard |
| `hints` | Prompts at his feet never cover each other |

**What stops him**
| Tool | What it does |
|---|---|
| `around` | Walks against the mountain from every side and from inside |
| `ring` | The same for the camp's stone ring: only the gate lets him in |
| `gaps` | Pushes him from a grid all over the world and names what holds him |
| `slits` | Every two solid things he almost fits between, a few seconds |
| `page`, `peer` | The end of the page: does he slow down, halt, slide; his look at it |

**Pictures**
| Tool | What it does |
|---|---|
| `pages` | The menu's pages from the title, by day, at night, in the hall |
| `exact` | 31 pictures to the pixel, before and after a change, then `--cmp` |
| `spot`, `one`, `look` | Any place; one frame; any staged view |
| `trailer` | The trailer: `film <folder>` records every shot frame by frame, cuts and checks it (`--only=wig,night` for some of them), `cut <folder>` only cuts; `look <dir>`, `stills <dir>` pictures of the shots |
| `shots`, `strips`, `pics` | Bookmarks on one sheet; motion strips; any pictures side by side |
| `heads`, `eyes`, `models` | His face from the game camera; close-ups; the big animals |
| `bogstrips`, `denstrips`, `moments`, `chase` | The big moments of swamp, caves and story, and a chase, as strips |
| `atlas`, `walk` | The world from above; every path on foot with pictures |
| `map` | The ground as letters, to place things |

**Sound** (what each one judges is in `SOUND.md`)
| Tool | What it does |
|---|---|
| `listen` | `npm run listen`: every sound of the game, every place by day and by night, and links to the moments one hears seldom |
| `ear <number ...>` | A recording from freesound.org measured, drawn, and named by a network. No game |
| `places` | Every place as it is heard, day and night, recorded for a while: how loud, how calm, whether anything comes back. No game |
| `sync` | Foot and step, plants and rustling, ring and frog: heard when it is seen |
| `cues` | The sounds of certain points of the story: the armoured one, the trunk, the totem, picking up, the children, the fisherman, the end; and the click of the menu |
| `cut` | Makes `public/sound/`, the ledger and the list in `public/licenses.txt` out of the downloads in `sounds/`, and asks for each licence again |
| `sound` | The right sound at the right moment in the running game, with real keys. `--only=cost` for the frame, with a window |

**Measuring and making**
| Tool | What it does |
|---|---|
| `reserve` | What a frame really costs at 21 spots. `--at=home,camp` for some, `--hour=22` for the night, `--compare` for draw range and anti-aliasing |
| `perf`, `soak` | Frame times while playing; 30 real minutes against a built copy |
| `shimmer`, `slide` | Flicker of far lines; paper grain stays on the ground |
| `sheet` | The rule that changes the size of the picture, no browser |
| `census` | Plants by kind and region, before and after. `--move` shows how far a moved way reaches |
| `rock` | Makes the rock: `rock.bin`, `--of=warm` for `warm.bin`, `--of=wall` for `wall.bin`. Also when the ground under it has moved, `check` says so |
| `loader` | Paints him for the loading page and stores it in `src/ui/loading`; the build fails without. `--check` only compares |
| `poses` | Measures the three shadows, after the fire, the wall or `SPOTS` moved |

`lib`, `bot`, `bog`, `den`, `rockkey`, `freesound`, `soundlib` and `tap` are parts of other tools.

## Good to know
- One game window at a time, headless ones included. The MacBook Air went down with three playthroughs at once on 2026-12-25 and with two on 2026-12-29. More than one also makes the bot late and the numbers wrong.
- A laptop that falls asleep makes long tools look as if they hang: put `caffeinate -ims` before them.
- An edit in `src` reloads every page on the dev server, also a running test. To compare with another version, give it a server of its own: `git worktree`, `npx vite --port 5190`, then `URL=http://localhost:5190/ node tools/...`.
- Two `shots` of the same code are not the same to the pixel, `exact` is.
- `gaps` names unseen borders that are none (66 on 2026-12-30): a push that ends at the end of the page leaves him looking out, and the next begins standing still. With `h.peerT = -1; h.peerK = 0; h.peerArmed = true; h.sideT = 0;` after its `h.teleport` there were 0. `gaps` and `ring` also open two windows at once.
- The bot sometimes prints STUCK and goes on. How often it is caught varies from run to run on the same code.
- The loading picture: `node tools/loader.mjs` has the game paint him for `index.html`. Run it again after a change to his model, his paint or his line. `check` paints him anew each time and fails when he no longer looks like the stored pictures.
- Saves: `src/game/save.ts` checks every field when loading. When a field changes its meaning, raise `VERSION` and add a step to `MIGRATE`. A save that is replaced or unreadable is kept under `sauropod.save.aside`.
- Models and rock: the build also stores them packed as `.glb.gz` and `.bin.gz` (`vite.config.js`), `src/core/loading.ts` unpacks them and falls back to the plain file.
- Rustling reeds are heard by people: changing how plants swing changes the sneaking. `LAIR_BEND` in `world.ts` therefore only changes how they are drawn.
- Formatting, without adding a dependency: `npx prettier@3.10.3 --print-width 130 --single-quote --no-config --write "src/**/*.ts" "tools/*.mjs"`. `git config blame.ignoreRevsFile .git-blame-ignore-revs` lets `git blame` look past the commit that did it to everything.

## Open
- **Nobody new has played the whole chain in one go.** Of the four testers after run 7 none found the cave; the user leaves the way there as it is.
- **Controller:** on the page Credits the browser blocks the new page when "All sounds and licences" is opened with it. Mouse and keys work; left as it is for now (user, 2026-12-30).
- **Not tested:** a real iPad, a real touchpad (a two-finger swipe may make the browser go back a page), Linux, any machine but one M4. The tools run in Chrome only, Michael also plays in Safari.
- **Frame time (2026-12-28):** the slowest spot 12.3 ms by day; at night 11.5 ms, and 15.3 ms on a laptop warm from measuring. The limit is 16.7.
- **The camp by day:** does fetching the bread without the wig feel too hard? The script is caught several times on the way. The user plays it.
- **Neck in the camp:** the reeds stay up (option A). If the neck still feels thin after playing, head height counts in the open as well (option B).
- **What the stars are for.**
