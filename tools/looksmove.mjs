// Do the strokes go with the world, and do they hold still? The camera steps aside in still time. "goes with": small patches are found again in the next picture; how far they went against how far that place of the world went. "flicker": second difference of brightness over 12 pictures, as in shimmer.mjs. usage: looksmove bog_mere,den_path
import { open } from './lib.mjs';
import { SWAMP } from '../src/world/lines.ts';
const { browser, page, errors } = await open({ w: 1600, h: 900, query: '?new&skip', steady: true });
for (const m of (process.argv[2] ?? 'bog_mere,den_path').split(',')) {
  await page.evaluate((m) => dbg.jump(m), m);
  for (const l of ['ink', 'pass', 'strokes'])
    console.log(m.padEnd(9), l.padEnd(8), JSON.stringify(await page.evaluate(async ([l, plane]) => {
      const g = dbg.game, gl = g.r.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, cam = g.rig.cam, unit = H / (2 * Math.tan((cam.fov * Math.PI) / 360));
      dbg.look(l === 'ink' ? null : l);
      const at0 = cam.position.clone(), fo = g.rig.focus.clone(), right = cam.position.clone().setFromMatrixColumn(cam.matrixWorld, 0);
      g.rig.locked = true;
      const shot = (d) => { cam.position.copy(at0).addScaledVector(right, d); g.rig.focus.copy(fo).addScaledVector(right, d); g.render(); const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); const y = new Float32Array(W * H); for (let i = 0; i < W * H; i++) y[i] = 0.3 * b[i * 4] + 0.6 * b[i * 4 + 1] + 0.1 * b[i * 4 + 2]; return y; };
      const A = shot(0), depth = new Float32Array(4), D = 0.09, B = shot(D), R = 14, err = [], stuck = [];
      /* how far a patch's own place of the world goes on the screen: by its distance, taken from where the ray meets the ground at his height */
      const inv = cam.projectionMatrixInverse, V = cam.position.clone();
      for (let j = 1; j < 9; j++) for (let i = 1; i < 15; i++) {
        const cx = Math.round((i / 15) * W), cy = Math.round((j / 13) * H); V.set((cx / W) * 2 - 1, (cy / H) * 2 - 1, 0.5).applyMatrix4(inv); const dir = V.clone().normalize(), w = dir.clone().transformDirection(cam.matrixWorld), t = ((plane ?? g.hero.pos.y) - at0.y) / w.y; if (t < 0 || t > 60) continue; const want = (-D * unit) / (-dir.z * t);
        let best = 1e18, at = 0; for (let s = -30; s <= 8; s++) { let e = 0; for (let y = -R; y <= R; y += 2) for (let x = -R; x <= R; x += 1) { const q = A[(cy + y) * W + cx + x] - B[(cy + y) * W + cx + x + s]; e += q * q; } if (e < best) { best = e; at = s; } }
        err.push(Math.abs(at - want)); stuck.push(Math.abs(at) < 1.5 ? 1 : 0); }
      err.sort((a, b) => a - b);
      let F = [], s = 0, pop = 0, n = 0; for (let f = 0; f < 12; f++) { F.push(shot(f * 0.012)); if (F.length < 3) continue; const [a, b, c] = F; for (let i = 0; i < a.length; i += 7) { const d = Math.abs(a[i] - 2 * b[i] + c[i]); s += d; if (d > 60) pop++; n++; } F.shift(); }
      cam.position.copy(at0); g.rig.focus.copy(fo); g.rig.locked = false;
      return { patches: err.length, 'off, px (median)': +err[err.length >> 1].toFixed(1), 'within 2 px': Math.round((100 * err.filter((e) => e < 2).length) / err.length) + '%', 'stuck to the screen': Math.round((100 * stuck.reduce((a, b) => a + b, 0)) / stuck.length) + '%', flicker: +(s / n).toFixed(2), 'pops %': +((100 * pop) / n).toFixed(2) };
    }, [l, m.startsWith('bog') ? SWAMP.level : null])));
}
console.log('console errors', errors.length, errors.join(' ').slice(0, 800));
await browser.close();
