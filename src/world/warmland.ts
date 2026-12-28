import { clamp, lerp, smooth } from '../core/rng';
import { inside, noise2, type P2 } from './ground';
import { BOWL, STUMP, VENT, WARM_EDGE, WARM_POOLS } from './lines';
/** The warm ground behind the tunnel: how it lies, where its water stands, and where he can walk. Its rock is in warmrock.ts. */
/** outside this box nobody need ask */
export const WARM_BOX = { x0: 48, x1: 81.6, z0: -125.6, z1: -66 };
const boxed = (x: number, z: number) => x > WARM_BOX.x0 && x < WARM_BOX.x1 && z > WARM_BOX.z0 && z < WARM_BOX.z1;
/** metres to where he is stopped, negative inside */
export const warmEdge = (x: number, z: number) => (x < 40 || z > -72 ? 99 : inside(x, z, WARM_EDGE));
export const LAKE = -0.62;
/** A basin that hot water has built for itself: circles that run together. level: of the water */
export interface Pool {
  at: P2[];
  r: number[];
  level: number;
  deep: number;
  rim: number;
  /** a ball round all of it */ mid: P2;
  far: number;
  /** its place in WARM_POOLS */ id: number;
}
/** lowest first: where two meet, the wall of the higher one stands in the lower */
export const POOLS_WARM: Pool[] = WARM_POOLS.map(({ at, level, deep, rim }, i) => {
  /* its shape hangs on this number */ const id = i < 2 ? i : i + 1;
  const mid = { x: at.reduce((a, q) => a + q[0], 0) / at.length, z: at.reduce((a, q) => a + q[1], 0) / at.length };
  return { at: at.map(([x, z]) => ({ x, z })), r: at.map((q) => q[2]), level, deep, rim, mid, far: Math.max(...at.map((q) => Math.hypot(q[0] - mid.x, q[1] - mid.z) + q[2])), id };
}).sort((a, b) => a.level - b.level);
/** how high its rim stands over its water */
export const LIP = 0.1;
/** metres out from the inner side of its rim, negative over the water; the line is never a circle */
export const rimDist = (p: Pool, x: number, z: number) => {
  const o = Math.hypot(x - p.mid.x, z - p.mid.z) - p.far;
  if (o > 3) return o;
  if (p.id === 0) {
    /* the bath: he fits into it as it is */ const dx = x - p.mid.x,
      dz = z - p.mid.z,
      a = Math.atan2(dz, dx);
    return Math.hypot(dx, dz) - p.r[0]! * (1 + 0.06 * Math.sin(a * 3 + p.mid.x) + 0.035 * Math.sin(a * 7 + p.mid.z));
  }
  let d = 9;
  for (let i = 0; i < p.at.length; i++) {
    const q = Math.hypot(x - p.at[i]!.x, z - p.at[i]!.z) - p.r[i]!,
      h = Math.max(0, 0.9 - Math.abs(d - q)) / 0.9;
    d = Math.min(d, q) - h * h * 0.9 * 0.25;
  }
  const w = Math.min(1, p.far / 1.6);
  return d + w * (0.7 * (noise2(x * 0.75 + p.id * 7, z * 0.75) - 0.5) + 0.22 * (noise2(x * 2.1, z * 2.1 + p.id * 5) - 0.5));
};
/** how thick the rim is there: here a broad lip, there hardly more than an edge */
export const thickAt = (p: Pool, x: number, z: number) => p.rim * (p.id === 0 ? 1 : 0.6 + 0.9 * noise2(x * 0.5 + 3, z * 0.5 + p.id * 3));
export const lipAt = (p: Pool, x: number, z: number) => p.level + LIP + 0.07 * (noise2(x * 1.1 + p.id, z * 1.1) - 0.5);
/** The bottom of a basin. m: rimDist there */
export const floorAt = (p: Pool, x: number, z: number, m: number) => {
  /* the bath is steep in the east, there he lies against the rim, and goes in gently in the west */ const e = (x - p.mid.x) / Math.max(0.3, Math.hypot(x - p.mid.x, z - p.mid.z)),
    w = p.id === 0 ? lerp(1.5, 0.35, smooth(-0.2, 0.6, e)) : Math.min(0.9, p.r[0]! * 0.5);
  return lerp(lipAt(p, x, z), p.level - p.deep, smooth(0, w, -m));
};
/** 1 out where the lake is */
export const lakeward = (x: number, z: number) => smooth(0.8, -1.8, z + 103.2 + 0.42 * (69 - x)) * smooth(56, 60, x);
/** the land without its basins */
export const pan = (x: number, z: number) => {
  const e = warmEdge(x, z),
    /* from the gate it goes down */ down = smooth(50, 61, x),
    n = (noise2(x * 0.22 + 5, z * 0.22) - 0.5) * 0.34 + (noise2(x * 0.7, z * 0.7 + 9) - 0.5) * 0.07;
  let h = lerp(0.5, -0.35, down) + n * smooth(0, 3, x - 50);
  /* to the north it slopes into the lake, elsewhere it rises to the rocks */ h = lerp(
    lerp(h, 0.55, smooth(-1.6, 2.2, e) * 0.8 * (1 - smooth(55, 59, x) * smooth(-93, -90, z) * smooth(-80.5, -82.5, z))),
    lerp(h, LAKE - 0.2, smooth(-4, -0.6, e)) - 1.7 * smooth(-0.6, 4, e),
    lakeward(x, z),
  );
  /* what he lays things on is level */ for (const [p, r] of [
    [BOWL, 2.6],
    [STUMP, 1.2],
  ] as const) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < r * 1.7) h = lerp(h, p === BOWL ? -0.2 : -0.3, 1 - smooth(r * 0.8, r * 1.7, d));
  }
  {
    /* the flat one that blows, with a low crust round it */ const d = Math.hypot(x - VENT.x, z - VENT.z) / VENT.r;
    if (d < 1.75) h = lerp(h, -0.32 + 0.14 * smooth(0.85, 1.05, d) * (1 - smooth(1.15, 1.5, d)), 1 - smooth(1.2, 1.75, d));
  }
  /* behind it all the foot of the volcano begins */ const up = smooth(-113, -126, z + 3 * (noise2(x * 0.17, 3) - 0.5)) * smooth(58, 72, x);
  return h + 2.6 * up * (0.8 + 0.4 * noise2(x * 0.16, z * 0.16));
};
/** Height of the ground there, for whoever walks on it: over a rim it goes up and down again. */
export const warmHeight = (x: number, z: number) => {
  const g = pan(x, z);
  let h = g;
  for (const p of POOLS_WARM) {
    const m = rimDist(p, x, z);
    if (m < 0) h = floorAt(p, x, z, m);
    else if (m < 0.75) h = Math.max(h, lerp(lipAt(p, x, z), g, smooth(Math.min(0.5, thickAt(p, x, z)), 0.75, m)));
  }
  return h;
};
/** metres to the nearest basin's rim, negative over its water */
export const rimNear = (x: number, z: number) => (boxed(x, z) ? Math.min(...POOLS_WARM.map((p) => rimDist(p, x, z))) : 99);
/** How far the sheet of the land has to go down there, so that it stays out of sight under the basins, which are rock. h: height for walking */
export const under = (x: number, z: number, h: number) => {
  if (!boxed(x, z)) return h;
  const m = rimNear(x, z);
  if (m > 0.8) return h;
  const low = Math.min(pan(x, z), ...POOLS_WARM.filter((p) => rimDist(p, x, z) < 0.6).map((p) => p.level - p.deep)) - 0.35;
  return lerp(low, pan(x, z), smooth(0.08, 0.36, m));
};
/** where it meets the grass it does so in patches and tongues, never along a line */
const ragged = (x: number, z: number) => 5 * (noise2(x * 0.24 + 3, z * 0.24) - 0.5) + 3 * (noise2(x * 0.7, z * 0.7 + 4) - 0.5);
/** how much of the land there is the warm ground's: it begins behind the gate */
export const warmMask = (x: number, z: number) =>
  boxed(x, z)
    ? Math.max(
        smooth(49.4, 51.4, x) * Math.max(1 - smooth(2.6, 4.6, warmEdge(x, z) + ragged(x, z)), smooth(-107, -110, z) * smooth(50, 53, x), smooth(-84, -88, z + ragged(x, z)) * smooth(58, 62, x)),
        1 - smooth(0.8, 2, rimNear(x, z)),
      )
    : 0;
