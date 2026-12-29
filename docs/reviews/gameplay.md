# Review: gameplay (2026-12-25, commit 37d38ab, branch `slice`)

**A record, not kept up to date.** The game of 2026-12-25; files and places it names may be gone. How the game works today is in [DESIGN.md](../DESIGN.md).

Question asked: where is it unclear, boring, unfair or exploitable; does the neck matter in
every situation; does the swamp feel different from the jungle.

Short answers:
- **The swamp feels different, not just looks different.** It is the part of the game where the
  neck is the game. Keep it.
- **The neck does not matter in every situation.** In the jungle and the camp it is a reach key
  (up for hanging things, down for things on the ground). Hiding, stealing and fleeing are
  decided by where the body is and how fast it moves (finding 2).
- **Exploitable:** yes, badly, by sleeping until night (finding 1).
- **Unfair:** nothing found. Catches were my own fault each time and cost little.
- **Boring:** nothing found in what I played. The three food runs repeat the same trip, see 2.

## How this was done, and what it does not cover
1. Read BRIEF, DESIGN, PROGRESS. Then played from `?new` in Chrome with real keys and mouse,
   one short burst of input at a time with a screenshot after each, **before reading code**:
   about ten game-minutes, nest to fruit to forager to swamp, caught twice, into the water at night.
2. Half-way I found that my own set-up was wrong: the real mouse cursor rested over the test
   window and Chrome kept feeding its position to the page, so the neck drifted away from where
   I had put it. **I threw away every neck observation from that first session** (I had wrongly
   noted "the neck sinks when the mouse rests" and "the fruit is hard to reach"; both were the
   cursor). Getting stuck, being caught, and what the page shows do not depend on the mouse and
   are kept. I then replayed in headless Chrome on the same GPU (ANGLE Metal, M4), where no
   cursor exists, from a new save.
3. Then read the rules (`caveman.ts`, `senses.ts`, `swamp.ts`, parts of `slice.ts`, `input.ts`)
   and tested what looked exploitable with real keys and mouse. Long walks were steered by a
   small script that presses WASD towards a coordinate; swamp tests were staged with
   `dbg.teleport` and `dbg.setTime`. Each finding says which.

Not played by hand: the camp by day, the wig in use, the egg and the window, the drum and the
ending, tadpoles, secrets, wool, frog decoy, gamepad, touch. Anything I say about those is
marked "read in code".

A note for the tools, outside the ten: `tools/lib.mjs` opens a headed window the same way I
first did. If the real cursor happens to lie over it, pointer events from the real mouse mix
into the run. *Suspected, not measured on the project's tools:* this may be part of why "how
often it is caught varies from 1 to 6 on the same code". Headless Chrome used the real GPU
here and ran at 60 fps; `dbg.game.input` showed `my` jump to the real cursor's position in the
headed window and stay put in the headless one.

---

## 1. Sleeping until night switches the camp off
**Measured.** New save, real keys. Ate the fruit, walked to the nest, pressed E: the clock went
from about 9.7 to 20.7. Then ran (Shift held the whole time) into the camp three times and
carried bread, berries and the camp melon to the rug. Result at game time 224 s: three foods
given, hat on the rug, `caught 0`, `suspicions 1`, `chases 1` (outrun without trying). I stood
4 m from the chief in full firelight to take the melon; he slept on.

**Read in code.** At night chief, cook, sweeper, forager and kid sleep for good
(`night: [at(…, 'sleep', 999)]` in `layout.ts`); only the guard walks. A sleeper sees nothing
(`range = asleep ? 0`) and hears at 0.3 of the usual radius, 0.75 for a loud noise
(`hear()` in `caveman.ts`); in the measured run nobody woke although I ran past all of them. The nap is offered from the first
minute and only needs `!chased`. Even without napping the first night arrives about 4 minutes
after the start (`clock += dt * 0.038` by day, start 9.5, nap counts night from 19), and
daylight lasts about 6 minutes of a 12-minute playthrough, so most players will meet the
sleeping camp anyway.

**Why it matters.** The camp's routines, cones and the sneak loop that `room` checks ("sneaking
gets the food 3 of 3, strolling gets none") can be skipped entirely, and running is the best
strategy, which is the opposite of the game's joke.

**Reproduce.** `?new`, eat the fruit, E at the nest, hold Shift and fetch three camp foods.

**Suggested fix.** Keep night easy to *enter* but change what is there:
- at night the food goes indoors: only what stands on a sill or hangs high stays out, so the
  night shift is the neck's shift (window, rack) with a guard to time;
- running inside the camp wakes sleepers (a radius for running steps that reaches them;
  keep the small one for walking and sneaking); one woken sleeper who sits up and looks is
  enough;
