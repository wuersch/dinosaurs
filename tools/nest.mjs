// The nest and its surroundings as one sheet: the opening as it is found and painted, the start of the trail without him in the way, and from above. usage: nest <out>
import { open, sheet } from './lib.mjs';
const out = process.argv[2] ?? 'nest',
  { browser, page, errors } = await open({ query: '?skip' }),
  cells = [];
for (const n of ['first_look', 'stage']) {
  await page.evaluate((n) => dbg.jump(n), n);
  cells.push({ png: await page.screenshot(), label: n });
}
for (const [label, x, z, from] of [
  ['the start of the trail, he stands aside', -5.2, 1.4, [0.5, 8.6, 16.5, 1.6, 0.5, -13]],
  ['from above', 0, 0.5, [0, 34, 20, 0, 0, -3]],
]) {
  await page.evaluate(
    ([x, z, c]) => {
      dbg.jump('stage');
      dbg.teleport(x, z, 1.25);
      for (let i = 0; i < 60; i++) dbg.game.step(1 / 60);
      dbg.reveal(1);
      const { rig } = dbg.game;
      rig.locked = true;
      rig.cam.position.set(c[0], c[1], c[2]);
      rig.cam.lookAt(c[3], c[4], c[5]);
      rig.focus.set(c[3], c[4], c[5]);
      dbg.game.render();
    },
    [x, z, from],
  );
  cells.push({ png: await page.screenshot(), label });
}
await sheet(browser, cells, 2, `captures/${out}.png`, 1900);
console.log('console errors', errors.length, errors.join('\n').slice(0, 1500));
await browser.close();
