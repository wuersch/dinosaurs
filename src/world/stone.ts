import { clamp, lerp, smooth } from '../core/rng';
import { inside, noise2, seg, type Ground, type P2 } from './ground';
import {
  BARE,
  BRINK,
  CAVES_WIDER,
  CLIMB,
  DOORWAY,
  DROP,
  CORNER_SOUTH,
  FERNWAY,
  FORK,
  HALL,
  INN,
  INSIDE,
  LAWNS,
  MOUNTAIN,
  MOUTH,
  NORTH,
  OUTLOOK,
  PASSAGE,
  PLUG,
  POOLSIDE,
  SCARP,
  SPRINGS,
  SWAMP,
  STEPS,
  TO_CAVES,
  TO_SWAMP,
  TURNS,
  WALL,
} from './lines';
import { wayDist } from './ways';
/** The caves and the bare rock around them, north of the clearing. Three places in a row: a wide place of bare rock under a waterfall, a dark hall with a painted wall, and behind it a terrace from which the volcano is seen. Shape only; where they and the ways to them are is in lines.ts. */
export const FLOOR = 0.3,
  /** pictures lie between these two x on the painted wall and are this high */ MURAL = { x0: 8, x1: 32, h: 7 };
const WAY = TO_CAVES.points,
  SOUTH = TO_SWAMP.points,
  NORTHWARD = [...SOUTH].reverse(),
  way = (x: number, z: number) => wayDist(TO_CAVES, x, z);
/** the next bend of a way for somebody who is on it or not far from it, and not yet at its end */
const onward = (x: number, z: number, w = WAY): P2 | null => {
  let k = -1,
    d = 13;
  w.slice(1).forEach((b, i) => {
    const q = seg(x, z, w[i]!, b);
    if (q < d) [k, d] = [i + 1, q];
  });
  if (k < 0) return null;
  const n = w[k]!;
  return Math.hypot(n.x - x, n.z - z) < 7 ? (w[k + 1] ?? null) : n;
};
const bogged = (p: P2) => Math.hypot(p.x - SWAMP.x, p.z - SWAMP.z) < SWAMP.r;
/** between the nest and the swamp: round the pond, not through it */
const roundThePond = (p: P2, to: P2): P2 | null => {
  if (bogged(to)) return bogged(p) ? null : (onward(p.x, p.z, SOUTH) ?? (p.x < SOUTH[2]!.x ? SOUTH[1]! : null));
  if (to.x > SOUTH[2]!.x || p.x < SOUTH[2]!.x) return null;
  return bogged(p) && Math.hypot(p.x - NORTHWARD[0]!.x, p.z - NORTHWARD[0]!.z) > 6 ? NORTHWARD[0]! : onward(p.x, p.z, NORTHWARD);
};
/** a box round a shape, with room, so that nobody far away asks for every corner */
const boxed = (l: P2[], m = 26) => {
  const x0 = Math.min(...l.map((p) => p.x)) - m,
    x1 = Math.max(...l.map((p) => p.x)) + m,
    z0 = Math.min(...l.map((p) => p.z)) - m,
    z1 = Math.max(...l.map((p) => p.z)) + m;
  return (x: number, z: number) => (x < x0 || x > x1 || z < z0 || z > z1 ? 99 : inside(x, z, l));
};
/** metres to the drop round the outlook, negative on the outlook; and to the foot of the mountain, negative in it */
export const rimDist = boxed(SCARP),
  mountDist = boxed(MOUNTAIN);
/** The next corner on the way between the outside, the hall and the outlook: a pointer must not lead through rock. Null when there is none in between. */
const zone = (p: P2) =>
  (p.x > TURNS.outlook.x && p.z < TURNS.outlook.z) || rimDist(p.x, p.z) < 0
    ? 2
    : seg(p.x, p.z, HALL.a, HALL.b) < HALL.r + 0.6 || (p.x > TURNS.passage.x && p.z < TURNS.passage.z)
      ? 1
      : 0;
