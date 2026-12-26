// Plays the swamp from a new save with real keys and mouse, and prints its counts. usage: swamp [--rate=2] [--shots] [--from=secrets|home|gift]
// --from=home starts with the children home, for working on what the swamp changes elsewhere; only the run without it counts as the proof.
import { MOUTH } from './lib.mjs';
import { player } from './bot.mjs';
import { GATE, at, dodger, pups } from './bog.mjs';
import { mkdirSync } from 'node:fs';
import { CAMP, SWAMP } from '../src/world/lines.ts';
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1],
  RATE = Number(arg('rate') ?? 2),
  SHOTS = process.argv.includes('--shots'),
  FROM = arg('from');
mkdirSync('captures/swamp', { recursive: true });
const b = await player(`?new&rate=${RATE}`, { w: 1280, h: 720 }),
  { page, see, neck } = b,
  wait = (ms) => b.wait(ms / RATE),
  tap = (ms = 90) => b.tap(MOUTH, Math.max(50, ms / RATE)),
  t0 = Date.now(),
  C = (x, z) => [CAMP.x + x, CAMP.z + z];
let shot = 0,
  over = false,
  old = [];
const sw = async () => (await see()).s.swamp,
  steps = async () => [...new Set([...old, ...(await page.evaluate(() => [...dbg.story.steps]))])],
  has = async (k) => (await steps()).includes(k),
  loot = (id) =>
    page.evaluate((id) => {
      const l = dbg.story.loot.find((q) => q.spot.id === id);
      return { at: l.at, x: l.p.x, z: l.p.z };
    }, id);
const say = async (m) => {
  const s = await see(),
    q = s.s.swamp;
  console.log(
    `${((Date.now() - t0) / 1000).toFixed(0).padStart(4)}s game ${s.t.toFixed(0).padStart(4)} clock ${s.clock.toFixed(1)} me ${(s.x - SWAMP.x).toFixed(1)},${(s.z - SWAMP.z).toFixed(1)} breath ${q.breath} man ${q.fisher.mood} nets ${q.nets} netted ${q.netted}  ${m}`,
  );
  if (SHOTS)
    await page.screenshot({
      path: `captures/swamp/${String(shot++).padStart(2, '0')}_${m.replace(/\W+/g, '_').slice(0, 30)}.png`,
    });
};
const calm = async () => {
    for (let i = 0; i < 400; i++) {
      if (!(await see()).busy) return;
      await b.wait(60);
    }
  },
  until = async (f, secs, what) => {
    for (let i = 0; i < (secs * 10) / RATE; i++) {
      if (await f()) return true;
      await b.wait(100);
    }
    await say(`TIMEOUT waiting for ${what}`);
    return false;
  };
