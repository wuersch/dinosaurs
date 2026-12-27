import { Rng, clamp, smooth } from '../core/rng';
import { SPECIES, Pen, arc, frond, merge, type Species } from './plants';
import { armDist, BONES, GALLERY, GATE, MOOR, PADS, PERCH, CROC, TRAPS, TURTLE, at, marshMask } from './marsh';
import { depthAt, tendedEdge, heightAt, noise2 } from './terrain';
import { JAM, SLAB, SWAMP, TO_SWAMP } from './lines';
import { wayDist } from './ways';
import { dry as offStream } from './dressing';
import { bywayEdge } from './stone';
import { SMALL, type Bed, type Sower } from './sow';
type P3 = [number, number, number];
/** Bulrushes that hide him; with the numbers the eyes need. Height is above the ground they stand on. */
export const RUSHES = [at(-4.6, 7.0), at(-5.6, -3.6), at(6.6, -5.4), at(-10.6, 13.6)].map((p) => ({
  ...p,
  r: 1.7,
  h: 3.9,
}));
const side = (a: number): P3 => [-Math.sin(a), 0, Math.cos(a)];
/** beard moss: ragged strands that hang from a branch and sway */
const beard = (P: Pen, r: Rng, x: number, y: number, z: number, L: number, w: number) => {
  for (let k = 0; k < 3; k++) {
    const q = L * r.range(0.6, 1.1),
      a = r.range(0, 6.28),
      dx = (k - 1) * w * 0.8 + r.range(-0.05, 0.05);
    P.blade(
      [
        [x + dx, y, z],
        [x + dx + 0.03, y - q * 0.35, z + 0.03],
        [x + dx - 0.02, y - q * 0.7, z],
        [x + dx, y - q, z + 0.02],
      ],
      [w * 0.55, w, w * 0.6, 0.008],
      [Math.cos(a), 0, Math.sin(a)],
      r.next(),
      { flutter: 2.2, fold: 0.1, pal: 15 },
    );
  }
};
const disc = (P: Pen, r: Rng, x: number, y: number, z: number, R: number, pal: number, cup = 0.05) => {
  /* a pad: two halves round a notch */ const a0 = r.range(0, 6.28),
    q = r.next(),
    n = 11;
  for (const s of [-1, 1]) {
    const c: P3[] = [],
      w: number[] = [],
      dir = a0 + s * 1.45,
      ex = Math.cos(dir),
      ez = Math.sin(dir);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        u = (t * 2 - 1) * 0.985;
      c.push([
        x + Math.cos(a0) * u * R + ex * R * 0.46 * Math.sqrt(1 - u * u),
        y + cup * R * u * u * 0.6 + 0.004 * s,
        z + Math.sin(a0) * u * R + ez * R * 0.46 * Math.sqrt(1 - u * u),
      ]);
      w.push(Math.max(0.01, R * 0.5 * Math.sqrt(1 - u * u)));
    }
    P.blade(c, w, [ex, 0, ez], q, { flutter: 0.1, fold: 0.03, pal });
  }
};
const lilyFlower = (P: Pen, r: Rng, x: number, y: number, z: number, R: number) => {
  for (const [n, k, up] of [
    [7, 1, 0.35],
    [6, 0.66, 0.8],
  ] as const)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + k,
        c = Math.cos(a),
        s = Math.sin(a);
      P.blade(
        [
          [x, y, z],
          [x + c * R * k * 0.55, y + R * up * 0.7, z + s * R * k * 0.55],
          [x + c * R * k, y + R * up, z + s * R * k],
        ],
        [0.02, R * 0.26, 0.006],
        side(a),
        r.next(),
        { fold: 0.35, pal: 17, flutter: 0 },
      );
    }
  P.blob([x, y + R * 0.28, z], [R * 0.2, R * 0.2, R * 0.2], r, 0, 7, -9, 2);
};
const BOG: Record<string, Species> = {
  // bald cypress: a flared foot like a gathered skirt, a bare bole, flat ragged tiers far above, moss hanging from every limb
  cypress: {
    look: { stiff: 0.85, tall: 9.2, veins: 0, hull: 1.2 },
    variants: 3,
    radius: 1.0,
    tints: [18, 15, 14],
    build: (P, r) => {
      const h = r.range(6.8, 8.8),
        lx = r.range(-0.9, 0.9);
      P.tube(
        [
          [0, -0.9, 0],
          [0, 0.1, 0],
          [0.02, 0.9, 0],
          [lx * 0.1, 2.0, 0],
          [lx * 0.5, h * 0.62, 0.1],
          [lx, h, 0],
          [lx, h + 0.6, 0],
        ],
        [1.75, 1.3, 0.74, 0.47, 0.34, 0.18, 0.03],
        22,
        16,
        2,
        r.next(),
        0.34,
      );
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * 6.283 + r.range(-0.2, 0.2),
          R = r.range(1.0, 1.35);
        P.tube(
          [
            [Math.cos(a) * 0.3, 1.5, Math.sin(a) * 0.3],
            [Math.cos(a) * 0.7, 0.55, Math.sin(a) * 0.7],
            [Math.cos(a) * R, -0.05, Math.sin(a) * R],
            [Math.cos(a) * R * 1.25, -0.6, Math.sin(a) * R * 1.25],
          ],
          [0.1, 0.22, 0.24, 0.1],
          8,
          16,
          2,
          r.next(),
        );
      }
      const tier = (x: number, y: number, z: number, R: number, n: number) => {
        const Q = new Pen(),
          a0 = r.range(0, 6.28);
        for (let k = 0; k < n; k++)
          frond(
            Q,
            r,
            a0 + (k / n) * 6.283 + r.range(-0.25, 0.25),
            R * r.range(0.8, 1.2),
            R * r.range(0.06, 0.2),
            R * r.range(0.08, 0.28),
            5,
            0.4,
            0,
            -1,
            0.02,
          );
        merge(P, Q, x, y, z);
      };
      for (let b = 0; b < 8; b++) {
        const a = b * 2.4 + r.range(-0.3, 0.3),
          t = 0.58 + (b / 8) * 0.42,
          by = h * t,
          bx = lx * (0.5 + (t - 0.6)),
          R = r.range(1.7, 3.0) * (1.25 - 0.5 * (t - 0.58)),
          ex = bx + Math.cos(a) * R,
          ez = Math.sin(a) * R,
          ey = by + r.range(-0.1, 0.45);
        P.tube(
          [
            [bx, by - 0.25, 0.05],
            [bx + (ex - bx) * 0.5, by + 0.15, ez * 0.5],
            [ex, ey, ez],
          ],
          [0.15, 0.085, 0.025],
          6,
          16,
          2,
          r.next(),
        );
        tier(ex, ey, ez, r.range(1.0, 1.45), 7);
        tier(bx + (ex - bx) * 0.55, by + 0.2, ez * 0.55, r.range(0.8, 1.1), 5);
        for (const q of [0.45, 0.75, 1])
          if (r.next() < 0.75) beard(P, r, bx + (ex - bx) * q, by + (ey - by) * q - 0.02, ez * q, r.range(0.8, 2.1), 0.11);
      }
      tier(lx, h + 0.45, 0, 1.3, 7);
    },
  },
  // a dead tree that never got round to falling over
  snag: {
    look: { stiff: 0.92, tall: 5.5, veins: 0, hull: 1.1, lean: -1 },
    variants: 3,
    radius: 0.55,
    tints: [16],
    build: (P, r) => {
      const h = r.range(3.6, 5.4),
        lx = r.range(-1.1, 1.1);
      P.tube(
        [
          [0, -1.2, 0],
          [0, 0.2, 0],
          [lx * 0.2, h * 0.4, 0],
          [lx * 0.7, h * 0.8, 0.05],
          [lx, h, 0],
          [lx * 1.05, h + 0.2, 0],
        ],
        [0.62, 0.46, 0.28, 0.2, 0.15, 0.02],
        14,
        16,
        2,
        r.next(),
        0.25,
      );
      for (let b = 0; b < 4; b++) {
        const a = b * 2.2 + r.range(-0.4, 0.4),
          y = h * r.range(0.45, 0.92),
          x = lx * (y / h) * 0.9,
          L = r.range(0.6, 1.7),
          c = Math.cos(a),
          s = Math.sin(a);
        P.tube(
          [
            [x, y, 0],
            [x + c * L * 0.55, y + 0.12, s * L * 0.55],
            [x + c * L * 0.8, y + 0.5, s * L * 0.8],
            [x + c * L, y + 0.62, s * L],
          ],
          [0.1, 0.07, 0.045, 0.012],
          6,
          16,
          2,
          r.next(),
        );
        beard(P, r, x + c * L * 0.6, y + 0.12, s * L * 0.6, r.range(0.5, 1.4), 0.1);
      }
    },
  },
  knees: {
    look: { stiff: 1, tall: 0.8, veins: 0, hull: 0.8 },
    variants: 3,
    radius: 0,
    tints: [16],
    build: (P, r) => {
      for (let k = 0; k < 5; k++) {
        const x = r.range(-0.7, 0.7),
          z = r.range(-0.5, 0.5),
          h = r.range(0.3, 0.95),
          R = h * 0.24 + 0.05;
        P.tube(
          [
            [x, -0.5, z],
            [x, 0.02, z],
            [x + 0.03, h * 0.45, z],
            [x + 0.05, h * 0.85, z],
            [x + 0.06, h, z],
          ],
          [R * 2.0, R * 1.5, R * 0.95, R * 0.5, 0.01],
          9,
          16,
          2,
          r.next(),
          0.15,
        );
      }
    },
  },
  sedge: {
    look: { stiff: 0, tall: 1.0, veins: 0, hull: 0 },
    variants: 3,
    radius: 0.55,
    tints: [14, 19, 14, 2],
    build: (P, r) => {
      for (let k = 0; k < 26; k++) {
        const y = r.range(0, 6.28),
          L = r.range(0.4, 0.95),
          h = r.range(0.7, 1.35);
        P.blade(
          arc(y, L, h, r.range(0.25, 0.7), 5, 0, r.range(0, 0.16)),
          [0.022, 0.032, 0.03, 0.024, 0.014, 0.002],
          side(y),
          r.next(),
          { fold: 0.15 },
        );
      }
    },
  },
  // few blades, each one a stroke that bends and ends in a point; heads with a drawn contour
  bulrush: {
    look: { stiff: 0, tall: 3.4, veins: 0, hull: 0.75 },
    variants: 4,
    radius: 0.5,
    tints: [15, 18, 15, 14],
    build: (P, r) => {
      for (let k = 0; k < 10; k++) {
        const y = r.range(0, 6.28),
          L = r.range(0.35, 1.25),
          h = r.range(2.3, 4.0),
          bow = r.range(0.2, 1.1);
        P.blade(
          arc(y, L, h, bow, 10, -0.1, r.range(0, 0.28)),
          [0.03, 0.044, 0.052, 0.056, 0.055, 0.05, 0.043, 0.034, 0.023, 0.011, 0.001],
          side(y),
          r.next(),
          { fold: 0.25 },
        );
      }
      for (let k = 0; k < 3; k++) {
        const a = r.range(0, 6.28),
          d = r.range(0.08, 0.45),
          x = Math.cos(a) * d,
          z = Math.sin(a) * d,
          h = r.range(3.0, 4.2),
          q = 1.25 + 0.25 * k,
          X = x * q,
          Z = z * q,
          R = r.range(0.066, 0.082);
        P.tube(
          [
            [x, 0, z],
            [x * 1.05, h * 0.5, z * 1.05],
            [X, h, Z],
          ],
          [0.02, 0.016, 0.012],
          5,
          14,
        );
        P.tube(
          [
            [X, h - 0.05, Z],
            [X, h, Z],
            [X + 0.01, h + 0.22, Z],
            [X + 0.015, h + 0.42, Z],
            [X + 0.02, h + 0.47, Z],
          ],
          [0.014, R, R * 1.05, R * 0.9, 0.012],
          9,
          16,
          1,
          r.next(),
          0.05,
        );
        P.tube(
          [
            [X + 0.02, h + 0.46, Z],
            [X + 0.03, h + 0.78, Z],
          ],
          [0.01, 0.002],
          4,
          14,
        );
        if (k === 0)
          for (let f = 0; f < 7; f++) {
            const w = f * 0.9,
              t = f / 7;
            P.blade(
              [
                [X, h + 0.42 - t * 0.2, Z],
                [X + Math.cos(w) * 0.09, h + 0.46 - t * 0.2, Z + Math.sin(w) * 0.09],
                [X + Math.cos(w) * 0.17, h + 0.38 - t * 0.25, Z + Math.sin(w) * 0.17],
              ],
              [0.02, 0.05, 0.004],
              side(w),
              r.next(),
              { pal: 17, fold: 0.2 },
            );
          }
      }
    },
  },
  lily: {
    look: { stiff: 0.3, tall: 0.5, veins: 0, hull: 0 },
    variants: 4,
    radius: 0.5,
    tints: [18, 14, 0],
    float: true,
    build: (P, r) => {
      for (let k = 0; k < 6; k++) {
        const a = k * 2.4 + r.range(-0.3, 0.3),
          d = 0.36 * Math.sqrt(k) * 1.25,
          R = r.range(0.22, 0.42);
        disc(P, r, Math.cos(a) * d, 0.02 + 0.008 * k, Math.sin(a) * d, R, -1);
      }
      if (r.next() < 0.7) lilyFlower(P, r, 0.32, 0.04, 0.22, 0.24);
    },
  },
  bigpad: {
    look: { stiff: 0.7, tall: 0.5, veins: 0, hull: 0 },
    variants: 2,
    radius: 0,
    tints: [18],
    float: true,
    build: (P, r) => {
      disc(P, r, 0, 0.03, 0, 0.82, -1, 0.1);
      lilyFlower(P, r, 0.72, 0.03, 0.42, 0.26);
      disc(P, r, -0.85, 0.02, 0.5, 0.3, 14);
    },
  },
  // leaves like umbrellas on long stalks
  umbrella: {
    look: { stiff: 0, tall: 1.7, veins: 8, hull: 0 },
    variants: 3,
    radius: 0.8,
    tints: [18, 15, 0],
    build: (P, r) => {
      for (let k = 0; k < 6; k++) {
        const a = k * 2.4 + r.range(-0.3, 0.3),
          h = r.range(0.8, 2.0),
          d = 0.18 + 0.12 * k,
          x = Math.cos(a) * d,
          z = Math.sin(a) * d,
          R = r.range(0.42, 0.66);
        P.tube(
          [
            [x * 0.2, -0.2, z * 0.2],
            [x * 0.8, h * 0.6, z * 0.8],
            [x, h, z],
          ],
          [0.034, 0.026, 0.018],
          5,
          14,
        );
        const c: P3[] = [],
          w: number[] = [];
        for (let i = 0; i <= 10; i++) {
          const u = (i / 10) * 2 - 1;
          c.push([x + Math.cos(a) * u * R, h + 0.1 - 0.34 * R * u * u + 0.16 * u * R, z + Math.sin(a) * u * R]);
          w.push(Math.max(0.006, R * 1.02 * Math.pow(1 - Math.pow(Math.abs(u), 2.3), 0.55) * (1 + 0.05 * Math.sin(i * 2.6))));
        }
        P.blade(c, w, side(a), r.next(), { fold: -0.18, round: true });
      }
    },
  },
  cotton: {
    look: { stiff: 0, tall: 0.9, veins: 0, hull: 0 },
    variants: 2,
    radius: 0.35,
    tints: [14],
    build: (P, r) => {
      for (let k = 0; k < 8; k++) {
        const y = r.range(0, 6.28),
          h = r.range(0.45, 0.95),
          o = r.range(0.08, 0.4),
          x = Math.cos(y) * o,
          z = Math.sin(y) * o;
        P.blade(
          [
            [x * 0.3, 0, z * 0.3],
            [x * 0.7, h * 0.6, z * 0.7],
            [x, h, z],
          ],
          [0.012, 0.01, 0.007],
          side(y),
          r.next(),
          { fold: 0 },
        );
        P.blob([x, h + 0.03, z], [0.075, 0.085, 0.075], r, 0.25, 17, -9, 2);
      }
    },
  },
  // grows on the bottom and waves
  tangle: {
    look: { stiff: 0, tall: 1.3, veins: 0, hull: 0 },
    variants: 3,
    radius: 0.5,
    tints: [0, 18, 14],
    build: (P, r) => {
      for (let k = 0; k < 12; k++) {
        const y = r.range(0, 6.28),
          d = r.range(0, 0.5),
          h = r.range(0.5, 1.4),
          x = Math.cos(y) * d,
          z = Math.sin(y) * d;
        P.blade(
          [
            [x, 0, z],
            [x + 0.1, h * 0.3, z],
            [x - 0.08, h * 0.65, z + 0.05],
            [x + 0.12, h, z],
          ],
          [0.045, 0.065, 0.055, 0.004],
          side(y),
          r.next(),
          { fold: 0.1, flutter: 3 },
        );
      }
    },
  },
  // somebody who looked very much like him, once, and is still standing where he stood
  relative: {
    look: { stiff: 1, tall: 2.2, veins: 0, hull: 1, lean: -1 },
    variants: 1,
    radius: 0,
    tints: [9],
    build: (P, r) => {
      const B = 9,
        spine: P3[] = [
          [-2.3, 0.35, 0],
          [-1.7, 0.6, 0],
          [-1.0, 0.98, 0],
          [-0.2, 1.22, 0],
          [0.6, 1.18, 0],
          [1.15, 1.28, 0.05],
          [1.5, 1.52, 0.1],
          [1.72, 1.78, 0.12],
        ];
      P.tube(spine, [0.02, 0.05, 0.09, 0.11, 0.11, 0.09, 0.08, 0.07], 8, B);
      for (let i = 1; i < spine.length; i++)
        for (let j = 0; j < 3; j++) {
          const a = spine[i - 1]!,
            b = spine[i]!,
            t = j / 3;
          P.blob(
            [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 0.07, a[2] + (b[2] - a[2]) * t],
            [0.07, 0.1, 0.075],
            r,
            0.08,
            B,
            -9,
            2,
          );
        }
      for (let k = 0; k < 7; k++) {
        const x = -0.7 + k * 0.24,
          w = 0.62 - 0.07 * Math.abs(k - 3);
        for (const s of [-1, 1])
          if (!(k === 2 && s === 1))
            P.tube(
              [
                [x, 1.16, 0],
                [x + 0.05, 0.98, s * w],
                [x + 0.1, 0.52, s * w * 0.95],
                [x + 0.12, 0.28, s * w * 0.45],
              ],
              [0.05, 0.05, 0.04, 0.012],
              6,
              B,
              1,
              r.next(),
            );
      }
      for (const [x, s] of [
        [-0.95, -1],
        [-0.95, 1],
        [0.78, -1],
        [0.78, 1],
      ] as const) {
        P.tube(
          [
            [x, 1.05, s * 0.32],
            [x + 0.03, 0.62, s * 0.44],
            [x, 0.55, s * 0.44],
            [x, 0.08, s * 0.44],
          ],
          [0.09, 0.055, 0.075, 0.075],
          7,
          B,
        );
        for (let q = 0; q < 3; q++) P.blob([x + 0.13, 0.05, s * 0.44 + (q - 1) * 0.1], [0.09, 0.05, 0.045], r, 0.05, B, -9, 2);
      }
      P.blob([1.98, 1.92, 0.12], [0.36, 0.2, 0.22], r, 0.06, B, -9, 6);
      P.blob([2.26, 1.86, 0.12], [0.2, 0.13, 0.17], r, 0.06, B, -9, 5);
      P.blob([2.02, 1.98, 0.32], [0.1, 0.085, 0.05], r, 0, 13, -9, 3);
      P.blob([2.02, 1.98, -0.08], [0.1, 0.085, 0.05], r, 0, 13, -9, 3);
      P.tube(
        [
          [1.78, 1.76, 0.12],
          [2.1, 1.7, 0.12],
          [2.4, 1.76, 0.12],
        ],
        [0.03, 0.045, 0.02],
        6,
        B,
      );
    },
  },
  // an island, one would think: mossy plates, a little palm, a pond of its own
  shell: {
    look: { stiff: 1, tall: 1, veins: 0, hull: 1.1, lean: -1 },
    variants: 1,
    radius: 0,
    tints: [6],
    float: true,
    build: (P, r) => {
      P.tube(
        [
          [0, -1.2, 0],
          [0, -0.35, 0],
          [0, 0.0, 0],
          [0, 0.42, 0],
          [0, 0.86, 0],
          [0, 1.16, 0],
          [0, 1.24, 0],
        ],
        [1.7, 2.12, 2.2, 1.98, 1.42, 0.62, 0.01],
        26,
        16,
        1,
        0.3,
        0.02,
      );
      for (let ring = 0; ring < 3; ring++) {
        const n = [1, 6, 10][ring]!,
          R = [0, 1.02, 1.8][ring]!,
          y = [1.2, 1.0, 0.46][ring]!,
          s = [0.52, 0.5, 0.48][ring]!;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * 6.283 + ring * 0.3;
          P.blob(
            [Math.cos(a) * R, y, Math.sin(a) * R],
            [s, 0.2, s],
            r,
            0.05,
            k % 3 === 0 ? 16 : k % 3 === 1 ? 18 : 1,
            -9,
            5,
            0.05,
          );
        }
      }
      for (let k = 0; k < 9; k++) {
        const a = r.range(0, 6.28),
          d = r.range(0.3, 1.6),
          y = 1.22 - 0.22 * d * d;
        frond(P, r, a, r.range(0.4, 0.7), 0.35, 0.2, 5, 0.3, y, k % 2 ? 1 : 14, d);
      }
      P.tube(
        [
          [-0.35, 1.1, -0.2],
          [-0.45, 1.9, -0.25],
          [-0.3, 2.6, -0.2],
        ],
        [0.13, 0.085, 0.07],
        8,
        4,
        2,
        0.4,
        0.1,
      );
      const Q = new Pen();
      for (let k = 0; k < 9; k++)
        frond(Q, r, (k / 9) * 6.283, r.range(0.9, 1.25), r.range(0.3, 0.55), r.range(0.4, 0.8), 7, 0.25, 0, 0, 0.04);
      merge(P, Q, -0.3, 2.6, -0.2);
    },
  },
  // three trunks that came down across the water, with what the water has brought. Lies along (0.48, 0.88), which is across the arm
  jam: {
    look: { stiff: 1, tall: 2, veins: 0, hull: 1, lean: -1 },
    variants: 1,
    radius: 0,
    tints: [4],
    float: true,
    build: (P, r) => {
      const trunk = (x: number, z: number, y: number, a: number, L: number, w: number, tilt: number) => {
        const dx = Math.sin(a),
          dz = Math.cos(a),
          q = (t: number, up = 0): P3 => [x + dx * L * t, y + tilt * t + up, z + dz * L * t];
        P.tube(
          [q(-0.502), q(-0.5), q(-0.2, 0.06), q(0.15, -0.04), q(0.5), q(0.502)],
          [0.001, w * 1.35, w * 1.05, w * 0.95, w * 0.7, 0.001],
          14,
          4,
          2,
          r.next(),
          0.06,
        );
        /* stumps of branches, and moss on the upper side */ for (let k = 0; k < 4; k++) {
          const t = r.range(-0.3, 0.42),
            s = r.next() < 0.5 ? -1 : 1,
            h = r.range(0.5, 1.2),
            b = q(t, w * 0.6);
          P.tube(
            [
              b,
              [b[0] + dz * s * h * 0.4, b[1] + h * 0.6, b[2] - dx * s * h * 0.4],
              [b[0] + dz * s * h * 0.7, b[1] + h, b[2] - dx * s * h * 0.6],
            ],
            [w * 0.26, w * 0.17, 0.03],
            7,
            4,
            2,
            0.3,
          );
          const m = q(r.range(-0.42, 0.42), w * 0.85);
          P.blob(m, [0.55, 0.13, 0.4], r, 0.05, 18, -9, 5, 0.05);
          beard(P, r, m[0], m[1] - 0.05, m[2] + w * 0.8, 0.5, 0.07);
        }
      };
      trunk(-0.1, -0.2, 0.18, 0.5, 9.4, 0.62, 0.5);
      trunk(0.9, 0.7, 0.62, 0.16, 7.6, 0.5, -0.7);
      trunk(-0.6, 0.4, 0.95, 0.95, 6.8, 0.42, 0.5);
      for (let k = 0; k < 7; k++) {
        const a = r.range(0, 6.28),
          t = r.range(-3.6, 3.6);
        P.tube(
          [
            [0.48 * t - 1.1, 0.05, 0.88 * t],
            [0.48 * t - 1.1 + Math.cos(a) * 0.9, 0.25, 0.88 * t + Math.sin(a) * 0.9],
          ],
          [0.09, 0.03],
          6,
          4,
          2,
          0.3,
        );
      }
    },
  },
  // the man's gallery: what he says he saw, every time a little bigger
  drawings: {
    look: { stiff: 1, tall: 1.9, veins: 0, hull: 0.8, lean: -1 },
    variants: 1,
    radius: 0,
    tints: [4],
    build: (P, r) => {
      const wave = (x: number, y: number, k: number, humps: number) => {
        P.tube(
          Array.from(
            { length: humps * 6 + 1 },
            (_, i) =>
              [x + (i / (humps * 6) - 0.62) * k * 1.0, y + Math.abs(Math.sin((i / 6) * Math.PI)) * k * 0.2 - k * 0.1, 0.13] as P3,
          ),
          Array(humps * 6 + 1).fill(k * 0.035),
          5,
          13,
        );
        const nx = x + k * 0.38;
        P.tube(
          [
            [nx, y - k * 0.1, 0.13],
            [nx + 0.02, y + k * 0.18, 0.13],
            [nx + k * 0.05, y + k * 0.36, 0.13],
            [nx + k * 0.16, y + k * 0.36, 0.13],
          ],
          [0.045, 0.04, 0.045, 0.05].map((q) => q * k),
          6,
          11,
        );
        P.blob([nx + k * 0.1, y + k * 0.4, 0.17], [0.022 * k, 0.022 * k, 0.01], r, 0, 17, -9, 2);
      };
      for (const [x, y, w, h, t, k, n] of [
        [-1.45, 0.82, 0.36, 0.28, 0.06, 0.55, 2],
        [-0.35, 1.05, 0.52, 0.42, -0.04, 0.88, 3],
        [1.15, 1.3, 0.86, 0.66, 0.03, 1.5, 4],
      ] as const) {
        P.tube(
          [
            [x, -0.5, 0],
            [x, y, 0],
            [x, y + h + 0.12, 0],
          ],
          [0.06, 0.055, 0.045],
          7,
          4,
          2,
          r.next(),
        );
        const q = P.p.length;
        P.blob([0, 0, 0], [1, 1, 1], r, 0, 12, -9, 6);
        for (let i = q; i < P.p.length; i += 3) {
          const u = P.p[i]!,
            v = P.p[i + 1]!,
            m = Math.pow(Math.hypot(u, v) / Math.max(Math.abs(u), Math.abs(v), 1e-5), 0.8),
            a = u * m * w,
            b = v * m * h;
          P.p[i] = x + a - b * t;
          P.p[i + 1] = y + b + a * t;
          P.p[i + 2] = 0.06 + P.p[i + 2]! * 0.04;
        }
        wave(x, y, k, n);
      }
    },
  },
};
Object.assign(SPECIES, BOG);
/** What stands in the swamp. Trees frame it to the north and at the sides, the south stays low, deep water and everybody's place stay clear. */
export function swampland(f: Sower) {
  const { solid } = f,
    TREES = ['cypress', 'snag'],
    hue = (s: string, x: number, z: number) => {
      const t = SPECIES[s]!.tints;
      return t[Math.min(t.length - 1, Math.floor(clamp((noise2(x * 0.15 + 5, z * 0.15 + 2) - 0.5) * 1.7 + 0.5) * t.length))]!;
    },
    body = (s: string, x: number, z: number, k: number) => {
      if (TREES.includes(s)) solid.push({ x, z, r: SPECIES[s]!.radius * k, big: s === 'cypress', push: false, tall: true, h: 6 });
    },
    /** by hand */ put = (s: string, x: number, z: number, k = 1, yaw = f.at(x, z).range(0, 6.28), tint = hue(s, x, z)) => {
      f.set(s, x, z, k, tint, yaw);
      body(s, x, z, k);
    };
  /* in a set place, but only if there is room: its shape comes from the spot. By a running number, one that is left out would change the shape of all that follow */ const grown =
    (s: string, x: number, z: number, k: number, tint = hue(s, x, z)) => f.grow(s, x, z, k, tint, f.at(x, z).range(0, 6.28));
  const places = [
      CROC,
      MOOR,
      /* before the slab with the fish */ { x: SLAB.x, z: SLAB.z + 1.6 },
      GATE,
      TURTLE,
      GALLERY,
      BONES,
      PERCH,
      ...TRAPS,
      ...PADS,
    ],
    clear = (x: number, z: number, d: number) =>
      places.every((p) => Math.hypot(p.x - x, p.z - z) > d) && RUSHES.every((p) => Math.hypot(p.x - x, p.z - z) > d * 0.7),
    /* metres to the way from the nest */ lane = (x: number, z: number) => wayDist(TO_SWAMP, x, z),
    /* and the reeds before the crocodile's nose: she is to be seen */ room = (s: string, x: number, z: number) =>
      offStream(x, z) &&
      armDist(x, z) > 2.2 &&
      bywayEdge(x, z) > (SMALL.includes(s) ? -1.4 : 0.5) &&
      !(s === 'bulrush' && Math.hypot(x - CROC.x - 1.2, z - CROC.z - 3.2) < 3.6);
  const LOW = ['knees', 'bulrush', 'umbrella', 'fern', 'broadleaf'],
    /* nothing tall may stand between the viewer and deep water */ fore = (x: number, z: number) =>
      [1.6, 3, 4.4].some((d) => depthAt(x, z - d) > 1.1);
  const sow = (
    s: string,
    dice: number,
    tries: number,
    gap: number,
    size: [number, number],
    ok: (depth: number, z: number, x: number, rr: number) => number,
    space = 1.2,
    apart = [s],
  ) => {
    const takes: Bed['ok'] = (x, z) => {
      const rr = Math.hypot(x - SWAMP.x, z - SWAMP.z);
      if (
        marshMask(x, z) < 0.35 ||
        !clear(x, z, space) ||
        (lane(x, z) < 2.9 && rr > 14) ||
        !room(s, x, z) ||
        (LOW.includes(s) && fore(x, z))
      )
        return 0;
      const d = depthAt(x, z);
      return ok(d || -heightAt(x, z), z - SWAMP.z, x - SWAMP.x, rr);
    };
    f.sow({
      name: 'swamp ' + s,
      dice,
      tries,
      area: [SWAMP.x - 25, SWAMP.x + 25, SWAMP.z - 25, SWAMP.z + 25],
      kinds: s,
      size,
      ok: takes,
      gap,
      apart,
      put: (_s, x, z, k) => {
        f.grow(s, x, z, k, hue(s, x, z));
        body(s, x, z, k);
      },
    });
  };
  // the frame, set by hand
  for (const [x, z, k] of [
    [-6.2, -15.6, 1.15],
    [-15.6, -11.8, 1.1],
    [18.4, -9.6, 1.15],
    [-19.6, 0.6, 1.0],
    [22.4, -3.4, 0.95],
    [12.4, -16.0, 1.05],
    [1.6, -18.6, 1.25],
    [-20.4, -7.4, 1.1],
    [16.4, -14.4, 1.2],
  ] as const) {
    const p = at(x, z);
    put('cypress', p.x, p.z, k);
  }
  for (const [x, z, k] of [
    [-4.6, -9.6, 1.0],
    [5.6, -8.9, 0.8],
    [9.4, -13.4, 0.85],
    [-15.4, -4.6, 0.9],
  ] as const) {
    const p = at(x, z);
    put('snag', p.x, p.z, k, 1.2 + x);
  }
  sow('cypress', 1, 0.0374, 4.4, [0.85, 1.2], (d, z, _x, q) => (q > 20.8 && z < 1 && d < 0.4 ? 1 : 0), 3.5, TREES);
  sow('snag', 1, 0.0, 6, [0.6, 1.0], (d, z) => (d < 0.4 && z < -4 ? 0.6 : 0), 3.2, TREES);
  for (const c of RUSHES)
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        d = 0.54 * Math.sqrt(i);
      const x = c.x + Math.cos(a) * d,
        z = c.z + Math.sin(a) * d;
      if (room('bulrush', x, z)) grown('bulrush', x, z, f.at(x, z, 'size').range(0.92, 1.06), i % 3 === 1 ? 14 : 15);
    }
  put('relative', BONES.x, BONES.z, 1.25, -0.35);
  solid.push({ x: BONES.x, z: BONES.z, r: 1.0, big: true, push: false });
  put('shell', TURTLE.x, TURTLE.z, 1.0, 0.4);
  solid.push({ x: TURTLE.x, z: TURTLE.z, r: 2.1, big: true, push: false, h: 3.2 });
  put('drawings', GALLERY.x, GALLERY.z, 1.0, 0.0);
  for (const o of [-1.4, -0.3, 1.1]) solid.push({ x: GALLERY.x + o, z: GALLERY.z, r: 0.3, big: false, push: false });
  put('slab', SLAB.x, SLAB.z, 0.8, 0.3);
  solid.push({ ...SLAB, r: 0.6, big: false, push: false });
  put('pit', MOOR.x + 2.9, MOOR.z + 0.3, 0.8);
  put('flame', MOOR.x + 2.9, MOOR.z + 0.3, 0.5, 2, 5);
  solid.push({ x: MOOR.x + 2.9, z: MOOR.z + 0.3, r: 0.45, big: false, push: false });
  put('stool', MOOR.x + 0.3, MOOR.z - 0.6, 1);
  for (const p of PADS) put('bigpad', p.x, p.z, 1.05);
  solid.push({ x: CROC.x, z: CROC.z - 0.2, r: 1.45, big: true, push: false, h: 1.8 });
  // big shapes, then middling, then small, with bare water between
  const rim = (d: number) => smooth(1.0, 0.45, d) * smooth(-0.05, 0.1, d),
    dry = (d: number) => smooth(0.12, -0.12, d),
    clump = (x: number, z: number, f: number) => smooth(0.45, 0.7, 0.5 + 0.5 * Math.sin(x * f + 1) * Math.cos(z * f * 1.3 + 2));
  sow('bulrush', 2, 0.82, 0.6, [0.55, 0.9], (d, z, x) => rim(d) * clump(x, z, 0.45) * (z > 10 ? 0.4 : 1), 2.2);
  sow('umbrella', 1, 0.161, 1.3, [0.7, 1.25], (d, z, x) => (d < 0.6 ? 1 : 0) * clump(x + 4, z, 0.4) * (z > 9 ? 0.5 : 1), 2.4);
  sow('knees', 19, 0.0708, 1.0, [0.7, 1.5], (d, _z, x) => (d < 0.4 ? 0.5 + 0.2 * Math.sin(x) : 0), 2.0);
  sow('sedge', 1, 0.545, 0.7, [0.6, 1.15], (d, z, x) => dry(d) * (0.12 + 0.88 * clump(x, z, 0.55)), 1.9);
  sow('cotton', 3005, 0.19, 0.6, [0.8, 1.3], (d, z, x) => dry(d) * clump(x + 9, z + 3, 0.6), 1.7);
  sow('fern', 7, 0.0729, 1.6, [0.7, 1.4], (d, _z, _x, q) => (d < 0 && q > 18 ? 1 : 0), 2.4);
  sow(
    'lily',
    1,
    0.526,
    0.72,
    [0.8, 1.5],
    (d, z, x) => (d > 0.3 && Math.hypot(x - 0.5, z - 2) > 4.6 ? Math.pow(clump(x + 2, z - 1, 0.42), 2) : 0),
    1.5,
  );
  sow('tangle', 4, 0.527, 0.9, [0.7, 1.2], (d, z, x) => (d > 1.3 ? 0.15 + 0.85 * clump(x, z, 0.7) : 0), 1.1);
  sow('pebble', 1, 0.00776, 0.8, [0.6, 2.2], (d) => (d > 1.4 || d < 0.05 ? 0.4 : 0), 1);
  sow('litter', 4, 0.0362, 0.8, [0.8, 1.5], (d) => dry(d), 1);
  sow('mushroom', 3, 0.0294, 1.5, [0.8, 1.3], (d, _z, _x, q) => (d < -0.1 && q > 13 ? 0.6 : 0), 1.5);
  /* the ground gets wet before the swamp begins, and its plants come to meet him */ for (const [s, dice, tries, gap, size] of [
    ['sedge', 21, 0.5, 0.8, [0.5, 0.95]],
    ['bulrush', 22, 0.12, 0.9, [0.45, 0.65]],
    ['knees', 23, 0.05, 1.2, [0.5, 0.9]],
  ] as [string, number, number, number, [number, number]][])
    f.sow({
      name: 'damp ' + s,
      dice,
      tries,
      area: [12, 32, -12, 12],
      kinds: s,
      size,
      ok: (x, z) => {
        const d = lane(x, z);
        return marshMask(x, z) < 0.35 && d > 1.5 && d < 4.4 && offStream(x, z)
          ? smooth(36, 26, Math.hypot(x - SWAMP.x, z - SWAMP.z))
          : 0;
      },
      gap,
      put: (_s, x, z, k) => f.grow(s, x, z, k, hue(s, x, z)),
    });
  // where the water leaves lie old cypresses, one over the other. He swims up to them and no further
  put('jam', JAM.x, JAM.z, 1, 0);
  for (const [x, z, r] of [
    [-1.7, -2.9, 0.8],
    [-0.9, -1.4, 0.8],
    [0, 0, 0.9],
    [0.8, 1.5, 0.8],
    [1.6, 3.0, 0.8],
  ] as const)
    solid.push({ x: JAM.x + x, z: JAM.z + z, r, big: true, push: false });
  // beyond where he can go the jungle closes again
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * 6.283,
      R = 22.6 + 1.2 * Math.sin(i * 2.4),
      x = SWAMP.x + Math.cos(a) * R,
      z = SWAMP.z + Math.sin(a) * R;
    const s = ['fern', 'umbrella', 'broadleaf', 'sedge'][i % 4]!;
    if (tendedEdge(x, z) < 1 || (lane(x, z) < 3.4 && x < SWAMP.x) || !room(s, x, z)) continue;
    grown(s, x, z, [1.9, 1.5, 1.6, 1.7][i % 4]!);
  }
}
