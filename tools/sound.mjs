// Proves in the running game that the right sound plays at the right moment: silence before the first key, every ground under his real steps, left and right, near and far, day and night, menu, mute, blocked, and what it costs. A log of what played when and where goes to captures/sound.log.
// One game window, no sound comes out. About a minute. usage: sound [--only=start,ground,place,hours,menu,blocked]; HEADLESS= sound --only=cost with a window and nothing else running: what it costs
import { writeFileSync } from 'node:fs';
process.env.HEADLESS ??= '1';
const cells = [],
  { open, sheet } = await import('./lib.mjs'),
  { db } = await import('./soundlib.mjs'),
  only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(','),
  part = (n) => (only ? only.includes(n) : n !== 'cost');
let bad = 0;
const ok = (good, text) => {
  if (!good) bad++;
  console.log(good ? 'ok  ' : 'BAD ', text);
};
const { browser, page, errors } = await open({ w: 960, h: 540, query: '?new&skip', strict: true }),
  wait = (ms) => page.waitForTimeout(ms),
  log = (from = 0) => page.evaluate((n) => dbg.game.sound.log.slice(n), from),
  size = () => page.evaluate(() => dbg.game.sound.log.length),
  put = (x, z, yaw = 0) => page.evaluate(([x, z, yaw]) => (dbg.teleport(x, z, yaw), dbg.game.rig.snap(dbg.game.hero)), [x, z, yaw]);
