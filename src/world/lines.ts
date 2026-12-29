/**
 * The lines of the world: places, ways, water and what stops him. Every coordinate of these is here and nowhere else (what stands in the camp is in game/layout.ts, in the hall in stone.ts); the land (terrain, marsh, stone, stream),
 * the pointer, the friend and the tools read them. Only numbers: how the ground is shaped along a line is in the land files.
 * x, z in metres, the nest is at 0, 0 and north is -z. `check --only=lines` says what is wrong with them.
 */
import type { P2 } from './ground';

// ------------------------------------------------------------------ places
/** the nest, where every way begins */ export const HOME: P2 = { x: 0, z: 0 };
export const /** radius of the first jungle; he can walk to 3.5 m from it */ WORLD = 27,
  /** the open ground round the nest: half its width and half its depth. bay: from it a strip of open ground reaches this far to where the trail behind the nest begins */ CLEARING = { w: 6.5, d: 4.5, bay: { from: { x: 1.2, z: -3 }, to: { x: 2, z: -7 } } };
/** The painted sheet the colour washes over: how many cells each way, how many metres across, and where its middle is. */
export const SHEET = { cells: 448, size: 235.2, x: 25.2, z: -8.4 };
/** The caveman camp north-west, the old woman's glade west, a wide place on the way to the camp, and an overgrown path north of the glade that ends in a small clearing nobody goes to. */
export const CAMP = { x: -23.2, z: -39.7, r: 17 },
  GLADE = { x: -37, z: 15.3, r: 8.5 },
  STALL = { x: -8.8, z: -21.5, r: 4.2 },
  HOLLOW = { x: -46.5, z: -23.5, r: 4.7 },
  /** the old woman in the south half of her glade, so that nobody walks through her things; they stand round her, see layout.ts */ GRANNY: P2 =
    {
      x: GLADE.x - 0.8,
      z: GLADE.z + 2.7,
    };
/** the rug in front of her */ export const RUG: P2 = { x: GRANNY.x - 0.5, z: GRANNY.z + 0.7 };
/** relative to the fire in the camp, and to the middle of the swamp; +z is towards the viewer */
const C = (x: number, z: number): P2 => ({ x: CAMP.x + x, z: CAMP.z + z }),
  S = (x: number, z: number): P2 => ({ x: SWAMP.x + x, z: SWAMP.z + z });
/** the one way into the camp, where the guard stands, and how much of the way he fills */
export const GATE =
    { ...C(9.3, 13.65), r: 1.5, yaw: 0.66 },
  /** a hole in the back of the camp to look through */ PEEK = C(-15.4, 1.4);
export const SWAMP = { x: 46.5, z: -15.4, r: 21, level: 0 },
  /** where the swamp ends: all of it within the first radius, nothing beyond the second */ RIM = [20, 25.5] as const,
  /** where the way from the nest arrives and the fisherman lands */ LANDING = S(-17.6, 5.6),
  /** where the friend waits, who cannot swim */ SHORE = S(-18.4, 4.6),
  /** the fisherman's place, and the slab there with his fish */ MOOR = S(17.4, 1.2),
  SLAB: P2 = { x: MOOR.x + 0.9, z: MOOR.z + 1.4 },
  /** and his fire, on the open sand: behind his seat it burned unseen under the leaves (user, 2026-12-28) */ EMBERS: P2 = { x: MOOR.x - 1.3, z: MOOR.z + 2.4 };
/** The caves: a wide place of bare rock, the way in, a hall (everything within r of a line), a passage, and a terrace from which the volcano is seen. */
export const STEPS = { x: 16, z: -75, r: 9.2 },
  INN: P2 = { x: 20, z: -91 },
  HALL = { a: { x: 14, z: -98 }, b: { x: 27.5, z: -98 }, r: 9.4 },
  OUTLOOK = { x: 61, z: -97, r: 10.5 },
  MOUTH = { x: 20, z: -87 },
  /** beside the pool under the fall */ POOLSIDE = { x: 27, z: -77.6, r: 3.9 },
  INSIDE = { x: 17.4, z: -92 },
  /** where he stands to look at the volcano */ VIEW = { x: 61, z: -101 },
  /** a bowl of rock with warm steam coming through it */ BOWL = { x: 67.6, z: -97.2 };
