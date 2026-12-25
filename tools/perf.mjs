// Headed browser, real GPU. Frame intervals while running about, GPU timer queries, draw calls, triangles, memory, plus a fast-forwarded 30 minute soak.
import { open } from './lib.mjs';
const { browser, page, errors } = await open();
await page.mouse.move(960, 400);
await page.waitForTimeout(800);
const AT = process.argv
  .find((a) => a.startsWith('--at='))
  ?.slice(5)
  .split(',')
  .map(Number);
if (AT) {
  await page.evaluate(([x, z]) => {
    dbg.reveal(1);
    dbg.teleport(x, z, 1.2);
  }, AT);
  await page.waitForTimeout(600);
} /* --at=x,z: frames only, no soak */
const run = async (label, keys) => {
  for (const k of keys) await page.keyboard.down(k);
  const r = await page.evaluate(
    () =>
      new Promise((ok) => {
        const g = dbg.game,
          gl = g.r.getContext(),
          ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'),
          F = [],
          C = [],
          G = [],
          open = [];
        const orig = g.render.bind(g),
          st = g.step.bind(g);
        let cpu = 0;
        g.step = (d) => {
          const t = performance.now();
          st(d);
          cpu += performance.now() - t;
        };
        g.render = () => {
          const q = gl.createQuery();
          gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
          const t = performance.now();
          orig();
          cpu += performance.now() - t;
          gl.endQuery(ext.TIME_ELAPSED_EXT);
          open.push(q);
          C.push(cpu);
          cpu = 0;
          while (open.length && gl.getQueryParameter(open[0], gl.QUERY_RESULT_AVAILABLE)) {
            const o = open.shift();
            G.push(gl.getQueryParameter(o, gl.QUERY_RESULT) / 1e6);
            gl.deleteQuery(o);
          }
        };
        g.onFrame = (ms) => {
          F.push(ms);
          if (F.length >= 420) {
            g.onFrame = undefined;
            g.render = orig;
            g.step = st;
            const p = (a, q) =>
              +a
                .slice()
                .sort((x, y) => x - y)
                [Math.min(a.length - 1, Math.floor(a.length * q))].toFixed(2);
            ok({
              frame: { p50: p(F, 0.5), p95: p(F, 0.95), p99: p(F, 0.99), max: p(F, 1) },
              over20ms: F.filter((x) => x > 20).length,
              cpu: { p50: p(C, 0.5), p95: p(C, 0.95) },
              gpu: { p50: p(G, 0.5), p95: p(G, 0.95), n: G.length },
            });
          }
        };
      }),
  );
  for (const k of keys) await page.keyboard.up(k);
  console.log(label, JSON.stringify(r));
};
await run('idle ', []);
await run('run R', ['d', 'Shift']);
await run('run L', ['a', 'Shift']);
const r = await page.evaluate(() => {
  const r = dbg.report(),
    g = dbg.game.r;
  return {
    firstFrameMs: Math.round(r.firstFrame),
    drawCalls: r.calls,
    triangles: r.tris,
    renderScale: r.renderScale,
    buffer: [g.domElement.width, g.domElement.height],
  };
});
console.log(JSON.stringify(r));
if (AT) {
  console.log('console errors:', errors.length);
  await browser.close();
  process.exit(0);
}
console.log(
  'soak ',
  JSON.stringify(
    await page.evaluate(async () => {
      const g = dbg.game;
      dbg.freeze(true);
      const h = () => {
          gc();
          return +(performance.memory.usedJSHeapSize / 1e6).toFixed(1);
        },
        m = () => [g.r.info.memory.geometries, g.r.info.memory.textures, g.r.info.programs.length];
      g.render();
      const out = { heapMB: [h()], gpuObjects: [m()], stepMs: [] };
      for (let q = 0; q < 6; q++) {
        const t = performance.now();
        for (let i = 0; i < 9000; i++) {
          if (i % 90 === 0)
            dbg.force({
              moveX: Math.sin(i * 1.7 + q),
              moveY: Math.cos(i * 2.3),
              run: i % 180 === 0,
              sneak: i % 270 === 0,
              neckY: Math.sin(i),
              neckX: Math.cos(i),
              camX: 0,
            });
          g.step(1 / 30);
          if (i % 300 === 0) g.render();
        }
        out.stepMs.push(+((performance.now() - t) / 9000).toFixed(3));
        out.heapMB.push(h());
        await new Promise((r) => setTimeout(r));
      }
      out.gpuObjects.push(m());
      out.simulatedMinutes = (6 * 9000) / 30 / 60;
      return out;
    }),
  ),
);
console.log('console errors:', errors.length, errors.join('\n').slice(0, 800));
await browser.close();
