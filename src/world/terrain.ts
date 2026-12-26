import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/rng';
import { HOME as O, noise2, seg, type Ground, type P2 } from './ground';
import { MARSH, SWAMP } from './marsh';
import { ROCK, darkAt, rockEdgeBefore, rockMask } from './stone';
export { noise2 };
/** Every region with land of its own. A new one is added here, and only here, to be walked on. */
const GROUNDS: Ground[] = [MARSH, ROCK];
/** The world as the older plantings knew it. They are sown by asking the land, so it must keep giving them the same answers when a region is added. */
const BEFORE: Ground[] = [MARSH];
export const WORLD = 27; // playable radius
export const POND = { x: 11.5, z: -3.5, r: 4.3, level: -0.16 };
/** Trails leaving the clearing: angle, half width. North is -z, away from the camera. */
export const TRAILS = [
  { a: -0.32, w: 1.9 },
  { a: 2.75, w: 2.0 },
  { a: -2.1, w: 1.7 },
  { a: 0.13, w: 1.5 },
];
/** The caveman camp north-west, the old woman's glade west, a wide place on the way to the camp, and the overgrown path from the back of the camp down to the glade. */
export const CAMP = { x: -23.2, z: -39.7, r: 17 },
  GLADE = { x: -37, z: 15.3, r: 8.5 },
  STALL = { x: -8.8, z: -21.5 },
  BACK: P2[] = [
    { x: -39, z: 11 },
    { x: -46, z: -6 },
    { x: -46.5, z: -24 },
    { x: -37, z: -38 },
  ];
