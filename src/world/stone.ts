import { clamp, lerp, smooth } from '../core/rng';
import { noise2, seg, type Ground, type P2 } from './ground';
/** The caves and the bare rock around them, north of the clearing. Three places in a row: a wide place of bare rock under a waterfall, a dark hall with a painted wall, and behind it a terrace from which the volcano is seen. Shape only. */
export const STEPS = { x: 16, z: -75, r: 9.2 },
  /** the hall: everything within r of this line */ HALL = { a: { x: 14, z: -98 }, b: { x: 27.5, z: -98 }, r: 9.4 },
  OUTLOOK = { x: 61, z: -97, r: 10.5 },
  FLOOR = 0.3,
  /** the painted wall is flat and stands here; pictures lie between these two x and are this high */ WALL = -107.5,
  MURAL = { x0: 8, x1: 32, h: 7 };
/* a long way, on purpose: the forest thins out, stone comes through, nobody lives there */ const WAY: P2[] = [
    { x: 3, z: -19 },
    { x: 9, z: -31 },
    { x: 14, z: -44 },
    { x: 7, z: -57 },
    STEPS,
  ],
  way = (x: number, z: number) => Math.min(...WAY.slice(1).map((b, i) => seg(x, z, WAY[i]!, b))),
  INN: P2 = { x: 20, z: -91 },
  /** from the north side of the swamp to the way to the caves, so that nobody has to go round by the nest */ FERNWAY: P2[] = [
    { x: 42.5, z: -33.6 },
    { x: 28, z: -41 },
    WAY[2]!,
  ],
  /** from the outlook straight down to the steps. A boulder lies in it until somebody runs into it */ SLIDE: P2[] = [
    { x: 59, z: -88 },
    { x: 52, z: -83.5 },
    { x: 45, z: -79.5 },
    { x: 38, z: -77 },
    { x: 30.6, z: -76.5 },
    { x: 24, z: -76.5 },
  ],
  along = (x: number, z: number, w: P2[]) => Math.min(...w.slice(1).map((b, i) => seg(x, z, w[i]!, b)));
/** the next bend of the way to the caves for somebody who is on it and not yet at the steps */
const onward = (x: number, z: number): P2 | null => {
  let k = -1,
    d = 13;
  WAY.slice(1).forEach((b, i) => {
    const q = seg(x, z, WAY[i]!, b);
    if (q < d) [k, d] = [i + 1, q];
  });
  if (k < 0) return null;
  const n = WAY[k]!;
  return Math.hypot(n.x - x, n.z - z) < 7 ? (WAY[k + 1] ?? null) : n;
};
/** The next corner on the way between the outside, the hall and the outlook: a pointer must not lead through rock. Null when there is none in between. */
const zone = (p: P2) =>
  p.x > 49 && p.z < -87.5 ? 2 : seg(p.x, p.z, HALL.a, HALL.b) < HALL.r + 0.6 || (p.x > 34 && p.z < -92) ? 1 : 0;
export const lead = (p: P2, to: P2, slide: boolean): P2 | null => {
  if (p.z > -58 || p.x < -4) {
    if (to.z < -58) return onward(p.x, p.z) ?? (p.z > -30 ? WAY[0]! : STEPS);
    /* going home, or over to the swamp */ return p.z < -47 ? WAY[2]! : p.z < -36 && to.x > 30 && p.x < 34 ? FERNWAY[0]! : null;
  }
  const a = zone(p),
    b = to.z < -58 ? zone(to) : -1;
  if (a === b) return null;
  /* on the short way: down it first */ if (a === 0 && p.x > 22.5 && p.z > -86)
    return SLIDE.find((q) => q.x < p.x - 1.6) ?? { x: 18, z: -75.5 };
  if (a === 0) return b < 0 ? (p.z < -66 ? { x: 11, z: -64 } : { x: 7, z: -55 }) : p.z < -85 ? INSIDE : MOUTH;
  if (a === 1) return b === 2 ? { x: p.x < PLUG.x - 2.5 ? PLUG.x - 1 : 53, z: PLUG.z } : p.x > 25 ? INSIDE : { x: 20, z: -83.5 };
  return slide ? SLIDE[p.z < -89 ? 1 : 3]! : { x: PLUG.x - 1, z: PLUG.z };
};
/** grass beside the way through the ferns that he may walk on: where the ways part, and across the ford */
export const LAWNS = [
  { x: 18, z: -44, r: 7.4 },
  { x: 39, z: -42.6, r: 5.6 },
];
/** where three ways part: a post says which is which */ export const CROSSPOST = { x: 16.3, z: -46.7 };
/** metres to the edge of the two ways that came later, negative on them. What was sown before they were there is taken up from them. */
export const laterEdge = (x: number, z: number) =>
  Math.min(along(x, z, FERNWAY) - 2.6, along(x, z, SLIDE) - 2.3, ...LAWNS.map((l) => Math.hypot(x - l.x, z - l.z) - l.r));
/** what lies in the short way down */ export const BOULDER = { x: 54.6, z: -85.2, r: 1.75 },
  /** a bowl of rock with warm steam coming through it: neither a spring nor a geyser */ BOWL = { x: 65.2, z: -95.4 };
