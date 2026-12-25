import { clamp, lerp, smooth } from '../core/rng';
import { noise2 } from './terrain';
/** The swamp, east of the clearing. Shape only, no drawing and no rules: hero, planting, water and game all read these numbers. Positions in POOLS and below are relative to its middle; +z is towards the viewer. */
export const SWAMP = { x: 46.5, z: -15.4, r: 21, level: 0 };
export interface P2 {
  x: number;
  z: number;
}
export const at = (x: number, z: number): P2 => ({ x: SWAMP.x + x, z: SWAMP.z + z });
interface Pool {
  x: number;
  z: number;
  r: number;
  d: number;
}
/** deep water: the body goes under, the neck does not have to */
export const POOLS = {
  mere: { x: 1, z: 1, r: 8.2, d: 2.05 },
  near: { x: -7.6, z: 11, r: 4.8, d: 1.95 },
  choir: { x: -10.5, z: -7.5, r: 4.9, d: 1.95 },
  bones: { x: 12, z: -8, r: 5.3, d: 2.35 },
  old: { x: 11.5, z: 10.5, r: 5.0, d: 1.95 },
} satisfies Record<string, Pool>;
const LANES: [P2, P2][] = (['near', 'choir', 'bones', 'old'] as const).map((k) => [POOLS.mere, POOLS[k]]);
/** dry ground somebody lives on: x, z, radius, height */
export const MOUNDS: [number, number, number, number][] = [
  [0.6, -12.4, 3.6, 0.32],
  [-17.5, 5.2, 4.2, 0.3],
  [17.6, 1.4, 3.0, 0.34],
  [-1.5, 15.6, 3.2, 0.3],
  [-17.5, -4, 2.4, 0.3],
];
export const TOAD = at(0.6, -11.6),
  MOOR = at(17.4, 1.2),
  GATE = at(-17.6, 5.6),
  PERCH = at(-4.6, -9.6),
  TURTLE = at(12.4, 11.4),
  BONES = at(12.6, -8.8),
  GALLERY = at(17.0, -1.6);
export const TRAPS = [at(-7.2, 10.4), at(5.4, 0.6), at(9.2, -6.0)];
export const PADS = [at(-13.0, -9.0), at(-11.5, -9.9), at(-9.6, -10.0), at(-8.1, -9.0)];
/** where the toad mother puts the egg once her three are back; where the friend waits, who cannot swim; and where he tries it all the same: from the shallows to where it gets deep */
export const EGG = at(-1.0, -8.9),
  SHORE = at(-18.4, 4.6),
  WADE = at(-14.3, -2.6),
  DIP = at(-13.0, -3.4);
/** the round of the raft; every leg stays in deep water */
export const ROUND = [
  at(6, 2.6),
  at(9.6, 8.4),
  at(6, 2.6),
  at(-2.6, 3.6),
  at(-1, -3),
  at(4.6, -2.4),
  at(10, -6.4),
  at(4.6, -2.4),
];
const segD = (x: number, z: number, a: P2, b: P2) => {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
};
/** 1 in the swamp, 0 outside, a few metres of both between them */
export const marshMask = (x: number, z: number) => 1 - smooth(20, 25.5, Math.hypot(x - SWAMP.x, z - SWAMP.z));
/** height of the ground: hummocks and puddles, with deep pools cut into them */
export function marshHeight(X: number, Z: number) {
  const x = X - SWAMP.x,
    z = Z - SWAMP.z,
    r = Math.hypot(x, z),
    n = noise2(x * 0.24 + 40, z * 0.24 + 11),
    f = noise2(x * 0.7 + 3, z * 0.7);
  let h = Math.max(-0.34, (n - 0.5) * 1.25 + (f - 0.5) * 0.22 - 0.02);
  h = lerp(h, 0.45 + 0.5 * n, smooth(18, 23, r));
  for (const [mx, mz, mr, mh] of MOUNDS)
    h = lerp(h, mh + (f - 0.5) * 0.12, smooth(mr * 1.15, mr * 0.7, Math.hypot(x - mx, z - mz)));
  let deep = 0,
    to = 2;
  for (const p of Object.values(POOLS)) {
    const a = Math.atan2(z - p.z, x - p.x),
      q = Math.hypot(x - p.x, z - p.z) / (p.r * (1 + 0.09 * Math.sin(a * 3 + p.x) + 0.05 * Math.sin(a * 7 + p.z))),
      t = smooth(1.08, 0.74, q);
    if (t > deep) {
      deep = t;
      to = p.d;
    }
  }
  for (const [a, b] of LANES) {
    const t = smooth(3.0, 1.6, segD(x + 0.5 * Math.sin(z * 0.8), z, a, b));
    if (t > deep) {
      deep = t;
      to = 1.95;
    }
  }
  return lerp(h, -to + (f - 0.5) * 0.14, deep);
}