/** north of z and east of x he is out on the bare rock, where the camp's affairs are far away */ export const NORTH = {
    z: -58,
    x: -4,
  },
  /** a little earlier the people of the caves begin to live */ NEAR_CAVES = { z: -48, x: -6 },
  /** north of this and east of it lay the short way down from the outlook; old saves may still stand on it */ SHELF = {
    x: 22,
    z: -72,
  },
  /** the hall, the passage and the rock round them */ INDOORS = { z: -88, x0: -6, x1: 51 };

// ------------------------------------------------------------------ ways
export interface Way {
  id: string;
  name: string;
  /** people: trodden brown earth. his: worn by feet. faint: no path, only a line of lower plants. bare: over rock, nothing is drawn */ kind:
    'people' | 'his' | 'faint' | 'bare';
  /** its middle line goes through these, without corners; see ways.ts */ points: P2[];
  /** metres from the middle: fully trodden up to the first, grown over from the second */ trod?: [number, number];
  /** by how much its line swings to and fro, and how fast */ swing?: [number, number];
  /** grass stays between his feet */ green?: true;
  /** between these two z it turns into the people's earth */ soil?: [number, number];
  /** between these two z it gets narrower, to this share of its width */ thin?: { from: number; to: number; k: number };
  /** half the width of the ground he can walk on */ lane: number;
  /** it begins as a faint line and gets clearer and wider between these two z, until it is as wide as this and the people's trodden earth */ grows?: { from: number; to: number; trod: [number, number] };
}
/** The two straight strips of ground he can walk on under the ways to the camp and to granny. */
export const LANES = { camp: { to: CAMP, r: 3.6 }, glade: { to: GLADE, r: 3.4 } };
/** round the south side of the pond */
export const TO_SWAMP: Way = {
    id: 'swamp',
    name: 'Way to the swamp',
    kind: 'his',
    points: [HOME, { x: 5.8, z: 2.9 }, { x: 14.8, z: 3.4 }, { x: 21.1, z: 2.2 }, { x: 26.4, z: -3 }, { x: 28.8, z: -8.6 }],
    trod: [0.85, 1.75],
    lane: 3.2,
  },
  /** metres from the middle of the swamp: here its ground begins to get wet, and here it is as wet as the swamp */ DAMP = [
    37, 24,
  ] as const;
/** a real path: his near the nest, the people's from about where the signs stand */
export const TO_CAMP: Way = {
    id: 'camp',
    name: 'Way to the camp',
    kind: 'his',
    points: [HOME, { x: -6.1, z: -10.4 }, { x: -12.4, z: -21.4 }, { x: -12.4, z: -25.4 }, GATE],
    trod: [1.3, 2.2],
    swing: [1.1, 0.4],
    soil: [-17.5, -22],
    lane: 3,
  },
  TO_GRANNY: Way = {
    id: 'glade',
    name: 'Way to granny',
    kind: 'his',
    points: [HOME, { x: -15.2, z: 6.3 }, { x: -31.4, z: 12.2 }],
    trod: [0.6, 1.4],
    swing: [1.1, 0.4],
    green: true,
    lane: 3,
  };
/** where he is put down after he was caught in the camp. He faces away from the signs, so that they can be seen over his back */ export const SET_DOWN = { x: -12.6, z: -18.6, yaw: -1.15 };
/** a point of the western forest's shape (dressing.ts). The old path bends here today, but the two are not one thing: moving the path must not move the forest's edge */ export const WEST_WOOD: P2 = { x: -46, z: -6 };
export const BACK: Way = {
  id: 'back',
  name: 'Old path to the hollow',
  kind: 'his',
  points: [
    { x: -39, z: 11 },
    { x: -46, z: -6 },
    { x: -46.5, z: -23 },
  ],
  trod: [0.55, 1.3],
  swing: [0.7, 0.45],
  green: true,
  lane: 3.0,
};
/** where the way from the swamp meets the people's road */ export const FORK: P2 = { x: 11.4, z: -44.3 },
  /** where the trail from the nest meets it, south of the end of the ridge */ CORNER_SOUTH: P2 = { x: 4.6, z: -31 };
