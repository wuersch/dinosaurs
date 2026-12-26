// Measures the three shadows the old man waits for, from where one stands for them, and writes src/game/poses.json. Run it again whenever the fire, the wall or those places move. usage: poses
import { writeFileSync } from 'node:fs';
import { open } from './lib.mjs';
const { browser, page, errors } = await open({ query: '?skip' }),
  AT = [
    [17.4, -101.4, -1, 0],
    [20.0, -101.6, 1, 0.6],
    [23.0, -101.8, 1, -0.85],
  ];
await page.evaluate(() => dbg.jump('den_hall'));
const out = [];
for (const q of AT)
  out.push(
    await page.evaluate(([x, z, way, ny]) => {
      dbg.teleport(x, z, (way * Math.PI) / 2);
      dbg.force({ moveX: 0, moveY: 0, neckX: 0, neckY: ny, run: false, sneak: false, camX: 0, own: false });
      for (let i = 0; i < 240; i++) dbg.game.step(1 / 60);
      return dbg.story.caves.outline().map((d) => d.map((v) => +v.toFixed(2)));
    }, q),
  );
writeFileSync('src/game/poses.json', JSON.stringify(out) + '\n');
for (const p of out) console.log('x', Math.min(...p.map((d) => d[0])), 'to', Math.max(...p.map((d) => d[0])), 'head', p[6]);
console.log('errors', errors.length);
await browser.close();