export const lead = (p: P2, to: P2): P2 | null => {
  if (p.z > NORTH.z || p.x < NORTH.x) {
    if (to.z < NORTH.z && p.z < TURNS.start && p.x > FORK.x + 5) return FORK;
    if (to.z < NORTH.z) return onward(p.x, p.z) ?? (p.z > TURNS.start ? WAY[0]! : STEPS);
    /* going home, or over to the swamp */ if (p.z < TURNS.bend && p.x > NORTH.x) return FORK;
    if (p.z < TURNS.fern.z && to.x > TURNS.fern.x0 && p.x < TURNS.fern.x1 && p.x > NORTH.x) return FERNWAY.points[0]!;
    if (p.x > NORTH.x && p.x < TURNS.fern.x1 && !bogged(p)) {
      if (p.z < TURNS.corner && to.x < TURNS.fern.x0) return CORNER_SOUTH;
      /* into the camp only by its gate */ if (p.z < TURNS.camp.z && to.x < TURNS.camp.x && to.z < TURNS.camp.z) return WAY[1]!;
    }
    return p.z > TURNS.start ? roundThePond(p, to) : null;
  }
  const a = zone(p),
    b = to.z < NORTH.z ? zone(to) : -1;
  if (a === b) return null;
  if (a === 0) return b < 0 ? (p.z < TURNS.steps.z ? TURNS.steps.to : TURNS.forest) : p.z < TURNS.door.z ? INSIDE : MOUTH;
  if (a === 1)
    return b === 2
      ? { x: p.x < PLUG.x - 2.5 ? PLUG.x - 1 : TURNS.beyond, z: PLUG.z }
      : p.x > TURNS.fire
        ? INSIDE
        : TURNS.door.out;
  return { x: PLUG.x - 1, z: PLUG.z };
};
/** metres to the edge of the two narrow ways and the grass beside them, negative on them. They are kept clear: even low things stand only at their edge. */
export const bywayEdge = (x: number, z: number) =>
  Math.min(wayDist(FERNWAY, x, z) - FERNWAY.lane, ...LAWNS.map((l) => Math.hypot(x - l.x, z - l.z) - l.r));
export const /** one, in the middle, and everything in the hall is lit by it */ FIRE = { x: 20.5, z: -94.5 },
  /** height of a flame over the floor */ FLAME = 1.75,
  /** where the armoured one sleeps later */ BED = { x: 32.8, z: -103.4 },
  /** a small fire outside the rock gate, so that the way back can be seen */ BEACON = { x: 53.6, z: -94.2 },
  TOY = { x: 25.4, z: -101.6 },
  ROOST = { x: 7.6, z: -98.6, y: 4.75 },
  PRINTS = { x: 10.2, z: WALL + 0.2 },
  HERD = { x0: 10.2, x1: 16.7, y0: 4.2, y1: 6.8 },
  /** a fire outside the mouth, and the place beside it */ HEARTH = { x: 10.4, z: -81.4 },
  SEAT = { x: 8.5, z: -82.2 };
/** where one can lie in warm water; it never blows */ export const BATH = SPRINGS[0]!;
/** each blows once in `every` seconds, `up` metres high */
export const GEYSERS = [
  { x: SPRINGS[1]!.x, z: SPRINGS[1]!.z, every: 11, off: 5, up: 5.6 },
  { x: 70.6, z: -90.2, every: 16, off: 12, up: 7 },
];
/** seconds one lasts, and since the last one began */
export const BLOW = 4.2;
export const blowing = (i: number, time: number) => (time + GEYSERS[i]!.off) % GEYSERS[i]!.every;
/** 1 in the hall, 0 in daylight */
export const darkAt = (x: number, z: number) => 1 - smooth(7.6, 11.4, seg(x, z, HALL.a, HALL.b));
/** and in the tunnel, less and less towards its end */
export const tunnelAt = (x: number, z: number) =>
  (1 - smooth(3, 5, Math.abs(z + 98))) * 0.42 * smooth(27, 30, x) * (1 - smooth(43, 51, x));
