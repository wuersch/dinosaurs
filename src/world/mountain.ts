import * as THREE from 'three';
import { clamp, lerp, smooth } from '../core/rng';
import type { Obstacle } from '../hero/hero';
import { CREST, FALLS, GATES, MOUNTAIN, SCARP, TARN } from './lines';
import { noise2, type P2 } from './ground';
import { heightAt } from './terrain';
/** The mountain over the hall and the tunnel, and the cliff round the outlook. Form only; where they are is in lines.ts. */
type P3 = [number, number, number];
const STEP = 0.42;
interface Foot extends P2 {
  /** metres along the line */ s: number;
  /** towards the inside */ nx: number;
  nz: number;
  /** how much room there is before the crest */ room: number;
  /** where the rock begins, below the ground on both sides */ y: number;
}
const curveOf = (l: P2[], closed: boolean) =>
  new THREE.CatmullRomCurve3(
    l.map((p) => new THREE.Vector3(p.x, 0, p.z)),
    closed,
    'centripetal',
  );
const onCrest = (p: P2): P2 => {
  const [a, b] = CREST,
    t = clamp((p.x - a.x) / (b.x - a.x));
  return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) };
};
/** a point every STEP metres. Inside is to the right of the line's direction, or towards the crest */
const feet = (l: P2[], closed: boolean): Foot[] => {
  const c = curveOf(l, closed);
  c.arcLengthDivisions = 1200;
  const L = c.getLength(),
    n = Math.round(L / STEP);
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = c.getPointAt(i / n),
      d = c.getTangentAt(i / n);
    let nx = -d.z,
      nz = d.x,
      room = 1;
    if (closed) {
      const q = onCrest(p);
      room = Math.hypot(q.x - p.x, q.z - p.z);
      nx = (q.x - p.x) / room;
      nz = (q.z - p.z) / room;
    }
    const y = Math.min(heightAt(p.x, p.z), heightAt(p.x - nx * 1.4, p.z - nz * 1.4)) - 0.5;
    return { x: p.x, z: p.z, s: (i / n) * L, nx, nz, room, y };
  });
};
const gap = (p: P2, g: (typeof GATES)[number]) => Math.hypot(p.x - g.x, p.z - g.z) / g.w;
/** its height over the ground is less in the west, where it runs out into the forest */
const west = (x: number) => 0.27 + 0.73 * smooth(-19, 5, x),
  /** the height where all its sides meet */ crest = (x: number) => 22.6 * (0.42 + 0.58 * smooth(-7, 9, x));
/** three walls with a ledge between each two: metres in from the foot, height; both before the roughness. v: 0..1 up its wall, or -1 on the flat */
const WALLS = [
    { d0: 0, d1: 0.7, rows: 26 },
    { d0: 4.2, d1: 5.4, rows: 9 },
    { d0: 8.8, d1: 10.2, rows: 9 },
  ],
  FLAT = 4;