/** the people's road: from the foot of the camp's rock face north. A long way, on purpose: nobody lives there */
export const TO_CAVES: Way = {
    id: 'caves',
    name: "People's road to the caves",
    kind: 'people',
    points: [
      /* it does not go by the gate of the camp: it grows out of the trail from the nest */ CORNER_SOUTH,
      { x: 9.3, z: -37.4 },
      FORK,
      { x: 8.6, z: -57.5 },
      { x: 11.4, z: -66.5 },
      STEPS,
    ],
    trod: [1.05, 1.9],
    thin: { from: -62, to: -69, k: 0.45 },
    lane: 3.1,
  },
  /** its last bit, across the wide place to the mouth */ TO_MOUTH: Way = {
    id: 'mouth',
    name: 'To the mouth',
    kind: 'people',
    points: [STEPS, { x: 18.6, z: -81.4 }, MOUTH],
    trod: [0.47, 0.86],
    lane: 2.7,
  },
  /** it gets wider towards the rock, between these two z */ CAVES_WIDER = { from: -46, to: -58, by: 1.6 },
  /** from the north side of the swamp to the people's road, so that nobody has to go round by the nest */ FERNWAY: Way = {
    id: 'fernway',
    name: 'Swamp to caves',
    /* only a gap in the plants (user, 2026-12-27) */ kind: 'faint',
    points: [
      { x: 42.5, z: -33.6 },
      { x: 38.4, z: -36.3 },
      /* the ford */ { x: 33.2, z: -38.3 },
      { x: 28, z: -41.4 },
      { x: 21.4, z: -43.6 },
      { x: 16, z: -43 },
      FORK,
    ],
    trod: [0.4, 1.15],
    green: true,
    lane: 2.6,
  };
/** No paths: gaps in the ferns, for whoever looks. No sign and no pointer leads to them. */
export const NEST_TRAIL: Way = {
    id: 'hidden',
    name: 'Trail behind the nest to the road',
    kind: 'faint',
    points: [{ x: 2, z: -7 }, { x: 0.2, z: -13.4 }, { x: 2.4, z: -19.6 }, { x: 5.2, z: -25 }, CORNER_SOUTH, /* on into the road, so that there is no corner */ { x: 6.9, z: -34.4 }],
    trod: [0.4, 1.15],
    grows: { from: -10.5, to: -28.5, trod: [1.05, 1.9] },
    lane: 2.3,
  },
  TRAILS: Way[] = [
    NEST_TRAIL,
    {
      id: 'pondtrail',
      name: 'Trail from the pond to the ford',
      kind: 'faint',
      points: [
        { x: 14.6, z: -7.6 },
        { x: 15.4, z: -14.6 },
        { x: 21.2, z: -22 },
        { x: 25, z: -28 },
        { x: 27.4, z: -34 },
        { x: 30.4, z: -40 },
      ],
      trod: [0.4, 1.15],
      lane: 2.1,
    },
    {
      id: 'westtrail',
      name: "Trail from granny's way to the old path",
      kind: 'faint',
      points: [
        { x: -12.4, z: 4.6 },
        { x: -17, z: 1.4 },
        { x: -18.8, z: -4.4 },
        { x: -21.6, z: -10.6 },
        { x: -26, z: -15.2 },
        { x: -32.2, z: -18 },
        { x: -39, z: -17.2 },
        { x: -46, z: -12.6 },
      ],
      trod: [0.4, 1.15],
      lane: 2.1,
    },
    {
      id: 'streamtrail',
      name: 'Trail along the stream to the steps',
      kind: 'faint',
      points: [
        { x: 18, z: -43.4 },
        { x: 17.6, z: -49 },
        { x: 18, z: -53.4 },
        { x: 21.4, z: -57.6 },
        { x: 27, z: -61.4 },
        { x: 28.4, z: -65.6 },
        { x: 27.2, z: -70 },
        { x: 23.6, z: -73.4 },
      ],
      trod: [0.4, 1.15],
      lane: 2.1,
    },
  ];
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
/** stones with a red hand on them, along the people's road: somebody lives there */
export const WAYMARKS = [
  /* seen from behind the nest it stands at the end of the trail */ { x: 4.4, z: -35, yaw: 0.1 },
  { x: 5.2, z: -59.8, yaw: 0.5 },
];
/** Where the pointer turns, so that it never leads through rock. `lead` in stone.ts says when. */
export const TURNS = {
  /** further north than this, to the caves by the steps; else to where the road begins, at the camp */ start: -30,
  /** on the way home: back to the bend north of this, over to the swamp between the two */ bend: -47,
  /** then to its corner north of this */ corner: -34,
  fern: { z: -36, x0: 30, x1: 34 },
  /** from the steps homewards: past the rocks, then into the forest */ steps: { z: -66, to: { x: 11, z: -64 } },
  forest: { x: 7, z: -55 },
  /** before the mouth, outside */ door: { z: -85, out: { x: 20, z: -83.5 } },
  /** in the hall the fire is in the way: right of this x round its east side, else round its west; then out by the middle of the mouth */ fire: {
    x: 23,
    east: { x: 24.4, z: -91.6 },
    west: { x: 16.4, z: -95.5 },
    out: { x: 19.8, z: -89.9 },
  },
  /** behind the armoured one */ beyond: 53,
  /** the outlook, and the passage to it */ outlook: { x: 49, z: -80 },
  passage: { x: 34, z: -92 },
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
  glade: { x: GLADE.x + 2.6, z: GLADE.z - 3.6 },
  b0: BACK.points[0]!,
  b1: BACK.points[1]!,
  b2: BACK.points[2]!,
  yard: C(3.2, 7.4),
  /* round the pond on the way to the swamp */ pond: { x: 14.8, z: 3.4 },
  bend: { x: 21.4, z: 1.8 },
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
  ['home', 'pond'],
  ['pond', 'bend'],
  ['bend', 'shore'],
];
/** the whole camp on the run to the water, out of the gate, past the nest and round the pond, never more than 25 m to the next point; then each to a place of his own at the shore */
export const ROUT: P2[] = [C(8.2, 9.2), C(11, 14.6), NODE.trail, { x: 2.6, z: 2.4 }, NODE.pond, NODE.bend];

