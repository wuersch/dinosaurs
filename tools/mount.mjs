// The mountain at the six spots of run 5 (docs/MAP_PLAN.md), with the game's own camera, always the same way, to lay before and after side by side.
// usage: mount <dir under captures> [--only=front,west] [--model: from the air as well, the whole form in full colour] [--air=warm,top: only these] [--plain: fading with distance, as in the game] [--time=19] [--query=ridge=slabs: more for the address] [--cmp=<other dir>: one sheet, that one on the left]
import { existsSync } from 'node:fs';
import { open, sheet, mkdirSync, readFileSync } from './lib.mjs';
const [out] = process.argv.slice(2),
  opt = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1],
  only = opt('only')?.split(','),
  dir = `captures/${out}`,
  open_ = { fed: true, open: true, told: true, seen: true, poses: 3 },
  /* x, z, heading, neck, seconds he stands there, how far the caves' story is */ SPOTS = {
    front: [17, -75.6, 3.0, 0, 6, { fed: true }, 'before the cave'],
    west: [4.5, -77.5, -2.4, 0, 6, { fed: true }, 'west end of the cliff'],
    fall: [29.6, -79.2, 2.2, 0.3, 6, { fed: true }, 'waterfall'],
    falls: [28.6, -73.2, 2.6, 0, 7, { fed: true }, 'the whole waterfall'],
    hall: [20, -100.4, 1.35, 0, 4, { fed: true }, 'hall'],
    exit: [45, -98, 1.5, 0, 6, open_, 'the way out to the warm ground'],
    view: [61, -100.6, 2.6, 0, 9, open_, 'the warm ground and the volcano'],
    stump: [64, -92.6, -2.2, 0, 5, open_, 'stump, warm stones and bath'],
    gate: [56.4, -98, -1.4, 0, 5, open_, 'the rock gate from behind'],
    /* the warm ground, once round */ arrive: [51.4, -97.6, 1.5, 0, 6, open_, 'coming out of the tunnel'],
    middle: [61, -97, 1.57, 0, 6, open_, 'the middle of the warm ground'],
    north: [58, -105, 3.1, 0, 6, open_, 'its north side'],
    east: [67.8, -97.4, 1.4, 0, 6, open_, 'its east side'],
    south: [66, -88.6, 0.3, 0, 6, open_, 'its south side'],
    bath: [56.6, -92.4, -1.2, 0, 6, open_, 'the bath'],
    lie: [55.65, -90.9, 1.57, 0, 6, { ...open_, lie: true }, 'he lies in the bath, his neck on the rim'],
    fallen: [65.8, -88.2, -1.9, 0, 5, { ...open_, down: true }, 'where the burnt tree lies'],
    egg: [64.6, -98.4, 1.2, 0, 6, { ...open_, bowl: 'egg' }, 'with the egg in the warm stones'],
    /* finding the way back: --time=22 */ home1: [54, -97.8, -1.57, 0, 5, { ...open_, turn: 1 }, 'right before the gate'],
    home2: [61, -96.6, -1.57, 0, 5, { ...open_, turn: 1 }, 'from the middle'],
    home3: [65, -86, -1.1, 0, 5, { ...open_, turn: 1 }, 'from the new ground in the south'],
    home4: [59.6, -101.4, -1.3, 0, 5, { ...open_, turn: 1 }, 'from between the warm stones and the lake'],
    /* and the picture turned the other way, rock at his back */ turn1: [64, -101.4, 1.5, 0, 5, { ...open_, turn: 1 }, 'at the rocks, the picture turned one way'],
    turn2: [68, -96, 1.5, 0, 5, { ...open_, turn: 1 }, 'under the wall, turned one way'],
    turn3: [57, -103.4, 1.5, 0, 5, { ...open_, turn: -1 }, 'at the terraces, turned the other way'],
    turn4: [71.4, -87, 1.5, 0, 5, { ...open_, turn: -1 }, 'in the south-east, turned the other way'],
    edge_e: [72.2, -88.6, 1.5, 0, 5, { ...open_, turn: -1 }, 'the east end'],
    edge_s: [69, -84.8, 0.5, 0, 5, { ...open_, turn: -1 }, 'the south-east end'],
    edge_n: [64.4, -103.4, 2.6, 0, 5, { ...open_, turn: -1 }, 'the end of the lake'],
    stones: [64.6, -98.4, 1.2, 0, 6, open_, 'the warm stones'],
  },
  /* from, to, lens */ AIR = {
    south: [[22, 62, 0], [22, 2, -92], 40],
    west: [[-62, 46, -58], [8, 4, -94], 38],
    east: [[112, 44, -66], [48, 2, -96], 36],
    top: [[24, 150, -91.9], [24, 0, -92], 38],
    warm: [[62, 24, -66], [62, 0, -97], 42],
    warm_east: [[92, 17, -84], [61, 0, -97], 44],
    ridge: [[27, 15, -38], [1, 1.5, -48.5], 38],
    ridge_south: [[7, 11, -14], [1, 1.5, -44], 40],
    warm_top: [[62, 60, -96.9], [62, 0, -97], 34],
  },
  want = Object.entries(SPOTS).filter(([n]) => !only || only.includes(n)),
  label = {};
