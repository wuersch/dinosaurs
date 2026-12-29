# Quest chain brief

**A record, not kept up to date.** The brief for the quest chain of 2026-12-26; what it leaves open has been settled since. How the game works today is in [DESIGN.md](DESIGN.md).

Status: 26 December 2026, from the design discussion between Michael and Claude. Items marked *(proposed)* came from Claude and were not explicitly confirmed. Everything else is Michael's decision.

## Why

The areas and the art direction are there, but the puzzles don't connect. The drum problem is solved between camp and swamp, so the caves are a side trip and the volcano is only a view. The game is short, so it gets one long chain of quests that leads through every area to the ending. A few optional parts stay, either to make things easier or just for fun.

## The chain

1. **Nest → camp gate.** He can't sleep because of the drum. A guard sits at the only entrance.
2. **Granny's wig.** Granny sits outside the camp. Two foods on her rug, both from outside the camp, give him the wig.
3. **Camp, first visit (day).** A frog lures the guard away. With the wig he reaches the kitchen window and takes the bread.
4. **Cave mouth.** Bread for the hungry man, the way in is free.
5. **Cave hall.** Three kids won't sleep and poke the armoured dino. Three shadow paintings and a bedtime story put them to bed. The armoured dino moves aside.
6. **Swamp.** Free mama croc's three little ones from the traps and get the egg. (Can be done any time before step 7.)
7. **Volcano.** The egg goes into a steamy rock nest.
8. **A night passes.** He goes home, fails to sleep, and returns to the hatched friend.
9. **Camp, second visit (evening or night).** The friend rams the drum post. Everyone chases him. The hero frees the drum and carries it home.
10. **Nest.** He sleeps. Credits.

## Camp

- **One entrance.** Close the rear entrance. Access only through the main entrance.
- **Guard.** The man watching the entrance matters again: a frog set down nearby lures him away by day. *(proposed)* At night a glowing mushroom does the same. *(proposed)* The wig does not get him past the guard, because the entrance is narrow and the wig already fails at close range.
- **Granny moves out.** New place: the quiet corner outside the camp, west of the nest and south of the camp, near where the rear entrance is today. This clears the busy camp and gives the empty west a purpose.
- **Wig.** Makes the bread much easier, but it can be had without it (user, 2026-12-28; before: almost mandatory). The foods for it come from outside the camp; no mandatory granny food inside the camp. *(proposed)* One easy food near the nest, one fish from the fisherman in the swamp. Bread is to be had only by day.
- **The wig must not solve the drum.** *(proposed)* Carrying the drum voids the wig; food does not (user, 2026-12-29). The rope can't be undone while the king sits on the drum.
- **King.** Awake and drumming around the clock.
- **Villagers at night.** They sleep with ear protection (Michael: "Pamirs"), which explains why they can sleep and he can't. *(proposed)* Sleepers can't hear him, so only sight matters at night. *(proposed)* Optional gag: a spare pair lies in the camp, he tries it, it slides off his head.

## Swamp

- **Mama croc replaces the big toad.** A fat, crocodile-like dino mother. The tadpoles become little crocs. The dive, trap and follow mechanics stay.
- **Frogs.** The singing frogs and a few random ones stay. Frogs are otherwise used less.
- **The egg.** *(proposed)* It is visibly not hers (much bigger, different pattern), and she nudges it over as thanks, so taking it doesn't read as theft.

## Caves

- **Hungry man.** Unchanged: he wants bread, then sits at his fire outside the cave.
- **Kids and parent.** Three kids poke the armoured dino with sticks and stones. A parent stands next to them, gesturing and shouting, and is ignored. The parent asks for help. This replaces the painter as a separate character.
- **Paintings.** The existing shadow mechanic (dashed ring, fill the chalk outline, hold still).
  - After the first painting, one kid notices and sits by the fire to watch.
  - After the second, the second kid notices, alerts the third, and both join at the fire.
  - After the third, the parent points at the paintings with the stick and tells the story of a dino who can't sleep because of drumming. Then the kids scramble to their mats around the fire.
  - *(proposed)* The story also shows the rest of the chain in pictures (egg in steam, small headbutter, broken post), so the player learns why he needs the egg and where it goes.
- **Armoured dino.** No longer needs a night light. Once the kids are in bed, E on it makes it move aside.
- **Glowing mushroom.** *(proposed)* Its job is now the night lure in the camp.
- **Cat and bats: open.** Two options:
  - Michael: the bats keep the kids awake after they lie down (they point, scared). The hero takes a stick from the fire and shoos the bats along the ceiling with his neck until they fly out. Could be optional. The cat might move to the volcano, role unclear.
  - Claude *(proposed)*: the smallest kid stays awake because of the bats. The hero leads the kitten to the mats with the shadow of his head, it curls up with the kid. Reuses an existing mechanic and frees the mushroom the kitten sat on.

