// Plays the whole slice from a new save with real keys and mouse, and prints its counts. usage: slice [--rate=2] [--shots] [--first=swamp] [--from=bread|stone|drum]
// --from starts a section from a prepared save, for working on it alone; only the runs without it count as the proof: one as it is, and one with --first=swamp, which fetches the egg before anything else.
import { player } from './bot.mjs';
import { GATE, dodger, egg, tadpoles } from './bog.mjs';
import { mkdirSync } from 'node:fs';
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1],
  RATE = Number(arg('rate') ?? 2),
  SHOTS = process.argv.includes('--shots');
mkdirSync('captures/slice', { recursive: true });
const FIRST = arg('first'),
  FROM = arg('from'),
  b = await player(`?new&rate=${RATE}`, { w: 1280, h: 720 }),
  { page, see, neck } = b,
  wait = (ms) => b.wait(ms / RATE),
  tap = (ms = 90) => b.tap('e', Math.max(50, ms / RATE)),
  CX = -23.2,
  CZ = -39.7,
  C = (x, z) => [CX + x, CZ + z],
  t0 = Date.now();
let lastPos = null,
  shot = 0,
  done = false;
let old = [];
const steps = async () => {
    const q = await page.evaluate(() => [...dbg.story.steps]);
    return [...new Set([...old, ...q])];
  },
  loot = () => page.evaluate(() => dbg.story.loot.map((l) => ({ id: l.spot.id, kind: l.kind, at: l.at, x: l.p.x, z: l.p.z }))),
  S = () =>
    page.evaluate(() => {
      const { map, jungle, ...s } = dbg.story.S;
      Object.assign(s, jungle); // the camp's part, without its name
      return s;
    });
const say = async (m) => {
  const s = await see();
  console.log(
    `${((Date.now() - t0) / 1000).toFixed(0).padStart(4)}s game ${s.t.toFixed(0).padStart(4)} clock ${s.clock.toFixed(1)} me ${s.x.toFixed(1)},${s.z.toFixed(1)} caught ${s.s.caught}  ${m}`,
  );
  if (SHOTS)
    await page.screenshot({
      path: `captures/slice/${String(shot++).padStart(2, '0')}_${m.replace(/\W+/g, '_').slice(0, 30)}.png`,
    });
};
const calm = async () => {
  for (let i = 0; i < 400; i++) {
    const s = await see();
    if (!s.busy) return;
    await b.wait(60);
  }
};
const go = async (x, z, q = {}) => {
  await calm();
  const n = (await see()).s.caught;
  const opt = {
      ...q,
      max: (q.max ?? 24) / RATE,
      until: (s) => {
        if (s.s.caught === n) lastPos = [+s.x.toFixed(1), +s.z.toFixed(1)];
        return s.s.caught > n || q.until?.(s);
      },
    },
    route = (await b.plan(x, z)) ?? [];
  let r = 'there';
  for (const [px, pz] of route.slice(0, -1)) {
    r = await b.goto(px, pz, { ...opt, flow: true, near: 0.6 });
    if (r !== 'there') break;
  }
  if (r === 'there') r = await b.goto(x, z, opt);
  if ((await see()).s.caught > n) {
    await say(
      `CAUGHT by ${(await see()).s.men
        .filter((m) => m.mode !== 'routine')
        .map((m) => m.id + ':' + m.mode)
        .join(' ')} at ${JSON.stringify(lastPos)}`,
    );
    await calm();
    return 'caught';
  }
  if (r === 'time') {
    const q = await see(),
      who = [...q.s.men.map((m) => [m.id, m.x, m.z]), ['friend', q.friend.x, q.friend.z]]
        .map(([n, a, c]) => [n, Math.hypot(a - q.x, c - q.z)])
        .sort((a, c) => a[1] - c[1])[0];
    await say(`STUCK on the way to ${x.toFixed(1)},${z.toFixed(1)}, nearest ${who[0]} ${who[1].toFixed(1)} m`);
  }
  return r;
};
const way = async (pts, q) => {
  for (const p of pts) {
    const r = await go(...p, { flow: true, near: 1.2, ...q });
    if (r === 'caught') return r;
  }
  await b.stop();
  return 'there';
};
const until = async (f, secs, what) => {
  for (let i = 0; i < (secs * 10) / RATE; i++) {
    if (await f()) return true;
    await b.wait(100);
  }
  await say(`TIMEOUT waiting for ${what}`);
  return false;
};
const has = async (k) => (await steps()).includes(k),
  carrying = async () => (await see()).s.carry;
/** stand near a thing, bring the head to it, bite; a few tries from slightly different spots */
const take = async (id, stand, ny, q = {}) => {
  for (let i = 0; i < 4; i++) {
    const r = await go(stand[0] + ((i % 3) - 1) * 0.4 * (i > 0), stand[1] + 0.3 * (i > 1), { near: 0.6, max: 25, ...q });
    if (r === 'caught') return false;
    await neck(0, ny);
    await wait(900);
    await tap();
    await wait(1300);
    if (await carrying()) {
      await neck(0, 0);
      return true;
    }
  }
  await say(`could not take ${id}`);
  return false;
};
const quiet = async (x, z, r, secs = 40) =>
  until(
    async () =>
      (await see()).s.men.every(
        (m) =>
          ['granny', 'kid', 'girl'].includes(m.id) ||
          m.asleep ||
          (m.sus < 0.08 && (Math.hypot(m.x - x, m.z - z) > r || ['drum'].includes(m.act))),
      ),
    secs,
    'a quiet moment',
  );
