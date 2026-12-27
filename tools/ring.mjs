// Ridge and ring are tight: with the border of the land switched off he walks against both from every side, from outside and from inside, and may get into the camp only through the gate and never over the ridge. The boulders beside the gate count as part of it.
// First the ground is flooded from the nest for a body as wide as his, then he walks. usage: ring [--flood: only that] [--map: a picture of it all under captures/run5b]
import { chromium } from 'playwright-core';
import { URL_ } from './lib.mjs';
const errors = [],
  only = process.argv.includes('--flood');
/** one half of the walks each, in a browser of its own */
async function run(half) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true }),
    page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
  });
  await page.route('**/src/world/terrain.ts*', async (r) => {
    const q = await r.fetch(),
      t = await q.text(),
      b = t.replace(/export function edgeAt\(([^)]*)\) \{/, 'export function edgeAt($1) { if (window.noBorder) return -9;');
    if (b === t) throw new Error('edgeAt not found in terrain.ts');
    await r.fulfill({ response: q, body: b });
  });
  await page.goto(URL_ + '?new&skip&steer=screen');
  await page.waitForFunction(() => window.dbg, null, { polling: 50, timeout: 20000 });
  const r = await page.evaluate(
    async ([only, half]) => {
      const K = await import('/src/world/lines.ts'),
        g = dbg.game,
        h = g.hero,
        { CAMP, GATE, RIDGE } = K,
        /* everything solid but the guard, who is the gate */ solid = h.obstacles.filter((o) => !o.push && !o.his),
        P = RIDGE?.line ?? [],
        BODY = 0.88,
        X0 = -52,
        X1 = 16,
        Z0 = -76,
        Z1 = -10,
        ST = 0.1,
        nx = Math.round((X1 - X0) / ST),
        nz = Math.round((Z1 - Z0) / ST),
        /* behind the line through the gate, inside the ring */ camp = (x, z) =>
          dbg.story.regions?.[0]?.isIn?.(x, z) ?? g.session.regions[0].isIn(x, z),
        atGate = (x, z) => Math.hypot(x - GATE.x, z - GATE.z) < 2.2,
        /* which side of the ridge's line, and whether beside it at all */ side = (x, z) => {
          for (let i = 1; i < P.length; i++) {
            const a = P[i - 1],
              b = P[i];
            if (z > a.z || z < b.z) continue;
            return Math.sign(x - a.x - ((b.x - a.x) * (z - a.z)) / (b.z - a.z));
          }
          return 0;
        };
      dbg.story.noSave();
      /* 1. flood, a hair narrower than he is; the gate itself is shut */ const free = new Uint8Array(nx * nz).fill(1),
        seen = new Int32Array(nx * nz).fill(-2);
      const block = (x, z, R) => {
        for (let j = Math.max(0, Math.ceil((z - R - Z0) / ST)); j < nz && Z0 + j * ST < z + R; j++)
          for (let i = Math.max(0, Math.ceil((x - R - X0) / ST)); i < nx && X0 + i * ST < x + R; i++)
            if (Math.hypot(X0 + i * ST - x, Z0 + j * ST - z) < R) free[j * nx + i] = 0;
      };
      for (const o of solid) block(o.x, o.z, o.r + BODY - 0.04);
      block(GATE.x, GATE.z, GATE.r + BODY);
      const at = (x, z) => Math.round((z - Z0) / ST) * nx + Math.round((x - X0) / ST),
        q = [at(-12, -20)];
      seen[q[0]] = -1;
      for (let k = 0; k < q.length; k++) {
        const c = q[k],
          i = c % nx;
        for (const d of [i > 0 ? -1 : 0, i < nx - 1 ? 1 : 0, -nx, nx]) {
          const e = c + d;
          if (d && e >= 0 && e < nx * nz && free[e] && seen[e] === -2) {
            seen[e] = c;
            q.push(e);
          }
        }
      }
      const goal = q.find((c) => Math.hypot(X0 + (c % nx) * ST - CAMP.x, Z0 + Math.floor(c / nx) * ST - CAMP.z) < 11.5),
        way = [];
      for (let c = goal ?? -1; c >= 0; c = seen[c]) way.push([X0 + (c % nx) * ST, Z0 + Math.floor(c / nx) * ST]);
      /* pockets on the strip between ridge and ring that can be entered */ const strip = q.filter((c) => {
        const x = X0 + (c % nx) * ST,
          z = Z0 + Math.floor(c / nx) * ST;
        return z < -34 && z > -46 && x > -7 && side(x, z) < 0;
      }).length;
      const out = {
        leak: way
          .reverse()
          .filter((_, i) => i % 5 === 0)
          .map((p) => p.map((v) => +v.toFixed(1))),
        strip: strip * ST * ST,
        bad: [],
        outside: 0,
        inside: 0,
        ridge: 0,
        gate: 0,
        walks: [],
      };
      if (!only) {
        /* 2. and he walks, the guard away */ window.noBorder = true;
    /* nobody throws him out */ for (const m of g.session.regions[0].men) m.update = () => {};
        h.obstacles = h.obstacles.filter((o) => !o.his);
        const walk = (x, z, yaw, secs) => {
            h.teleport(x, z, yaw);
            const p = [[x, z]];
            dbg.force({
              moveX: Math.sin(yaw),
              moveY: -Math.cos(yaw),
              neckX: 0,
              neckY: 0,
              run: false,
              sneak: false,
              camX: 0,
              own: false,
            });
            for (let i = 0; i < secs * 60; i++) {
              g.step(1 / 60);
              if (i % 6 === 5) p.push([h.pos.x, h.pos.z]);
            }
            out.walks.push(p.filter((_, i) => i % 3 === 0));
            return p;
          },
          clear = (x, z) => solid.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + BODY + 0.05),
          judge = (kind, p, from) => {
            out[kind]++;
            for (let i = 1; i < p.length; i++) {
              const [x, z] = p[i],
                [a, b] = p[i - 1];
              if (camp(x, z) !== camp(a, b)) {
                if (atGate(x, z)) return void out.gate++;
                /* the line that says "camp" lies a little inside the southern stones; only who is well in has got through */ if (
                  Math.hypot(x - CAMP.x, z - CAMP.z) < 15.4 ||
                  Math.hypot(a - CAMP.x, b - CAMP.z) < 12
                )
                  return void out.bad.push([kind, from, p[p.length - 1].map((v) => +v.toFixed(1))]);
              }
              if (P.length && side(x, z) * side(a, b) < 0)
                return void out.bad.push(['over the ridge', from, [x, z].map((v) => +v.toFixed(1))]);
            }
          };
        for (let k = half; k < 72; k += 2) {
          const a = (k / 72) * Math.PI * 2;
          for (const [kind, from] of [
            ['outside', [25, 24, 23, 22, 21, 20]],
            ['inside', [13, 12, 11, 14, 10]],
          ]) {
            const d = from.find((d) => clear(CAMP.x + Math.sin(a) * d, CAMP.z + Math.cos(a) * d));
            if (!d) continue;
            const x = CAMP.x + Math.sin(a) * d,
              z = CAMP.z + Math.cos(a) * d;
            for (const turn of [-0.5, 0, 0.5])
              judge(kind, walk(x, z, a + (kind === 'outside' ? Math.PI : 0) + turn, 5), [k * 5, turn]);
          }
        }
        for (let i = 1; i < P.length; i++)
          for (let t = half * 0.25; t < 1; t += 0.5) {
            const x = P[i - 1].x + (P[i].x - P[i - 1].x) * t,
              z = P[i - 1].z + (P[i].z - P[i - 1].z) * t;
            for (const s of [-1, 1]) {
              const d = [3.4, 4, 4.6, 3].find((d) => clear(x + s * d, z));
              if (!d) continue;
              for (const turn of [-0.6, 0, 0.6])
                judge('ridge', walk(x + s * d, z, (-s * Math.PI) / 2 + turn, 5), [+x.toFixed(1), +z.toFixed(1), s, turn]);
            }
          }
      }
      return { ...out, solid: solid.filter((o) => o.x > X0 && o.x < X1 && o.z > Z0 && o.z < Z1).map((o) => [o.x, o.z, o.r]), P };
    },
    [only, half],
  );
  return { r, page, browser };
}
const [A, B] = await Promise.all((only ? [0] : [0, 1]).map(run)),
  { r, page } = A;
