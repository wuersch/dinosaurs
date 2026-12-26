import * as THREE from 'three';
import type { Obstacle } from '../hero/hero';
import { Rng, smooth } from '../core/rng';
import { streamMaterial } from '../render/materials';
import { CROC } from './marsh';
import { SPECIES, type Species } from './plants';
import { BENDS, FALLS, FORDS, STEPSTONES, along, streamDist } from './stream';
import { heightAt } from './terrain';
interface Item {
  dead?: boolean;
  s: string;
  x: number;
  z: number;
  k: number;
  yaw: number;
  tint: number;
}
const stone = (tall: number, hull = 1) => ({
  stiff: 1,
  tall,
  veins: 0,
  hull,
  lean: -1,
});
/** out from the cliff and up: the line the water takes down it. lip = where it leaves the rock */
const DROP: [number, number, number][] = [
  /* out, height, half width */ [-0.9, 7.5, 0.5],
  [0.35, 7.35, 0.55],
  [0.75, 6.9, 0.55],
  [0.95, 5.2, 0.6],
  [1.05, 4.55, 0.7],
  [1.75, 4.4, 0.78],
  [2.1, 4.0, 0.78],
  [2.25, 2.75, 0.85],
  [2.35, 2.2, 0.95],
  [3.0, 2.05, 1.0],
  [3.3, 1.7, 1.0],
  [3.45, 0.75, 1.1],
  [3.55, 0.5, 1.2],
];
Object.assign(SPECIES, {
  ledges: {
    look: stone(4.5, 1.2),
    variants: 1,
    radius: 0,
    tints: [20],
    build: (P, r) => {
      for (const [y, z, w, d, h] of [
        [6.7, -0.5, 1.5, 1.3, 0.75],
        [3.7, 0.65, 1.75, 1.35, 0.8],
        [1.35, 1.9, 2.0, 1.35, 0.85],
      ] as const) {
        P.blob([0, y, z], [w, h, d], r, 0.06, 20, -9, 9, 8);
        P.blob([-w * 0.95, y - 0.5, z - 0.2], [w * 0.55, h * 1.1, d * 0.8], r, 0.08, 20, -9, 7, 7);
        P.blob([w * 0.98, y - 0.25, z - 0.3], [w * 0.5, h * 1.25, d * 0.75], r, 0.08, 20, -9, 7, 7);
        P.blob([0.2, y - 1.35, z - 0.5], [w * 1.15, 1.2, d * 0.8], r, 0.06, 21, -9, 7, 6);
      }
      for (const [x, z, k] of [
        [-2.5, 2.9, 0.75],
        [2.7, 2.6, 0.9],
        [-1.9, 4.1, 0.42],
        [2.1, 4.0, 0.5],
      ] as const)
        P.blob([x, k * 0.4, z], [k, k * 0.75, k * 0.85], r, 0.1, 20, -0.3, 7, 7);
    },
  },
  flatstone: {
    look: stone(0.4, 0.8),
    variants: 3,
    radius: 0,
    tints: [20],
    build: (P, r) => P.blob([0, 0.12, 0], [1.12, 0.32, 0.95], r, 0.07, 20, -9, 7, 1),
  },
} satisfies Record<string, Species>);
/** What grows and lies along it. More stone at the top, more green towards the swamp. Last of all, by dice of its own. */
export function brook(items: Item[], solid: Obstacle[], r: Rng) {
  const wet = (i: { x: number; z: number }) =>
    streamDist(i.x, i.z) < 0.45 || Math.hypot(i.x - FALLS.x, i.z - FALLS.z - 1.6) < 3.4;
  for (const i of items)
    /* and the reeds before the crocodile's nose: she is to be seen */ if (
      wet(i) ||
      (i.s === 'bulrush' && Math.hypot(i.x - CROC.x - 1.2, i.z - CROC.z - 3.2) < 3.6)
    )
      i.dead = true;
  for (let i = solid.length - 1; i >= 0; i--) if (wet(solid[i]!)) solid.splice(i, 1);
  const put = (s: string, x: number, z: number, k: number, yaw = r.range(0, 6.28), tint = SPECIES[s]!.tints[0]!) =>
    items.push({ s, x, z, k, yaw, tint });
  put('ledges', FALLS.x, FALLS.z, 1, 0);
  solid.push(
    { x: FALLS.x - 1.6, z: FALLS.z + 1.8, r: 1.6, big: true, push: false },
    { x: FALLS.x + 1.6, z: FALLS.z + 1.8, r: 1.6, big: true, push: false },
  );
  for (const q of STEPSTONES) put('flatstone', q.x, q.z, q.r);
  for (let i = 0; i < 330; i++) {
    const t = r.next(),
      q = along(t),
      side = r.next() < 0.5 ? -1 : 1,
      green = smooth(0.12, 0.75, t),
      ford = Math.min(...FORDS.map((f) => Math.hypot(f.x - q.x, f.z - q.z))) < 3.4,
      at = (d: number): [number, number] => [q.x - q.dz * side * (q.w + d), q.z + q.dx * side * (q.w + d)],
      u = r.next();
    if (u < 0.3 - 0.12 * green)
      put('rock', ...at(r.range(-0.1, 0.35)), ford ? r.range(0.16, 0.26) : r.range(0.2, 0.55), undefined, 6);
    else if (u < 0.46) put('pebble', ...at(r.range(-0.9, 0.7)), r.range(0.8, 1.8));
    else if (ford) continue;
    else if (r.next() > 0.25 + 0.75 * green) {
      if (r.next() < 0.4) put('grass', ...at(r.range(0.4, 1.4)), r.range(0.7, 1.3));
    } else if (u < 0.68) put('fern', ...at(r.range(0.8, 2.4)), r.range(0.5, 1.15), undefined, SPECIES.fern!.tints[i % 2]!);
    else if (u < 0.8) put('horsetail', ...at(r.range(0.1, 0.7)), r.range(0.6, 1.0));
    else put('grass', ...at(r.range(0.2, 1.2)), r.range(0.8, 1.5));
  }
}
/** One sheet of water: down the cliff in three steps, and away. */
export function buildStream(scene: THREE.Scene) {
  const pos: number[] = [],
    inf: number[] = [],
    idx: number[] = [],
    M = 10,
    row = (x: number, y: number, z: number, nx: number, nz: number, w: number, s: number, steep: number) => {
      for (let j = 0; j <= M; j++) {
        const u = (j / M) * 2 - 1,
          X = x + nx * u * w,
          Z = z + nz * u * w;
        pos.push(X, y, Z);
        /* metres down, metres across, depth, how steep */ inf.push(
          s,
          u * w,
          steep > 0 ? (1 - Math.abs(u)) * 0.4 : y - heightAt(X, Z),
          steep,
        );
      }
      const k = pos.length / 3 / (M + 1) - 1;
      if (k)
        for (let j = 0; j < M; j++)
          idx.push(
            (k - 1) * (M + 1) + j,
            k * (M + 1) + j,
            (k - 1) * (M + 1) + j + 1,
            (k - 1) * (M + 1) + j + 1,
            k * (M + 1) + j,
            k * (M + 1) + j + 1,
          );
    };
  let s = 0;
  DROP.forEach(([o, y, w], i) => {
    const p = DROP[i - 1];
    if (p) s += Math.hypot(o - p[0], y - p[1]);
    const n = DROP[Math.min(DROP.length - 1, i + 1)]!,
      a = p ?? DROP[0]!;
    row(
      FALLS.x + 0.12 * Math.sin(y * 1.3),
      y + 0.05,
      FALLS.z + o,
      1,
      0,
      w,
      s,
      0.25 + 0.75 * smooth(0.4, 1.6, (a[1] - n[1]) / Math.max(0.1, n[0] - a[0])),
    );
  });
  const g0 = pos.length / 3 / (M + 1);
  BENDS.forEach((q, i) => {
    const n = -q.dz,
      m = q.dx;
    row(q.x, q.y, q.z, -n, -m, q.w * 1.55, s + q.s, 0);
    /* the pool under it is not one skin with the fall */ if (!i) idx.length = (g0 - 1) * M * 6;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRun', new THREE.Float32BufferAttribute(inf, 4));
  g.setIndex(idx);
  const q = new THREE.Mesh(g, streamMaterial());
  q.frustumCulled = false;
  scene.add(q);
}
