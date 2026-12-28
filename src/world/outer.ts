import * as THREE from 'three';
import { smooth } from '../core/rng';
import { inside, seg, type P2 } from './ground';
import { JAM, MOUNTAIN, OUTER, PAGES, SHORE_SIDE, WARM_EDGE, WARM_ROCKS, SLAB } from './lines';
import type { Sower } from './sow';
import { SPECIES } from './plants';
/** Where the world ends without a thing that ends it, the drawing runs out (user, 2026-12-28): fewer plants, only their outlines, no colour, then bare paper. He slows down, and goes along it. */
/** metres to the outer edge, negative inside */
export const outerDist = (x: number, z: number) => inside(x, z, OUTER.line);
const L = OUTER.line,
  paper = (i: number) => PAGES.some(([a, b]) => i >= a && i < b),
  span = (x: number, z: number, ok: (i: number) => boolean) => {
    let d = 99;
    for (let i = 0; i < L.length; i++) if (ok(i)) d = Math.min(d, seg(x, z, L[i]!, L[(i + 1) % L.length]!));
    return d;
  },
  /* the warm ground, its rocks and all behind them */ warm = (x: number, z: number) =>
    x < 45 || z > -70 ? 99 : Math.min(inside(x, z, WARM_EDGE), z + 84, ...WARM_ROCKS.map(([a, b, l]) => Math.hypot(x - a, z - b) - l)),
  /* rock keeps its colour, and the ground right at its foot */ rock = (x: number, z: number) =>
    14 * (1 - smooth(1, 11, inside(x, z, MOUNTAIN))) + 60 * (1 - smooth(0, 5, warm(x, z)));
/** Metres he still has to the end of the page */
export const pageEnd = (x: number, z: number) => span(x, z, paper);
/** The same for what is drawn, negative beyond it. Large where the land ends in something real: there nothing fades. */
export const pageDist = (x: number, z: number) => {
  const a = pageEnd(x, z);
  if (outerDist(x, z) < 0) return a + rock(x, z);
  /* past a corner it goes over into the side that stays */ return -a + 2 * a * smooth(0, 7, a - span(x, z, (i) => !paper(i))) + rock(x, z);
};
/** how much of what is planted there is left, 0..1 */
const left = (d: number) => smooth(-14, 5, d);
/** Takes out what the page has no room for any more. No trunk stands where he comes to a halt: there it would be the thing that stops him. */
export const stays = (d: number, dice: number, trunk: boolean) => d > 12 || (dice < left(d) * (trunk ? 0.8 : 1) && !(trunk && d < 3.2 && d > -1.6));
/** The same as a picture for the shaders, over the same ground as the colour: 0.5 at the end of the page, 16 m to each side of it */
export function pageMap(mid: { x: number; y: number }, size: number) {
  const N = 224,
    b = new Uint8Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++)
      b[j * N + i] = Math.max(0, Math.min(255, (pageDist(mid.x + ((i + 0.5) / N - 0.5) * size, mid.y + ((j + 0.5) / N - 0.5) * size) / 32 + 0.5) * 255));
  const t = new THREE.DataTexture(b, N, N, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
/** metres to the line on which the dead trees of the swamp's far shore stand */
export const shoreDist = (x: number, z: number) => (x < 25 || z < -40 ? 99 : span(x, z, (i) => i >= SHORE_SIDE[0] && i < SHORE_SIDE[1]));
/** The far shore of the swamp: dead cypresses, fallen ones between them. Here the land ends in something real */
export function farShore(f: Sower) {
  let since = 9,
    n = 0;
  for (let i = SHORE_SIDE[0]; i < SHORE_SIDE[1]; i++) {
    const a = L[i]!,
      b = L[i + 1]!,
      len = Math.hypot(b.x - a.x, b.z - a.z),
      /* inwards */ s = outerDist((a.x + b.x) / 2 - (b.z - a.z) / len, (a.z + b.z) / 2 + (b.x - a.x) / len) < 0 ? 1 : -1,
      nx = (-(b.z - a.z) / len) * s,
      nz = ((b.x - a.x) / len) * s,
      along = Math.atan2(-(b.z - a.z), b.x - a.x),
      at = (t: number, off: number): P2 => ({ x: a.x + ((b.x - a.x) * t) / len + nx * off, z: a.z + ((b.z - a.z) * t) / len + nz * off });
    for (let t = 0; t < len; t += 0.25, since += 0.25) {
      if (since < 2.5) continue;
      since = 0;
      n++;
      const p = at(t, 0),
        r = f.at(p.x, p.z, 'edge');
      if (Math.hypot(p.x - JAM.x, p.z - JAM.z) < 3.6) continue;
      const put = (s: string, q: P2, k: number, yaw = r.range(0, 6.28)) => f.set(s, q.x, q.z, k, r.pick(SPECIES[s]!.tints), yaw);
      /* beside the fisherman's slab there is no room for a trunk that lies, nor for a knee */ const near = (q: P2, d: number) => Math.hypot(q.x - SLAB.x, q.z - SLAB.z) < d,
        knee = at(t + 1.2, r.range(-0.3, 0.4));
      if (n % 3 === 0 && !near(p, 4)) put('log', p, r.range(1.5, 1.8), along + r.range(-0.25, 0.25));
      else put(n % 3 === 2 ? 'cypress' : 'snag', at(t, r.range(-0.7, 0)), r.range(0.7, 1));
      if (!near(knee, 2)) put('knees', knee, r.range(1.1, 1.6));
    }
    /* one closed row of bodies under all of it */ for (let t = 0; t < len; t += 0.9) {
      const p = at(t, 0);
      if (Math.hypot(p.x - JAM.x, p.z - JAM.z) > 2.6) f.solid.push({ ...p, r: 0.85, big: true, push: false });
    }
  }
}
