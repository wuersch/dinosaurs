import { clamp, lerp, smooth } from '../core/rng';
import { curve, inside, noise2, type P2 } from './ground';
import { BOWL, SPRINGS, STUMP, WARM_EDGE, WARM_RILLS, type Warm } from './lines';
/** The warm ground behind the tunnel: how it lies, where its water stands and runs, and where he can walk. Its rock is in warmrock.ts. */
export const WARM: Warm = typeof location !== 'undefined' && new URLSearchParams(location.search).get('warm') === 'hollow' ? 'hollow' : 'shore';
const EDGE = WARM_EDGE[WARM];
/** outside this box nobody need ask */
export const WARM_BOX = { x0: 49, x1: 81.6, z0: -125.6, z1: -80 };
const boxed = (x: number, z: number) => x > WARM_BOX.x0 && x < WARM_BOX.x1 && z > WARM_BOX.z0 && z < WARM_BOX.z1;
/** metres to where he is stopped, negative inside */
export const warmEdge = (x: number, z: number) => (x < 40 || z > -72 ? 99 : inside(x, z, EDGE));
/** the lake of the shore */ export const LAKE = -0.62;
/** Hot water that stands higher than the ground round it: it has built its own rim. level: of the water */
export interface Pool extends P2 {
  r: number;
  level: number;
  /** how deep it is in the middle */ deep: number;
  /** how far the rim reaches down outside, in radii */ skirt: number;
}
export const POOLS_WARM: Pool[] = [
  { ...SPRINGS[0]!, level: 0.86, deep: 0.5, skirt: 1.75 },
  { ...SPRINGS[1]!, level: 0.92, deep: 0.7, skirt: 1.9 },
  /* the big geyser has a cone */ { x: 70.6, z: -90.2, r: 0.95, level: 0.5, deep: 0.7, skirt: 2.3 },
];
/** 1 at the rim's outer edge; its line is never a circle */
export const rho = (p: Pool, x: number, z: number) => {
  const dx = x - p.x,
    dz = z - p.z,
    a = Math.atan2(dz, dx);
  return Math.hypot(dx, dz) / (p.r * (1 + 0.07 * Math.sin(a * 3 + p.x) + 0.045 * Math.sin(a * 7 + p.z)));
};
/** where the lowest ground lies */ const SUMP: P2 & { r: number } = { x: 70, z: -90.4, r: 3.1 },
  SINK: P2 & { r: number } = { x: 64, z: -107.9, r: 2.1 };
