import { lerp, smooth } from '../core/rng';
import { curve, noise2, type Ground, type P2 } from './ground';
import { COURSE, FORDS, MOUTH_WIDE, VALLEY } from './lines';
/** The stream. Shape only; its course, the fall and the fords are in lines.ts. */
export interface Bend extends P2 {
  /** metres from the source */ s: number;
  /** its surface */ y: number;
  /** half its width */ w: number;
  /** heading of the water */ dx: number;
  dz: number;
}
/** a point every 0.6 m or so. y: the surface where it begins and ends; w: half its width, s metres from the source and l before the end */
const run = (course: P2[], [y0, y1]: [number, number], w: (s: number, l: number) => number): Bend[] => {
  const o = curve(course, 0.6).map((q): Bend => ({ ...q, s: 0, y: 0, w: 1, dx: 0, dz: 1 }));
  let s = 0;
  o.forEach((q, i) => {
    if (i) s += Math.hypot(q.x - o[i - 1]!.x, q.z - o[i - 1]!.z);
    q.s = s;
  });
  o.forEach((q, i) => {
    const a = o[Math.max(0, i - 1)]!,
      b = o[Math.min(o.length - 1, i + 1)]!,
      L = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    q.dx = (b.x - a.x) / L;
    q.dz = (b.z - a.z) / L;
    /* always downhill */ q.y = lerp(y0, y1, q.s / s);
    q.w = w(q.s, s - q.s);
  });
  return o;
};
export const BENDS = run(
  COURSE,
  [0.5, 0.012],
  (s, l) =>
    0.95 +
    0.28 * Math.sin(s * 0.31) * Math.sin(s * 0.13 + 1) +
    0.75 * smooth(2.6, 0, s) +
    /* it opens into the frogs' pool */ MOUTH_WIDE.by * smooth(MOUTH_WIDE.over, 0.5, l),
);
const near = (x: number, z: number) => {
  let d = Infinity,
    n = 0;
  for (let i = 0; i < BENDS.length; i++) {
    const q = BENDS[i]!,
      e = (q.x - x) ** 2 + (q.z - z) ** 2;
    if (e < d) [d, n] = [e, i];
  }
  const q = BENDS[n]!;
  /* across the water, or past its ends */ const u = (x - q.x) * q.dx + (z - q.z) * q.dz,
    v = Math.abs((x - q.x) * -q.dz + (z - q.z) * q.dx);
  /* it ends as wide as it is, not in a round */ if (n === BENDS.length - 1 && u > 0)
    return { q, d: q.w + Math.hypot(Math.max(0, v - q.w), u) };
  return { q, d: n === 0 ? Math.sqrt(d) : Math.hypot(v, Math.max(0, Math.abs(u) - 0.4)) };
};
const inside = (x: number, z: number) => x > VALLEY.x0 && x < VALLEY.x1 && z > VALLEY.z0 && z < VALLEY.z1,
  /** its edge is not even */ rough = (x: number, z: number) => 1 + 0.16 * (noise2(x * 0.8, z * 0.8) - 0.5);
/** metres to the edge of the stream, negative in it */
export const streamDist = (x: number, z: number) => {
  if (!inside(x, z)) return 99;
  const { q, d } = near(x, z);
  return d - q.w * rough(x, z);
};
/** flat stones to step on: place, size */
export const STEPSTONES = FORDS.flatMap((f) =>
  [
    [-1.55, 0.35],
    [-0.75, -0.3],
    [0.05, 0.3],
    [0.85, -0.2],
    [1.6, 0.4],
    [-0.35, 1.25],
    [0.65, 1.2],
    [-1.1, -1.25],
    [0.3, -1.3],
  ].map(([u, v], i) => ({
    x: f.x + Math.sin(f.a) * u! + Math.cos(f.a) * v!,
    z: f.z + Math.cos(f.a) * u! - Math.sin(f.a) * v!,
    r: 0.36 + 0.07 * ((i * 5 + 1) % 4),
  })),
);
/** its valley ends so many metres from the water; and how deep it is */
const WIDE = [1.1, 6.2] as const,
  DEEP = 0.24;
export const STREAM: Ground & { surface: (x: number, z: number) => number } = {
  mask(x, z) {
    if (!inside(x, z)) return 0;
    const { q, d } = near(x, z);
    return 1 - smooth(q.w + WIDE[0], q.w + WIDE[1], d);
  },
  height(x, z) {
    const { q, d } = near(x, z),
      e = d - q.w * rough(x, z),
      n = noise2(x * 1.3, z * 1.3) - 0.5;
    let h = q.y + (e < 0 ? Math.max(-DEEP, e * 0.75) + 0.05 * n : 0.22 * smooth(0, 0.8, e) + 0.1 * Math.min(4, e) + 0.12 * n);
    for (const s of STEPSTONES) if (Math.abs(s.x - x) < 0.6 && Math.hypot(s.x - x, s.z - z) < s.r) h = Math.max(h, q.y + 0.07);
    return h;
  },
  level: -Infinity,
  surface: (x, z) => near(x, z).q.y,
  open: () => 0,
  edge: () => Infinity,
};
