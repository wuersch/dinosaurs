import type { P2 } from '../world/ground';
import type { Name } from './sounds';
type Hours = (clock: number) => number;
type Span = readonly [number, number];
/** Somebody who sings now and then: a few phrases from one spot, then a long rest, then perhaps from another. */
export interface Singer {
  name: Name;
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
/* the places are filled when the recordings are chosen */ export const PLACES: Place[] = [];
