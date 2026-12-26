// The stealth loop in the gray room, played four ways with real input. A good loop punishes barging in, rewards patience, and lets a careless player get away.
// Each way plays in its own small window, one after the other, at double speed. usage: room [runs] [--way=sneak] [--trace]
import { MOUTH, SNEAK } from './lib.mjs';
import { player } from './bot.mjs';
import { spawn } from 'node:child_process';
import { CAMP as C } from '../src/world/lines.ts';
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1],
  ONLY = arg('way'),
  TRACE = process.argv.includes('--trace');
if (!ONLY) {
  // one window at a time: with more the machine falls behind, the bot steers late and the numbers lie, and a small laptop went down over three
  const one = (w) =>
    new Promise((ok) =>
      spawn('node', ['tools/room.mjs', ...process.argv.slice(2), `--way=${w}`], { stdio: 'inherit' }).on('close', ok),
    );
  for (const way of ['flee', 'stroll', 'sneak', 'hide']) await one(way);
  process.exit();
}
const RATE = 2,
  N = Number(process.argv[2]) || 3,
  P = (x, z) => [C.x + x, C.z + z],
  tally = {};
const b = await player(`?gray&skip&rate=${RATE}`, { w: 960, h: 540 });
const { page, neck } = b,
  wait = (ms) => b.wait(ms / RATE),
  tap = () => b.tap(MOUTH, 60),
  stop = b.stop;
let log = '',
  tick = 0;
const see = async () => {
  const s = await b.see();
  if (TRACE && ++tick % 6 === 0) {
    const l =
      `${s.t.toFixed(1)} me ${(s.x - C.x).toFixed(1)},${(s.z - C.z).toFixed(1)} body ${s.exposed.body.toFixed(1)} head ${s.exposed.head.toFixed(1)} ${s.s.carry ?? ''} | ` +
      s.s.men
        .filter((m) => m.mode !== 'routine' || m.sus > 0.05)
        .map((m) => `${m.id}:${m.mode} ${m.sus} @${(m.x - C.x).toFixed(1)},${(m.z - C.z).toFixed(1)}`)
        .join('  ');
    if (l.split('|')[1] !== log) console.log(l);
    log = l.split('|')[1];
  }
  return s;
};
const over = (s) => s.s.caught > 0,
  goto = async (x, z, q = {}) => {
    if (over(await see())) return 'caught';
    return b.goto(x, z, {
      ...q,
      max: (q.max ?? 45) / RATE,
      until: (s) => over(s) || q.until?.(s),
      each: TRACE ? see : undefined,
    });
  };
const start = async (x, z) => {
  await stop();
  await page.evaluate(([x, z]) => dbg.trial(x, z), [x, z]);
  await neck(0, 0);
  await wait(200);
};
const bread = P(-5.4, 4.4),
  out = P(-4, 24);
const WAYS = {
  // runs in through the gate, and runs for it as soon as somebody shouts
  flee: {
    from: P(9.5, 22),
    run: async () => {
      await goto(...P(1, 7), { run: true, max: 9, until: (s) => s.s.men.some((m) => ['alarm', 'chase'].includes(m.mode)) });
      await goto(...P(9.5, 19), { run: true, max: 6 });
      await goto(...P(18, 23), { run: true, max: 9 });
      await goto(0, -13, { run: true, max: 10 });
      await wait(2500);
    },
  },
  stroll: {
    from: P(13, 25),
    run: async () => {
      await goto(...P(-3.8, 6.2), { max: 20, until: (s) => s.s.caught > 0 || s.s.men.some((m) => m.mode === 'chase') });
      await neck(0, -0.55);
      await wait(300);
      await tap();
      await wait(500);
      await goto(...P(14, 30), { run: true, max: 14, until: (s) => s.s.caught > 0 });
    },
  },
  sneak: {
    from: P(-15.4, 8.0),
    run: async () => {
      const hush = { sneak: true };
      await neck(0, -0.4);
      await goto(...P(-10.2, 7.8), { ...hush, max: 14 });
      await b.key(SNEAK, true);
      for (let i = 0; i < 90; i++) {
        const s = await see();
        if (
          !s.s.men.some(
            (m) =>
              !['granny', 'kid', 'girl'].includes(m.id) &&
              !m.asleep &&
              (Math.hypot(m.x - bread[0], m.z - bread[1]) < 4.5 ||
                (Math.hypot(m.x - bread[0], m.z - bread[1]) < 9 &&
                  Math.cos(Math.atan2(bread[0] - m.x, bread[1] - m.z) - m.yaw) > 0.3 &&
                  m.act !== 'drum')),
          ) &&
          !s.s.men.some((m) => m.sus > 0.08)
        )
          break;
        await wait(250);
      }
      await goto(...P(-7.3, 6.2), { ...hush, max: 9, until: (s) => s.s.men.some((m) => m.mode === 'chase') });
      await neck(0, -0.55);
      await wait(350);
      await tap();
      await wait(600);
      await goto(...P(-10.2, 7.8), { ...hush, max: 9 });
      await goto(...P(-15.4, 8), { ...hush, max: 9 });
    },
  },
  // is seen on purpose, breaks away round a hut or the fence, dives into the nearest bush and keeps still
  hide: {
    from: P(-15.4, 8.0),
    run: async () => {
      const run = { run: true, max: 5, near: 1.2 };
      await goto(...P(-3.6, 3.4), { max: 12, until: (s) => s.s.men.some((m) => ['alarm', 'chase'].includes(m.mode)) });
      await goto(...P(-7.6, 1.0), run);
      await goto(...P(-13.4, -2.2), run);
      await goto(...P(-12.6, -7.2), run);
      await goto(...P(-6.4, -10.6), run);
      await b.key(SNEAK, true);
      await goto(...P(-6.4, -10.6), { sneak: true, max: 2 });
      await b.key(SNEAK, true);
      await neck(0, -0.8);
      for (let i = 0; i < 70; i++) {
        const s = await see();
        if (s.s.caught || s.s.escapes) break;
        await wait(250);
      }
    },
  },
};
for (const [name, w] of Object.entries(WAYS)) {
  if (name !== ONLY) continue;
  const T = (tally[name] = { runs: 0, food: 0, alarms: 0, caught: 0, escaped: 0, seconds: 0 });
  for (let i = 0; i < N; i++) {
    await start(...w.from);
    await wait(i * 900);
    const t = (await see()).t;
    await w.run(i);
    await stop();
    const s = await see();
    T.runs++;
    T.food += s.s.stolen && !s.s.caught ? 1 : 0;
    T.alarms += s.s.detections;
    T.caught += s.s.caught;
    T.escaped += s.s.escapes;
    T.seconds += Math.round(s.t - t);
    (T.marks ??= []).push(`${s.s.suspicions}?${s.s.detections}!`);
    if (process.argv.includes('--shots')) await page.screenshot({ path: `captures/room_${name}.png` });
  }
  console.log(name, JSON.stringify(T));
}
if (b.errors.length) console.log('console errors', b.errors.length, b.errors.join('\n').slice(0, 1500));
await b.browser.close();
