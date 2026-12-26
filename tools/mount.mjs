// The mountain at the six spots of run 5 (docs/MAP_PLAN.md), with the game's own camera, always the same way, to lay before and after side by side.
// usage: mount <dir under captures> [--only=front,west] [--model: from the air as well, the whole form in full colour] [--cmp=<other dir>: one sheet, that one on the left]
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
    hall: [20, -100.4, 1.35, 0, 4, { fed: true }, 'hall'],
    exit: [45, -98, 1.5, 0, 6, open_, 'the way out to the outlook'],
    view: [61, -100.6, 2.6, 0, 9, open_, 'outlook with the volcano'],
    /* only since there is an edge */ north: [61, -108.4, 2.9, 0, 9, open_, 'outlook, at the northern edge'],
    east: [71.4, -96, 1.7, 0, 9, open_, 'outlook, at the eastern edge'],
    south: [62.5, -85.2, 0.3, 0, 9, open_, 'outlook, at the southern edge'],
    stump: [64, -92.6, -2.2, 0, 5, open_, 'stump, warm stones and bath'],
    gate: [56.4, -98, -1.4, 0, 5, open_, 'the rock gate from the outlook'],
  },
  /* from, to, lens */ AIR = {
    south: [[22, 62, 0], [22, 2, -92], 40],
    west: [[-62, 46, -58], [8, 4, -94], 38],
    east: [[112, 44, -66], [48, 2, -96], 36],
    top: [[24, 150, -91.9], [24, 0, -92], 38],
  },
  want = Object.entries(SPOTS).filter(([n]) => !only || only.includes(n)),
  label = {};
mkdirSync(dir, { recursive: true });
const { browser, page, errors } = await open({ query: '?skip', w: 1600, h: 900 });
await page.evaluate(() => {
  dbg.story.noSave();
  dbg.jump('stage');
});
for (const [n, [x, z, yaw, ny, secs, den, text]] of want) {
  label[n] = text;
  const at = await page.evaluate(
    ([x, z, yaw, ny, secs, den]) => {
      dbg.story.caves.stage({ met: true, entered: true, poses: 0, told: false, open: false, seen: false, bowl: 'none', ...den });
      dbg.setTime(10);
      dbg.teleport(x, z, yaw);
      dbg.force({ moveX: 0, moveY: 0, neckX: 0, neckY: ny, run: false, sneak: false, camX: 0, own: false });
      for (let i = 0; i < secs * 60; i++) dbg.game.step(1 / 60);
      dbg.reveal(1);
      dbg.step(1);
      const h = dbg.game.hero;
      /* where the middle of him is in the picture */ const p = h.pos
        .clone()
        .setY(h.pos.y + 1.6)
        .project(dbg.game.rig.cam);
      return [h.pos.x, h.pos.y, h.pos.z, p.x, p.y].map((v) => +v.toFixed(2));
    },
    [x, z, yaw, ny, secs, den],
  );
  console.log(n.padEnd(6), 'stands at', at.slice(0, 3).join(', '), ' in the picture at', at.slice(3).join(', '));
  await page.screenshot({ path: `${dir}/${n}.png` });
}
if (process.argv.includes('--model')) {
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
  for (const [n, [from, to, fov]] of Object.entries(AIR)) {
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
if (opt('cmp')) {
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
