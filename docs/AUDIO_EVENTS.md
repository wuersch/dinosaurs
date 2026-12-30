# Events for audio
Emitted on one bus (`src/core/events.ts`). What is heard of them, and what is planned, is in `SOUND.md`; today `footstep`, `frog.croak`, `caveman.alarm` and `camp.drum`; the rustling follows `World.brush`. The ground under a foot is worked out for the ear alone in `src/audio/ground.ts`: `surface` is what people go by.

| Event | Payload | When |
|---|---|---|
| `footstep` | surface `earth`/`water`, weight 0-1, x, z, which foot | a foot lands |
| `foliage.rustle` | strength 0-1, x, z | he pushes through plants (max 4/s) |
| `hero.gait` | gait | idle/sneak/walk/run changes |
| `hero.blink`, `hero.sigh` | | |
| `sign.hammer` | x, z | one blow on the post of a new sign |
| `critter.flee` | kind, x, z | a bird takes off |
| `region.color` | fraction 0-1 | once a second, share of the walkable ground painted |
| `hero.bump` | speed, x, z | he walks into something large |
| `caveman.suspicious`, `caveman.alarm`, `caveman.giveup` | id, x, z (`giveup`: id) | a caveman wonders, shouts, stops looking |
| `camp.drum` | x, z | a beat of the drum |
| `friend.mood` | mode | the friend starts doing something else |
| `friend.step` | foot 0-1, x, z | the friend puts a foot down |
| `trunk.break` | x, z | the burnt stump breaks, or the totem gives way |
| `hero.snore` | x, z | the ending: he sleeps, until the pictures of everybody are over |
| `friend.bonk` | x, z | the friend headbutts something |
| `item.grab`, `item.eat`, `item.place` | kind | his mouth takes, eats or puts down |
| `item.give` | kind, to `rug`/`nest`/`hungry`/`bowl` | he hands something over |
| `hero.caught` | by | a lunge lands |
| `hero.escaped`, `hero.sleep` | | a chase ends well; he lies down |
| `hero.disguise` | on | the wig goes on or falls off |
| `quest.step` | step | a step of the story is done |
| `region.enter` | region `swamp`/`jungle`/`caves`/`steps` | he crosses the edge of a region; `steps` is wherever he comes out of the dark hall |
| `hero.under`, `hero.gasp` | on; none | his head goes under or comes up; the breath is used up |
| `croc.sing`, `frog.croak` | x, z | the mother calls; a frog croaks (choir, where it sits when he is near, in his mouth, or put down) |
| `pup.free`, `pup.home` | n | a little crocodile leaves its trap; it reaches its mother |
| `fisher.mood` | mode | the fisherman starts doing something else |
| `fisher.net` | hit | the net lands |
| `fisher.dunked` | x, z | the raft goes over |
| `heron.land`, `heron.leave` | | on his head |
| `secret.found` | id | one of the four of the swamp or the four of the caves |
| `geyser.blow` | x, z | a geyser begins, about four seconds of it |
| `water.falls` | x, z | the waterfall by the caves, heard at home as a ring on the page |
| `kid.laugh` | glad, x, z | a child hops: glad as it runs past him, else while it pokes the armoured one |
| `giant.step` | x, z | the armoured one comes down as he shuffles aside |
| `giant.yawn` | x, z | the armoured one yawns, gets up and makes room |
| `belly.rumble` | x, z | the hungry one at the cave |
| `mural.pose` | n | the painter has finished a picture |
| `kitten.pounce` | n, x, z | the kitten lands on his shadow |
