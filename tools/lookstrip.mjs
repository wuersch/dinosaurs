// He walks and the camera goes with him, as two strips: whole pictures, and a piece at full size with fewer steps in between. usage: lookstrip <out> [--look=strokes] [--hour=19]
import { mkdirSync, writeFileSync } from 'node:fs';
import { open, sheet } from './lib.mjs';
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d, out = process.argv[2] ?? 'walk', look = arg('look', 'strokes');
const { browser, page, errors } = await open({ w: 1600, h: 900, query: '?new&skip', steady: true });
mkdirSync('captures/looks', { recursive: true });
for (const [name, every, n, clip, cols] of [['wide', 10, 9, undefined, 3], ['close', 2, 9, { x: 520, y: 330, width: 630, height: 420 }, 3]]) {
  await page.evaluate(([look, hour]) => { dbg.look(look === 'ink' ? null : look); dbg.jump('den_path'); dbg.setTime(hour); dbg.force({ moveX: 0.55, moveY: 0.75, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, own: false }); dbg.step(20); }, [look, Number(arg('hour', 19))]);
  const cells = [], seen = [];
  for (let i = 0; i < n; i++) {
    seen.push(await page.evaluate((k) => { dbg.step(k); const c = dbg.game.rig.cam.position; return [c.x, c.z]; }, every));
    cells.push({ png: await page.screenshot({ clip }), label: `${name} ${i}, +${((i * every) / 60).toFixed(2)} s` });
    if (name === 'wide' && i === 4) writeFileSync(`captures/looks/${out}_one.png`, cells[i].png);
  }
  console.log(name, 'camera went', Math.hypot(seen.at(-1)[0] - seen[0][0], seen.at(-1)[1] - seen[0][1]).toFixed(2), 'm');
  await sheet(browser, cells, cols, `captures/looks/${out}_${name}.png`, 1900);
}
console.log('console errors', errors.length, errors.join(' ').slice(0, 500));
await browser.close();
