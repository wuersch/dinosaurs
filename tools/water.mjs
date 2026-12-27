// Walks him into every water, on fixed steps, and says how far he got: pond, stream, swamp with traps and egg, bath and warm pools; the warm lake and the arm behind the jam have to stop him. usage: water (about two minutes)
import { open } from './lib.mjs';
const { browser, page, errors } = await open({ query: '?skip', w: 640, h: 360 });
const r = await page.evaluate(async () => {
  const K = await import('/src/world/lines.ts'), T = await import('/src/world/terrain.ts'), S = await import('/src/world/stream.ts'),
    W = await import('/src/world/warmland.ts'), M = await import('/src/world/marsh.ts'),
    g = dbg.game, h = g.hero, out = [];
  dbg.story.noSave();
  dbg.jump('stage');
  dbg.story.caves.stage({ met: true, fed: true, entered: true, open: true, told: true });
  dbg.story.swamp.man.update = () => {};
  const free = (x, z) => T.walkEdge(x, z) < -0.2 && h.obstacles.every((o) => o.push || Math.hypot(o.x - x, o.z - z) > o.r + 0.95);
  const go = (name, tx, tz, wet, from = [3, 4, 5, 6, 7, 8]) => {
    let best = null, tries = 0;
    for (const d of from) for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, x = tx + Math.sin(a) * d, z = tz + Math.cos(a) * d;
      if (tries >= 12 || !free(x, z)) continue;
      tries++;
      const yaw = Math.atan2(tx - x, tz - z);
      h.teleport(x, z, yaw);
      let near = 99, inn = false;
      for (let i = 0; i < 360; i++) {
        dbg.force({ moveX: Math.sin(yaw), moveY: -Math.cos(yaw), neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, own: false });
        g.step(1 / 60);
        near = Math.min(near, Math.hypot(h.pos.x - tx, h.pos.z - tz));
        inn ||= wet(h.pos.x, h.pos.z);
      }
      if (!best || (inn && !best.inn) || (inn === best.inn && near < best.near)) best = { inn, near };
    }
    out.push([name, tries, best?.inn ?? null, best && +best.near.toFixed(1), +T.edgeAt(tx, tz).toFixed(1)]);
  };
  go('pond', K.POND.x, K.POND.z, (x, z) => T.pondDist(x, z) < -1);
  for (let i = 8; i < S.BENDS.length; i += 8) { const q = S.BENDS[i]; go(`stream ${q.x.toFixed(0)},${q.z.toFixed(0)}`, q.x, q.z, (x, z) => S.streamDist(x, z) < 0); }
  for (const [n, p] of Object.entries(K.POOLS)) { const x = K.SWAMP.x + p.x, z = K.SWAMP.z + p.z; go('swamp ' + n, x, z, (a, b) => T.depthAt(a, b) > 1.2); }
  M.TRAPS.forEach((q, i) => go('trap ' + (i + 1), q.x, q.z, (a, b) => Math.hypot(a - q.x, b - q.z) < 1.5));
  go('egg', M.EGG.x, M.EGG.z, (a, b) => Math.hypot(a - M.EGG.x, b - M.EGG.z) < 2.5);
  K.WARM_POOLS.forEach((p, i) => { const [x, z] = p.at[0]; go(i ? 'warm pool ' + i : 'BATH', x, z, (a, b) => W.warmWater(a, b) > -Infinity); });
  go('warm lake', 66, -108, (a, b) => W.warmWater(a, b) === W.LAKE && W.lakeward(a, b) > 0.5, [6, 8, 10, 12]);
  go('arm behind the jam', 69, -28.6, (a, b) => a > 67.2, [3, 5, 7, 9]);
  return out;
});
console.log('water | tries | got into it | nearest to its middle, m | border there (minus = open)');
for (const q of r) console.log(q.join(' | '));
console.log('errors', errors.length, errors.slice(0, 3).join('\n'));
await browser.close();
