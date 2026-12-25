// Holds real keys for a long time in each of 8 directions from the start and watches every step for galloping on the spot and stretched legs.
// usage: roam [seconds=60] [out.json] [--only=E,W] [--walk] [--par=1: windows at once, more than one can bring a laptop down] [--wander: a new direction each time he has stood still for a second]
import { open, writeFileSync } from './lib.mjs';
const opt = (k) => process.argv.find((a) => a.startsWith(`--${k}`))?.split('=')[1],
  pos = process.argv.slice(2).filter((a) => !a.startsWith('--')),
  secs = +(pos[0] ?? 60),
  par = +(opt('par') ?? 1),
  run = !process.argv.includes('--walk');
const DIRS = { E: ['d'], W: ['a'], N: ['w'], S: ['s'], NE: ['w', 'd'], NW: ['w', 'a'], SE: ['s', 'd'], SW: ['s', 'a'] },
  names = opt('only')?.split(',') ?? Object.keys(DIRS),
  res = {};
async function one(name) {
  const { browser, page, errors } = await open({ w: 640, h: 360 });
  await page.mouse.move(320, 180);
  const keys = [...DIRS[name], ...(run ? ['Shift'] : [])];
  await page.evaluate(() => {
    const g = dbg.game,
      h = g.hero,
      st = g.step.bind(g),
      R = (window.rec = {
        t: 0,
        spot: 0,
        turnSpot: 0,
        still: 0,
        moved: 0,
        dist: 0,
        stretch: 0,
        stretchAt: null,
        over: 0,
        events: [],
        trace: [],
      }),
      L = ['FL', 'FR', 'HL', 'HR'],
      W = [];
    let cyc = 0;
    const p = (n) => h.b[n].p; // posed joints; getWorldPosition would rebuild them from the rest pose
    g.step = (dt) => {
      const x = h.pos.x,
        z = h.pos.z,
        ph = h.phase,
        yaw = h.yaw;
      st(dt);
      if (!window.recOn) return;
      R.t += dt;
      const d = Math.hypot(h.pos.x - x, h.pos.z - z);
      R.dist += d;
      W.push([dt, h.pos.x, h.pos.z, h.phase - ph, Math.abs(h.yaw - yaw)]);
      while (W.length > 16) W.shift();
      let T = 0,
        P = 0,
        Y = 0;
      for (const w of W) {
        T += w[0];
        P += w[3];
        Y += Math.min(w[4], 0.2);
      }
      const v = Math.hypot(h.pos.x - W[0][1], h.pos.z - W[0][2]) / T,
        steps = P / T;
      if (v < 0.35 && steps > 0.3) {
        if (Y / T > 0.4) R.turnSpot += dt;
        else {
          cyc += dt;
          if (cyc > 0.6) R.spot += dt;
          /* bringing the feet under him after a stop takes up to 0.6 s and is not galloping */ if (
            cyc > 0.6 &&
            !R.events.some((e) => Math.hypot(e.x - h.pos.x, e.z - h.pos.z) < 0.7)
          ) {
            const o = h.obstacles
              .map((o) => ({ ...o, gap: Math.hypot(o.x - h.pos.x, o.z - h.pos.z) - o.r }))
              .sort((a, b) => a.gap - b.gap)
              .slice(0, 2);
            R.events.push({
              t: +R.t.toFixed(1),
              x: +h.pos.x.toFixed(2),
              z: +h.pos.z.toFixed(2),
              v: +v.toFixed(2),
              wantedSpeed: +Math.hypot(h.vel.x, h.vel.z).toFixed(2),
              strideHz: +steps.toFixed(2),
              gait: h.gait,
              near: o.map(
                (q) => `${q.kind ?? q.s ?? ''} (${q.x.toFixed(1)},${q.z.toFixed(1)}) r${q.r.toFixed(2)} gap${q.gap.toFixed(2)}`,
              ),
            });
          }
        }
      } else cyc = 0;
      if (v < 0.2) R.still += dt;
      else R.moved += dt;
      for (const l of L) {
        const b = h.b,
          k = p('thigh_' + l).distanceTo(p('foot_' + l)) / b['thigh_' + l].p0.distanceTo(b['foot_' + l].p0);
        if (k > 1.15) R.over += dt / 4;
        if (k > R.stretch) {
          R.stretch = k;
          R.stretchAt = [l, +R.t.toFixed(1), +v.toFixed(2)];
        }
      }
      if (R.trace.length < R.t * 2) R.trace.push([+h.pos.x.toFixed(1), +h.pos.z.toFixed(1), h.gait[0]]);
    };
  });
  await page.evaluate(() => (window.recOn = true));
  let held = keys;
  for (const k of held) await page.keyboard.down(k);
  if (!process.argv.includes('--wander')) await page.waitForTimeout(secs * 1000);
  else {
    let s = names.indexOf(name) + 3,
      stood = 0,
      last = null;
    for (let t = 0; t < secs * 5; t++) {
      await page.waitForTimeout(200);
      const q = await page.evaluate(() => [dbg.game.hero.pos.x, dbg.game.hero.pos.z]);
      stood = last && Math.hypot(q[0] - last[0], q[1] - last[1]) < 0.06 ? stood + 1 : 0;
      last = q;
      if (stood >= 5) {
        stood = 0;
        s = (s * 5 + 3) % 8;
        for (const k of held) await page.keyboard.up(k);
        held = [...Object.values(DIRS)[s], ...(run ? ['Shift'] : [])];
        for (const k of held) await page.keyboard.down(k);
      }
    }
  }
  await page.evaluate(() => (window.recOn = false));
  for (const k of held) await page.keyboard.up(k);
  res[name] = { ...(await page.evaluate(() => rec)), errors: errors.length };
  await browser.close();
}
const q = names.slice();
await Promise.all(
  Array.from({ length: par }, async () => {
    while (q.length) await one(q.shift());
  }),
);
console.log('dir  seconds  distance  runningOnSpot  turningOnSpot  standing  maxLegStretch  legOver115%  errors');
for (const n of names) {
  const r = res[n];
  console.log(
    n.padEnd(4),
    r.t.toFixed(1).padStart(7),
    r.dist.toFixed(1).padStart(9),
    r.spot.toFixed(2).padStart(14),
    r.turnSpot.toFixed(2).padStart(14),
    r.still.toFixed(1).padStart(9),
    r.stretch.toFixed(2).padStart(14),
    r.over.toFixed(2).padStart(12),
    String(r.errors).padStart(7),
  );
}
for (const n of names) for (const e of res[n].events.slice(0, 3)) console.log(n, JSON.stringify(e));
if (pos[1]) writeFileSync(pos[1], JSON.stringify(res));
