// Plays the whole slice from a new save with real keys and mouse, and prints its counts. usage: slice [--rate=2] [--shots] [--first=swamp] [--caves] [--from=bread|den|night|stone|drum]
// --from starts a section from a prepared save, for working on it alone; only the runs without it count as the proof: one as it is, one with --first=swamp, which fetches the egg before anything else, and one with --caves, which buys the wig, fetches the bread and goes to the caves with it.
import { player } from './bot.mjs';
import { GATE, dodger, egg, tadpoles } from './bog.mjs';
import { bath, caves } from './den.mjs';
import { mkdirSync } from 'node:fs';
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1],
  RATE = Number(arg('rate') ?? 2),
  SHOTS = process.argv.includes('--shots');
mkdirSync('captures/slice', { recursive: true });
const FIRST = arg('first'),
  FROM = arg('from'),
  /* the caves' own run ends with them */ CAVES = process.argv.includes('--caves') || ['den', 'night', 'bread'].includes(FROM),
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
  if (CAVES) console.log('caves', JSON.stringify((await see()).s.caves));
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
      hero: from === 'den' ? [15, -66, 3] : from === 'night' ? [52, -98.6, -1.5] : [-12.4, -18.6, 2.4],
      clock: from === 'night' ? 19.8 : from === 'den' ? 15.5 : 11,
      jungle: {
        ...dbg.story.S.jungle,
        ate: true,
        given: ['melon', 'fruit'],
        hat: 'worn',
        ...(['stone', 'drum'].includes(from) ? { pal: from === 'stone' ? 'met' : 'ally' } : {}),
      },
      learn: ['move', 'neck', 'act', 'eat', 'sneak', 'give', 'hat'],
      swamp: {
        ...dbg.story.S.swamp,
        ...(['bread', 'den', 'night'].includes(from) ? {} : { entered: true, asked: true, tads: [2, 2, 2] }),
      },
      caves: {
        ...dbg.story.S.caves,
        ...(from === 'night' ? { met: true, fed: true, entered: true, lit: true, cat: true, poses: 3, seen: true } : {}),
      },
      loot: [
        ['lunch', 'gone', 0, 0],
        ...(from === 'den' ? [['loaf', 'ground', 15.4, -69]] : from === 'night' ? [['loaf', 'gone', 0, 0]] : []),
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
} else if (!FROM) {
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
  // 2. the forager's lunch, from behind, on tiptoe; then one more food; each goes to the rug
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
    fruit: async () => {
      const l = (await loot()).find((q) => q.id === 'fruit');
      if (l.at !== 'place' && l.at !== 'ground') return false;
      await way([HOME]);
      return take('fruit', [l.x + 1.4, l.z + 0.9], 1);
    },
  };
  for (let round = 0; round < 6 && (await S()).given.length < 2; round++)
    for (const [id, get] of Object.entries(foods)) {
      if ((await S()).given.length >= 2) break;
      const l = (await loot()).find((q) => q.id === id);
      if (!l || l.at === 'rug' || l.at === 'gone') continue;
      if (await get()) {
        await say(`has ${id}`);
        await give();
      }
    }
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
if (CAVES) {
  // the bread, from the kitchen window, with the wig on; then a long walk north
  const k = {
    go: (x, z, q = {}) => go(x, z, { max: 40, ...q }),
    neck,
    tap,
    wait,
    say,
    see,
    has,
    until: async (f, secs, what) => (what === null ? quietly(f, secs) : until(f, secs, what)),
    thing: async (id) => (await loot()).find((q) => q.id === id),
  };
  const quietly = async (f, secs) => {
    for (let i = 0; i < (secs * 10) / RATE; i++) {
      if (await f()) return true;
      await b.wait(100);
    }
    return false;
  };
  if (!FROM || FROM === 'bread') {
    for (let i = 0; i < 6 && (await carrying()) !== 'loaf'; i++) {
      const l = await k.thing('loaf');
      await go(...RUGAT, { near: 1 });
      await slip();
      if ((await way([C(-0.5, 17.4), SW, WEST])) === 'caught') continue;
      await go(...C(-15.0, 1.8), { near: 0.6 });
      await quiet(l.x, l.z, 4, 25);
      if (!(await take('loaf', C(-14.4, 0.9), -0.55))) continue;
      await say('has the bread');
      /* out by the overgrown path behind the camp, where nobody goes */ await way(
        [
          [-37, -38],
          [-46.5, -24],
          [-46, -6],
          [-39, 11],
        ],
        { max: 40 },
      );
    }
    await way([TRAIL, HOME, [3, -19], [9, -31], [14, -44], [7, -57]]);
    await say('on the way north');
  }
  if (FROM !== 'night') {
    if (FROM === 'den') await take('loaf', [15.9, -67.6], -0.8);
    else await k.go(15, -66);
    await bath(k);
    await caves(k);
  }
  // what the light does elsewhere: carried to the camp at night
  const g = await k.thing('glow3');
  for (let i = 0; i < 3 && !(await carrying()); i++) await take('glow3', [g.x + (i ? -1.5 : 1.5), g.z + 1.2], -0.75);
  await say(String(await carrying()).startsWith('glow') ? 'has another light' : 'NO second light');
  await k.go(42, -98, { max: 50 });
  await k.go(20, -92, { max: 50 });
  await k.go(16, -80, { max: 40 });
  await way([[7, -57], [14, -44], [9, -31], [3, -19], TRAIL, [-9.6, -16.4]]);
  await until(
    async () => {
      const c = (await see()).clock;
      return c > 20.6 || c < 4;
    },
    260,
    'night',
  );
  await k.go(...C(8.4, 15.6), { max: 30 });
  await neck(0, -0.5);
  await tap();
  await say('put the light down');
  await go(-9.6, -16.4);
  await until(() => has('lure'), 25, 'somebody to come and look');
  await say((await has('lure')) ? 'they cannot look away' : 'NOBODY came');
  const f = (await see()).s.caves;
  await finish(f.seen && f.found.length === 4 && f.poses === 3 && f.cat && (await has('lure')) ? 'COMPLETE' : 'INCOMPLETE');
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