/** past the gate only while the guard is on his round, as anybody would after the first time */
const slip = async () => {
  await calm();
  await until(
    async () => {
      const g = (await see()).s.men.find((m) => m.id === 'guard');
      return g.mode === 'routine' && Math.hypot(g.x - C(8.2, 13.4)[0], g.z - C(8.2, 13.4)[1]) > 4.5 && g.z < C(0, 10)[1];
    },
    45,
    'the guard to walk off',
  );
};
const HOME = [0, 0.5],
  TRAIL = [-7.6, -12.2],
  RUGAT = [-12.4, -19.4],
  SW = C(-11.0, 12.2),
  WEST = C(-15.4, 6.5);
const finish = async (why) => {
  if (done) return;
  done = true;
  await b.stop();
  await say(why);
  if (!SHOTS) await page.screenshot({ path: 'captures/slice/end.png' });
  console.log(
    JSON.stringify({
      result: why,
      realSeconds: Math.round((Date.now() - t0) / 1000),
      steps: await steps(),
      counts: await page.evaluate(() => dbg.story.counts),
      save: await S(),
      men: (await see()).s.men.map((m) => `${m.id}:${m.mode}`),
      consoleErrors: b.errors.length,
    }),
  );
  if (b.errors.length) console.log(b.errors.join('\n').slice(0, 2000));
  await b.browser.close();
  process.exit(why === 'COMPLETE' ? 0 : 1);
};
setTimeout(() => finish('OUT OF TIME'), 560000 / Math.max(1, RATE / 2));

if (FROM) {
  // a save as the game itself would have written it
  await page.evaluate((from) => {
    const s = {
      ...dbg.story.S,
      hero: [-12.4, -18.6, 2.4],
      clock: 11,
      jungle: {
        ...dbg.story.S.jungle,
        ate: true,
        given: from === 'bread' ? ['melon', 'fruit'] : ['melon', 'fruit', 'bread'],
        ...(from === 'bread' ? {} : { hat: 'worn', pal: from === 'stone' ? 'met' : 'ally' }),
      },
      learn: ['move', 'neck', 'act', 'eat', 'sneak', 'give', 'hat'],
      swamp: { ...dbg.story.S.swamp, ...(from === 'bread' ? {} : { entered: true, asked: true, tads: [2, 2, 2] }) },
      loot: [
        ['lunch', 'gone', 0, 0],
        ...(from === 'bread' ? [] : [['loaf', 'gone', 0, 0]]),
        ['fruit2', 'gone', 0, 0],
        ...(from === 'drum' ? [['stone', 'dome', 0, 0]] : []),
      ],
    };
    dbg.story.noSave();
    localStorage.setItem('sauropod.save', JSON.stringify(s));
  }, FROM);
  await page.goto(
    page
      .url()
      .replace(/[?&]new(=1)?/, '?')
      .replace('?&', '?'),
  );
  await page
    .waitForFunction(() => globalThis.dbg?.game?.frames > 10, null, { timeout: 12000 })
    .catch(async () => {
      console.log(
        'SAVE DID NOT LOAD',
        b.errors.join('\n'),
        await page.evaluate(() => JSON.stringify(globalThis.dbg?.errors ?? 'no dbg')),
      );
      process.exit(1);
    });
  await say(`from ${FROM}`);
}
if (FIRST === 'swamp') {
  // the other way round: the toad mother before the camp, the wig not at all
  await until(() => has('awake'), 20, 'waking');
  await say('awake');
  const wet = dodger(neck),
    bog = {
      go: (x, z, q = {}) => {
        wet.reset();
        return go(x, z, { max: 30, each: wet, ...q });
      },
      neck,
      tap,
      wait,
      until,
      calm,
      say,
      see,
      has,
    };
  await bog.go(...GATE, { max: 60 });
  await tadpoles(bog);
  await egg(bog);
  await wait(5000);
} else if (!FROM || FROM === 'bread') {
  if (!FROM) {
    await until(() => has('awake'), 20, 'waking');
    await say('awake');
    // 1. the hanging fruit: neck up, bite, hold to eat
    const fr = (await loot()).find((l) => l.id === 'fruit');
    if (await take('fruit', [fr.x + 1.4, fr.z + 0.9], 1)) {
      await b.wait(200);
      await tap(1100);
      await until(() => has('ate'), 5, 'eating');
      await say('ate');
    }
  }
  // 2. the forager's lunch, from behind, on tiptoe; then two more foods; each goes to the rug
  const give = async () => {
    if ((await see()).x > -20) await way([TRAIL, [-9.6, -16.4]]);
    else await slip();
    await go(...RUGAT, { near: 0.8 });
    await neck(0, -0.4);
    await wait(500);
    const n = (await S()).given.length;
    await tap();
    await wait(1500);
    const ok = (await S()).given.length > n;
    await say(ok ? `gave food ${n + 1}` : 'giving did not work');
    return ok;
  };
  const foods = {
    lunch: async () => {
      const l = (await loot()).find((q) => q.id === 'lunch');
      await way([[-4.5, -8.2]]);
      return take('lunch', [l.x + 1.6, l.z + 1.4], -0.7, { sneak: true });
    },
    fruit2: async () => {
      const l = (await loot()).find((q) => q.id === 'fruit2');
      await way([HOME, [-20, 9]]);
      return take('fruit2', [l.x + 1.3, l.z + 1.2], 1);
    },
    loaf: async () => {
      for (let i = 0; i < 4; i++) {
        const l = (await loot()).find((q) => q.id === 'loaf');
        await go(...RUGAT, { near: 1 });
        await slip();
        if ((await way([C(-0.5, 17.4), SW, WEST])) === 'caught') continue;
        await go(...C(-15.0, 1.8), { near: 0.6 });
        await quiet(l.x, l.z, 4, 25);
        if ((await take('loaf', C(-14.4, 0.9), -0.55)) && (await way([WEST, SW], { sneak: true })) !== 'caught') return true;
      }
      return false;
    },
    fruit: async () => {
      const l = (await loot()).find((q) => q.id === 'fruit');
      if (l.at !== 'place' && l.at !== 'ground') return false;
      await way([HOME]);
      return take('fruit', [l.x + 1.4, l.z + 0.9], 1);
    },
  };
  for (let round = 0; round < 6 && (await S()).given.length < 3; round++)
    for (const [id, get] of Object.entries(foods)) {
      if ((await S()).given.length >= 3) break;
      const l = (await loot()).find((q) => q.id === id);
      if (!l || l.at === 'rug' || l.at === 'gone') continue;
      if (await get()) {
        await say(`has ${id}`);
        await give();
      }
    }
  if (FROM === 'bread') await finish((await S()).given.length >= 3 ? 'COMPLETE' : 'INCOMPLETE');
  // 3. the disguise
  for (let i = 0; i < 4 && !(await has('disguise')); i++) {
    await go(-10.6 - i * 0.5, -20.2, { near: 0.8 });
    await neck(0, -0.6);
    await wait(700);
    await tap();
    await wait(900);
  }
  await say((await has('disguise')) ? 'disguised' : 'NO disguise');
}
// 4. the friend, the swamp, and the egg
const wet = dodger(neck),
  bog = {
    go: (x, z, q = {}) => {
      wet.reset();
      return go(x, z, { max: 30, each: wet, ...q });
    },
    neck,
    tap,
    wait,
    until,
    calm,
    say,
    see,
    has,
  };
