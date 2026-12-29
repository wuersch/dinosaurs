import { STREAM } from './stream';
import * as THREE from 'three';
import type { Work } from '../core/work';
import { clamp, lerp, smooth } from '../core/rng';
import { noise2, seg, type Ground } from './ground';
import { ARM, CAMP, CLEARING, DAMP, GLADE, HIGH, HOLLOW, HOME as O, LANES, POND, STALL, SWAMP, TO_SWAMP, WORLD } from './lines';
import { MARSH, marshMask } from './marsh';
import { outerDist } from './outer';
import { laneEdge, trodden, wayDist } from './ways';
import { earthAt, high, highDist, vergeEdge } from './high';
import { ROCK, bareAt, darkAt } from './stone';
import { WARM_BOX, glowAt, hotAt, under, warmFoot, warmLie } from './warmland';
export { noise2 };
/** Every region with land of its own. A new one is added here, and only here, to be walked on. */
const GROUNDS: (Ground & { surface?: (x: number, z: number) => number })[] = [MARSH, ROCK, STREAM];
export function pondDist(x: number, z: number) {
  const dx = x - POND.x,
    dz = (z - POND.z) * 1.3,
    a = Math.atan2(dz, dx);
  return Math.hypot(dx, dz) - POND.r * (1 + 0.13 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5));
}
export const heightAt = (x: number, z: number) => land(x, z);
/** side: the ground above the camp's face (0) or below it (1), also where the other one lies */
export function land(x: number, z: number, side?: 0 | 1) {
  const up = high(x, z, side);
  const r = Math.hypot(x, z);
  let h =
    (noise2(x * 0.16 + 9, z * 0.16) - 0.5) * 0.7 * smooth(3, 12, r) +
    smooth(13, 34, r) * 1.7 * (0.6 + 0.8 * noise2(x * 0.07, z * 0.07 + 4));
  {
    const d = Math.hypot(x - CAMP.x, z - CAMP.z);
    /* a hollow: a floor sunk between rocks, its rim a man's height above it */ const floor =
      0.35 + 1.9 * smooth(10.5, 18, d) + (noise2(x * 0.16 + 9, z * 0.16) - 0.5) * 0.25;
    h = h + (floor - h) * (1 - smooth(17, 26, d)) * up.rim;
    h += HIGH.up * up.lift;
  }
  const p = pondDist(x, z);
  h = h * smooth(0.2, 3.5, p) - 0.5 * smooth(0.9, -1.6, p);
  h = warmFoot(x, z, h);
  for (const g of GROUNDS) {
    const k = g === ROCK ? warmLie(x, z, g.mask(x, z)) : g.mask(x, z);
    if (k <= 0) continue;
    const to = lerp(h, g.height(x, z) + (g === ROCK ? HIGH.up * up.lift : 0), k);
    /* where running water meets the swamp, the deeper ground wins: it must not fill them up */ h = g.surface
      ? lerp(to, Math.min(h, to), marshMask(x, z))
      : to;
  }
  if (up.on > 0) {
    const d = Math.hypot(x - CAMP.x, z - CAMP.z),
      R = HIGH.round;
    h = lerp(h, R.y, up.on * 0.75 * smooth(R.from, R.to, d) * (1 - smooth(40, 52, d)) * smooth(-36, -28, x));
  }
  return h;
}
/** Surface of the water where a region has some, -Infinity elsewhere. The pond at home is only a puddle and does not count. */
export function waterAt(x: number, z: number, rim = 0.5) {
  for (const g of GROUNDS) {
    if (g.level === -Infinity && !g.surface) continue;
    if (g.mask(x, z) > rim) return g.surface ? g.surface(x, z) : g.level;
  }
  return -Infinity;
}
/** Metres of water over the ground, 0 on dry land. */
export const depthAt = (x: number, z: number) => {
  const w = waterAt(x, z, 0);
  return w > -Infinity ? Math.max(0, w - heightAt(x, z)) : 0;
};
/** metres from the edge of the first clearing, negative inside */
export function homeOut(x: number, z: number) {
  const r = Math.hypot(x, z),
    a = Math.atan2(z, x),
    /* no lobe to the south, it looked like a path that leads nowhere */ south = 1 - 0.85 * smooth(0.55, 0.95, z / (r || 1)),
    wob = 1 + 0.12 * Math.sin(a * 5) * south + 0.08 * Math.sin(a * 3 + 2);
  return r - wob / Math.hypot(Math.cos(a) / CLEARING.w, Math.sin(a) / CLEARING.d);
}
function openHome(x: number, z: number) {
  const { from, to } = CLEARING.bay;
  return Math.max(
    1 - smooth(-1.5, 0.1, homeOut(x, z)),
    1 - smooth(-0.2, 0.9, pondDist(x, z)),
    /* the bay gets fainter towards the trail */ (1 - smooth(0.9, 1.9, seg(x, z, from, to))) * (1 - 0.45 * smooth(from.z, to.z, z)),
  );
}
/** 0 off the trail .. 1 on it, everywhere. */
export function openness(x: number, z: number) {
  let o = openHome(x, z);
  const w = 0.8 * Math.sin(Math.atan2(z - CAMP.z, x - CAMP.x) * 5),
    g = 0.6 * Math.sin(Math.atan2(z - GLADE.z, x - GLADE.x) * 4);
  o = Math.max(
    o,
    1 - smooth(13.4 + w, 16.2 + w, Math.hypot(x - CAMP.x, z - CAMP.z)),
    1 - smooth(5.6 + g, 7.6 + g, Math.hypot(x - GLADE.x, z - GLADE.z)),
  );
  const wob = Math.sin((x + z) * 0.35) * 0.8;
  o = Math.max(o, trodden(x, z)[0]);
  o = Math.max(o, 1 - smooth(HOLLOW.r - 2, HOLLOW.r - 0.6, Math.hypot(x - HOLLOW.x + wob * 0.4, z - HOLLOW.z)));
  for (const g of GROUNDS) o = Math.max(o, g.open(x, z, g.mask(x, z)));
  return o;
}
/** The kept ground: discs joined by lanes, metres to the edge, negative inside. What is sown goes by it, so that ways and places stay clear. */
export function tendedEdge(x: number, z: number, trails = true) {
  let d = Math.hypot(x, z) - (WORLD - 3.5);
  d = Math.min(
    d,
    Math.hypot(x - CAMP.x, z - CAMP.z) - CAMP.r,
    Math.hypot(x - GLADE.x, z - GLADE.z) - GLADE.r,
    Math.hypot(x - STALL.x, z - STALL.z) - STALL.r,
    ...Object.values(LANES).map((l) => seg(x, z, O, l.to) - l.r),
  );
  d = Math.min(d, laneEdge(x, z, trails), Math.hypot(x - HOLLOW.x, z - HOLLOW.z) - HOLLOW.r);
  d = Math.min(d, Math.hypot(x - HIGH.court.x, z - HIGH.court.z) - HIGH.court.r);
  for (const g of GROUNDS) d = Math.min(d, g.edge(x, z));
  return d;
}
/** Where he can walk: the whole jungle up to its outer edge, and through the mountain and behind it. What is solid in there has a body. Water does not stop him, but for the lake of the warm ground and the arm behind the jam. */
export function edgeAt(x: number, z: number) {
  return Math.min(tendedEdge(x, z), outerDist(x, z));
}
/** and up to the face of the camp's high ground */
export const walkEdge = (x: number, z: number) => Math.min(edgeAt(x, z), vergeEdge(x, z));
/** Beside the camp's gate and along its rock face the land has changed: whoever or whatever a save from before leaves in the rock, behind the ring's stones or in the overgrown strip goes to the nearest place he can walk to */
export const reachable = (x: number, z: number, solid: { x: number; z: number; r: number }[]): [number, number] => {
  const good = (x: number, z: number, room: number) => walkEdge(x, z) < -room && highDist(x, z) > 1.5;
  if (x < -10.2 || x > 9 || z < -86 || z > -25 || highDist(x, z) < -3 || good(x, z, 0)) return [x, z];
  for (let r = 0.5; r < 14; r += 0.5)
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2,
        X = x + Math.sin(a) * r,
        Z = z + Math.cos(a) * r;
      if (good(X, Z, 0.7) && !solid.some((o) => Math.hypot(o.x - X, o.z - Z) < o.r + 1.7)) return [X, Z];
    }
  return [x, z];
};
/** Heading that leads straight out over the edge. */
export function edgeOut(x: number, z: number) {
  const e = 0.15;
  return Math.atan2(walkEdge(x + e, z) - walkEdge(x - e, z), walkEdge(x, z + e) - walkEdge(x, z - e));
}
/** how wet the ground is on the way to the swamp, before the swamp begins: more and more over the last twelve metres */
export const dampAt = (x: number, z: number) =>
  smooth(DAMP[0], DAMP[1], Math.hypot(x - SWAMP.x, z - SWAMP.z)) * smooth(4.2, 1.2, wayDist(TO_SWAMP, x, z));
