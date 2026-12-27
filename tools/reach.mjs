// Can he walk everywhere he has to? Floods the ground from his nest with his own width. usage: reach
import { open } from './lib.mjs';
const { browser, page, errors } = await open({ query: '?skip', w: 640, h: 360 });
/* what lies behind the hungry one and the armoured one counts once they have moved */ await page.evaluate(() =>
  dbg.story.caves.stage({ fed: true, open: true, told: true }),
);
await page.evaluate(() => {
  /* what stands near a place, so that not every body is asked for every step */ window.nearby = (solid) => {
      const m = new Map(), G = 4;
      for (const o of solid)
        for (let i = Math.floor((o.x - o.r - 1.3) / G); i <= Math.floor((o.x + o.r + 1.3) / G); i++)
          for (let j = Math.floor((o.z - o.r - 1.3) / G); j <= Math.floor((o.z + o.r + 1.3) / G); j++) {
            const k = i + ',' + j;
            m.has(k) ? m.get(k).push(o) : m.set(k, [o]);
          }
      return (x, z) => m.get(Math.floor(x / G) + ',' + Math.floor(z / G)) ?? [];
    };
});
const r = await page.evaluate(async () => {
  const T = await import('/src/world/terrain.ts'),
    L = await import('/src/game/layout.ts'),
    K = await import('/src/world/lines.ts'),
    solid = dbg.game.world.obstacles.filter((o) => !o.push && !o.his),
    near_ = window.nearby(solid),
    C = (x, z) => [K.CAMP.x + x, K.CAMP.z + z],
    at = (p) => [p.x, p.z],
    cell = 0.4,
    out = {};
  const B = await import('/src/world/marsh.ts'),
    want = {
      'bog gate': [B.GATE.x, B.GATE.z],
      'bog croc': [B.CROC.x, B.CROC.z + 4],
      'bog moor': [B.MOOR.x, B.MOOR.z],
      'bog gallery': [B.GALLERY.x, B.GALLERY.z + 1.5],
      'bog bones': [B.BONES.x, B.BONES.z + 1.5],
      'bog turtle': [B.TURTLE.x, B.TURTLE.z + 3],
      'bog choir': [B.PADS[2].x, B.PADS[2].z + 2],
      ...Object.fromEntries(B.TRAPS.map((q, i) => ['bog trap ' + i, [q.x, q.z]])),
      fruit: [L.FRUIT.x, L.FRUIT.z],
      rug: [L.RUG.x, L.RUG.z],
      glade: [K.GLADE.x, K.GLADE.z],
      gate: at(K.NODE.gate),
      bowl: [K.BOWL.x + 1.6, K.BOWL.z + 2],
      fall: [K.POOLSIDE.x, K.POOLSIDE.z],
      outlook: [K.OUTLOOK.x, K.OUTLOOK.z - 9],
      fern: at(K.FERNWAY.points[1]),
      west: at(K.NODE.west),
      peek: [K.PEEK.x, K.PEEK.z],
      egg: C(-14.4, 0.9),
      yard: at(K.NODE.yard),
      drum: C(2, -1),
      back1: at(K.BACK.points[1]),
      hollow: [K.HOLLOW.x, K.HOLLOW.z],
    };
  for (const l of L.LOOT) want['loot ' + l.id] ??= [l.x, l.z];
  for (const wide of [0.7, 0.95, 1.2]) {
    const ok = (x, z) => T.edgeAt(x, z) < 0 && near_(x, z).every((o) => Math.hypot(o.x - x, o.z - z) > o.r + wide),
      key = (i, j) => i * 1000 + j,
      seen = new Set([key(0, 1)]),
      q = [[0, 1]];
    while (q.length) {
      const [i, j] = q.pop();
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const k = key(i + a, j + b);
        if (seen.has(k) || !ok((i + a) * cell, (j + b) * cell)) continue;
        seen.add(k);
        q.push([i + a, j + b]);
      }
    }
    const cells = [...seen].map((k) => {
      const j = (((k % 1000) + 1500) % 1000) - 500,
        i = Math.round((k - j) / 1000);
      return [i * cell, j * cell];
    });
    out[wide] = Object.fromEntries(
      Object.entries(want).map(([n, [x, z]]) => [n, +Math.min(...cells.map((c) => Math.hypot(c[0] - x, c[1] - z))).toFixed(1)]),
    );
  }
  return out;
});
// the friend leads along these; a detour here means the lead walks through a gap that is too narrow for him
const legs = await page.evaluate(async () => {
  const T = await import('/src/world/terrain.ts'),
    F = await import('/src/world/lines.ts'),
    solid = dbg.game.world.obstacles.filter((o) => !o.push && !o.his),
    near_ = window.nearby(solid),
    c = 0.4,
    out = [];
  const ok = (x, z) => T.edgeAt(x, z) < -0.1 && near_(x, z).every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 0.95);
  for (const [a, b] of F.LINK) {
    const A = F.NODE[a],
      B = F.NODE[b],
      D = Math.hypot(A.x - B.x, A.z - B.z),
      k = (i, j) => i + ',' + j,
      near = new Map([[k(0, 0), 0]]),
      q = [[0, 0, 0]];
    let best = Infinity;
    for (let n = 0; n < q.length; n++) {
      const [i, j, l] = q[n];
      if (l > near.get(k(i, j))) continue;
      const e = Math.hypot(A.x + i * c - B.x, A.z + j * c - B.z);
      if (e < 1.4) {
        best = Math.min(best, l + e);
        if (q[n + 1]?.[2] > best) break;
      }
      if (l > D * 2.5 + 8) continue;
      for (const [u, v] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        const m = k(i + u, j + v),
          L = l + c * Math.hypot(u, v);
        if (L >= (near.get(m) ?? 1e9) - 1e-6 || !ok(A.x + (i + u) * c, A.z + (j + v) * c)) continue;
        near.set(m, L);
        q.push([i + u, j + v, L]);
      }
    }
    out.push([`${a} > ${b}`, D, best]);
  }
  return out;
});
let bad = 0;
for (const [n, D, L] of legs) {
  const far = !(L < D * 1.35 + 2.5);
  if (far) bad++;
  console.log(`${far ? 'DETOUR ' : 'ok     '} ${n.padEnd(16)} straight ${D.toFixed(1)} m, on foot ${L.toFixed(1)} m`);
}
for (const n of Object.keys(r['0.7'])) {
  const d = Object.values(r).map((o) => o[n]),
    far = d[1] > 3.2;
  if (far) bad++;
  console.log(
    `${far ? 'BLOCKED' : 'ok     '} ${n.padEnd(14)} nearest standing place, body 0.70 / 0.95 / 1.20 m wide each side: ${d.join(' / ')} m`,
  );
}
console.log(
  bad ? `${bad} places out of reach` : 'everything can be reached',
  '| console errors',
  errors.length,
  errors.join('\n'),
);
await browser.close();
process.exit(bad ? 1 : 0);
