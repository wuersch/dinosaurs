# Sound

**State:** step 1 of 2 is built: the instruments, the listening page, his feet on every ground, the nest by day and by night, and the drum as it is heard there. The rest is the plan at the end, and waits for Michael's answer. `npm run listen` opens the listening page.

## The idea
No music. A big, gentle animal in a small world that goes about its business, and far away somebody drums. The drum is the only sound with a beat, and the only one that never rests as long as it hangs there: soft at the nest, every five seconds, just often enough that one waits for the next. When it is gone, the quiet should be the reward. Everything else comes in short turns with long rests.

- **His step has weight, but no boom.** He puts down seven feet a second when he walks. If all were alike he would patter, so one in each round carries his weight, one a part of it, two are only just heard.
- **Those who live there notice him.** A cricket or a bird close by falls silent at a heavy step and takes a few seconds to dare again. Sneaking does not disturb them, just as the birds judge him by his speed.
- **The page is paper.** Where the painted land ends, his feet crackle on the bare sheet.

## Where the sounds come from
**None is a recording.** The game works every sound out itself, from noise and tones (`src/audio/sounds.ts`). So there is nothing to download, no foreign licence, and every take is a new one: once it has been heard the next is made, in a worker beside the game. Nothing loops, the wind neither: it is pieces of 11 and 13 seconds, each played once, that run into each other.

Source of all of them: made for this game by Claude, in this repository. Licence: MIT like the rest of the code (`LICENSE`). Third-party sounds: none.

| Sound | What it is | When |
|---|---|---|
| `step.earth` | trodden earth | the camp, the people's road |
| `step.grass` | grass of a clearing | the nest's clearing, the lanes, the lawn at the caves |
| `step.leaves` | undergrowth, fallen leaves | off the ways |
| `step.twigs` | twigs that tick and snap | in the nest |
| `step.stone` | bare rock, a little sand | foot of the mountain, the way to the caves |
| `step.hall` | the same, and the hall gives it back | hall, passage, tunnel |
| `step.crust` | crumbly, hollow underneath | the warm ground |
| `step.mud` | squelches, and lets go with a smack | the way into the swamp, its hummocks |
| `step.water` | a splash and drops | pond, stream, shallows, warm pools |
| `step.deep` | a leg pushing through water | deeper than 0.6 m |
| `step.paper` | a sheet that crackles | where the page ends |
| `air.breeze` | low wind | nest, all day |
| `air.leaves` | leaves in the trees, single ones too | nest, half as much at night |
| `bird.tit` | two notes, over and over | nest, by day, less at noon; a second one answers from further off |
| `bird.chirp` | one to three chirps | nest, by day, from the ground |
| `bird.evening` | round whistles, a twitter at the end | nest, 17.2 to 20.8, and before sunrise |
| `bird.wings` | a bird takes off | event `critter.flee` |
| `cricket` | four of them, each with its own pitch and pace | nest, from 18.7 to 5.2 |
| `owl` | a good way off in the west | nest, from 20.8 to 4.6, once or twice a minute at most |
| `bee` | a fat one goes by | nest, 9 to 18.3, rarely |
| `plip` | something small in the pond | nest, rarely |
| `drum` | one beat, and the mountain gives it back | event `camp.drum`, heard everywhere |

## How it works
- `sounds.ts` the sounds, `dsp.ts` what they are made with, `ground.ts` what he walks on, `places.ts` what lives where and when, `audio.ts` plays it, `worker.ts` works it out.
- The sound only listens, to the bus and to where he is. It sends no event, so the stored trace is the same with it and without.
- **Ears** are beside him, with the camera's left and right. Twice as far is 6 dB softer, and duller.
- **Loudness** is set for each sound in LUFS at a given distance (`level`, `near`) and every take is brought to it.
- **The first touch** of a key, the mouse or the screen wakes the sound; before that nothing exists. It comes up over about two seconds. Off lets go of the sound card. In a hidden tab it is asleep.
- **Without a sound**, because the browser has none, never allows it or can't start the worker, the game is silent, as it was before.
- On an iPad the sound obeys the mute switch, as games there do.
- **Settings:** on or off, and low, medium, high. Behind the menu the world is further away.

