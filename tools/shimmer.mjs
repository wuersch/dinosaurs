// How much does the far line work boil while the camera creeps? Mean second difference of luminance over 14 frames: smooth motion scores low, popping scores high.
import { open } from './lib.mjs';
const { browser, page, errors } = await open();
for (const m of process.argv[2]?.split(',') ?? ['0', '1'])
  console.log(
    'paper grain',
    m,
    await page.evaluate((m) => {
      dbg.jump('stage');
      dbg.grain(+m);
      const g = dbg.game,
        gl = g.r.getContext(),
        W = gl.drawingBufferWidth,
        H = gl.drawingBufferHeight,
        h = Math.floor(H * 0.3),
        y0 = Math.floor(H * 0.62),
        F = [];
      g.rig.locked = true;
      for (let i = 0; i < 14; i++) {
        g.rig.cam.position.x += 0.012;
        g.rig.focus.x += 0.012;
        g.render();
        const b = new Uint8Array(W * h * 4);
        gl.readPixels(0, y0, W, h, gl.RGBA, gl.UNSIGNED_BYTE, b);
        F.push(b);
      }
      let s = 0,
        pop = 0,
        n = 0;
      for (let f = 1; f < 13; f++)
        for (let i = 1; i < W * h * 4; i += 28) {
          const d = Math.abs(F[f - 1][i] - 2 * F[f][i] + F[f + 1][i]);
          s += d;
          if (d > 60) pop++;
          n++;
        }
      return { meanFlicker: +(s / n).toFixed(2), popPercent: +((100 * pop) / n).toFixed(2) };
    }, m),
  );
console.log('errors', errors.length);
await browser.close();
