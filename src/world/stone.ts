import { lerp, smooth } from '../core/rng';
import { inside, noise2, seg, type Ground, type P2 } from './ground';
import {
  BARE,
  CAVES_WIDER,
  DOORWAY,
  CORNER_SOUTH,
  FERNWAY,
  FORK,
  HALL,
  INN,
  INSIDE,
  LAWN,
  LAWNS,
  MOUNTAIN,
  MOUTH,
  NORTH,
  NEST_TRAIL,
  OUTLOOK,
  PASSAGE,
  PLUG,
  POOLSIDE,
  SPRINGS,
  VENT,
  WARM_ROCKS,
  SWAMP,
  STEPS,
  TO_CAVES,
  TO_SWAMP,
  TURNS,
  WALL,
} from './lines';
import { wayDist } from './ways';
import { warmEdge, warmHeight, warmMask } from './warmland';
/** The caves and the bare rock around them, north of the clearing. Three places in a row: a wide place of bare rock under a waterfall, a dark hall with a painted wall, and behind it a terrace from which the volcano is seen. Shape only; where they and the ways to them are is in lines.ts. */
export const FLOOR = 0.3,
  /** pictures lie between these two x on the painted wall and are this high */ MURAL = { x0: 8, x1: 32, h: 7 };
const /* it begins behind the nest */ WAY = [...NEST_TRAIL.points.slice(0, -2), ...TO_CAVES.points],
  HOMEWARD = [...NEST_TRAIL.points].slice(0, -1).reverse(),
  SOUTH = TO_SWAMP.points,
  NORTHWARD = [...SOUTH].reverse(),
  way = (x: number, z: number) => wayDist(TO_CAVES, x, z);
