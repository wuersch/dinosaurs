// Plays the whole chain from a new save with real keys and mouse, and prints its counts. usage: slice [--rate=2] [--shots] [--night] [--bare] [--stop] [--from=caves|swamp|volcano|camp]
// --from starts in the middle, from a save as the game writes it, for working on one part; only the run without it counts as the proof. --night waits for the dark before the last visit and lures the guard with a light.
// --bare fetches the bread without ever seeing the old woman. --stop reloads the page in the camp and before the swamp and goes on from the menu.
// The whole game ends where the player's does: through the page Credits, back up to the menu, and on with Continue. Every alarm and every chase is written down as it happens.
import { MOUTH } from './lib.mjs';
import { player } from './bot.mjs';
import { CROC, dodger, pups } from './bog.mjs';
import { caves } from './den.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { BOWL, CAMP, FERNWAY, FORK, GATE, INN, NEST_TRAIL, NODE, RUG as MAT, THROUGH_HALL, TO_CAVES } from '../src/world/lines.ts';
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1],
  RATE = Number(arg('rate') ?? 2),
  SHOTS = process.argv.includes('--shots');
mkdirSync('captures/slice', { recursive: true });
const FROM = arg('from'),
  LATE = process.argv.includes('--night'),
  BARE = process.argv.includes('--bare'),
  STOP = process.argv.includes('--stop'),
  /* the whole game begins where the player begins: at the title, with Start */ b = await player(`?new${FROM ? '' : '=title'}&rate=${RATE}`, { w: 1280, h: 720, title: !FROM }),
  { page, see, neck } = b,
  wait = (ms) => b.wait(ms / RATE),
  tap = (ms = 90) => b.tap(MOUTH, Math.max(50, ms / RATE)),
  C = (x, z) => [CAMP.x + x, CAMP.z + z],
  t0 = Date.now();
/** only listens: who raised the alarm how often in one chase, how far beyond the gate they came, where they gave up */ const listen = () =>
  page.evaluate(() => {
    if (globalThis.log_) return;
    const L = (globalThis.log_ = { chases: [], now: null }),
      g = dbg.game,
      J = g.session.regions.find((r) => r.name === 'jungle');
    let gate = null;
    import('/src/world/lines.ts').then((q) => (gate = q.GATE));
    g.bus.on('caveman.alarm', (e) => {
      L.now ??= { at: +g.clock.toFixed(1), wig: g.session.S.jungle.hat === 'worn', x: +g.hero.pos.x.toFixed(0), z: +g.hero.pos.z.toFixed(0), carry: g.session.carry?.spot.id ?? null, alarms: {}, beyond: 0, gaveUp: [], end: null };
      L.now.alarms[e.id] = (L.now.alarms[e.id] ?? 0) + 1;
    });
    g.bus.on('hero.caught', (e) => L.now && (L.now.end = 'caught by ' + e.by));
    setInterval(() => {
      const n = L.now;
      if (!n || !gate) return;
      for (const m of J.men) {
        if (m.hunting && !J.isIn(m.w.x, m.w.z)) n.beyond = Math.max(n.beyond, +Math.hypot(m.w.x - gate.x, m.w.z - gate.z).toFixed(1));
        if (m.mode === 'puff' && m.t < 0.3 && n.gaveUp.at(-1)?.[0] !== m.p.id) n.gaveUp.push([m.p.id, +Math.hypot(m.w.x - gate.x, m.w.z - gate.z).toFixed(1), J.isIn(m.w.x, m.w.z) ? 'inside' : 'outside']);
      }
      if (n.end || (!g.session.chased && !J.men.some((m) => m.hunting))) {
        n.end ??= 'got away';
        L.chases.push(n);
        L.now = null;
      }
    }, 40);
  });
