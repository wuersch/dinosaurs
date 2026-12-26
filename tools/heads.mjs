// Close crops of his face as the player sees it, found from the head position: the test for "never cross" from the real camera. usage: heads <tag> [--wig]
import { open, sheet, mkdirSync } from './lib.mjs';
const wig = process.argv.includes('--wig'),
  tag = process.argv[2] ?? 'latest',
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
  for (const run of [false, true]) {
    if (!wig) V.push([`${n}${run ? ' run' : ' walk'}`, a, run, 0, false]);
    else
      for (const ny of [0, run ? 1 : -1])
        V.push([`${n}${run ? ' bread' : ''} ${['down', 'level', 'up'][ny + 1]}`, a, false, ny, run]);
  }
for (const [n, a, run, ny, bread] of V) {
  const at = await page.evaluate(
    ([a, run, ny, bread, wig]) => {
      dbg.jump('stage');
      if (wig) {
        const s = dbg.story;
        s.S.jungle.hat = 'worn';
        const l = s.loot.find((q) => q.spot.id === 'loaf');
        if (bread) {
          l.at = 'mouth';
          s.carry = l;
        }
      }
      dbg.teleport(-2.5 * Math.sin(a), -2 * Math.cos(a), a);
      dbg.force({ moveX: Math.sin(a), moveY: -Math.cos(a), run, neckX: 0, neckY: ny, sneak: false, camX: 0 });
      dbg.step(75);
      const g = dbg.game;
      if (g.hero.blinkNow?.() ?? g.hero.time < g.hero.blink + 0.45) dbg.step(30);
      const p = g.hero.headPos.clone().project(g.rig.cam);
      return [(p.x * 0.5 + 0.5) * innerWidth, (0.5 - p.y * 0.5) * innerHeight];
    },
    [a, run, ny, bread, wig],
  );
  cells.push({
    png: await page.screenshot({
      clip: { x: Math.min(1700, Math.max(0, at[0] - 110)), y: Math.max(0, Math.min(920, at[1] - 80)), width: 220, height: 160 },
    }),
    label: n,
  });
}
await sheet(browser, cells, wig ? 8 : 4, `captures/${tag}/heads.png`, wig ? 1900 : 1700);
console.log('errors', errors.length);
await browser.close();
