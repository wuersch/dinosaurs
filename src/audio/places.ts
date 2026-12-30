import { darkness } from '../core/clock';
import { smooth } from '../core/rng';
import type { P2 } from '../world/ground';
import { CORNER, FIRE, PITS } from '../game/layout';
import { CAMP, EMBERS, HOME, NORTH, SWAMP, VIEW } from '../world/lines';
import { PADS } from '../world/marsh';
import { FIRE as HALL_FIRE, darkAt, tunnelAt } from '../world/stone';
import type { Name } from './sounds';
type Hours = (clock: number) => number;
type Span = readonly [number, number];
/** Somebody who is heard now and then: once, then a long rest. */
export interface Singer {
  name: Name;
  /** how much he is in the mood at that hour, 0..1 */ when: Hours;
  /** seconds after one has come to where he lives, and between two calls */ first: Span;
  rest: Span;
  spots: readonly P2[];
}
/** How a place sounds. Places lie over each other where they meet, as the colours do. */
export interface Place {
  id: string;
  /** 1 in it .. 0 where nothing of it is left */ here(x: number, z: number): number;
  air: { name: Name; when: Hours }[];
  singers: Singer[];
}
const day: Hours = (t) => 1 - darkness(t),
  from = (p: P2, x: number, z: number) => Math.hypot(x - p.x, z - p.z),
  /** under the open sky, and not in the caves */ sky = (x: number, z: number) => (1 - darkAt(x, z)) * (1 - tunnelAt(x, z)),
  /** in the forest 1, less among the people, up at the rock and most of all on the warm ground */
  green = (x: number, z: number) => sky(x, z) * (1 - 0.5 * (1 - smooth(CAMP.r - 5, CAMP.r + 5, from(CAMP, x, z)))) * (1 - 0.4 * (1 - smooth(NORTH.z - 8, NORTH.z + 8, z))) * (1 - 0.6 * (1 - smooth(22, 34, from(VIEW, x, z))));
/** every open fire, and how big it is, 1 the great ones of the camp and the hall */ export const FIRES: readonly (P2 & { k: number })[] = [{ ...FIRE, k: 1 }, { ...HALL_FIRE, k: 1 }, ...PITS.map((p) => ({ ...p, k: 0.75 })), { ...CORNER.fire, k: 0.75 }, { ...EMBERS, k: 0.6 }];
export const PLACES: Place[] = [
  {
    id: 'jungle',
    here: green,
    air: [
      { name: 'jungle.day', when: day },
      { name: 'jungle.night', when: darkness },
    ],
    singers: [{ name: 'bird', when: day, first: [15, 45], rest: [50, 130], spots: [{ x: HOME.x - 14, z: HOME.z - 12 }, { x: HOME.x + 16, z: HOME.z - 14 }, { x: HOME.x + 4, z: HOME.z + 14 }, { x: SWAMP.x - 20, z: SWAMP.z - 12 }, { x: CAMP.x + 24, z: CAMP.z - 4 }] }],
  },
  {
    id: 'swamp',
    here: (x, z) => 1 - smooth(SWAMP.r - 5, SWAMP.r + 8, from(SWAMP, x, z)),
    air: [],
    singers: [{ name: 'frog', when: (t) => 0.45 + 0.55 * darkness(t), first: [4, 12], rest: [18, 55], spots: [...PADS, { x: SWAMP.x + 9, z: SWAMP.z + 7 }, { x: SWAMP.x - 6, z: SWAMP.z + 10 }] }],
  },
  {
    /* it lies behind the edge of the page, and is heard on the warm ground alone: it greets him there */ id: 'volcano',
    here: (x, z) => (1 - smooth(24, 38, from(VIEW, x, z))) * (0.35 + 0.65 * sky(x, z)),
    air: [],
    singers: [{ name: 'rumble', when: () => 1, first: [6, 14], rest: [100, 220], spots: [{ x: VIEW.x + 8, z: VIEW.z - 45 }] }],
  },
];
