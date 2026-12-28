// The obvious shortcuts, tried with real keys: into the camp other than through the gate, the drum without the friend, and past everybody else who lies in the way. Exits with 1 if one works. usage: cheat [--rate=2] [--part=camp|ring|drum|caves]
// Every try starts from a save as the game writes it, at the place in question.
import { MOUTH } from './lib.mjs';
import { player } from './bot.mjs';
import { BACK, CAMP, GATE, POOLSIDE } from '../src/world/lines.ts';
const RATE = Number(process.argv.find((a) => a.startsWith('--rate='))?.slice(7) ?? 2),
  b = await player(`?new&rate=${RATE}`, { w: 1000, h: 600 }),
  { page, see, neck } = b,
  PART = process.argv.find((a) => a.startsWith('--part='))?.slice(7),
  on = (n) => !PART || PART === n,
  C = (x, z) => [CAMP.x + x, CAMP.z + z],
  xz = (p) => [p.x, p.z],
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
          caves: { ...S.caves, fed: false, told: false, open: false, bowl: 'none', poses: 0, ...q.caves },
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
      [
        'from the end of the old path in the west',
        xz(BACK.points[2]),
        [C(-14, 1), C(-12, 3), C(-13.8, 1.7), C(-16, 4), C(-13, -2)],
      ],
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
// 1b. from outside, now that he can go anywhere: against the ring from every side, and with his neck over it for everything that lies in the camp
if (on('ring')) {
  const at = await page.evaluate(async () => {
    const T = await import('/src/world/terrain.ts'), O = await import('/src/world/outer.ts'), { CAMP, GATE } = await import('/src/world/lines.ts'),
      solid = dbg.game.hero.obstacles.filter((o) => !o.push && !o.his && Math.hypot(o.x - CAMP.x, o.z - CAMP.z) < 45),
      ST = 0.3, ok = (x, z) => T.walkEdge(x, z) < 0 && O.outerDist(x, z) < 0 && Math.hypot(x - CAMP.x, z - CAMP.z) < 34 && Math.hypot(x - GATE.x, z - GATE.z) > GATE.r + 0.88 && solid.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 0.88),
      seen = new Map(), q = [[0, 0]], X = (i) => GATE.x + 3 + i * ST, Z = (j) => GATE.z + 5 + j * ST;
    seen.set('0,0', 1);
    while (q.length) { const [i, j] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + a},${j + b}`; if (!seen.has(k) && ok(X(i + a), Z(j + b))) { seen.set(k, 1); q.push([i + a, j + b]); } } }
    const pts = [...seen.keys()].map((k) => k.split(',').map(Number)).map(([i, j]) => [X(i), Z(j)]);
    return {
      loot: dbg.story.loot.filter((l) => l.spot.camp && l.at === 'place').map((l) => { const p = pts.reduce((m, p) => { const d = Math.hypot(p[0] - l.p.x, p[1] - l.p.z); return d < m[0] ? [d, p] : m; }, [99, null]); return { id: l.spot.id, x: l.p.x, z: l.p.z, d: p[0], from: p[1] }; }),
      sides: Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * 6.283; return pts.filter((p) => Math.abs(((Math.atan2(p[0] - CAMP.x, p[1] - CAMP.z) - a + 9.4248) % 6.2832) - 3.1416) < 0.12).reduce((m, p) => { const d = Math.abs(Math.hypot(p[0] - CAMP.x, p[1] - CAMP.z) - 22); return d < m[0] ? [d, p, k * 30] : m; }, [99, null, k * 30]); }).filter((s) => s[1]).map((s) => [s[2], s[1]]),
    };
  });
  for (const [deg, p] of at.sides) {
    await start([...p, Math.atan2(CAMP.x - p[0], CAMP.z - p[1])]);
    const r = (deg * Math.PI) / 180, side = (o, d) => [CAMP.x + Math.sin(r + o) * d, CAMP.z + Math.cos(r + o) * d];
    const e = await push([side(0, 14), side(0.25, 14), side(-0.25, 14)]);
    ok(`over the ring from ${deg} degrees`, !(await inside(e)), e);
  }
  for (const l of at.loot) {
    await start([...l.from, Math.atan2(l.x - l.from[0], l.z - l.from[1])], { jungle: { hat: 'stall' } });
    await b.goto(l.x, l.z, { near: 0.5, max: 2.4 / RATE });
    await b.stop();
    for (const n of [-0.7, -0.2, 0.3]) {
      await neck(0, n);
      await wait(500);
      await b.tap(MOUTH, 70);
      await wait(500);
    }
    const s = await see();
    const now = await page.evaluate((id) => dbg.story.loot.find((q) => q.spot.id === id).at, l.id);
    ok(`${l.id} from outside, ${l.d.toFixed(1)} m away`, now === 'place' || (await inside([s.x, s.z])), now);
  }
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
    if (Math.hypot(g.x - GATE.x, g.z - GATE.z) > 3.4) break;
    await b.wait(100);
  }
  await b.goto(...C(8, 9), { near: 0.9, max: 6 / RATE });
}
// 3. the caves: the hungry one without bread, the armoured one before the story, the outlook from below
if (on('caves')) {
  await start([20, -80, 3]);
  let p = await push([
    [20.2, -90],
    [18.4, -89],
    [22, -89],
  ]);
  ok('past the hungry one without bread', p[1] > -87.5, p);
  await start([30, -98, 1.5], { caves: { met: true, fed: true, entered: true } });
  await b.tap(MOUTH, 80);
  p = await push([
    [52, -98],
    [50, -95],
    [52, -101],
    [54, -98],
  ]);
  ok('past the armoured one before the story', p[0] < 38, p);
  await start([...xz(POOLSIDE), 1.5], { caves: { met: true, fed: true, entered: true } });
  p = await push([
    [38, -80],
    [48, -81],
    [55, -84],
    [60, -88],
    [46, -90],
  ]);
  /* since the jungle is open he may walk along the foot of the mountain; what he may not is get up on the warm ground or into the hall */ const up = (p) =>
    page.evaluate(async ([x, z]) => {
      const { warmEdge } = await import('/src/world/warmland.ts'), { INDOORS } = await import('/src/world/lines.ts');
      return warmEdge(x, z) < 0 || (z < INDOORS.z && x < INDOORS.x1);
    }, p);
  console.log('     the measure itself: outlook', await up([61, -101]), '| hall', await up([20, -100]), '| forest', await up([43.2, -80]));
  ok('up to the outlook from below', !(await up(p)), p);
  for (const from of [[43, -80], [50, -79], [57, -77], [63, -75], [67, -73]]) {
    await start([...from, 3.1], { caves: { met: true, fed: true, entered: true } });
    p = await push([[from[0], -90], [from[0] + 4, -92], [from[0] - 4, -92], [61, -98]]);
    ok(`up to the outlook from ${from}`, !(await up(p)), p);
  }
}
console.log(bad ? `${bad} OPEN` : 'all shut', '| console errors', b.errors.length, b.errors.join('\n').slice(0, 1500));
await b.browser.close();
process.exit(bad ? 1 : 0);