export function* buildTerrain(): Work<THREE.PlaneGeometry> {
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
  const coarse = g.attributes.position as THREE.BufferAttribute,
    /* the warm ground, with its basins, needs smaller squares: each of its own is cut into nine */ F = 3,
    i0 = Math.ceil((WARM_BOX.x0 - x0) / cell),
    i1 = nx,
    j0 = Math.ceil((WARM_BOX.z0 - z0) / cell),
    j1 = Math.floor((WARM_BOX.z1 - z0) / cell),
    fx = (i1 - i0) * F,
    fz = (j1 - j0) * F,
    n0 = coarse.count,
    P = new Float32Array((n0 + (fx + 1) * (fz + 1)) * 3),
    idx: number[] = [],
    old = g.index!.array;
  P.set(coarse.array as Float32Array);
  for (let q = 0; q < old.length; q += 6) {
    const c = q / 6,
      i = c % nx,
      j = Math.floor(c / nx);
    if (i < i0 || i >= i1 || j < j0 || j >= j1) for (let k = 0; k < 6; k++) idx.push(old[q + k]!);
  }
  for (let j = 0; j <= fz; j++)
    for (let i = 0; i <= fx; i++) {
      const q = n0 + j * (fx + 1) + i;
      P.set([x0 + (i0 + i / F) * cell, 0, z0 + (j0 + j / F) * cell], q * 3);
      if (i < fx && j < fz) idx.push(q, q + fx + 1, q + 1, q + fx + 1, q + fx + 2, q + 1);
    }
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setIndex(idx);
  const p = g.attributes.position as THREE.BufferAttribute,
    o = new Float32Array(p.count * 4),
    t = new Float32Array(p.count * 2),
    warm = new Float32Array(p.count * 2),
    /* under a basin of rock the sheet lies lower, out of sight */ sheet = (x: number, z: number) => under(x, z, heightAt(x, z));
  for (let i = 0; i < p.count; i++) {
    if (i % 256 === 0) yield (0.8 * i) / p.count;
    const x = p.getX(i),
      z = p.getZ(i);
    p.setY(i, i < n0 ? heightAt(x, z) : sheet(x, z));
    const soil = earthAt(x, z);
    o[i * 4] = openness(x, z) * (1 - soil);
    o[i * 4 + 1] = pondDist(x, z);
    o[i * 4 + 2] = bareAt(x, z) * (1 - soil);
    o[i * 4 + 3] = darkAt(x, z);
    t[i * 2] = Math.max(trodden(x, z)[1], /* bare in the middle of it */ 0.9 * smooth(0.4, 0.55, noise2(x * 0.5 + 3, z * 0.5)) * smooth(0.3, 0.7, soil));
    t[i * 2 + 1] = dampAt(x, z);
    warm[i * 2] = glowAt(x, z);
    warm[i * 2 + 1] = warm[i * 2]! > 0 ? 1 - Math.min(1, hotAt(x, p.getY(i), z) / 1.6) : 0;
  }
  /* where it meets the large squares it follows their straight sides */ for (let j = 0; j <= fz; j++)
    for (let i = 0; i <= fx; i++) {
      const across = i === 0 && j % F,
        along = (j === 0 || j === fz) && i % F;
      if (!across && !along) continue;
      const q = n0 + j * (fx + 1) + i,
        w = across ? fx + 1 : 1,
        k = across || along || 0;
      p.setY(q, lerp(p.getY(q - k * w), p.getY(q + (F - k) * w), k / F));
    }
  g.setAttribute('aGround', new THREE.BufferAttribute(o, 4));
  /* the people's brown earth, and how wet it is before the swamp */ g.setAttribute('aTrod', new THREE.BufferAttribute(t, 2));
  /* the warm ground, and how near hot water is */ g.setAttribute('aWarm', new THREE.BufferAttribute(warm, 2));
  g.computeVertexNormals();
  /* the small squares have their slope from the land itself, so that no seam shows */ const N = g.attributes.normal as THREE.BufferAttribute,
    v = new THREE.Vector3();
  for (let i = n0; i < p.count; i++) {
    if (i % 256 === 0) yield 0.8 + (0.2 * (i - n0)) / (p.count - n0);
    const x = p.getX(i),
      z = p.getZ(i),
      e = cell / 2;
    v.set(sheet(x - e, z) - sheet(x + e, z), 2 * e, sheet(x, z - e) - sheet(x, z + e)).normalize();
    N.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
/** The sheet of water over the swamp, with its depth at every corner. */
export function buildBog() {
  const n = 208,
    L = 52,
    /* and along the arm that leaves it, in the same squares */ m =
      n + Math.ceil(((ARM[ARM.length - 1]!.x - 0.6 - SWAMP.x - L / 2) / L) * n),
    W = (L * m) / n,
    g = new THREE.PlaneGeometry(W, L, m, n);
  g.rotateX(-Math.PI / 2);
  g.translate(SWAMP.x + (W - L) / 2, SWAMP.level, SWAMP.z);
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
  /** Colour runs out from one place, as far as r by now, over all that `much` gives 0..1 for. box: x from, to, z from, to */
  flood(x: number, z: number, r: number, box: readonly [number, number, number, number], much: (x: number, z: number) => number, dt: number) {
    const N = Reveal.N,
      k = N / Reveal.SIZE,
      I = (v: number) => clamp(Math.round((v - Reveal.X + Reveal.SIZE / 2) * k - 0.5), 0, N - 1),
      J = (v: number) => clamp(Math.round((v - Reveal.Z + Reveal.SIZE / 2) * k - 0.5), 0, N - 1);
    for (let j = J(box[2]); j <= J(box[3]); j++)
      for (let i = I(box[0]); i <= I(box[1]); i++) {
        const X = (i + 0.5) / k + Reveal.X - Reveal.SIZE / 2,
          Z = (j + 0.5) / k + Reveal.Z - Reveal.SIZE / 2,
          q = j * N + i;
        if (Math.hypot(X - x, Z - z) > r) continue;
        const to = much(X, Z);
        if (this.v[q]! >= to) continue;
        this.v[q] = Math.min(to, this.v[q]! + 1.7 * dt);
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
