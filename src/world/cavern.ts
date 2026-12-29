import * as THREE from 'three';
import { Rng, clamp, smooth } from '../core/rng';
import { cliffMaterial, geyserMaterial, poolMaterial, volcanoMaterial } from '../render/materials';
import { SPECIES, type Species } from './plants';
import { seg } from './ground';
import { tendedEdge, heightAt, noise2 } from './terrain';
import { dry } from './dressing';
import { SMALL, type Sower } from './sow';
import { BED, FIRE, GEYSERS, HEARTH, SEAT, TOADSTOOLS, TOY, bareAt, bywayEdge, mountDist } from './stone';
import { wayDist, trailDist } from './ways';
import { WARM_BOX as BOX, rimNear, warmMask, warmWater } from './warmland';
import { rockTop } from './warmrock';
import { buildMountain, rocks } from './mountain';
import { bedAt, lean, relief } from './rock';
import { DOORWAY, FALLS, TO_CAVES, TO_MOUTH, HALL, MOUTH, OUTLOOK, PLUG, SPRINGS, VIEW, WALL, WAYMARKS, BOWL, STUMP, VENT, CLIFFS } from './lines';
type P3 = [number, number, number];
const G = 20,
  B = 21,
  GLOW = 22,
  RED = 24,
  stone = (tall: number, hull = 1.15) => ({ stiff: 1, tall, veins: 0, hull, lean: -1 });