## Volcano

- A steamy corner with a nest of rock. Not a geyser: the egg is warmed, not boiled.
- The egg is placed there with E.
- **Hatching takes a day and night cycle.** When he returns, the friend sits in cracked shells. No hatching animation and no pop-in.
- *(proposed)* The wait runs on the existing nest interaction: E at his own nest advances the time in three phases, shown as a failed attempt to sleep. The same interaction succeeds at the very end.

## The friend

- He comes from the egg. The two-minute timer and the other old triggers go.
- Michael isn't fond of the current model but doesn't want to make it worse. *(proposed)* Try hatchling proportions on the existing rig (smaller, rounder, big head and eyes) on a branch and compare side by side before deciding.
- A headbutt destroys things; it doesn't tear ropes. Currently nothing breaks. *(proposed)* He rams the post, it cracks and tilts, and the king tumbles off. The rope loop now sits on a stump, and the hero lifts it off with his neck (neck high, hold briefly).
- Keep the best part: the villagers get very agitated and run after him.

## Ending

1. The friend rams the post. King and villagers chase him out of the camp.
2. He reaches mama croc in the swamp. King and villagers stay at the water's edge, gesturing at him. They don't return.
3. The hero takes the drum and carries it to the nest. There is no threat on this walk.
4. E at the nest, he sleeps, credits roll.

Evening or night is the preferred time for the finale, since sleeping is the last thing he does, but it should not feel forced. *(proposed)* Night is simply easier: most villagers sleep and the mushroom lure works.

The crowd at the swamp is a detail for completionists who go and look. It does not have to be shown.

## Stays optional

- The stars in swamp and caves
- The fisherman and his portraits
- Extra lures and foods beyond what the chain needs

## Removed or changed

- Rear entrance to the camp
- The painter as a character
- The armoured dino's need for a night light
- The friend's appearance by timer or by first food for granny
- Big toad and tadpoles (now mama croc and little crocs)
- "Carry the drum home without getting caught"

## To verify in the code

- How long the walk from the volcano to the nest and back takes. If it drags, add a place to sit at the rock nest that advances time.
- Whether time also passes by itself, or only through E at the nest.
- Whether granny's new corner has enough room and reads well from the nest.
- That the guard can't be bypassed anywhere once the rear entrance is closed.
- That the old save format either migrates or is reset cleanly.

## Goal prompt for Claude Code

```text
/goal Read docs/BRIEF.md, docs/PROGRESS.md and docs/QUEST_CHAIN.md. Turn the game's
quests into one connected chain that leads through every area to the ending.

QUEST_CHAIN.md is a set of ideas from a design discussion. It was written without
looking at the code and after only a short look at the running game, so treat it as
intent, not as a spec. What I care about: one chain instead of loose puzzles, every
area matters (caves and volcano most of all), the mechanics we already have get
reused instead of new ones piling up, nothing needs text, and he sleeps at the end.

First check the ideas against reality. Play the current game through from a new save
with real input and read the code that the ideas touch. For each idea, decide whether
it fits as it is, needs adapting, or should be replaced, and say why: not enough
space, walks that drag, timing that doesn't work, an implementation out of proportion
to what it adds, or a clash with something that already plays well. Write this down
in docs/QUEST_CHAIN_REVIEW.md before you build, and answer the points under "To
verify in the code" there. Don't wait for my approval, carry on.

Then build it, and use your own judgment. You have creative freedom in how the ideas
are put into practice. Deviate from the plan where you see a better opportunity or
where an idea turns out hard to solve well, including the points I decided myself
and the open one about cat and bats. A smaller change that plays well beats a
faithful one that doesn't. Keep a short list of every deviation with its reason.

Get the whole chain playable end to end with existing or plain placeholder art first.
Only then dress the new pieces in the look of the rest. Try changes to the friend's
model on their own commit so I can compare before and after.

Work on a new branch, commit at every working state and don't push. Keep the iPad
with a keyboard working.

Done when all of this is shown in the conversation: the review file; a scripted run
with real input that completes the chain from a new save, with counts and the time
taken; a second run showing that the obvious shortcuts don't work (the drum without
the friend, the camp other than through the gate); a fresh playtester subagent that
has not seen the code or the brief has played it and reported where it was confused,
bored or stuck, and those points are fixed; zero console errors; performance within
budget; no regression of the look at the existing bookmarks; the list of deviations.
Then stop for my review. Or stop after 60 turns and report honestly where it stands.
```
