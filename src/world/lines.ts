/**
 * The lines of the world: places, ways, water and what stops him. Every coordinate of these is here and nowhere else; the land (terrain, marsh, stone, stream),
 * the pointer, the friend, the signpost and the tools read them. Only numbers: how the ground is shaped along a line is in the land files.
 * x, z in metres, the nest is at 0, 0 and north is -z. `check --only=lines` says what is wrong with them.
 */
import type { P2 } from './ground';

// ------------------------------------------------------------------ places
/** the nest, where every way begins */ export const HOME: P2 = { x: 0, z: 0 };
export const /** radius of the first jungle; he can walk to 3.5 m from it */ WORLD = 27,
  /** radius of the open ground round the nest */ CLEARING = 9.6;
/** The caveman camp north-west, the old woman's glade west, a wide place on the way to the camp, and an overgrown path north of the glade that ends in a small clearing nobody goes to. */
export const CAMP = { x: -23.2, z: -39.7, r: 17 },
  GLADE = { x: -37, z: 15.3, r: 8.5 },
  STALL = { x: -8.8, z: -21.5, r: 4.2 },
  HOLLOW = { x: -46.5, z: -23.5, r: 4.7 },
  /** the old woman in her glade; her things stand round her, see layout.ts */ GRANNY: P2 = {
    x: GLADE.x - 1.5,
    z: GLADE.z - 1.9,
  };
/** the rug in front of her */ export const RUG: P2 = { x: GRANNY.x - 0.5, z: GRANNY.z + 0.7 };
/** relative to the fire in the camp, and to the middle of the swamp; +z is towards the viewer */
const C = (x: number, z: number): P2 => ({ x: CAMP.x + x, z: CAMP.z + z }),
  S = (x: number, z: number): P2 => ({ x: SWAMP.x + x, z: SWAMP.z + z });
/** the one way into the camp, where the guard stands, and how much of the way he fills */
export const GATE = { ...C(9.55, 11.4), r: 1.5, yaw: 0.53 },
  /** a hole in the back of the camp to look through */ PEEK = C(-15.4, 1.4);
export const SWAMP = { x: 46.5, z: -15.4, r: 21, level: 0 },
  /** where the swamp ends: all of it within the first radius, nothing beyond the second */ RIM = [20, 25.5] as const,
  /** where the way from the nest arrives and the fisherman lands */ LANDING = S(-17.6, 5.6),
  /** where the friend waits, who cannot swim */ SHORE = S(-18.4, 4.6),
  /** the fisherman's place, and the slab there with his fish */ MOOR = S(17.4, 1.2),
  SLAB: P2 = { x: MOOR.x + 0.9, z: MOOR.z + 1.4 };
/** The caves: a wide place of bare rock, the way in, a hall (everything within r of a line), a passage, and a terrace from which the volcano is seen. */
export const STEPS = { x: 16, z: -75, r: 9.2 },
  INN: P2 = { x: 20, z: -91 },
  HALL = { a: { x: 14, z: -98 }, b: { x: 27.5, z: -98 }, r: 9.4 },
  OUTLOOK = { x: 61, z: -97, r: 10.5 },
  MOUTH = { x: 20, z: -87 },
  INSIDE = { x: 17.4, z: -92 },
  /** where he stands to look at the volcano */ VIEW = { x: 61, z: -101 },
  /** a bowl of rock with warm steam coming through it */ BOWL = { x: 65.2, z: -95.4 };
/** where three ways part: a post says which is which. arms: to the right or left, and how much each one points up; the caves, the swamp, the camp */
export const CROSSPOST = {
  x: 16.3,
  z: -46.7,
  arms: { caves: [-1, -0.2], swamp: [1, 0.06], camp: [-1, 0.2] } as Record<'caves' | 'swamp' | 'camp', [-1 | 1, number]>,
};
/** north of z and east of x he is out on the bare rock, where the camp's affairs are far away */ export const NORTH = {
    z: -58,
    x: -4,
  },
  /** a little earlier the people of the caves begin to live */ NEAR_CAVES = { z: -48, x: -6 },
  /** the hall, the passage and the rock round them */ INDOORS = { z: -88, x0: -6, x1: 51 };

