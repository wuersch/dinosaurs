// The big ones as the player sees them, cut out and enlarged: awake, asleep, singing, glad. usage: models <tag> [--only=anky|croc|shell]
import { open, sheet, mkdirSync } from './lib.mjs';
import { BOWL } from '../src/world/lines.ts';
const tag = process.argv[2] ?? 'models',
  only = process.argv.find((a) => a.startsWith('--only='))?.slice(7),
  { browser, page, errors } = await open({ query: '?skip' }),
  cells = [];
mkdirSync('captures', { recursive: true });
const V = [
  /* name, what, where he stands, what to look at, how it is staged */ [
    'anky awake',
    'anky',
    [31.2, -98.6, 1.5],
    [37, 1.1, -97.6],
    'c.stage({fed:true})',
  ],
  ['anky awake, from the side', 'anky', [35.6, -102.2, 0.6], [37, 1.1, -97.6], 'c.stage({fed:true})'],
  ['anky shuffles', 'anky', [31.2, -98.6, 1.5], [36, 1.1, -99.4], 'c.stage({fed:true,poses:3,told:true,open:true});c.plug.k=0.4'],
  ['anky asleep', 'anky', [30, -100.4, 1.5], [33.4, 1, -103], 'c.stage({fed:true,poses:3,told:true,open:true})'],
  ['croc worried', 'croc', [43.6, -23.6, 1.3], [47.8, 1.1, -26.2], ''],
  ['croc sings', 'croc', [43.6, -23.6, 1.3], [47.8, 1.1, -26.2], 'm.singT=0'],
  ['croc glad', 'croc', [43.6, -23.6, 1.3], [47.8, 1.1, -26.2], 'm.joy=9'],
  ['croc from the water', 'croc', [51.6, -18.6, -2.6], [47.8, 1.1, -26.2], ''],
  [
    'shell',
    'shell',
    [62.4, -93.2, 2.3],
    [BOWL.x, 0.5, BOWL.z],
    "c.stage({fed:true,poses:3,told:true,open:true});c.S.bowl='hatched'",
  ],
];
for (const [n, k, at, to, js] of V) {
  if (only && only !== k) continue;
  const q = await page.evaluate(
    ([k, at, to, js]) => {
      dbg.jump('stage');
      const m = dbg.story.swamp,
        c = dbg.story.caves;
      m.mute();
      m.man.update = () => {};
      dbg.setTime(11);
      dbg.teleport(...at);
      dbg.force({
        moveX: 0,
        moveY: 0,
        neckX: 0,
        neckY: 0,
        run: false,
        sneak: false,
        camX: 0,
        own: false,
      });
      dbg.step(140);
      new Function('m', 'c', js)(m, c);
      dbg.step(js.includes('singT') ? 42 : js.includes('k=0.4') ? 10 : 150);
      const P = dbg.game.hero.pos.clone();
      P.set(to[0], P.y + to[1], to[2]).project(dbg.game.rig.cam);
      return [(P.x * 0.5 + 0.5) * innerWidth, (0.5 - P.y * 0.5) * innerHeight];
    },
    [k, at, to, js],
  );
  const w = k === 'shell' ? 400 : 800,
    h = w * 0.625;
  cells.push({
    png: await page.screenshot({
      clip: {
        x: Math.max(0, Math.min(1920 - w, q[0] - w / 2)),
        y: Math.max(0, Math.min(1080 - h, q[1] - h / 2)),
        width: w,
        height: h,
      },
    }),
    label: n,
  });
}
await sheet(browser, cells, 2, `captures/${tag}.png`, 1800);
console.log('errors', errors.length, errors.slice(0, 3).join('\n'));
await browser.close();
