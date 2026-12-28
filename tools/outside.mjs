// Chases out of the gate with real keys: he is seen in the camp, runs out, and then lets them come. Beyond the line before the gate (RULES.line, 8 m) nobody may lay a hand on him. Exits with 1 if one does. usage: outside [--n=10] [--rate=2]
import { player } from './bot.mjs';
import { CAMP, GATE, NODE, STALL } from '../src/world/lines.ts';
const arg = (k, d) => +(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d),
  N = arg('n', 10),
  RATE = arg('rate', 2),
  b = await player(`?new&skip&rate=${RATE}`, { w: 1000, h: 600 }),
  { page, see } = b,
  C = (x, z) => [CAMP.x + x, CAMP.z + z],
  xz = (p) => [p.x, p.z],
  /* where he waits for them: just beyond the line */ WAIT = [
    [GATE.x + 5.6, GATE.z + 8.2],
    [GATE.x - 2, GATE.z + 11],
    [GATE.x + 8.4, GATE.z + 6.2],
    [STALL.x - 2, STALL.z - 1],
  ];
let caught = 0,
  chased = 0,
  near = 0;
/* only chases that do go out through the gate count: caught before that, he tries again */ for (let i = 0, tries = 0; i < N && tries < N * 3; i++, tries++) {
  /* the guard sits with his frog, so the gate is open; it is day, he wears nothing */ await page.evaluate(
    ([x, z]) => {
      const s = dbg.story;
      s.noSave();
      dbg.trial(x, z);
      dbg.setTime(10);
      Object.assign(s.S.jungle, { ate: true, turned: true, frog: true, hat: 'stall' });
      s.S.learn = ['move', 'neck', 'act', 'sneak', 'run', 'eat'];
      dbg.game.session.regions.find((r) => r.name === 'jungle').settle();
    },
    C(8.6, 9.8),
  );
  await b.wait(300);
  const inCamp = (s) => page.evaluate(([x, z]) => dbg.game.session.regions.find((r) => r.name === 'jungle').isIn(x, z), [s.x, s.z]),
    n0 = (await see()).s.caught;
  /* a tall neck beside the gate: he waits there until somebody raises the alarm */ await b.neck(0, 0.9);
  for (let k = 0; k < 400 / RATE; k++) {
    const s = await see();
    if (s.s.men.some((m) => m.mode === 'alarm')) break;
    await b.wait(50);
  }
  await b.neck(0, 0);
  let out = false,
    from = 0,
    dist = 99,
    after = 0;
  const watch = async (s) => {
    const now = (await inCamp(s)) || Math.hypot(s.x - GATE.x, s.z - GATE.z) < 9;
    if (!now && !out) from = s.s.caught;
    out ||= !now;
    const hunters = s.s.men.filter((m) => ['alarm', 'chase', 'lunge'].includes(m.mode));
    if (!now) {
      after = Math.max(after, hunters.length);
      for (const m of s.s.men) if (!['guard', 'granny', 'girl', 'kid'].includes(m.id)) dist = Math.min(dist, Math.hypot(m.x - s.x, m.z - s.z));
    }
  };
  /* through the gate a little ahead of them, not a mile */ for (const p of [C(10.6, 13.6), WAIT[i % WAIT.length]])
    await b.goto(...p, { run: true, near: 0.8, max: 8 / RATE, flow: true, each: watch });
  await b.stop();
  for (let k = 0; k < 9000 / RATE / 100; k++) {
    await watch(await see());
    await b.wait(100);
  }
  const s = await see(),
    got = s.s.caught - n0,
    bad = out && s.s.caught > from;
  if (!bad && (got || !after)) {
    console.log(`   (does not count: ${got ? 'caught inside, before he was out' : 'nobody came after him'})`);
    i--;
    continue;
  }
  if (bad) caught++;
  if (after) chased++;
  if (dist < 2.2) near++;
  console.log(
    `${i + 1}: ${bad ? 'CAUGHT OUTSIDE' : 'not caught'}, after him outside: ${after}, nearest ${dist.toFixed(1)} m, waits at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`,
  );
}
console.log(`caught outside ${caught} of ${N}; chased beyond the gate ${chased}; somebody within reach of him ${near} | console errors ${b.errors.length}`, b.errors[0] ?? '');
await b.browser.close();
process.exit(caught ? 1 : 0);