// ------------------------------------------------------------------ water
export const POND = {
  x: 11.5,
  z: -3.5,
  r: 4.3,
  level: -0.16,
};
/** The stream: from the tarn on the mountain over the cliff east of the caves, through the forest, over the way from the swamp and into the frogs' pool, where it gets wide and slow. */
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
    { x: 35.8, z: -26.6 },
  ],
  /** over its last metres it gets wider by so much on each side */ MOUTH_WIDE = { over: 7, by: 3 },
  /** where it comes down */ FALLS = { x: 33, z: -85.2 },
  /** outside this nobody need ask for it */ VALLEY = { x0: 21, x1: 45, z0: -92, z1: -20 },
  /** the crossing, with the heading of the way across: the way from the swamp */
  FORDS = [{ x: 33.2, z: -38.3, a: Math.atan2(14.5, 7.4) }];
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
  /** the way the water goes out of the swamp, to the east. Not relative */ ARM: P2[] = [
    { x: 59.5, z: -23.8 },
    { x: 63, z: -25.8 },
    { x: 68, z: -28.4 },
    { x: 75, z: -30 },
    { x: 82, z: -33.6 },
  ],
  /** fallen cypresses lie across it, just beyond where he can swim */ JAM = { x: 65.2, z: -27 },
  /** dry ground somebody lives on, relative as well: x, z, radius, height */ MOUNDS: [number, number, number, number][] = [
    [0.6, -12.4, 3.6, 0.32],
    [-17.5, 5.2, 4.2, 0.3],
    [17.6, 1.4, 3.0, 0.34],
    [-1.5, 15.6, 3.2, 0.3],
    [-17.5, -4, 2.4, 0.3],
  ];