/** A step in the rock where that path leaves the camp: down it goes by itself, up it does not. (ux, uz) points down. */
export const LEDGE = (() => {
  const a = BACK[3]!,
    b = BACK[2]!,
    L = Math.hypot(b.x - a.x, b.z - a.z);
  return { x: a.x + ((b.x - a.x) / L) * 6.1, z: a.z + ((b.z - a.z) / L) * 6.1, ux: (b.x - a.x) / L, uz: (b.z - a.z) / L };
})();
/** metres past the ledge, negative in the camp; and metres to the side */
export const pastLedge = (x: number, z: number) => (x - LEDGE.x) * LEDGE.ux + (z - LEDGE.z) * LEDGE.uz;
export const besideLedge = (x: number, z: number) => Math.abs((x - LEDGE.x) * LEDGE.uz - (z - LEDGE.z) * LEDGE.ux);
export function pondDist(x: number, z: number) {
  const dx = x - POND.x,
    dz = (z - POND.z) * 1.3,
    a = Math.atan2(dz, dx);
  return Math.hypot(dx, dz) - POND.r * (1 + 0.13 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5));
}
export function heightAt(x: number, z: number) {
  const r = Math.hypot(x, z);
  let h =
    (noise2(x * 0.16 + 9, z * 0.16) - 0.5) * 0.7 * smooth(3, 12, r) +
    smooth(13, 34, r) * 1.7 * (0.6 + 0.8 * noise2(x * 0.07, z * 0.07 + 4));
  {
    const d = Math.hypot(x - CAMP.x, z - CAMP.z);
    /* a hollow: a floor sunk between rocks, its rim a man's height above it */ const floor =
      0.35 + 1.9 * smooth(10.5, 18, d) + (noise2(x * 0.16 + 9, z * 0.16) - 0.5) * 0.25;
    h = h + (floor - h) * (1 - smooth(17, 26, d));
  }
  {
    const s = pastLedge(x, z);
    if (s > 0 && s < 15) h -= 1.2 * smooth(0.1, 0.9, s) * (1 - smooth(6, 15, s)) * (1 - smooth(3.4, 5.6, besideLedge(x, z)));
  }
  const p = pondDist(x, z);
  h = h * smooth(0.2, 3.5, p) - 0.5 * smooth(0.9, -1.6, p);
  for (const g of GROUNDS) {
    const k = g.mask(x, z);
    if (k > 0) h = lerp(h, g.height(x, z), k);
  }
  return h;
}
/** Surface of the water where a region has some, -Infinity elsewhere. The pond at home is only a puddle and does not count. */
export function waterAt(x: number, z: number, rim = 0.5) {
  for (const g of GROUNDS) if (g.mask(x, z) > rim) return g.level;
  return -Infinity;
}
/** Metres of water over the ground, 0 on dry land. */
export const depthAt = (x: number, z: number) => {
  const w = waterAt(x, z, 0);
  return w > -Infinity ? Math.max(0, w - heightAt(x, z)) : 0;
};
/** The first clearing alone, as it was planted. Its layout must not change when the world around it grows. */
export function openHome(x: number, z: number) {
  const r = Math.hypot(x, z),
    wob = 1 + 0.16 * Math.sin(Math.atan2(z, x) * 5) + 0.1 * Math.sin(Math.atan2(z, x) * 3 + 2);
  let o = 1 - smooth(7.6 * wob, 9.6 * wob, r);
  for (const t of TRAILS) {
    const c = Math.cos(t.a),
      s = Math.sin(t.a),
      along = x * c + z * s,
      off = Math.abs(-x * s + z * c + Math.sin(along * 0.4) * 1.1);
    if (along > 0) o = Math.max(o, (1 - smooth(t.w * 0.75, t.w * 1.3, off)) * (1 - smooth(21, 24, along)));
  }
  return Math.max(o, 1 - smooth(-0.2, 0.9, pondDist(x, z)));
}
/** 0 off the trail .. 1 on it, everywhere. */
export const openBefore = (x: number, z: number) => openness(x, z, BEFORE);
export const edgeBefore = (x: number, z: number) => edgeAt(x, z, BEFORE);
export function openness(x: number, z: number, lands = GROUNDS) {
  let o = openHome(x, z);
  const w = 0.8 * Math.sin(Math.atan2(z - CAMP.z, x - CAMP.x) * 5),
    g = 0.6 * Math.sin(Math.atan2(z - GLADE.z, x - GLADE.x) * 4);
  o = Math.max(
    o,
    1 - smooth(13.4 + w, 16.2 + w, Math.hypot(x - CAMP.x, z - CAMP.z)),
    1 - smooth(5.6 + g, 7.6 + g, Math.hypot(x - GLADE.x, z - GLADE.z)),
    1 - smooth(2.0, 3.4, Math.hypot(x - STALL.x, z - STALL.z)),
  );
  for (const t of [TRAILS[2]!, TRAILS[1]!]) {
    const c = Math.cos(t.a),
      s = Math.sin(t.a),
      l = x * c + z * s;
    if (l > 18 && l < 40) o = Math.max(o, 1 - smooth(t.w * 0.75, t.w * 1.3, Math.abs(-x * s + z * c + Math.sin(l * 0.4) * 1.1)));
  }
  const wob = Math.sin((x + z) * 0.35) * 0.8;
  for (let i = 0; i < BACK.length - 1; i++) o = Math.max(o, 1 - smooth(1.1, 2.1, seg(x + wob, z - wob, BACK[i]!, BACK[i + 1]!)));
  for (const g of lands) o = Math.max(o, g.open(x, z, g.mask(x, z)));
  return o;
}
/** Where he can walk: discs joined by lanes. Negative inside, metres to the edge. */
export function edgeAt(x: number, z: number, lands = GROUNDS) {
  let d = Math.hypot(x, z) - (WORLD - 3.5);
  d = Math.min(
    d,
    Math.hypot(x - CAMP.x, z - CAMP.z) - CAMP.r,
    Math.hypot(x - GLADE.x, z - GLADE.z) - GLADE.r,
    Math.hypot(x - STALL.x, z - STALL.z) - 4.2,
    seg(x, z, O, CAMP) - 3.6,
    seg(x, z, O, GLADE) - 3.4,
  );
  for (let i = 0; i < BACK.length - 1; i++) d = Math.min(d, seg(x, z, BACK[i]!, BACK[i + 1]!) - 3.0);
  for (const g of lands) d = Math.min(d, g.edge(x, z));
  return d;
}
/** as it was before the two later ways: the caves are sown by it */
export const edgeOld = (x: number, z: number) => Math.min(edgeBefore(x, z), rockEdgeBefore(x, z));
/** Heading that leads straight out over the edge. */
export function edgeOut(x: number, z: number) {
  const e = 0.15;
  return Math.atan2(edgeAt(x + e, z) - edgeAt(x - e, z), edgeAt(x, z + e) - edgeAt(x, z - e));
}
export function buildTerrain() {
  // same lattice as the first clearing (92 m, 150 cells), grown to the west and north, and to the east for the swamp
  const cell = 92 / 150,
    W = 74,
    E = 58,
    NN = 130,
    x0 = -46 - W * cell,
    z0 = -46 - NN * cell,
    nx = 150 + W + E,
    nz = 150 + NN,
    g = new THREE.PlaneGeometry(nx * cell, nz * cell, nx, nz);
  g.rotateX(-Math.PI / 2);
  g.translate(x0 + (nx * cell) / 2, 0, z0 + (nz * cell) / 2);
  const p = g.attributes.position as THREE.BufferAttribute,
    o = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    p.setY(i, heightAt(x, z));
    o[i * 4] = openness(x, z);
    o[i * 4 + 1] = pondDist(x, z);
    o[i * 4 + 2] = rockMask(x, z);
    o[i * 4 + 3] = darkAt(x, z);
  }
  g.setAttribute('aGround', new THREE.BufferAttribute(o, 4));
  g.computeVertexNormals();
  return g;
}
/** The sheet of water over the swamp, with its depth at every corner. */
export function buildBog() {
  const n = 208,
    L = 52,
    g = new THREE.PlaneGeometry(L, L, n, n);
  g.rotateX(-Math.PI / 2);
  g.translate(SWAMP.x, SWAMP.level, SWAMP.z);
  const p = g.attributes.position as THREE.BufferAttribute,
    d = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) d[i] = SWAMP.level - heightAt(p.getX(i), p.getZ(i));
  g.setAttribute('aDepth', new THREE.BufferAttribute(d, 1));
  return g;
}
/** Where colour has washed in. One byte per cell: paper (0) .. wet front .. dry paint (1). */
export class Reveal {
  static N = 448;
  static SIZE = 235.2;
  /** middle of the sheet; the size of its cells and its western edge are what they always were */ static X = 25.2;
  static Z = -8.4;
  /** rows added in the north for the caves, in cells */ private static NORTH = 64;
  readonly v = new Float32Array(Reveal.N ** 2);
  private b = new Uint8Array(Reveal.N ** 2);
  readonly tex = new THREE.DataTexture(this.b, Reveal.N, Reveal.N, THREE.RedFormat);
  fraction = 0;
  constructor() {
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.tex.unpackAlignment = 1;
    this.tex.needsUpdate = true;
  }
  splash(x: number, z: number, r: number, rate: number, dt: number) {
    const N = Reveal.N,
      k = N / Reveal.SIZE,
      cx = (x - Reveal.X + Reveal.SIZE / 2) * k - 0.5,
      cz = (z - Reveal.Z + Reveal.SIZE / 2) * k - 0.5,
      R = r * k;
    for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(N - 1, cz + R); j++)
      for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(N - 1, cx + R); i++) {
        const d = Math.hypot(i - cx, j - cz) / R;
        if (d >= 1) continue;
        const q = j * N + i,
          t = 1 - d * d;
        if (this.v[q]! < 1) this.v[q] = Math.min(1, Math.max(this.v[q]!, Math.min(1, this.v[q]! + rate * dt * t)));
        this.b[q] = this.v[q]! * 255;
      }
    this.tex.needsUpdate = true;
  }
  /** The painted map as text for the save: 4 bits per other cell, run lengths, base64. */
  pack() {
    const N = Reveal.N,
      o: number[] = [];
    let last = -1,
      n = 0;
    const push = () => {
      while (n > 0) {
        const k = Math.min(16, n);
        o.push((last << 4) | (k - 1));
        n -= k;
      }
    };
    for (let j = 0; j < N; j += 2)
      for (let i = 0; i < N; i += 2) {
        const v = Math.round(this.v[j * N + i]! * 15);
        if (v !== last) {
          push();
          last = v;
        }
        n++;
      }
    push();
    let s = '';
    for (const b of o) s += String.fromCharCode(b);
    return btoa(s);
  }
  unpack(t: string) {
    const s = atob(t),
      N = Reveal.N;
    let c = 0,
      n = 0;
    for (let q = 0; q < s.length; q++) n += (s.charCodeAt(q) & 15) + 1;
    const H = Math.round(Math.sqrt(n));
    /* maps from before the caves are smaller and begin further south */ if (H > N / 2) return;
    for (let q = 0; q < s.length; q++) {
      const b = s.charCodeAt(q),
        v = (b >> 4) / 15;
      for (let k = (b & 15) + 1; k > 0 && c < H * H; k--, c++) {
        const j = Math.floor(c / H) * 2 + (H < N / 2 ? Reveal.NORTH : 0),
          i = (c % H) * 2;
        for (const [a, d] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ] as const) {
          const m = (j + d) * N + i + a;
          this.v[m] = v;
          this.b[m] = v * 255;
        }
      }
    }
    this.tex.needsUpdate = true;
  }
  fill(v: number) {
    this.v.fill(v);
    this.b.fill(v * 255);
    this.tex.needsUpdate = true;
  }
  /** every other cell that can be walked on; never changes, so it is looked up once */ private readonly cells =
    ((): Uint32Array => {
      const c: number[] = [],
        N = Reveal.N,
        k = Reveal.SIZE / N;
      for (let j = 0; j < N; j += 2)
        for (let i = 0; i < N; i += 2)
          if (edgeAt((i + 0.5) * k - Reveal.SIZE / 2 + Reveal.X, (j + 0.5) * k - Reveal.SIZE / 2 + Reveal.Z) < 1)
            c.push(j * N + i);
      return Uint32Array.from(c);
    })();
  /** Share of the walkable ground that is painted. */
  measure() {
    let n = 0;
    for (const q of this.cells) if (this.v[q]! > 0.5) n++;
    return (this.fraction = clamp(n / this.cells.length));
  }
}