## Instruments
| Tool | What it judges |
|---|---|
| `hear` | Every sound by itself, no browser needed to make it: pitch, length, attack, rhythm, loudness, clicks, what a small speaker leaves of it, whether two takes are alike and grounds can be told apart. The limits were written down before the first measurement. Spectrograms in `captures/sounds.png` |
| `ear` | Two networks trained on real recordings say what they hear, one freely, one from 32 sentences with ten decoys. They live in `captures/ear`, not in the repo |
| `places` | Records the nest at four hours and measures the mix: peaks, start, calm and lively moments, whether anything comes back |
| `sound` | The running game with real keys: the right ground under his feet with a photo of each, left and right, near and far, day and night, menu, off, blocked. `captures/sound.log` says what played when and where. `HEADLESS= node tools/sound.mjs --only=cost` measures the frame |
| `listen` | Opens the listening page for Michael |

## Plan for step 2
**Places.** Each fades into the next over 10 to 20 m, like the nest does now.

| Place | By day | At night |
|---|---|---|
| Forest and ways | the nest's wind, fewer birds and further away, a branch that creaks | wind, single crickets, the owl nearer |
| Camp | fire, a murmur of voices without words, a knock on wood; the drum close | fire, snoring, the drum |
| Granny's glade | her pot simmers, she hums two or three notes, never a tune | embers |
| Swamp | a low hum of insects, frogs one by one, water at the trunks, bubbles | the frogs' choir, crickets, bubbles where the wisps are |
| Stream and fall | water by its slope: a trickle, a gurgle, the fall; heard before it is seen | the same |
| Caves | drops with an echo, the fire, wind in the mouth of the cave | the same, whatever the hour |
| Warm ground | hiss of steam, mud that plops, the volcano's rumble from time to time | the same, fewer insects |
| End of the page | the wind gets thin, and stops | the same |

**What happens.** Everything on the bus gets a sound, or silence on purpose.

| Who | Sound | Trigger |
|---|---|---|
| Him | sigh, blink (silent), bump and huff, chewing, a yawn, snoring in the nest, a belly that rumbles | `hero.sigh`, `hero.bump`, `item.eat`, `hero.sleep`, `belly.rumble` |
| Him in plants | rustling by strength, reeds drier than ferns | `foliage.rustle` |
| Him in water | going under dulls the whole world; coming up a gasp and drops | `hero.under`, `hero.gasp` |
| His mouth | takes, puts down, hands over; each thing by what it is made of | `item.grab`, `item.place`, `item.give` |
| Cavemen | "hm?", "hey!", a grumble when they give up; each man his own voice, made by mouth and never a word | `caveman.suspicious`, `.alarm`, `.giveup`; now and then in the routine |
| Friend | short squeaks by mood, a small bonk | `friend.mood`, `friend.bonk` |
| Swamp | the mother's song, her young, one frog and the choir, the fisherman's mutter, net and splash, the heron's wings | `croc.sing`, `pup.*`, `frog.croak`, `fisher.*`, `heron.*` |
| Caves | the armoured one's yawn, the painter's brush, the kitten's pounce | `giant.yawn`, `mural.pose`, `kitten.pounce` |
| Land | geyser, waterfall, the hammer on a sign | `geyser.blow`, `water.falls`, `sign.hammer` |
| Found | no jingle: the world holds its breath for a moment, then one bird | `secret.found` |

**The drum** is tamed near the camp (there it beats once a second), is covered by the mountain in the caves, and at the end it is not there any more: the nest's night goes on without it.

**Then:** the whole mix while he plays through the chain with real keys, and a fresh subagent that judges the design from the evidence.