/** hot springs at the outlook: x, z, radius. The first is just right */
export const SPRINGS = [
  { x: 54.8, z: -90.9, r: 2.65 },
  { x: 54.6, z: -103.4, r: 1.9 },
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
  /* and beside them the two that close the ring to the south ridge */ [308.5, 17.6, 1.8],
  [315.2, 16.3, 1.6],
];
/** Two more openings in the ring's east that he does not fit through and that go nowhere: a stone stands in each. x, z, size */
export const CHINKS: [number, number, number][] = [[-8.4, -34.5, 1.5], [-9.8, -45.5, 1.7]];
/** The camp's high ground: by how many metres all of it lies higher, the foot of its rock face from the gate's right-hand stone round under the ring and on into the mountain, and the rest of its edge */
export const HIGH = {
  up: 3,
  /* one calm line, after the user's drawing of 2026-12-27 */ face: (
    [
      [-9.7, -29.9],
      [-7.2, -30.9],
      [-4.6, -32.5],
      [-2.8, -35.2],
      [-2.1, -39],
      [-2.1, -44],
      /* here it bows in towards the camp */ [-3, -50],
      [-2.9, -56],
      [-1.4, -62],
      [1.4, -68],
      [4, -73.5],
      [4.3, -78],
      [2.6, -82],
      [0.5, -85.5],
    ] as [number, number][]
  ).map(([x, z]) => ({ x, z })),
  rest: (
    [
      /* in the mountain, and west of it to the end of the world */ [-6, -88],
      [-20, -96],
      [-90, -96],
      [-90, -16.5],
      [-42, -16.5],
      [-35, -22.5],
      [-24, -21],
      [-14, -22],
      [-9.9, -26],
    ] as [number, number][]
  ).map(([x, z]) => ({ x, z })),
  /** metres over which the slope runs down */ slope: 18,
  /** outside, from the gate eastward, the land goes down between these two x: there the face grows out of the ground */ down: [-10.5, 0.5],
  /** between its foot and the road he can walk: the other side of that strip */ verge: (
    [
      [8.5, -81],
      [9.5, -70],
      [9, -58],
      /* well into the road, or a sliver between the two would stop him */ [10, -50],
      [10, -43],
      [7, -36],
      [4.6, -31],
      [1.4, -30.8],
    ] as [number, number][]
  ).map(([x, z]) => ({ x, z })),
  /** the ring as the user set it in the gray scene (2026-12-27): one row of stones, a little back from the edge. Stones that are new: x, z, size, turn */ stones: [
    [-7.7, -36.1, 1.5, 1.15],
    [-6.6, -48, 1.6, 1.9],
  ] as [number, number, number, number][],
  /** those that moved: where it stood, where it stands, by how much its size changed, its turn */ moved: [
    /* these four have their backs to the camp: the rubble at their feet, large as they are, looked like a second ring inside (user, 2026-12-27) */ [-5.3, -34.6, -8.9, -33.2, 0.58, 1.29],
    [-4.8, -40.3, -6.1, -40.3, 1, 1.61],
    [-5.3, -45.5, -6.7, -45.5, 1, 1.89],
    [-7.78, -50.1, -7.78, -50.1, 1, 2.17],
    /* right of the gate, as big as the posts on the left, and no gap between them */ [-10.8, -30.3, -10.5, -29.5, 1.4, 0.4],
    [-11.6, -29.8, -11.5, -27.9, 1.5, 2],
    [-9.9, -31.3, -9.7, -31.2, 1.4, 0.2],
    /* and the posts on the left, further out, so that the opening is wider */ [-16.5, -26.2, -17.7, -23.55, 1, -0.5],
    [-15.7, -26.8, -16.4, -24.05, 1, 1.1],
  ] as [number, number, number, number, number, number][],
  /** left of the gate and on round the south the wall stood on the inner slope. All of it that is nearer to the fire than this goes out to here, almost to the top of the hill: distance, and the two headings between which that holds, in degrees */ out: { d: 17, from: 318, to: 33 },
  /** at the foot of the face, where nobody walks, soil has gathered and grass grows on it: x, z, how far */ earth: [
    [0.9, -58.6, 3.6],
    [3, -59.6, 2.7],
    [0.6, -63.4, 2.4],
    [-0.4, -53, 2.6],
  ] as [number, number, number][],
  /** before the gate: trodden earth in a wide arc, from the reeds to the signs */ court: { x: -12.6, z: -24.9, r: 4.6 },
  /** where the road came down beside it the slope is overgrown, so that one sees why nobody goes there: what, x, z, size, turn */ hedge: [
    /* a bigger one before the low start of the face (user, 2026-12-27) */ ['rock', -9, -28.5, 1.45, 2.6],
    ['rock', -7.4, -27.6, 1.15, 3.5],
    ['rock', -5.2, -31.3, 1.05, 2.1],
    ['rock', -1.2, -30.2, 0.95, 1.2],
    ['fern', -6.4, -26.4, 1.35, 0.3],
    ['fern', -5.6, -28.6, 1.5, 4.2],
    ['fern', -4.9, -26.2, 1.4, 2.6],
    ['fern', -6.6, -30.2, 1.1, 5.1],
    ['fern', -3.4, -29.4, 1.45, 0.9],
    ['fern', -3.1, -31.6, 1.05, 3.4],
    ['fern', -2.9, -27.2, 1.5, 5.6],
    ['fern', -0.9, -28.6, 1.4, 1.4],
    ['fern', 0.4, -30, 1.1, 2.9],
    ['fern', 1.2, -28.2, 1.3, 4.6],
    ['broadleaf', -4.2, -30.6, 1.0, 0.7],
    ['broadleaf', -1.8, -28.9, 1.15, 3.8],
    ['broadleaf', -7.1, -25.8, 0.9, 5.2],
  ] as [string, number, number, number, number][],
  /** outside the ring the land lies a little lower and even, so that the wall stands highest: how high, from which distance to which it goes over */ round: { y: 4.7, from: 18.5, to: 24 },
  /** and those that are gone: the small inner row, and the two stacks by the road */ gone: [
    [-8.7, -38.9],
    [-8.6, -40.4],
    [-8.4, -42],
    [-8.3, -43.5],
    [-9.1, -33.2],
    [-8.9, -34.9],
    [-8.8, -36.9],
    [2.4, -73.6],
    [-1.6, -66.5],
  ] as [number, number][],
};
/** Ridges of boulders on its open side: from, to. The body stays out, the neck does not. */
export const RIDGES: [P2, P2][] = [
  [C(-6.0, 13.0), C(1.5, 14.4)],
  [C(1.5, 14.4), C(6.0, 13.6)],
  [C(-10.0, 11.2), C(-7.4, 12.5)],
  /* the joint between two of them looked like a way in */ [C(-7.4, 12.5), C(-6.0, 13.0)],
  [C(14.4, 1.6), C(15.0, -4.6)],
  [C(14.0, 7.4), C(14.4, 4.0)],
];
/** a burnt tree beside the warm stones, off his way to them. The small one runs into it as soon as he is out of the egg */ export const STUMP =
  {
    x: 63,
    z: -92,
    r: 0.45,
  };