// ------------------------------------------------------------------ ways
export interface Way {
  id: string;
  name: string;
  /** trodden: a path is drawn on the ground. bare: over rock, nothing is drawn */ kind: 'trodden' | 'bare';
  /** the corners of its middle line */ points: P2[];
  /** metres from the middle: fully trodden up to the first, grown over from the second */ trod?: [number, number];
  /** by how much the trodden ground swings to and fro, in x and in z */ sway?: [number, number];
  /** half the width of the ground he can walk on */ lane: number;
}
/** Trails that leave the first clearing: heading (north is -z), half width, how far. They swing by SWING. The first lies under the way to the swamp. */
export const TRAILS = [
    { a: -0.32, w: 1.9, far: 24 },
    { a: 2.75, w: 2.0, far: 40 },
    { a: -2.1, w: 1.7, far: 40 },
    { a: 0.13, w: 1.5, far: 24 },
  ],
  SWING = 1.1,
  /** the first clearing's own trails fade out between these; those that go further take over from `on` */ TRAIL_END = {
    from: 21,
    to: 24,
    on: 18,
  };
/** The two straight strips of ground he can walk on under the trails to the camp and to granny. */
export const LANES = { camp: { to: CAMP, r: 3.6 }, glade: { to: GLADE, r: 3.4 } };
export const TO_SWAMP: Way = {
    id: 'swamp',
    name: 'Way to the swamp',
    kind: 'trodden',
    points: [HOME, SWAMP],
    trod: [1.7, 3.0],
    sway: [0.8 * 0.6, 0],
    lane: 3.2,
  },
  /** it gets wider behind the pond: from this x on, over so many metres, by so much */ SWAMP_WIDER = { x: 13, over: 4, by: 2.4 },
  /** outside the swamp its path is drawn between these two x */ SWAMP_DRAWN = { x0: 15, x1: 46 };
export const BACK: Way = {
  id: 'back',
  name: 'Old path to the hollow',
  kind: 'trodden',
  points: [
    { x: -39, z: 11 },
    { x: -46, z: -6 },
    { x: -46.5, z: -23 },
  ],
  trod: [1.1, 2.1],
  sway: [0.8, 0.8],
  lane: 3.0,
};
/** a long way, on purpose: the forest thins out, stone comes through, nobody lives there */
export const TO_CAVES: Way = {
    id: 'caves',
    name: 'Way to the caves',
    kind: 'trodden',
    points: [{ x: 3, z: -19 }, { x: 9, z: -31 }, { x: 14, z: -44 }, { x: 7, z: -57 }, STEPS],
    trod: [1.6, 2.9],
    sway: [0.7, 0],
    lane: 3.1,
  },
  /** it gets wider towards the rock, between these two z */ CAVES_WIDER = { from: -46, to: -58, by: 1.6 },
  /** from the north side of the swamp to the way to the caves, so that nobody has to go round by the nest */ FERNWAY: Way = {
    id: 'fernway',
    name: 'Swamp to caves',
    kind: 'trodden',
    points: [{ x: 42.5, z: -33.6 }, { x: 28, z: -41 }, TO_CAVES.points[2]!],
    trod: [1.2, 2.5],
    sway: [0.7, 0],
    lane: 2.6,
  },
  /** from the outlook straight down to the steps. A boulder lies in it until somebody runs into it */ SLIDE: Way = {
    id: 'slide',
    name: 'Short way down',
    kind: 'bare',
    points: [
      { x: 59, z: -88 },
      { x: 52, z: -83.5 },
      { x: 45, z: -79.5 },
      { x: 38, z: -77 },
      { x: 30.6, z: -76.5 },
      { x: 24, z: -76.5 },
    ],
    lane: 2.3,
  };
/** half the width of the way in from the steps, and of the passage from the hall to the outlook */ export const DOORWAY = 2.7,
  PASSAGE = 2.7;