mkdirSync(dir, { recursive: true });
const { browser, page, errors } = await open({ query: '?skip' + (process.argv.includes('--plain') ? '' : '&coloured') + (opt('query') ? '&' + process.argv.find((a) => a.startsWith('--query=')).slice(8) : ''), w: 1600, h: 900 });
await page.evaluate(() => {
  dbg.story.noSave();
  dbg.jump('stage');
});
for (const [n, [x, z, yaw, ny, secs, den, text]] of want) {
  label[n] = text;
  const at = await page.evaluate(
    ([x, z, yaw, ny, secs, { lie, turn, down, ...den }, time]) => {
      dbg.story.caves.stage({ met: true, entered: true, poses: 0, told: false, open: false, seen: false, bowl: 'none', ...den });
      dbg.setTime(time);
      dbg.teleport(x, z, yaw);
      dbg.force({ moveX: 0, moveY: 0, neckX: 0, neckY: ny, run: false, sneak: false, camX: 0, own: false });
      const he = dbg.game.hero,
        cave = dbg.story.caves;
      if (down !== undefined) cave.fall = { a: cave.lying(Math.atan2(63 - 67.6, -92 + 97.2)), v: 0, yaw: Math.atan2(63 - 67.6, -92 + 97.2) };
      else cave.fall = { a: 0, v: 0, yaw: 0 };
      /* as far as the player can turn the picture to the west */ dbg.game.rig.yawT = turn ? 0.65 * turn : 0;
      he.lie = he.wide = lie ? 1 : 0;
      for (let i = 0; i < secs * 60; i++) {
        if (lie) he.lie = 1, he.wide = 0.8;
        dbg.game.step(1 / 60);
      }
      dbg.reveal(1);
      dbg.step(1);
      const h = dbg.game.hero;
      /* where the middle of him is in the picture */ const p = h.pos
        .clone()
        .setY(h.pos.y + 1.6)
        .project(dbg.game.rig.cam);
      return [h.pos.x, h.pos.y, h.pos.z, p.x, p.y].map((v) => +v.toFixed(2));
    },
    [x, z, yaw, ny, secs, den, +(opt('time') ?? 10)],
  );
  console.log(n.padEnd(6), 'stands at', at.slice(0, 3).join(', '), ' in the picture at', at.slice(3).join(', '));
  await page.screenshot({ path: `${dir}/${n}.png` });
}
if (process.argv.includes('--model') || opt('air')) {
  await page.evaluate(() => {
    const g = dbg.game;
    g.rig.locked = true;
    for (const s of [g.pipe.scene])
      s.traverse((o) => {
        const m = o.material;
        if (!m?.fragmentShader?.includes('float farAt(vec3 w){')) return;
        m.fragmentShader = m.fragmentShader.replace('float farAt(vec3 w){', 'float farAt(vec3 w){return 0.;');
        m.vertexShader = m.vertexShader.replace('float nc=length(P0.xz-uCam.xz);', 'float nc=99.;');
        m.needsUpdate = true;
      });
    g.world.far.brush = g.world.far.all = 90;
    dbg.teleport(18, -58, 3);
    for (let i = 0; i < 90; i++) dbg.game.step(1 / 60);
  });
  for (const [n, [from, to, fov]] of Object.entries(AIR).filter(([n]) => !opt('air') || opt('air').split(',').includes(n))) {
    await page.evaluate(
      ([from, to, fov]) => {
        const g = dbg.game,
          c = g.rig.cam;
        c.position.set(...from);
        c.fov = fov;
        c.near = 5;
        c.far = 400;
        c.lookAt(...to);
        c.updateProjectionMatrix();
        c.updateMatrixWorld();
        g.rig.focus.set(...to);
        dbg.reveal(1);
        g.render();
        g.render();
      },
      [from, to, fov],
    );
    await page.screenshot({ path: `${dir}/air_${n}.png` });
  }
}
if (!want.length);
else if (opt('cmp')) {
  const cells = want.flatMap(([n]) =>
    [opt('cmp'), out].map((d) => ({ png: readFileSync(`captures/${d}/${n}.png`), label: `${label[n]}: ${d}` })).filter(Boolean),
  );
  await sheet(browser, cells, 2, `${dir}/compare.png`, 1900);
} else if (want.every(([n]) => existsSync(`${dir}/${n}.png`)))
  await sheet(
    browser,
    want.map(([n]) => ({ png: readFileSync(`${dir}/${n}.png`), label: label[n] })),
    2,
    `${dir}/sheet.png`,
    1900,
  );
console.log('console errors', errors.length, errors.join('\n').slice(0, 1500));
await browser.close();