/** the painted wall is flat and stands here */ export const WALL = -107.5;
/** The mountain: the line of its foot, once round, beginning in the west. Along the front it is the cliff with the mouth in it, and it closes behind the hall. */
export const MOUNTAIN: P2[] = (
    [
      [-21, -92],
      [-16.5, -84.4],
      [-9, -81.8],
      [-2, -84],
      [6, -85.8],
      [14, -86.6],
      [20.3, -87],
      [27, -86.4],
      [36, -84.8],
      [42.4, -85],
      [46.6, -87.8],
      [47.6, -92],
      /* the rock gate */ [48, -97.8],
      [48.6, -103],
      [48, -108.4],
      [44.6, -113.4],
      [38, -117.4],
      [22, -118.6],
      [4, -118],
      [-10, -114.6],
      [-18.6, -106.4],
    ] as [number, number][]
  ).map(([x, z]) => ({ x, z })),
  /** what all its steps lean towards */ CREST: [P2, P2] = [
    { x: -7, z: -98.5 },
    { x: 39, z: -101 },
  ],
  /** the two holes in it, half as wide and as high as this: the mouth of the hall, and the end of the tunnel */ GATES = [
    { x: MOUTH.x + 0.3, z: MOUTH.z, w: 3.9, h: 5.4 },
    { x: 48.1, z: -98, w: 3.7, h: 5.6 },
  ],
  /** the water that feeds the fall lies up there, straight above it */ TARN = { x: 32.6, z: -102.6, r: 3 };
/** The sheets of rock inside the mountain, only drawn: what stops him there is the edge of the land. */
export const CLIFFS: Record<'hall', [number, number][]> = {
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
    [40.6, -101.9],
    [44.4, -102.2],
    [47.2, -103.6],
    [48.4, -105.6],
  ],
};
/** what stands south of z and west of x before the cliff lifts off the page with it once he is inside */ export const LIFTS = {
  z: -90,
  x: 48,
  /** and all of the mountain, but for the far side of the rock gate, north of this */ gate: -95.5,
};
/** The outer edge (docs/MAP_PLAN.md, U): the forest is deep up to here and for `deep` metres beyond, then it thins out over `thin` more. He can walk up to it. In the north it is the foot of the mountain. */
export const OUTER = {
  line: (
    [
      [-13.4, -82.3], [-27.3, -70.2], [-44.7, -62], [-53.3, -49.8], [-57.5, -33.4], [-56, -10], [-54.2, 14.3], /* well behind granny, so that her corner keeps its colour */ [-48, 28], [-23.8, 29.5], [7.4, 26.7],
      [21.2, 21.3], [31.6, 10], [51.6, 4.8], [64.6, -5.6], [67.6, -18.6], [65.5, -34], [68.5, -65.4], [68.5, -79.3], [52.5, -86], [20, -87],
    ] as [number, number][]
  ).map(([x, z]) => ({ x, z })),
  deep: 13,
  thin: 14,
};
/** between these corners of it nothing real ends the land, and the page runs out: the west and the south, and the east from the swamp to the warm ground */
export const PAGES: [number, number][] = [[0, 11], [15, 17]];
/** and between these the swamp's far shore. The rest is the mountain and the ledges of the warm ground */ export const SHORE_SIDE = [11, 15] as const;
/** The clearing before the cave: grass, with bare rock only at the mouth (metres round the last bit of the way) and at the foot of the mountain */
export const LAWN = { r: 8.6, mouth: 4.2 };
/** Where the land takes the shape of rock: metres from each line at which it is all rock. The rock that shows is less, see `bareAt`. */
export const BARE = {
  /** along the way to the caves first patches between two z, then more and more of it */ first: { from: -34, to: -46, by: 5.5 },
  more: { from: -36, to: -62, by: 9 },
  steps: 11,
  doorway: 6,
  hall: 13,
  outlook: 15,
  passage: 8,
  /** and all the way north, north of z and east of x */ beyond: { z: -104, x: 42 },
  /** at the foot of the mountain */ foot: 1.2,
};

