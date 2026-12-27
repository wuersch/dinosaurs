import { smooth, lerp } from '../core/rng';
import { curve, inside, noise2, type P2 } from './ground';
import { HIGH } from './lines';
/** The camp's high ground, on trial: ?camp=wall shows it, without that the land is as it was. */
export type Face = 'wall';
export const FACE = (['wall'] as const).find((f) => f === new URLSearchParams(location.search).get('camp'));
/** ?legs=off, for the check that compares everything but the heights with the game before: he does not tire uphill, and the strip before the face stays shut */
export const PLAIN = location.search.includes('legs=off');
/** the foot of the face, a point every half metre */ export const FOOT: P2[] = curve(HIGH.face, 0.5);
const EDGE = [...FOOT, ...HIGH.rest];
/** metres to its edge, negative up on it */
export const highDist = (x: number, z: number) => inside(x, z, EDGE);
/** lift: how much of its height the land has there, 0..1. rim: how much is left of the old rim round the camp. side: as if the place lay above the face (0) or below it (1), wherever it is */
export function high(x: number, z: number, side?: 0 | 1) {
  const e = highDist(x, z),
    /* the ground drops inside the rock, where nobody sees it */ t = side ?? smooth(-1.5, -0.9, e);
  return {
    /* 1 on top, 0 below the face and on the slopes */ on: 1 - (side ?? smooth(-1.5, -0.9, e)),
    lift: lerp(1, (1 - smooth(0, HIGH.slope, e)) * (1 - smooth(HIGH.down[0]!, HIGH.down[1]!, x)) * /* right at the rock it is trodden and washed out a little deeper */ (1 - 0.35 * smooth(-29, -30.6, z) * smooth(-10, -7.5, x) * (1 - smooth(0.8, 2.6, e))), t),
    rim: lerp(1, 1 - smooth(-9, 1, x), t),
  };
}
/** soil at the foot of the face, 0..1, with an edge that wanders */
export const earthAt = (x: number, z: number) => (FACE ? HIGH.earth.reduce((m, [a, b, r]) => Math.max(m, 1 - smooth(r * 0.6, r, Math.hypot(x - a, z - b) + 1.6 * (noise2(x * 0.6, z * 0.6) - 0.5))), 0) : 0);
/* it begins where the overgrown slope ends */ const VERGE = [...FOOT.slice(15), ...HIGH.verge];
/** metres to the strip between the face and the road, negative on it: he can walk right up to the rock */
export const vergeEdge = (x: number, z: number) => (FACE && !PLAIN ? inside(x, z, VERGE) : 99);
