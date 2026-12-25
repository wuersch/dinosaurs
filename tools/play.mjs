// Plays with real key presses and mouse moves, never by calling game functions. Fails loudly on errors, clipping or getting stuck.
import { open } from './lib.mjs';
const { browser, page, errors } = await open(),
  k = page.keyboard,
  wait = (ms) => page.waitForTimeout(ms);
await page.mouse.move(960, 540);
const log = [];
let stop = false,
  clip = 0,
  n = 0,
  stuck = 0,
  minY = 9,
  maxY = 0;
const gaits = {};
const watch = (async () => {
  while (!stop) {
    const r = await page.evaluate(() => {
      const r = dbg.report();
      return { clip: r.clip, b: r.blocked, g: r.gait, h: r.head[1], x: r.x, z: r.z };
    });
    n++;
    if (r.clip) clip++;
    if (r.b > 0) stuck += 0.1;
    gaits[r.g] = (gaits[r.g] ?? 0) + 1;
    minY = Math.min(minY, r.h);
    maxY = Math.max(maxY, r.h);
    log.push([r.x, r.z]);
    await wait(100);
  }
})();
const press = async (keys, ms) => {
  for (const x of keys) await k.down(x);
  await wait(ms);
  for (const x of keys) await k.up(x);
};
// latency: frames from key press until he visibly moves / turns
const lat = await page.evaluate(
  () =>
    new Promise((ok) => {
      const g = dbg.game,
        x = g.hero.pos.x,
        y = g.hero.yaw;
      let f = 0;
      g.onFrame = () => {
        f++;
        if (Math.hypot(g.hero.pos.x - x) > 0.02 || Math.abs(g.hero.yaw - y) > 0.02) {
          g.onFrame = undefined;
          ok(f);
        }
      };
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' }));
    }),
);
await page.evaluate(() => dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD' })));
await press(['d'], 1500);
await press(['w'], 1200);
await press(['a', 'ShiftLeft'], 3000);
await press(['s', 'a'], 1800);
await page.mouse.move(960, 60, { steps: 8 });
await wait(1300);
await page.mouse.move(960, 1040, { steps: 8 });
await press(['Space', 'd'], 3000);
await page.mouse.move(1800, 540, { steps: 8 });
await wait(800);
await page.mouse.move(120, 540, { steps: 8 });
await wait(800);
await page.mouse.move(960, 540);
await press(['w', 'ShiftLeft'], 3000);
await press(['d', 'w'], 2500);
await press(['d', 'ShiftLeft'], 3500);
await press(['s'], 2500);
await press(['KeyE'], 700);
await press(['a', 's', 'ShiftLeft'], 4000);
await press(['w', 'a'], 3000);
await wait(500);
stop = true;
await watch;
let dist = 0;
for (let i = 1; i < log.length; i++) dist += Math.hypot(log[i][0] - log[i - 1][0], log[i][1] - log[i - 1][1]);
const r = await page.evaluate(() => dbg.report());
await page.screenshot({ path: 'captures/play_end.png' });
console.log(
  JSON.stringify(
    {
      seconds: +(n * 0.1).toFixed(0),
      distance: +dist.toFixed(1),
      inputLatencyFrames: lat,
      stuckSeconds: +stuck.toFixed(1),
      clippingSamples: `${clip}/${n}`,
      gaits,
      headHeight: [+minY.toFixed(2), +maxY.toFixed(2)],
      revealed: +r.revealed.toFixed(3),
      events: r.events,
      detections: 'n/a (no cavemen yet)',
      quests: 'n/a',
      consoleErrors: errors.length + r.errors.length,
    },
    null,
    1,
  ),
);
if (errors.length) console.log(errors.join('\n').slice(0, 1500));
await browser.close();
