import { CAMP, GLADE } from '../world/terrain';
import { EGG, MOOR, at as bog } from '../world/marsh';
import { TOY } from '../world/stone';
/** Where everything stands. Data only: the gray room and the painted camp are built from the same numbers. Camp positions are relative to its fire; +z is towards the viewer. */
const C = (x: number, z: number) => ({ x: CAMP.x + x, z: CAMP.z + z });
export interface Spot {
  x: number;
  z: number;
}
export interface Cover extends Spot {
  r: number;
  h: number;
}
/** A rock with a cave in it: mouth and hole are headings from +z. The people use the mouth; the hole is a window with a broad sill, where things are put to cool. */
export interface Cave extends Spot {
  r: number;
  h: number;
  mouth: number;
  hole: number;
  id: number;
}
export const FIRE = C(0, 0),
  PITS = [C(6.6, -4.2), C(-6.8, -6.6)],
  DRUM = C(0.2, -2.7),
  POST = C(1.5, -3.1),
  NEST = { x: 0, z: 0.5 },
  FRUIT = { x: -7.4, z: -6.0 },
  /** the old woman, out in the west where it is quiet */ GRAN = { x: GLADE.x - 1.5, z: GLADE.z - 1.9 };
export const CAVES: Cave[] = [
  { id: 1, ...C(-1.5, -11.2), r: 3.4, h: 4.2, mouth: 0, hole: 1.25 },
  { id: 2, ...C(-10.4, -3.4), r: 2.4, h: 3.0, mouth: Math.PI / 2, hole: -0.65 },
  { id: 3, ...C(10.2, -5.8), r: 2.4, h: 3.0, mouth: -Math.PI / 2, hole: Math.PI / 2 },
];
/** a spot at the window of a cave: so far out from its rock, so far to the side */
export const atWindow = (id: number, out: number, side = 0) => {
  const c = CAVES[id - 1]!,
    s = Math.sin(c.hole),
    k = Math.cos(c.hole);
  return { x: c.x + s * (c.r + out) + k * side, z: c.z + k * (c.r + out) - s * side };
};
/** height of the sill */
export const SILL = 1.72;
/** Big soft plants. Inside one, his body is out of sight; his neck is his own problem. */
export const COVERS: Cover[] = [
  [11.2, 4.6],
  [6.2, 9.6],
  [-2.6, 9.4],
  [-15.2, 4.0],
  [-10.2, 7.8],
  [5.2, -10.6],
  [12.6, -10.0],
  [-6.4, -10.6],
  [4.6, 3.9],
  /* well away from the rocks beside the gate, or it looks like a second way in */ [4.4, 19.6],
].map(([x, z]) => ({ ...C(x!, z!), r: 2.2, h: 2.35 }));
export const FORAGER = { x: -9.4, z: -11.0 },
  FORAGER_YAW = Math.atan2(-0.505, -0.863);