- consider a slower clock or a nap that only works when it is already dusk.
**Effort:** small for the hearing rule, medium for moving the food.

## 2. Outside the swamp the neck is a reach key, not the toy
**Measured.** In finding 1 all three thefts were done with the mouse parked low; the fruit with
the mouse parked high. No theft asked for a neck decision beyond that.

**Read in code.**
- Reach: `reachable()` wants the chest within 3.9 m of the thing, then the head within about
  3.1 to 3.6 m, plus "up for high, not up for low". So the body always goes where the loot is;
  the neck never lets the body stay somewhere safer. The kitchen sill is the one exception and
  it is guarded by somebody harmless.
- Being seen: `v = body * 0.75 + head * 0.45`. In the open the head's height changes nothing;
  it only counts inside a plant (tuck below −0.15) or behind a rock. The camp is a rocky
  hollow that is mostly open ground.
- Chase: the neck plays no part (finding 5).
- Disguise: neck above 0.55 gives him away. This is the one camp rule where the neck is a
  live risk, and it is a good one.
- "Raise it to scout" pays in paint and a wider camera, but nothing in the camp needs scouting
  that the default view does not show.

**Why it matters.** The brief's "his body can be perfectly hidden while his neck very obviously
is not" and "snake it over a fence while the body stays outside" currently exist only in the
swamp. The three food trips feel alike because of this.

**Suggested fix (pick one or two, do not add systems):**
- let the neck reach further than the body may safely go: about 5.5 m flat when stretched,
  and place camp food behind a ridge or in reeds so that the body waits in cover while the
  head goes shopping; a grab with the body in cover is the game's signature picture;
- make head height count in the open: a head held low is seen from less far, a head held
  high from further (the swamp already does this with `low`), and show it in the eye mark;
- give at least one camp food a "only from above" and one a "only through a gap" position.
**Effort:** medium (numbers and layout, no new verbs).

## 3. Rocks stop him dead instead of letting him slide
**Measured.** Boulder at (−5.2, 4.6) beside the nest, radius 0.81 m, 0.8 m high. Walked at it
from the west with real keys, five tries, each 5 s of holding "right", starting 0 / 0.3 / 0.6 /
0.9 / 1.2 m off its centre line: **stopped all five times** about 1.8 m short, no sideways
movement. In the blind session the same thing cost me 12 s and then 16 s at this boulder
(holding run, then run plus a diagonal), 9 s at a rock hidden under ferns east of the pond,
and twice 3 to 9 s beside granny's wig stand, where he also stood visibly inside the stand.
Five stops in roughly three minutes of travel.

**Why it matters.** DESIGN says he slides round small things and sighs at large ones; a
knee-high boulder counts as large (`big: true`). In screen-relative steering a player holds a
direction and expects to scrape past. This is also where the first playtester "got stuck at
invisible trees".

**Reproduce.** `dbg.teleport(-9.5, 4.6, Math.PI/2)`, `?steer=screen`, hold D.

**Suggested fix.** Slide along big obstacles whenever the approach is not nearly head-on
(say more than 25° off the centre), keep the stop and the sigh for a square hit; shrink the
stop radius to the drawn rock; give the wig stand a collider he cannot stand in. Nothing
that blocks may be hidden under a soft plant.
**Effort:** small to medium. `roam` and `cases stuck` already measure it.

## 4. Holding N on the pause page deletes the save, and the page says "N = sleep"
**Measured.** With three foods given and the hat earned: Esc, hold N for under two seconds.
The game restarted in the nest with `ate false`, `given 0`. The only warning is a thin red
ring round the key while it is held. The legend line is "N → nest, zzz". In my blind session
I read that line as "N: go to sleep", and sleeping is the hero's goal, so it is the key a
player will try.

**Reproduce.** Any save, Esc, hold N.

**Suggested fix.** Draw it as what it is (a torn page or a crossed-out save, not a nest),
take about 3 s, and show what will be lost while the ring fills; or ask once more with a
second key. On the same page "V → dinosaur" looks like the WASD line and does not say what
changes; draw the two steering modes side by side.
**Effort:** small.

## 5. A chase is not a decision
**Measured.** One chase in finding 1; I kept running to the rug as I was going to anyway and
it ended (`escapes 1`).
**Read in code.** He runs 5.0 m/s (`gaits.ts`), they run 4.1 and tire after 9.5 s (`RULES`);
only the lunge inside 2.1 m is faster. The rug is safe within 4.6 m and is also where the
loot goes. So once a chase has started, Shift wins it; a catch only happens when the alarm
goes off inside lunge distance. **Suspected:** this is why play tests report either many
catches (surprised at close range) or none.

