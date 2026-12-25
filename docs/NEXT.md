# Plan for the next session
Written 2026-12-25. Start here, then read `docs/DESIGN.md` and `docs/reviews/TRIAGE.md` (findings are named G, C, P, M there). Tick items off here, and delete this file when it is empty.

## Where things stand
| Branch | Contents | State |
|---|---|---|
| `main` | First clearing only | Live. Every push goes live |
| `triage-now` | Camp, swamp, the "now" group of the triage | Done and checked. Not pushed |
| `swamp-feedback` | `triage-now` plus four commits from the user's first play of the swamp | Checked, **not yet played by the user**. Not pushed, not merged |

`swamp-feedback` contains:
- **Fisherman:** follows bubbles, waits over them with the net up; the second net sinks. Check: `node tools/fisher.mjs` (at 5 m, staying put ends in the net, swimming off never does). At 8 m, very short peeks still go unpunished.
- **Frog concert:** call and response. The bubble shows the notes so far and the next move.
- **Pamir:** the toad's gift is a pair of olive ear defenders instead of wool plugs. Step 2 takes the gift out of the swamp again; the model and the icon stay.

## Step 1: bring the branches together
1. Ask the user to play the fisherman and the concert, then merge `swamp-feedback` into `triage-now`. Changing `src` reloads a running game, so ask first.
2. `tools/triage/` holds three checks from the triage, roughly written: `trace` (fixed input, one hash per part of the game; the same rules give the same hashes), `bm <name>` and `bm --cmp A B` (bookmarks, byte-exact), `oldsave` (a save from commit 37d38ab still loads). Tidy them up as part of C5.

## Step 2: one story instead of two (decided by the user)
**Problem:** the swamp's gift lets him sleep although the drum is still there. Whoever goes there first has already solved what the camp is about, and nothing says so. Whoever goes there last does not need the gift.

**New chain:** friend wants their egg -> the toad mother has it -> bring her three tadpoles -> egg to the friend -> friend knocks the drum loose -> carry it home -> sleep.

| Thing | Today | New |
|---|---|---|
| Egg (`stone`) | Kitchen sill, cave 2 | With the toad mother. She sits on it because her own three are missing, and gives it up when they are back |
| Kitchen sill | Egg | Bread, one of the foods for granny's rug at the front of the camp |
| The girl's bubble | Egg -> fried egg | Something about the bread. **The fried egg must go** |
| Toad's gift | Pamir, he sleeps with it | The egg |
| Pamir | Swamp | Put away, see "Ideas" |

Why it holds together: the friend already cannot swim and waits where the water begins, so only the hero can fetch the egg.

**To build**
- [ ] Egg at the toad; she hands it over after the third tadpole. Her bubble: three tadpoles for the egg.
- [ ] The friend's request shows where the egg is: egg, toad, water, "I can't swim". This is the biggest risk: the player must understand it without words. Today he jumps for the kitchen window and rams the rock (`TRY` in `layout.ts`); that scene needs a new place or goes.
- [ ] Bread on the kitchen sill, new bubble and new acting for the girl. Another loaf (`pie`) already lies on the sill of cave 1; keep the two apart in looks or move one.
- [ ] Granny insists on the bread: two foods of any kind plus the bread from the kitchen window. Her bubble shows the bread as its own slot from the start. Decide what the loaf on cave 1 (`pie`, also of kind `bread`) and the old bread in the yard become, so that only the one from the window counts. If the bread is eaten, lost or he is caught with it, it must come back to the window. Old saves with three foods already given keep their wig.
- [ ] No sleeping despite the drum any more: remove what depends on `swamp.wool` and `swamp.slept` in `slice.ts`, `swamp.ts`, `save.ts`.
- [ ] What happens to the egg when he is netted or caught: it goes back to the toad. Never lost.
- [ ] Old saves: raise `VERSION` in `save.ts` and write the first `MIGRATE` step. Cases: all tadpoles home already, egg already with the friend, wool already worn, drum already home.
- [ ] Thought bubbles (`plan()` in `slice.ts`) follow the new chain, also for a player who goes to the swamp first.
- [ ] "Fruit -> mouth" means "I am hungry", the first step of the camp story, and does not say what for. Eating also makes the friend appear, which nobody can know. Show the purpose, or drop the bubble and the condition once he has shown that he can eat.
- [ ] Bringing the tadpoles is too quiet: they are handed over 9.5 m away from her, and the heart covers the missing tadpole in her bubble. Hand over close to her, one after the other, a visible reaction and a tick for each, then point to the one still missing.
- [ ] Update DESIGN, `tools/slice.mjs`, `tools/swamp.mjs`, `tools/hints.mjs`.

**Done when:** a new save plays to the end in both orders (camp first, swamp first), saves from before the change load in all four cases, and a person who does not know the game finds the egg.

**Decided by the user (2026-12-25):** the bread from the kitchen window is mandatory, one of the three foods for the wig. That way everybody uses the neck at the window once.

## Step 3: small gameplay fixes
- [ ] G1: running wakes sleepers from further away.
- [ ] G8: prompts move to his free side instead of lying on his body.
- [ ] G6: show the Space key when the heron lands. DESIGN says walking keeps it, the game says only sneaking does: make them agree.
- [ ] G3, rest: running along the south side of the pair of rocks near the nest stops him. Keeping to one side was tried and made running worse.
- [ ] Neck in the camp: option A (reeds stay up) is in. If the neck still feels thin after playing, option B, head height counts in the open.

## Step 4: frame time
- [ ] P1: `perf` shows how much reserve is left.
- [ ] P3: draw plants to 26 m instead of 36, with a fade. Saves about 2 ms in the middle of the camp.
- [ ] P2: 2x instead of 4x anti-aliasing. Saves 2 to 3 ms there. The user judges it in motion.

## Step 5: code, before the next region, in this order
- [ ] C5 automatic checks, with the trace from step 1. C8 a proper interface for the tools.
- [ ] C7 one formatting-only commit (**approved by the user**, 2026-12-25). Directly before C4, C6 and C2, on its own, with nothing else in it. Proof: `tools/triage/trace.mjs` gives the same hashes before and after.
- [ ] C4 room for more than nine watchers. C6 shared code for the fisherman and the cavemen.
- [ ] C2 one place where a region plugs in.

## Later
- Look of the camp (deferred by the user) and the bigger camp (needs step 4 first). Touch controls, once the game is feature complete. C3, P5, P9.

## Ideas, not to be forgotten
- **The Pamir as ear warmers in a wintery area** (user's idea, 2026-12-25). Model `wool` in `props.ts` and icon `wool` in `icons.ts` are finished and look good, also together with the wig. Such an area is not in the brief yet.
- **Every area removes one disturbance of his sleep:** first the drum, later something in the caves and at the volcano. He sleeps properly only at the very end. Proposed by Claude, not decided.