// ------------------------------------------------------------------ the warm ground behind the tunnel
/** Where the warm ground begins for the picture: east of x and north of z. Two numbers for x: from `turns` on the camera looks out for rock between itself and him, from `inks` on ink that faces away is left out. */
export const WARM_SIDE = { turns: 49, inks: 50, z: -79 };
/** What stops him there: once round, beginning at the gate and going south. The way through the gate itself is in `rockEdge`. */
export const WARM_EDGE: P2[] = (
  [
    [47, -95.4],
    [50.2, -93.6],
    [51.4, -91.4],
    [52.4, -89.2],
    [53.9, -88.4],
    [54.6, -86.4],
    [55.8, -84.6],
    [57.8, -83.9],
    [60.6, -83.4],
    [64.2, -83.4],
    [67.8, -84.0],
    [70.8, -84.7],
    [73.0, -86.0],
    [73.5, -88.8],
    [72.7, -90.9],
    [70.6, -91.6],
    [68.6, -92.0],
    [68.4, -93.8],
    [69.9, -95.0],
    [71.0, -96.6],
    [70.8, -98.9],
    [69.4, -100.6],
    [67.2, -101.5],
    [64.9, -101.4],
    [63.9, -102.8],
    [63.8, -104.4],
    [62.6, -105.2],
    [60.6, -105.2],
    [57.2, -104.0],
    [56.4, -105.3],
    [54.4, -105.8],
    [52.2, -104.9],
    [50.8, -102.8],
    [50.4, -101.6],
    [47, -100.6],
  ] as [number, number][]
).map(([x, z]) => ({ x, z }));
/** the one that blows: flat in the ground, ringed by what lives in hot water. How it is painted: groundMaterial. keep: so near he comes to it, so that no foot stands on the rings: when he walks at it, and when he walks past it, for he is longer than he is wide. With the first alone there would be no way between it and the rocks behind it */
export const VENT = { x: 70.2, z: -88.9, r: 1.75, keep: { at: 2.4, past: 1.7 } };
/** Basins of hot water, in two flights that step down from the foot of the mountain. at: circles [x, z, r] that run together into one shape; where a higher basin stands in a lower one, only a crescent of that is left. level: of the water. rim: how thick. The first is the bath. None of them blows. */
export const WARM_POOLS: { at: [number, number, number][]; level: number; deep: number; rim: number }[] = [
  { at: [[SPRINGS[0]!.x, SPRINGS[0]!.z, SPRINGS[0]!.r]], level: 0.72, deep: 1.0, rim: 0.3 },
  { at: [[SPRINGS[1]!.x, SPRINGS[1]!.z, SPRINGS[1]!.r]], level: 0.9, deep: 0.6, rim: 0.24 },
  /* over the bath a long one, and a crescent round it */ { at: [[50.7, -87.8, 1.3], [51.8, -86.2, 1.0]], level: 1.4, deep: 0.4, rim: 0.2 },
  { at: [[52.8, -86.6, 1.3], [52.4, -84.7, 1.25]], level: 0.98, deep: 0.35, rim: 0.16 },
  /* under it a wide shallow one that reaches round its corner, with a small one at its side */ { at: [[55.4, -87.7, 1.5], [54.9, -85.4, 1.7], [56.2, -84.6, 1.0]], level: 0.4, deep: 0.35, rim: 0.34 },
  { at: [[57.7, -84.7, 0.6]], level: 0.16, deep: 0.25, rim: 0.13 },
  /* and the last lies spread out on the flat */ { at: [[59.8, -82.9, 1.3], [62.2, -82.2, 1.0], [61.0, -83.4, 0.8]], level: -0.06, deep: 0.3, rim: 0.2 },
  { at: [[64.3, -82.9, 0.5]], level: -0.12, deep: 0.25, rim: 0.12 },
  /* over the big round one */ { at: [[52.0, -106.4, 1.2], [53.2, -107.9, 1.25]], level: 1.95, deep: 0.4, rim: 0.28 },
  { at: [[55.2, -107.3, 1.3], [57.0, -108.9, 1.2]], level: 1.38, deep: 0.45, rim: 0.18 },
  /* and down to the lake */ { at: [[56.7, -105.0, 1.35], [58.0, -106.6, 1.35]], level: 0.52, deep: 0.45, rim: 0.36 },
  { at: [[59.0, -110.6, 1.5]], level: 0.7, deep: 0.35, rim: 0.2 },
  { at: [[60.2, -108.2, 1.45], [60.7, -109.8, 0.8]], level: 0.16, deep: 0.4, rim: 0.16 },
  { at: [[60.4, -106.0, 0.5]], level: -0.06, deep: 0.25, rim: 0.14 },
  { at: [[62.8, -109.4, 1.4], [64.6, -108.4, 0.95], [63.6, -111.0, 1.0]], level: -0.32, deep: 0.3, rim: 0.22 },
];
/** Rock round it, in the mountain's beds. x, z, half its length, half its width, which way it lies, about how high (it ends where a bed ends). In the south the camera looks over it: low. */
export const WARM_ROCKS: [number, number, number, number, number, number][] = [
  /* the mountain runs out: beside the gate on both sides */ [48.8, -104.4, 1.9, 1.5, 0.3, 5.2],
  [50.2, -110.4, 4.2, 2.6, 0.5, 4.6],
  [55.2, -114.4, 3.4, 1.9, 0.2, 3],
  [47.6, -89.8, 1.7, 1.2, 0.2, 2.6],
  /* and joins the row of ledges in the south: down in steps from the mountain, before the pools (user, 2026-12-28) */ [48.4, -85.2, 3.0, 1.6, 0.6, 2.9],
  /* a row of ledges, low and uneven, with no gap in it: from the forest a step he does not get up (user, 2026-12-28) */ [52.2, -82.1, 2.9, 1.3, 0.45, 2.3],
  [56.2, -80.9, 3.2, 1.3, 0.16, 1.95],
  [61.4, -80.1, 2.8, 1.0, -0.12, 2.0],
  [67.2, -81.2, 3.6, 1.2, 0.1, 2.0],
  [71.4, -81.6, 1.7, 1.3, 0.5, 1.5],
  [74.4, -83.6, 2.9, 1.7, 0.75, 1.9],
  [77.0, -87.9, 2.1, 1.8, 1.0, 3.4],
  [78.8, -83.6, 1.9, 1.5, 0.2, 2.2],
  [77.4, -92.4, 2.2, 1.6, 1.7, 2.6],
  [80.6, -91.4, 3.2, 1.9, 1.4, 4.8],
  [82.0, -85.6, 2.8, 1.8, 1.7, 3.6],
  [82.4, -80.2, 2.9, 1.7, 1.45, 2.8],
  /* the shelter: a cove in the rock, open to the west only, with the warm stones in it */ [71.2, -93.3, 2.0, 0.9, 0.12, 1.2],
  [74.4, -96.0, 2.7, 1.9, 1.5, 4.4],
  [74.3, -101.2, 3.3, 2.7, 1.1, 6.6],
  [68.6, -103.5, 3.2, 1.35, 0.14, 2.0],
  [72.2, -97.6, 1.8, 0.7, 1.45, 0.5],
  /* behind it the rock goes on to the end of the lake */ [79.6, -98.0, 3.4, 2.0, 1.4, 5.2],
  [79.8, -104.4, 3.2, 2.1, 1.7, 4.6],
  /* out in the lake */ [66.4, -115.6, 3.4, 1.6, -0.1, 1.0],
  [77.0, -108.8, 3.5, 2.7, 0.8, 7.4],
  [74.6, -113.2, 1.9, 1.5, 0.2, 3.2],
  [79.6, -115.0, 3.8, 2.2, 1.4, 4.4],
  [78.0, -121.6, 3.6, 2.2, 0.9, 3.4],
  [61.4, -120.4, 1.7, 1.2, 0.4, 1.4],
];
