import * as THREE from 'three';
import { Pen } from '../world/plants';
import { castMaterials } from '../render/materials';
import type { Pipeline } from '../render/pipeline';
import { Rng, smooth } from '../core/rng';
import type { LootKind } from './layout';
type C3 = [number, number, number];
/** Colours for things that are carried or worn. Index = the `pal` number given to Pen. No mauve: that is the hero's. */
const INK: C3 = [0.1, 0.08, 0.09],
  COL: C3[] = [
    [0.38, 0.63, 0.47],
    [0.54, 0.69, 0.36],
    [0.8, 0.74, 0.38],
    [0.38, 0.58, 0.6],
    [0.62, 0.45, 0.3],
    [0.87, 0.47, 0.22],
    [0.62, 0.64, 0.64],
    [0.95, 0.76, 0.32],
    [0.42, 0.6, 0.48],
    [0.93, 0.89, 0.78],
    [0.84, 0.65, 0.44],
    [0.74, 0.36, 0.26],
    [0.92, 0.8, 0.52],
    INK,
    [0.46, 0.66, 0.34],
    [0.99, 0.95, 0.91],
    [0.42, 0.56, 0.64],
    [0.34, 0.24, 0.2],
    [0.3, 0.34, 0.52],
    /* 19: only for pictures of him */ [0.62, 0.36, 0.46],
    [0.82, 0.2, 0.13],
    /* 21: army olive */ [0.45, 0.5, 0.3],
    /* 22: glows */ [0.5, 0.9, 0.8],
    /* 23: the egg's ochre; its bands are painted on, see `banded` */ [0.89, 0.6, 0.22],
  ],
  OCHRE = 23;
/** The egg: half of its width, height and depth. */
const EGG: C3 = [0.235, 0.27, 0.235];
/** Dark bands on ochre, as if laid round it with a brush (the user's choice, 2026-12-29): on sand a pale egg is lost. The colour of a spot on it. */
const banded = (x: number, y: number, z: number): C3 | null => {
  const X = x / EGG[0],
    Y = y / EGG[1],
    Z = z / EGG[2];
  /* a piece that lies beside it is plain */ if (Math.hypot(X, Y, Z) > 1.15) return null;
  const sway = 0.055 * Math.sin(X * 7 + Z * 3) + 0.044 * Math.sin(Z * 11 - Y * 5) + 0.033 * Math.sin(Y * 19 + X * 13),
    off = Math.abs(((Y + sway + 2.02) % 0.5) - 0.25),
    k = 1 - smooth(0.06, 0.1, off),
    base = COL[OCHRE]!;
  return [0.36, 0.19, 0.13].map((c, i) => base[i]! + (c - base[i]!) * k) as C3;
};
const geo = (f: (P: Pen, r: Rng) => void, seed = 3) => {
  const P = new Pen();
  f(P, new Rng(seed));
  const g = new THREE.BufferGeometry(),
    t: number[] = [];
  for (let i = 0; i < P.f.length; i += 4) {
    const pal = Math.max(0, P.f[i + 2]!),
      q = (i / 4) * 3;
    t.push(...((pal === OCHRE && banded(P.p[q]!, P.p[q + 1]!, P.p[q + 2]!)) || COL[pal]!));
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(P.n, 3));
  g.setAttribute('_tint', new THREE.Float32BufferAttribute(t, 3));
  g.setIndex(P.i);
  return g;
};
const ring = (P: Pen, R: number, y: number, w: number, pal: number, n = 18) =>
  P.tube(
    Array.from({ length: n + 1 }, (_, i) => [Math.cos((i / n) * 6.283) * R, y, Math.sin((i / n) * 6.283) * R] as C3),
    Array(n + 1).fill(w),
    6,
    pal,
    1,
    0.5,
  );
const leaf = (P: Pen, x: number, y: number, z: number, yaw: number, L: number, pal = 1) =>
  P.tube(
    [
      [x, y, z],
      [x + Math.cos(yaw) * L * 0.5, y + L * 0.32, z + Math.sin(yaw) * L * 0.5],
      [x + Math.cos(yaw) * L, y + L * 0.12, z + Math.sin(yaw) * L],
    ],
    [0.02, L * 0.22, 0.005],
    5,
    pal,
    1,
  );
/** A trunk that has lost its top, 3.4 m high: burnt it is the stump at the warm stones, painted it is the totem in the camp. The same outline on purpose: what fell over there will fall over here. */
const SNAG = 3.4,
  snag = (P: Pen, wood: number, inside: number) => {
    P.tube(
      [
        [0, -0.05, 0],
        [0.02, 0.5, 0],
        [0.03, 1.5, 0.02],
        [-0.02, 2.4, 0.01],
        [0, 2.86, 0],
      ],
      [0.4, 0.33, 0.3, 0.29, 0.31],
      12,
      wood,
      1,
      0.5,
      0.04,
    );
    P.tube(
      [
        [0, 2.84, 0],
        [0, 2.9, 0],
        [0, 2.92, 0],
      ],
      [0.3, 0.26, 0.01],
      12,
      inside,
    );
    /* broken, not sawn: one long splinter, the others lower and lower round about */ for (const [a, h] of [
      [2.6, SNAG],
      [3.7, 3.22],
      [1.6, 3.12],
      [4.8, 3.04],
      [0.5, 3.0],
      [5.8, 3.08],
    ] as const) {
      const x = Math.cos(a) * 0.21,
        z = Math.sin(a) * 0.21;
      P.tube(
        [
          [x, 2.7, z],
          [x * 1.05, 2.88, z * 1.05],
          [x * 1.1, h, z * 1.1],
        ],
        [0.13, 0.12, 0.012],
        6,
        wood,
      );
    }
  };
const post = (P: Pen, h: number, x = 0) =>
  P.tube(
    [
      [x, -0.75, 0],
      [x + 0.02, h * 0.5, 0],
      [x, h + 0.12, 0],
      [x, h + 0.13, 0],
    ],
    [0.065, 0.06, 0.055, 0.004],
    7,
    4,
    1,
    0.3,
    0.05,
  );
const stroke = (P: Pen, p: [number, number][], w: number, pal: number, z: number) =>
  P.tube(
    p.map(([x, y]) => [x, y, z] as C3),
    p.map((_, i) => (i === 0 || i === p.length - 1 ? w * 0.6 : w)),
    6,
    pal,
  );
