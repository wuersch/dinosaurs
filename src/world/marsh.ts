import { lerp, smooth } from '../core/rng';
import { noise2, seg, type Ground, type P2 } from './ground';
import { ARM, CHANNELS, LANDING, MOOR, MOUNDS, POOLS, RIM, SWAMP } from './lines';
/** The swamp, east of the clearing. Shape only, no drawing and no rules: hero, planting, water and game all read these numbers. Its place, its pools and its dry ground are in lines.ts; positions here are relative to its middle; +z is towards the viewer. */
export const at = (x: number, z: number): P2 => ({ x: SWAMP.x + x, z: SWAMP.z + z });
export { MOOR };
export const CROC = at(0.6, -11.6),
  GATE = LANDING,
  PERCH = at(-4.6, -9.6),
  /** the broken top of the dead tree that stands there, measured from its shape: the heron's feet */ PERCH_TOP = { x: PERCH.x - 0.52, y: 4.14, z: PERCH.z - 0.14 },
  TURTLE = at(12.4, 11.4),
  BONES = at(12.6, -8.8),
  GALLERY = at(17.0, -1.6);
export const TRAPS = [at(-7.2, 10.4), at(5.4, 0.6), at(9.2, -6.0)];
export const PADS = [at(-13.0, -9.0), at(-11.5, -9.9), at(-9.6, -10.0), at(-8.1, -9.0)];
/** where the croc mother puts the egg once her three are back; and where the friend, who cannot swim,  tries it all the same: from the shallows to where it gets deep */
export const EGG = at(-1.0, -8.9),
  /** where it peeps out from under her as long as it is hers */ BROODED = at(-0.2, -10.25),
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
export const marshMask = (x: number, z: number) =>
  Math.max(1 - smooth(...RIM, Math.hypot(x - SWAMP.x, z - SWAMP.z)), 1 - smooth(...ARM_RIM, armDist(x, z)));
/** metres to the middle of the arm by which the water leaves; the shader in glsl.ts has the same */ export const armDist = (
  x: number,
  z: number,
) => (x < ARM[0]!.x - 7 ? 99 : Math.min(...ARM.slice(1).map((b, i) => seg(x, z, ARM[i]!, b))));
export const ARM_RIM = [3.2, 6.4] as const;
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
  for (const [a, b] of CHANNELS) {
    const t = smooth(3.0, 1.6, seg(x + 0.5 * Math.sin(z * 0.8), z, a, b));
    if (t > deep) {
      deep = t;
      to = 1.95;
    }
  }
  {
    const t = smooth(3.2, 1.5, armDist(X, Z) + 0.8 * (f - 0.5));
    if (t > deep) {
      deep = t;
      to = 1.2;
    }
  }
  return lerp(h, -to + (f - 0.5) * 0.14, deep);
}
export const MARSH: Ground = {
  mask: marshMask,
  height: marshHeight,
  level: SWAMP.level,
  open: (x, z, k) => (k <= 0 ? 0 : k * (0.42 + 0.58 * noise2(x * 0.3, z * 0.3 + 9))),
  edge: (x, z) => Math.hypot(x - SWAMP.x, z - SWAMP.z) - SWAMP.r + 1.2 + 0.7 * Math.sin(Math.atan2(z - SWAMP.z, x - SWAMP.x) * 7),
};
