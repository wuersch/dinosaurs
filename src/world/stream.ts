import { lerp, smooth } from '../core/rng';
import { curve, noise2, type Ground, type P2 } from './ground';
import { COURSE, FORDS, MOUTH_WIDE, POND, RILL, SEEP, VALLEY } from './lines';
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
  ),
  /** out of the pond at home */ RILLS = [
    run(RILL, [POND.level - 0.01, 0.012], (s, l) => 0.42 + 0.1 * Math.sin(s * 0.9) + 0.5 * smooth(2.4, 0, l)),
    run(SEEP, [0.5, POND.level + 0.01], () => 0.3),
  ];
const near = (bends: Bend[], x: number, z: number) => {
  let d = Infinity,
    n = 0;
  for (let i = 0; i < bends.length; i++) {
    const q = bends[i]!,
      e = (q.x - x) ** 2 + (q.z - z) ** 2;
    if (e < d) [d, n] = [e, i];
  }
  const q = bends[n]!;
  /* across the water, or past its ends */ const u = (x - q.x) * q.dx + (z - q.z) * q.dz,
    v = Math.abs((x - q.x) * -q.dz + (z - q.z) * q.dx);
  /* it ends as wide as it is, not in a round */ if (n === bends.length - 1 && u > 0)
    return { q, d: q.w + Math.hypot(Math.max(0, v - q.w), u) };
  return { q, d: n === 0 ? Math.sqrt(d) : Math.hypot(v, Math.max(0, Math.abs(u) - 0.4)) };
};
type Box = { x0: number; x1: number; z0: number; z1: number };
const inBox = (b: Box, x: number, z: number) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1,
  box = (l: P2[], m: number): Box => ({
    x0: Math.min(...l.map((q) => q.x)) - m,
    x1: Math.max(...l.map((q) => q.x)) + m,
    z0: Math.min(...l.map((q) => q.z)) - m,
    z1: Math.max(...l.map((q) => q.z)) + m,
  }),
  RUNS = [{ bends: BENDS, box: VALLEY as Box }, ...RILLS.map((bends) => ({ bends, box: box(bends, 5) }))],
  /** its edge is not even */ rough = (x: number, z: number) => 1 + 0.16 * (noise2(x * 0.8, z * 0.8) - 0.5);
/** metres to the edge of the nearest running water, negative in it */
export const streamDist = (x: number, z: number) => {
  let e = 99;
  for (const r of RUNS)
    if (inBox(r.box, x, z)) {
      const { q, d } = near(r.bends, x, z);
      e = Math.min(e, d - q.w * rough(x, z));
    }
  return e;
};
/** flat stones to step on: place, size */
export const STEPSTONES = FORDS.flatMap((f, n) =>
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
    r: 0.36 + 0.07 * ((i * 5 + n) % 4),
  })),
);
type Brook = Ground & { surface: (x: number, z: number) => number };
/** wide: metres from the water to where its valley ends; deep: how deep it is */
const brook = (bends: Bend[], b: Box, wide: [number, number], deep: number, stones: typeof STEPSTONES): Brook => ({
  mask(x, z) {
    if (!inBox(b, x, z)) return 0;
    const { q, d } = near(bends, x, z);
    return 1 - smooth(q.w + wide[0], q.w + wide[1], d);
  },
  height(x, z) {
    const { q, d } = near(bends, x, z),
      e = d - q.w * rough(x, z),
      n = noise2(x * 1.3, z * 1.3) - 0.5;
    let h = q.y + (e < 0 ? Math.max(-deep, e * 0.75) + 0.05 * n : 0.22 * smooth(0, 0.8, e) + 0.1 * Math.min(4, e) + 0.12 * n);
    for (const s of stones) if (Math.abs(s.x - x) < 0.6 && Math.hypot(s.x - x, s.z - z) < s.r) h = Math.max(h, q.y + 0.07);
    return h;
  },
  level: -Infinity,
  surface: (x, z) => near(bends, x, z).q.y,
  open: () => 0,
  edge: () => Infinity,
});
export const BROOKS = RUNS.map((r, i) =>
  i ? brook(r.bends, r.box, [0.4, 2.6], 0.15, []) : brook(r.bends, r.box, [1.1, 6.2], 0.24, STEPSTONES),
);
