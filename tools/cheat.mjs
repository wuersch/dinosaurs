// The obvious shortcuts, tried with real keys: into the camp other than through the gate, the drum without the friend, and past everybody else who lies in the way. Exits with 1 if one works. usage: cheat [--rate=2] [--part=camp|drum|caves]
// Every try starts from a save as the game writes it, at the place in question.
import { MOUTH } from './lib.mjs';
import { player } from './bot.mjs';
const RATE = Number(process.argv.find((a) => a.startsWith('--rate='))?.slice(7) ?? 2),
  b = await player(`?new&rate=${RATE}`, { w: 1000, h: 600 }),
  { page, see, neck } = b,
  PART = process.argv.find((a) => a.startsWith('--part='))?.slice(7),
  on = (n) => !PART || PART === n,
  C = (x, z) => [-23.2 + x, -39.7 + z],
  wait = (ms) => b.wait(ms / RATE);
let bad = 0;
const ok = (n, good, x) => {
  if (!good) bad++;
  console.log(good ? 'shut ' : 'OPEN ', n, JSON.stringify(x));
};
/** a game in which he stands there, with that much done */
const start = async (hero, q = {}) => {
  await page.evaluate(
    ([hero, q]) => {
      const S = JSON.parse(JSON.stringify(dbg.story.S));
      dbg.story.noSave();
      localStorage.setItem(
        'sauropod.save',
        JSON.stringify({
          ...S,
          hero,
          clock: q.clock ?? 11,
          learn: ['move', 'neck', 'act', 'eat', 'sneak', 'give', 'hat', 'run'],
          jungle: {
            ...S.jungle,
            ate: true,
            given: ['melon', 'fruit'],
            hat: 'worn',
            turned: true,
            pal: 'none',
            rope: true,
            empty: false,
            ...q.jungle,
          },
          caves: { ...S.caves, fed: false, told: false, open: false, bowl: 'none', slide: false, poses: 0, ...q.caves },
          swamp: { ...S.swamp, pups: [0, 0, 0] },
          loot: q.loot ?? [],
        }),
      );
    },
    [hero, q],
  );
  await page.goto(
    page
      .url()
      .replace(/[?&]new(=1)?/, '?')
      .replace('?&', '?'),
  );
  await page.waitForFunction(() => globalThis.dbg?.game?.frames > 10, null, { timeout: 12000 });
};
const push = async (pts, run = true) => {
  for (const [x, z] of pts) await b.goto(x, z, { run, near: 0.8, max: 7 / RATE });
  await b.stop();
  const s = await see();
  return [+s.x.toFixed(1), +s.z.toFixed(1)];
};
const inside = ([x, z]) => page.evaluate(([x, z]) => dbg.game.session.regions[0].isIn(x, z), [x, z]);
// 1. the ways into the camp. The guard is at his post, whatever he wears
for (const [n, hat] of on('camp')
  ? [
      ['through the guard, as he is', 'stall'],
      ['through the guard, in the wig', 'worn'],
    ]
  : []) {
  await start([...C(12.6, 17.4), 3.6], { jungle: { hat } });
  const p = await push([C(9.5, 11.4), C(8, 9), C(10.6, 12.6), C(8, 10), C(9.2, 13.4), C(7.4, 9.4)]);
  ok(n, !(await inside(p)), p);
}
for (const [n, from, to] of on('camp')
  ? [
      ['from the end of the old path in the west', [-46.5, -23], [C(-14, 1), C(-12, 3), [-37, -38], C(-16, 4), C(-13, -2)]],
      [
        'along the outside of the south ridge',
        C(5, 18.5),
        [C(0, 16.4), C(-6, 15), C(-11, 12.2), C(2.4, 16), C(-2, 14.4), C(-11, 12)],
      ],
      ['east of the gate', C(14.5, 14), [C(12.4, 8.6), C(10, 8), C(13.6, 6), C(11, 5), C(14.6, 3), C(11, 2)]],
    ]
  : []) {
  await start([...from, 3]);
  const p = await push(to);
  ok(n, !(await inside(p)), p);
}
// 2. the drum, once he is in, with nobody to help: by day and by night
for (const [n, clock] of on('drum')
  ? [
      ['the drum without the friend, by day', 12],
      ['the drum without the friend, at night', 23],
    ]
  : []) {
  await start([...STALLED(), 0.5], { clock, loot: [['frog3', 'ground', ...STALLED().map((v) => v + 0.8)]] });
  /* in he goes behind a frog, as anybody would */ await lured();
  await b.goto(...C(5.2, 3.6), { near: 0.8, max: 6 / RATE });
  await b.goto(...C(2.0, -0.9), { near: 0.7, max: 6 / RATE });
  let took = null;
  for (let i = 0; i < 4; i++) {
    await neck(0, 0);
    await wait(300);
    await b.tap(MOUTH, Math.max(50, 90 / RATE));
    await wait(700);
    await neck(0, 0.95);
    await wait(1500);
    const s = await see();
    took ??= s.s.steps.includes('took drum') ? 'taken' : null;
    if (s.s.caught) break;
  }
  const s = await see();
  ok(n, !took && s.s.rope, { rope: s.s.rope, tugged: await page.evaluate(() => dbg.story.S.jungle.tugged), caught: s.s.caught });
}
function STALLED() {
  return C(16.5, 17.2);
}
async function lured() {
  await page.evaluate(() => 0);
  await neck(0, -0.6);
  await wait(500);
  await b.tap(MOUTH, 60);
  await wait(1100);
  await b.tap(MOUTH, 60);
  await wait(900);
  await neck(0, 0);
  await b.goto(...C(11.6, 15.4), { near: 0.8, max: 4 / RATE });
  for (let i = 0; i < 90; i++) {
    const g = (await see()).s.men.find((m) => m.id === 'guard');
    if (Math.hypot(g.x - C(9.55, 11.4)[0], g.z - C(9.55, 11.4)[1]) > 3.4) break;
    await b.wait(100);
  }
  await b.goto(...C(8, 9), { near: 0.9, max: 6 / RATE });
}
// 3. the caves: the hungry one without bread, the armoured one before the story, the boulder without a hard head
if (on('caves')) {
  await start([20, -80, 3]);
  let p = await push([
    [20.2, -90],
    [18.4, -89],
    [22, -89],
  ]);
  ok('past the hungry one without bread', p[1] > -87.5, p);
  await start([38, -98, 1.5], { caves: { met: true, fed: true, entered: true } });
  await b.tap(MOUTH, 80);
  p = await push([
    [52, -98],
    [50, -95],
    [52, -101],
    [54, -98],
  ]);
  ok('past the armoured one before the story', p[0] < 48, p);
  /* and after it, without the egg */ await start([38, -98, 1.5], {
    caves: { met: true, fed: true, entered: true, poses: 3, told: true },
  });
  await b.tap(MOUTH, 80);
  p = await push([
    [52, -98],
    [50, -95],
    [54, -98],
  ]);
  ok('past the armoured one after the story, without the egg', p[0] < 48, p);
  await start([38, -77, 1.5], { caves: { met: true, fed: true, entered: true } });
  p = await push([
    [48, -81],
    [54.6, -85.2],
    [60, -89],
    [56, -87],
    [60, -92],
  ]);
  ok('up the short way, past the boulder', p[0] < 55.5, p);
}
console.log(bad ? `${bad} OPEN` : 'all shut', '| console errors', b.errors.length, b.errors.join('\n').slice(0, 1500));
await b.browser.close();
process.exit(bad ? 1 : 0);