/** out on the bare rock, where the camp's affairs are far away */
export const upNorth = (p: P2) => p.z < NORTH.z && p.x > NORTH.x;
export const rockEdge = (x: number, z: number) =>
  Math.min(
    bywayEdge(x, z),
    Math.hypot(x - STEPS.x, z - STEPS.z) - STEPS.r + 0.5 * Math.sin(Math.atan2(z - STEPS.z, x - STEPS.x) * 5),
    way(x, z) - TO_CAVES.lane - CAVES_WIDER.by * smooth(CAVES_WIDER.from, CAVES_WIDER.to, z),
    seg(x, z, STEPS, INN) - DOORWAY,
    Math.hypot(x - POOLSIDE.x, z - POOLSIDE.z) - POOLSIDE.r,
    seg(x, z, HALL.a, HALL.b) - HALL.r + 0.7,
    seg(x, z, HALL.b, OUTLOOK) - PASSAGE,
    /* on the outlook up to the drop, and not into the mountain */ Math.max(rimDist(x, z) + BRINK, 1.1 - mountDist(x, z)),
  );
/** 1 where the forest floor has given way to stone. The way there changes slowly from one to the other. */
export const rockMask = (x: number, z: number) => {
  const bare = Math.min(
    /* first patches, then more and more of it */ way(x, z) -
      BARE.more.by * smooth(BARE.more.from, BARE.more.to, z) +
      BARE.first.by * (1 - smooth(BARE.first.from, BARE.first.to, z)),
    Math.hypot(x - STEPS.x, z - STEPS.z) - BARE.steps,
    seg(x, z, STEPS, INN) - BARE.doorway,
    seg(x, z, HALL.a, HALL.b) - BARE.hall,
    rimDist(x, z) - BARE.outlook,
    seg(x, z, HALL.b, OUTLOOK) - BARE.passage,
    mountDist(x, z) - BARE.foot,
  );
  return 1 - smooth(0, 5.5, bare);
};
export function rockHeight(x: number, z: number) {
  const n = noise2(x * 0.19 + 31, z * 0.19 + 7),
    /* sheets of granite, one laid over the edge of the other */ q = n * 4,
    step = Math.floor(q) + smooth(0.62, 0.95, q - Math.floor(q));
  let h = 0.35 + step * 0.17 + 0.05 * noise2(x * 0.9, z * 0.9);
  h = lerp(h, FLOOR + 0.05 * noise2(x * 0.8, z * 0.8 + 3), 1 - smooth(9.5, 12, seg(x, z, HALL.a, HALL.b)));
  /* smooth underfoot in the tunnel */ h = lerp(
    h,
    0.45,
    (1 - smooth(2.6, 4, Math.abs(z + 98))) * smooth(36, 39, x) * smooth(56, 50, x),
  );
  for (const s of SPRINGS) {
    const d = Math.hypot(x - s.x, z - s.z) / s.r;
    h = lerp(h, 0.42 + 0.16 * smooth(0.85, 1.05, d) * (1 - smooth(1.15, 1.5, d)), 1 - smooth(1.2, 1.75, d));
  }
  /* the tunnel climbs, and the outlook lies higher than the forest */ const up = Math.min(rimDist(x, z), mountDist(x, z));
  return up > 0.6 ? h : h + CLIMB.by * smooth(CLIMB.from, CLIMB.to, x) * (1 - smooth(0, 0.6, up));
}
/** the land beyond the rim: down to the forest in the south, and to the north and east so far that it ends in haze */
export const ABYSS: Ground = {
  mask: (x, z) => {
    const d = rimDist(x, z);
    if (d <= 0 || d > 98 || x < 34) return 0;
    const deep = smooth(DROP.from, DROP.to, z);
    return smooth(0, 0.45, d) * smooth(-0.6, 0.9, mountDist(x, z)) * smooth(34, 50, x) * (1 - smooth(5, 15, d) * (1 - deep));
  },
  height: (x, z) => lerp(DROP.south, DROP.north, smooth(DROP.from, DROP.to, z)) + 0.5 * noise2(x * 0.3, z * 0.3),
  level: -Infinity,
  open: () => 0,
  edge: () => Infinity,
};
export const ROCK: Ground = {
  mask: rockMask,
  height: rockHeight,
  level: -Infinity,
  open: (_x, _z, k) => k,
  edge: rockEdge,
};
export const share = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
