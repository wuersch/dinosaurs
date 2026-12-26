// The places the user photographed on 2026-12-26 (captures/playtest3), as they are now, one picture each; `pics` puts them beside the user's. usage: places <out> [--only=2,9]
import { open, mkdirSync } from './lib.mjs';
import { RUG } from '../src/world/lines.ts';
const out = process.argv[2] ?? 'places',
  only = process.argv
    .find((a) => a.startsWith('--only='))
    ?.slice(7)
    .split(','),
  { browser, page, errors } = await open({ query: '?skip' }),
  den = 'const c=dbg.story.caves;',
  mouth = (id) => `const l=dbg.story.loot.find(q=>q.spot.id==='${id}');l.at='mouth';dbg.story.carry=l;`,
  wig = "dbg.story.S.jungle.hat='worn';",
  frog =
    "dbg.story.S.jungle.frog=true;dbg.story.loot.find(q=>q.spot.id==='frog3').at='ground';dbg.game.session.regions[0].settle();",
  P = [
    /* number, x, z, yaw, neck, hour, what is staged, seconds after it */ [2, -13, 7.6, -1.4, 0, 10, '', 1],
    [3, RUG.x + 2.4, RUG.z + 2.3, -1.4, 0, 10, "dbg.story.S.jungle.given=['fruit'];" + mouth('melon'), 1],
    [4, -4.6, -8.4, 2.7, 0, 10, '', 1],
    [5, -12.2, -21.4, 2.9, 0, 21, wig + frog, 3],
    [6, -9.4, -20.6, 1.4, -0.7, 21, wig + frog, 3],
    [7, -12.6, -18.6, 3.0, 0.5, 15, 'dbg.game.session.regions[0].settle()', 1],
    [8, -20, 9, 0.4, 0, 10, wig + mouth('loaf'), 1],
    [9, RUG.x + 2.6, RUG.z + 2.7, 2.6, 0.4, 10, wig, 1],
    [10, -20, 9, -0.4, 0.2, 10, wig + mouth('loaf'), 1],
    [11, 16.4, -75, 2.9, 0.3, 10, wig, 1],
    [13, 17.6, -81.6, 1.5, 0.2, 10, wig, 1],
    [14, -45.6, -21.4, 0.5, 0, 17, wig, 1],
    [15, -44.6, -25.4, -1.0, -0.8, 17, wig + mouth('loaf'), 1],
    [16, 17.4, -101.4, -1.5708, 0, 10, wig + den + 'c.stage({fed:true})', 1],
    [17, 31.4, -99, 1.4, 0, 10, wig + den + 'c.stage({fed:true})', 1],
    [18, 22.6, -100.4, -1.4, 0, 10, wig + den + 'c.stage({fed:true,poses:3,told:true})', 6],
    [19, 32, -98.6, 1.5, 0, 10, wig + den + 'c.stage({fed:true,poses:3,told:true})', 5],
    [20, 24, -77, 0.2, 0, 17, wig, 1],
    [21, 44, -23.6, 1.3, 0, 21, wig + 'dbg.story.swamp.singT=0', 0.75],
    [22, 61, -98.6, 1.2, 0.3, 10, wig + den + "c.stage({fed:true,poses:3,told:true,open:true});c.S.bowl='egg'", 2],
    [23, 62.6, -93.4, 2.3, 0, 10, den + "c.stage({fed:true,poses:3,told:true,open:true});c.S.bowl='hatched'", 2],
  ];
mkdirSync(`captures/${out}`, { recursive: true });
for (const [n, x, z, yaw, ny, hour, js, secs] of P) {
  if (only && !only.includes('' + n)) continue;
  await page.evaluate(
    ([x, z, yaw, ny, hour, js, secs]) => {
      dbg.jump('stage');
      const s = dbg.story;
      s.swamp.mute();
      s.S.jungle.hat = 'none';
      s.S.jungle.frog = false;
      s.S.jungle.given = [];
      for (const l of s.loot) if (l.at !== 'gone') l.at = 'place';
      s.carry = null;
      dbg.setTime(hour);
      dbg.teleport(x, z, yaw);
      dbg.step(80);
      new Function(js)();
      Object.assign(dbg.game.override, { neckY: ny });
      dbg.step(Math.round(secs * 60) + (secs < 1 ? 0 : 60));
      dbg.game.render();
    },
    [x, z, yaw, ny, hour, js, secs],
  );
  await page.screenshot({ path: `captures/${out}/${n}.jpg`, type: 'jpeg', quality: 85 });
}
console.log('errors', errors.length, errors.slice(0, 3).join('\n'));
await browser.close();