**Suggested fix.** Let the first three seconds of a chase be theirs (start at about 5.5 m/s,
as "they start fast and tire" already intends) so that breaking the line of sight or diving
into cover with the neck down is what saves him, and keep the long run his. Consider letting
a chaser wait at the rug's edge and glare rather than forget.
**Effort:** small (numbers), then `room` and `chase` to check.

## 6. The heron: the rule in DESIGN is not the rule in the game, and it cancels the periscope's risk
**Measured (staged with `dbg.teleport(44, −12)` and `setTime(10)`, input real).**
- Neck up, standing still: heron landed after about 6 s.
- Plain walk: speed 1.87 to 1.98 m/s in deep water, heron gone within 0.7 s. The limit is
  `heronBears: 1.45`. DESIGN says "walking keeps it".
- Sneak (Space): 0.99 m/s, heron stays. Sneaked to 3 m from the fisherman with the neck fully
  up and waited: suspicion 0.00 throughout, his bubble shows "heron ✓".
- Standing still with the neck up 11 m from him for 40 s: suspicion stayed 0 (the heron came
  back by itself, `landings 3`).

**Why it matters.** Two things. A player who walks loses the bird and cannot tell why. And
"up: sees far and is seen from far" only holds while he moves; anyone who stops is covered
within seconds, anywhere in deep water, as often as he likes.

**Suggested fix.** Either raise `heronBears` above the wading speed or show the Space key
when it lands. Let the heron come only when the fisherman is not looking that way, or make it
a strong discount (times 0.25) instead of zero when the man is close.
**Effort:** small.

## 7. The fisherman makes up his mind in about two seconds
**Measured (staged in open deep water, pacing with the neck up, three runs).** From the first
sign of suspicion to taking aim: 2.2 s each time, at 4.4, 6.7 and 1.0 m. Ducking 0.6 s and
1.2 s after he took aim: net missed both times. Ducking after 1.7 s: netted. In the blind
session I was netted without having seen it coming; the first playtester was netted five times.

The dodge itself is fair and is the best moment in the swamp (see below). What is missing is
the phase before it: 2.2 s is too short to read his bubble, understand it and choose between
lowering the head, the rushes, or leaving.

**Suggested fix.** Slow the fill with distance so that beyond about 6 m it takes 4 to 5 s,
keep it quick up close. No change to aim, ring or flight.
**Effort:** small; `swamp` and `bogstrips net` to check.

## 8. Prompts and loot under his own body
**Seen (both sessions).** The key prompt for something on the ground is drawn at his feet or
on his flank, on top of him (melon by the forager; camp melon at night), and when he stands
over ground loot his body hides it, so "mouse down" points at his own back. Small, but the
hero's silhouette is the one thing the page promises to keep clean.

**Suggested fix.** Anchor the prompt to the thing, and move it to the free side of him when
his body covers it (`Page.free` already does this for prompts against each other).
**Effort:** small.

---

## Fine as it is: say so, change nothing
- **The first minute.** In the clean replay the opening needed no words: the red fruit on a
  blank page seen from the nest, "mouse ↑" then E on the fruit, the ring round E for holding,
  "mouse ↓" and Space appearing beside the forager, the thought bubble moving on to the drum.
  My trouble with the fruit in the first session was my set-up, not the game.
- **Being caught.** Stars, the "no dinosaurs" page, the forager hammering the next sign in
  front of me, dropped at granny's with nothing lost. Funny twice in a row. Not unfair: both
  times I had stood beside him for many seconds.
- **The swamp's core.** Body gone, neck alone above the ripples, the lantern raft coming
  closer: this read at once, at night, with no prompt. The ring on the water and the duck is
  a clear, fair, physical dodge that only this hero could do. Stillness being rewarded with a
  heron is the right kind of joke; finding 6 is about its numbers, not the idea.
- **Different from the jungle in verbs, not only in colour.** Jungle: where is my body, who
  looks where. Swamp: how high is my head, how much breath is left, can I hold still. That
  difference should stay as sharp as it is; finding 2 asks the jungle to catch up, not the
  swamp to give way.
- **The night camp to look at.** Firelight pools, the chief asleep on the drum. Finding 1 is
  about what the night allows, not how it looks.
- **Steering choice (V) and pause.** Both worked first time; screen-relative keys made the
  dense jungle manageable.
- **Granny's bubble** cycling through the foods she takes, including the fish, tells the trade
  without a word.

## Not judged
Whether the wig makes the second half too easy (read in code: with the hat on and behaving,
nobody grows suspicious at more than 3.4 m, so probably yes, but that is the reward and I did
not play it); the egg, the drum and the ending; tadpoles, secrets and what the stars are for;
length; touch and gamepad.
