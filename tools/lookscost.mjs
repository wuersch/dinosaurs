// What a frame costs in each look, measured as reserve does it: ten pictures back to back, then the GPU is waited for, the looks taking turns. Visible window, nothing else running. usage: lookscost [bog_mere,den_path] [--rounds=14] [--size=1600x900]
import { open } from './lib.mjs';
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d,
  [w, h] = arg('size', '1920x1080').split('x').map(Number), marks = (process.argv[2]?.startsWith('--') ? null : process.argv[2]) ?? 'bog_mere';
const { browser, page, errors } = await open({ w, h, query: '?new&skip' });
console.log('visible', await page.evaluate(() => document.visibilityState), '| canvas', await page.evaluate(() => [dbg.game.canvas.width, dbg.game.canvas.height].join('x')), '| gpu', await page.evaluate(() => { const g = dbg.game.r.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL); }));
for (const m of marks.split(',')) {
  const rows = await page.evaluate(async ([m, rounds]) => {
    const L = ['ink', 'pass', 'strokes'], t = L.map(() => []), g = dbg.game, gl = g.r.getContext(), px = new Uint8Array(4);
    dbg.freeze(true);
    dbg.jump(m);
    const ten = (l) => { g.pipe.look = l === 'ink' ? null : l; /* the change itself is not counted */ g.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const a = performance.now(); for (let i = 0; i < 10; i++) { g.step(1 / 60); g.render(); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - a) / 10; };
    const first = L.map((l) => { const a = performance.now(); ten(l); return performance.now() - a; });
    for (const l of L) ten(l), ten(l);
    for (let r = 0; r < rounds; r++) { for (let i = 0; i < 3; i++) t[(i + r) % 3].push(ten(L[(i + r) % 3])); await new Promise((q) => setTimeout(q)); }
    const at = (a, q) => +a.slice().sort((x, y) => x - y)[Math.floor(a.length * q)].toFixed(1);
    return L.map((l, i) => `${l.padEnd(8)} ${at(t[i], 0.5)} ms, slow tenth ${at(t[i], 0.9)} ms, first ten pictures with shaders ${first[i].toFixed(0)} ms`);
  }, [m, Number(arg('rounds', 14))]);
  console.log(m + '\n  ' + rows.join('\n  '));
}
console.log('console errors', errors.length, errors.join(' ').slice(0, 500));
await browser.close();
