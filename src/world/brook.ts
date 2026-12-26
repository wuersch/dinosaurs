import * as THREE from 'three';
import type { Obstacle } from '../hero/hero';
import { Rng, clamp, smooth } from '../core/rng';
import { streamMaterial } from '../render/materials';
import { CROC, marshMask } from './marsh';
import { SPECIES, type Pen, type Species } from './plants';
import { BENDS, STEPSTONES, along, streamDist } from './stream';
import { rockMask } from './stone';
import { edgeAt, heightAt, openness } from './terrain';
import { FALLS, FORDS, CROSSPOST, LAWNS } from './lines';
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
/** a hewn plank that points: dir 1 to the right, -1 to the left; put() places a point of the picture on it */
const pointer = (P: Pen, r: Rng, y: number, dir: 1 | -1, tilt: number, w: number, h: number) => {
  const from = P.p.length,
    c = Math.cos(tilt),
    s = Math.sin(tilt),
    X = dir * 0.3;
  P.blob([0, 0, 0], [1, 1, 1], r, 0, 12, -9, 7);
  for (let i = from; i < P.p.length; i += 3) {
    const u = P.p[i]!,
      v = P.p[i + 1]!,
      k = Math.pow(Math.hypot(u, v) / Math.max(Math.abs(u), Math.abs(v), 1e-5), 0.85),
      a = u * k,
      tip = clamp((a * dir - 0.5) / 0.5),
      A = a * w,
      B = v * k * h * (1 + 0.22 * smooth(0, 0.15, tip) - 1.15 * tip);
    P.p[i] = X + A * c - B * s;
    P.p[i + 1] = y + A * s + B * c;
    P.p[i + 2] = 0.09 + P.p[i + 2]! * 0.05;
  }
  return (a: number, q: number, z = 0.155): [number, number, number] => [X + a * c - q * s, y + a * s + q * c, z];
};
Object.assign(SPECIES, {
  /** swamp to the right, the caves up and to the left, the camp down and to the left, as one sees it from the south */ crosspost:
    {
      look: stone(2.6, 0.9),
      variants: 1,
      radius: 0.32,
      tints: [4],
      build: (P, r) => {
        P.tube(
          [
            [0, -0.4, 0],
            [0.03, 1.2, 0],
            [-0.02, 2.55, 0],
            [-0.02, 2.62, 0],
          ],
          [0.13, 0.115, 0.1, 0.01],
          8,
          4,
          1,
          0.3,
          0.05,
        );
        for (const [x, z, k] of [
          [-0.26, 0.1, 0.24],
          [0.24, 0.16, 0.2],
          [0.05, 0.3, 0.17],
        ] as const)
          P.blob([x, 0.06, z], [k, k * 0.75, k], r, 0.08, 20, -0.3, 5, 5);
        /* the caves: a black hole with a fire in it */ let q = pointer(P, r, 2.2, ...CROSSPOST.arms.caves, 0.82, 0.34);
        P.blob(q(0.02, -0.02, 0.14), [0.36, 0.26, 0.03], r, 0.02, 13, -9, 4);
        P.blob(q(0.02, -0.07, 0.165), [0.13, 0.17, 0.03], r, 0, 5, -9, 3);
        P.blob(q(0.02, -0.12, 0.185), [0.07, 0.09, 0.025], r, 0, 7, -9, 3);
        /* the swamp: bulrushes over water */ q = pointer(P, r, 1.52, ...CROSSPOST.arms.swamp, 0.82, 0.34);
        for (const [x, h] of [
          [-0.3, 0.14],
          [-0.14, 0.2],
          [0.02, 0.12],
        ] as const) {
          P.tube([q(x, -0.14), q(x + 0.01, h)], [0.018, 0.014], 5, 18);
          P.blob(q(x + 0.01, h - 0.02, 0.165), [0.055, 0.105, 0.03], r, 0, 16, -9, 3);
        }
        for (const y of [-0.1, -0.18])
          P.tube(
            Array.from({ length: 12 }, (_, i) => q(-0.42 + i * 0.075, y + 0.028 * Math.sin(i * 1.9), 0.175)),
            Array.from({ length: 12 }, () => 0.032),
            5,
            3,
          );
        /* the camp: the drum */ q = pointer(P, r, 0.86, ...CROSSPOST.arms.camp, 0.8, 0.33);
        P.blob(q(0.02, -0.06, 0.14), [0.3, 0.2, 0.04], r, 0, 11, -9, 4);
        P.blob(q(0.02, 0.12, 0.165), [0.32, 0.09, 0.035], r, 0, 17, -9, 4);
        P.tube(
          [-0.25, -0.16, -0.07, 0.02, 0.11, 0.2, 0.29].map((x, i) => q(x, i % 2 ? 0.03 : -0.17, 0.19)),
          [0.022, 0.022, 0.022, 0.022, 0.022, 0.022, 0.022],
          5,
          9,
        );
      },
    },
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
/** The way through the ferns was cut later than the forest was sown, and the grass beside it lay bare. Low things where he walks and in front of whoever looks, trees only behind. */
export function meadow(items: Item[], solid: Obstacle[], r: Rng) {
  const put = (s: string, x: number, z: number, k: number, tint = SPECIES[s]!.tints[0]!, yaw = r.range(0, 6.28)) => {
      const i = { s, x, z, k, yaw, tint };
      items.push(i);
      here.push(i);
    },
    here = items.filter((i) => !i.dead && i.x > 0 && i.x < 66 && i.z > -66 && i.z < -20 && i.s !== 'pebble' && i.s !== 'litter');
  /* what the forest had put there already, right before the new grass */ for (const i of here)
    if (
      SPECIES[i.s]!.look.tall > 2.5 &&
      SPECIES[i.s]!.look.lean !== -1 &&
      LAWNS.some((l) => Math.abs(i.x - l.x) < l.r + 3.5 && i.z > l.z - 2 && i.z < l.z + l.r + 7)
    ) {
      i.dead = true;
      const n = solid.findIndex((o) => o.x === i.x && o.z === i.z);
      if (n >= 0) solid.splice(n, 1);
    }
  put('crosspost', CROSSPOST.x, CROSSPOST.z, 1.3, undefined, 0);
  solid.push({ x: CROSSPOST.x, z: CROSSPOST.z, r: 0.34, big: false, push: false });
  /* somewhere to look at in the middle of each */ for (const [x, z, k] of [
    [21.6, -41.2, 0.8],
    [41.8, -44.6, 0.9],
  ] as const) {
    put('rock', x, z, k, 6);
    put('rock', x + 0.95, z + 0.35, k * 0.5, 6);
    solid.push({ x, z, r: 0.85 * k, big: false, push: false });
    for (let i = 0; i < 5; i++) put('mushroom', x - 1 + 0.42 * i, z + 0.85 + 0.2 * Math.sin(i * 2), r.range(0.7, 1.3));
  }
  const tints = (s: string) => SPECIES[s]!.tints[Math.floor(r.next() * SPECIES[s]!.tints.length)]!,
    sow = (
      kinds: string[],
      n: number,
      gap: number,
      size: [number, number],
      ok: (x: number, z: number, e: number, front: boolean) => boolean,
    ) => {
      for (let t = 0, c = 0; t < n * 40 && c < n; t++) {
        const x = r.range(5, 60),
          z = r.range(-61, -27),
          u = r.next(),
          k = r.range(...size);
        if (rockMask(x, z) > 0.45 || marshMask(x, z) > 0.05 || streamDist(x, z) < 0.9 || openness(x, z) > 0.35) continue;
        if (Math.hypot(x - CROSSPOST.x, z - CROSSPOST.z - 1) < 2) continue;
        /* he can walk behind it: it must not hide him */ const front = [3, 6, 9, 12].some((d) =>
          [-3.5, 0, 3.5].some((s) => edgeAt(x + s, z - d) < 0),
        );
        if (!ok(x, z, edgeAt(x, z), front)) continue;
        if (here.some((i) => Math.hypot(i.x - x, i.z - z) < gap * (['grass', 'flower'].includes(i.s) ? 0.6 : 1))) continue;
        put(kinds[Math.floor(u * kinds.length)]!, x, z, k, tints(kinds[Math.floor(u * kinds.length)]!));
        c++;
      }
    },
    lawn = (x: number, z: number) => LAWNS.some((l) => Math.hypot(l.x - x, l.z - z) < l.r + 0.4);
  sow(['bigtree', 'treefern', 'treefern'], 26, 4.6, [0.85, 1.2], (_x, _z, e, front) => e > 3 && e < 12 && !front);
  sow(['youngfern', 'cycad'], 40, 2.7, [0.8, 1.25], (_x, _z, e, front) => e > 1.4 && e < 10 && !front);
  sow(['fern', 'broadleaf', 'fern'], 190, 1.75, [0.95, 1.7], (_x, _z, e) => e > 0.5 && e < 9);
  sow(['fern', 'horsetail', 'fern'], 70, 1.3, [0.5, 0.95], (_x, _z, e) => e > -0.4 && e < 2.5);
  sow(['fern'], 14, 2.6, [0.45, 0.7], (x, z, e) => lawn(x, z) && e < -0.6);
  sow(['grass', 'flower', 'grass', 'flower', 'grass'], 90, 0.95, [0.8, 1.5], (x, z) => lawn(x, z));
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
  const lift = heightAt(FALLS.x, FALLS.z);
  let s = 0;
  DROP.forEach(([o, y, w], i) => {
    const p = DROP[i - 1];
    if (p) s += Math.hypot(o - p[0], y - p[1]);
    const n = DROP[Math.min(DROP.length - 1, i + 1)]!,
      a = p ?? DROP[0]!;
    row(
      FALLS.x + 0.12 * Math.sin(y * 1.3),
      /* the ledges stand on the ground, so the water has to know how high that is */ y + 0.05 + lift * smooth(0.6, 1.4, y),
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