const KIND: Record<string, Species> = {
  // what is left standing of the mountain's own beds: thick ones and thin ones, wider at the top than at the foot
  dome: {
    look: stone(5.5, 1.5),
    variants: 3,
    radius: 2.6,
    tints: [G],
    build: (P, r) => {
      let y = -0.5,
        x = 0;
      const n = 5;
      for (let i = 0; i < n; i++) {
        const soft = i % 2 === 1,
          h = soft ? r.range(0.5, 0.75) : r.range(1.25, 1.75),
          w = (soft ? 1.65 : 2.1) + 0.16 * i + r.range(-0.12, 0.2);
        x += r.range(-0.16, 0.16);
        P.blob([x, y + h / 2, r.range(-0.1, 0.1)], [w, h * 0.72, w * 0.84], r, 0.06, G, -0.6, 10, 14);
        y += h * 0.88;
      }
      for (let k = 0; k < 4; k++)
        P.blob([r.range(-2.4, 2.4), 0.1, r.range(1.2, 2.0)], [r.range(0.4, 0.8), r.range(0.3, 0.55), 0.45], r, 0.1, G, -0.5, 6, 7);
    },
  },
  block: {
    look: stone(0.9),
    variants: 4,
    radius: 0.8,
    tints: [G],
    build: (P, r) => {
      P.blob([0, 0.3, 0], [0.95, r.range(0.45, 0.8), 0.75], r, 0.08, G, -0.4, 7, 9);
      P.blob([r.range(0.6, 0.9), 0.1, r.range(-0.3, 0.5)], [0.4, 0.28, 0.36], r, 0.1, G, -0.3, 5, 6);
    },
  },
  spike: {
    look: stone(2.4, 1),
    variants: 4,
    radius: 0.5,
    tints: [B],
    build: (P, r) => {
      for (let k = 0; k < 3; k++) {
        const x = k ? r.range(-0.55, 0.55) : 0,
          z = k ? r.range(-0.35, 0.35) : 0,
          h = k ? r.range(0.5, 1.2) : r.range(1.7, 2.6),
          w = h * 0.17 + 0.07;
        P.tube(
          [
            [x, -0.3, z],
            [x, 0.05, z],
            [x + 0.03, h * 0.35, z],
            [x, h * 0.7, z],
            [x + 0.02, h * 0.95, z],
            [x + 0.02, h, z],
          ],
          [w * 1.8, w * 1.45, w, w * 0.62, w * 0.3, 0.02],
          11,
          k === 1 ? 23 : B,
          1,
          r.next(),
          0.12,
        );
      }
    },
  },
  // from the roof, which is up in the dark: three to a bunch, the longest nearly down to him
  dripstone: {
    look: stone(10, 1),
    variants: 5,
    radius: 0,
    tints: [B],
    build: (P, r) => {
      for (let k = 0; k < 4; k++) {
        const x = k ? r.range(-1.1, 1.1) : 0,
          z = k ? r.range(-0.5, 0.5) : 0,
          tip = k ? r.range(5.6, 7.6) : r.range(4.3, 5.7),
          w = (11 - tip) * 0.115,
          at = (t: number): P3 => [x + 0.05 * Math.sin(t * 7 + k), tip + (11.5 - tip) * t, z];
        P.tube(
          [at(0), at(0.05), at(0.2), at(0.42), at(0.7), at(1)],
          [0.015, w * 0.2, w * 0.42, w * 0.7, w * 1.05, w * 1.7],
          11,
          k === 2 ? 23 : k % 2 ? G : B,
          1,
          r.next(),
          0.14,
        );
      }
    },
  },
  // where one has met the other, long before anybody was there to see it
  column: {
    look: stone(9, 1.2),
    variants: 2,
    radius: 0.75,
    tints: [B],
    build: (P, r) => {
      const c: P3[] = [-0.4, 0.2, 1.4, 3.2, 4.4, 6.2, 8.4, 11.5].map((y, i) => [0.08 * Math.sin(i * 2.1), y, 0]);
      P.tube(c, [1.15, 0.95, 0.62, 0.36, 0.3, 0.42, 0.75, 1.3], 15, B, 1, r.next(), 0.13);
      for (let k = 0; k < 4; k++) {
        const a = r.range(0, 6.28),
          h = r.range(0.7, 1.9);
        P.tube(
          [
            [Math.cos(a) * 1.05, -0.2, Math.sin(a) * 0.8],
            [Math.cos(a) * 1.05, h * 0.5, Math.sin(a) * 0.8],
            [Math.cos(a) * 1.03, h, Math.sin(a) * 0.8],
          ],
          [h * 0.26, h * 0.14, 0.02],
          9,
          k % 2 ? 23 : G,
          1,
          r.next(),
          0.12,
        );
      }
    },
  },
  glowcaps: {
    look: { stiff: 0.8, tall: 0.5, veins: 0, hull: 0.6 },
    variants: 3,
    radius: 0,
    tints: [GLOW],
    build: (P, r) => {
      for (let k = 0; k < 5; k++) {
        const x = r.range(-0.4, 0.4),
          z = r.range(-0.3, 0.3),
          h = r.range(0.12, 0.42),
          R = h * 0.55;
        P.tube(
          [
            [x, 0, z],
            [x + 0.03, h * 0.9, z],
          ],
          [h * 0.13, h * 0.1],
          7,
          17,
        );
        P.tube(
          [
            [x + 0.03, h * 0.8, z],
            [x + 0.03, h * 0.84, z],
            [x + 0.03, h * 1.1, z],
            [x + 0.03, h * 1.36, z],
            [x + 0.03, h * 1.42, z],
          ],
          [R * 0.3, R, R * 0.8, R * 0.36, 0.002],
          12,
          GLOW,
        );
      }
    },
  },
  // the only tree up here has had a hard life and leans on it
  /* two stand on the way to the caves, both in one picture: one bows to the side, the other stands upright, forks and carries its crown in tiers */ juniper: {
    look: { stiff: 0.9, tall: 4, veins: 0, hull: 1.1, lean: -1 },
    variants: 2,
    radius: 0.45,
    tints: [16],
    build: (P, r, v) => {
      const s = r.next() < 0.5 ? -1 : 1,
        /* each limb: its line, its thickness, how round it is */ limbs: [P3[], number[], number][] = v
          ? [
              [[[0, -0.4, 0], [-0.12 * s, 0.4, 0], [0.12 * s, 1.1, 0.05], [-0.1 * s, 1.9, 0], [0.1 * s, 2.9, 0.1], [-0.15 * s, 3.9, 0.05]], [0.56, 0.4, 0.3, 0.22, 0.13, 0.03], 11],
              [[[0.1 * s, 1.0, 0.05], [0.65 * s, 1.5, 0.25], [0.95 * s, 2.2, 0.3], [1.35 * s, 2.5, 0.35]], [0.2, 0.15, 0.1, 0.03], 8],
              [[[-0.08 * s, 1.8, 0], [-0.6 * s, 2.3, -0.3], [-0.85 * s, 2.9, -0.35]], [0.13, 0.09, 0.03], 7],
              [[[-0.05 * s, 0.75, 0], [-0.55 * s, 1.0, 0.2], [-0.75 * s, 0.9, 0.25]], [0.12, 0.06, 0.01], 6],
            ]
          : [
              [[[0, -0.4, 0], [0.1 * s, 0.4, 0], [0.5 * s, 1.2, 0.1], [0.35 * s, 2.0, 0], [0.9 * s, 2.8, -0.1], [1.7 * s, 3.2, 0]], [0.5, 0.34, 0.25, 0.2, 0.13, 0.03], 11],
              [[[0.45 * s, 1.4, 0.05], [-0.3 * s, 2.0, 0.1], [-0.9 * s, 2.1, 0.1]], [0.13, 0.08, 0.02], 7],
            ],
        /* its crown: flat cushions, x, y, z, radius */ crown: [number, number, number, number][] = v
          ? [[-0.15, 4.0, 0.05, 0.6], [0.25, 3.45, 0.2, 0.75], [1.35, 2.6, 0.35, 0.75], [-0.9, 3.0, -0.35, 0.7]]
          : [[1.7, 3.3, 0, 0.8], [0.9, 3.2, 0, 0.65], [-0.95, 2.3, 0, 0.55], [2.4, 3.0, 0, 0.5]];
      limbs.forEach(([c, w, seg], i) => P.tube(c, w, seg, 16, 2, r.next(), i ? 0 : 0.3));
      for (const [cx, y, z, R] of crown)
        for (let k = 0; k < 16; k++) {
          const a = k * 2.4,
            x = cx * s,
            d = R * Math.sqrt(k / 16);
          P.blade(
            [
              [x + Math.cos(a) * d * 0.4, y - 0.1, z + Math.sin(a) * d * 0.4],
              [x + Math.cos(a) * d * 0.9, y + 0.2, z + Math.sin(a) * d * 0.8],
              [x + Math.cos(a) * (d + 0.25), y + 0.12, z + Math.sin(a) * (d + 0.2)],
            ],
            [0.05, 0.17, 0.01],
            [-Math.sin(a), 0, Math.cos(a)],
            r.next(),
            { pal: k % 3 ? 18 : 15, fold: 0.3 },
          );
        }
    },
  },
  /* grows where the ground is warm: stiff tufts, rust and orange */ ember: {
    look: { stiff: 0.1, tall: 0.7, veins: 0, hull: 0 },
    variants: 3,
    radius: 0.35,
    tints: [5, 11, 19],
    build: (P, r) => {
      for (let k = 0; k < 15; k++) {
        const y = r.range(0, 6.28),
          L = r.range(0.1, 0.42),
          h = r.range(0.3, 0.78),
          q = r.range(0, 0.16);
        P.blade(
          [
            [Math.sin(y) * q, 0, Math.cos(y) * q],
            [Math.sin(y) * (q + L * 0.35), h * 0.6, Math.cos(y) * (q + L * 0.35)],
            [Math.sin(y) * (q + L), h, Math.cos(y) * (q + L)],
          ],
          [0.05, 0.055, 0.004],
          [-Math.cos(y), 0, Math.sin(y)],
          r.next(),
          { fold: 0.15 },
        );
      }
    },
  },
  /* long dead and bleached, every branch still there */ baretree: {
    look: { stiff: 0.95, tall: 5, veins: 0, hull: 1.1, lean: -1 },
    variants: 1,
    radius: 0.4,
    tints: [16],
    build: (P, r) => {
      const limb = (a: P3, yaw: number, up: number, len: number, R: number, deep: number) => {
        const c: P3[] = [a],
          w: number[] = [R];
        let [x, y, z] = a,
          t = yaw,
          e = up;
        for (let k = 1; k <= 4; k++) {
          t += r.range(-0.45, 0.45);
          e = clamp(e + r.range(-0.3, 0.34), 0.05, 1.45);
          const l = len / 4;
          x += Math.sin(t) * Math.cos(e) * l;
          y += Math.sin(e) * l;
          z += Math.cos(t) * Math.cos(e) * l * 0.8;
          c.push([x, y, z]);
          w.push(k === 4 ? 0.012 : R * (1 - 0.2 * k));
          if (deep && k > 1 && k < 4)
            for (const s of k === 2 ? [r.next() < 0.5 ? -1 : 1] : [-1, 1]) limb([x, y, z], t + s * r.range(0.6, 1.1), e * r.range(0.5, 0.9), len * r.range(0.45, 0.62), R * 0.52, deep - 1);
        }
        P.tube(c, w, deep > 1 ? 8 : 6, 16, 2, r.next(), deep > 1 ? 0.15 : 0);
      };
      P.tube([[0, -0.5, 0], [0.06, 0.4, 0], [-0.1, 1.1, 0.04], [0.08, 1.75, 0]], [0.46, 0.27, 0.21, 0.19], 10, 16, 2, r.next(), 0.25);
      for (const [a, u, l, R] of [
        [1.5, 0.75, 2.5, 0.14],
        [-1.6, 0.6, 2.7, 0.14],
        [0.3, 1.25, 2.6, 0.13],
      ] as const)
        limb([0.08, 1.7, 0], a, u, l, R, 2);
    },
  },
  waymark: {
    look: stone(1.2),
    variants: 1,
    radius: 0.55,
    tints: [G],
    build: (P, r) => {
      P.blob([0, 0.5, 0], [0.62, 0.95, 0.36], r, 0.05, G, -0.4, 8, 5);
      const z = 0.345;
      P.blob([0, 0.62, z - 0.02], [0.17, 0.17, 0.06], r, 0.02, RED, -9, 4);
      for (let k = 0; k < 5; k++) {
        const a = -0.95 + k * 0.45 + (k === 0 ? -0.35 : 0),
          L = k === 0 ? 0.27 : 0.36;
        P.tube(
          [
            [Math.sin(a) * 0.12, 0.62 + Math.cos(a) * 0.12, z],
            [Math.sin(a) * L, 0.62 + Math.cos(a) * L, z - 0.015],
          ],
          [0.05, 0.042],
          6,
          RED,
        );
      }
    },
  },
  scaffold: {
    look: stone(0.9, 0.8),
    variants: 1,
    radius: 0,
    tints: [4],
    build: (P, r) => {
      for (const [x, z] of [
        [-0.75, -0.3],
        [0.75, -0.3],
        [-0.75, 0.35],
        [0.75, 0.35],
      ] as const)
        P.tube(
          [
            [x * 1.1, -0.2, z * 1.1],
            [x, 0.86, z],
          ],
          [0.06, 0.05],
          7,
          4,
          2,
          r.next(),
        );
      for (let k = 0; k < 3; k++)
        P.tube(
          [
            [-0.98, 0.84, -0.27 + k * 0.29],
            [0, 0.86, -0.25 + k * 0.29],
            [0.98, 0.83, -0.27 + k * 0.29],
          ],
          [0.11, 0.12, 0.11],
          7,
          k === 1 ? 10 : 4,
          2,
          r.next(),
        );
    },
  },
};
Object.assign(SPECIES, KIND);
/** Bare rock wants to be bare: few things, large ones first, hardly anything green. */
export function cavern(f: Sower) {
  warmth(f);
  f.solid.push(...rocks());
  const { solid } = f,
    body = (s: string, x: number, z: number, k: number, hard: number) => {
      if (hard) solid.push({ x, z, r: hard * k, big: hard * k > 1.1, push: false });
    },
    /** by hand */ put = (
      s: string,
      x: number,
      z: number,
      k = 1,
      yaw = f.at(x, z).range(0, 6.28),
      tint = SPECIES[s]!.tints[0]!,
      hard = SPECIES[s]!.radius,
    ) => {
      f.set(s, x, z, k, tint, yaw);
      body(s, x, z, k, hard);
    },
    /* the water, the two narrow ways and the bowl of warm stones stay clear */ room = (s: string, x: number, z: number) =>
      dry(x, z) &&
      bywayEdge(x, z) > (SMALL.includes(s) ? -1.4 : 0.5) &&
      (SMALL.includes(s) || (wayDist(TO_CAVES, x, z) > 2.9 && wayDist(TO_MOUTH, x, z) > 2.4 && trailDist(x, z) > 2)) &&
      Math.hypot(x - BOWL.x, z - BOWL.z) > 2.7;
  for (const w of WAYMARKS) put('waymark', w.x, w.z, 1, w.yaw);
  {
    const f = FIRE;
    put('pit', f.x, f.z, 1.9, f.x);
    for (let k = 0; k < 5; k++) {
      const a = k * 2.4,
        d = 0.22 * Math.sqrt(k);
      put('flame', f.x + Math.cos(a) * d, f.z + Math.sin(a) * d * 0.7, 1.8 - 0.17 * k + 0.12 * Math.sin(k * 5), f.x + k, 5, 0);
    }
    solid.push({ x: f.x, z: f.z, r: 1.15, big: true, push: false });
  }
  put('pit', HEARTH.x, HEARTH.z, 0.9);
  put('flame', HEARTH.x, HEARTH.z, 0.7, 2, 5, 0);
  put('stool', SEAT.x, SEAT.z, 1, 0, undefined, 0);
  solid.push({ x: HEARTH.x, z: HEARTH.z, r: 0.9, big: false, push: false });
  // the roof hangs down round the edges; over the pictures it keeps its distance
  for (const [x, z, k, y] of [
    [7.2, -104.8, 1.0, 0.3],
    [10.0, -106.2, 1.12, 1.2],
    [14.2, -106.6, 1.2, 2.2],
    [18.4, -106.4, 1.16, 0.7],
    [23.4, -106.6, 1.22, 2.9],
    [27.8, -106.4, 1.15, 1.7],
    [32.0, -106.0, 1.12, 0.1],
    [35.8, -103.8, 0.98, 1.1],
  ] as const)
    put('dripstone', x, z, k, y);
  put('glowcaps', TOADSTOOLS.x + 1, TOADSTOOLS.z - 1.4, 1.3);
  put('glowcaps', TOADSTOOLS.x - 1.1, TOADSTOOLS.z + 1.5, 1.0);
  put('column', 5.8, -103.4, 1.0, 0.4);
  put('column', 36.6, -103.8, 1.08, 2.0);
  for (const [x, z, k] of [
    [7.8, -105.6, 1.1],
    [4.6, -101.2, 1.0],
    [34.6, -105.2, 1.2],
    [38.4, -103.4, 0.95],
    [5.2, -93.6, 1.15],
    [7.6, -90.9, 0.9],
    [33.6, -90.9, 1.1],
  ] as const)
    put('spike', x, z, k);
  // the steps: domes behind and at the sides, low things in front
  for (const [x, z, k, y] of [
    [2.6, -82, 1.25, 0.25],
    [38.6, -82.2, 1.3, -0.4],
    [2.4, -73.6, 0.72, 0.6],
  ] as const)
    /* the two at the foot are masses of the mountain now, only their bodies are left */ if (z === -82 || z === -82.2) solid.push({ x, z, r: 2.6 * k, big: true, push: false });
    else put('dome', x, z, k, y);
  /* fallen from the cliff, long ago */ for (const [x, z, k, y] of [
    [24.4, -81.4, 2.1, 0.6],
    [26.6, -80.6, 1.0, 2.1],
    [8.6, -76.6, 1.7, 1.2],
    [7.0, -75.0, 0.8, 0.2],
    [10.4, -75.8, 0.5, 2.4],
    /* the road bends round these two: at the signpost, and at its northern end */ [6.4, -45.4, 1.5, 0.9],
    [13.6, -57.2, 1.6, 2.4],
  ] as const)
    put('block', x, z, k, y);
  /* in the west the mountain runs out into the forest: scree, and single blocks further out */ for (const [x, z, k, y] of [
    [-22.6, -90.4, 1.9, 0.4],
    [-20.4, -84.6, 1.5, 1.9],
    [-23.4, -95.8, 1.2, 2.6],
    [-24.8, -87.6, 0.9, 0.9],
    [-15.6, -81.4, 1.7, 2.8],
    [-18.2, -80.2, 0.8, 0.3],
    [-10.4, -79.6, 1.1, 1.4],
    [-27.4, -92.6, 0.7, 2.2],
    [-22.4, -101.8, 1.6, 0.7],
    [-26.2, -99.4, 0.6, 1.1],
    [-23.8, -79.8, 0.6, 1.7],
    [-29.6, -86.4, 0.5, 0.2],
  ] as const)
    put('block', x, z, k, y);
  // three alone on the way there, each a landmark for the next
  put('dome', 22.6, -52.5, 0.95, -0.5);
  put('dome', -1.6, -66.5, 0.8, 0.7);
  put('juniper', 1.4, -52.6, 1.05, 1.2);
  put('juniper', 5.4, -40.6, 0.85, 2.6);
  const near = (x: number, z: number) =>
    [...SPRINGS, ...GEYSERS, STUMP, HEARTH, SEAT, TOY, MOUTH, VIEW, PLUG, BED, FIRE].some(
      (q) => Math.hypot(q.x - x, q.z - z) < 3.4,
    );
  const sow = (
    s: string,
    dice: number,
    tries: number,
    gap: number,
    size: [number, number],
    ok: (x: number, z: number, e: number, hall: number) => number,
    hard?: number,
    name = s,
  ) =>
    f.sow({
      name: 'rock ' + name,
      dice,
      tries,
      area: [-6, 78, -118, -44],
      kinds: s,
      size,
      ok: (x, z) => {
        if (bareAt(x, z) < 0.3 || warmMask(x, z) > 0.02 || near(x, z) || !room(s, x, z)) return 0;
        /* nothing stands in the mountain */ if (mountDist(x, z) < 0.6 && seg(x, z, HALL.a, HALL.b) > HALL.r + 1.5) return 0;
        const e = tendedEdge(x, z);
        return e > 9 ? 0 : ok(x, z, e, seg(x, z, HALL.a, HALL.b));
      },
      gap: (x, z) => !f.near(x, z, gap + 3).some((i) => Math.hypot(i.x - x, i.z - z) < gap + (i.s === 'dome' ? 2 * i.k : 0)),
      put: (_s, x, z, k) => {
        f.grow(s, x, z, k, SPECIES[s]!.tints[0]!);
        /* a small one in the doorway is only looked at: he steps over it */ const low = name === 'hall block' && k < 0.6 && z > -91 && Math.abs(x - MOUTH.x) < DOORWAY + 0.6;
        body(s, x, z, k, hard ?? (!low && tendedEdge(x, z) < 1.5 ? SPECIES[s]!.radius : 0));
      },
    });
  const inHall = (h: number) => h < 12.5;
  // what has come down from the cliff lies at its foot
  f.sow({
    name: 'rock foot',
    dice: 3,
    tries: 1.51,
    area: [-6, 47, -86.4, -83.1],
    kinds: 'block',
    size: [0.35, 1.5],
    ok: (x, z) => {
      const out = z + 84.4 - Math.abs(x - 20) * 0.05;
      return out > 0 &&
        /* not round the waterfall */ Math.abs(x - FALLS.x) > 5.6 &&
        out < 1.9 &&
        Math.abs(x - MOUTH.x) > 4.6 &&
        Math.hypot(x - HEARTH.x, z - HEARTH.z) > 2.6 &&
        Math.hypot(x - SEAT.x, z - SEAT.z) > 2.2 &&
        room('block', x, z)
        ? 1
        : 0;
    },
    gap: 0,
    put: (s, x, z, k) => f.grow(s, x, z, k, SPECIES[s]!.tints[0]!),
  });
  for (const s of [-1, 1]) {
    put('block', MOUTH.x + 0.3 + s * 4.9, -85.2, 1.9);
    put('block', MOUTH.x + 0.3 + s * 6.3, -84.4, 1.2);
  }
  sow('block', 1, 0.138, 1.6, [0.6, 1.7], (_x, _z, e, h) => (!inHall(h) && e > 0.35 && e < 4 ? 0.8 : 0));
  sow(
    'block',
    1,
    0.114,
    2.4,
    [0.5, 0.8],
    (_x, z, e, h) => (inHall(h) && e > -1 && e < 0.8 && (z > -90.5 || _x > 33.5 || _x < 7) ? 1 : 0),
    undefined,
    'hall block',
  );
  sow('spike', 1, 0.26, 1.3, [0.6, 1.15], (x, z, e, h) =>
    inHall(h) && e > -1.2 && e < 0.9 && z > WALL + 3.2 && !(x > 12 && x < 28 && z > -92) ? 1 : 0,
  );
  sow('glowcaps', 1, 0.0, 2.4, [0.7, 1.2], (x, z, e, h) => (inHall(h) && e > -1.6 && e < 0.4 && x < 9.5 && z < -90 ? 1 : 0), 0);
  sow(
    'grass',
    1,
    0.0646,
    1.3,
    [0.6, 1.0],
    (x, z, e, h) => (!inHall(h) && e > -4 && noise2(x * 0.3, z * 0.3) > 0.55 ? 0.5 : 0),
    0,
  );
  sow('flower', 3, 0.0472, 2.5, [0.7, 0.9], (_x, _z, e, h) => (!inHall(h) && e > -3 && e < 0.5 ? 0.4 : 0), 0);
  sow(
    'pebble',
    1022,
    0.0347,
    0.9,
    [0.8, 2.6],
    (x, z) => (f.near(x, z, 3.5).some((i) => ['block', 'dome'].includes(i.s)) ? 1 : 0),
    0,
  );
}
/** What grows round the warm ground: a few thick clumps at the foot of rocks, beside basins and on the ledges. Where he walks and lays things it stays bare. x, z, how far it spreads, how many; high: on the rock */
const CLUMPS: [number, number, number, number, boolean?][] = [
  /* right of the gate */ [52.4, -101.6, 1.0, 9],
  [58.6, -103.2, 0.9, 7],
  /* below the bath, in the corner of the basins */ [58.2, -87.0, 0.9, 8],
  [52.0, -90.0, 0.8, 6],
  /* the south, where the ledges begin */ [66.2, -83.2, 1.5, 13],
  [58.6, -81.6, 1.0, 6],
  [72.4, -85.6, 1.1, 9],
  /* at the arm of rock before the cove, and at its other end */ [69.2, -92.0, 0.7, 7],
  [65.0, -101.9, 0.9, 8],
  /* over the edge into the grass */ [54.2, -78.0, 2.2, 12],
  [62.0, -77.2, 2.4, 13],
  [70.0, -78.4, 2.0, 11],
  [77.0, -79.6, 1.8, 8],
  /* on top */ [69.4, -103.5, 1.6, 9, true],
  [55.6, -114.4, 2.0, 8, true],
  [64.6, -115.6, 1.2, 6, true],
  [74.4, -95.4, 1.3, 6, true],
  [77.0, -108.6, 1.6, 7, true],
  [67.6, -81.2, 2.2, 8, true],
  [74.6, -83.4, 1.4, 6, true],
];
export function warmth(f: Sower) {
  const top = rockTop();
  for (const [x, z, R, n, high] of CLUMPS) {
    const r = f.at(x, z, 'clump'),
      hue = r.pick([5, 11, 19]);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + r.range(-0.4, 0.4),
        d = R * Math.sqrt((i + 0.4) / n),
        X = x + Math.cos(a) * d,
        Z = z + Math.sin(a) * d * 0.7,
        k = r.range(0.75, 1.35) * (high ? 0.85 : 1),
        g = heightAt(X, Z),
        y = top(X, Z, g),
        tint = r.next() < 0.72 ? hue : r.pick([5, 19, 7]);
      if (rimNear(X, Z) < 0.55 || Math.hypot(X - BOWL.x, Z - BOWL.z) < 2.4 || Math.hypot(X - VENT.x, Z - VENT.z) < VENT.r * 1.7 || (y === null) === !!high) continue;
      if (y !== null && Math.abs((top(X + 0.25, Z, g) ?? -9) - y) > 0.3) continue;
      const fern = r.next() < 0.16;
      f.set(fern ? 'fern' : 'ember', X, Z, k * (fern ? 0.55 : 1), tint, r.range(0, 6.28), y === null ? undefined : y - 0.06);
    }
  }
  /* alone on the slab in the lake, against the sky */ f.set('baretree', 68.2, -115.5, 1.05, 16, 0.3, (top(68.2, -115.5, -1) ?? 0.8) - 0.1);
}
/** A sheet of rock along a line. h = height, foot = where it begins above the ground (over the mouth it is an arch). */
function sheet(
  pts: [number, number][],
  h: (s: number, x: number) => number,
  foot: (x: number) => number,
  flat: (x: number, z: number) => number,
) {
  const c = new THREE.CatmullRomCurve3(
      pts.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      false,
      'centripetal',
    ),
    L = c.getLength(),
    n = Math.round(L / 0.42),
    m = 40,
    pos: number[] = [],
    nor: number[] = [],
    inf: number[] = [],
    idx: number[] = [],
    P = (i: number, j: number) => {
      const t = clamp(i / n),
        q = c.getPointAt(t),
        d = c.getTangentAt(t),
        ox = -d.z,
        oz = d.x,
        H = h(t * L, q.x),
        f = foot(q.x),
        v = j / m,
        y = f + (H - f) * v,
        s = t * L,
        calm = flat(q.x, q.z) * (1 - smooth(6.6, 8, y)),
        /* pillars side by side, shells split off, a brow at the top */ bulge =
          0.75 * Math.pow(Math.abs(Math.sin(s * 0.62 + 1.3 * noise2(s * 0.2, 3))), 0.6) +
          1.1 * (noise2(s * 0.28, y * 0.16) - 0.5) +
          0.35 * (noise2(s * 0.8, y * 0.5 + 4) - 0.5),
        /* in the tunnel it is made of the mountain's beds */ beds = smooth(37, 41, q.x),
        o = beds * 1.1 * relief(q.x, y, q.z) + (1 - beds) * (bulge * (1 - 0.94 * calm) - 0.5 * smooth(0.72, 1, v) * (1 - calm) + (1 - smooth(0, 0.12, v)) * 0.35 * (1 - calm));
      return [q.x + ox * o, y, q.z + oz * o] as P3;
    };
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const p = P(i, j),
        a = P(Math.min(n, i + 1), j),
        b = P(Math.max(0, i - 1), j),
        u = P(i, Math.min(m, j + 1)),
        w = P(i, Math.max(0, j - 1)),
        k = new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2])
          .cross(new THREE.Vector3(u[0] - w[0], u[1] - w[1], u[2] - w[2]))
          .normalize();
      pos.push(...p);
      nor.push(k.x, k.y, k.z);
      inf.push(h((i / n) * L, p[0]), j / m, bedAt(p[1] - lean(p[0], p[2])), p[0]);
      if (i < n && j < m) {
        const q = i * (m + 1) + j;
        idx.push(q, q + m + 1, q + 1, q + 1, q + m + 1, q + m + 2);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aRock', new THREE.Float32BufferAttribute(inf, 4));
  g.setIndex(idx);
  return g;
}
/** The water of the warm ground in one sheet, only where there is some. */
function warmPools() {
  const c = 0.2,
    nx = Math.round((BOX.x1 - BOX.x0) / c),
    nz = Math.round((BOX.z1 - BOX.z0) / c),
    id = new Map<string, number>(),
    pos: number[] = [],
    dep: number[] = [],
    idx: number[] = [],
    W = Array.from({ length: (nx + 1) * (nz + 1) }, (_, q) => {
      const x = BOX.x0 + (q % (nx + 1)) * c,
        z = BOX.z0 + Math.floor(q / (nx + 1)) * c,
        y = warmWater(x, z);
      return [x, y, z, y > -9 ? y - heightAt(x, z) : -9] as const;
    }),
    corner = (q: number, y: number) => {
      /* two basins may share a corner on the wall between them */ const k = q + ':' + y;
      if (!id.has(k)) {
        const w = W[q]!;
        id.set(k, dep.length);
        pos.push(w[0], y, w[2]);
        dep.push(w[1] === y ? w[3] : Math.min(-0.05, y - heightAt(w[0], w[2])));
      }
      return id.get(k)!;
    };
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const q = j * (nx + 1) + i,
        l = [q, q + 1, q + nx + 1, q + nx + 2],
        wet = l.filter((k) => W[k]![3] > 0);
      if (!wet.length) continue;
      const y = Math.max(...wet.map((k) => W[k]![1])),
        [a, b, d, e] = l.map((k) => corner(k, y)) as [number, number, number, number];
      idx.push(a, d, b, b, d, e);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aDepth', new THREE.Float32BufferAttribute(dep, 1));
  g.setIndex(idx);
  return g;
}
/** Everything here that is not planted: the walls, the cliff with the mouth in it, geysers, and the mountain at the end of the world. */
export function caveRock(scene: THREE.Scene, dark: THREE.Scene) {
  const add = (g: THREE.BufferGeometry, m: THREE.Material, order = 0) => {
      const q = new THREE.Mesh(g, m);
      q.frustumCulled = false;
      q.renderOrder = order;
      scene.add(q);
      return q;
    },
    m = cliffMaterial(),
    /* lower where it begins: there the mountain is thin, and its edge would stand out of the rock */ top = (s: number) =>
      10.2 + 1.3 * noise2(s * 0.22, 1) + 0.8 * Math.abs(Math.sin(s * 0.31)) - 2.6 * (1 - smooth(0.3, 1.4, s)),
    flat = (x: number, z: number) => (1 - smooth(-106.9, -105.6, z)) * smooth(6.6, 8.6, x) * (1 - smooth(32, 34.5, x)),
    ground = () => -0.4;
  add(sheet(CLIFFS.hall, top, ground, flat), m);
  buildMountain(add, dark);
  add(warmPools(), poolMaterial(), 5);
  // geysers
  const N = 90,
    g = new THREE.InstancedBufferGeometry(),
    q = new THREE.PlaneGeometry(2, 2),
    A = new Float32Array(GEYSERS.length * N * 4),
    R = new Float32Array(GEYSERS.length * N * 4),
    rng = new Rng(41);
  g.setIndex(q.index);
  g.setAttribute('position', q.attributes.position!);
  GEYSERS.forEach((v, i) => {
    for (let k = 0; k < N; k++) {
      A.set([v.x, heightAt(v.x, v.z), v.z, v.up], (i * N + k) * 4);
      R.set([k / N, rng.next(), rng.next(), i], (i * N + k) * 4);
    }
  });
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(A, 4));
  g.setAttribute('iRot', new THREE.InstancedBufferAttribute(R, 4));
  g.instanceCount = GEYSERS.length * N;
  add(g, geyserMaterial(), 4);
  const v = add(new THREE.PlaneGeometry(150, 52).translate(0, 22, 0), volcanoMaterial(), -1);
  v.position.set(VIEW.x - 9, -1.5, OUTLOOK.z - 72);
  v.scale.set(0.74, 0.6, 1);
}
