// Frame strips of the caves' big moments. usage: denstrips [outDir] [--only=a,b]
import { open, sheet, mkdirSync } from './lib.mjs';
const dir = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'review',
  only = process.argv
    .find((a) => a.startsWith('--only='))
    ?.slice(7)
    .split(',');
mkdirSync(`captures/${dir}`, { recursive: true });
const { browser, page, errors } = await open({ query: '?skip', w: 1280, h: 720 });
const strip = async (name, mark, before, every, n, during = '') => {
  if (only && !only.includes(name)) return;
  const cells = [];
  await page.evaluate(
    ([m, b]) => {
      dbg.jump(m);
      new Function(b)();
    },
    [mark, before],
  );
  for (let i = 0; i < n; i++) {
    await page.evaluate(
      ([e, d, i]) => {
        new Function('i', d)(i);
        dbg.step(e);
        dbg.reveal(1);
        dbg.game.render();
      },
      [every, during, i],
    );
    cells.push({ png: await page.screenshot(), label: `${name} ${(((i + 1) * every) / 60).toFixed(1)}s` });
  }
  await sheet(browser, cells, 4, `captures/${dir}/strip_${name}.png`, 1900);
};
const walk = 'dbg.force({ moveX: MX, moveY: 0, neckX: 0, neckY: NY, run: false, sneak: false, camX: 0, own: false });',
  hand = (id) => `{ const l = dbg.story.loot.find((q) => q.spot.id === '${id}'); l.at = 'mouth'; dbg.story.carry = l; }`,
  press =
    "if (i === 1) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' })); if (i === 2) dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyF' }));";
await strip('bread', 'den_gate', hand('loaf'), 26, 12, press);
await strip('shadow', 'den_hall', 'dbg.teleport(14, -101, 1.5);' + walk.replace('MX', '0.7').replace('NY', '0.3'), 24, 12);
await strip(
  'kitten',
  'den_hall',
  'dbg.teleport(17, -99.6, 1.5);' + walk.replace('MX', '0.7').replace('NY', '0'),
  14,
  16,
  'if (i === 7) dbg.game.override.moveX = 0;',
);
await strip(
  'bats',
  'den_bats',
  'dbg.teleport(14, -98.4, -1.5);' + walk.replace('MX', '-1').replace('NY', '0.2'),
  14,
  12,
  'dbg.game.override.run = i < 5; if (i > 5) dbg.game.override.moveX = 0;',
);
await strip(
  'child',
  'den_hall',
  'dbg.teleport(17.4, -101.4, -1.5708); dbg.story.caves.stage({ fed: true, poses: 0 }); dbg.game.override.moveX = 0;',
  40,
  16,
);
await strip('room', 'den_plug', 'dbg.story.caves.stage({ fed: true, poses: 3, told: true });', 30, 12);
console.log('console errors', errors.length, errors.join('\n').slice(0, 1500));
await browser.close();
