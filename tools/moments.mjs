// Three moments of the story as strips, stepped at a fixed rate: the hatchling and the burnt stump (no key is pressed), the totem when it is hit, the loop that comes off over its top.
// usage: moments <outdir> [--only=stump,totem,loop]   writes captures/<outdir>/<moment>.png and prints what the game says at each picture
import { open, sheet, mkdirSync } from './lib.mjs';
import { BOWL, CAMP } from '../src/world/lines.ts';
const out = process.argv[2] ?? 'moments',
  only = process.argv
    .find((a) => a.startsWith('--only='))
    ?.slice(7)
    .split(','),
  dir = `captures/${out}`,
  { browser, page, errors } = await open({ query: '?new&skip', w: 1280, h: 720 }),
  C = (x, z) => [CAMP.x + x, CAMP.z + z];
mkdirSync(dir, { recursive: true });
/** hero: where he stands; act: what is set before; input(i): what is held during picture i */
const M = {
  stump: {
    hero: [BOWL.x - 2.75, BOWL.z, 1.57],
    set: { pal: 'none', bowl: 'hatched' },
    hour: 14.5,
    every: [50, 50, 30, 22, 14, 14, 14, 14, 30, 60, 120, 120],
  },
  totem: {
    hero: [...C(3.6, 3.9), -2.6],
    set: { pal: 'ally', rope: true, frog: true, bowl: 'hatched' },
    hour: 17,
    bonk: true,
    every: [1, 30, 20, 16, 10, 8, 20, 60],
  },
  loop: {
    hero: [...C(-2.3, -1.7), 1.95],
    set: { pal: 'ally', rope: false, empty: true, frog: true, bowl: 'hatched' },
    hour: 17,
    grab: true,
    neck: [0, 0, 0.3, 0.45, 0.6, 0.8, 1, 1, 1, 1, 0.5, 0],
    every: [6, 30, 30, 30, 30, 30, 30, 30, 20, 20, 40, 40],
  },
};
for (const [n, m] of Object.entries(M)) {
  if (only && !only.includes(n)) continue;
  await page.evaluate((m) => {
    const s = dbg.story,
      j = dbg.game.session.regions.find((r) => r.name === 'jungle');
    s.noSave();
    dbg.freeze();
    dbg.trial(m.hero[0], m.hero[1]);
    dbg.setTime(m.hour);
    dbg.teleport(...m.hero);
    s.S.learn = ['move', 'neck', 'aim', 'act', 'act2', 'sneak', 'run', 'eat', 'put', 'give', 'hat', '=stone', '=bowl', '=brood'];
    const { bowl, ...own } = m.set;
    Object.assign(s.S.jungle, { ate: true, turned: true, hat: 'worn', given: ['fruit', 'corn'], naps: 1, ...own });
    s.walked = 9;
    s.caves.stage({ met: true, fed: true, entered: true, poses: 3, told: true, open: true, seen: true, bowl });
    s.loot.find((l) => l.spot.id === 'stone').at = 'gone';
    j.settle();
    s.caves.settle();
    dbg.game.rig.snap(dbg.game.hero);
    dbg.reveal(1);
  }, m);
  const cells = [];
  for (let i = 0; i < m.every.length; i++) {
    const r = await page.evaluate(
      ([m, i]) => {
        const g = dbg.game,
          s = dbg.story,
          N = {
            moveX: 0,
            moveY: 0,
            neckX: 0,
            neckY: m.neck?.[i] ?? 0,
            run: false,
            sneak: false,
            camX: 0,
            act: false,
            own: false,
          };
        for (let k = 0; k < m.every[i]; k++) {
          dbg.force({ ...N, act: !!(m.grab || m.bonk) && i === 1 && k < 4 });
          g.step(1 / 60);
          dbg.game.session.draw(1 / 60);
        }
        g.render();
        const h = g.hero;
        return `${s.friend.mode} | neck ${h.neckY.toFixed(2)}, mouth ${(h.headPos.y - h.pos.y).toFixed(1)} m | drum ${s.loot.find((l) => l.kind === 'drum').at} | ${s.steps.at(-1) ?? ''}`;
      },
      [m, i],
    );
    cells.push({ png: await page.screenshot(), label: `${n} ${i}: ${r}` });
    console.log(n, i, r);
  }
  await sheet(browser, cells, n === 'totem' ? 2 : 3, `${dir}/${n}.png`, 1900);
}
console.log('console errors', errors.length, errors.slice(0, 3).join('\n'));
await browser.close();
