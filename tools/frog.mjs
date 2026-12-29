// The guard and his frog, fixed steps: a frog put down at any distance within his hearing clears the gate for good, and nothing vanishes in view. usage: frog
import { open } from './lib.mjs';
const { browser, page, errors } = await open({ query: '?new&skip', w: 640, h: 360 });
let bad = 0;
const ok = (n, c, x) => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'BAD ', n, JSON.stringify(x));
};
const clean = await page.evaluate(() => {
  dbg.story.noSave();
  return JSON.stringify({ ...dbg.story.S, clock: 11 });
});
const N = { moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, act: false, own: false },
  load = async (s) => {
    await page.evaluate((s) => {
      dbg.story.noSave();
      localStorage.setItem('sauropod.save', s);
    }, s);
    await page.goto(page.url().replace(/\?.*/, '?play&steer=screen'));
    await page.waitForFunction(() => window.dbg?.game.frames > 2);
  },
  look = () =>
    page.evaluate(async (N) => {
      const { FROG_SEAT: seat } = await import('/src/game/layout.ts'),
        g = dbg.game,
        s = dbg.story,
        G = { x: -13.65, z: -28.3 },
        m = s.men.find((q) => q.p.id === 'guard');
      g.frozen = true;
      g.override = N;
      for (let i = 0; i < 180; i++) g.step(1 / 60);
      return {
        clear: +Math.hypot(m.w.x - G.x, m.w.z - G.z).toFixed(1),
        shut: g.world.obstacles.some((o) => o.his && o.x > -400),
        act: m.act,
        frog: s.loot
          .filter((l) => l.kind === 'frog' && Math.hypot(l.p.x - seat.x, l.p.z - seat.z) < 1)
          .map((l) => [l.spot.id, l.at, l.prop.visible]),
      };
    }, N);
for (const [d, id] of [
  [1.7, 'frog3'],
  [5, 'frog3'],
  [10, 'frog1'],
  [13, 'frog3'],
]) {
  await load(clean);
  const r = await page.evaluate(
    ([d, id, N]) => {
      const g = dbg.game,
        s = dbg.story,
        G = { x: -13.65, z: -28.3 },
        l = s.loot.find((q) => q.spot.id === id),
        m = s.men.find((q) => q.p.id === 'guard'),
        x = G.x + 0.58 * d,
        z = G.z + 0.81 * d;
      g.frozen = true;
      g.override = N;
      dbg.setTime(11);
      dbg.teleport(-9.4, -18.4, 3.6);
      for (let i = 0; i < 60; i++) g.step(1 / 60);
      const shut = g.world.obstacles.some((o) => o.his && o.x > -400);
      l.at = 'ground';
      l.p.set(x, l.p.y, z);
      let t = 0,
        jump = 0,
        gone = 0,
        px = x,
        pz = z;
      for (let i = 0; i < 60 * 40; i++) {
        g.step(1 / 60);
        jump = Math.max(jump, Math.hypot(l.p.x - px, l.p.z - pz));
        px = l.p.x;
        pz = l.p.z;
        if (!l.prop.visible) gone++;
        if (!t && Math.hypot(m.w.x - G.x, m.w.z - G.z) > 4) t = +(i / 60).toFixed(1);
      }
      return { shut, t, jump: +jump.toFixed(2), gone, at: l.at };
    },
    [d, id, N],
  );
  let q = await look();
  ok(`frog at ${d} m: he leaves for good`, r.shut && r.t > 0 && q.clear > 6 && !q.shut && q.act === 'sit', { ...r, ...q });
  ok('  and nothing vanishes or jumps', r.jump < 0.2 && !r.gone, [r.jump, r.gone]);
  const saved = await page.evaluate(() => {
    dbg.story.caught(dbg.story.men[1]);
    for (let i = 0; i < 60 * 8; i++) dbg.game.step(1 / 60);
    return JSON.stringify({ ...dbg.story.S, loot: dbg.story.loot.map((l) => [l.spot.id, l.at, l.p.x, l.p.z]) });
  });
  q = await look();
  ok('  also after he was thrown out', q.clear > 6 && !q.shut, q);
  await load(saved);
  q = await look();
  ok('  and after loading', q.clear > 6 && !q.shut && q.frog.length === 1, q);
}
console.log(bad ? `${bad} BAD` : 'the gate stays open', '| console errors', errors.length, errors.join('\n').slice(0, 800));
await browser.close();
process.exit(bad ? 1 : 0);
