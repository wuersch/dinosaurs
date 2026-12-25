// The same staged situations in two builds, old row above new row. usage: BASE=http://localhost:5174/ cases <tag> [case,case]
import { open, sheet, mkdirSync } from './lib.mjs';
import { chromium } from 'playwright-core';
const tag = process.argv[2] ?? 'latest',
  only = process.argv[3]?.split(','),
  dir = `captures/${tag}`;
mkdirSync(dir, { recursive: true });
const L = { x: 420, y: 130, width: 1080, height: 800 };
// at: x z yaw | act: input held | warm: steps before the first frame | every: steps between frames | cam: offset from him + fov, look height
export const CASES = {
  stuck_left: { at: [0, 0.5, 1.25], act: { moveX: -1, run: true }, warm: 150, every: 24, n: 6 },
  stuck_right: { at: [0, 0.5, 1.25], act: { moveX: 1, run: true }, warm: 150, every: 45, n: 6 },
  bump: { at: [4.6, -8.5, 3.14], act: { moveY: 1, run: true }, warm: 24, every: 12, n: 8, clip: L },
  sapling: { at: [-2.4, -11.6, 1.57], act: { moveX: 1 }, warm: 50, every: 18, n: 6, clip: L },
  legs: { at: [-7.5, 3.6, -1.57], act: { moveX: -1, run: true }, warm: 60, every: 7, n: 8, clip: L },
  run_side: {
    at: [-7, 1.2, 1.57],
    act: { moveX: 1, run: true },
    warm: 70,
    every: 3,
    n: 12,
    clip: { x: 560, y: 330, width: 800, height: 560 },
  },
  run_front: { at: [-1, -7, 0.3], act: { moveX: 0.35, moveY: -1, run: true }, warm: 60, every: 4, n: 8, clip: L },
  run_away: { at: [1, 6, 2.9], act: { moveX: 0.2, moveY: 1, run: true }, warm: 60, every: 4, n: 8, clip: L },
  tree_front: { at: [4.4, -18.6, 1.4], act: { moveX: 0.25 }, warm: 100, every: 1, n: 1 },
  tree_front2: { at: [-9.6, -12.5, 1.4], act: { moveX: 0.25 }, warm: 100, every: 1, n: 1 },
  tree_pass: { at: [-0.5, -18.2, 1.57], act: { moveX: 1 }, warm: 20, every: 36, n: 8 },
  behind: { at: [-1.5, -5, 3.1], act: { moveY: 1 }, warm: 60, every: 50, n: 4 },
  dense: { at: [-7, -8.6, -2.4], act: { moveX: -0.5, moveY: 0.8 }, warm: 60, every: 60, n: 4 },
  behind_idle: { at: [-1, 1, 3.05], act: {}, warm: 90, every: 60, n: 4 },
  face_near: { at: [0, 0.5, 1.25], act: {}, warm: 40, every: 1, n: 1, cam: [2.6, 3.6, 4.6, 20, 3.35] },
  face_far: { at: [0, 0.5, 0.95], act: {}, warm: 40, every: 1, n: 1, cam: [1.4, 3.6, 5.4, 20, 3.35] },
  face_front: { at: [0, 0.5, 0.35], act: {}, warm: 40, every: 1, n: 1, cam: [0.6, 3.7, 6, 20, 3.3] },
  face_left: { at: [0, 0.5, -0.75], act: {}, warm: 40, every: 1, n: 1, cam: [-0.4, 3.6, 5.6, 20, 3.35] },
  blink: { at: [0, 0.5, 1.0], act: {}, warm: 100, every: 3, n: 12, blink: 1.75, cam: [2.0, 3.6, 4.8, 20, 3.35], clip: L },
  leaves: { at: [-6.6, -3.2, -2.2], act: {}, warm: 60, every: 1, n: 1, cam: [-3.5, 3.0, 7.0, 30, 1.0] },
  crowns: { at: [4.6, -11, 1.4], act: { neckY: 1 }, warm: 90, every: 1, n: 1, cam: [0, 5.5, 14, 34, 4.6] },
  bare_palms: { at: [-6, -5, 2.4], act: {}, warm: 5, every: 1, n: 1, reveal: 0, cam: [1, 5, 13, 32, 3.4] },
};
const base = process.env.BASE,
  urls = base
    ? [
        ['before', base],
        ['after', 'http://localhost:5173/'],
      ]
    : [['now', 'http://localhost:5173/']],
  names = Object.keys(CASES).filter((n) => !only || only.includes(n)),
  got = {};
await Promise.all(
  urls.map(async ([who, url]) => {
    const { browser, page, errors } = await open({ url });
    for (const n of names) {
      const c = CASES[n],
        out = [];
      for (let i = 0; i < c.n; i++) {
        await page.evaluate(
          ([c, i]) => {
            const g = dbg.game,
              off = { moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0 };
            if (!i) {
              dbg.jump('stage');
              g.rig.locked = false;
              g.rig.cam.fov = 27;
              g.rig.cam.updateProjectionMatrix();
              dbg.reveal(c.reveal ?? 1);
              dbg.teleport(...c.at);
              if (c.blink) g.hero.blinkT = g.hero.time + c.blink;
              dbg.force({ ...off, ...c.act });
              for (let k = 0; k < c.warm; k++) {
                g.step(1 / 60);
                if (k % 2) g.world.cull(g.rig.cam, g.rig.focus);
              }
            } else
              for (let k = 0; k < c.every; k++) {
                g.step(1 / 60);
                if (k % 2) g.world.cull(g.rig.cam, g.rig.focus);
              }
            if (c.reveal === 0) dbg.reveal(0);
            if (c.cam) {
              const q = g.rig.cam,
                h = g.hero.pos;
              g.rig.locked = true;
              q.position.set(h.x + c.cam[0], h.y + c.cam[1], h.z + c.cam[2]);
              q.fov = c.cam[3];
              q.lookAt(
                h.x + (c.cam[4] > 3 ? Math.sin(g.hero.yaw) * 1.5 : 0),
                h.y + c.cam[4],
                h.z + (c.cam[4] > 3 ? Math.cos(g.hero.yaw) * 1.5 : 0),
              );
              q.updateProjectionMatrix();
              g.rig.focus.set(h.x, h.y + 1.9, h.z);
            }
            g.render();
          },
          [c, i],
        );
        out.push({
          png: await page.screenshot({ clip: c.clip }),
          label: `${who} / ${n} ${c.n > 1 ? `+${((i * c.every) / 60).toFixed(2)}s` : ''}`,
        });
      }
      (got[n] ??= {})[who] = out;
    }
    if (errors.length) console.log(who, errors.join('\n').slice(0, 1500));
    await browser.close();
  }),
);
const br = await chromium.launch({ channel: 'chrome' });
await Promise.all(
  names.map((n) => {
    const c = CASES[n],
      cols = c.n === 1 ? urls.length : Math.min(c.n, 4);
    return sheet(
      br,
      urls.flatMap(([w]) => got[n][w]),
      cols,
      `${dir}/${n}.png`,
      c.n === 1 && !base ? 1100 : 1700,
    );
  }),
);
await br.close();
