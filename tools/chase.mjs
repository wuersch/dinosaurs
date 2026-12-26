// A sequence for reviewers: seen, shouted at, chased, out of sight, searched for. usage: chase <out.png>
import { player } from './bot.mjs';
import { sheet, SNEAK } from './lib.mjs';
import { CAMP } from '../src/world/lines.ts';
const b = await player('?new&skip', { w: 1920, h: 1080 }),
  C = (x, z) => [CAMP.x + x, CAMP.z + z],
  cells = [];
await b.page.evaluate(
  ([x, z]) => {
    dbg.reveal(1);
    dbg.trial(x, z);
    const s = dbg.story;
    s.S.learn = ['move', 'neck', 'act', 'sneak', 'run', 'eat'];
    s.walked = 9;
  },
  C(-14.5, 6.5),
);
let on = true;
const t0 = Date.now(),
  film = (async () => {
    while (on) {
      const s = await b.see();
      const m = s.s.men
        .filter((q) => !['routine', 'greet'].includes(q.mode))
        .map((q) => `${q.id} ${q.mode}`)
        .join(', ');
      cells.push({
        png: await b.page.screenshot(),
        label: `${((Date.now() - t0) / 1000).toFixed(1)} s  ${m || 'nobody has noticed'}`,
      });
      await b.wait(1100);
    }
  })();
const run = { run: true, max: 5, near: 1.2 };
await b.goto(...C(-3.6, 3.4), { max: 12, until: (s) => s.s.men.some((m) => m.mode === 'alarm') });
for (const p of [C(-7.6, 1), C(-13.4, -2.2), C(-12.6, -7.2), C(-6.4, -10.6)]) await b.goto(...p, run);
await b.key(SNEAK, true);
await b.neck(0, -0.8);
await b.wait(9000);
on = false;
await film;
const n = cells.length,
  pick = Array.from({ length: Math.min(12, n) }, (_, i) => cells[Math.round((i * (n - 1)) / (Math.min(12, n) - 1))]);
await sheet(b.browser, pick, 3, process.argv[2], 2100);
console.log(n, 'frames, caught', (await b.see().catch(() => ({ s: {} }))).s.caught);
await b.browser.close();
