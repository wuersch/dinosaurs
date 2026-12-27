// How many ms a frame really costs, and how much of the 16.7 is left. Ten pictures are drawn back to back before the GPU is waited for, so the display's rhythm hides nothing and the GPU has no pause in which it would clock down (until 2026-12-27 it was waited for after every picture, which made the numbers up to three times too high); the variants take turns, so a changing GPU clock hits all alike. The saving is taken within each round. usage: reserve [--compare] [--at=stall,camp] (--compare: brush, or everything, to 26 m instead of 36, 4x or 2x anti-aliasing)
import { open } from './lib.mjs';
const { browser, page, errors } = await open({ query: '?skip&new' }),
  all = process.argv.includes('--compare'),
  at = process.argv
    .find((a) => a.startsWith('--at='))
    ?.slice(5)
    .split(',') ?? [''];
const rows = await page.evaluate(
  async ([all, at]) => {
    const T = await import('/src/world/lines.ts'),
      g = dbg.game,
      gl = g.r.getContext(),
      px = new Uint8Array(4),
      far = g.world.far,
      now = [far.brush, g.pipe.samples, far.all];
    dbg.freeze(true);
    dbg.story.mute();
    dbg.story.noSave();
    dbg.reveal(1);
    dbg.setTime(10);
    const V = all
        ? {
            'before 36 m 4x': [36, 4, 36],
            'brush 26 m': [26, 4, 36],
            'all 26 m': [26, 4, 26],
            '2x': [36, 2, 36],
            'brush, 2x': [26, 2, 36],
          }
        : { now },
      S = {
        home: [0, 0.5],
        mere: [46, -12.6],
        stall: [T.STALL.x, T.STALL.z + 3],
        'before the gate': [T.GATE.x + 1.5, T.GATE.z + 2.5],
        'road at the face': [7.5, -56],
        'camp edge': [T.CAMP.x + 7, T.CAMP.z + 9],
        'camp middle': [T.CAMP.x, T.CAMP.z + 2],
        /* deep in the forest (run 6) */ 'forest west': [-20, 1],
        'forest north': [16, -24],
        'forest south': [0, 16],
        'forest east': [40, -41],
        'cave before': [T.STEPS.x + 1, T.STEPS.z],
        'cave hall': [20, -100.4],
        'cave tunnel': [45, -98],
        'cave outlook': [T.VIEW.x, T.VIEW.z],
      },
      out = [];
    const at_ = (a, q) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * q)],
      P = g.pipe,
      sheet = {};
    g.override = { moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, own: false };
    for (const n of new Set(Object.values(V).map((v) => v[1]))) {
      const old = P.g;
      P.g = old.clone();
      P.g.samples = n;
      sheet[n] = P.g;
      P.g = old;
    } // one sheet per setting, so that taking turns costs nothing
    const names = Object.keys(V),
      sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px),
      ten = (k) => {
        const [b, s, a] = V[k];
        far.brush = b;
        far.all = a;
        P.g = sheet[s];
        const t = performance.now();
        for (let i = 0; i < 10; i++) {
          g.step(1 / 60);
          g.render();
        }
        sync();
        return (performance.now() - t) / 10;
      }; // ten: the plants' shadows are redrawn every fifth frame
    for (const [spot, [x, z]] of Object.entries(S)) {
      if (!at.some((a) => spot.startsWith(a))) continue;
      if (spot.startsWith('cave'))
        dbg.story.caves.stage({ met: true, fed: true, entered: true, open: true, told: true, poses: 3, seen: true });
      dbg.teleport(x, z, 1.2);
      for (let i = 0; i < 240; i++) g.step(1 / 60);
      for (const k of names) for (let i = 0; i < 4; i++) ten(k);
      const m = names.map(() => []);
      for (let r = 0; r < 24; r++)
        for (let q = 0; q < names.length; q++) {
          const n = (q + r) % names.length;
          m[n].push(ten(names[n]));
        }
      names.forEach((k, n) => {
        const c = at_(m[n], 0.5);
        out.push({
          spot,
          variant: k,
          ms: +c.toFixed(1),
          slow: +at_(m[n], 0.9).toFixed(1),
          saved: +at_(
            m[n].map((v, i) => m[0][i] - v),
            0.5,
          ).toFixed(1),
          reserve: +(16.7 - c).toFixed(1),
        });
      });
      await new Promise((r) => setTimeout(r));
    }
    return out;
  },
  [all, at],
);
for (const r of rows)
  console.log(
    r.spot.padEnd(12),
    r.variant.padEnd(15),
    String(r.ms).padStart(5),
    'ms, reserve',
    String(r.reserve).padStart(5),
    'ms, slow tenth',
    String(r.slow).padStart(5),
    'ms, saved',
    String(r.saved).padStart(4),
  );
console.log('console errors', errors.length, errors.join(' ').slice(0, 300));
await browser.close();
