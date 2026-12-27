import * as THREE from 'three';
import { type Rng, clamp, smooth } from '../core/rng';
import { streamMaterial } from '../render/materials';
import { marshMask } from './marsh';
import { SPECIES, type Pen, type Species } from './plants';
import { BENDS, STEPSTONES, streamDist } from './stream';
import { woods } from './dressing';
import { theFall, upperWater } from './mountain';
import type { Sower } from './sow';
import { rockMask } from './stone';
import { edgeAt, heightAt, openness } from './terrain';
import { FALLS, FORDS, CROSSPOST, LAWNS, MOUTH_WIDE } from './lines';
import { trailDist } from './ways';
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
/** What grows and lies along it. More stone at the top, more green towards the swamp. Every piece of the stream throws its own dice. */
export function brook(f: Sower) {
  const { solid } = f,
    put = (s: string, x: number, z: number, k: number, tint = SPECIES[s]!.tints[0]!, yaw?: number) =>
      f.grow(s, x, z, k, tint, yaw);
  if (theFall()) {
    /* what has come down with the water, and what likes the spray */ for (const [s, x, z, k] of [
      ['fern', 29.0, -80.9, 0.75],
      ['fern', 36.9, -80.9, 0.95],
      ['fern', 38.6, -81.7, 1.1],
      ['grass', 30.0, -80.3, 1.1],
      ['grass', 35.9, -80.1, 1.2],
      ['horsetail', 36.2, -79.8, 0.8],
    ] as const)
      put(s, x, z, k);
  } else put('ledges', FALLS.x, FALLS.z, 1, undefined, 0);
  solid.push(
    { x: FALLS.x - 1.6, z: FALLS.z + 1.8, r: 1.6, big: true, push: false },
    { x: FALLS.x + 1.6, z: FALLS.z + 1.8, r: 1.6, big: true, push: false },
  );
  for (const q of STEPSTONES) put('flatstone', q.x, q.z, q.r);
  for (const q of BENDS) {
    /* where it opens the swamp's own plants take over */ if (marshMask(q.x, q.z) > 0.6) continue;
    const r = f.at(q.x, q.z, BANKS.dice);
    for (let n = Math.floor(BANKS.each + r.next()); n > 0; n--) {
      const side = r.next() < 0.5 ? -1 : 1,
        /* metres from the source */ green = smooth(7, 44, q.s),
        ford = Math.min(...FORDS.map((f) => Math.hypot(f.x - q.x, f.z - q.z))) < 3.4,
        at = (d: number): [number, number] => {
          const l = r.range(-0.3, 0.3);
          return [q.x - q.dz * side * (q.w + d) + q.dx * l, q.z + q.dx * side * (q.w + d) + q.dz * l];
        },
        u = r.next();
      if (theFall() && Math.hypot(q.x - FALLS.x, q.z - FALLS.z) < 6 && u < 0.36) continue;
      if (u < 0.26 - 0.05 * green) put('rock', ...at(r.range(-0.1, 0.35)), ford ? r.range(0.16, 0.26) : r.range(0.2, 0.55), 6);
      else if (u < 0.485) put('pebble', ...at(r.range(-0.9, 0.7)), r.range(0.8, 1.8));
      else if (ford) continue;
      else if (r.next() > 0.25 + 0.75 * green) {
        if (r.next() < 0.4) put('grass', ...at(r.range(0.4, 1.4)), r.range(0.7, 1.3));
      } else if (u < 0.69)
        put('fern', ...at(r.range(0.8, 2.4)), r.range(0.5, 1.15), SPECIES.fern!.tints[r.next() < 0.5 ? 0 : 1]!);
      else if (u < 0.84) put('horsetail', ...at(r.range(0.1, 0.7)), r.range(0.6, 1.0));
      else put('grass', ...at(r.range(0.2, 1.2)), r.range(0.8, 1.5));
    }
  }
}
/** things on each piece of its banks */ const BANKS = { dice: 'banks 5163', each: 3.6 };
/** The forest on both sides of the way through the ferns. Low things where he walks and in front of whoever looks, trees only behind. */
export function meadow(f: Sower) {
  const { solid } = f;
  f.set('crosspost', CROSSPOST.x, CROSSPOST.z, 1.3, SPECIES.crosspost!.tints[0]!, 0);
  solid.push({ x: CROSSPOST.x, z: CROSSPOST.z, r: 0.34, big: false, push: false });
  /* somewhere to look at in the middle of each */ for (const [x, z, k] of [
    [21.6, -41.2, 0.8],
    [41.8, -44.6, 0.9],
  ] as const) {
    f.grow('rock', x, z, k, 6);
    f.grow('rock', x + 0.95, z + 0.35, k * 0.5, 6);
    solid.push({ x, z, r: 0.85 * k, big: false, push: false });
    for (let i = 0; i < 5; i++) {
      const mx = x - 1 + 0.42 * i,
        mz = z + 0.85 + 0.2 * Math.sin(i * 2);
      f.grow('mushroom', mx, mz, f.at(mx, mz, 'size').range(0.7, 1.3), SPECIES.mushroom!.tints[0]!);
    }
  }
  const sow = (
      name: string,
      kinds: string[],
      dice: number,
      tries: number,
      gap: number,
      size: [number, number],
      ok: (x: number, z: number, e: number) => boolean,
    ) =>
      f.sow({
        name: 'east ' + name,
        dice,
        tries,
        area: [5, 60, -61, -27],
        kinds,
        size,
        ok: (x, z) =>
          rockMask(x, z) < 0.45 &&
          marshMask(x, z) < 0.05 &&
          streamDist(x, z) > 0.9 &&
          openness(x, z) < 0.35 &&
          Math.hypot(x - CROSSPOST.x, z - CROSSPOST.z - 1) > 2 &&
          ok(x, z, edgeAt(x, z, false))
            ? 1
            : 0,
        gap: (x, z) =>
          !f
            .near(x, z, gap)
            .some(
              (i) =>
                !['pebble', 'litter'].includes(i.s) &&
                Math.hypot(i.x - x, i.z - z) < gap * (['grass', 'flower'].includes(i.s) ? 0.6 : 1),
            ),
        put: (s, x, z, k, r: Rng) => f.grow(s, x, z, k, r.pick(SPECIES[s]!.tints)),
      }),
    lawn = (x: number, z: number) => LAWNS.some((l) => Math.hypot(l.x - x, l.z - z) < l.r + 0.4),
    /* behind the ways and east of them: a tree further west would stand before him */ grove = (x: number, z: number) =>
      x > 34 && (z < -48 || x > 46);
  sow(
    'trees',
    ['bigtree', 'treefern', 'treefern'],
    1,
    0.0406,
    4.6,
    [0.85, 1.2],
    (x, z, e) => e > 3 && trailDist(x, z) > 2.2 && grove(x, z) && woods('bigtree', x, z),
  );
  sow(
    'young trees',
    ['youngfern', 'cycad'],
    4,
    0.0729,
    2.7,
    [0.8, 1.25],
    (x, z, e) => e > 1.4 && trailDist(x, z) > 2.2 && grove(x, z) && woods('cycad', x, z),
  );
  sow('ferns', ['fern', 'broadleaf', 'fern'], 175, 0.393, 1.75, [0.95, 1.7], (_x, _z, e) => e > 0.5);
  sow('low ferns', ['fern', 'horsetail', 'fern'], 25, 0.319, 1.3, [0.5, 0.95], (_x, _z, e) => e > -0.4 && e < 2.5);
  sow('lawn ferns', ['fern'], 9, 0.48, 2.6, [0.45, 0.7], (x, z, e) => lawn(x, z) && e < -0.6);
  sow('lawns', ['grass', 'flower', 'grass', 'flower', 'grass'], 78, 1.46, 0.95, [0.8, 1.5], (x, z) => lawn(x, z));
}
/** One sheet of water: down the cliff in three steps, and away. */
export function buildStream(scene: THREE.Scene) {
  const pos: number[] = [],
    inf: number[] = [],
    foam: number[] = [],
    idx: number[] = [],
    M = 16,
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
  const lift = heightAt(FALLS.x, FALLS.z),
    fall = theFall(),
    above = fall ? [] : upperWater();
  let s = 0;
  if (fall) {
    for (const [y, z, w] of fall.tarn) row(FALLS.x, y, z, 1, 0, w, z, 0.03);
    const B = BENDS[0]!,
      end = fall.fall[fall.fall.length - 1]!,
      /* the curve at the bottom: down first, then out along the river */ path = [...fall.fall],
      n = 12;
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        at = (a: number, c: number, b: number) => a * (1 - t) ** 2 + 2 * c * t * (1 - t) + b * t * t;
      path.push([at(end[0], B.y + 0.06, B.y), at(end[1], end[1] + 0.12, B.z), end[2]]);
    }
    path.forEach(([y, z, w], i) => {
      const p = path[i - 1],
        q = path[i + 1] ?? p!,
        /* 0 as it falls, 1 where it is the river */ t = Math.max(0, (i - fall.fall.length + 1) / n),
        k = t * t * (3 - 2 * t);
      if (p) s += Math.hypot(y - p[0], z - p[1]);
      row(FALLS.x, y, z, 1, 0, w, s, Math.max(0.03, i < 2 ? 0.03 : (1 - k) * Math.min(1, Math.abs(q[0] - y) / Math.max(0.01, Math.abs(q[1] - z)))));
      if (!i) idx.length -= M * 6;
      if (t)
        for (let j = 0; j <= M; j++) {
          const v = pos.length / 3 - M - 1 + j,
            u = (j / M) * 2 - 1,
            W = B.w * 1.55,
            X = B.x + B.dz * u * W,
            Z = B.z - B.dx * u * W;
          pos[v * 3] = pos[v * 3]! + (X - pos[v * 3]!) * k;
          pos[v * 3 + 2] = pos[v * 3 + 2]! + (Z - B.z) * k;
          inf[v * 4 + 1] = inf[v * 4 + 1]! + (u * W - inf[v * 4 + 1]!) * k;
          inf[v * 4 + 2] = inf[v * 4 + 2]! + (B.y - heightAt(X, Z) - inf[v * 4 + 2]!) * k;
          foam[v] = smooth(0, 0.6, t);
        }
    });
  }
  above.forEach(({ at: [x, y, z], w, steep }, i) => {
    const p = above[i - 1]?.at;
    if (p) s += Math.hypot(x - p[0], y - p[1], z - p[2]);
    row(x, y, z, 1, 0, w, s, steep);
  });
  if (!fall) DROP.forEach(([o, y, w], i) => {
    /* its first bit is in the rock */ if (!i) return;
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
  BENDS.forEach((q, i) => {
    const n = -q.dz,
      m = q.dx;
    /* below nothing: how far it has come to rest in the swamp; there it loses its white strokes and then itself */ row(
      q.x,
      q.y,
      q.z,
      -n,
      -m,
      q.w * 1.55,
      s + q.s,
      -smooth(MOUTH_WIDE.over + 1, 0, BENDS[BENDS.length - 1]!.s - q.s),
    );
    if (fall) for (let j = 0; j <= M; j++) foam[pos.length / 3 - 1 - j] = 1 - smooth(0, 2.4, q.s);
    /* the pool under it is not one skin with the fall */ else if (!i) idx.length -= M * 6;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRun', new THREE.Float32BufferAttribute(inf, 4));
  g.setAttribute('aFoam', new THREE.Float32BufferAttribute(Array.from({ length: pos.length / 3 }, (_, i) => foam[i] ?? 0), 1));
  g.setIndex(idx);
  const q = new THREE.Mesh(g, streamMaterial());
  q.frustumCulled = false;
  scene.add(q);
}