const dodge = dodger(neck);
const go = async (x, z, q = {}) => {
  await calm();
  const route = (await b.plan(x, z)) ?? [],
    opt = { each: dodge, max: (q.max ?? 30) / RATE, ...q, max: (q.max ?? 30) / RATE };
  dodge.reset();
  let r = 'there';
  for (const [px, pz] of route.slice(0, -1)) {
    r = await b.goto(px, pz, { ...opt, flow: true, near: 0.7 });
    if (r !== 'there') break;
  }
  if (r === 'there') r = await b.goto(x, z, opt);
  if (r === 'time') await say(`STUCK on the way to ${x.toFixed(1)},${z.toFixed(1)}`);
  return r;
};
const finish = async (why) => {
  if (over) return;
  over = true;
  await b.stop();
  await say(why);
  console.log(
    JSON.stringify({
      result: why,
      realSeconds: Math.round((Date.now() - t0) / 1000),
      steps: await steps(),
      swamp: await sw(),
      consoleErrors: b.errors.length,
    }),
  );
  if (b.errors.length) console.log(b.errors.join('\n').slice(0, 2500));
  await b.browser.close();
  process.exit(why === 'COMPLETE' ? 0 : 1);
};
setTimeout(() => finish('OUT OF TIME'), 540000 / Math.max(1, RATE / 2));
if (FROM) {
  await page.evaluate(
    ([from, GATE]) => {
      const S = dbg.story.S,
        s = {
          ...S,
          hero: from === 'home' ? [0, 0.5, 1.2] : [...GATE, 1.4],
          clock: 10,
          jungle: { ...S.jungle, ate: true },
          swamp: { ...S.swamp, entered: true, asked: true, pups: [2, 2, 2] },
        };
      dbg.story.noSave();
      localStorage.setItem('sauropod.save', JSON.stringify(s));
    },
    [FROM, GATE],
  );
  await page.goto(
    page
      .url()
      .replace(/[?&]new(=1)?/, '?')
      .replace('?&', '?'),
  );
  await page.waitForFunction(() => globalThis.dbg?.game?.frames > 10, null, { timeout: 15000 });
  await say(`from ${FROM}`);
}
if (!FROM) {
  await until(() => has('awake'), 20, 'waking');
  await say('awake');
  await go(...GATE);
  await say('at the gate');
  // the heron: into deep water, and then nothing at all
  for (let i = 0; i < 3 && !(await has('heron')); i++) {
    await go(...at(-9.4, 8.6), { near: 0.6 });
    await neck(0, 0.3);
    await until(() => has('heron'), 14, 'the heron');
  }
  await say('heron');
  // three children, one breath each
  await pups({ go, neck, tap, wait, until, calm, say, see, has });
}
if (FROM === 'gift') {
  // his own fish, given back
  for (let i = 0; i < 4 && (await see()).s.carry !== 'fish'; i++) {
    const f = await loot('fish');
    await go(f.x - 1.6 + 0.3 * i, f.z + 1.5, { near: 0.5 });
    await neck(0, -0.3);
    await wait(900);
    await tap();
    await wait(1300);
  }
  await say(`carries ${(await see()).s.carry}`);
  for (let i = 0; i < 6 && !(await has('gift')) && (await see()).s.carry; i++) {
    const T = Date.now();
    while (Date.now() - T < 24000 / RATE) {
      const s = await see(),
        f = s.s.swamp.fisher;
      if (Math.hypot(f.x - s.x, f.z - s.z) < 3.4) break;
      await dodge(s);
      await b.steer(s, f.x, f.z);
      await b.wait(40);
    }
    await b.stop();
    await neck(0, 0);
    await tap();
    await wait(1600);
  }
  await say((await has('gift')) ? 'given' : 'NOT given');
  const n0 = (await sw()).nets;
  await wait(20000);
  await say(`nets thrown in the 20 s after: ${(await sw()).nets - n0}`);
  await finish((await has('gift')) && (await sw()).nets === n0 ? 'COMPLETE' : 'INCOMPLETE');
}
if (FROM !== 'home') {
  // four things nobody told him about
  for (let i = 0; i < 3 && !(await has('secret choir')); i++) {
    await go(...at(-10.0, -6.8), { near: 0.6 });
    await calm();
    for (let k = 0; k < 10; k++) {
      await neck(0, k % 2 ? -0.7 : 1);
      await wait(900);
    }
  }
  await say('choir');
  for (let i = 0; i < 3 && !(await has('secret relative')); i++) {
    await go(...at(12.2, -7.2), { near: 0.7 });
    await calm();
    await neck(0, -1);
    await wait(3200);
    await neck(0, 0.3);
    await wait(1500);
  }
  await say('relative');
  for (let i = 0; i < 3 && !(await has('secret gallery')); i++) {
    await go(...at(17.0, 0.9), { near: 0.7 });
    await neck(0, 0);
    await wait(3000);
  }
  await say('gallery');
  for (let i = 0; i < 3 && !(await has('secret stare')); i++) {
    await go(...at(9.2, 9.2), { near: 0.8 });
    await neck(0, 0.2);
    await wait(8000);
  }
  await say('stare');
  // and the raft, from below
  for (let i = 0; i < 8 && !(await has('dunk')); i++) {
    await calm();
    await until(
      async () => {
        const q = await sw();
        return (
          q.breath > 0.98 &&
          ['fish', 'pole', 'curious', 'shrug'].includes(q.fisher.mood) &&
          Math.hypot(q.fisher.x - 51.5, q.fisher.z + 14) < 8
        );
      },
      40,
      'the raft to be about',
    );
    await neck(0, -1);
    const r = await b.goto(0, 0, { max: 14 / RATE, until: () => true });
    void r;
    const T = Date.now();
    while (Date.now() - T < 9500 / RATE) {
      const s = await see(),
        f = s.s.swamp.fisher;
      if (Math.hypot(f.x - s.head[0], f.z - s.head[2]) < 0.9 || s.s.swamp.breath < 0.12) break;
      await b.steer(s, f.x - (s.head[0] - s.x), f.z - (s.head[2] - s.z));
      await b.wait(40);
    }
    await b.stop();
    await neck(0, 1);
    await wait(900);
    await neck(0, 0.2);
  }
  await say((await has('dunk')) ? 'dunked' : 'NOT dunked');
}
const short = async (need) => {
  const st = await steps(),
    miss = need.filter((k) => !st.includes(k));
  if (miss.length) console.log('missing', miss.join(', '));
  await finish(miss.length ? 'INCOMPLETE' : 'COMPLETE');
};
if (FROM === 'secrets') await short(['secret choir', 'secret relative', 'secret gallery', 'secret stare', 'dunk']);
// what the swamp is good for elsewhere. A frog in the camp: somebody has to go and look
for (let i = 0; i < 3 && !(await see()).s.carry; i++) {
  const f = await loot('frog1');
  await go(f.x - 3.4, f.z + 0.9, { near: 0.5 });
  await go(f.x - 1.7, f.z + 0.5, { near: 0.4 });
  await neck(0, -0.75);
  await wait(900);
  await tap();
  await wait(1300);
}
await neck(0, 0.1);
await say((await see()).s.carry ? 'has a frog' : 'NO frog');
await go(...C(10.5, 17.5), { near: 1, max: 60 });
await neck(0, -0.5);
for (let i = 0; i < 4 && (await see()).s.carry; i++) {
  await wait(300);
  await tap();
  await wait(500);
}
await go(...C(12.8, 21.5), { near: 1 });
await neck(0, -0.4);
const lured = await until(
  async () =>
    /* at the gate it is the guard: he is fond of frogs */ (await see()).s.men.some((m) =>
      ['investigate', 'search', 'look', 'curious', 'charmed'].includes(m.mode),
    ),
  14,
  'somebody to look for the frog',
);
await say(`frog ${JSON.stringify(await loot('frog1'))} men ${(await see()).s.men.map((m) => m.id + ':' + m.mode).join(' ')}`);
const st = await steps(),
  need = [
    ...(FROM
      ? []
      : [
          'swamp',
          'heron',
          'pup 3',
          'home 3',
          'egg free',
          'secret choir',
          'secret relative',
          'secret gallery',
          'secret stare',
          'dunk',
        ]),
  ],
  miss = need.filter((k) => !st.includes(k));
if (!lured) miss.push('frog decoy');
if (miss.length) console.log('missing', miss.join(', '));
await finish(miss.length ? 'INCOMPLETE' : 'COMPLETE');