/** the next bend of a way for somebody who is on it or not far from it, and not yet at its end */
const onward = (x: number, z: number, w = WAY): P2 | null => {
  /* on the trail only whoever is on it: from the forest beside it one goes to where it begins */ let k = -1,
    d = z > CORNER_SOUTH.z + 3 && w !== SOUTH && w !== NORTHWARD ? 5 : 13;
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
/** From the road back to the nest there is only the trail. Null for whoever is not up there, or is off it */
export const homeward = (p: P2, to: P2): P2 | null => {
  if (bogged(p) || p.x < NORTH.x || p.z < NORTH.z || p.x > TURNS.fern.x1 || to.x > TURNS.fern.x0 || to.z < TURNS.start - 4) return null;
  if (p.z < TURNS.bend || (p.z < TURNS.corner && p.x > FORK.x + 5)) return FORK;
  return p.z < TURNS.corner ? CORNER_SOUTH : onward(p.x, p.z, HOMEWARD);
};
/** a box round a shape, with room, so that nobody far away asks for every corner */
const boxed = (l: P2[], m = 26) => {
  const x0 = Math.min(...l.map((p) => p.x)) - m,
    x1 = Math.max(...l.map((p) => p.x)) + m,
    z0 = Math.min(...l.map((p) => p.z)) - m,
    z1 = Math.max(...l.map((p) => p.z)) + m;
  return (x: number, z: number) => (x < x0 || x > x1 || z < z0 || z > z1 ? 99 : inside(x, z, l));
};
/** metres to the foot of the mountain, negative in it */
export const mountDist = boxed(MOUNTAIN);
/** Round the warm ground there is rock behind whoever looks at him. Is a place from which he is seen free of it, and what lies between? c: the place, f: what it looks at */
export const seesHim = (cx: number, cy: number, cz: number, fx: number, fy: number, fz: number) => {
  for (let i = 1; i <= 8; i++) {
    const t = 0.2 + 0.1 * i,
      x = lerp(fx, cx, t),
      y = lerp(fy, cy, t),
      z = lerp(fz, cz, t),
      /* the picture gets wider towards him, but close to its place nothing may be at all */ m = 0.8 + 1.2 * t;
    if (mountDist(x, z) < m + 0.6) return false;
    for (const [X, Z, a, b, w, top] of WARM_ROCKS) {
      if (top + 0.9 < y) continue;
      const dx = x - X,
        dz = z - Z,
        u = Math.abs(dx * Math.cos(w) + dz * Math.sin(w)),
        v = Math.abs(dz * Math.cos(w) - dx * Math.sin(w));
      if (Math.hypot(Math.max(0, u - (a - b)), v) < b * 1.15 + m) return false;
    }
  }
  return true;
};
/** The next corner on the way between the outside, the hall and the outlook: a pointer must not lead through rock. Null when there is none in between. */
const zone = (p: P2) =>
  p.x > TURNS.outlook.x && p.z < TURNS.outlook.z
    ? 2
    : seg(p.x, p.z, HALL.a, HALL.b) < HALL.r + 0.6 || (p.x > TURNS.passage.x && p.z < TURNS.passage.z)
      ? 1
      : 0;
export const lead = (p: P2, to: P2): P2 | null => {
  if (p.z > NORTH.z || p.x < NORTH.x) {
    if (to.z < NORTH.z && p.z < TURNS.start && p.x > FORK.x + 5) return FORK;
    if (to.z < NORTH.z) return onward(p.x, p.z) ?? (p.z > TURNS.start ? WAY[0]! : STEPS);
    if (to.x < TURNS.fern.x0) return homeward(p, { x: to.x, z: 0 }) ?? roundThePond(p, to);
    /* going home, or over to the swamp */ if (p.z < TURNS.bend && p.x > NORTH.x) return FORK;
    if (p.z < TURNS.fern.z && to.x > TURNS.fern.x0 && p.x < TURNS.fern.x1 && p.x > NORTH.x) return FERNWAY.points[0]!;
    return p.z > TURNS.start ? roundThePond(p, to) : null;
  }
  const a = zone(p),
    b = to.z < NORTH.z ? zone(to) : -1;
  if (a === b) return null;
  if (a === 0) return b < 0 ? (p.z < TURNS.steps.z ? TURNS.steps.to : TURNS.forest) : p.z < TURNS.door.z ? INSIDE : MOUTH;
  if (a === 1)
    return b === 2
      ? { x: p.x < PLUG.x - 2.5 ? PLUG.x - 1 : TURNS.beyond, z: PLUG.z }
      : /* round the fire: whoever is east of it goes along the south wall, whoever is behind it by the west; then out through the middle of the mouth */ p.x >
            TURNS.fire.x ||
          (p.x > FIRE.x && p.z > FIRE.z - 1.5)
        ? p.z < TURNS.fire.east.z - 0.9
          ? TURNS.fire.east
          : p.z < TURNS.fire.out.z - 0.5
            ? TURNS.fire.out
            : TURNS.door.out
        : p.z < FIRE.z + 1 && p.x > TURNS.fire.west.x + 1.6
          ? TURNS.fire.west
          : p.z < TURNS.fire.out.z - 0.5
            ? TURNS.fire.out
            : TURNS.door.out;
  return { x: PLUG.x - 1, z: PLUG.z };
};
/** metres to the edge of the two narrow ways and the grass beside them, negative on them. They are kept clear: even low things stand only at their edge. */
export const bywayEdge = (x: number, z: number) =>
  Math.min(wayDist(FERNWAY, x, z) - FERNWAY.lane, ...LAWNS.map((l) => Math.hypot(x - l.x, z - l.z) - l.r));
export const /** one, in the middle, and everything in the hall is lit by it */ FIRE = { x: 20.5, z: -94.5 },
  /** height of a flame over the floor */ FLAME = 1.75,
  /** where the armoured one sleeps later */ BED = { x: 32.8, z: -103.4 },
  TOY = { x: 25.4, z: -101.6 },
  /** two clumps of them at the dark end of the hall */ TOADSTOOLS = { x: 7.3, z: -98.9 },
  PRINTS = { x: 10.2, z: WALL + 0.2 },
  HERD = { x0: 9.0, x1: 15.5, y0: 4.2, y1: 6.8 },
  /** a fire outside the mouth, and the place beside it */ HEARTH = { x: 10.4, z: -81.4 },
  SEAT = { x: 8.5, z: -82.2 };
/** where one stands for each of the three shadows, and which way one looks. After a change: node tools/poses.mjs */ export const SPOTS = [
    { x: 17.4, z: -101.4, way: -1 },
    { x: 20.0, z: -101.6, way: 1 },
    { x: 23.0, z: -101.8, way: 1 },
  ],
  /** the children round the one who lies in the way, each with a finger in his ribs */ POKES = [
    { x: PLUG.x - 3.0, z: PLUG.z - 2.0 },
    { x: PLUG.x - 3.4, z: PLUG.z + 0.1 },
    { x: PLUG.x - 2.8, z: PLUG.z + 2.1 },
  ],
  /** and later on the mats, with their backs to the page and the wall before them: each where he likes it, and turned as he likes it, not a row, and none before another. The smallest one is nearest to the fire */ MATS = [
    { x: 16.6, z: -98.0, yaw: Math.PI + 0.3 },
    { x: 15.7, z: -96.2, yaw: Math.PI - 0.12 },
    { x: 17.9, z: -95.8, yaw: Math.PI - 0.42 },
  ],
  /** their father: with the children, to one side of them, and not in front of the one they poke */ FATHER = { x: PLUG.x - 5.9, z: PLUG.z + 1.4 };
/** the hungry one, where the way is narrow */ export const POSTED = { x: 20.2, z: -86.0 },
  /** from there to his fire: clear of what has come down from the cliff, and round the flames */ HIS_WAY = [
    { x: 17.6, z: -82.2 },
    { x: 11.4, z: -79.4 },
    { x: 8.7, z: -80.4 },
    SEAT,
  ],
  /** where he lays the bread down, and how high it lies */ BREAD = { x: SEAT.x - 0.85, z: SEAT.z + 0.7, rest: 0.07 };
/** where one can lie in warm water; it never blows */ export const BATH = SPRINGS[0]!;
/** each blows once in `every` seconds, `up` metres high */
export const GEYSERS = [
  { x: VENT.x, z: VENT.z, every: 14, off: 12, up: 7 },
];
/** seconds one lasts, and since the last one began */
export const BLOW = 4.2;
export const blowing = (i: number, time: number) => (time + GEYSERS[i]!.off) % GEYSERS[i]!.every;
/** 1 in the hall, 0 in daylight */
export const darkAt = (x: number, z: number) => 1 - smooth(7.6, 11.4, seg(x, z, HALL.a, HALL.b));
/** and in the tunnel, less and less towards its end */
export const tunnelAt = (x: number, z: number) =>
  (1 - smooth(3, 5, Math.abs(z + 98))) * 0.42 * smooth(27, 30, x) * (1 - smooth(39, 47, x));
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
    warmEdge(x, z),
  );
