import { clamp, smooth } from '../core/rng';
/** What terrain.ts needs to know of a region beyond the first clearing and the camp: the land it lays over the forest floor. Shape only. */
export interface P2 {
  x: number;
  z: number;
}
export interface Ground {
  /** 1 where the region is, 0 outside, something between at its rim */ mask(x: number, z: number): number;
  /** height of its floor; the rim blends into the forest by itself */ height(x: number, z: number): number;
  /** surface of its water, -Infinity if it has none */ level: number;
  /** its open ground and the way that leads to it, 0 = overgrown .. 1 = trodden; k is the mask here */ open(
    x: number,
    z: number,
    k: number,
  ): number;
  /** where he can walk in it and on the way to it: metres to the edge, negative inside */ edge(x: number, z: number): number;
}
/** Something solid in the world. big: he stops at it when he walks into its middle. push: he leans on it and it gives way. */
export interface Obstacle {
  x: number;
  z: number;
  r: number;
  big: boolean;
  push: boolean;
  tall?: boolean;
  /** height that blocks a view; 0 or missing = nothing to hide behind */ h?: number;
  /** in his way only: people pass */ his?: boolean;
  /** somebody who sits there: everybody goes round him, only he is not in his own way */ who?: object;
}
/** metres from a point to the line between two others */
export const seg = (x: number, z: number, a: P2, b: P2) => {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
};
/** metres to the edge of a closed shape, negative inside */
export const inside = (x: number, z: number, l: readonly P2[]) => {
  let d = Infinity,
    odd = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
    const a = l[j]!,
      b = l[i]!;
    d = Math.min(d, seg(x, z, a, b));
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) odd = !odd;
  }
  return odd ? -d : d;
};
/**
 * A line through all the points without corners, a point every `step` metres or so. swing: how far it swings to and fro and how fast (metres, radians a metre);
 * it begins and ends exactly at the first and the last.
 */
export function curve(points: P2[], step: number, swing?: [number, number]): P2[] {
  const o: P2[] = [],
    P = [points[0]!, ...points, points[points.length - 1]!],
    f = (p: number, q: number, r: number, s: number, t: number) =>
      0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
  for (let i = 1; i < P.length - 2; i++) {
    const [a, b, c, d] = [P[i - 1]!, P[i]!, P[i + 1]!, P[i + 2]!],
      n = Math.max(3, Math.round(Math.hypot(c.x - b.x, c.z - b.z) / step));
    for (let k = 0; k < n; k++) o.push({ x: f(a.x, b.x, c.x, d.x, k / n), z: f(a.z, b.z, c.z, d.z, k / n) });
  }
  o.push({ ...points[points.length - 1]! });
  if (!swing) return o;
  const S = [0];
  for (let i = 1; i < o.length; i++) S.push(S[i - 1]! + Math.hypot(o[i]!.x - o[i - 1]!.x, o[i]!.z - o[i - 1]!.z));
  const all = S[S.length - 1]!;
  return o.map((q, i) => {
    const a = o[Math.max(0, i - 1)]!,
      b = o[Math.min(o.length - 1, i + 1)]!,
      L = Math.hypot(b.x - a.x, b.z - a.z) || 1,
      v = -swing[0] * Math.sin(S[i]! * swing[1]) * smooth(0, 6, all - S[i]!);
    return { x: q.x - ((b.z - a.z) / L) * v, z: q.z + ((b.x - a.x) / L) * v };
  });
}
const h2 = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function noise2(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = smooth(0, 1, x - i),
    v = smooth(0, 1, y - j);
  return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v;
}
