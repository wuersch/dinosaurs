import * as THREE from 'three';
import { smooth } from '../core/rng';
import { inside, seg } from './ground';
import { MOUNTAIN, OUTER, PAGE } from './lines';
/** Where the world ends without a thing that ends it, the drawing runs out (user, 2026-12-28): fewer plants, only their outlines, no colour, then bare paper. He slows down, and goes along it. Until the user has seen it: ?page opens the border, without it the old one holds. */
export const OPEN = /[?&]page\b/.test(location.search);
/** metres to the outer edge, negative inside */
export const outerDist = (x: number, z: number) => inside(x, z, OUTER.line);
const L = OUTER.line,
  span = (x: number, z: number, from: number, to: number) => {
    let d = 99;
    for (let i = from; i < to; i++) d = Math.min(d, seg(x, z, L[i]!, L[(i + 1) % L.length]!));
    return d;
  };
/** Metres to where the page ends, negative beyond it. Large where the land ends in something real: there nothing fades. */
export const pageDist = (x: number, z: number) => {
  const a = span(x, z, PAGE.from, PAGE.to);
  if (a > 40) return outerDist(x, z) < 0 ? 40 : -40;
  if (outerDist(x, z) < 0) return a + 14 * (1 - smooth(1, 11, inside(x, z, MOUNTAIN)));
  const b = Math.min(span(x, z, 0, PAGE.from), span(x, z, PAGE.to, L.length));
  /* past a corner it goes over into the side that stays */ return -a + 2 * a * smooth(0, 7, a - b) + 14 * (1 - smooth(1, 11, inside(x, z, MOUNTAIN)));
};
/** how much of what is planted there is left, 0..1 */
const left = (d: number) => smooth(-14, 5, d);
/** Takes out what the page has no room for any more. No trunk stands where he comes to a halt: there it would be the thing that stops him. */
export const stays = (d: number, dice: number, trunk: boolean) => d > 12 || (dice < left(d) * (trunk ? 0.8 : 1) && !(trunk && d < 3.2 && d > -1.6));
/** The same as a picture for the shaders, over the same ground as the colour: 0.5 at the end of the page, 16 m to each side of it */
export function pageMap(mid: { x: number; y: number }, size: number) {
  const N = OPEN ? 224 : 1,
    b = new Uint8Array(N * N).fill(255);
  if (OPEN)
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++)
        b[j * N + i] = Math.max(0, Math.min(255, (pageDist(mid.x + ((i + 0.5) / N - 0.5) * size, mid.y + ((j + 0.5) / N - 0.5) * size) / 32 + 0.5) * 255));
  const t = new THREE.DataTexture(b, N, N, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
