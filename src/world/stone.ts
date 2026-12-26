import { clamp, lerp, smooth } from '../core/rng';
import { noise2, seg, type Ground, type P2 } from './ground';
import {
  BARE,
  CAVES_WIDER,
  DOORWAY,
  FERNWAY,
  HALL,
  INN,
  INSIDE,
  LAWNS,
  MOUTH,
  NORTH,
  OUTLOOK,
  PASSAGE,
  PLUG,
  SLIDE,
  SPRINGS,
  STEPS,
  TO_CAVES,
  TURNS,
  WALL,
  type Way,
} from './lines';
/** The caves and the bare rock around them, north of the clearing. Three places in a row: a wide place of bare rock under a waterfall, a dark hall with a painted wall, and behind it a terrace from which the volcano is seen. Shape only; where they and the ways to them are is in lines.ts. */
export const FLOOR = 0.3,
  /** pictures lie between these two x on the painted wall and are this high */ MURAL = { x0: 8, x1: 32, h: 7 };
const WAY = TO_CAVES.points,
  along = (x: number, z: number, w: P2[]) => Math.min(...w.slice(1).map((b, i) => seg(x, z, w[i]!, b))),
  way = (x: number, z: number) => along(x, z, WAY);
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
  p.x > TURNS.outlook.x && p.z < TURNS.outlook.z
    ? 2
    : seg(p.x, p.z, HALL.a, HALL.b) < HALL.r + 0.6 || (p.x > TURNS.passage.x && p.z < TURNS.passage.z)
      ? 1
      : 0;
export const lead = (p: P2, to: P2, slide: boolean): P2 | null => {
  if (p.z > NORTH.z || p.x < NORTH.x) {
    if (to.z < NORTH.z) return onward(p.x, p.z) ?? (p.z > TURNS.start ? WAY[0]! : STEPS);
    /* going home, or over to the swamp */ return p.z < TURNS.bend
      ? WAY[2]!
      : p.z < TURNS.fern.z && to.x > TURNS.fern.x0 && p.x < TURNS.fern.x1
        ? FERNWAY.points[0]!
        : null;
  }
  const a = zone(p),
    b = to.z < NORTH.z ? zone(to) : -1;
  if (a === b) return null;
  /* on the short way: down it first */ if (a === 0 && p.x > TURNS.shelf.x && p.z > TURNS.shelf.z)
    return SLIDE.points.find((q) => q.x < p.x - 1.6) ?? TURNS.shelfEnd;
  if (a === 0) return b < 0 ? (p.z < TURNS.steps.z ? TURNS.steps.to : TURNS.forest) : p.z < TURNS.door.z ? INSIDE : MOUTH;
  if (a === 1)
    return b === 2
      ? { x: p.x < PLUG.x - 2.5 ? PLUG.x - 1 : TURNS.beyond, z: PLUG.z }
      : p.x > TURNS.fire
        ? INSIDE
        : TURNS.door.out;
  return slide ? SLIDE.points[p.z < TURNS.spring ? 1 : 3]! : { x: PLUG.x - 1, z: PLUG.z };
};
/** metres to the edge of the two ways that came later, negative on them. What was sown before they were there is taken up from them. */
export const laterEdge = (x: number, z: number) =>
  Math.min(
    along(x, z, FERNWAY.points) - FERNWAY.lane,
    along(x, z, SLIDE.points) - SLIDE.lane,
    ...LAWNS.map((l) => Math.hypot(x - l.x, z - l.z) - l.r),
  );
export const /** one, in the middle, and everything in the hall is lit by it */ FIRE = { x: 20.5, z: -94.5 },
  /** height of a flame over the floor */ FLAME = 1.75,
  /** where the armoured one sleeps later */ BED = { x: 32.8, z: -103.4 },
  /** a small fire at the far end of the passage, so that the way back can be seen */ BEACON = { x: 50.6, z: -94.8 },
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
/** out on the bare rock, where the camp's affairs are far away */
export const upNorth = (p: P2) => p.z < NORTH.z && p.x > NORTH.x;
export const rockEdge = (x: number, z: number) => Math.min(rockEdgeBefore(x, z), laterEdge(x, z));
export const rockEdgeBefore = (x: number, z: number) =>
  Math.min(
    Math.hypot(x - STEPS.x, z - STEPS.z) - STEPS.r + 0.5 * Math.sin(Math.atan2(z - STEPS.z, x - STEPS.x) * 5),
    way(x, z) - TO_CAVES.lane - CAVES_WIDER.by * smooth(CAVES_WIDER.from, CAVES_WIDER.to, z),
    seg(x, z, STEPS, INN) - DOORWAY,
    seg(x, z, HALL.a, HALL.b) - HALL.r + 0.7,
    seg(x, z, HALL.b, OUTLOOK) - PASSAGE,
    Math.hypot(x - OUTLOOK.x, z - OUTLOOK.z) - OUTLOOK.r + 0.5,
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
    Math.hypot(x - OUTLOOK.x, z - OUTLOOK.z) - BARE.outlook,
    seg(x, z, HALL.b, OUTLOOK) - BARE.passage,
    along(x, z, SLIDE.points) - BARE.slide,
    /* and all the way to the mountain */ Math.max(z - BARE.beyond.z, BARE.beyond.x - x),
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
    const wob = Math.sin((x + z) * 0.35),
      drawn = (w: Way) => 1 - smooth(...w.trod!, along(x + wob * w.sway![0], z, w.points));
    return Math.max(k, drawn(TO_CAVES), drawn(FERNWAY));
  },
  edge: rockEdge,
};
export const share = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
