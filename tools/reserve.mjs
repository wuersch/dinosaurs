// How many ms a frame really costs, and how much of the 16.7 is left. Ten pictures are drawn back to back before the GPU is waited for, so the display's rhythm hides nothing and the GPU has no pause in which it would clock down (until 2026-12-27 it was waited for after every picture, which made the numbers up to three times too high); the variants take turns, so a changing GPU clock hits all alike. The saving is taken within each round. usage: reserve [--compare] [--hour=22] [--aa=4] [--at=stall,camp] (--aa=4: with the setting on 4x; --compare: brush, or everything, to 26 m instead of 36, 4x or 2x anti-aliasing)
import { open } from './lib.mjs';
const { browser, page, errors } = await open({ query: '?skip&new' }),
  all = process.argv.includes('--compare'),
  hour = Number(process.argv.find((a) => a.startsWith('--hour='))?.slice(7) ?? 10),
  aa = Number(process.argv.find((a) => a.startsWith('--aa='))?.slice(5) ?? 0),
  at = process.argv
    .find((a) => a.startsWith('--at='))
    ?.slice(5)
    .split(',') ?? [''];
const rows = await page.evaluate(
  async ([all, at, aa, hour]) => {
    const T = await import('/src/world/lines.ts'),
      g = dbg.game,
      gl = g.r.getContext(),
      px = new Uint8Array(4),
      far = g.world.far,
      now = [far.brush, aa || g.pipe.samples, far.all];
    dbg.freeze(true);
    dbg.story.mute();
    dbg.story.noSave();
    dbg.reveal(1);
    dbg.setTime(hour);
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
    /* two metres before the page's end, he and the camera turned out as far as they go: the camera turns 37 degrees at most, so in the south it is he who looks out */ const O = await import('/src/world/outer.ts'),
      edge = (i, cam) => {
        const a = T.OUTER.line[i], b = T.OUTER.line[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
        let n = [(b.z - a.z) / l, -(b.x - a.x) / l];
        if (O.pageEnd(x + n[0] * 3, z + n[1] * 3) > O.pageEnd(x - n[0] * 3, z - n[1] * 3)) n = n.map((v) => -v);
        return [x - n[0] * 2, z - n[1] * 2, Math.atan2(n[0], n[1]), cam];
      };
    Object.assign(S, { 'edge west': edge(4, 'out'), 'edge south, left': edge(7, 1), 'edge south, right': edge(7, -1), 'edge east': edge(15, 'out') });
    /* the title scene, and the page Credits */ Object.assign(S, { title: [0, 0.5], credits: [0, 0.5] });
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
    for (const [spot, [x, z, yaw = 1.2, cam = 0]] of Object.entries(S)) {
      if (!at.some((a) => spot.startsWith(a))) continue;
      if (spot.startsWith('cave'))
        dbg.story.caves.stage({ met: true, fed: true, entered: true, open: true, told: true, poses: 3, seen: true });
      dbg.teleport(x, z, yaw);
      const { front } = g.session;
      if (spot === 'title') front.begin();
      if (spot === 'credits') {
        front.pick('credits');
        await new Promise((r) => setTimeout(r, 900));
      }
      const turn = (s) => {
        g.override = { ...g.override, camX: s };
        for (let i = 0; i < 240; i++) g.step(1 / 60);
        g.override = { ...g.override, camX: 0 };
        for (let i = 0; i < 60; i++) g.step(1 / 60);
        const e = g.rig.cam.matrixWorld.elements;
        return -(e[8] * Math.sin(yaw) + e[10] * Math.cos(yaw));
      };
      if (cam === 'out') { if (turn(1) < turn(-1)) turn(-1); else turn(1); } else turn(cam);
      const view = +(-(g.rig.cam.matrixWorld.elements[8] * Math.sin(yaw) + g.rig.cam.matrixWorld.elements[10] * Math.cos(yaw))).toFixed(2);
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
          place: spot.startsWith('edge') ? `${x.toFixed(0)},${z.toFixed(0)} page ends in ${O.pageEnd(x, z).toFixed(1)} m, camera looks out ${view} (1 = straight)` : '',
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
  [all, at, aa, hour],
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
    r.place,
  );
console.log('console errors', errors.length, errors.join(' ').slice(0, 300));
await browser.close();
