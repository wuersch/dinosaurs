// Makes the mountain's rock (src/world/rock.ts) and writes public/assets/rock.bin. Run it after any change there or to the mountain, the falls or the tarn in lines.ts, or to the ground under it; `check` says when that was forgotten.
// usage: rock [--of=warm : the rock round the warm ground (src/world/warmrock.ts) instead, into warm.bin | --of=wall : the face of the camp's high ground (src/world/face.ts)] [--error=0.012: how far, in metres, the thinned skin may lie from the full one where he gets near it; at the back and on top it is four times that]
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { URL_ } from './lib.mjs';
import { keepLand, landNow, rockKey } from './rockkey.mjs';
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1],
  of = arg('of') ?? 'rock',
  err = +(process.argv.find((a) => a.startsWith('--error='))?.slice(8) ?? (process.argv.includes('--of=wall') ? 0.025 : 0.012)),
  high = of === 'wall',
  browser = await chromium.launch({ channel: 'chrome', headless: true }),
  page = await browser.newPage();
page.on('pageerror', (e) => console.log(e.message));
await page.goto(URL_ + 'LICENSE');
const r = await page.evaluate(async ([err, of, high]) => {
  const t0 = performance.now(),
    K = await import('/src/world/rock.ts'),
    { MeshoptSimplifier: M } = await import('/node_modules/three/examples/jsm/libs/meshopt_simplifier.module.js');
  await M.ready;
  const q = (of === 'warm' ? K.skin((await import('/src/world/warmrock.ts')).warm()) : high ? K.skin((await import('/src/world/face.ts')).face()) : K.skin()).geo,
    s = { pos: q.attributes.position.array, nor: q.attributes.normal.array, rock: q.attributes.aRock.array, beds: q.attributes.aBed.array, idx: new Uint32Array(q.index.array) },
    n = s.pos.length / 3,
    full = s.idx.length / 3,
    W = 6,
    A = new Float32Array(n * W);
  for (let i = 0; i < n; i++) A.set([s.nor[i * 3], s.nor[i * 3 + 1], s.nor[i * 3 + 2], s.rock[i * 4], s.rock[i * 4 + 1], s.beds[i] / 18], i * W);
  /* left out: what lies under the ground, and inside the hall what faces north, away from everybody who could look in */ const { heightAt } = await import('/src/world/terrain.ts'),
    { under } = await import('/src/world/warmland.ts'),
    /* a basin's wall counts as rock, not as land */ land = (x, z) => (of === 'warm' ? under(x, z, heightAt(x, z)) : heightAt(x, z)),
    { HALL } = await import('/src/world/lines.ts'),
    seen = [],
    /* nothing may hang in the air: beds that break off along their own lines leave slivers that touch nothing. Of the mountain only the one great piece stays; round the warm ground each rock and each rim is a piece of its own */ up = Int32Array.from({ length: n }, (_, i) => i),
    root = (v) => {
      while (up[v] !== v) v = up[v] = up[up[v]];
      return v;
    },
    sizes = new Map();
  for (let i = 0; i < s.idx.length; i += 3) for (const k of [1, 2]) up[root(s.idx[i])] = root(s.idx[i + k]);
  for (let i = 0; i < s.idx.length; i += 3) sizes.set(root(s.idx[i]), (sizes.get(root(s.idx[i])) ?? 0) + 1);
  const least = high ? 60 : of === 'warm' ? 700 : Math.max(...sizes.values()),
    loose = [...sizes.values()].filter((v) => v < least).length;
  for (let i = 0; i < s.idx.length; i += 3) {
    if (sizes.get(root(s.idx[i])) < least) continue;
    const t = [s.idx[i], s.idx[i + 1], s.idx[i + 2]],
      in_ = (v) => !high && s.pos[v * 3] > 0 && s.pos[v * 3] < HALL.b.x + 12.5 && s.pos[v * 3 + 1] < 12.5 && s.pos[v * 3 + 2] < -90.5 && s.pos[v * 3 + 2] > -113.5 && s.rock[v * 4 + 1] > 0.5;
    if (t.every((v) => s.pos[v * 3 + 1] < land(s.pos[v * 3], s.pos[v * 3 + 2]) - 0.3)) continue;
    if (t.every((v) => in_(v) && s.nor[v * 3 + 2] < -0.35)) continue;
    seen.push(...t);
  }
  const scale = M.getScale(s.pos, 3),
    near = Uint8Array.from({ length: n }, (_, v) => +(high ? true : of === 'warm' ? s.pos[v * 3] < 73.5 && s.pos[v * 3 + 2] > -105.5 && s.pos[v * 3 + 1] < 4.5 : s.pos[v * 3 + 1] < 15 && (s.pos[v * 3 + 2] > -94 || (s.pos[v * 3] > 43 && s.pos[v * 3 + 2] > -110)))),
    /* on a small face every corner shows, in a bed's line and where light meets shade */ weigh = high ? [0.12, 0.12, 0.12, 1.2, 0.5, 4] : [0.04, 0.04, 0.04, 0.05, 0.05, 1],
    [first] = M.simplifyWithAttributes(new Uint32Array(seen), s.pos, 3, A, W, [0.01, 0.01, 0.01, 0.02, 0.02, 0.5], near, 3000, (err * 4) / scale, []),
    [thin, e] = M.simplifyWithAttributes(first, s.pos, 3, A, W, weigh, null, 3000, err / scale, []),
    lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (const v of thin)
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], s.pos[v * 3 + k]);
      hi[k] = Math.max(hi[k], s.pos[v * 3 + k]);
    }
  const size = Math.max(...hi.map((h, k) => h - lo[k])),
    P = 9,
    lists = Array.from({ length: P }, () => []);
  for (let i = 0; i < thin.length; i += 3) {
    const x = (s.pos[thin[i] * 3] + s.pos[thin[i + 1] * 3] + s.pos[thin[i + 2] * 3]) / 3;
    lists[Math.min(P - 1, Math.floor(((x - lo[0]) / (hi[0] - lo[0])) * P))].push(thin[i], thin[i + 1], thin[i + 2]);
  }
  const pos = [],
    nor = [],
    inf = [],
    idx = [],
    parts = [];
  for (const l of lists) {
    const seen = new Map(),
      v0 = pos.length / 4,
      i0 = idx.length;
    for (const v of l) {
      if (!seen.has(v)) {
        seen.set(v, seen.size);
        for (let k = 0; k < 3; k++) {
          pos.push(Math.round(((s.pos[v * 3 + k] - lo[k]) / size) * 65535));
          nor.push(Math.round(s.nor[v * 3 + k] * 127));
        }
        pos.push(0);
        nor.push(0);
        inf.push(...[s.rock[v * 4], s.rock[v * 4 + 1], s.beds[v] / 18].map((q) => Math.round(Math.min(1, Math.max(0, q)) * 65535)), Math.round(s.rock[v * 4 + 3] * 65535));
      }
      idx.push(seen.get(v));
    }
    if (seen.size > 65535) throw new Error('part too large');
    parts.push([v0, seen.size, i0, l.length]);
  }
  return { full, loose, seen: seen.length / 3, e: e * scale, pos, nor, inf, idx, parts, low: lo, size, water: of === 'rock' ? K.water() : {}, ms: performance.now() - t0 };
}, [err, of, high]);
const ground = high ? null : await landNow(page, of);
await browser.close();
if (r.water.sunk) throw new Error(`the water lies in the rock at ${r.water.sunk} places`);
delete r.water.sunk;
const { pos, nor, inf, idx } = r;
let head = JSON.stringify({
  key: rockKey(of),
  parts: r.parts,
  corners: pos.length / 4,
  indices: idx.length,
  low: r.low,
  size: r.size,
  water: r.water,
});
while ((Buffer.byteLength(head) + 4) % 8) head += ' ';
const n = Buffer.alloc(4);
n.writeUInt32LE(Buffer.byteLength(head));
const B = (T, a) => Buffer.from(T.from(a).buffer),
  file = Buffer.concat([n, Buffer.from(head), B(Uint16Array, pos), B(Int8Array, nor), B(Uint16Array, inf), B(Uint16Array, idx)]);
writeFileSync(`public/assets/${of}.bin`, file);
if (ground) keepLand(of, ground);
console.log(
  `${r.full} triangles, ${r.loose} loose pieces left out, ${r.seen} of them can be seen, thinned to ${idx.length / 3} (at most ${r.e.toFixed(3)} m off), ${pos.length / 4} corners, ${(file.length / 1024).toFixed(0)} KB, made in ${(r.ms / 1000).toFixed(1)} s`,
);
