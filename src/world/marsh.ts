import { lerp, smooth } from '../core/rng';
import { HOME, noise2, seg, type Ground, type P2 } from './ground';
/** The swamp, east of the clearing. Shape only, no drawing and no rules: hero, planting, water and game all read these numbers. Positions in POOLS and below are relative to its middle; +z is towards the viewer. */
export const SWAMP = { x: 46.5, z: -15.4, r: 21, level: 0 };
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
export const CROC = at(0.6, -11.6),
  MOOR = at(17.4, 1.2),
  GATE = at(-17.6, 5.6),
  PERCH = at(-4.6, -9.6),
  TURTLE = at(12.4, 11.4),
  BONES = at(12.6, -8.8),
  GALLERY = at(17.0, -1.6);
export const TRAPS = [at(-7.2, 10.4), at(5.4, 0.6), at(9.2, -6.0)];
export const PADS = [at(-13.0, -9.0), at(-11.5, -9.9), at(-9.6, -10.0), at(-8.1, -9.0)];
/** where the croc mother puts the egg once her three are back; where the friend waits, who cannot swim; and where he tries it all the same: from the shallows to where it gets deep */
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
/** 1 in the swamp, 0 outside, a few metres of both between them */
export const RIM = [20, 25.5] as const;
export const marshMask = (x: number, z: number) => 1 - smooth(...RIM, Math.hypot(x - SWAMP.x, z - SWAMP.z));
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
    const t = smooth(3.0, 1.6, seg(x + 0.5 * Math.sin(z * 0.8), z, a, b));
    if (t > deep) {
      deep = t;
      to = 1.95;
    }
  }
  return lerp(h, -to + (f - 0.5) * 0.14, deep);
}
export const MARSH: Ground = {
  mask: marshMask,
  height: marshHeight,
  level: SWAMP.level,
  open(x, z, k) {
    if (k <= 0 && (x <= 15 || x >= 46)) return 0;
    const wob = Math.sin((x + z) * 0.35) * 0.8;
    return Math.max(k * (0.42 + 0.58 * noise2(x * 0.3, z * 0.3 + 9)), 1 - smooth(1.7, 3.0, seg(x + wob * 0.6, z, HOME, SWAMP)));
  },
  edge: (x, z) =>
    Math.min(
      seg(x, z, HOME, SWAMP) - 3.2 - (x > 13 ? 2.4 * Math.min(1, (x - 13) / 4) : 0),
      Math.hypot(x - SWAMP.x, z - SWAMP.z) - SWAMP.r + 1.2 + 0.7 * Math.sin(Math.atan2(z - SWAMP.z, x - SWAMP.x) * 7),
    ),
};