/** The forest floor before the ledges in the south: it slopes down to their foot over some metres. Without that it dropped within one step, he stood in a trench, and the ledges lay lower than the grass */
export const warmFoot = (x: number, z: number, h: number) => {
  if (x < 50 || x > 76 || z > -68 || z < -90) return h;
  const k = (1 - smooth(3, 10.5, warmEdge(x, z))) * smooth(51, 56, x) * (1 - smooth(70, 75, x)) * smooth(-86, -83, z);
  return lerp(h, Math.min(h, 0.4), k);
};
/** How much of the height there is the warm ground's. Before the ledges in the south it must not follow the colour, whose edge runs in tongues: each was a hollow he sank into */
export const warmLie = (x: number, z: number, mask: number) =>
  x < 51 || x > 76 || z < -86 ? mask : lerp(mask, Math.min(mask, 1 - smooth(2.6, 5.5, warmEdge(x, z))), smooth(51, 54, x) * (1 - smooth(73, 76, x)) * smooth(-86, -83.5, z));
/** height of the water there, -Infinity where there is none */
export const warmWater = (x: number, z: number) => {
  if (!boxed(x, z)) return -Infinity;
  for (let i = POOLS_WARM.length; i--; ) if (rimDist(POOLS_WARM[i]!, x, z) < 0.02) return POOLS_WARM[i]!.level;
  return lakeward(x, z) > 0.02 ? LAKE : -Infinity;
};
/** Metres to hot water, down a wall counted half: what grows and settles there has its colour from that. 9 = none near */
export const hotAt = (x: number, y: number, z: number) => {
  let d = 9;
  for (const p of POOLS_WARM) {
    const m = rimDist(p, x, z);
    if (m < 2.5) d = Math.min(d, Math.max(0, m - 0.12) + Math.min(0.62, 0.7 * Math.max(0, p.level + LIP - y)));
  }
  const k = lakeward(x, z);
  if (k > 0.1) d = Math.min(d, Math.max(0, y - LAKE) * 4.5 + 2 * (1 - k));
  return clamp(d, 0, 9);
};
/** how warm its colour is; that reaches further than its land */
export const glowAt = (x: number, z: number) => (boxed(x, z) ? smooth(48, 49.2, x) * Math.max(warmMask(x, z), 1 - smooth(14, 19, Math.hypot(x - 61, (z + 94) * 0.9) + 1.4 * ragged(x, z))) : 0);
/** where steam lies on the lake */
export const LAKE_STEAM: [number, number][] = [
  [66.2, -107.4],
  [73.4, -106.6],
  [70.4, -111.2],
  [64.4, -113.6],
  [62.6, -117.4],
  [68.6, -119.4],
];