/** a hewn plank with round corners, facing +z */
const board = (P: Pen, r: Rng, x: number, y: number, w: number, h: number, tilt: number) => {
  const at = P.p.length;
  P.blob([0, 0, 0], [1, 1, 1], r, 0, 12, -9, 6);
  const c = Math.cos(tilt),
    s = Math.sin(tilt);
  for (let i = at; i < P.p.length; i += 3) {
    const u = P.p[i]!,
      v = P.p[i + 1]!,
      k = Math.pow(Math.hypot(u, v) / Math.max(Math.abs(u), Math.abs(v), 1e-5), 0.8),
      a = u * k * w * (1 + 0.03 * Math.sin(v * 5 + w * 9)),
      b = v * k * h * (1 + 0.05 * Math.sin(u * 4 + h * 9));
    P.p[i] = x + a * c - b * s;
    P.p[i + 1] = y + a * s + b * c;
    P.p[i + 2] = 0.06 + P.p[i + 2]! * 0.04;
  }
};
/** him, as they see him: all belly, neck and tail. k = 1 is about 0.8 wide */
const him = (P: Pen, r: Rng, x: number, y: number, k: number) => {
  const z = 0.125,
    t = (p: [number, number][], w: number[]) =>
      P.tube(
        p.map(([a, b]) => [x + a * k, y + b * k, z] as C3),
        w.map((q) => q * k),
        7,
        19,
      );
  P.blob([x + 0.05 * k, y - 0.03 * k, z], [0.21 * k, 0.15 * k, 0.07], r, 0.03, 19, -9, 4);
  t(
    [
      [-0.02, -0.02],
      [-0.17, 0.1],
      [-0.2, 0.22],
    ],
    [0.1, 0.065, 0.055],
  );
  P.blob([x - 0.245 * k, y + 0.25 * k, z], [0.1 * k, 0.062 * k, 0.07], r, 0, 19, -9, 3);
  t(
    [
      [0.18, -0.02],
      [0.3, -0.07],
      [0.42, -0.04],
    ],
    [0.07, 0.035, 0.006],
  );
  for (const a of [-0.06, 0.03, 0.12, 0.19])
    t(
      [
        [a, -0.08],
        [a, -0.23],
      ],
      [0.04, 0.036],
    );
  P.blob([x - 0.25 * k, y + 0.265 * k, z + 0.07], [0.018 * k, 0.018 * k, 0.012], r, 0, 13, -9, 2);
};
const cross = (P: Pen, x: number, y: number, w: number, h: number, t: number, turn = 0) => {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  for (const [q, z] of [
    [1, 0.215],
    [-1, 0.235],
  ] as const)
    stroke(
      P,
      [-1, 0, 1].map((k) => {
        const a = k * w,
          b = k * q * h;
        return [x + a * c - b * s, y + a * s + b * c] as [number, number];
      }),
      t,
      20,
      z,
    );
};
const MAKE = {
  fruit: (P: Pen, r: Rng) => {
    P.blob([0, 0, 0], [0.25, 0.27, 0.25], r, 0.05, 5, -9, 5);
    P.tube(
      [
        [0, 0.22, 0],
        [0.02, 0.38, 0],
      ],
      [0.035, 0.025],
      6,
      4,
    );
    leaf(P, 0, 0.27, 0, 0.6, 0.3);
    leaf(P, 0, 0.27, 0, 3.4, 0.24);
  },
  melon: (P: Pen, r: Rng) => {
    P.blob([0, 0, 0], [0.34, 0.27, 0.27], r, 0.02, 14, -9, 6);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * 6.283,
        c = Math.cos(a),
        s = Math.sin(a);
      P.tube(
        Array.from({ length: 9 }, (_, i) => {
          const u = -1.25 + (i / 8) * 2.5;
          return [Math.sin(u) * 0.338, c * Math.cos(u) * 0.268, s * Math.cos(u) * 0.268] as C3;
        }),
        [0.004, 0.016, 0.022, 0.026, 0.028, 0.026, 0.022, 0.016, 0.004],
        5,
        0,
      );
    }
    P.tube(
      [
        [0.32, 0, 0],
        [0.42, 0.07, 0],
      ],
      [0.03, 0.02],
      6,
      4,
    );
  },
  corn: (P: Pen, r: Rng) => {
    P.tube(
      [
        [0, -0.3, 0],
        [0, -0.2, 0],
        [0, 0, 0],
        [0, 0.22, 0],
        [0, 0.32, 0],
      ],
      [0.05, 0.105, 0.125, 0.08, 0.01],
      10,
      7,
      1,
      0.4,
      0.12,
    );
    for (let k = 0; k < 4; k++) {
      const a = k * 1.57 + r.range(-0.2, 0.2);
      P.tube(
        [
          [0, -0.3, 0],
          [Math.cos(a) * 0.13, -0.08, Math.sin(a) * 0.13],
          [Math.cos(a) * 0.24, 0.14, Math.sin(a) * 0.24],
        ],
        [0.05, 0.07, 0.004],
        6,
        1,
      );
    }
  },
  bread: (P: Pen, r: Rng) => {
    P.blob([0, 0.02, 0], [0.34, 0.17, 0.24], r, 0.06, 10, -0.1, 5);
    for (const x of [-0.15, 0, 0.15])
      P.tube(
        [
          [x - 0.04, 0.15, -0.13],
          [x, 0.205, 0],
          [x + 0.04, 0.15, 0.13],
        ],
        [0.01, 0.026, 0.01],
        5,
        12,
      );
  },
  berries: (P: Pen, r: Rng) => {
    P.tube(
      [
        [0, -0.18, 0],
        [0, -0.17, 0],
        [0, 0, 0],
        [0, 0.08, 0],
      ],
      [0.01, 0.2, 0.27, 0.29],
      14,
      4,
      1,
      0.5,
      0.03,
    );
    ring(P, 0.29, 0.08, 0.03, 10);
    for (let i = 0; i < 14; i++) {
      const a = r.range(0, 6.28),
        d = Math.sqrt(r.next()) * 0.22;
      P.blob([Math.cos(a) * d, 0.12 + (0.22 - d) * 0.45, Math.sin(a) * d], [0.075, 0.075, 0.075], r, 0, i % 4 ? 11 : 18, -9, 2);
    }
  },
  gourd: (P: Pen, r: Rng) => {
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * 6.283;
      P.blob([Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16], [0.2, 0.25, 0.2], r, 0, 7, -9, 3);
    }
    P.tube(
      [
        [0, 0.2, 0],
        [0.03, 0.34, 0],
        [0.12, 0.42, 0.02],
      ],
      [0.06, 0.045, 0.03],
      7,
      1,
    );
    leaf(P, 0, 0.24, 0, 2, 0.34);
  },
  stone: (P: Pen, r: Rng) => {
    /* any finer, and the ink behind it shows through in a line round its middle */ P.blob([0, 0, 0], EGG, r, 0.03, OCHRE, -9, 12);
  },
  drum: (P: Pen) => {
    P.tube(
      [
        [0, 0, 0],
        [0, 0.01, 0],
        [0, 0.18, 0],
        [0, 0.5, 0],
        [0, 0.66, 0],
        [0, 0.67, 0],
      ],
      [0.02, 0.32, 0.43, 0.45, 0.4, 0.4],
      22,
      11,
      1,
      0.5,
    );
    P.tube(
      [
        [0, 0.665, 0],
        [0, 0.7, 0],
        [0, 0.715, 0],
      ],
      [0.43, 0.42, 0.005],
      22,
      15,
    );
    ring(P, 0.415, 0.64, 0.032, 4, 22);
    ring(P, 0.36, 0.07, 0.032, 4, 22);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * 6.283,
        b = a + 0.35;
      P.tube(
        [
          [Math.cos(a) * 0.43, 0.62, Math.sin(a) * 0.43],
          [Math.cos((a + b) / 2) * 0.475, 0.36, Math.sin((a + b) / 2) * 0.475],
          [Math.cos(b) * 0.37, 0.09, Math.sin(b) * 0.37],
        ],
        [0.014, 0.014, 0.014],
        5,
        12,
      );
    }
  },
  // a fur hat with a bone through it and a beard on a string: nobody could be fooled by it
  /** comes with him, see fromWig */ hat: () => {},
  // ever bigger, ever crosser: one for each time he was thrown out
  sign1: (P: Pen, r: Rng) => {
    post(P, 0.78);
    board(P, r, 0, 0.72, 0.36, 0.25, 0.04);
    him(P, r, 0, 0.7, 0.62);
    cross(P, 0, 0.72, 0.27, 0.18, 0.018);
  },
  sign2: (P: Pen, r: Rng) => {
    post(P, 1.62);
    board(P, r, 0, 1.36, 0.6, 0.42, -0.05);
    him(P, r, 0, 1.33, 1.05);
    cross(P, 0, 1.36, 0.48, 0.32, 0.03);
  },
  // a portrait, by somebody who had a bad day
  sign3: (P: Pen, r: Rng) => {
    post(P, 1.12, 0.12);
    board(P, r, 0.03, 1.06, 0.5, 0.5, 0.2);
    const Z = 0.12,
      y = 1.04,
      line = (p: [number, number][], w: number, pal = 13) => stroke(P, p, w, pal, Z + 0.05);
    P.tube(
      [
        [0.12, 0.62, Z],
        [0.1, 0.8, Z],
        [0.06, 0.95, Z],
      ],
      [0.13, 0.12, 0.12],
      8,
      19,
    );
    P.blob([0.06, y + 0.12, Z], [0.26, 0.24, 0.04], r, 0.03, 19, -9, 4);
    P.blob([-0.14, y - 0.04, Z + 0.01], [0.24, 0.13, 0.04], r, 0.05, 19, -9, 4);
    for (const [x, q] of [
      [-0.02, 0.09],
      [0.17, 0.065],
    ] as const) {
      P.blob([x, y + 0.17, Z + 0.045], [q, q, 0.02], r, 0, 15, -9, 3);
      P.blob([x + (x < 0 ? 0.03 : -0.025), y + 0.15, Z + 0.07], [0.025, 0.025, 0.012], r, 0, 13, -9, 2);
      line(
        [
          [x - q, y + 0.05],
          [x, y + 0.025],
          [x + q, y + 0.05],
        ],
        0.012,
      );
    }
    for (const x of [-0.3, -0.21]) P.blob([x, y + 0.01, Z + 0.05], [0.026, 0.032, 0.012], r, 0, 13, -9, 2);
    line(
      [
        [-0.34, y - 0.1],
        [-0.2, y - 0.08],
        [-0.04, y - 0.11],
        [0.06, y - 0.05],
      ],
      0.014,
    );
    P.blob([-0.24, y - 0.17, Z + 0.05], [0.05, 0.08, 0.015], r, 0, 20, -9, 2);
    for (const x of [0.02, 0.08, 0.14])
      line(
        [
          [x, y + 0.34],
          [x + 0.02, y + 0.43],
        ],
        0.012,
      );
    cross(P, 0.02, 1.06, 0.42, 0.42, 0.024, 0.2);
  },
  sign4: (P: Pen, r: Rng) => {
    post(P, 2.15, -0.45);
    post(P, 2.3, 0.45);
    board(P, r, 0, 1.72, 0.9, 0.56, 0.03);
    him(P, r, 0, 1.68, 1.55);
    cross(P, 0, 1.72, 0.74, 0.45, 0.045);
    for (const [a, b] of [
      [-0.42, 0.34],
      [0.42, 0.34],
    ] as const) {
      P.tube(
        [
          [a, 2.34, 0.08],
          [a * 0.2, 2.44, 0.08],
          [-a, 2.62, 0.08],
        ],
        [0.045, 0.03, 0.045],
        7,
        9,
      );
      for (const [x, y] of [
        [a, 2.34],
        [-a, 2.62],
      ] as const)
        for (const d of [-0.04, 0.04]) P.blob([x + d, y + d * Math.sign(a), 0.08], [0.055, 0.055, 0.05], r, 0, 9, -9, 2);
      void b;
    }
    board(P, r, 0.02, 0.98, 0.46, 0.17, -0.09);
    for (let k = 0; k < 4; k++)
      stroke(
        P,
        [
          [-0.24 + k * 0.13, 0.9],
          [-0.22 + k * 0.13, 1.07],
        ],
        0.022,
        13,
        0.12,
      );
    stroke(
      P,
      [
        [-0.33, 0.93],
        [0.27, 1.05],
      ],
      0.022,
      20,
      0.14,
    );
  },
  /* what is left of the egg: the lower half, still standing, thick, with a jagged edge, and three pieces */ shell: (
    P: Pen,
    r: Rng,
  ) => {
    const N = 18,
      at = (a: number, h: number, R: number): [number, number, number] => {
        const q = Math.sqrt(Math.max(0, 1 - h * h));
        return [Math.sin(a) * q * EGG[0] * R, h * EGG[1] * R, Math.cos(a) * q * EGG[2] * R];
      },
      face = (a: number[], b: number[], c: number[], d: number[], n: [number, number, number], pal: number) => {
        type T = [number, number, number];
        const u = [0, 1, 2].map((i) => c[i]! - a[i]!),
          v = [0, 1, 2].map((i) => d[i]! - a[i]!),
          s =
            (u[1]! * v[2]! - u[2]! * v[1]!) * n[0] +
            (u[2]! * v[0]! - u[0]! * v[2]!) * n[1] +
            (u[0]! * v[1]! - u[1]! * v[0]!) * n[2];
        if (s >= 0) P.quad(a as T, b as T, c as T, d as T, n, pal, 1);
        else P.quad(a as T, d as T, c as T, b as T, n, pal, 1);
      },
      edge = Array.from({ length: N }, (_, k) => (k % 2 ? 0.02 : 0.42) + r.range(-0.12, 0.12)),
      rows = 18,
      /* the bands need more corners than the edge has teeth */ FINE = 4;
    for (let k = 0; k < N * FINE; k++) {
      const tooth = (q: number) => {
          const i = Math.floor(q / FINE);
          return edge[i % N]! + (edge[(i + 1) % N]! - edge[i % N]!) * ((q % FINE) / FINE);
        },
        a = (k / N / FINE) * 6.283,
        b = ((k + 1) / N / FINE) * 6.283,
        A = tooth(k),
        B = tooth(k + 1),
        m = (a + b) / 2;
      for (let j = 0; j < rows; j++) {
        const h = (e: number, q: number) => -1 + (e + 1) * (q / rows),
          y = h((A + B) / 2, j + 0.5),
          o = Math.sqrt(Math.max(0.02, 1 - y * y));
        for (const [R, pal, s] of [
          [1, OCHRE, 1],
          [0.86, 9, -1],
        ] as const)
          face(
            at(a, h(A, j), R),
            at(b, h(B, j), R),
            at(b, h(B, j + 1), R),
            at(a, h(A, j + 1), R),
            [Math.sin(m) * o * s, y * s, Math.cos(m) * o * s],
            pal,
          );
      }
      face(at(a, A, 1), at(b, B, 1), at(b, B, 0.86), at(a, A, 0.86), [0, 1, 0], 9);
    }
    for (const [x, z, s] of [
      [0.74, 0.32, 1],
      [-0.6, 0.62, 0.8],
      [0.22, 0.9, 0.65],
    ] as const) {
      P.blob([x, -0.33, z], [0.13 * s, 0.045, 0.1 * s], r, 0.28, OCHRE, -9, 2);
      P.blob([x + 0.02, -0.295, z], [0.1 * s, 0.02, 0.028 * s], r, 0.1, 17, -9, 2);
    }
  },
  club: (P: Pen, r: Rng) =>
    P.tube(
      [
        [0, 0.05, -0.12],
        [0, 0.03, 0.1],
        [0, 0, 0.45],
        [0, 0, 0.62],
        [0, 0, 0.66],
      ],
      [0.03, 0.035, 0.08, 0.075, 0.01],
      9,
      4,
      1,
      r.next(),
      0.1,
    ),
  broom: (P: Pen, r: Rng) => {
    P.tube(
      [
        [0, 0.55, -0.45],
        [0, 0, 0],
        [0, -0.42, 0.36],
      ],
      [0.024, 0.024, 0.024],
      6,
      4,
    );
    for (let k = 0; k < 9; k++) {
      const a = r.range(0, 6.28),
        d = r.range(0.02, 0.17);
      P.tube(
        [
          [0, -0.38, 0.33],
          [Math.cos(a) * d * 0.6, -0.55, 0.45 + Math.sin(a) * d * 0.4],
          [Math.cos(a) * d, -0.72, 0.56 + Math.sin(a) * d],
        ],
        [0.035, 0.035, 0.006],
        5,
        12,
      );
    }
  },
  spear: (P: Pen) => {
    P.tube(
      [
        [0, -0.45, 0],
        [0, 0, 0],
        [0.01, 1.15, 0],
      ],
      [0.022, 0.026, 0.02],
      6,
      4,
    );
    P.tube(
      [
        [0, 1.1, 0],
        [0, 1.18, 0],
        [0, 1.4, 0],
      ],
      [0.02, 0.07, 0.003],
      5,
      6,
    );
    ring(P, 0.03, 1.12, 0.018, 12, 8);
  },
  // two rings of bone: he looks through them and is none the wiser
  specs: (P: Pen) => {
    for (const s of [-1, 1]) {
      const n = 14;
      P.tube(
        Array.from(
          { length: n + 1 },
          (_, i) => [s * 0.115 + Math.cos((i / n) * 6.283) * 0.095, Math.sin((i / n) * 6.283) * 0.095, 0] as C3,
        ),
        Array(n + 1).fill(0.022),
        6,
        15,
      );
      P.tube(
        [
          [s * 0.2, 0.01, 0],
          [s * 0.3, 0.02, -0.12],
          [s * 0.31, 0.0, -0.3],
        ],
        [0.016, 0.016, 0.014],
        5,
        15,
      );
    }
    P.tube(
      [
        [-0.03, 0.02, 0.01],
        [0.03, 0.02, 0.01],
      ],
      [0.02, 0.02],
      5,
      15,
    );
  },
  brush: (P: Pen, r: Rng) => {
    P.tube(
      [
        [0, -0.18, 0],
        [0, 0.3, 0],
        [0, 0.36, 0],
      ],
      [0.018, 0.022, 0.03],
      6,
      4,
    );
    P.blob([0, 0.44, 0], [0.055, 0.12, 0.045], r, 0.1, 11, -9, 4);
  },
  glowcap: (P: Pen) => {
    for (const [x, z, h, R] of [
      [0, 0, 0.42, 0.3],
      [0.22, 0.1, 0.24, 0.16],
      [-0.2, 0.13, 0.17, 0.12],
    ] as const) {
      P.tube(
        [
          [x * 0.4, 0, z * 0.4],
          [x, h * 0.6, z],
          [x, h, z],
        ],
        [R * 0.3, R * 0.2, R * 0.2],
        8,
        15,
      );
      P.tube(
        [
          [x, h - 0.04, z],
          [x, h, z],
          [x, h + R * 0.45, z],
          [x, h + R * 0.85, z],
          [x, h + R * 0.95, z],
        ],
        [R * 0.35, R, R * 0.84, R * 0.36, 0.002],
        14,
        22,
      );
      for (let k = 0; k < 4; k++)
        P.blob(
          [x + Math.cos(k * 1.6) * R * 0.6, h + R * 0.62, z + Math.sin(k * 1.6) * R * 0.6],
          [R * 0.13, R * 0.09, R * 0.13],
          new Rng(3),
          0,
          15,
          -9,
          2,
        );
    }
  },
  torch: (P: Pen, r: Rng) => {
    P.tube(
      [
        [0, -0.3, 0],
        [0, 0.35, 0],
        [0, 0.42, 0],
      ],
      [0.028, 0.045, 0.06],
      7,
      4,
    );
    P.blob([0, 0.52, 0], [0.1, 0.15, 0.1], r, 0.2, 7, -9, 3);
    P.tube(
      [
        [0, 0.45, 0],
        [0.03, 0.65, 0.01],
        [0, 0.88, 0],
      ],
      [0.1, 0.1, 0.003],
      8,
      5,
    );
  },
  ladle: (P: Pen, r: Rng) => {
    P.tube(
      [
        [0, 0.12, -0.12],
        [0, -0.05, 0.12],
        [0, -0.32, 0.36],
      ],
      [0.02, 0.02, 0.024],
      6,
      4,
    );
    P.blob([0, -0.36, 0.4], [0.08, 0.05, 0.08], r, 0, 4, -9, 3);
  },
  hearth: (P: Pen, r: Rng) => {
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * 6.283,
        s = r.range(0.13, 0.17);
      P.blob([Math.cos(a) * 0.36, 0.16, Math.sin(a) * 0.36], [s, s * 1.5, s], r, 0.12, 6, -9, 4);
    }
    P.tube(
      [
        [0, 0, 0],
        [0, 0.2, 0],
        [0, 0.21, 0],
      ],
      [0.34, 0.3, 0.01],
      12,
      17,
    );
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1;
      P.tube(
        [
          [Math.cos(a) * 0.3, 0.2, Math.sin(a) * 0.3],
          [-Math.cos(a) * 0.1, 0.36, -Math.sin(a) * 0.1],
        ],
        [0.05, 0.04],
        6,
        4,
      );
    }
  },
  blaze: (P: Pen) => {
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4,
        d = 0.03 + 0.028 * k,
        h = 0.62 - 0.05 * k,
        x = Math.cos(a) * d,
        z = Math.sin(a) * d;
      P.tube(
        [
          [x, 0, z],
          [x * 1.2, h * 0.3, z * 1.2],
          [x * 0.7, h * 0.7, z * 0.7],
          [x * 0.5 + 0.02, h, z * 0.5],
        ],
        [0.05, 0.095, 0.05, 0.003],
        7,
        k % 3 === 1 ? 7 : k % 3 ? 5 : 20,
      );
    }
  },
  /* what bread goes into the oven on */ peel: (P: Pen, r: Rng) => {
    P.tube(
      [
        [0, 0, -0.3],
        [0, 0, 0.1],
        [0, 0, 0.42],
      ],
      [0.026, 0.026, 0.03],
      6,
      4,
    );
    P.blob([0, 0, 0.62], [0.2, 0.028, 0.25], r, 0, 10, -9, 5);
  },
  // ---- the swamp
  fish: (P: Pen, r: Rng) => {
    P.tube(
      [
        [-0.3, 0, 0],
        [-0.24, 0, 0],
        [-0.08, 0.01, 0],
        [0.1, 0, 0],
        [0.24, -0.01, 0],
        [0.3, -0.01, 0],
      ],
      [0.05, 0.1, 0.135, 0.115, 0.045, 0.03],
      12,
      16,
    );
    for (const s of [-1, 1])
      P.tube(
        [
          [0.28, 0, 0],
          [0.38, s * 0.07, 0],
          [0.47, s * 0.13, 0],
        ],
        [0.03, 0.05, 0.006],
        6,
        3,
      );
    for (const s of [-1, 1]) {
      P.blob([-0.2, 0.04, s * 0.088], [0.032, 0.032, 0.016], r, 0, 15, -9, 2);
      P.blob([-0.2, 0.04, s * 0.102], [0.014, 0.014, 0.008], r, 0, 13, -9, 1);
    }
    leaf(P, -0.02, 0.11, 0, 0.3, 0.2, 3);
  },
  frog: (P: Pen, r: Rng) => {
    P.blob([0, 0.12, -0.02], [0.17, 0.12, 0.19], r, 0.03, 1, -9, 5);
    P.blob([0, 0.17, 0.11], [0.145, 0.085, 0.11], r, 0.02, 1, -9, 4);
    P.blob([0, 0.085, 0.12], [0.12, 0.06, 0.1], r, 0, 12, -9, 4);
    for (const s of [-1, 1]) {
      P.blob([s * 0.085, 0.245, 0.11], [0.048, 0.05, 0.048], r, 0, 1, -9, 3);
      P.blob([s * 0.1, 0.25, 0.145], [0.026, 0.03, 0.018], r, 0, 13, -9, 2);
      P.tube(
        [
          [s * 0.12, 0.13, -0.08],
          [s * 0.24, 0.17, 0.0],
          [s * 0.19, 0.03, -0.12],
          [s * 0.27, 0.01, 0.04],
        ],
        [0.07, 0.06, 0.032, 0.022],
        7,
        2,
      );
      P.tube(
        [
          [s * 0.1, 0.1, 0.1],
          [s * 0.15, 0.03, 0.17],
          [s * 0.18, 0.01, 0.22],
        ],
        [0.035, 0.026, 0.02],
        6,
        1,
      );
    }
    P.tube(
      [
        [-0.13, 0.155, 0.16],
        [-0.06, 0.135, 0.215],
        [0.06, 0.135, 0.215],
        [0.13, 0.155, 0.16],
      ],
      [0.006, 0.009, 0.009, 0.006],
      5,
      13,
    );
  },
  // a tadpole of quality: all forehead and trust
  /* a crocodile, so far mostly nose and brows, as his mother has them */ pup: (P: Pen, r: Rng) => {
    P.blob([0, 0, 0], [0.2, 0.14, 0.28], r, 0.02, 14, -9, 6);
    P.blob([0, -0.05, 0.02], [0.17, 0.1, 0.25], r, 0, 9, -9, 4);
    P.blob([0, 0.03, 0.24], [0.155, 0.12, 0.14], r, 0.01, 14, -9, 5);
    P.blob([0, 0.015, 0.45], [0.105, 0.06, 0.2], r, 0.01, 14, -9, 5);
    P.blob([0, 0.045, 0.6], [0.09, 0.06, 0.07], r, 0.01, 14, -9, 4);
    P.blob([0, -0.045, 0.41], [0.1, 0.04, 0.2], r, 0, 9, -9, 3);
    for (const s of [-1, 1]) {
      P.blob([s * 0.09, 0.1, 0.3], [0.05, 0.05, 0.045], r, 0, 15, -9, 4);
      P.blob([s * 0.1, 0.1, 0.338], [0.02, 0.028, 0.014], r, 0, 13, -9, 3);
      P.tube(
        [
          [s * 0.02, 0.19, 0.31],
          [s * 0.09, 0.17, 0.315],
          [s * 0.15, 0.12, 0.27],
        ],
        [0.022, 0.036, 0.02],
        6,
        0,
      );
      P.blob([s * 0.04, 0.09, 0.63], [0.024, 0.018, 0.022], r, 0, 13, -9, 1);
      P.blob([s * 0.19, -0.09, 0.2], [0.1, 0.045, 0.07], r, 0, 14, -9, 3);
      P.blob([s * 0.19, -0.09, -0.15], [0.09, 0.045, 0.06], r, 0, 14, -9, 3);
      P.blob([s * 0.095, -0.02, s > 0 ? 0.4 : 0.52], [0.016, 0.04, 0.016], r, 0, 15, -9, 1);
    }
    for (const z of [0.1, -0.05, -0.19]) P.blob([0, 0.14, z], [0.028, 0.06, 0.045], r, 0, 0, -9, 2);
  },
  puptail: (P: Pen, r: Rng) => {
    P.tube(
      [
        [0, 0, -0.06],
        [0, -0.01, -0.24],
        [0, -0.01, -0.44],
        [0, 0.01, -0.66],
      ],
      [0.12, 0.085, 0.05, 0.005],
      8,
      14,
    );
    for (const z of [-0.2, -0.34, -0.48]) P.blob([0, 0.085 + z * 0.08, z], [0.018, 0.04, 0.035], r, 0, 0, -9, 2);
  },
  trap: (P: Pen, r: Rng) => {
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * 6.283,
        c = Math.cos(a),
        s = Math.sin(a);
      P.tube(
        [
          [c * 0.46, 0, s * 0.46],
          [c * 0.6, 0.3, s * 0.6],
          [c * 0.5, 0.7, s * 0.5],
          [c * 0.16, 0.98, s * 0.16],
        ],
        [0.028, 0.03, 0.028, 0.022],
        5,
        k % 2 ? 4 : 10,
      );
    }
    for (const [y, R] of [
      [0.05, 0.48],
      [0.32, 0.61],
      [0.62, 0.55],
      [0.86, 0.33],
    ] as const)
      ring(P, R, y, 0.028, 12, 20);
    ring(P, 0.15, 0.98, 0.04, 10, 12);
    void r;
  },
  float: (P: Pen, r: Rng) => {
    P.blob([0, 0.06, 0], [0.2, 0.19, 0.2], r, 0.02, 20, -9, 5);
    P.tube(
      [
        [0, 0.04, 0],
        [0, 0.09, 0],
      ],
      [0.212, 0.212],
      18,
      15,
    );
    P.tube(
      [
        [0, 0.22, 0],
        [0, 0.62, 0],
      ],
      [0.018, 0.012],
      5,
      4,
    );
    P.blade(
      [
        [0, 0.6, 0],
        [0.14, 0.56, 0.02],
        [0.3, 0.52, 0],
      ],
      [0.09, 0.075, 0.01],
      [0, 1, 0.1],
      r.next(),
      { pal: 7, flutter: 0, fold: 0 },
    );
  },
  raft: (P: Pen, r: Rng) => {
    for (let k = 0; k < 7; k++) {
      const x = -0.78 + k * 0.26,
        L = 1.25 + r.range(-0.14, 0.14);
      P.tube(
        [
          [x, 0.02, -L - 0.02],
          [x, 0.02, -L],
          [x, 0.02, L],
          [x, 0.02, L + 0.02],
        ],
        [0.01, 0.14, 0.14, 0.01],
        9,
        k % 3 ? 4 : 10,
        1,
        r.next(),
      );
    }
    for (let k = 0; k < 9; k++) {
      const z = -0.98 + k * 0.245,
        w = 0.98 + r.range(-0.07, 0.07);
      P.tube(
        [
          [-w - 0.01, 0.17, z],
          [-w, 0.17, z],
          [w, 0.17, z],
          [w + 0.01, 0.17, z],
        ],
        [0.01, 0.105, 0.105, 0.01],
        8,
        k % 4 === 1 ? 10 : 4,
        1,
        r.next(),
      );
    }
    P.tube(
      [
        [0.72, 0.1, -0.95],
        [0.74, 1.2, -0.95],
        [0.72, 2.05, -0.92],
        [0.6, 2.35, -0.72],
        [0.42, 2.36, -0.55],
      ],
      [0.05, 0.045, 0.04, 0.035, 0.02],
      7,
      4,
    );
    P.tube(
      [
        [0.42, 2.34, -0.55],
        [0.42, 2.14, -0.55],
      ],
      [0.012, 0.012],
      4,
      12,
    );
    P.blob([0.42, 2.02, -0.55], [0.1, 0.13, 0.1], r, 0.03, 7, -9, 4);
    ring(P, 0.09, 0, 0.001, 4, 4);
    P.tube(
      [
        [-0.5, 0.15, -0.85],
        [-0.5, 0.2, -0.85],
        [-0.5, 0.52, -0.85],
        [-0.5, 0.6, -0.85],
      ],
      [0.2, 0.25, 0.3, 0.27],
      13,
      10,
      1,
      0.4,
      0.04,
    );
    for (let k = 0; k < 3; k++)
      P.tube(
        [
          [-0.6 + k * 0.1, 0.5, -0.85],
          [-0.62 + k * 0.12, 0.78, -0.88 + k * 0.05],
          [-0.68 + k * 0.17, 0.9, -0.88],
        ],
        [0.05, 0.05, 0.075],
        6,
        16,
      );
  },
  pole: (P: Pen) => {
    P.tube(
      [
        [0, -1.5, 0.5],
        [0, 0, 0],
        [0, 1.0, -0.33],
      ],
      [0.028, 0.03, 0.026],
      6,
      4,
    );
  },
  net: (P: Pen, r: Rng) => {
    ring(P, 1.0, 0, 0.035, 12, 26);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * 6.283;
      P.tube(
        Array.from({ length: 7 }, (_, i) => {
          const t = i / 6;
          return [
            Math.cos(a + t * 0.8) * (1 - t * 0.97),
            Math.sin(t * 1.57) * 0.55,
            Math.sin(a + t * 0.8) * (1 - t * 0.97),
          ] as C3;
        }),
        Array(7).fill(0.014),
        4,
        12,
      );
      P.tube(
        Array.from({ length: 7 }, (_, i) => {
          const t = i / 6;
          return [
            Math.cos(a - t * 0.8) * (1 - t * 0.97),
            Math.sin(t * 1.57) * 0.55,
            Math.sin(a - t * 0.8) * (1 - t * 0.97),
          ] as C3;
        }),
        Array(7).fill(0.014),
        4,
        12,
      );
    }
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * 6.283;
      P.blob([Math.cos(a), -0.03, Math.sin(a)], [0.07, 0.07, 0.07], r, 0.05, 6, -9, 2);
    }
  },
  /* the same net pulled over somebody like a sack: 1 long, 1 wide, its hem at 0 and drawn in a little */ sack: (P: Pen, r: Rng) => {
    ring(P, 0.84, 0, 0.03, 12, 26);
    const wide = (y: number) => (0.84 + 0.16 * smooth(0, 0.3, y)) * Math.sqrt(1 - y ** 4);
    for (let k = 0; k < 10; k++)
      for (const s of [-1, 1])
        P.tube(
          Array.from({ length: 13 }, (_, i) => {
            const y = Math.sin((i / 12) * 1.55),
              a = (k / 10) * 6.283 + s * y * 1.1;
            return [Math.cos(a) * wide(y), y, Math.sin(a) * wide(y)] as C3;
          }),
          Array(13).fill(0.013),
          4,
          12,
        );
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * 6.283;
      P.blob([Math.cos(a) * 0.84, -0.02, Math.sin(a) * 0.84], [0.07, 0.05, 0.07], r, 0.05, 6, -9, 2);
    }
  },
  // woven at home, by somebody without a pattern
  strawhat: (P: Pen, r: Rng) => {
    P.tube(
      [
        [0, 0.02, 0],
        [0, 0.0, 0],
        [0, 0.1, 0],
        [0, 0.24, 0],
        [0, 0.44, 0],
        [0, 0.47, 0],
      ],
      [0.3, 0.56, 0.42, 0.24, 0.07, 0.01],
      20,
      12,
      1,
      0.5,
      0.05,
    );
    for (const [y, R] of [
      [0.03, 0.53],
      [0.11, 0.41],
      [0.2, 0.29],
      [0.33, 0.17],
    ] as const)
      ring(P, R, y, 0.013, 10, 20);
    P.tube(
      [
        [0.2, 0.2, 0.18],
        [0.34, 0.42, 0.22],
        [0.4, 0.62, 0.2],
      ],
      [0.016, 0.03, 0.004],
      5,
      16,
    );
    void r;
  },
  // a "Pamir", the ear defenders every Swiss recruit is given: two olive cups, a band over the head, and her bulrush wool for padding
  /* a ring of stones with something soft and warm in it */ bowl: (P: Pen, r: Rng) => {
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * 6.283;
      P.blob([Math.sin(a) * 1.0, 0.24, Math.cos(a) * 1.0], [0.36, 0.34 + 0.08 * (k % 3), 0.32], r, 0.14, 6, 0, 4);
    }
    P.blob([0, 0.1, 0], [0.85, 0.2, 0.85], r, 0.1, 4, 0, 3);
  },
  /* what the drum is tied to: somebody looks out of it, and he is not pleased */ totem: (P: Pen, r: Rng) => {
    snag(P, 4, 10);
    for (const [y, w, pal] of [
      [0.62, 0.35, 11],
      [0.8, 0.345, 7],
      [1.5, 0.325, 3],
      [2.72, 0.325, 11],
    ] as const)
      P.tube(
        [
          [0.02, y - 0.09, 0],
          [0.02, y - 0.08, 0],
          [0.02, y + 0.08, 0],
          [0.02, y + 0.09, 0],
        ],
        [w - 0.03, w, w, w - 0.03],
        12,
        pal,
      );
    const Z = 0.27;
    for (const s of [-1, 1]) {
      P.blob([s * 0.14, 2.32, Z], [0.115, 0.13, 0.07], r, 0, 15, -9, 5);
      P.blob([s * 0.12, 2.29, Z + 0.06], [0.045, 0.055, 0.03], r, 0, 13, -9, 4);
      /* brows, like a V */ P.tube(
        [
          [s * 0.03, 2.44, Z + 0.06],
          [s * 0.27, 2.56, Z],
        ],
        [0.04, 0.045],
        6,
        13,
      );
      /* ears, or wings */ P.tube(
        [
          [s * 0.28, 2.2, 0],
          [s * 0.46, 2.36, 0],
          [s * 0.62, 2.62, 0],
        ],
        [0.1, 0.09, 0.02],
        7,
        7,
      );
    }
    P.blob([0, 2.12, Z + 0.06], [0.09, 0.15, 0.11], r, 0.03, 5, -9, 5);
    P.blob([0, 1.86, Z], [0.2, 0.09, 0.07], r, 0, 13, -9, 5);
    for (const x of [-0.11, 0, 0.11]) P.blob([x, 1.885, Z + 0.06], [0.04, 0.05, 0.02], r, 0, 15, -9, 3);
  },
  /* the same tree without the paint. What stays in the ground is `stub` */ stump: (P: Pen, r: Rng) => {
    snag(P, 17, 5);
    for (const [x, y, z] of [
      [0.2, 2.1, 0.24],
      [-0.12, 1.2, 0.29],
      [0.06, 0.7, 0.32],
    ] as const)
      P.blob([x, y, z], [0.05, 0.16, 0.03], r, 0.1, 6, -9, 4);
    P.tube(
      [
        [-0.22, 1.9, 0],
        [-0.5, 2.1, 0.03],
        [-0.62, 2.36, 0.02],
      ],
      [0.12, 0.09, 0.02],
      7,
      17,
    );
  },
  stub: (P: Pen) => {
    P.tube(
      [
        [0, -0.3, 0],
        [0, 0.05, 0],
        [0, 0.3, 0],
        [0, 0.31, 0],
      ],
      [0.56, 0.46, 0.38, 0.01],
      12,
      17,
      1,
      0.5,
      0.12,
    );
    for (let k = 0; k < 5; k++) {
      const a = k * 1.257 + 0.3;
      P.tube(
        [
          [Math.cos(a) * 0.3, 0.2, Math.sin(a) * 0.3],
          [Math.cos(a) * 0.62, 0.04, Math.sin(a) * 0.62],
          [Math.cos(a) * 0.95, -0.12, Math.sin(a) * 0.95],
        ],
        [0.16, 0.11, 0.03],
        6,
        17,
      );
    }
    for (let k = 0; k < 6; k++) {
      const a = k * 1.047;
      P.tube(
        [
          [Math.cos(a) * 0.27, 0.2, Math.sin(a) * 0.27],
          [Math.cos(a) * 0.28, 0.42 + 0.06 * (k % 3), Math.sin(a) * 0.28],
        ],
        [0.09, 0.01],
        5,
        k % 2 ? 4 : 17,
      );
    }
  },
  wool: (P: Pen, r: Rng) => {
    const y = -0.17,
      z = -0.36;
    for (const s of [-1, 1]) {
      P.blob([s * 0.4, y, z], [0.1, 0.185, 0.155], r, 0, 21, -9, 6);
      P.blob([s * 0.475, y, z], [0.045, 0.11, 0.09], r, 0, 21, -9, 4);
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * 6.283;
        P.blob([s * 0.315, y + 0.15 * Math.sin(a), z + 0.12 * Math.cos(a)], [0.05, 0.062, 0.062], r, 0.12, 15, -9, 3);
      }
      P.tube(
        [
          [s * 0.45, y - 0.02, z],
          [s * 0.47, y + 0.12, z],
          [s * 0.44, y + 0.24, z],
        ],
        [0.022, 0.026, 0.026],
        6,
        17,
      );
    }
    P.tube(
      Array.from({ length: 13 }, (_, i) => {
        const a = (i / 12) * Math.PI;
        return [Math.cos(a) * 0.44, 0.05 + Math.sin(a) * 0.17, z] as C3;
      }),
      Array(13).fill(0.034),
      7,
      17,
    );
  },
  wisp: (P: Pen, r: Rng) => {
    P.blob([0, 0, 0], [0.05, 0.05, 0.05], r, 0, 7, -9, 2);
  },
  /* one metre of cord along z, hanging through; stretched to where it is needed */ rope: (P: Pen) => {
    P.tube(
      Array.from({ length: 9 }, (_, i) => [0, -Math.sin((i / 8) * Math.PI), i / 8] as C3),
      Array(9).fill(0.028),
      6,
      12,
    );
  },
  /* it goes round the totem */ loop: (P: Pen) => {
    ring(P, 0.43, 0, 0.045, 12, 18);
    ring(P, 0.42, 0.075, 0.035, 12, 18);
  },
} satisfies Record<string, (P: Pen, r: Rng) => void>;
export type PropKind = keyof typeof MAKE;
const cache = new Map<PropKind, THREE.BufferGeometry>();
/** What stands on the old woman's stand is what he wears later: the same mesh, moved from his head to the middle of the thing. */
export function fromWig(g: THREE.BufferGeometry) {
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', g.attributes.position!.clone());
  q.setAttribute('normal', g.attributes.normal!.clone());
  q.setAttribute('_tint', g.attributes._tint!.clone());
  q.setIndex(g.index);
  q.translate(0, -3.76, -1.6);
  cache.set('hat', q);
}
/** One thing that can be carried, worn, or knocked over. */
export class Prop {
  readonly m = new THREE.Matrix4();
  private all: THREE.Mesh[] = [];
  private shade: THREE.Mesh;
  private on = true;
  constructor(
    pipe: Pipeline,
    readonly kind: PropKind | LootKind,
  ) {
    let g = cache.get(kind);
    if (!g) cache.set(kind, (g = geo(MAKE[kind])));
    const q = castMaterials(0.85),
      mk = (mt: THREE.Material, s: THREE.Scene) => {
        const m = new THREE.Mesh(g!, mt);
        m.frustumCulled = false;
        m.matrixAutoUpdate = false;
        s.add(m);
        this.all.push(m);
        return m;
      };
    mk(q.main, pipe.scene);
    mk(q.hull!, pipe.scene);
    this.shade = mk(q.depth, pipe.shadowScene);
  }
  set visible(v: boolean) {
    if (v !== this.on) {
      this.on = v;
      for (const m of this.all) m.visible = v;
    }
  }
  get visible() {
    return this.on;
  }
  set shadow(v: boolean) {
    this.shade.visible = v && this.on;
  }
  place(x: number, y: number, z: number, yaw = 0, tilt = 0, k = 1) {
    this.m.compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ')),
      new THREE.Vector3(k, k, k),
    );
    this.commit();
  }
  follow(m: THREE.Matrix4) {
    this.m.copy(m);
    this.commit();
  }
  private commit() {
    for (const m of this.all) {
      m.matrix.copy(this.m);
      m.matrixWorldNeedsUpdate = true;
    }
  }
}
