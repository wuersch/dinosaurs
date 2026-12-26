import { clamp, lerp, smooth } from '../core/rng';
import { noise2, type Ground, type P2 } from './ground';
/** The stream: out of the cliff east of the caves, past the short way down, through a stretch of forest nobody can enter, over the way from the swamp and into the swamp. Shape only. */
const COURSE: P2[] = [
  { x: 33, z: -82.2 },
  { x: 32.2, z: -79.4 },
  { x: 31, z: -76 },
  { x: 32.6, z: -69 },
  { x: 33, z: -62 },
  { x: 29.4, z: -54 },
  { x: 30.2, z: -47 },
  { x: 32.6, z: -42.4 },
  { x: 33.2, z: -38.4 },
  { x: 33.4, z: -33.6 },
  { x: 35.4, z: -30.2 },
];
/** where it comes down, in steps: out from the cliff (m), height of the water there */
export const FALLS = { x: 33, z: -85.2 };
export interface Bend extends P2 {
  /** metres from the source */ s: number;
  /** its surface */ y: number;
  /** half its width */ w: number;
  /** heading of the water */ dx: number;
  dz: number;
}
/** a point every 0.6 m or so */
export const BENDS: Bend[] = (() => {
  const o: Bend[] = [],
    P = [COURSE[0]!, ...COURSE, COURSE[COURSE.length - 1]!];
  for (let i = 1; i < P.length - 2; i++) {
    const [a, b, c, d] = [P[i - 1]!, P[i]!, P[i + 1]!, P[i + 2]!],
      n = Math.max(3, Math.round(Math.hypot(c.x - b.x, c.z - b.z) / 0.6)),
      f = (p: number, q: number, r: number, s: number, t: number) =>
        0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
    for (let k = 0; k < n; k++)
      o.push({ x: f(a.x, b.x, c.x, d.x, k / n), z: f(a.z, b.z, c.z, d.z, k / n), s: 0, y: 0, w: 1, dx: 0, dz: 1 });
  }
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
    /* always downhill */ q.y = lerp(0.5, 0.03, q.s / s);
    q.w = 0.95 + 0.28 * Math.sin(q.s * 0.31) * Math.sin(q.s * 0.13 + 1) + 0.75 * smooth(2.6, 0, q.s);
  });
  return o;
})();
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
  return { q, d: n === 0 || n === BENDS.length - 1 ? Math.sqrt(d) : Math.hypot(v, Math.max(0, Math.abs(u) - 0.4)) };
};
const here = (x: number, z: number) => x > 21 && x < 45 && z > -92 && z < -20;
/** metres to its edge, negative in the water */
export const streamDist = (x: number, z: number) => {
  if (!here(x, z)) return 99;
  const { q, d } = near(x, z);
  return d - q.w * (1 + 0.16 * (noise2(x * 0.8, z * 0.8) - 0.5));
};
/** the two crossings, each with the heading of the way across: the short way down from the outlook, and the way from the swamp */
export const FORDS = [
  { x: 31, z: -76.5, a: Math.PI / 2 },
  { x: 33.2, z: -38.3, a: Math.atan2(14.5, 7.4) },
];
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
export const STREAM: Ground & { surface: (x: number, z: number) => number } = {
  mask(x, z) {
    if (!here(x, z)) return 0;
    const { q, d } = near(x, z),
      /* its valley runs out where the swamp begins */ end = smooth(14, 2, BENDS[BENDS.length - 1]!.s - q.s);
    return 1 - smooth(q.w + 1.1 - 0.9 * end, q.w + 6.2 - 5 * end, d);
  },
  height(x, z) {
    const { q, d } = near(x, z),
      e = d - q.w * (1 + 0.16 * (noise2(x * 0.8, z * 0.8) - 0.5)),
      n = noise2(x * 1.3, z * 1.3) - 0.5;
    let h = q.y + (e < 0 ? Math.max(-0.24, e * 0.75) + 0.05 * n : 0.22 * smooth(0, 0.8, e) + 0.1 * Math.min(4, e) + 0.12 * n);
    for (const s of STEPSTONES) if (Math.abs(s.x - x) < 0.6 && Math.hypot(s.x - x, s.z - z) < s.r) h = Math.max(h, q.y + 0.07);
    return h;
  },
  level: -Infinity,
  surface: (x, z) => near(x, z).q.y,
  open: () => 0,
  edge: () => Infinity,
};
export const along = (t: number) => BENDS[Math.round(clamp(t) * (BENDS.length - 1))]!;
