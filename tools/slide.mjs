// Trap check: is the paper stuck to the screen? Moves the camera a known distance over bare paper and finds how far the grain really moved.
import { open } from './lib.mjs';
const { browser, page, errors } = await open();
console.log(
  JSON.stringify(
    await page.evaluate(() => {
      dbg.jump('stage');
      dbg.reveal(0);
      const g = dbg.game,
        gl = g.r.getContext(),
        W = 260,
        H = 60,
        R = 56,
        out = [];
      g.pipe.scene.children.forEach((c) => {
        if (c.renderOrder !== 5) c.visible = false;
      });
      g.pipe.shadowScene.clear();
      g.pipe.heroShadow.clear();
      g.rig.locked = true;
      const x0 = Math.floor(gl.drawingBufferWidth * 0.3),
        y0 = Math.floor(gl.drawingBufferHeight * 0.4),
        grab = () => {
          const b = new Uint8Array((W + 2 * R) * H * 4);
          g.render();
          gl.readPixels(x0 - R, y0, W + 2 * R, H, gl.RGBA, gl.UNSIGNED_BYTE, b);
          return b;
        };
      for (const dx of [0.05, 0.15, 0.3]) {
        const a = grab(),
          c = g.rig.cam,
          d = c.position.distanceTo(g.rig.focus),
          px = (gl.drawingBufferHeight / (2 * Math.tan((c.fov * Math.PI) / 360)) / d) * dx;
        c.position.x += dx;
        g.rig.focus.x += dx;
        const b = grab();
        let best = 1e18,
          at = 0;
        for (let s = -R; s <= R; s++) {
          let e = 0;
          for (let y = 0; y < H; y++)
            for (let x = 0; x < W; x += 2) {
              const i = (y * (W + 2 * R) + x + R) * 4,
                j = (y * (W + 2 * R) + x + R + s) * 4;
              e += (b[i] - a[j]) ** 2;
            }
          if (e < best) {
            best = e;
            at = s;
          }
        }
        out.push({ groundMovedPx: +px.toFixed(1), paperMovedPx: at });
      }
      return out;
    }),
  ),
);
console.log('errors', errors.length);
await browser.close();
