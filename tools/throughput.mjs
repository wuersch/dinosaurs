// True cost per frame: renders back to back with a GPU sync, so vsync and clock scaling cannot hide anything.
import { open } from './lib.mjs';
const { browser, page, errors } = await open();
console.log(
  JSON.stringify(
    await page.evaluate(async () => {
      const g = dbg.game,
        gl = g.r.getContext(),
        px = new Uint8Array(4),
        out = {};
      dbg.freeze(true);
      const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t = (n = 90) => {
        for (let i = 0; i < 30; i++) {
          g.step(1 / 60);
          g.render();
          sync();
        }
        const a = [];
        for (let i = 0; i < n; i++) {
          const s = performance.now();
          g.step(1 / 60);
          g.render();
          sync();
          a.push(performance.now() - s);
        }
        a.sort((x, y) => x - y);
        return { p50: +a[n >> 1].toFixed(2), p95: +a[Math.floor(n * 0.95)].toFixed(2) };
      };
      for (const b of ['stage', 'thicket', 'scout']) {
        dbg.jump(b);
        out[b] = t();
      }
      dbg.jump('thicket');
      g.pipe.scale = 0.65;
      g.pipe.resize();
      out.thicket_at_autoscale_floor = t();
      g.pipe.scale = 0.5;
      g.pipe.resize();
      out.thicket_quarter_pixels = t();
      g.pipe.scale = 1;
      g.pipe.resize();
      const sh = g.pipe.shadowScene.children.slice();
      g.pipe.shadowScene.clear();
      out.thicket_no_shadows = t();
      sh.forEach((c) => g.pipe.shadowScene.add(c));
      return out;
    }),
  ),
);
console.log('errors', errors.length);
await browser.close();
