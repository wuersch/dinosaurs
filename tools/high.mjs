// The camp's high ground (docs/MAP_PLAN.md, run 5b) from the road, from the gate and from above, with the game's own camera. usage: high <dir under captures> [--of=wall,now: now = the land without it] [--only=road,air] [--time=10] [--plain: fading with distance, as in the game; else in full colour]
import { open, sheet, mkdirSync } from './lib.mjs';
const [out] = process.argv.slice(2),
  opt = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1],
  of = (opt('of') ?? 'wall').split(','),
  only = opt('only')?.split(','),
  dir = `captures/${out}`,
  /* x, z, heading, neck*/ SPOTS = {
    road: [-0.4, -29.7, 1.9, 0, 'on the road, at the foot of the face'],
    road2: [4.6, -31.2, -1.2, 0, 'coming from the cave'],
    east: [8.6, -42.4, 3.4, 0, 'on the road beside it'],
    neck: [1.4, -32, 3.0, 1, 'at the foot, neck right up'],
    gate: [-11.8, -26, 2.7, 0, 'before the gate'],
    gateroad: [-5.6, -28.2, 1.9, 0, 'from the gate down the road'],
    end: [5.6, -49.5, -0.7, 0, 'where the first stretch ended'],
    stacks: [7.6, -64, -0.5, 0, 'before the rock stacks'],
    meet: [8.6, -73.5, -2.4, 0, 'where it meets the mountain'],
    way: [-12.4, -19.6, 3.1, 0, 'the way up from the nest'],
  },
  AIR = { air: [[9, 17, -10], [-3, 2, -39], 40], north: [[26, 24, -44], [0, 2, -66], 42], top: [[-6, 100, -55.4], [-6, 0, -56], 42] },
  cells = {};
mkdirSync(dir, { recursive: true });
let bad = [];
for (const f of of) {
  const { browser, page, errors } = await open({ query: '?skip' + (process.argv.includes('--plain') ? '' : '&coloured') + (f === 'now' ? '' : `&camp=${f}`), w: 1600, h: 900 });
  await page.evaluate(() => {
    dbg.story.noSave();
    dbg.jump('stage');
    const m = dbg.story.swamp;
    m.mute();
    m.man.update = () => {};
  });
  for (const [n, [x, z, yaw, ny, text]] of Object.entries(SPOTS)) {
    if (only && !only.includes(n)) continue;
    await page.evaluate(
      ([x, z, yaw, ny, time]) => {
        const g = dbg.game;
        dbg.setTime(time);
        dbg.teleport(x, z, yaw);
        dbg.force({ moveX: 0, moveY: 0, neckX: 0, neckY: ny, run: false, sneak: false, camX: 0, own: false });
        for (let i = 0; i < 300; i++) g.step(1 / 60);
        dbg.reveal(1);
        dbg.step(1);
        g.render();
      },
      [x, z, yaw, ny, +(opt('time') ?? 10)],
    );
    const png = await page.screenshot({ path: `${dir}/${f}_${n}.png` });
    (cells[n] ??= []).push({ png, label: `${f}: ${text}` });
  }
  for (const [n, [from, to, fov]] of Object.entries(AIR)) {
    if (only && !only.includes(n)) continue;
    await page.evaluate(
      ([from, to, fov]) => {
        const g = dbg.game,
          c = g.rig.cam;
        if (!g.rig.locked) {
          g.rig.locked = true;
          g.pipe.scene.traverse((o) => {
            const m = o.material;
            if (!m?.fragmentShader?.includes('float farAt(vec3 w){')) return;
            m.fragmentShader = m.fragmentShader.replace('float farAt(vec3 w){', 'float farAt(vec3 w){return 0.;');
            m.vertexShader = m.vertexShader.replace('float nc=length(P0.xz-uCam.xz);', 'float nc=99.;');
            m.needsUpdate = true;
          });
          g.world.far.brush = g.world.far.all = 90;
          dbg.teleport(9, -52, 3);
          for (let i = 0; i < 90; i++) g.step(1 / 60);
        }
        c.position.set(...from);
        c.fov = fov;
        c.near = 2;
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
    const png = await page.screenshot({ path: `${dir}/${f}_${n}.png` });
    (cells[n] ??= []).push({ png, label: `${f}: from above` });
  }
  bad.push(...errors);
  if (f !== of[of.length - 1]) await browser.close();
  else {
    await sheet(browser, Object.values(cells).flat(), of.length, `${dir}/sheet.png`, 1900);
    await browser.close();
  }
}
console.log('console errors', bad.length, bad.join('\n').slice(0, 1800));
