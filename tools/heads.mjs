// Close crops of his face as the player sees it, found from the head position: the test for "never cross" from the real camera. usage: heads <tag>
import { open, sheet, mkdirSync } from './lib.mjs';
const tag = process.argv[2] ?? 'latest',
  { browser, page, errors } = await open(),
  cells = [];
mkdirSync(`captures/${tag}`, { recursive: true });
const V = [];
for (const [n, a] of [
  ['right', 1.57],
  ['front right', 0.8],
  ['front', 0],
  ['front left', -0.8],
  ['left', -1.57],
  ['back left', -2.4],
  ['back', 3.1],
  ['back right', 2.4],
])
  for (const run of [false, true]) V.push([`${n}${run ? ' run' : ' walk'}`, a, run]);
for (const [n, a, run] of V) {
  const at = await page.evaluate(
    ([a, run]) => {
      dbg.jump('stage');
      dbg.teleport(-2.5 * Math.sin(a), -2 * Math.cos(a), a);
      dbg.force({ moveX: Math.sin(a), moveY: -Math.cos(a), run, neckX: 0, neckY: 0, sneak: false, camX: 0 });
      dbg.step(75);
      const g = dbg.game;
      if (g.hero.blinkNow?.() ?? g.hero.time < g.hero.blink + 0.45) dbg.step(30);
      const p = g.hero.headPos.clone().project(g.rig.cam);
      return [(p.x * 0.5 + 0.5) * innerWidth, (0.5 - p.y * 0.5) * innerHeight];
    },
    [a, run],
  );
  cells.push({
    png: await page.screenshot({
      clip: { x: Math.min(1700, Math.max(0, at[0] - 110)), y: Math.max(0, at[1] - 80), width: 220, height: 160 },
    }),
    label: n,
  });
}
await sheet(browser, cells, 4, `captures/${tag}/heads.png`, 1700);
console.log('errors', errors.length);
await browser.close();