/** where they stood when the jungle was sown: what grows round them stays as it was */ export const COVERS_ONCE = [
  ...COVERS,
  { x: -5.0, z: -10.4, r: 2.0 },
  { x: -17.2, z: -21.4, r: 2.0 },
];
/* beside the way, not in it; from the first it is not far to a man at his lunch */ COVERS.push(
  { x: -2.1, z: -11.2, r: 2.0, h: 2.3 },
  { x: -17.2, z: -21.4, r: 2.0, h: 2.3 },
);
/** Ridges of boulders: from, to. The body stays out, the neck does not. */
export const RIDGES: [Spot, Spot][] = [
  [C(-6.0, 13.0), C(1.5, 14.4)],
  [C(1.5, 14.4), C(6.0, 13.6)],
  [C(-10.0, 11.2), C(-7.4, 12.5)],
  [C(14.4, 1.6), C(15.0, -4.6)],
  [C(14.0, 7.4), C(14.4, 4.0)],
];
export type FoodKind = 'fruit' | 'melon' | 'corn' | 'bread' | 'berries' | 'gourd' | 'fish';
export type LootKind = FoodKind | 'stone' | 'hat' | 'drum' | 'frog' | 'glowcap';
export interface LootSpot extends Spot {
  id: string;
  kind: LootKind;
  /** height above the ground */ y: number;
  /** only through the hole of that cave */ cave?: number;
  /** where a caveman would look for it */ camp: boolean;
}
export const LOOT: LootSpot[] = [
  { id: 'fruit', kind: 'fruit', ...FRUIT, y: 5.0, camp: false },
  { id: 'fruit2', kind: 'fruit', x: GLADE.x + 4.2, z: GLADE.z - 4.4, y: 4.9, camp: false },
  { id: 'lunch', kind: 'melon', x: FORAGER.x + 0.95, z: FORAGER.z + 0.55, y: 0.24, camp: false },
  { id: 'corn', kind: 'corn', ...C(7.6, 2.0), y: 2.15, camp: true },
  { id: 'slab', kind: 'gourd', ...C(-5.4, 4.4), y: 1.0, camp: true },
  { id: 'berries', kind: 'berries', ...C(-9.4, 10.2), y: 0.3, camp: true },
  { id: 'melon', kind: 'melon', ...C(4.0, -6.6), y: 0.3, camp: true },
  { id: 'gourd', kind: 'gourd', ...C(9.4, -5.3), y: 2.95, camp: true },
  { id: 'sill', kind: 'berries', ...atWindow(1, 0.55), y: SILL + 0.2, cave: 1, camp: true },
  /* the only bread there is; somebody at the caves has dreamt of it for days */ {
    id: 'loaf',
    kind: 'bread',
    ...atWindow(2, 1.75, -0.7),
    y: SILL + 0.12,
    cave: 2,
    camp: true,
  },
  /* under the mother until her children are back, then in front of her */ {
    id: 'stone',
    kind: 'stone',
    ...EGG,
    y: 0.26,
    camp: false,
  },
  { id: 'drum', kind: 'drum', ...DRUM, y: 0.0, camp: true },
  { id: 'fish', kind: 'fish', x: MOOR.x + 0.9, z: MOOR.z + 1.4, y: 0.72, camp: false },
  { id: 'fish2', kind: 'fish', ...bog(12.6, 2.4), y: 0.3, camp: false },
  { id: 'frog1', kind: 'frog', ...bog(-13.6, 3.6), y: 0.16, camp: false },
  /* the one at home: he is what the guard is fond of */ { id: 'frog3', kind: 'frog', x: 7.3, z: -1.3, y: 0.05, camp: false },
  { id: 'frog2', kind: 'frog', ...bog(4.4, -9.8), y: 0.16, camp: false },
  /* the kitten's toy */ {
    id: 'glow',
    kind: 'glowcap',
    ...TOY,
    y: 0.04,
    camp: false,
  },
];
export const PRICE = 2;
/** the rim of the hollow: [heading in degrees, distance, size] */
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
/** solid camp furniture: [prop, x, z, yaw, height that hides, radius] */
const F = (
  s: string,
  x: number,
  z: number,
  yaw: number,
  h: number,
  r: number,
): [string, number, number, number, number, number] => {
  const q = C(x, z);
  return [s, q.x, q.z, yaw, h, r];
};
export const FURNITURE = [
  F('rack', 7.6, 2.0, 0.3, 0, 0.5),
  F('slab', -5.4, 4.4, 0.2, 0, 0.75),
  F('fire', 0, 0, 0, 0, 0.8),
  /* the post the drum is tied to is a thing of its own */ F('', 1.5, -3.1, 0, 0, 0.22),
  F('pit', 6.6, -4.2, 1, 0, 0.6),
  F('pit', -6.8, -6.6, 2, 0, 0.6),
  F('boulder', 6.7, 13.5, -0.5, 2.7, 0.9),
  F('boulder', 12.4, 9.4, 0.4, 1.7, 0.8),
  F('bones', -13.8, -8.6, 0.8, 0, 1.0),
  F('stool', -2.4, 1.6, 0.5, 0, 0.35),
  F('stool', 2.4, 1.9, 1.2, 0, 0.35),
  /* one way in, as wide as one man: gateposts, and rocks in every gap beside them */ F('boulder', 7.5, 12.9, 1.1, 2.5, 0.8),
  F('boulder', 11.6, 9.95, 2.0, 1.7, 0.8),
  F('boulder', 13.3, 8.4, 0.2, 1.7, 0.8),
  F('boulder', 14.4, 2.8, 1.4, 1.7, 0.8),
  F('boulder', 1.6, 15.6, 0.7, 1.7, 0.8),
  F('boulder', 1.5, 17.0, 2.6, 1.7, 0.8),
];
/** where the guard stands, and how much of the way he fills */
/** once the guard has heard him the frog lives here, in the bushes to the side of the gate, and the guard with him */ export const FROG_SEAT =
  {
    x: -4.9,
    z: -20.4,
  };