if (FIRST !== 'swamp') {
  if (!FROM) {
    await until(() => has('met friend'), 90, 'the friend');
    await wait(14000);
    await say('friend has asked');
  }
  if (FROM !== 'drum') {
    if ((await see()).x < -10) await way([[-9.6, -16.4]]);
    await bog.go(...GATE, { max: 60 });
    if (!FROM) await tadpoles(bog);
    await egg(bog);
    await wait(5000);
  }
}
// 5. night: nap until dark, then the rope and the drum
await way(FROM === 'drum' ? [TRAIL, HOME] : [HOME]);
const dark = async () => {
  for (let i = 0; i < 4; i++) {
    const c = (await see()).clock;
    if (c > 20 || c < 3.5) return;
    await way([HOME]);
    await go(...HOME, { near: 0.9 });
    await neck(0, 0);
    await wait(400);
    await tap();
    await wait(7000);
    await say('napped');
  }
};
for (let i = 0; i < 8 && !(await has('drum home')); i++) {
  /* by day nobody gets the drum past them */ if (!(await carrying())) await dark();
  const S0 = await S();
  if (S0.hat === 'ground') {
    await go(...S0.hatAt, { near: 1.6 });
    await neck(0, -0.6);
    await wait(600);
    await tap();
    await wait(800);
  }
  if ((await way([TRAIL, [-9.6, -16.4], C(9.2, 15.4), C(7.6, 11.2), C(4.4, 6.4)])) === 'caught') continue;
  if ((await S()).rope) {
    await tap();
    await until(async () => !(await S()).rope, 14, 'the bonk');
    await say('rope');
    await go(...C(4.6, 3.9), { sneak: true, near: 0.8 });
    await wait(6000);
  }
  const d = (await loot()).find((l) => l.id === 'drum');
  if (!(await take('drum', [d.x + 1.8, d.z + 1.6], -0.3))) continue;
  await say('has the drum');
  if ((await way([C(4.4, 6.4), C(7.6, 11.2), C(9.2, 15.4), [-9.6, -16.4], TRAIL, HOME], { run: true })) === 'caught') continue;
  await go(...HOME, { near: 1.2 });
  await wait(400);
  await tap();
  await wait(1500);
}
await say((await has('drum home')) ? 'drum home' : 'NO drum');
await until(() => has('done'), 25, 'the end');
await finish((await has('done')) ? 'COMPLETE' : 'INCOMPLETE');
