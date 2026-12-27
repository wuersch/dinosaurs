import { smooth, lerp } from '../core/rng';
import { curve, inside, type P2 } from './ground';
import { HIGH } from './lines';
/** The camp's high ground, on trial: ?camp=wall or ?camp=steps shows it with one of two faces, without it the land is as it was. */
export type Face = 'wall' | 'steps';
export const FACE = (['wall', 'steps'] as const).find((f) => f === new URLSearchParams(location.search).get('camp'));
/** the foot of the face, a point every half metre */ export const FOOT: P2[] = curve(HIGH.face, 0.5);
const EDGE = [...FOOT, ...HIGH.rest];
/** metres to its edge, negative up on it */
export const highDist = (x: number, z: number) => inside(x, z, EDGE);
/** lift: how much of its height the land has there, 0..1. rim: how much is left of the old rim round the camp. side: as if the place lay above the face (0) or below it (1), wherever it is */
export function high(x: number, z: number, side?: 0 | 1) {
  const e = highDist(x, z),
    /* the ground drops inside the rock, where nobody sees it */ t = side ?? smooth(-1.9, -1.1, e);
  return {
    lift: lerp(1, (1 - smooth(0, HIGH.slope, e)) * (1 - smooth(HIGH.down[0]!, HIGH.down[1]!, x)), t),
    rim: lerp(1, 1 - smooth(-9, 1, x), t),
  };
}