export const GATE = { ...C(9.55, 11.4), r: 1.5, yaw: 0.53 };
export type Act =
  'stand' | 'drum' | 'stir' | 'sweep' | 'sit' | 'pick' | 'warm' | 'sleep' | 'look' | 'eat' | 'nap' | 'wash' | 'play';
export interface Stop extends Spot {
  act: Act;
  t: number;
  yaw?: number;
}
const at = (x: number, z: number, act: Act, t: number, yaw?: number): Stop => ({
  ...C(x, z),
  act,
  t,
  ...(yaw === undefined ? {} : { yaw }),
});
export interface Person {
  id: string;
  kind: 'chief' | 'cook' | 'sweeper' | 'guard' | 'forager' | 'kid' | 'granny' | 'girl' | 'fisher' | 'painter' | 'hungry';
  /** stands that much above the ground */ lift?: number;
  size: number;
  hair: string;
  beard?: string;
  hairC: [number, number, number];
  hideC: [number, number, number];
  tool?: 'club' | 'broom' | 'spear' | 'ladle' | 'torch' | 'peel';
  day: Stop[];
  night: Stop[];
}
const N = Math.PI,
  E = Math.PI / 2,
  W = -Math.PI / 2;
/** A day in the camp. To add a person, add an entry. */
export const PEOPLE: Person[] = [
  {
    id: 'chief',
    kind: 'chief',
    size: 1.22,
    hair: 'HairSides',
    beard: 'BeardLong',
    hairC: [0.8, 0.79, 0.76],
    hideC: [0.74, 0.4, 0.28],
    /* day and night, and he does not tire */ day: [at(0.2, -3.7, 'drum', 9999, 0)],
    night: [at(0.2, -3.7, 'drum', 9999, 0)],
  },
  {
    id: 'cook',
    kind: 'cook',
    size: 1.0,
    hair: 'HairKnot',
    beard: 'BeardShort',
    hairC: [0.34, 0.24, 0.2],
    hideC: [0.86, 0.7, 0.42],
    tool: 'ladle',
    day: [
      at(-1.4, 0.3, 'stir', 14, E),
      at(6.6, 1.4, 'pick', 6, E),
      at(-4.4, 5.3, 'stand', 5, N),
      at(-1.4, 0.3, 'stir', 12, E),
      at(3.8, -5.4, 'pick', 6, N),
    ],
    night: [at(-2.7, 0.6, 'sleep', 999, E)],
  },
  {
    id: 'sweeper',
    kind: 'sweeper',
    size: 0.94,
    hair: 'HairSides',
    hairC: [0.55, 0.36, 0.22],
    hideC: [0.58, 0.64, 0.42],
    tool: 'broom',
    day: [
      at(6.5, 6.5, 'sweep', 8, 0),
      at(1.0, 7.0, 'sweep', 8, W),
      at(-6.5, 7.2, 'sweep', 7, W),
      at(-6.6, 0.2, 'sweep', 7, N),
      at(-4.8, -5.8, 'sweep', 7, E),
      at(5.2, -3.0, 'sweep', 7, E),
    ],
    night: [at(2.8, 1.0, 'sleep', 999, W)],
  },
  {
    id: 'guard',
    kind: 'guard',
    size: 1.08,
    hair: 'HairLong',
    beard: 'BeardShort',
    hairC: [0.22, 0.18, 0.17],
    hideC: [0.7, 0.56, 0.44],
    tool: 'spear',
    /* nobody gets past him; but he is fond of frogs */ day: [{ x: GATE.x, z: GATE.z, act: 'look', t: 9999, yaw: GATE.yaw }],
    night: [{ x: GATE.x, z: GATE.z, act: 'look', t: 9999, yaw: GATE.yaw }],
  },
  {
    id: 'forager',
    kind: 'forager',
    size: 0.98,
    hair: 'HairMop',
    beard: 'BeardLong',
    hairC: [0.72, 0.42, 0.22],
    hideC: [0.5, 0.58, 0.62],
    day: [{ ...FORAGER, act: 'sit', t: 9999, yaw: FORAGER_YAW }],
    night: [at(-3.2, 2.9, 'sleep', 999, 0.6)],
  },
  {
    id: 'kid',
    kind: 'kid',
    size: 0.66,
    hair: 'HairMop',
    hairC: [0.88, 0.7, 0.36],
    hideC: [0.82, 0.52, 0.34],
    day: [at(3.0, 5.2, 'play', 8, 0), at(-3.6, 6.8, 'play', 7, E), at(-7.0, -1.4, 'play', 6, N), at(5.8, -1.0, 'play', 7, W)],
    night: [at(-4.2, 1.4, 'sleep', 999, 0)],
  },
  // in her kitchen, a baker's shovel in her hand and very proud of her bread; yaw is where the window is
  {
    id: 'girl',
    kind: 'girl',
    size: 0.9,
    lift: 1.0,
    hair: 'HairLong',
    hairC: [0.8, 0.4, 0.2],
    hideC: [0.42, 0.58, 0.56],
    tool: 'peel',
    day: [{ ...atWindow(2, 0.8, 0.3), act: 'stir', t: 9999, yaw: -0.65 }],
    night: [{ ...atWindow(2, 0.8, 0.3), act: 'stir', t: 9999, yaw: -0.65 }],
  },
  {
    id: 'granny',
    kind: 'granny',
    size: 0.86,
    hair: 'HairKnot',
    hairC: [0.9, 0.89, 0.86],
    hideC: [0.46, 0.56, 0.54],
    day: [{ x: GRAN.x + 0.7, z: GRAN.z - 0.7, act: 'sit', t: 9999, yaw: 0.05 }],
    night: [{ x: GRAN.x + 0.7, z: GRAN.z - 0.7, act: 'sit', t: 9999, yaw: 0.05 }],
  },
];
/** the rug in front of her */
export const RUG = { x: GRAN.x - 0.5, z: GRAN.z + 0.7 };
/** round her fire, a half ring that is open towards whoever comes */
export const CORNER = {
  fire: { x: GRAN.x + 2.1, z: GRAN.z + 0.7 },
  stand: { x: GRAN.x - 2.8, z: GRAN.z - 0.5 },
  tent: { x: GRAN.x + 1.5, z: GRAN.z - 3.7 },
  frame: { x: GRAN.x + 4.9, z: GRAN.z - 3.0 },
  bench: { x: GRAN.x + 5.0, z: GRAN.z - 0.7 },
  wood: { x: GRAN.x + 3.5, z: GRAN.z - 1.9 },
};
export const PEEK = C(-15.4, 1.4),
  /** her stove */ STOVE = atWindow(2, 0.65, -0.55);
/** "Keep out", four times over, by the way into the camp. h = where the post is hit; side = where the man with the club stands */
export const SIGNS = [
  /* on open ground to the right of the way to the gate, all four seen at once from where he lands */ {
    x: -9.5,
    z: -23.5,
    yaw: 0.25,
    lean: 0.03,
    h: 0.95,
    side: 1,
  },
  { x: -8.7, z: -25.1, yaw: 0.0, lean: -0.05, h: 1.75, side: 1 },
  { x: -7.5, z: -23.2, yaw: -0.15, lean: 0.1, h: 1.3, side: 1 },
  { x: -6.5, z: -24.8, yaw: -0.2, lean: -0.03, h: 2.4, side: 1 },
];
