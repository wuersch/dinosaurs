// Whether what is heard fits what is seen, with real keys: each step of the left forefoot has its sound and at once, large plants rustle as long as he is in them and grass does not, every ring of a frog sounds. One game window, half a minute. usage: sync
process.env.HEADLESS ??= '1';
const { open } = await import('./lib.mjs');
let bad = 0;
const ok = (good, text) => {
  if (!good) bad++;
  console.log(good ? 'ok  ' : 'BAD ', text);
};
const { browser, page, errors } = await open({ w: 960, h: 540, query: '?new&skip' });
await page.evaluate(() => {
  dbg.story.noSave();
  dbg.setTime(10);
  const g = dbg.game,
    s = g.sound,
    now = () => s.ctx?.currentTime ?? 0;
  window.feet = [];
  window.croaks = 0;
  window.push = [];
  g.bus.on('footstep', (e) => s.on && feet.push([now(), e.foot]));
  g.bus.on('frog.croak', () => s.on && croaks++);
  setInterval(() => s.on && push.push([now(), g.world.brush.k]), 50);
});
await page.keyboard.press('KeyW');
await page.waitForFunction(() => dbg.game.sound.bank.size > 18, null, { timeout: 8000 });
const go = async (x, z, keys, ms) => {
  await page.evaluate(([x, z]) => {
    dbg.teleport(x, z, 0);
    dbg.game.rig.snap(dbg.game.hero);
    feet.length = push.length = 0;
    window.from = dbg.game.sound.log.length;
  }, [x, z]);
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  const r = await page.evaluate(() => ({ feet: [...feet], push: [...push], log: dbg.game.sound.log.slice(window.from) }));
  for (const k of keys) await page.keyboard.up(k);
  await page.waitForTimeout(250);
  return r;
};
for (const [how, x, z, keys] of [['walking', -4, 2, ['KeyA']], ['running', -4, 2, ['ShiftLeft', 'KeyA']], ['sneaking', -4, 2, ['KeyC', 'KeyA']], ['walking on the rock, on bare ground', 21.6, -78.4, ['KeyA']], ['walking in the forest', -13, -9, ['KeyW']]]) {
  const { feet, log, push } = await go(x, z, keys, 3500),
    left = feet.filter((f) => f[1] === 0).map((f) => f[0]),
    steps = log.filter((e) => e.name.startsWith('step.')).map((e) => e.t),
    late = steps.map((t) => 1000 * Math.min(...left.map((q) => Math.abs(t - q))));
  ok(left.length > 3 && steps.length === left.length && Math.max(...late) < 8, `${how}: ${feet.length} feet come down, ${left.length} times the left forefoot, ${steps.length} heard, at most ${Math.max(...late).toFixed(0)} ms off, every ${((1000 * (steps.at(-1) - steps[0])) / (steps.length - 1)).toFixed(0)} ms`);
  const inside = push.filter((p) => p[1] >= 0.12),
    r = log.filter((e) => e.name === 'rustle').map((e) => e.t),
    covered = inside.filter((p) => r.some((t) => p[0] >= t - 0.05 && p[0] <= t + 1)).length / (inside.length || 1);
  console.log(`      in large plants ${((100 * inside.length) / push.length).toFixed(0)}% of the way, ${r.length} strokes`);
  if (how.includes('rock')) ok(!r.length, 'on bare ground nothing rustles');
  if (how.endsWith('forest')) ok(inside.length > push.length * 0.4 && covered > 0.95, `there it rustles ${(100 * covered).toFixed(0)}% of the time he is in them`);
}
const quiet = await go(-13, -9, [], 1500);
ok(!quiet.log.some((e) => e.name === 'rustle' && e.t > quiet.push[6][0]), 'standing still in the ferns it is quiet');
await page.evaluate(() => (dbg.teleport(5, 0.5, 0), (window.croaks = 0), (window.from = dbg.game.sound.log.length)));
await page.waitForTimeout(14000);
const [rings, frogs] = await page.evaluate(() => [croaks, dbg.game.sound.log.slice(window.from).filter((e) => e.why === 'frog.croak').length]);
ok(rings > 1 && rings === frogs, `beside the frog: ${rings} rings, ${frogs} sounds`);
/* every few metres by itself, with time for the ear to settle */ const fire = [];
for (const d of [16, 12, 9, 6, 4, 2.5]) {
  fire.push(await page.evaluate(async (d) => {
    const s = dbg.game.sound,
      f = s.frame;
    /* he stays where he is, only the ear goes there: nobody in the camp shall chase him */ s.frame = (dt, e) => f.call(s, dt, { ...e, x: -23.2 + d * 0.6, z: -39.7 + d * 0.8 });
    await new Promise((r) => setTimeout(r, 1300));
    s.frame = f;
    return [20 * Math.log10(s.fire.gain.gain.value + 1e-6), s.fire.pan.pan.value];
  }, d));
}
ok(fire.every((v, i) => !i || v[0] > fire[i - 1][0] + 1) && fire[0][0] < -45, `16, 12, 9, 6, 4 and 2.5 m from the camp's fire: ${fire.map((v) => v[0].toFixed(0)).join(', ')} dB`);
/* how long after its start a take strikes, as this browser decodes it */ const strike = await page.evaluate(async () => {
  const { SOUNDS } = await import('/src/audio/sounds.ts'),
    s = dbg.game.sound;
  return Object.entries(SOUNDS).filter(([n]) => n.startsWith('step.')).map(([n, q]) => {
    const b = s.bank.get(q.file),
      d = b.getChannelData(0),
      r = b.sampleRate;
    return [n, q.takes.map(([f, l]) => {
      const x = d.subarray(f * r, (f + l) * r),
        top = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      return Math.round((1000 * x.findIndex((v) => Math.abs(v) > 0.3 * top)) / r);
    })];
  });
});
ok(strike.every((q) => Math.max(...q[1]) <= 25), `ms from the start of a take to its strike: ${strike.map((q) => `${q[0].slice(5)} ${q[1].join(' ')}`).join(', ')}`);
ok(!errors.length, `no errors ${errors.join('; ')}`);
await browser.close();
console.log(bad ? `${bad} BAD` : 'all good');
process.exit(bad ? 1 : 0);
