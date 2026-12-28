// Where the drawing runs out: he runs and walks at the end of the page in the west, the south and the east, straight and at a slant. Does he slow down, come to a halt, and go along it? usage: page [--all: every 6 m]
import { open } from './lib.mjs';
const { browser, page, errors } = await open({ query: '?skip', w: 640, h: 360 });
const r = await page.evaluate(async (gap) => {
  const O = await import('/src/world/outer.ts'), T = await import('/src/world/terrain.ts'), K = await import('/src/world/lines.ts'),
    g = dbg.game, h = g.hero, out = [];
  dbg.story.noSave();
  const free = (x, z) => T.edgeAt(x, z) < -1 && h.obstacles.every((o) => o.push || Math.hypot(o.x - x, o.z - z) > o.r + 1);
  for (const [from, to] of K.PAGES) for (let i = from; i < to; i++) {
    const a = K.OUTER.line[i], b = K.OUTER.line[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
    for (let t = gap / 2; t < L; t += gap) {
      const x0 = a.x + ((b.x - a.x) * t) / L, z0 = a.z + ((b.z - a.z) * t) / L, way = T.edgeOut(x0 - 0, z0), d = 9,
        x = x0 - Math.sin(way) * d, z = z0 - Math.cos(way) * d;
      if (!free(x, z)) continue;
      for (const [turn, run] of [[0, true], [0, false], [0.6, true], [-0.6, false], [1.1, true]]) {
        const yaw = way + turn, v = {};
        h.teleport(x, z, yaw);
        let bumps = 0, far = 99, still = 0, held = 0, along = 0;
        const off = g.bus?.on?.('hero.bump', () => bumps++);
        for (let k = 0; k < 720; k++) {
          const X = h.pos.x, Z = h.pos.z;
          dbg.force({ moveX: Math.sin(yaw), moveY: -Math.cos(yaw), neckX: 0, neckY: 0, run, sneak: false, camX: 0, own: false });
          g.step(1 / 60);
          const e = O.pageEnd(h.pos.x, h.pos.z), s = Math.hypot(h.pos.x - X, h.pos.z - Z) * 60, near = Math.round(e);
          far = Math.min(far, e);
          (v[near] ??= []).push(s);
          if (e < 3) along += s / 60;
          still = s < 0.1 ? still + 1 / 60 : 0;
          held = Math.max(held, still);
        }
        off?.();
        /* how far off straight on he is pushing where he ends: the edge bends, and then he faces it after all */ const face = Math.abs(((yaw - T.edgeOut(h.pos.x, h.pos.z) + 9.42477) % 6.28318) - 3.14159),
          thing = Math.min(...h.obstacles.filter((o) => !o.push).map((o) => Math.hypot(o.x - h.pos.x, o.z - h.pos.z) - o.r - 0.88));
        out.push({ face: +face.toFixed(2), thing: +thing.toFixed(1), at: [+h.pos.x.toFixed(1), +h.pos.z.toFixed(1)], x: +x0.toFixed(0), z: +z0.toFixed(0), turn, run, ends: +O.pageEnd(h.pos.x, h.pos.z).toFixed(1), closest: +far.toFixed(2), along: +along.toFixed(1), held: +held.toFixed(1), bumps,
          v: Object.fromEntries([6, 5, 4, 3, 2, 1].map((n) => [n, v[n] ? +(v[n].reduce((p, q) => p + q) / v[n].length).toFixed(1) : null])) });
      }
    }
  }
  return out;
}, process.argv.includes('--all') ? 6 : 24);
for (const turn of [0, 0.6, -0.6, 1.1]) for (const run of [true, false]) {
  const l = r.filter((q) => q.turn === turn && q.run === run);
  if (!l.length) continue;
  const m = (f) => l.map(f).sort((a, b) => a - b)[l.length >> 1];
  console.log(`${run ? 'run ' : 'walk'} ${turn.toString().padStart(4)} rad off straight, ${l.length} times: speed at 6 5 4 3 2 1 m: ${[6, 5, 4, 3, 2, 1].map((n) => { const q = l.map((o) => o.v[n]).filter((o) => o !== null); return q.length ? (q.reduce((a, b) => a + b) / q.length).toFixed(1) : '-'; }).join(' ')} | closest ${Math.min(...l.map((q) => q.closest))} m | along the edge ${m((q) => q.along)} m, least ${Math.min(...l.map((q) => q.along))} | longest standing ${Math.max(...l.map((q) => q.held))} s | bumps ${l.reduce((a, q) => a + q.bumps, 0)}`);
}
const held = r.filter((q) => q.turn && q.held > 3),
  stuck = held.filter((q) => q.face > 0.25 && q.thing > 0.3);
console.log(`stood at the end after a slant: ${held.length} of ${r.filter((q) => q.turn).length}; facing it straight on there: ${held.filter((q) => q.face <= 0.25).length}, at something solid: ${held.filter((q) => q.face > 0.25 && q.thing <= 0.3).length}, stuck for no reason: ${stuck.length}`);
for (const q of held.filter((q) => q.face > 0.25)) console.log(stuck.includes(q) ? 'STUCK' : 'solid', JSON.stringify(q));
console.log('console errors', errors.length, errors.slice(0, 3).join('\n'));
await browser.close();
