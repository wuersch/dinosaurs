// Quick look at any places, one window, one sheet. usage: spot out "x,z,yaw,neckY,hour;..." [--query=&coloured: more for the address] ; swamp-relative with a leading s: "s0,3,1"
import { open, sheet } from './lib.mjs';
import { SWAMP } from '../src/world/lines.ts';
const [out, list] = process.argv.slice(2),
  { browser, page, errors } = await open({ query: '?skip' + (process.argv.find((a) => a.startsWith('--query='))?.slice(8) ?? '') }),
  cells = [];
await page.evaluate(() => {
  dbg.jump('stage');
});
for (const q of list.split(';')) {
  const rel = q[0] === 's',
    [x, z, yaw = 1.2, ny = 0, hour = 10, secs = 2.5] = (rel ? q.slice(1) : q).split(',').map(Number);
  await page.evaluate(
    ([x, z, yaw, ny, hour, secs]) => {
      const m = dbg.story.swamp;
      m.mute();
      m.man.update = () => {};
      dbg.setTime(hour);
      dbg.teleport(x, z, yaw);
      dbg.force({ moveX: 0, moveY: 0, neckX: 0, neckY: ny, run: false, sneak: false, camX: 0, own: false });
      for (let i = 0; i < secs * 60; i++) {
        dbg.game.step(1 / 60);
        /* what stands before him lifts off the page picture by picture, as in the game */ dbg.game.world.cull(dbg.game.rig.cam, dbg.game.rig.focus);
      }
      dbg.reveal(1);
      dbg.step(1);
      dbg.game.render();
    },
    [x + (rel ? SWAMP.x : 0), z + (rel ? SWAMP.z : 0), yaw, ny, hour, secs],
  );
  cells.push({ png: await page.screenshot(), label: q });
}
await sheet(browser, cells, 2, `captures/${out}.png`, 1900);
console.log('console errors', errors.length, errors.join('\n').slice(0, 2500));
await browser.close();