/** the way on, and who lies in it */ export const PLUG = { x: 37.6, z: -98 };
/** through the hall, round the fire and past the armoured one */
export const THROUGH_HALL: Way = {
  id: 'hall',
  name: 'Through the hall to the outlook',
  kind: 'bare',
  points: [
    STEPS,
    { x: 20, z: -88 },
    { x: 16, z: -92.5 },
    { x: 17, z: -98 },
    { x: 27, z: -98.5 },
    PLUG,
    { x: 50, z: -97 },
    OUTLOOK,
  ],
  lane: PASSAGE,
};
/** grass beside the way through the ferns that he may walk on: where the ways part, and across the ford */
export const LAWNS = [
  { x: 18, z: -44, r: 7.4 },
  { x: 39, z: -42.6, r: 5.6 },
];
/** stones with a red hand on them, along the way to the caves: somebody lives there */
export const WAYMARKS = [
  { x: 1.6, z: -21.6, yaw: 0.35 },
  { x: 9.4, z: -27.2, yaw: -0.4 },
  { x: 3.6, z: -59.4, yaw: 0.5 },
];
/** Where the pointer turns, so that it never leads through rock. `lead` in stone.ts says when. */
export const TURNS = {
  /** further north than this, to the caves by the steps; else to where the way begins */ start: -30,
  /** on the way home: back to the bend north of this, over to the swamp between the two */ bend: -47,
  fern: { z: -36, x0: 30, x1: 34 },
  /** on the shelf of the short way down */ shelf: { x: 22.5, z: -86 },
  shelfEnd: { x: 18, z: -75.5 },
  /** from the steps homewards: past the rocks, then into the forest */ steps: { z: -66, to: { x: 11, z: -64 } },
  forest: { x: 7, z: -55 },
  /** before the mouth, outside */ door: { z: -85, out: { x: 20, z: -83.5 } },
  /** in the hall, right of this the fire is in the way */ fire: 25,
  /** behind the armoured one */ beyond: 53,
  /** the outlook, and the passage to it */ outlook: { x: 49, z: -87.5 },
  passage: { x: 34, z: -92 },
  /** at the outlook north of this he goes round the spring to the short way down */ spring: -89,
} as const;
/** The pointer to the gate for somebody in the west, beyond this x: first back to the clearing. */
export const WESTWARD = { x: -21, by: { x: -16, z: 4 } };
/** Way points the friend knows. Straight lines between them are free of large things. */
export const NODE = {
  home: { x: -1, z: -2 },
  trail: { x: -7.6, z: -12.2 },
  stall: { x: STALL.x - 3.4, z: STALL.z + 1.4 },
  gate: C(11.0, 14.6),
  in: C(8.2, 9.2),
  west: C(-15.4, 5.4),
  peek: PEEK,
  glade: { x: GLADE.x + 5, z: GLADE.z + 1.5 },
  b0: BACK.points[0]!,
  b1: BACK.points[1]!,
  b2: BACK.points[2]!,
  yard: C(3.2, 7.4),
  east: { x: 19, z: -12.6 },
  shore: SHORE,
};
export type Node = keyof typeof NODE;
export const LINK: [Node, Node][] = [
  ['home', 'trail'],
  ['trail', 'stall'],
  ['stall', 'gate'],
  ['gate', 'in'],
  ['in', 'yard'],
  ['yard', 'west'],
  ['west', 'peek'],
  ['home', 'glade'],
  ['glade', 'b0'],
  ['b0', 'b1'],
  ['b1', 'b2'],
  ['home', 'shore'],
  ['stall', 'east'],
  ['east', 'shore'],
];
/** the whole camp on the run to the water, from the yard to the forest; from there each to a place of his own at the shore */
export const ROUT: P2[] = [C(8.2, 9.2), C(11, 14.6), { x: -9, z: -21 }, { x: 8, z: -17 }];

// ------------------------------------------------------------------ water
export const POND = { x: 11.5, z: -3.5, r: 4.3, level: -0.16 };
/** The stream: out of the cliff east of the caves, past the short way down, through a stretch of forest nobody can enter, over the way from the swamp and into the swamp. */
export const COURSE: P2[] = [
    { x: 33, z: -82.2 },
    { x: 32.2, z: -79.4 },
    { x: 31, z: -76 },
    { x: 32.6, z: -69 },
    { x: 33, z: -62 },
    { x: 29.4, z: -54 },
    { x: 30.2, z: -47 },
    { x: 32.6, z: -42.4 },
    { x: 33.2, z: -38.4 },
    { x: 33.4, z: -33.6 },
    { x: 35.4, z: -30.2 },
  ],
  /** where it comes down */ FALLS = { x: 33, z: -85.2 },
  /** outside this nobody need ask for it */ VALLEY = { x0: 21, x1: 45, z0: -92, z1: -20 },
  /** the two crossings, each with the heading of the way across: the short way down from the outlook, and the way from the swamp */
  FORDS = [
    { x: 31, z: -76.5, a: Math.PI / 2 },
    { x: 33.2, z: -38.3, a: Math.atan2(14.5, 7.4) },
  ];
