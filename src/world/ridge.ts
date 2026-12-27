import { clamp, lerp, smooth } from '../core/rng';
import type { Obstacle } from '../hero/hero';
import { noise2, seg, type P2 } from './ground';
import { RIDGE } from './lines';
import { bedAt, lean, noise3, relief, type Body } from './rock';
import { heightAt } from './terrain';
/** The ridge between the camp and the people's road, as a solid: the mountain's beds, painted with some of the camp's moss, brown and slanting hatching. Made ahead: node tools/rock.mjs --of=ridge */
/** three ways to make it, to choose from: lying beds, the same beds on edge, or great blocks of them */
export type Form = 'ledges' | 'slabs' | 'blocks';
export const FORMS: Form[] = ['ledges', 'slabs', 'blocks'];
const L = RIDGE.line,
  S = L.reduce<number[]>((a, p, i) => (i ? [...a, a[i - 1]! + Math.hypot(p.x - L[i - 1]!.x, p.z - L[i - 1]!.z)] : [0]), []),
  LONG = S[S.length - 1]!;
/** a place on its line, s metres from its south end, and which way the line goes there */
const spotAt = (s: number) => {
  let i = 1;
  while (i < L.length - 1 && s > S[i]!) i++;
  const a = L[i - 1]!,
    b = L[i]!,
    l = S[i]! - S[i - 1]!,
    t = (s - S[i - 1]!) / l;
  return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), dx: (b.x - a.x) / l, dz: (b.z - a.z) / l };
};
/** s: metres along it, past its ends too; d: metres to its line */
const along = (x: number, z: number) => {
  let d = 99,
    s = 0;
  for (let i = 1; i < L.length; i++) {
    const a = L[i - 1]!,
      l = S[i]! - S[i - 1]!,
      t = ((x - a.x) * (L[i]!.x - a.x) + (z - a.z) * (L[i]!.z - a.z)) / l,
      q = seg(x, z, a, L[i]!);
    if (q < d) [d, s] = [q, S[i - 1]! + (i === 1 ? Math.min(t, l) : i === L.length - 1 ? Math.max(t, 0) : clamp(t, 0, l))];
  }
  return { s, d };
};
/** metres to where its foot is, about; negative in it */
export const ridgeDist = (x: number, z: number) => Math.min(...L.slice(1).map((b, i) => seg(x, z, L[i]!, b))) - RIDGE.half;
/** what stops him: a row of bodies along its line, with no room between two */
export const ridgeBodies = (): Obstacle[] => {
  const n = Math.ceil(LONG / 0.9);
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = spotAt((i / n) * LONG);
    return { x: p.x, z: p.z, r: RIDGE.half - 0.25, big: true, push: false, h: 2.4 };
  });
};
interface Mass {
  x: number;
  y: number;
  z: number;
  /** half its length, height and width */ a: number;
  h: number;
  b: number;
  /** turned, and tipped over along its length and across it */ c: number;
  s: number;
  tip: number;
  roll: number;
  /** where in the beds it begins */ bed: number;
}
const SQUARE = 4;
/** inside one mass: how far along it, up in it and across it */
const frame = (m: Mass, x: number, y: number, z: number): [number, number, number] => {
  const dx = x - m.x,
    dz = z - m.z,
    u = dx * m.c + dz * m.s,
    v = dz * m.c - dx * m.s,
    h = y - m.y;
  return [u - m.tip * h, h + m.tip * u + m.roll * v, v - m.roll * h];
};
const massAt = (m: Mass, x: number, y: number, z: number, thin: number, rough: number) => {
  const [u, h, v] = frame(m, x, y, z),
    /* it has broken off along joints, not in a curve */ br = 0.9 * m.b * (noise3(x * 0.42 + m.bed, 0.3, z * 0.42) - 0.5) + 0.3 * (noise3(x * 1.1, 5.1, z * 1.1 + m.bed) - 0.5),
    /* steep, a little broader at the foot */ R = m.b * (1.1 - 0.16 * smooth(0, 1, h / m.h)),
    q = (Math.max(0, Math.abs(u) - (m.a - m.b)) ** SQUARE + Math.abs(v) ** SQUARE) ** (1 / SQUARE),
    rim = Math.min(0.35, m.b * 0.25),
    e = q - R + rim + br,
    f = h - m.h + rim,
    d = Math.hypot(Math.max(e, 0), Math.max(f, 0)) + Math.min(Math.max(e, f), 0) - rim;
  if (d > 2.5) return d;
  const l = lean(x, z);
  return d - clamp(relief(x, thin * h + m.bed + l, z), -0.9, 0.7) * rough;
};
/** where a thick bed ends, nearest to that height in a mass */
const ends = (bed: number, thin: number, h: number) => {
  let best = h,
    d = 9;
  for (let t = -1.2; t < 1.2; t += 0.02) {
    const i = Math.floor(bedAt(thin * (h + t) + bed));
    if (i !== Math.floor(bedAt(thin * (h + t + 0.02) + bed)) && ![1, 4, 6, 8, 11, 15].includes(i) && Math.abs(t) < d) [best, d] = [h + t, Math.abs(t)];
  }
  return best;
};
/** at s along the line, `off` metres to the side of the road */
const mass = (s: number, off: number, a: number, h: number, b: number, thin: number, turn = 0, tip = 0, roll = 0, bed = 0.6): Mass => {
  const p = spotAt(s),
    w = Math.atan2(p.dz, p.dx) + turn,
    x = p.x - p.dz * off,
    z = p.z + p.dx * off;
  return { x, z, y: heightAt(x, z), a, b, h: ends(bed, thin, h) - 0.03, c: Math.cos(w), s: Math.sin(w), tip, roll, bed };
};
const joined = (all: Mass[], thin: number, rough: (m: Mass) => number, core: (s: number, h: number) => number) => {
  const f = (x: number, y: number, z: number) => {
    const { s, d: off } = along(x, z);
    let d = Math.max(off - core(s, 0), Math.max(-s, s - LONG), y - heightAt(x, z) - core(s, 1));
    for (const m of all) {
      if (Math.hypot(x - m.x, z - m.z) > m.a + 4) continue;
      const q = massAt(m, x, y, z, thin, rough(m)),
        k = Math.max(0, 0.22 - Math.abs(d - q)) / 0.22;
      d = Math.min(d, q) - k * k * 0.22 * 0.25;
    }
    return d;
  };
  return {
    f,
    bed: (x: number, y: number, z: number) => {
      const near = all.filter((m) => Math.hypot(x - m.x, z - m.z) < m.a + 4);
      if (!near.length) return 0;
      const m = near.reduce((a, b) => (massAt(b, x, y, z, thin, 0) < massAt(a, x, y, z, thin, 0) ? b : a));
      return bedAt(thin * Math.min(m.h - 0.02, frame(m, x, y, z)[1]) + m.bed);
    },
  };
};
/** what has broken off lies at its foot, on the road's side more than on the other: s, off, half length, height, half width, turn */
const RUBBLE: [number, number, number, number, number, number][] = [
  [-1.5, 1.5, 0.8, 0.8, 0.6, 0.5],
  [-1.2, -2.3, 0.9, 1.1, 0.75, -0.4],
  [0.8, -3.0, 0.8, 0.7, 0.6, 0.9],
  [2.6, 2.6, 0.55, 0.5, 0.45, 0.2],
  [7.4, 2.7, 1.0, 0.9, 0.7, -0.3],
  [8.9, 3.0, 0.5, 0.4, 0.4, 0.7],
  [14.6, 2.6, 0.9, 0.75, 0.65, 0.4],
  [19.2, 2.7, 0.6, 0.55, 0.5, -0.8],
  [20.4, 2.5, 1.0, 1.0, 0.75, 0.2],
  [26.0, 2.6, 0.7, 0.6, 0.55, 1.0],
  [29.6, 2.2, 0.9, 0.8, 0.7, -0.2],
];
const rubble = (thin: number, tilt: number) => RUBBLE.map(([s, o, a, h, b, t], i) => mass(s, o, a, h, b, thin, t, tilt * Math.sin(i * 2.4), tilt * Math.cos(i * 1.7), 1.6 + (i % 5) * 3.1));
const BUILD: Record<Form, () => Pick<Body, 'f'> & { bed: NonNullable<Body['bed']> }> = {
  /* the mountain's way: beds that lie, one great ledge beside the next, and a lower step towards the road */ ledges: () => {
    const T = 1.6,
      main: [number, number, number, number, number][] = [
        [1.4, 0, 2.6, 2.3, 1.75],
        [5.4, -0.2, 3.3, 3.3, 1.9],
        [10.2, 0.1, 3.4, 2.8, 1.8],
        [14.8, -0.1, 3.4, 3.7, 2.0],
        [19.6, 0.1, 3.4, 3.0, 1.85],
        [24.2, -0.1, 3.2, 3.5, 1.9],
        [28.6, 0, 3.0, 2.6, 1.8],
      ],
      step: typeof main = [
        [3.8, 1.3, 2.4, 1.2, 0.95],
        [12.4, 1.4, 3.2, 1.5, 1.0],
        [21.6, 1.4, 3.4, 1.2, 0.95],
      ];
    return joined(
      [...[...main, ...step].map(([s, o, a, h, b], i) => mass(s, o, a, h, b, T, 0.16 * Math.sin(i * 2.1), 0.05 * Math.sin(i * 1.3), 0.04 * Math.cos(i * 2.7))), ...rubble(T, 0.12)],
      T,
      (m) => (m.a > 2.5 ? 0.95 : m.a > 1.5 ? 0.6 : 0.4),
      (_s, up) => (up ? 1.6 : 1.3),
    );
  },
  /* great blocks that have come down side by side, each tipped its own way with its beds */ blocks: () => {
    const T = 1.45,
      main = Array.from({ length: 9 }, (_, i) => {
        const r = (k: number) => noise2(i * 3.7 + 0.31, k * 5.3 + 0.17);
        return mass(0.9 + i * 3.62, 0.9 * (r(1) - 0.5), 1.9 + 0.8 * r(2), 2.3 + 1.8 * (i % 2 ? r(3) : 0.4 + 0.6 * r(3)), 1.65 + 0.5 * r(4), T, 1.5 * (r(5) - 0.5), 0.62 * (r(6) - 0.5), 0.5 * (r(7) - 0.5), 0.8 + 9 * r(8));
      });
    return joined([...main, ...rubble(T, 0.35)], T, (m) => (m.b > 1.5 ? 0.46 : 0.34), (_s, up) => (up ? 1.0 : 1.35));
  },
  /* the beds stand on edge and lean along the ridge: hard ones are teeth, soft ones are worn down between them */ slabs: () => {
    const A = 1.08,
      K = 0.8,
      foot = rubble(1.6, 0.3),
      low = joined(foot, 1.6, () => 0.38, () => -9),
      bed = (x: number, y: number, z: number) => {
        const { s } = along(x, z);
        return bedAt(K * (Math.sin(A) * s + Math.cos(A) * (y - heightAt(x, z))) + 0.6 * (noise3(x * 0.25, y * 0.25, z * 0.25) - 0.5) - 0.2);
      },
      slab = (x: number, y: number, z: number) => {
        const { s, d } = along(x, z);
        if (d > 5) return d - 2.5;
        const b = bed(x, y, z),
          i = Math.floor(b),
          thin = [1, 4, 6, 8, 11, 15].includes(i),
          r = (k: number) => noise2(i * 2.31 + 0.4, k * 4.7 + 0.2),
          /* a rounded edge on both sides of every bed */ e = Math.sqrt(clamp(Math.min(b - i, 1 - b + i) / 0.2)),
          end = smooth(-1.2, 2.4, s) * smooth(LONG + 1.2, LONG - 2.4, s),
          top = (thin ? 1.5 + 0.5 * r(1) : 2.5 + 1.6 * r(2)) * lerp(0.62, 1, end) - 0.35 * (1 - e),
          w = (thin ? 1.35 : 1.7 + 0.45 * r(3)) * lerp(0.8, 1, end) - 0.4 * (1 - e) + 0.5 * (noise3(x * 0.5, y * 0.35 + i, z * 0.5) - 0.5),
          h = y - heightAt(x, z),
          u = Math.max(d - w * (1.12 - 0.3 * smooth(0, top, h)), -1.6 - s, s - LONG - 1.6) + 0.25,
          v = h - top + 0.5 * (noise3(x * 0.7, i * 3.1, z * 0.7) - 0.5) + 0.25;
        return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - 0.25;
      };
    return {
      f: (x, y, z) => Math.min(slab(x, y, z), low.f(x, y, z)),
      bed: (x, y, z) => (slab(x, y, z) < low.f(x, y, z) ? bed(x, y, z) : low.bed(x, y, z)),
    };
  },
};
export const ridge = (form: Form): Body => ({
  ...BUILD[form](),
  near: () => null,
  cell: 0.16,
  low: [-6.4, -0.6, -68],
  size: [13.5, 7.6, 37.5],
  deep: () => 0,
});
/** The rock's height at a place on it: for what grows up there. */
export const ridgeTop = (form: Form, p: P2) => {
  const { f } = BUILD[form](),
    g = heightAt(p.x, p.z);
  for (let y = g + 5; y > g; y -= 0.05) if (f(p.x, y, p.z) < 0) return y;
  return g;
};
