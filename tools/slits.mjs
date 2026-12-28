// Every two solid things he almost fits between: is there a short way round, or does it look like a way in where there is none? No walking, a few seconds.
// usage: slits [--from=0.5: narrower than this nobody takes for a way] [--all: with those that have a way round]
import { open } from './lib.mjs';
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1],
  { browser, page, errors } = await open({ query: '?skip', w: 320, h: 180 });
const r = await page.evaluate(async (from) => {
  const T = await import('/src/world/terrain.ts'), g = dbg.game, B = 0.88, ST = 0.2, R = 9,
    name = (o) => g.world.items.reduce((m, i) => { const d = Math.hypot(i.x - o.x, i.z - o.z); return d < m[0] ? [d, i.s] : m; }, [1.3, 'rock'])[1],
    solid = g.hero.obstacles.filter((o) => !o.push && !o.his && o.x > -400),
    free = (x, z, l) => T.walkEdge(x, z) < 0 && l.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + B - 0.02),
    out = [];
  for (let i = 0; i < solid.length; i++)
    for (let j = i + 1; j < solid.length; j++) {
      const a = solid[i], b = solid[j], L = Math.hypot(b.x - a.x, b.z - a.z), gap = L - a.r - b.r;
      if (gap < from || gap >= 2 * B) continue;
      const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, t = a.r + gap / 2, mx = a.x + ux * t, mz = a.z + uz * t,
        l = solid.filter((o) => Math.hypot(o.x - mx, o.z - mz) < R + o.r + 2);
      /* something else stands in it: closed to the eye */ if (l.some((o) => o !== a && o !== b && Math.hypot(o.x - mx, o.z - mz) < o.r + 0.25)) continue;
      const side = (s) => { for (let d = 0.6; d < 2.4; d += 0.2) { const x = mx - uz * d * s, z = mz + ux * d * s; if (free(x, z, l)) return [x, z]; } return null; },
        p = side(1), q = side(-1);
      if (!p || !q) continue;
      /* is there another way within a few steps? */ const key = (x, z) => `${Math.round((x - p[0]) / ST)},${Math.round((z - p[1]) / ST)}`, seen = new Set(['0,0']), todo = [[0, 0]];
      let round = false;
      while (todo.length && !round) {
        const [c, d] = todo.pop();
        for (const [e, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const X = p[0] + (c + e) * ST, Z = p[1] + (d + f) * ST, k = `${c + e},${d + f}`;
          if (seen.has(k) || Math.hypot(X - mx, Z - mz) > R || !free(X, Z, l)) continue;
          seen.add(k); todo.push([c + e, d + f]);
          if (Math.hypot(X - q[0], Z - q[1]) < 0.3) round = true;
        }
      }
      out.push({ x: +mx.toFixed(1), z: +mz.toFixed(1), gap: +gap.toFixed(2), what: `${name(a)}+${name(b)}`, round });
    }
  return out;
}, +(arg('from') ?? 0.5));
const bad = r.filter((q) => !q.round);
for (const q of process.argv.includes('--all') ? r : bad) console.log(q.round ? 'way round ' : 'NO WAY    ', JSON.stringify(q));
console.log(`${r.length} gaps he almost fits through, ${bad.length} without a way round within 9 m | console errors ${errors.length}`);
await browser.close();
