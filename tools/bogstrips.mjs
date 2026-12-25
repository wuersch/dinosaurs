// Frame strips of the swamp's big moments. usage: bogstrips [outDir]
import { open, sheet, mkdirSync } from './lib.mjs';
const dir = process.argv[2] ?? 'review';
mkdirSync(`captures/${dir}`, { recursive: true });
const { browser, page } = await open({ query: '?skip', w: 1280, h: 720 });
const strip = async (name, setup, every, n, during = null) => {
  const cells = [];
  await page.evaluate(setup);
  for (let i = 0; i < n; i++) {
    await page.evaluate(
      ([e, d, i]) => {
        if (d) new Function('i', d)(i);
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
await strip(
  'heron',
  () => {
    dbg.jump('bog_mere');
    dbg.force({ moveX: 0, moveY: 0, neckX: 0, neckY: 0.7, run: false, sneak: false, camX: 0, own: false });
  },
  32,
  12,
  'if(i===9) dbg.game.override.moveX=1,dbg.game.override.run=true;',
);
await strip(
  'net',
  () => {
    dbg.jump('bog_mere');
    const m = dbg.story.fisher;
    m.sus = 1;
    m.set('hunt');
    m.last.x = 46;
    m.last.z = -12.6;
  },
  16,
  12,
  'if(i===6) dbg.game.override.neckY=-1; if(i===10) dbg.game.override.neckY=0.3;',
);
await strip(
  'caught',
  () => {
    dbg.jump('bog_mere');
    const m = dbg.story.fisher;
    m.sus = 1;
    m.set('hunt');
  },
  26,
  16,
);
await strip(
  'dunk',
  () => {
    dbg.jump('bog_mere');
    const m = dbg.story.swamp,
      h = dbg.game.hero;
    dbg.game.override.neckY = -1;
    dbg.step(50);
    m.man.set('fish');
    m.man.x = h.headPos.x;
    m.man.z = h.headPos.z;
  },
  14,
  12,
  'if(i===2) dbg.game.override.neckY=1;',
);
await strip(
  'swim',
  () => {
    dbg.jump('bog_mere');
    dbg.force({ moveX: -1, moveY: 0.15, neckX: 0, neckY: 0.2, run: false, sneak: false, camX: 0, own: false });
  },
  14,
  8,
);
await browser.close();
