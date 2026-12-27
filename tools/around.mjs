// The mountain is a solid body: he walks against it from every side, with the border of the land switched off, and from inside against every wall.
// Only the mouth and the tunnel may let him through. usage: around [--map: a picture of every walk under captures/run5]
import { open } from './lib.mjs';
const { browser, page, errors } = await open({ query: '?skip', w: 320, h: 180 });
await browser.contexts()[0].route('**/src/world/terrain.ts*', async (r) => {
  const q = await r.fetch(),
    t = await q.text(),
    b = t.replace(/export function edgeAt\(([^)]*)\) \{/, 'export function edgeAt($1) { if (window.noBorder) return -9;');
  if (b === t) throw new Error('edgeAt not found in terrain.ts');
  await r.fulfill({ response: q, body: b });
});
await page.reload();
await page.waitForFunction(() => window.dbg?.game.frames > 2);
const r = await page.evaluate(async () => {
  const K = await import('/src/world/lines.ts'),
    { inside, seg } = await import('/src/world/ground.ts'),
    g = dbg.game,
    h = g.hero;
  dbg.story.noSave();
  dbg.jump('stage');
  dbg.story.caves.stage({ met: true, fed: true, entered: true, open: true, told: true });
  window.noBorder = true;
  /* the walking alone, without drawing or the story */ const walk = (x, z, yaw, secs) => {
      h.teleport(x, z, yaw);
      const p = [[x, z]];
      for (let i = 0; i < secs * 60; i++) {
        dbg.force({
          moveX: Math.sin(yaw),
          moveY: -Math.cos(yaw),
          neckX: 0,
          neckY: 0,
          run: false,
          sneak: false,
          camX: 0,
          own: false,
        });
        g.step(1 / 60);
        if (i % 6 === 5) p.push([h.pos.x, h.pos.z]);
      }
      return p;
    },
    M = K.MOUNTAIN,
    deep = ([x, z]) => -inside(x, z, M),
    /* at which hole he crossed the foot, null if anywhere else */ hole = (p) => {
      for (let i = 1; i < p.length; i++)
        if (deep(p[i]) > 0 !== deep(p[i - 1]) > 0)
          return K.GATES.findIndex((q) => Math.hypot(p[i][0] - q.x, p[i][1] - q.z) < q.w);
      return -1;
    },
    out = { outside: 0, blocked: 0, holes: [0, 0], bad: [], inside: 0, kept: 0, left: [0, 0], close: 9, far: 0, t: 0 },
    t0 = performance.now(),
    walks = [];
  /* from outside: every 1.6 m along the foot, straight at it and slanting to both sides */ M.forEach((a, k) => {
    const b = M[(k + 1) % M.length],
      L = Math.hypot(b.x - a.x, b.z - a.z),
      n = Math.ceil(L / 1.6);
    for (let i = 0; i < n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n,
        z = a.z + ((b.z - a.z) * i) / n;
      let nx = -(b.z - a.z) / L,
        nz = (b.x - a.x) / L;
      if (deep([x + nx, z + nz]) < 0) [nx, nz] = [-nx, -nz];
      const yaw = Math.atan2(nx, nz);
      let d = 3.5;
      while (d < 7 && h.obstacles.some((o) => Math.hypot(o.x - x + nx * d, o.z - z + nz * d) < o.r + 0.9)) d += 0.5;
      for (const turn of [-0.6, 0, 0.6]) {
        const p = walk(x - nx * d, z - nz * d, yaw + turn, 5),
          e = p[p.length - 1],
          q = hole(p);
        walks.push(p);
        out.outside++;
        const m = Math.max(...p.map(deep));
        if (m > 0.6 && q < 0)
          out.bad.push(['in', +x.toFixed(1), +z.toFixed(1), turn, e.map((v) => +v.toFixed(1)), +m.toFixed(2)]);
        else if (q >= 0) out.holes[q]++;
        else out.blocked++;
        if (q < 0) out.close = Math.min(out.close, -m);
      }
    }
  });
  /* from inside: from six places in the hall and the tunnel in 24 directions */ for (const [x, z] of [
    [10, -98],
    [16, -99],
    [24, -100],
    [31, -98],
    [38, -98],
    [44, -98],
  ])
    for (let i = 0; i < 24; i++) {
      const p = walk(x, z, (i / 24) * Math.PI * 2, 12),
        q = hole(p),
        e = p[p.length - 1];
      walks.push(p);
      out.inside++;
      if (deep(e) > -0.6) out.kept++;
      else if (q >= 0) out.left[q]++;
      else out.bad.push(['out', x, z, i, e.map((v) => +v.toFixed(1))]);
    }
  out.t = Math.round((performance.now() - t0) / 1000);
  return {
    ...out,
    walks: walks.map((p) => p.filter((_, i) => i % 3 === 0 || i === p.length - 1)),
    M,
    GATES: K.GATES,
    body: h.obstacles.filter((o) => inside(o.x, o.z, M) < 6 && o.big).map((o) => [o.x, o.z, o.r]),
  };
});
console.log(
  `from outside: ${r.outside} walks, ${r.blocked} stopped, ${r.holes[0]} in at the mouth, ${r.holes[1]} in at the tunnel`,
);
console.log(`from inside: ${r.inside} walks, ${r.kept} stayed in, ${r.left[0]} out at the mouth, ${r.left[1]} out at the tunnel`);
for (const b of r.bad) console.log('BAD ', JSON.stringify(b));
if (process.argv.includes('--map')) {
  const l = (p) => p.map(([x, z]) => `${x.toFixed(2)},${z.toFixed(2)}`).join(' ');
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.setContent(
    `<body style="margin:0;background:#fff"><svg width="1500" height="900" viewBox="-32 -126 100 60"><polygon points="${l(r.M.map((p) => [p.x, p.z]))}" fill="#e8e0d0" stroke="#333" stroke-width=".15"/>${r.body.map(([x, z, q]) => `<circle cx="${x}" cy="${z}" r="${q}" fill="#999" opacity=".6"/>`).join('')}${r.walks.map((p, i) => `<polyline points="${l(p)}" fill="none" stroke="${i < r.outside ? '#0a58ca' : '#c2410c'}" stroke-width=".1" opacity=".7"/>`).join('')}</svg>`,
  );
  await page.screenshot({ path: 'captures/run5/around.png' });
}
console.log(
  r.bad.length ? `${r.bad.length} ways through the rock` : 'solid all round',
  '| seconds',
  r.t,
  '| console errors',
  errors.length,
  errors.join('\n').slice(0, 600),
);
await browser.close();
process.exit(r.bad.length ? 1 : 0);