/** 1 where bare rock shows. On the way to the caves the land has the shape of rock too (rockMask), but earth and grass lie on it (run 6). */
export const bareAt = (x: number, z: number) => {
  if (z > -40) return 0;
  const bare = Math.min(
    seg(x, z, TURNS.door.out, INN) - LAWN.mouth - 1.2 * noise2(x * 0.5, z * 0.5),
    seg(x, z, HALL.a, HALL.b) - BARE.hall + 3,
    Math.hypot(x - OUTLOOK.x, z - OUTLOOK.z) - BARE.outlook,
    seg(x, z, HALL.b, OUTLOOK) - BARE.passage,
    Math.max(z - BARE.beyond.z, BARE.beyond.x - x),
    warmMask(x, z) > 0.5 ? -9 : 99,
    mountDist(x, z) - BARE.foot,
  );
  return Math.min(rockMask(x, z), 1 - smooth(0, 5.5, bare));
};
/** the grass of the clearing before the cave, 0..1, with an edge that wanders */
export const lawnAt = (x: number, z: number) =>
  1 - smooth(LAWN.r - 1.5, LAWN.r + 1.5, Math.hypot(x - STEPS.x, z - STEPS.z) + 3 * (noise2(x * 0.3 + 5, z * 0.3) - 0.5));
/** 1 where the land has the shape of stone. The way there changes slowly from one to the other. */
export const rockMask = (x: number, z: number) => {
  const bare = Math.min(
    /* first patches, then more and more of it */ way(x, z) -
      BARE.more.by * smooth(BARE.more.from, BARE.more.to, z) +
      BARE.first.by * (1 - smooth(BARE.first.from, BARE.first.to, z)),
    Math.hypot(x - STEPS.x, z - STEPS.z) - BARE.steps,
    seg(x, z, STEPS, INN) - BARE.doorway,
    seg(x, z, HALL.a, HALL.b) - BARE.hall,
    Math.hypot(x - OUTLOOK.x, z - OUTLOOK.z) - BARE.outlook,
    seg(x, z, HALL.b, OUTLOOK) - BARE.passage,
    Math.max(z - BARE.beyond.z, BARE.beyond.x - x),
    warmMask(x, z) > 0.5 ? -9 : 99,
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
  const w = warmMask(x, z);
  return w > 0 ? lerp(h, warmHeight(x, z), w) : h;
}
export const ROCK: Ground = {
  mask: rockMask,
  height: rockHeight,
  level: -Infinity,
  open: (x, z, k) => (k <= 0 ? 0 : Math.max(bareAt(x, z), 0.42 * lawnAt(x, z))),
  edge: rockEdge,
};
