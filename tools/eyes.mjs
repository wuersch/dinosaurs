// The faces the user named: head raised, looking away over the shoulder, right profile. Real camera, plus one close view. usage: eyes <tag>
import { open, sheet, mkdirSync } from './lib.mjs';
const tag = process.argv[2] ?? 'latest',
  { browser, page, errors } = await open(),
  cells = [];
mkdirSync(`captures/${tag}`, { recursive: true });
const D = {
    right: 1.57,
    'front right': 0.8,
    front: 0,
    'front left': -0.8,
    left: -1.57,
    'back left': -2.4,
    back: 3.1,
    'back right': 2.4,
  },
  V = [];
for (const d of Object.keys(D)) V.push([`${d}, raised`, D[d], { neckY: 1 }]);
for (const d of ['right', 'back right', 'back', 'left']) V.push([`${d}, standing`, D[d], {}]);
for (const d of ['front right', 'front left', 'front', 'back'])
  V.push([`${d}, turned away`, D[d], { neckX: d.includes('left') ? -1 : 1 }]);
for (const d of ['right', 'left']) V.push([`${d}, lowered`, D[d], { neckY: -1, sneak: true }]);
V.push(['portrait camera', 1.25, {}, 'portrait'], ['card camera', 1.25, {}, 'hero_card']);
for (const [label, a, act, mark] of V) {
  const at = await page.evaluate(
    ([a, act, mark]) => {
      dbg.jump(mark ?? 'stage');
      if (!mark) {
        dbg.teleport(-1, 0.5, a);
        dbg.force({ moveX: 0, moveY: 0, run: false, neckX: 0, neckY: 0, sneak: false, camX: 0, ...act });
        dbg.game.hero.blinkT = dbg.game.hero.time + 9;
        dbg.step(100);
      }
      const g = dbg.game,
        p = g.hero.headPos.clone().project(g.rig.cam);
      return [(p.x * 0.5 + 0.5) * innerWidth, (0.5 - p.y * 0.5) * innerHeight];
    },
    [a, act, mark],
  );
  const w = mark ? 420 : 200,
    h = w * 0.72;
  cells.push({
    png: await page.screenshot({
      clip: { x: Math.min(1900 - w, Math.max(0, at[0] - w / 2)), y: Math.max(0, at[1] - h / 2), width: w, height: h },
    }),
    label,
  });
}
await sheet(browser, cells, 4, `captures/${tag}/eyes.png`, 1700);
console.log('errors', errors.length);
await browser.close();
