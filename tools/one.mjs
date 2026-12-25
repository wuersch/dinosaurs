// One frame at any spot: one out.png x z yaw '{"moveX":1}' frames
import { open } from './lib.mjs';
const [out, x, z, yaw, act = '{}', n = '60'] = process.argv.slice(2),
  { browser, page, errors } = await open();
await page.evaluate(
  ([x, z, yaw, act, n]) => {
    dbg.jump('stage');
    dbg.teleport(x, z, yaw);
    dbg.force({ moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, ...act });
    for (let i = 0; i < n; i++) dbg.game.step(1 / 60);
    dbg.reveal(1);
    dbg.game.render();
  },
  [+x, +z, +yaw, JSON.parse(act), +n],
);
await page.screenshot({ path: out });
console.log('errors', errors.length);
await browser.close();