const tops = (p: Foot): [number, number, number] => {
  const w = west(p.x),
    /* the water has cut a notch into every edge it runs over */ cut = p.z > -100 ? Math.exp(-(((p.x - FALLS.x) / 1.5) ** 2)) : 0;
  return [
    (11.2 + 1.8 * noise2(p.s * 0.17, 8) + 1.2 * Math.abs(Math.sin(p.s * 0.23))) * w - 1.5 * cut,
    (16.6 + 2 * noise2(p.s * 0.13, 21)) * w - 0.9 * cut,
    (21 + 2.6 * noise2(p.s * 0.1, 33)) * w - 0.5 * cut,
  ];
};
/** one column of the mountain from its foot to the crest: point, height of its wall, how far up it is */
const column = (p: Foot): { at: P3; h: number; v: number }[] => {
  const T = tops(p),
    base = heightAt(p.x, p.z),
    k = Math.min(1.25, p.room / 15.5),
    o: { at: P3; h: number; v: number }[] = [],
    at = (d: number, y: number, h: number, v: number) => o.push({ at: [p.x + p.nx * d, y, p.z + p.nz * d], h, v });
  let foot = p.y;
  for (const g of GATES) {
    const t = gap(p, g);
    if (t < 1) foot = Math.max(foot, base - 0.45 + g.h * Math.sqrt(1 - t * t * t));
  }
  WALLS.forEach((w, i) => {
    const from = i ? T[i - 1]! + 0.9 * west(p.x) : foot,
      to = Math.max(T[i]!, from + 0.3);
    for (let j = 0; j <= w.rows; j++) {
      const v = j / w.rows,
        y = lerp(from, to, v),
        /* pillars side by side, shells split off, a brow at the top */ bulge =
          0.75 * Math.pow(Math.abs(Math.sin(p.s * 0.62 + 1.3 * noise2(p.s * 0.2, 3 + i))), 0.6) +
          1.1 * (noise2(p.s * 0.28 + 9 + i * 5, y * 0.16) - 0.5) +
          0.35 * (noise2(p.s * 0.8, y * 0.5 + 4) - 0.5) -
          0.5 * smooth(0.72, 1, v) +
          (1 - smooth(0, 0.12, v)) * 0.35;
      at(lerp(w.d0, w.d1, v) * k - bulge * (i ? 0.9 : 1), y, Math.max(0.4, to - from), v);
    }
    /* the ledge behind it, or the crest */ const next = WALLS[i + 1]?.d0 ?? 15.5,
      up = WALLS[i + 1] ? to + 0.9 * west(p.x) : to + 0.7 * west(p.x);
    const n = WALLS[i + 1] ? FLAT : 11;
    for (let j = 1; j <= n; j++) {
      const t = j / (n + (WALLS[i + 1] ? 1 : 0)),
        d = lerp(w.d1, next, t) * k,
        x = p.x + p.nx * d,
        z = p.z + p.nz * d,
        /* the crest is one height where all columns meet */ flat = WALLS[i + 1] ? 0 : smooth(0.2, 1, t),
        y = lerp(lerp(to, up, t), crest(onCrest(p).x), flat) + 0.7 * west(p.x) * (noise2(x * 0.35, z * 0.35) - 0.5) * (1 - flat);
      /* the bed of the tarn */ const e = Math.hypot(x - TARN.x, z - TARN.z) - TARN.r;
      at(d, i > 1 ? lerp(crest(TARN.x) + 0.12 - 0.6 * smooth(0.3, -0.5, e), y, smooth(0.6, 2.2, e)) : y, 1, -1);
    }
  });
  return o;
};
/** the cliff under the outlook: a broken lip, and the wall down into the forest or the haze */
const brink = (p: Foot): { at: P3; h: number; v: number }[] => {
  const top =
      heightAt(p.x + p.nx * 1.3, p.z + p.nz * 1.3) + 0.05 + (p.z < -88 ? 0.42 : 0.1) * smooth(0.55, 0.8, noise2(p.s * 0.5, 71)),
    rows = 14,
    o: { at: P3; h: number; v: number }[] = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows,
      y = lerp(p.y, top, v),
      out =
        0.7 * Math.pow(Math.abs(Math.sin(p.s * 0.75 + 1.7 * noise2(p.s * 0.3, 13))), 0.6) +
        0.9 * (noise2(p.s * 0.4 + 30, y * 0.3) - 0.5) -
        0.35 * smooth(0.8, 1, v) +
        0.5 * (1 - v);
    o.push({ at: [p.x - p.nx * out, y, p.z - p.nz * out], h: top - p.y, v });
  }
  for (const [d, y] of [
    [0.45, 0.03],
    [0.95, -0.02],
    [1.5, -0.5],
  ] as const)
    o.push({ at: [p.x + p.nx * d, top + y, p.z + p.nz * d], h: 1, v: -1 });
  return o;
};
/** kind: 1 lifts off the page while he is behind it, 2 never does. aRock: height of the wall, how far up it (-1 on the flat), kind, metres along */
const skin = (feet: Foot[], of: typeof column, kind: number) => {
  const pos: number[] = [],
    inf: number[] = [],
    idx: number[] = [];
  let m = 0;
  feet.forEach((p, i) => {
    const c = of(p);
    m = c.length;
    c.forEach((q, j) => {
      pos.push(...q.at);
      inf.push(q.h, q.v, kind, p.s);
      if (i && j) {
        const a = i * m + j;
        idx.push(a - m - 1, a - 1, a - m, a - m, a - 1, a);
      }
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRock', new THREE.Float32BufferAttribute(inf, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};
export function buildMountain(add: (g: THREE.BufferGeometry, m: THREE.Material) => unknown, m: THREE.Material) {
  add(skin(feet(MOUNTAIN, true), column, 1), m);
  add(skin(feet(SCARP, false), brink, 2), m);
}
/** From the tarn over every step down to where the fall begins: points on the rock, half as wide as this */
export const upperWater = (): { at: P3; w: number; steep: number }[] => {
  const all = feet(MOUNTAIN, true),
    p = all.reduce((a, b) => (b.z > -100 && Math.abs(b.x - FALLS.x) < Math.abs(a.x - FALLS.x) ? b : a), all[0]!),
    c = column(p),
    o: { at: P3; w: number; steep: number }[] = [],
    top = crest(TARN.x);
  /* the tarn */ for (let i = 0; i <= 10; i++) {
    const u = -Math.cos((i / 10) * Math.PI);
    o.push({ at: [TARN.x, top, TARN.z + u * TARN.r], w: Math.max(0.5, Math.sqrt(1 - u * u) * TARN.r * 1.15), steep: 0.02 });
  }
  for (let i = c.length - 1; i > 0; i--) {
    const [x, y, z] = c[i]!.at;
    if (y < 7.9) break;
    if (z < TARN.z + TARN.r + 0.3 || y > top) continue;
    /* flat stretches lie on the rock, falls stand a little before it */ const wall = c[i]!.v >= 0;
    o.push({ at: [x, y + (wall ? 0.06 : 0.16), z + (wall ? 0.32 : 0)], w: 0.62, steep: wall ? 1 : 0.3 });
  }
  return o;
};
/** Bodies along the foot: with these alone nobody gets in but by its two holes, and nobody over the drop. */
export const rocks = (): Obstacle[] => {
  const o: Obstacle[] = [];
  const along = (l: P2[], closed: boolean, r: number, into: number) => {
    let last = -9;
    for (const p of feet(l, closed)) {
      if (p.s - last < 1.15) continue;
      const g = closed ? Math.min(...GATES.map((q) => (gap(p, q) - 1) * q.w)) : 1;
      if (g < 0.15) continue;
      last = p.s;
      o.push({ x: p.x + p.nx * into, z: p.z + p.nz * into, r, big: true, push: false });
    }
  };
  along(MOUNTAIN, true, 0.95, 0.35);
  along(SCARP, false, 0.5, 0.1);
  return o;
};
