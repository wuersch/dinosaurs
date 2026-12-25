// Three things a player feels, in numbers, fixed steps: how often rocks stop him, from how far his steps wake a sleeper, how often a prompt lies on his body. usage: feel
import { open } from './lib.mjs';
const { browser, page, errors } = await open({ query: '?skip&new', w: 1280, h: 720 });
await page.evaluate(() => {
  const g = dbg.game,
    s = dbg.story;
  g.frozen = true;
  s.noSave();
  g.pipe.render = g.pipe.render;
  window.N = { moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, act: false, own: false };
});
// 1. trips past and between the rocks of the clearing, holding one direction like a player does
console.log(
  await page.evaluate(() => {
    const g = dbg.game,
      h = g.hero,
      out = [],
      E = {};
    const trip = (x, z, a, run, T) => {
      h.teleport(x, z, a);
      let halts = 0,
        still = 0,
        was = false;
      for (let i = 0; i < T * 60; i++) {
        h.update(1 / 60, { ...N, moveX: Math.sin(a), moveY: -Math.cos(a), run }, 0);
        if (h.halted && !was) halts++;
        if (h.halted) still += 1 / 60;
        was = h.halted;
        if (Math.hypot(h.pos.x, h.pos.z) > 21) break;
      }
      return [halts, still];
    };
    const set = (name, list) => {
      for (const run of [false, true]) {
        let n = 0,
          t = 0;
        for (const [x, z, a] of list) {
          const r = trip(x, z, a, run, run ? 5 : 9);
          n += r[0];
          t += r[1];
        }
        out.push(`${name.padEnd(34)} ${run ? 'run ' : 'walk'} trips ${list.length} stops ${n} halted ${t.toFixed(0)} s`);
      }
    };
    const pair = [],
      south = [],
      all = [];
    for (let k = 0; k < 24; k++) {
      pair.push([2, 1 + k * 0.4, -Math.PI / 2], [-14, 1 + k * 0.4, Math.PI / 2]);
      south.push([1, 7.5 + k * 0.15, -Math.PI / 2 - 0.25]);
    }
    let q = 7;
    const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
    while (all.length < 90) {
      const a = R() * 6.283,
        d = Math.sqrt(R()) * 14,
        b = R() * 6.283;
      all.push([Math.cos(a) * d, Math.sin(a) * d, b]);
    }
    set('straight at the pair of rocks', pair);
    set('along the south side of the pair', south);
    set('anywhere in the clearing', all);
    return out.join('\n');
  }),
);
// 2. a sleeper at night, passed in a straight line at a distance: the steps as he makes them, one sound every 0.42 s (3.6 walking, 8.5 running, 0.9 on tiptoe)
console.log(
  await page.evaluate(() => {
    const g = dbg.game,
      s = dbg.story,
      out = [];
    dbg.setTime(23);
    dbg.teleport(0, 0, 0);
    g.override = N;
    for (let i = 0; i < 240; i++) g.step(1 / 60);
    const m = s.men.find((q) => q.p.id === 'cook');
    for (const [how, v, r] of [
      ['sneak', 0.9, 0.9],
      ['walk', 1.7, 3.6],
      ['run', 3.6, 8.5],
    ]) {
      const w = [];
      for (const d of [1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6]) {
        m.reset();
        m.wary = 0;
        m.act = 'sleep';
        m.frozen = true;
        for (let i = 0; i < 30; i++) g.step(1 / 60);
        const asleep = m.asleep;
        let woke = false;
        for (let t = 0, x = -10; x < 10 && !woke; t++, x += v / 60) {
          if (t % 25 === 0) m.hear(m.w.x + x, m.w.z + d, r, false);
          g.step(1 / 60);
          woke = m.mode !== 'routine';
        }
        if (!asleep) w.push(`${d}: was not asleep`);
        else if (woke) w.push(d);
        m.frozen = false;
        m.reset();
      }
      out.push(`${how.padEnd(6)} wakes him when passing at ${w.join(', ') || 'no distance'} m`);
    }
    return out.join('\n');
  }),
);
// 3. the key next to a thing on the ground, him standing round it
console.log(
  await page.evaluate(() => {
    const g = dbg.game,
      s = dbg.story,
      pg = s.page,
      P = Object.getPrototypeOf(pg),
      log = [];
    pg.icon = function (n, x, y, z, a, r) {
      if (n === 'keyE') log.push({ x, y, z });
      return P.icon.call(this, n, x, y, z, a, r);
    };
    dbg.setTime(10);
    s.S.learn = ['move', 'neck', 'act', 'sneak', 'run', 'eat', 'bonk'];
    s.walked = 9;
    for (const l of s.loot) if (l.spot.id !== 'fruit') l.at = 'gone';
    const l = s.loot.find((q) => q.spot.id === 'fruit'),
      cam = g.rig.cam,
      v = g.hero.pos.clone();
    let on = 0,
      n = 0,
      far = 0;
    const px = (p) => {
      v.copy(p).project(cam);
      return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight];
    };
    for (let a = 0; a < 6.28; a += 6.2832 / 12)
      for (const d of [1.9, 2.6]) {
        l.at = 'ground';
        l.p.set(1, 0.3, 0);
        const x = 1 + Math.sin(a) * d,
          z = Math.cos(a) * d;
        dbg.teleport(x, z, Math.atan2(1 - x, -z));
        g.override = { ...N, neckY: -0.6 };
        for (let i = 0; i < 80; i++) g.step(1 / 60);
        log.length = 0;
        g.render();
        const k = log[log.length - 1];
        if (!k) continue;
        n++;
        const hit = g.hero.spheres.slice(0, 7).some((q) => {
          const [X, Y] = px(q),
            e = cam.position.distanceTo(v.copy(q)),
            r = (q.w * innerHeight) / (2 * Math.tan((cam.fov * Math.PI) / 360) * e);
          return Math.hypot(X - k.x, Y - k.y) < r * 0.9 + k.z * 0.3;
        });
        if (hit) on++;
        const [tx, ty] = px(l.p);
        far = Math.max(far, Math.hypot(tx - k.x, ty - k.y));
      }
    return `prompt on his body in ${on} of ${n} places, never further than ${far.toFixed(0)} px from the thing`;
  }),
);
console.log('console errors', errors.length, errors.join(' ').slice(0, 300));
await browser.close();