export const MOUTH = { x: 20, z: -87 },
  INSIDE = { x: 17.4, z: -92 },
  /** one, in the middle, and everything in the hall is lit by it */ FIRE = { x: 20.5, z: -94.5 },
  /** height of a flame over the floor */ FLAME = 1.75,
  /** the way on, and who lies in it; where he sleeps later */ PLUG = { x: 37.6, z: -98 },
  BED = { x: 32.8, z: -103.4 },
  /** a small fire at the far end of the passage, so that the way back can be seen */ BEACON = { x: 50.6, z: -94.8 },
  TOY = { x: 25.4, z: -101.6 },
  ROOST = { x: 7.6, z: -98.6, y: 4.75 },
  PRINTS = { x: 10.2, z: WALL + 0.2 },
  HERD = { x0: 10.2, x1: 16.7, y0: 4.2, y1: 6.8 },
  /** a fire outside the mouth, and the place beside it */ HEARTH = { x: 10.4, z: -81.4 },
  SEAT = { x: 8.5, z: -82.2 },
  /** where he stands to look at the volcano */ VIEW = { x: 61, z: -101 };
/** hot springs at the outlook: x, z, radius. The first is just right */
export const SPRINGS = [
  { x: 54.8, z: -90.9, r: 2.3 },
  { x: 54.6, z: -103.4, r: 1.8 },
];
/** where one can lie in warm water; it never blows */ export const BATH = SPRINGS[0]!;
/** each blows once in `every` seconds, `up` metres high */
export const GEYSERS = [
  { x: 54.6, z: -103.4, every: 11, off: 5, up: 5.6 },
  { x: 70.6, z: -90.2, every: 16, off: 12, up: 7 },
];
/** seconds one lasts, and since the last one began */
export const BLOW = 4.2;
export const blowing = (i: number, time: number) => (time + GEYSERS[i]!.off) % GEYSERS[i]!.every;
/** 1 in the hall, 0 in daylight */
export const darkAt = (x: number, z: number) => 1 - smooth(7.6, 11.4, seg(x, z, HALL.a, HALL.b));
/** out on the bare rock, where the camp's affairs are far away */
export const upNorth = (p: P2) => p.z < -58 && p.x > -4;
export const rockEdge = (x: number, z: number) => Math.min(rockEdgeBefore(x, z), laterEdge(x, z));
export const rockEdgeBefore = (x: number, z: number) =>
  Math.min(
    Math.hypot(x - STEPS.x, z - STEPS.z) - STEPS.r + 0.5 * Math.sin(Math.atan2(z - STEPS.z, x - STEPS.x) * 5),
    way(x, z) - 3.1 - 1.6 * smooth(-46, -58, z),
    seg(x, z, STEPS, INN) - 2.7,
    seg(x, z, HALL.a, HALL.b) - HALL.r + 0.7,
    seg(x, z, HALL.b, OUTLOOK) - 2.7,
    Math.hypot(x - OUTLOOK.x, z - OUTLOOK.z) - OUTLOOK.r + 0.5,
  );
/** 1 where the forest floor has given way to stone. The way there changes slowly from one to the other. */
export const rockMask = (x: number, z: number) => {
  const bare = Math.min(
    /* first patches, then more and more of it */ way(x, z) - 9 * smooth(-36, -62, z) + 5.5 * (1 - smooth(-34, -46, z)),
    Math.hypot(x - STEPS.x, z - STEPS.z) - 11,
    seg(x, z, STEPS, INN) - 6,
    seg(x, z, HALL.a, HALL.b) - 13,
    Math.hypot(x - OUTLOOK.x, z - OUTLOOK.z) - 15,
    seg(x, z, HALL.b, OUTLOOK) - 8,
    along(x, z, SLIDE) - 4.5,
    /* and all the way to the mountain */ Math.max(z + 104, 42 - x),
  );
  return 1 - smooth(0, 5.5, bare);
};
export function rockHeight(x: number, z: number) {
  const n = noise2(x * 0.19 + 31, z * 0.19 + 7),
    /* sheets of granite, one laid over the edge of the other */ q = n * 4,
    step = Math.floor(q) + smooth(0.62, 0.95, q - Math.floor(q));
  let h = 0.35 + step * 0.17 + 0.05 * noise2(x * 0.9, z * 0.9);
  h = lerp(h, FLOOR + 0.05 * noise2(x * 0.8, z * 0.8 + 3), 1 - smooth(9.5, 12, seg(x, z, HALL.a, HALL.b)));
  for (const s of SPRINGS) {
    const d = Math.hypot(x - s.x, z - s.z) / s.r;
    h = lerp(h, 0.42 + 0.16 * smooth(0.85, 1.05, d) * (1 - smooth(1.15, 1.5, d)), 1 - smooth(1.2, 1.75, d));
  }
  return h;
}
export const ROCK: Ground = {
  mask: rockMask,
  height: rockHeight,
  level: -Infinity,
  open(x, z, k) {
    const wob = Math.sin((x + z) * 0.35) * 0.7;
    return Math.max(k, 1 - smooth(1.6, 2.9, way(x + wob, z)), 1 - smooth(1.2, 2.5, along(x + wob, z, FERNWAY)));
  },
  edge: rockEdge,
};
/** stones with a red hand on them, along the way: somebody lives there */
export const WAYMARKS = [
  { x: 1.6, z: -21.6, yaw: 0.35 },
  { x: 9.4, z: -27.2, yaw: -0.4 },
  { x: 20.4, z: -48.2, yaw: -0.35 },
  { x: 3.6, z: -59.4, yaw: 0.5 },
];
export const share = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
/** the lines of the ways, for the map in src/dev/atlas.ts */ export { WAY, FERNWAY, SLIDE };