await page.evaluate(() => dbg.story.noSave());
if (part('start')) {
  await wait(800);
  ok(await page.evaluate(() => !dbg.game.sound.ctx && !dbg.game.sound.log.length), 'before the first key there is no sound at all, not even a silent one');
}
await page.keyboard.down('KeyW');
await page.waitForFunction(() => dbg.game.sound.on, null, { timeout: 5000 }).catch(() => {});
await wait(400);
await page.keyboard.up('KeyW');
ok(await page.evaluate(() => dbg.game.sound.on), 'a key wakes it');
if (part('start')) {
  const g = [];
  for (let i = 0; i < 6; i++) g.push(await page.evaluate(() => dbg.game.sound.out.gain.value)), await wait(300);
  ok(g[0] < 0.75 && g.every((v, i) => !i || v >= g[i - 1] - 0.01), `it comes up slowly: ${g.map((v) => v.toFixed(2)).join(' ')}`);
}
if (part('ground')) {
  /* places by what one sees there, not by what the code says about them */ const SPOTS = [
    ['the nest (he is longer than it)', 0, 0.9, 'grass', 0.4, 0.4],
    ['the clearing', -3.6, 0.6, 'grass', 1.3],
    ['the pond', 11.5, -3.5, 'shallow', 1],
    ['the thicket north-west of the nest', -13, -9, 'forest', 1.2],
    ['the camp, before the fire', -23.2, -35.5, 'grass', 1],
    ['the way into the swamp', 29.2, -9.6, 'grass', 1],
    ['the swamp’s open water', 45.6, -13, 'wade', 1],
    ['the bare rock beside the waterfall', 21.6, -78.4, 'stone', 0.8],
    ['the lawn under the waterfall', 26.4, -78.2, 'grass', 0.6],
    ['the hall', 20, -98.5, 'stone', 1],
    ['the warm ground', 60.6, -100, 'stone', 1],
  ];
  await page.evaluate(() => dbg.setTime(10));
  for (const [what, x, z, want, secs, least = 0.6] of SPOTS) {
    await put(x, z, 1.5);
    await page.evaluate(() => dbg.game.world.reveal.fill(1));
    await wait(160);
    cells.push({ png: await page.screenshot(), label: `${what}: ${want}` });
    const from = await size(),
      n0 = await page.evaluate(() => dbg.report().events.footstep ?? 0);
    /* to and fro, so that he stays where he is */ for (const k of ['KeyD', 'KeyA', 'KeyD', 'KeyA', 'KeyD', 'KeyA']) {
      await page.keyboard.down(k);
      await wait((secs * 1000) / 2);
      await page.keyboard.up(k);
    }
    await wait(150);
    const l = (await log(from)).filter((e) => e.name.startsWith('step.')),
      steps = (await page.evaluate(() => dbg.report().events.footstep ?? 0)) - n0,
      n = {};
    for (const e of l) n[e.name.slice(5)] = (n[e.name.slice(5)] ?? 0) + 1;
    const right = (n[want] ?? 0) / (l.length || 1);
    ok(l.length > 0 && right >= least && l.length < steps * 0.5, `${what}: ${want}? ${Object.entries(n).map(([k, v]) => `${k} ${v}`).join(', ') || 'nothing'} (${steps} steps in the game, ${l.length} heard, ${Math.max(...l.map((e) => e.level)).toFixed(0)} LUFS)`);
  }
  await sheet(browser, cells, 4, 'captures/grounds.png', 1900);
  await put(-3, 0.5, 1.5);
  const loud = async (k) => {
    const from = await size();
    for (const q of ['KeyD', 'KeyA']) {
      if (k) await page.keyboard.down(k);
      await page.keyboard.down(q);
      await wait(2400);
      await page.keyboard.up(q);
      if (k) await page.keyboard.up(k);
    }
    const l = (await log(from)).filter((e) => e.name.startsWith('step.'));
    /* no two steps are equally loud, on purpose: their mean says how he walks */ return l.reduce((n, e) => n + e.level, 0) / l.length;
  };
  const [walk, run, sneak] = [await loud(), await loud('ShiftLeft'), await loud('KeyC')];
  ok(sneak < walk - 5 && run > walk - 1, `sneaking is softer than walking, running is not: ${sneak.toFixed(0)}, ${walk.toFixed(0)}, ${run.toFixed(0)} LUFS`);
}
if (part('place')) {
  await put(0, 0.5, 0);
  await wait(300);
  const seen = await page.evaluate(async () => {
    const g = dbg.game,
      out = [];
    for (const yaw of [0, 0.5, -0.5])
      for (const [x, z] of [[-8, -4], [7, -5], [-3, -9], [5, 1]]) {
        g.rig.yaw = yaw;
        const p = g.sound.from({ x, z }, 8),
          /* the camera's right hand, from the camera itself */ e = g.rig.cam.matrixWorld.elements;
        out.push([yaw, p.pan, yaw ? null : (x - g.hero.pos.x) * e[0] + (z - g.hero.pos.z) * e[2]]);
      }
    g.rig.yaw = 0;
    const far = [];
    for (const d of [4, 12, 24, 48]) far.push(g.sound.from({ x: 0, z: 0.5 - d }, 8));
    return { out, far };
  });
  ok(seen.out.filter((q) => q[2] !== null).every(([, pan, x]) => Math.sign(pan) === Math.sign(x)), `left on the picture is left in the ear: ${seen.out.filter((q) => q[2] !== null).map((q) => q[1].toFixed(2)).join(' ')}`);
  /* turned by hand, with the real camera */ await page.keyboard.down('KeyE');
  await wait(700);
  const turned = await page.evaluate(() => {
    const g = dbg.game,
      e = g.rig.cam.matrixWorld.elements;
    return [[-8, -4], [7, -5], [-3, -9], [5, 1], [0, 9], [0, -9]].map(([x, z]) => [g.sound.from({ x, z }, 8).pan, ((x - g.hero.pos.x) * e[0] + (z - g.hero.pos.z) * e[2]) / 10]);
  });
  await page.keyboard.up('KeyE');
  ok(turned.every(([p, x]) => Math.sign(p) === Math.sign(x) || Math.abs(x) < 0.15), `also when the camera is turned: ${turned.map((q) => q.map((v) => v.toFixed(2)).join('/')).join(' ')}`);
  ok(seen.far.every((q, i, a) => !i || (q.gain <= a[i - 1].gain && q.dull < a[i - 1].dull)), `further is quieter and duller: ${seen.far.map((q) => `${q.far.toFixed(0)} m ${db(q.gain).toFixed(0)} dB, up to ${(q.dull / 1000).toFixed(1)} kHz`).join('; ')}`);
}
if (part('hours')) {
  /* nobody waits for minutes here: whoever lives in a place may begin at once */ const at = async (h, x, z, secs) => {
      await page.evaluate((h) => dbg.setTime(h), h);
      await put(x, z, 0);
      /* counted from this very moment: the next picture may already begin a piece */ const from = await page.evaluate(() => {
        const s = dbg.game.sound;
        s.rest.clear();
        s.beds.forEach((b) => b.sides.forEach((q) => (q.next = 0)));
        s.turns.forEach((q) => ((q.met = true), (q.t = 1)));
        return s.log.length;
      });
      await wait(secs * 1000);
      return (await log(from)).filter((e) => !e.name.startsWith('step.'));
    },
    has = (l, n) => l.some((e) => e.name === n),
    tell = (l) => [...new Set(l.map((e) => `${e.name} ${e.level.toFixed(0)} LUFS`))].join(', ') || 'nothing',
    nestDay = await at(10, 0, 0.5, 6.5),
    nestNight = await at(23, 0, 0.5, 6.5),
    campDay = await at(10, -20, -34, 6.5),
    swamp = await at(23, 45.6, -13, 3),
    hall = await at(10, 20, -98.5, 3),
    warm = await at(10, 61, -101, 3);
  ok(has(nestDay, 'jungle.day') && !has(nestDay, 'jungle.night') && has(nestDay, 'drum'), `the nest by day, the drum far away: ${tell(nestDay)}`);
  ok(has(nestNight, 'jungle.night') && !has(nestNight, 'jungle.day') && has(nestNight, 'drum'), `by night, the drum far away: ${tell(nestNight)}`);
  ok(has(campDay, 'drum'), `the camp by day: ${tell(campDay)}`);
  ok(has(swamp, 'frog'), `the swamp by night: ${tell(swamp)}`);
  ok(!has(hall, 'jungle.day') && !has(hall, 'bird'), `no jungle in the hall: ${tell(hall)}`);
  ok(has(warm, 'rumble'), `the warm ground: ${tell(warm)}`);
  /* the same beat from the camp to the swamp: every ring is heard, and softer the further off */ const heard = async (x, z, secs) => {
      await page.evaluate(([x, z]) => {
        dbg.setTime(10);
        dbg.teleport(x, z, 0);
        window.rings = 0;
        window.count ??= dbg.game.bus.on('camp.drum', () => window.rings++);
      }, [x, z]);
      const from = await size();
      await wait(secs * 1000);
      const l = (await log(from)).filter((e) => e.name === 'drum');
      return { rings: await page.evaluate(() => window.rings), n: l.length, level: l.reduce((n, e) => n + e.level, 0) / l.length };
    },
    drums = [await heard(-20, -34, 5), await heard(0, 0.5, 9), await heard(45.6, -13, 9)];
  ok(drums.every((d) => d.n > 1 && Math.abs(d.n - d.rings) <= 1), `the drum in the camp, at the nest, in the swamp: ${drums.map((d) => `${d.rings} rings ${d.n} heard`).join(', ')}`);
  ok(drums.every((d, i) => !i || d.level < drums[i - 1].level - 2) && drums[2].level > -42, `and softer the further off: ${drums.map((d) => d.level.toFixed(0)).join(', ')} LUFS`);
  ok(!has(hall, 'drum') && !has(warm, 'drum'), 'not in the hall and not on the warm ground');
}
if (part('menu')) {
  await page.evaluate(() => dbg.setTime(10));
  await put(0, 0.5, 0);
  const g = () => page.evaluate(() => dbg.game.sound.out.gain.value),
    click = (n) => page.locator(`nav [aria-label="${n}"]`).first().click();
  await wait(1200);
  const before = await g();
  await page.keyboard.press('Escape');
  await wait(1500);
  const behind = await g();
  ok(behind < before * 0.5 && behind > 0.05, `behind the menu it is further away: ${before.toFixed(2)} -> ${behind.toFixed(2)}`);
  await click('Settings');
  await wait(900);
  await page.screenshot({ path: 'captures/settings.png' });
  let from = await size();
  await click('High');
  await wait(700);
  const high = await g();
  ok(high > behind * 1.5 && (await log(from)).some((e) => e.why === 'setting'), `louder at once, and a frog says how loud: ${high.toFixed(2)}`);
  await click('Off');
  await wait(600);
  from = await size();
  ok(await page.evaluate(() => dbg.game.sound.ctx.state === 'suspended'), 'off is off: the sound card is let go');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.keyboard.down('KeyD');
  await wait(700);
  await page.keyboard.up('KeyD');
  ok((await size()) === from, 'and he walks without a sound');
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('sauropod.settings')));
  ok(kept.sound === false && kept.volume === 2, `kept: ${JSON.stringify(kept)}`);
}
if (part('cost')) {
  /* he runs in circles, with the sound on and off in turn: the time it takes on the game's own thread, and the pictures */ await page.evaluate(() => {
    const s = dbg.game.sound;
    window.took = [];
    let sum = 0;
    for (const n of ['frame', 'step']) {
      const f = s[n].bind(s);
      s[n] = (...a) => {
        const t = performance.now();
        f(...a);
        sum += performance.now() - t;
        if (n === 'frame') window.took.push(sum), (sum = 0);
      };
    }
    window.ms = [];
    dbg.game.onFrame = (m) => window.ms.push(m);
  });
  await put(-2, 0.5, 1.5);
  await page.keyboard.down('ShiftLeft');
  await page.keyboard.down('KeyD');
  const runs = { on: [[], []], off: [[], []] };
  for (const on of ['on', 'off', 'on', 'off', 'on', 'off']) {
    await page.evaluate((on) => ((dbg.game.sound.dead = !on), dbg.game.sound.ctx[on ? 'resume' : 'suspend'](), (window.took = []), (window.ms = [])), on === 'on');
    for (let i = 0; i < 12; i++) {
      await page.keyboard.down(i % 2 ? 'KeyW' : 'KeyS');
      await wait(400);
      await page.keyboard.up(i % 2 ? 'KeyW' : 'KeyS');
    }
    const [a, b, is] = await page.evaluate(() => [window.took, window.ms, dbg.game.sound.on]);
    if (is !== (on === 'on')) ok(false, 'the sound is not ' + on);
    runs[on][0].push(...a);
    runs[on][1].push(...b);
  }
  for (const [on, [took, ms]] of Object.entries(runs)) {
    const at = (l, k) => [...l].sort((p, q) => p - q)[Math.floor((l.length - 1) * k)].toFixed(2);
    console.log(`     sound ${on}: ${ms.length} pictures, half of them within ${at(ms, 0.5)} ms, 99 of 100 within ${at(ms, 0.99)}, slowest ${at(ms, 1)}; the sound itself ${(took.reduce((a, b) => a + b, 0) / took.length).toFixed(3)} ms a picture, 99 of 100 within ${at(took, 0.99)}, most ${at(took, 1)}`);
  }
  ok(runs.on[0].reduce((a, b) => a + b, 0) / runs.on[0].length < 0.3, 'the sound takes less than 0.3 ms of a picture');
}
writeFileSync('captures/sound.log', (await log()).map((e) => `${e.t.toFixed(2).padStart(7)} s  ${e.clock.toFixed(1).padStart(4)} h  ${e.name.padEnd(13)} at ${e.x.toFixed(1)}, ${e.z.toFixed(1)}  ${e.far.toFixed(0).padStart(3)} m  ${e.level.toFixed(0)} LUFS  pan ${e.pan.toFixed(2).padStart(5)}  ${e.why}`).join('\n') + '\n');
ok(!errors.length, `no errors: ${errors.join('; ')}`);
if (part('blocked')) {
  /* the same page, but the browser never gives a sound, has none, or the files do not come */ for (const [what, how] of [
    ['never allowed', () => (AudioContext.prototype.resume = () => Promise.reject(new Error('no'))) && Object.defineProperty(AudioContext.prototype, 'state', { get: () => 'suspended' })],
    ['no such thing in this browser', () => delete window.AudioContext],
    ['the files do not come', () => ((f) => (window.fetch = (u, ...a) => (String(u).startsWith('/sound/') ? Promise.reject(new TypeError('no')) : f(u, ...a))))(window.fetch)],
  ]) {
    const p = await browser.newPage({ viewport: { width: 640, height: 360 } }),
      e = [];
    p.on('console', (m) => ['error', 'warning'].includes(m.type()) && e.push(m.text()));
    p.on('pageerror', (q) => e.push(q.message));
    await p.addInitScript(how);
    /* one game at a time */ if (!page.isClosed()) await page.close();
    await p.goto((process.env.URL ?? 'http://localhost:5173/') + '?new&skip');
    await p.waitForFunction(() => window.dbg?.game.frames > 2);
    await p.keyboard.down('KeyW');
    await p.waitForTimeout(900);
    await p.keyboard.up('KeyW');
    const went = await p.evaluate(() => [dbg.report().events.footstep, dbg.game.sound.log.length]);
    ok(!e.length && went[0] > 0 && !went[1], `${what}: he walks (${went[0]} steps), silent, no error ${e.join('; ')}`);
    await p.close();
  }
}
await browser.close();
if (part('title')) {
  const { chromium } = await import('playwright-core');
  /* behind the title, with the browser's real rules. The page keeps its own record: whatever is asked of it from here counts as a touch */ for (const [what, rule, plays] of [
    ['forbids sound before a touch', 'document-user-activation-required', false],
    ['allows it', 'no-user-gesture-required', true],
  ]) {
    const b = await chromium.launch({ channel: 'chrome', headless: true, args: [`--autoplay-policy=${rule}`] }),
      p = await b.newPage(),
      e = [];
    p.on('console', (m) => ['error', 'warning'].includes(m.type()) && e.push(m.text()));
    p.on('pageerror', (q) => e.push(q.message));
    await p.addInitScript(() => {
      window.kept = [];
      setInterval(() => {
        const s = window.dbg?.game?.sound;
        if (s && window.dbg.game.frames > 2) kept.push({ touched: navigator.userActivation.hasBeenActive, on: s.on, files: Math.max(s.files.size, s.bank.size), played: s.log.length });
      }, 100);
    });
    await p.goto(process.env.URL ?? 'http://localhost:5173/');
    await p.waitForTimeout(6500);
    await p.mouse.click(200, 200);
    await p.waitForTimeout(600);
    const all = await p.evaluate(() => kept),
      before = all.filter((q) => !q.touched).at(-1),
      after = all.at(-1);
    ok(!e.length && before && before.on === plays && before.played > 0 === plays && before.files > 15 && after.on && after.played > 0, `the title, in a browser that ${what}: ${plays ? 'plays' : 'silent'} untouched, ${before?.files} files ready, after a click it plays. ${e.join('; ')}`);
    await b.close();
  }
}
console.log(bad ? `${bad} BAD` : 'all good');
process.exit(bad ? 1 : 0);
