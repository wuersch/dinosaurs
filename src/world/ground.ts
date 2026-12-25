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
/** the nest, where every way begins */ export const HOME: P2 = { x: 0, z: 0 };
/** metres from a point to the line between two others */
export const seg = (x: number, z: number, a: P2, b: P2) => {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
};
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
