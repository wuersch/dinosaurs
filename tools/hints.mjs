// Prompts at his feet must never cover each other. usage: hints [out] ; every pair that can meet, at three window sizes
import { open, sheet } from './lib.mjs';
const out = process.argv[2] ?? 'hints',
  cells = [];
let bad = 0,
  errs = 0;
const all = [];
/* one window after the other: several at once are too much for a small laptop */ for (const [row, [w, h]] of [
  [1440, 900],
  [1280, 720],
  [1080, 680],
].entries()) {
  const { browser, page, errors } = await open({ w, h, query: '?skip&new' });
  await page.evaluate(() => dbg.jump('stage'));
  for (const kind of ['nap', 'eat', 'sneak', 'run', 'low']) {
    const r = await page.evaluate((kind) => {
      const g = dbg.game,
        s = dbg.story,
        pg = s.page,
        P = Object.getPrototypeOf(pg);
      s.swamp.mute();
      if (!pg.log) {
        pg.log = [];
        const icon = P.icon;
        pg.icon = function (n, x, y, z, a, r) {
          if (/^key|clock|sleep|chew|eyeShut|upright|sneak/.test(n)) this.log.push({ n, x, y, z });
          return icon.call(this, n, x, y, z, a, r);
        };
      }
      dbg.teleport(0, kind === 'eat' || kind === 'low' ? 0.5 : 0, 1.2);
      dbg.force({ moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, own: false, act: false });
      s.S.learn = [];
      s.walked = 0;
      s.S.jungle.ate = true;
      s.S.jungle.naps = 0;
      s.idle = 5;
      /* jump() leaves it far below nought, and then he is never tired */ for (let i = 0; i < 150; i++) g.step(1 / 60);
      dbg.reveal(1);
      dbg.step(1);
      pg.log.length = 0;
      if (kind === 'nap') {
        g.render();
      } else {
        /* drawn by hand: the prompts themselves, at the place the game gives them */ const p = g.hero.pos.clone(),
          dt = 1;
        pg.begin(g.rig.cam ?? pg.cam, 0.016);
        pg.log.length = 0;
        if (kind === 'low') {
          const q = p.clone();
          for (let i = 0; i < 400 && pg.at(q).y < innerHeight * 0.86; i++)
            q.addScaledVector(p.clone().set(-Math.sin(g.rig.yaw ?? 0), 0, 0), 0).setY(q.y - 0.02);
          pg.hint('a', q, ['keyF'], dt);
          pg.hint('b', q, ['keyC', 'eyeShut'], dt);
          pg.hint('c', q, ['keyF', 'chew'], dt);
        } else {
          pg.wasd(p, dt);
          if (kind === 'eat') pg.hint('eat', p, ['keyF', 'chew'], dt, 70, 0.6);
          pg.hint('sneak', p, ['upright', 'keyC', 'sneak'], dt, 122);
          if (kind === 'run') pg.hint('run', p, ['keyShift'], dt, 74, 0, true);
        }
      }
      let hits = [];
      const L = pg.log;
      for (let i = 0; i < L.length; i++)
        for (let j = i + 1; j < L.length; j++) {
          const a = L[i],
            b = L[j],
            m = 0.44 * (a.z + b.z);
          if (a.n !== b.n && Math.abs(a.x - b.x) < m && Math.abs(a.y - b.y) < m) hits.push(a.n + '/' + b.n);
        }
      return {
        hits: [...new Set(hits)],
        n: L.map((q) => q.n).join(' '),
        off: L.filter((q) => q.y + q.z / 2 > innerHeight).length,
      };
    }, kind);
    if (r.hits.length || r.off || !r.n) bad++;
    console.log(
      `${w}x${h}`,
      kind.padEnd(6),
      r.hits.length ? 'OVERLAP ' + r.hits.join(' ') : 'clear',
      r.off ? `${r.off} off the page` : '',
      '|',
      r.n,
    );
    (cells[row] ??= []).push({ png: await page.screenshot(), label: `${w} ${kind}` });
  }
  errs += errors.length;
  errors.forEach((e) => console.log(e.slice(0, 300)));
  if (row) await browser.close();
  else all.push(browser);
}
await sheet(all[0], cells.flat(), 5, `captures/${out}.png`, 1900);
console.log(bad ? `${bad} BAD` : 'no prompt covers another', '| console errors', errs);
await Promise.all(all.map((b) => b.close()));