if (B)
  for (const k of ['outside', 'inside', 'ridge', 'gate', 'bad', 'walks'])
    r[k] = Array.isArray(r[k]) ? [...r[k], ...B.r[k]] : r[k] + B.r[k];
console.log(
  r.leak.length
    ? 'BAD  a way into the camp beside the gate: ' + JSON.stringify(r.leak.slice(-12))
    : 'ok   flooded from the nest, the gate shut: the camp stays dry',
);
console.log(r.strip > 0.5 ? 'BAD ' : 'ok  ', `ground between ridge and ring that can be entered: ${r.strip.toFixed(1)} m2`);
if (!only) {
  console.log(
    `walked: ${r.outside} from outside, ${r.inside} from inside, ${r.ridge} against the ridge; ${r.gate} went through the gate`,
  );
  for (const b of r.bad) console.log('BAD ', JSON.stringify(b));
}
if (process.argv.includes('--map')) {
  const l = (p) => p.map(([x, z]) => `${x.toFixed(2)},${z.toFixed(2)}`).join(' ');
  await page.setViewportSize({ width: 1020, height: 990 });
  await page.setContent(
    `<body style="margin:0;background:#fff"><svg width="1020" height="990" viewBox="-52 -76 68 66">${r.solid.map(([x, z, q]) => `<circle cx="${x}" cy="${z}" r="${q}" fill="#999"/>`).join('')}${r.walks.map((p) => `<polyline points="${l(p)}" fill="none" stroke="#0a58ca" stroke-width=".08" opacity=".6"/>`).join('')}<polyline points="${l(r.P.map((p) => [p.x, p.z]))}" fill="none" stroke="#c2410c" stroke-width=".3"/><polyline points="${l(r.leak)}" fill="none" stroke="red" stroke-width=".3"/></svg>`,
  );
  await page.screenshot({ path: 'captures/run5b/ring.png' });
}
const bad = !!r.leak.length || r.strip > 0.5 || r.bad.length > 0 || errors.length > 0;
console.log(bad ? 'not tight' : 'tight all round', '| console errors', errors.length, errors.join('\n').slice(0, 600));
await Promise.all([A, B].map((q) => q?.browser.close()));
process.exit(bad ? 1 : 0);