/** Deep water in the swamp, where the body goes under and the neck does not have to: middle relative to the swamp's, radius, depth. */
export const POOLS = {
    mere: { x: 1, z: 1, r: 8.2, d: 2.05 },
    near: { x: -7.6, z: 11, r: 4.8, d: 1.95 },
    choir: { x: -10.5, z: -7.5, r: 4.9, d: 1.95 },
    bones: { x: 12, z: -8, r: 5.3, d: 2.35 },
    old: { x: 11.5, z: 10.5, r: 5.0, d: 1.95 },
  } satisfies Record<string, P2 & { r: number; d: number }>,
  /** deep channels from the middle to each of the others */ CHANNELS: [P2, P2][] = (
    ['near', 'choir', 'bones', 'old'] as const
  ).map((k) => [POOLS.mere, POOLS[k]]),
  /** dry ground somebody lives on, relative as well: x, z, radius, height */ MOUNDS: [number, number, number, number][] = [
    [0.6, -12.4, 3.6, 0.32],
    [-17.5, 5.2, 4.2, 0.3],
    [17.6, 1.4, 3.0, 0.34],
    [-1.5, 15.6, 3.2, 0.3],
    [-17.5, -4, 2.4, 0.3],
  ];
/** hot springs at the outlook: x, z, radius. The first is just right */
export const SPRINGS = [
  { x: 54.8, z: -90.9, r: 2.3 },
  { x: 54.6, z: -103.4, r: 1.8 },
];

// ------------------------------------------------------------------ what stops him
/** the rocks round the camp: [heading in degrees, distance from the fire, size] */
export const CRAGS: [number, number, number][] = [
  [74, 18.6, 1.9],
  [92, 18.4, 2.5],
  [108, 18.8, 2.9],
  [124, 18.6, 2.3],
  [140, 19.0, 3.2],
  [156, 18.6, 2.6],
  [172, 19.2, 3.3],
  [189, 18.8, 2.7],
  [205, 19.0, 3.1],
  [221, 18.5, 2.4],
  [236, 18.8, 3.0],
  [252, 19.2, 2.1],
  /* where a path once came in from the west: shut from both sides */ [266, 19.9, 2.5],
  [279, 20.2, 2.9],
  [291, 20.0, 2.6],
  [303, 19.8, 2.2],
];
/** Ridges of boulders on its open side: from, to. The body stays out, the neck does not. */
export const RIDGES: [P2, P2][] = [
  [C(-6.0, 13.0), C(1.5, 14.4)],
  [C(1.5, 14.4), C(6.0, 13.6)],
  [C(-10.0, 11.2), C(-7.4, 12.5)],
  [C(14.4, 1.6), C(15.0, -4.6)],
  [C(14.0, 7.4), C(14.4, 4.0)],
];
/** what lies in the short way down */ export const BOULDER = { x: 54.6, z: -85.2, r: 1.75 };
/** the painted wall is flat and stands here */ export const WALL = -107.5;
/** The sheets of rock, only drawn: what stops him there is the edge of the land. */
export const CLIFFS: Record<'hall' | 'passage' | 'front', [number, number][]> = {
  /** the wall of the hall, from the west round to the outlook */ hall: [
    [1.2, -90.6],
    [1.8, -94.2],
    [2.6, -97.6],
    [3.4, -100.6],
    [5.0, -104],
    [7.2, -106.6],
    [9.6, WALL],
    [20, WALL],
    [31.6, WALL],
    [35.4, -106.4],
    [38.2, -103.6],
    [40.6, -101.8],
    [50.4, -101.8],
  ],
  /** the low one on the south side of the passage */ passage: [
    [51.4, -94],
    [44.4, -94.2],
    [39.4, -94],
    [36.8, -92],
    [34.2, -89.6],
  ],
  /** the cliff with the mouth in it */ front: [
    [-9, -80.8],
    [-2, -84],
    [6, -85.8],
    [14, -86.6],
    [20.3, -87],
    [27, -86.4],
    [36, -84.8],
    [44, -84.4],
    [48.5, -87.5],
  ],
};
/** what stands south of z and west of x before the cliff lifts off the page with it once he is inside */ export const LIFTS = {
  z: -90,
  x: 48,
};
/** Where the forest floor gives way to stone: metres from each line at which it is all rock. */
export const BARE = {
  /** along the way to the caves first patches between two z, then more and more of it */ first: { from: -34, to: -46, by: 5.5 },
  more: { from: -36, to: -62, by: 9 },
  steps: 11,
  doorway: 6,
  hall: 13,
  outlook: 15,
  passage: 8,
  slide: 4.5,
  /** and all the way to the mountain, north of z and east of x */ beyond: { z: -104, x: 42 },
};