if (!FROM) {
  await page.waitForSelector('nav button');
  await page.waitForSelector('#loading', { state: 'detached' });
  await page.keyboard.press('Enter');
}
await listen();
/* what is heard, and how long he is where: captures/playthrough-sound.json. For sounds a minute use --rate=1, for the sound card's clock does not run faster */ await page.evaluate(async () => {
  const [{ CAMP, SWAMP, VIEW, NORTH, HOME }, { darkAt, tunnelAt }] = await Promise.all([import('/src/world/lines.ts'), import('/src/world/stone.ts')]),
    d = (p, x, z) => Math.hypot(x - p.x, z - p.z),
    where = (x, z) => (darkAt(x, z) > 0.5 || tunnelAt(x, z) > 0.5 ? 'hall' : d(VIEW, x, z) < 28 ? 'warm ground' : d(CAMP, x, z) < CAMP.r + 3 ? 'camp' : d(SWAMP, x, z) < SWAMP.r + 3 ? 'swamp' : z < NORTH.z ? 'mountain' : d(HOME, x, z) < 14 ? 'nest' : 'forest'),
    h = (globalThis.heard_ = { secs: {}, log: [] }),
    s = dbg.game.sound;
  let last = 0;
  const now = () => `${where(dbg.game.hero.pos.x, dbg.game.hero.pos.z)}, ${dbg.game.clock > 19.6 || dbg.game.clock < 5.6 ? 'night' : 'day'}`;
  const note = s.note.bind(s);
  s.note = (...a) => (note(...a), h.log.push({ ...s.log.at(-1), place: now() }));
  setInterval(() => {
    const t = s.ctx?.currentTime ?? 0;
    if (s.on) h.secs[now()] = (h.secs[now()] ?? 0) + t - last;
    last = t;
  }, 200);
});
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
      const { jungle, ...s } = dbg.story.S;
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
let chases = [];
const kept = async () => (chases = [...chases, ...(await page.evaluate(() => globalThis.log_?.chases ?? []))]);
/** the window is closed in the middle and opened again: the menu, and Continue */ const stopAndGo = async (where) => {
  await b.stop();
  await say(`stops ${where}`);
  old = await steps();
  await kept();
  const c0 = await S();
  await page.goto(page.url().replace(/[?&]new(=title)?/, '').replace('&play', ''));
  await page.waitForFunction(() => globalThis.dbg?.game?.frames > 2, null, { timeout: 20000 });
  await page.waitForSelector('#loading', { state: 'detached' });
  await page.waitForSelector('nav button');
  if (SHOTS) await page.screenshot({ path: `captures/slice/${String(shot++).padStart(2, '0')}_menu.png` });
  await page.keyboard.press('Enter');
  await b.wait(700);
  await listen();
  const c1 = await S();
  await say(`goes on ${where}; changed: ${JSON.stringify(Object.keys(c0).filter((q) => !["seconds", "hero", "loot", "clock"].includes(q) && JSON.stringify(c0[q]) !== JSON.stringify(c1[q])).map((q) => [q, c0[q], c1[q]]))}, carries ${await carrying()}`);
};
const finish = async (why) => {
  if (done) return;
  done = true;
  await b.stop();
  await kept();
  for (const c of chases) console.log('chase', JSON.stringify(c));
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
setTimeout(() => finish('OUT OF TIME'), 900000 / Math.max(1, RATE / 2));

const base = { ate: true, given: ['melon', 'fruit'], hat: 'worn', turned: true },
  SAVES = {
    caves: { hero: [15, -66, 3], clock: 11, loot: [['loaf', 'ground', 15.4, -69]] },
    swamp: { hero: [30, -98, -1.5], clock: 13, caves: { met: true, fed: true, entered: true, poses: 3, told: true } },
    volcano: {
      /* west of it, so that he comes to the egg facing it */ hero: [40.4, -98, 1.5],
      clock: 15,
      caves: { met: true, fed: true, entered: true, poses: 3, told: true, open: true },
      swamp: { entered: true, asked: true, pups: [2, 2, 2] },
      loot: [['stone', 'ground', 45, -96.6]],
    },
    camp: {
      hero: [-4, -10, 3],
      clock: 15,
      jungle: { pal: 'ally' },
      caves: { met: true, fed: true, entered: true, poses: 3, told: true, open: true, bowl: 'hatched' },
      swamp: { entered: true, asked: true, pups: [2, 2, 2] },
      loot: [['stone', 'gone', 0, 0]],
    },
  };
if (FROM) {
  await page.evaluate(
    ([base, q]) => {
      const S = dbg.story.S,
        s = {
          ...S,
          hero: q.hero,
          clock: q.clock,
          learn: ['move', 'neck', 'act', 'eat', 'sneak', 'give', 'hat', 'run'],
          jungle: { ...S.jungle, ...base, ...q.jungle },
          swamp: { ...S.swamp, ...q.swamp },
          caves: { ...S.caves, ...q.caves },
          loot: [['fruit2', 'gone', 0, 0], ...(q.loot ?? [])],
        };
      dbg.story.noSave();
      localStorage.setItem('sauropod.save', JSON.stringify(s));
    },
    [base, SAVES[FROM]],
  );
  await page.goto(
    page
      .url()
      .replace(/[?&]new(=1)?/, '?')
      .replace('?&', '?'),
  );
  await page.waitForFunction(() => globalThis.dbg?.game?.frames > 10, null, { timeout: 12000 });
  await say(`from ${FROM}`);
}
const HOME = [0, 0.5],
  TRAIL = [-1.8, -14.6],
  xz = (p) => [p.x, p.z],
  STALL = xz(NODE.stall),
  /* corners of the ways: to the caves without the steps, from the swamp, down from the outlook */ WALK = [...NEST_TRAIL.points.slice(0, -2), ...TO_CAVES.points],
  ROAD = WALK.slice(0, -1).map(xz),
  /* from where the way from the swamp meets it, north */ NORTH = ROAD.slice(WALK.indexOf(FORK)),
  FERN = FERNWAY.points.map(xz),
  OUTSIDE = C(11.6, 15.4),
  INSIDE = C(8.0, 9.0),
  /* before granny's rug, and where the head goes to put something on it */ RUGAT = [MAT.x + 0.6, MAT.z + 2.5],
  RUG = [MAT.x - 0.3, MAT.z + 0.1],
  PARTS = ['', 'caves', 'swamp', 'volcano', 'camp'],
  does = (p) => PARTS.indexOf(FROM ?? '') <= PARTS.indexOf(p),
  thing = async (id) => (await loot()).find((q) => q.id === id),
  den = async () => (await see()).s.caves,
  /** a try that may fail: no complaint in the log */ quietly = async (f, secs) => {
    for (let i = 0; i < (secs * 10) / RATE; i++) {
      if (await f()) return true;
      await b.wait(100);
    }
    return false;
  },
  k = {
    go: (x, z, q = {}) => go(x, z, { max: 50, ...q }),
    neck,
    over: b.over,
    tap,
    wait,
    say,
    see,
    has,
    thing,
    calm,
    until: async (f, secs, what) => (what === null ? quietly(f, secs) : until(f, secs, what)),
  };
/** a frog (or a light) beside the gate, round to the other side, and in while the guard is busy with it */
let stopped = false;
const pastTheGuard = async (id = 'frog3') => {
  for (let i = 0; i < 5; i++) {
    if ((await S()).frog) {
      /* he has moved out, for good */ await way([TRAIL, STALL]);
      if ((await go(...OUTSIDE, { near: 0.9 })) !== 'there') continue;
      if ((await go(...INSIDE, { near: 0.9, max: 12 })) !== 'there') continue;
      await say('through the open gate');
      return true;
    }
    if (!(await carrying())) {
      const f = await thing(id);
      if (f.at !== 'place') await wait(8000);
      if (!(await take(id, [f.x - 1.4, f.z + 1.2], -0.8))) continue;
      await say(`has ${id}`);
    }
    await neck(0, 0);
    await way([TRAIL, STALL]);
    if ((await go(...C(17.6, 16.8), { near: 0.9 })) === 'caught') continue;
    await neck(0, -0.5);
    await wait(400);
    await tap();
    await wait(900);
    await neck(0, 0);
    await go(...OUTSIDE, { near: 0.9 });
    if (
      !(await until(
        async () => {
          const g = (await see()).s.men.find((m) => m.id === 'guard');
          return Math.hypot(g.x - GATE.x, g.z - GATE.z) > 3.4;
        },
        16,
        'the guard to leave his post',
      ))
    )
      continue;
    if ((await go(...INSIDE, { near: 0.9, max: 12 })) !== 'there') continue;
    await say('past the guard');
    if (STOP && !stopped) {
      stopped = true;
      await stopAndGo('in the camp');
      continue;
    }
    return true;
  }
  return false;
};
if (!FROM) {
  await until(() => has('awake'), 20, 'waking');
  await say('awake');
  const fr = await thing('fruit');
  if (await take('fruit', [fr.x + 1.4, fr.z + 0.9], 1)) {
    await b.wait(200);
    await tap(1100);
    await until(() => has('ate'), 5, 'eating');
    await say('ate');
  }
  // where the drumming is, and who stands in the way
  await way([TRAIL, STALL, OUTSIDE]);
  await until(() => has('turned away'), 6, 'the guard to say no');
  await say('turned away');
  // two foods for the old woman
  if (!BARE) {
  const foods = {
    wild: async () => {
      const l = await thing('wild');
      await way([STALL, [-4.5, -8.2]]);
      return take('wild', [l.x + 1.6, l.z + 1.4], -0.7);
    },
    fruit2: async () => {
      const l = await thing('fruit2');
      return take('fruit2', [l.x + 1.3, l.z + 1.2], 1);
    },
    fruit: async () => {
      const l = await thing('fruit');
      return l.at === 'place' && take('fruit', [l.x + 1.4, l.z + 0.9], 1);
    },
  };
  for (let round = 0; round < 6 && (await S()).given.length < 2; round++)
    for (const [id, get] of Object.entries(foods)) {
      if ((await S()).given.length >= 2) break;
      const l = await thing(id);
      if (l.at === 'rug' || l.at === 'gone' || !(await get())) continue;
      await say(`has ${id}`);
      if (id !== 'fruit2') await way([HOME, [-20, 9]]);
      await b.over(go, ...RUG, 0.15);
      await wait(500);
      await tap();
      await wait(1500);
      await say(`${(await S()).given.length} given`);
    }
  for (let i = 0; i < 4 && !(await has('disguise')); i++) {
    await go(RUGAT[0] - i * 0.4, RUGAT[1] - 0.4, { near: 0.8 });
    await neck(0, -0.6);
    await wait(700);
    await tap();
    await wait(900);
  }
  await say((await has('disguise')) ? 'disguised' : 'NO disguise');
  await way([[-20, 9], HOME]);
  }
  // past the guard, to the window, and out again by the open gate
  for (let i = 0; i < (BARE ? 14 : 6) && (await carrying()) !== 'loaf'; i++) {
    /* at night the kitchen is shut: he waits for the morning, away from the camp */ const light = async () => {
      const c = (await see()).clock;
      return c > 5.8 && c < 18.6;
    };
    if (!(await light())) {
      await say('no bread at night');
      await way([STALL, TRAIL, HOME]);
      await until(light, 320, 'the morning');
      await say('morning');
    }
    const at = (await S()).hatAt;
    if ((await S()).hat === 'ground') {
      await go(...at, { near: 1.6 });
      await neck(0, -0.6);
      await wait(600);
      await tap();
      await wait(800);
    }
    if (!(await pastTheGuard())) continue;
    if ((await way([C(2, 8.6), C(-6, 9.4), C(-13.4, 6.4)])) === 'caught') continue;
    await quiet((await thing('loaf')).x, (await thing('loaf')).z, 4, 25);
    if (!(await take('loaf', C(-14.4, 0.9), -0.55))) continue;
    await say('has the bread');
    await way([C(-13.4, 6.4), C(-6, 9.4), C(2, 8.6), INSIDE, OUTSIDE, STALL, TRAIL], { max: 40 });
    await say('out with it');
  }
  await way(ROAD, { max: 40 });
  await k.go(15, -66);
}
if (does('caves')) {
  if (FROM === 'caves') await take('loaf', [15.9, -67.6], -0.8);
  await caves(k);
}
if (does('swamp')) {
  if (STOP) await stopAndGo('before the swamp');
  await k.go(INN.x, INN.z);
  await way([[16, -77], ...[...NORTH].reverse(), ...[...FERN].reverse()], { max: 40 });
  const wet = dodger(neck),
    bog = {
      ...k,
      go: (x, z, q = {}) => {
        wet.reset();
        return go(x, z, { max: 30, each: wet, ...q });
      },
    };
  await pups(bog);
  for (let i = 0; i < 6 && (await see()).z > -30; i++) {
    for (let j = 0; j < 4 && (await carrying()) !== 'stone'; j++) {
      await bog.go(CROC[0] - 1.2 + 0.4 * j, CROC[1] + 4.4, { near: 0.6 });
      await neck(0, -0.4);
      await wait(900);
      await tap();
      await wait(1300);
    }
    await say((await carrying()) === 'stone' ? 'has the egg' : 'could not take the egg');
    await neck(0, 0);
    await bog.go(...FERN[0], { near: 1.2, max: 40 });
  }
  await way([...FERN.slice(1), ...NORTH.slice(1), [16, -77]], { max: 40 });
  await k.go(INN.x, INN.z);
  await k.go(41, -98);
  await until(() => has('way on'), 12, 'him to make room');
  await say('he makes room for the egg');
}
if (does('volcano')) {
  if (FROM === 'volcano') await take('stone', [42.4, -98], -0.7);
  for (let i = 0; i < 6 && !(await has('egg in the warm')); i++) {
    /* put down beside it, or thrown there by the spring: first pick it up again */ const e = await thing('stone');
    if (e.at === 'ground' && !(await take('stone', [e.x - 2.6, e.z], -0.7))) continue;
    /* straight from the west. The keys walk in eight directions: on a heading between two of them he arrives turned away, and his head hangs beside the bowl */ await b.over(
      k.go,
      BOWL.x,
      BOWL.z,
      -Math.PI / 2,
    );
    if (!(await quietly(() => b.headOver(BOWL.x, BOWL.z), 3))) continue;
    await tap();
    await wait(1600);
  }
  await say((await has('egg in the warm')) ? 'egg in the warm' : 'NO egg in the warm');
  await tap();
  await until(() => has('hatched'), 14, 'the night to pass');
  await say('hatched');
  await until(() => has('met friend'), 10, 'the small one');
  await say('met the small one');
  await until(() => has('stump'), 14, 'him to run into the stump');
  await say('the stump is down, and nobody pressed anything');
  await until(async () => (await see()).friend.mode === 'follow', 14, 'him to calm down');
  /* back the way he came: tunnel, hall, mouth */ await way(
    [...[...THROUGH_HALL.points].reverse().slice(1).map(xz), ...[...ROAD].reverse()],
    { max: 40 },
  );
  await say('through the tunnel and out again');
}
// the camp again, with a friend
for (let i = 0; i < 8 && !(await has('drum home')); i++) {
  if (LATE)
    await until(
      async () => {
        const c = (await see()).clock;
        return c > 20.6 || c < 4;
      },
      300,
      'night',
    );
  if ((await S()).rope) {
    if (!(await pastTheGuard())) continue;
    /* not beside the corn: E would take that */ await go(...C(3.6, 3.9), { near: 0.8 });
    await wait(600);
    await tap();
    await until(async () => !(await S()).rope, 8, 'the bonk');
    await say('the totem leans');
    await wait(2600);
    await say('everybody after him');
  }
  const d = await thing('drum');
  await go(d.x + 1.6, d.z + 1.8, { near: 0.6 });
  await neck(0, 0);
  await wait(400);
  await tap();
  await wait(700);
  await neck(0, 0.9);
  await wait(1600);
  await neck(0, 0);
  if ((await carrying()) !== 'drum') continue;
  await say('has the drum');
  if ((await way([INSIDE, OUTSIDE, STALL, TRAIL, HOME])) === 'caught') continue;
  await go(...HOME, { near: 1.2 });
  await neck(0, -1);
  await wait(700);
  await tap();
  await wait(1500);
}
await say((await has('drum home')) ? 'drum home' : 'NO drum');
await wait(9000);
await say('he sleeps');
await until(() => has('done'), 45, 'the end');
if (!FROM && (await has('done'))) {
  /* the page Credits waits for the player; then the camera goes up, the menu comes, and Continue leads on */ const front = () =>
    page.evaluate(() => {
      const f = dbg.game.session.front;
      return { credits: !!f.portrait, open: f.menu.open, resting: f.resting, high: dbg.game.rig.high };
    });
  await until(async () => (await front()).credits, 10, 'the page Credits');
  await b.wait(1500);
  if (SHOTS) await page.screenshot({ path: 'captures/slice/z1_credits.png' });
  await page.keyboard.press('Escape');
  await until(async () => (await front()).open && !(await front()).credits, 60, 'the menu after the end');
  await b.wait(1200);
  if (SHOTS) await page.screenshot({ path: 'captures/slice/z2_menu.png' });
  await say(`the menu: ${(await page.locator('nav button').evaluateAll((l) => l.map((e) => e.getAttribute('aria-label')))).join(', ')}`);
  await page.keyboard.press('Enter');
  await until(async () => !(await front()).resting && !(await see()).busy, 40, 'the morning after');
  const p = await see();
  await b.goto(p.x + 5, p.z + 5, { near: 1, max: 6 });
  const q = await see();
  await say(`the morning after he walks ${Math.hypot(q.x - p.x, q.z - p.z).toFixed(1)} m`);
}
/* a run that begins in the middle loads the page anew and has no such list */ const heard = await page.evaluate(() => globalThis.heard_);
if (heard) writeFileSync('captures/playthrough-sound.json', JSON.stringify(heard));
await finish((await has('done')) ? 'COMPLETE' : 'INCOMPLETE');