/** the pan without anything on it */
export const pan = (x: number, z: number) => {
  const e = warmEdge(x, z),
    /* from the gate it goes down */ down = smooth(50, 61, x),
    n = (noise2(x * 0.22 + 5, z * 0.22) - 0.5) * 0.34 + (noise2(x * 0.7, z * 0.7 + 9) - 0.5) * 0.07;
  let h = lerp(0.5, -0.35, down) + n * smooth(0, 3, x - 50);
  if (WARM === 'hollow') {
    h = lerp(h, 0.55, smooth(-2.2, 1.6, e) * 0.8);
    const s = Math.hypot(x - SUMP.x, z - SUMP.z) / SUMP.r,
      q = Math.hypot(x - SINK.x, (z - SINK.z) * 1.35) / SINK.r;
    h = lerp(h, -0.95, 1 - smooth(0.45, 1.15, s));
    h = lerp(h, -0.8, 1 - smooth(0.4, 1.1, q));
  } else {
    /* to the north and east it slopes into the lake, elsewhere it rises to the rocks */ const to = smooth(-88.5, -92.5, z - 0.9 * (x - 69)) * smooth(53, 57, x + (-107 - z) * 0.4),
      land = lerp(h, 0.55, smooth(-2.2, 1.6, e) * 0.8),
      shore = lerp(h, LAKE - 0.16, smooth(-5, 0, e)) - 1.6 * smooth(0, 5, e);
    h = lerp(land, shore, to);
  }
  /* what he lays things on is level */ for (const [p, r] of [
    [BOWL, 2.6],
    [STUMP, 1.4],
  ] as const) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < r * 1.7) h = lerp(h, p === BOWL ? -0.2 : -0.3, 1 - smooth(r * 0.8, r * 1.7, d));
  }
  /* behind it all the foot of the volcano begins */ const up = smooth(-112, -126, z + (WARM === 'shore' ? 7 * (noise2(x * 0.17, 3) - 0.5) : 0)) * smooth(50, 58, x);
  return h + (WARM === 'hollow' ? 3.4 : 2.6) * up * (0.8 + 0.4 * noise2(x * 0.16, z * 0.16));
};
/** a run-off, a point every so often, with the height of its water */
interface Rill {
  pts: (P2 & { y: number })[];
}
const RILLS: Rill[] = WARM_RILLS[WARM].map((l, i) => {
  const c = curve(l, 0.35, [0.22, 1.1]),
    from = POOLS_WARM[i]!,
    end = WARM === 'shore' ? LAKE : -0.62;
  let y = from.level;
  return {
    pts: c.map((p) => {
      const q = rho(from, p.x, p.z);
      /* never uphill */ y = Math.min(y, q < 1.12 ? from.level : Math.max(end, lerp(from.level, pan(p.x, p.z) - 0.05, smooth(1.1, from.skirt, q))));
      return { ...p, y };
    }),
  };
});
/** metres to the nearest run-off, and how high its water is there */
export const rill = (x: number, z: number): [number, number] => {
  let d = 99,
    y = -9;
  for (const r of RILLS)
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1]!,
        b = r.pts[i]!,
        dx = b.x - a.x,
        dz = b.z - a.z,
        t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)),
        q = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
      if (q < d) [d, y] = [q, lerp(a.y, b.y, t)];
    }
  return [d, y];
};
/** half as wide as it runs */ const WIDE = 0.42;
/** The top of a pool's own rim and of what it has laid down outside; -9 where there is none. */
export const rimAt = (x: number, z: number) => {
  let h = -9;
  for (const p of POOLS_WARM) {
    const q = rho(p, x, z);
    if (q > p.skirt) continue;
    const g = pan(x, z),
      lip = p.level + 0.1 + 0.05 * Math.sin(Math.atan2(z - p.z, x - p.x) * 11),
      /* round lip, steep below it, then a long flat skirt */ out = lerp(lip, g, 0.62 * smooth(1.04, 1.3, q) + 0.38 * smooth(1.2, p.skirt, q)),
      in_ = p.level - p.deep;
    h = Math.max(h, lerp(in_, out, smooth(0.78, 0.97, q)));
  }
  return h;
};
/** 1 where the ground is one of these rims, made of rock: there the sheet of the land lies a little lower and is not seen */
export const rimmed = (x: number, z: number) => (boxed(x, z) ? Math.max(0, ...POOLS_WARM.map((p) => 1 - smooth(p.skirt - 0.25, p.skirt, rho(p, x, z)))) : 0);
/** height of the ground there */
export const warmHeight = (x: number, z: number) => {
  let h = pan(x, z);
  const r = rimAt(x, z);
  if (r > -9) h = lerp(h, r, rimmed(x, z));
  const [d, y] = rill(x, z);
  if (d < 2) {
    /* it has built banks: on a slope they hold it on the lower side */ const bank = smooth(WIDE * 0.9, WIDE * 1.5, d) * (1 - smooth(WIDE * 2.6, WIDE * 4.6, d)) * (POOLS_WARM.some((p) => rho(p, x, z) < 1) || y <= LAKE + 0.02 ? 0 : 1);
    h = lerp(h, Math.max(h, y + 0.07), bank);
    h = Math.min(h, lerp(y - 0.13, h, smooth(WIDE * 0.5, WIDE * 1.5, d)));
  }
  return h;
};
/** how much of the land there is the warm ground's: it begins behind the gate */
export const warmMask = (x: number, z: number) =>
  boxed(x, z) ? smooth(49.4, 51.4, x) * Math.max(1 - smooth(2, 5, warmEdge(x, z)), smooth(-107, -110, z) * smooth(50, 53, x), WARM === 'shore' ? smooth(-86, -91, z) * smooth(58, 62, x) : 0) : 0;
/** height of the water there, -Infinity where there is none */
export const warmWater = (x: number, z: number) => {
  if (!boxed(x, z)) return -Infinity;
  for (const p of POOLS_WARM) if (rho(p, x, z) < 1.02) return p.level;
  const [d, y] = rill(x, z);
  if (d < WIDE * 2.4) return y;
  if (WARM === 'shore') return warmEdge(x, z) > -5 ? LAKE : -Infinity;
  if (Math.hypot(x - SUMP.x, z - SUMP.z) < SUMP.r * 1.4 || Math.hypot(x - SINK.x, (z - SINK.z) * 1.35) < SINK.r * 1.4) return -0.62;
  return -Infinity;
};
