// The warm ground behind the tunnel: does what stops him show, do the geysers throw the egg out, does the bath count, does he lie down in it and get up again. usage: warm
import { open } from './lib.mjs';
const { browser, page, errors } = await open({ query: '?skip', w: 640, h: 360 });
const r = await page.evaluate(async () => {
  const K = await import('/src/world/lines.ts'),
    { GEYSERS, BATH } = await import('/src/world/stone.ts'),
    { edgeAt, heightAt } = await import('/src/world/terrain.ts'),
    { warmWater, rimDist, POOLS_WARM } = await import('/src/world/warmland.ts'),
    g = dbg.game,
    h = g.hero,
    st = dbg.story;
  st.noSave();
  dbg.jump('stage');
  st.caves.stage({ met: true, fed: true, entered: true, open: true, told: true, poses: 3, seen: true, bowl: 'none' });
  const still = { moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, own: false },
    run = (secs, o = {}) => {
      dbg.force({ ...still, ...o });
      for (let i = 0; i < secs * 60; i++) g.step(1 / 60);
    },
    out = { eggs: [], bare: [], ends: 0 };
  /* the egg at each geyser, as near to it as he gets */ for (const q of GEYSERS) {
    let at = null;
    for (let a = 0; a < 6.28; a += 0.1)
      for (let d = 0; d < 6 && !(at && d >= at.d); d += 0.1) {
        const x = q.x + Math.sin(a) * d,
          z = q.z + Math.cos(a) * d;
        if (edgeAt(x, z) < 0 && !h.obstacles.some((o) => !o.push && Math.hypot(o.x - x, o.z - z) < o.r + 0.88)) at = { x, z, d };
      }
    const l = st.loot.find((l) => l.kind === 'stone');
    dbg.teleport(at.x, at.z, Math.atan2(q.x - at.x, q.z - at.z));
    run(0.5);
    /* his mouth reaches 1.5 m further */ const k = Math.min(1, 1.5 / Math.max(at.d, 0.01)),
      x = at.x + (q.x - at.x) * k,
      z = at.z + (q.z - at.z) * k;
    l.at = 'ground';
    l.fall = undefined;
    l.p.set(x, heightAt(x, z), z);
    /* none goes up right in front of him: he steps back to the middle */ dbg.teleport(62, -98, 1.5);
    let t = 0;
    for (; t < 36 && Math.hypot(l.p.x - x, l.p.z - z) < 1; t += 0.5) run(0.5);
    run(3);
    out.eggs.push({ stands: at.d.toFixed(1), after: t, lands: [l.p.x, l.p.y, l.p.z].map((v) => +v.toFixed(1)), free: edgeAt(l.p.x, l.p.z) < 0 && l.p.y - heightAt(l.p.x, l.p.z) < 1 });
    l.home();
  }
  dbg.teleport(BATH.x, BATH.z, 1);
  run(7);
  out.bath = st.S.caves.found.includes('bath');
  /* F: he lies down, no other key moves him, F: he stands and can walk off */ {
    const F = () => (run(0.05, { act: true }), run(0.05, { act: false }));
    F();
    run(7, { act: false });
    const at = h.pos.clone();
    run(1, { act: false, moveX: 1 });
    const lay = h.bathS === 1 && h.pos.distanceTo(at) < 0.01;
    F();
    run(3, { act: false });
    const up = h.bathS === 0;
    run(4, { act: false, moveX: 1 });
    out.soak = lay && up && h.pos.distanceTo(at) > 2;
  }
  /* once round, outwards from six places: where he ends there has to be rock, or deep water, within reach of his nose */ for (const [cx, cz] of [
    [61, -97],
    [55.5, -98],
    [66, -91.5],
    [59.5, -104],
    [66.5, -100],
    [57, -88.6],
  ])
    for (let a = 0; a < 24; a++) {
      const w = (a / 24) * 6.2832;
      h.teleport(cx, cz, w);
      run(7, { moveX: Math.sin(w), moveY: -Math.cos(w) });
      const { x, z } = h.pos;
      /* only where the land itself ends for him */ if (x < 49 || edgeAt(x, z) < -0.25) continue;
      out.ends++;
      const rock = Math.min(...h.obstacles.filter((o) => !o.push).map((o) => Math.hypot(o.x - x, o.z - z) - o.r - 0.88));
      let deep = 0;
      for (let d = 0; d < 3; d += 0.25) {
        const X = x + Math.sin(w) * d,
          Z = z + Math.cos(w) * d;
        deep = Math.max(deep, warmWater(X, Z) - heightAt(X, Z));
      }
      /* the big geyser's cone is something to see as well */ /* and so is the wall of a basin right before him */ if (rock > 1.5 && deep < 0.5 && !POOLS_WARM.some((p) => Math.abs(rimDist(p, x, z)) < 1.1) && Math.hypot(GEYSERS[0].x - x, GEYSERS[0].z - z) > 2.8) out.bare.push([x.toFixed(1), z.toFixed(1), 'rock at', rock.toFixed(1), 'water', deep.toFixed(1)].join(' '));
    }
  return out;
});
console.log(JSON.stringify(r, null, 1), 'console errors', errors.length, errors.slice(0, 3).join('\n'));
await browser.close();
