// Does everything that looks like a way through let him through? He is pushed from a grid of places all over the world in eight directions; wherever he is held for more than 3 s, what holds him is named. An unseen border or a slit between two bodies that he does not fit through counts. usage: gaps [--trail: every 2 m along the stream trail in 16 directions] [--box=x0,x1,z0,z1] [--grid=3]
import { open } from './lib.mjs';
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1],
  TRAIL = process.argv.includes('--trail'),
  box = arg('box')?.split(',').map(Number) ?? [-58, 69, -84, 30],
  W = 2,
  parts = await Promise.all(Array.from({ length: W }, async (_, w) => {
    const { browser, page, errors } = await open({ query: '?skip', w: 320, h: 180 });
    const r = await page.evaluate(async ([TRAIL, box, grid, w, W]) => {
      const T = await import('/src/world/terrain.ts'), O = await import('/src/world/outer.ts'), A = await import('/src/dev/atlas.ts'), H = await import('/src/world/high.ts'),
        g = dbg.game, h = g.hero, out = [], from = [];
      dbg.story.noSave();
      for (const m of dbg.story.men) m.update = () => {};
      dbg.story.swamp.man.update = () => {};
      const free = (x, z) => T.walkEdge(x, z) < -0.3 && O.outerDist(x, z) < -1 && h.obstacles.every((o) => o.push || Math.hypot(o.x - x, o.z - z) > o.r + 0.95);
      if (TRAIL) {
        const l = A.PATHS.find((q) => /stream/i.test(q.name)).line;
        let s = 2;
        l.forEach((p, i) => { if (i) s += Math.hypot(p.x - l[i - 1].x, p.z - l[i - 1].z); if (s >= 2) { from.push(p); s = 0; } });
      } else for (let x = box[0]; x < box[1]; x += grid) for (let z = box[2]; z < box[3]; z += grid) from.push({ x, z });
      let pushes = 0, starts = 0, stopped = 0;
      const N = TRAIL ? 16 : 8;
      from.forEach((p, i) => {
        if (i % W !== w || !free(p.x, p.z)) return;
        starts++;
        for (let k = 0; k < N; k++) {
          const yaw = (k / N) * Math.PI * 2;
          h.teleport(p.x, p.z, yaw);
          pushes++;
          let still = 0;
          for (let f = 0; f < (TRAIL ? 720 : 420); f++) {
            const X = h.pos.x, Z = h.pos.z;
            dbg.force({ moveX: Math.sin(yaw), moveY: -Math.cos(yaw), neckX: 0, neckY: 0, run: true, sneak: false, camX: 0, own: false });
            h.update(1 / 60, g.override ?? { moveX: Math.sin(yaw), moveY: -Math.cos(yaw), neckX: 0, neckY: 0, run: true, sneak: false, camX: 0, act: false, own: false }, 0);
            still = Math.hypot(h.pos.x - X, h.pos.z - Z) * 60 < 0.12 ? still + 1 / 60 : 0;
            if (still > 3) break;
          }
          if (still <= 3) continue;
          stopped++;
          const x = h.pos.x, z = h.pos.z,
            hit = h.obstacles.filter((o) => !o.push).map((o) => ({ o, d: Math.hypot(o.x - x, o.z - z) - o.r - 0.88, a: Math.abs(((Math.atan2(o.x - x, o.z - z) - yaw + 9.42477) % 6.28318) - 3.14159) })).filter((q) => q.d < 0.9 && q.a < 1.2).sort((a, b) => a.d - b.d),
            side = hit.filter((q) => q.a > 0.35), pair = side.find((a) => side.some((b) => b !== a && (Math.atan2(a.o.x - x, a.o.z - z) - yaw + 9.42) % 6.28 > 3.14 !== (Math.atan2(b.o.x - x, b.o.z - z) - yaw + 9.42) % 6.28 > 3.14)),
            nm = (o) => dbg.game.world.items.reduce((m, i) => { const d = Math.hypot(i.x - o.x, i.z - o.z); return d < m[0] ? [d, i.s] : m; }, [1.3, 'rock or unseen'])[1];
          const ahead = h.obstacles.filter((o) => !o.push).map((o) => ({ o, d: Math.hypot(o.x - x, o.z - z) - o.r - 0.88, b: Math.abs((o.x - x) * Math.cos(yaw) - (o.z - z) * Math.sin(yaw)) - o.r - 0.88, f: (o.x - x) * Math.sin(yaw) + (o.z - z) * Math.cos(yaw) })).filter((q) => q.f > 0 && q.d < 2.6 && q.b < 0).sort((a, b) => a.d - b.d)[0];
          let why = O.pageEnd(x, z) < 1.5 ? 'page' : hit.some((q) => q.a <= 0.35) ? 'thing' : pair ? 'slit' : hit.length ? 'thing' : H.vergeEdge(x, z) > -0.6 && H.highDist(x, z) < 4 ? 'face' : ahead ? 'thing' /* he stops a step before it */ : 'UNSEEN';
          out.push({ why, x: +x.toFixed(1), z: +z.toFixed(1), yaw: +yaw.toFixed(2), what: hit.slice(0, 2).map((q) => nm(q.o)).join('+'), edge: +T.walkEdge(x, z).toFixed(1), outer: +O.outerDist(x, z).toFixed(1) });
        }
      });
      return { out, pushes, starts, stopped };
    }, [TRAIL, box, +(arg('grid') ?? 3), w, W]);
    await browser.close();
    return { ...r, errors };
  })),
  all = parts.flatMap((p) => p.out),
  n = {};
for (const q of all) n[q.why] = (n[q.why] ?? 0) + 1;
console.log(`${parts.reduce((a, p) => a + p.starts, 0)} places, ${parts.reduce((a, p) => a + p.pushes, 0)} pushes, held for more than 3 s in ${all.length}: ${JSON.stringify(n)}`);
const seen = [];
for (const q of all.filter((q) => q.why === 'UNSEEN' || q.why === 'slit')) {
  if (seen.some((s) => s.why === q.why && Math.hypot(s.x - q.x, s.z - q.z) < 2)) continue;
  seen.push(q);
  console.log(q.why, JSON.stringify(q));
}
console.log('console errors', parts.flatMap((p) => p.errors).length, parts.flatMap((p) => p.errors).slice(0, 2).join('\n'));
