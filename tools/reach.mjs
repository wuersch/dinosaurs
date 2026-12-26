// Can he walk everywhere he has to? Floods the ground from his nest with his own width. usage: reach
import { open } from './lib.mjs';
const { browser, page, errors } = await open({ query: '?skip', w: 640, h: 360 });
/* what lies behind the hungry one and the armoured one counts once they have moved */ await page.evaluate(() =>
  dbg.story.caves.stage({ fed: true, open: true, told: true, slide: true }),
);
const r = await page.evaluate(async () => {
  const T = await import('/src/world/terrain.ts'),
    L = await import('/src/game/layout.ts'),
    solid = dbg.game.world.obstacles.filter((o) => !o.push && !o.his),
    C = (x, z) => [T.CAMP.x + x, T.CAMP.z + z],
    cell = 0.4,
    out = {};
  const B = await import('/src/world/marsh.ts'),
    want = {
      'bog gate': [B.GATE.x, B.GATE.z],
      'bog toad': [B.TOAD.x, B.TOAD.z + 4],
      'bog moor': [B.MOOR.x, B.MOOR.z],
      'bog gallery': [B.GALLERY.x, B.GALLERY.z + 1.5],
      'bog bones': [B.BONES.x, B.BONES.z + 1.5],
      'bog turtle': [B.TURTLE.x, B.TURTLE.z + 3],
      'bog choir': [B.PADS[2].x, B.PADS[2].z + 2],
      ...Object.fromEntries(B.TRAPS.map((q, i) => ['bog trap ' + i, [q.x, q.z]])),
      fruit: [L.FRUIT.x, L.FRUIT.z],
      lunch: [L.FORAGER.x, L.FORAGER.z],
      rug: [L.RUG.x, L.RUG.z],
      glade: [T.GLADE.x, T.GLADE.z],
      gate: C(11, 14.6),
      bowl: [66.8, -93.4],
      slide: [45, -79.5],
      fern: [28, -41],
      west: C(-15.4, 5.4),
      peek: [L.PEEK.x, L.PEEK.z],
      egg: C(-14.4, 0.9),
      yard: C(3.2, 7.4),
      drum: C(2, -1),
      back1: [T.BACK[1].x, T.BACK[1].z],
      back3: [T.BACK[3].x, T.BACK[3].z],
    };
  for (const l of L.LOOT) want['loot ' + l.id] ??= [l.x, l.z];
  for (const wide of [0.7, 0.95, 1.2]) {
    const ok = (x, z) => T.edgeAt(x, z) < 0 && solid.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + wide),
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
    F = await import('/src/game/friend.ts'),
    solid = dbg.game.world.obstacles.filter((o) => !o.push && !o.his),
    c = 0.4,
    out = [];
  const ok = (x, z) => T.edgeAt(x, z) < -0.1 && solid.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + 0.95);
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
