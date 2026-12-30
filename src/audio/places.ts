import { smooth } from '../core/rng';
import { darkness } from '../core/clock';
import type { P2 } from '../world/ground';
import { CLEARING, HOME, POND } from '../world/lines';
import { homeOut } from '../world/terrain';
import type { Name } from './sounds';
type Hours = (clock: number) => number;
type Span = readonly [number, number];
/** Somebody who sings now and then: a few phrases from one spot, then a long rest, then perhaps from another. */
export interface Singer {
  name: Name;
  /** which animal, it always has the same voice */ who: number;
  /** how much he is in the mood at that hour, 0..1 */ when: Hours;
  /** phrases one after the other, the pause between them and the rest after them, seconds */ bout: Span;
  gap: Span;
  rest: Span;
  spots: readonly P2[];
  /** he falls silent when heavy steps come so near, metres; those who sneak do not disturb him */ shy?: number;
  /** flies past, metres a second */ flies?: number;
}
/** How a place sounds. Places lie over each other where they meet, as the colours do. */
export interface Place {
  id: string;
  /** 1 in it .. 0 where nothing of it is left */ here(x: number, z: number): number;
  air: { name: Name; when: Hours }[];
  singers: Singer[];
}
const between = (a: number, b: number, c: number, d: number): Hours => (t) => smooth(a, b, t) * (1 - smooth(c, d, t)),
  night: Hours = darkness,
  day: Hours = (t) => 1 - darkness(t),
  /** a place round the nest: which way (0 east, a quarter south), and how many times as far as the edge of the clearing */ at = (turn: number, far: number): P2 => ({
    x: HOME.x + Math.cos(turn * 2 * Math.PI) * CLEARING.w * far,
    z: HOME.z + Math.sin(turn * 2 * Math.PI) * CLEARING.d * far,
  });
export const PLACES: Place[] = [
  {
    id: 'nest',
    here: (x, z) => 1 - smooth(4, 20, homeOut(x, z)),
    air: [
      { name: 'air.breeze', when: (t) => 1 - 0.25 * night(t) },
      /* at night the wind lies down */ { name: 'air.leaves', when: (t) => 1 - 0.55 * night(t) },
    ],
    singers: [
      { name: 'bird.tit', who: 1, when: (t) => day(t) * (1 - 0.6 * between(11.5, 13, 15, 16.5)(t)), bout: [1, 3], gap: [1.4, 3], rest: [16, 42], spots: [at(0.6, 1.8), at(0.82, 2.2), at(0.9, 1.7)], shy: 5 },
      /* one answers from further off */ { name: 'bird.tit', who: 2, when: (t) => 0.7 * day(t), bout: [1, 2], gap: [2, 4], rest: [28, 75], spots: [at(0.45, 3), at(0.12, 2.8)], shy: 5 },
      { name: 'bird.chirp', who: 1, when: between(5.6, 6.6, 18, 18.9), bout: [1, 4], gap: [0.7, 2.6], rest: [8, 26], spots: [at(0.55, 0.9), at(0.7, 0.95), at(0.35, 0.95)], shy: 4 },
      { name: 'bird.chirp', who: 2, when: between(5.8, 7, 17.8, 18.7), bout: [1, 3], gap: [0.8, 3], rest: [12, 34], spots: [at(0.95, 1.1), at(0.2, 1.1)], shy: 4 },
      { name: 'bird.evening', who: 1, when: (t) => between(17.2, 18.4, 20, 20.8)(t) + 0.7 * between(4.7, 5.3, 6.6, 7.8)(t), bout: [2, 5], gap: [2.2, 5], rest: [9, 24], spots: [at(0.78, 2.6), at(0.66, 2.4)], shy: 5 },
      { name: 'bee', who: 1, when: between(9, 10.5, 17, 18.3), bout: [1, 1], gap: [1, 1], rest: [50, 130], spots: [at(0.4, 0.9), at(0.05, 1), at(0.75, 0.8)], flies: 1.7 },
      { name: 'plip', who: 1, when: () => 0.8, bout: [1, 3], gap: [0.8, 5], rest: [18, 60], spots: [POND] },
      ...[at(0.44, 0.95), at(0.12, 1), at(0.97, 1.1), at(0.7, 1.1)].map(
        (spot, i): Singer => ({ name: 'cricket', who: i + 1, when: (t) => smooth(18.7 + 0.3 * i, 20.4 + 0.3 * i, t) + 1 - smooth(3.9 + 0.2 * i, 5.2, t), bout: [1, 3], gap: [0.9, 3], rest: [6 + 3 * i, 20 + 7 * i], spots: [spot], shy: 4.5 }),
      ),
      { name: 'owl', who: 1, when: (t) => smooth(20.8, 21.8, t) + 1 - smooth(3.6, 4.6, t), bout: [1, 2], gap: [7, 13], rest: [45, 120], spots: [at(0.5, 3.6), at(0.64, 4)] },
    ],
  },
];
