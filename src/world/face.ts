import { clamp, lerp, smooth } from '../core/rng';
import type { Obstacle } from '../hero/hero';
import { noise2, seg } from './ground';
import { FOOT, highDist } from './high';
import { noise3, type Body } from './rock';
import type { Item } from './sow';
import { land } from './terrain';
/** The face of the camp's high ground, as a solid: the mountain's beds, counted from the top down, so that a hard one always ends it. Made ahead: node tools/rock.mjs --of=wall */
const S = FOOT.reduce<number[]>((a, p, i) => (i ? [...a, a[i - 1]! + Math.hypot(p.x - FOOT[i - 1]!.x, p.z - FOOT[i - 1]!.z)] : [0]), []);
/** s: metres along its foot, e: metres out from it, negative inside */
const along = (x: number, z: number) => {
  let d = 99,
    s = 0;
  for (let i = 1; i < FOOT.length; i++) {
    const a = FOOT[i - 1]!,
      b = FOOT[i]!,
      q = seg(x, z, a, b);
    if (q < d) {
      d = q;
      s = S[i - 1]! + clamp(((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / (S[i]! - S[i - 1]!) ** 2) * (S[i]! - S[i - 1]!);
    }
  }
  return { s, e: highDist(x, z) < 0 ? -d : d };
};
/** Its beds from the top down: thickness, how far each stands out, and which bed of the mountain it is painted as. Two thin soft ones lie back between three hard ones. */
const BEDS = [
    [1.25, 0.3, 5],
    [0.32, -0.3, 4],
    [1.15, 0.15, 3],
    [0.3, -0.3, 1],
    [9, 0.35, 0],
  ] as const,
  /** the few cracks: how far along it, from which depth to which, how it leans */ CRACKS = [
    [0.13, -1, 1.4, 0.1],
    [0.3, -1, 9, -0.12],
    [0.45, 1.3, 9, 0.15],
    [0.62, -1, 2.9, 0.1],
    [0.8, -1, 1.4, -0.15],
  ] as const,
  L = S.at(-1)!;
/** which bed lies u metres under the top there, and how far in it: they sag and rise slowly along the ridge */
const layer = (s: number, u: number) => {
  let v = u + smooth(0, 1.2, u) * (1.3 * (noise2(s * 0.075, 7.7) - 0.5) + 0.35 * (noise2(s * 0.3, 1.2) - 0.5)),
    i = 0;
  while (i < BEDS.length - 1 && v > BEDS[i]![0]) v -= BEDS[i++]![0];
  return { i, v: Math.max(0, v) };
};
/** how far the front stands out */
const front = (s: number, u: number) => {
  const { i, v } = layer(s, u),
    [t, o] = BEDS[i]!,
    /* how far back the soft beds lie: in places nearly as far out as the others, there two beds are one */ back = lerp(-0.35, 0.2, smooth(0.5, 0.7, noise2(s * 0.14 + 4.7, 2.1))),
    /* each hard bed comes forward and goes back along a line of its own */ own = Math.max(back + 0.12, o + 1.3 * (smooth(0.25, 0.75, noise2(s * 0.12 + i * 9.1, i * 3.3)) - 0.5) + 0.3 * (noise2(s * 0.45 + i * 5.3, i) - 0.5)),
    /* a hard bed is rounded above and below */ k = o > 0 ? smooth(0, 1, Math.sqrt(clamp(Math.min(i ? v : 9, t - v) / 0.42))) : 0;
  let d = lerp(back, own, k);
  for (const [at, from, to, tilt] of CRACKS)
    if (u > from && u < to) d -= 0.6 * (1 - smooth(0.05, 0.3, Math.abs(s - at * L - tilt * u - 0.25 * (noise2(u * 0.9, at * 50) - 0.5))));
  return clamp(d, -0.8, 1.3);
};
/** the place s metres along the foot and e out from it */
const place = (s: number, e: number) => {
  const i = Math.max(1, S.findIndex((v) => v > s)),
    p = FOOT[i]!,
    q = FOOT[i - 1]!,
    l = Math.hypot(p.x - q.x, p.z - q.z),
    t = (s - S[i - 1]!) / l;
  return { x: lerp(q.x, p.x, t) - ((p.z - q.z) / l) * e, z: lerp(q.z, p.z, t) + ((p.x - q.x) / l) * e };
};
export const face = (): Body => {
  const memo = new Map<number, { s: number; e: number; top: number; tall: number }>(),
    /* the same columns are asked for again and again */ column = (x: number, z: number) => {
      const k = Math.round((x + 40) * 1000) * 200000 + Math.round((z + 100) * 1000);
      let c = memo.get(k);
      if (!c) {
        const a = along(x, z),
          edge = place(a.s, -2),
          /* its top follows the land a little behind the edge, so that the rim runs smoothly */ top = land(edge.x, edge.z, 0) + 0.2 + 0.55 * (noise2(a.s * 0.13, 2.9) - 0.5);
        c = { ...a, top, tall: top - land(x, z, 1) };
        if (memo.size > 400000) memo.clear();
        memo.set(k, c);
      }
      return c;
    },
    both = (a: number, b: number, r: number) => Math.hypot(Math.max(a + r, 0), Math.max(b + r, 0)) + Math.min(Math.max(a + r, b + r), 0) - r,
    f = (x: number, y: number, z: number) => {
      const { s, e, top, tall } = column(x, z);
      if (Math.abs(e) > 5) return Math.abs(e) - 2;
      const u = top - y,
        /* low beside the gate, where it grows out of the ground */ k = smooth(0.15, 1.5, tall),
        out = front(s, u) * k + 0.07 * (noise3(x * 1.1, y * 1.1, z * 1.1) - 0.5),
        /* behind its rim it goes under the grass */ lid = -u + 0.55 * smooth(-1.5 - 0.5 * noise2(s * 0.2, 8.8), -2.9, e) + 0.35 * (1 - k);
      return Math.max(both(e - out, lid, 0.3), -(e + 3.1));
    };
  return {
    f,
    near: () => null,
    cell: 0.11,
    low: [-12, -0.6, -87],
    size: [18.5, 7.5, 58.5],
    /* what has rock right over it, seen straight from below: there, and nowhere else, it is dark */ deep: (x, y, z) => {
      const e = 0.1,
        a = f(x + e, y, z) - f(x - e, y, z),
        c = f(x, y, z + e) - f(x, y, z - e),
        l = Math.hypot(a, c) || 1;
      let m = 9;
      for (let h = 0.12; h < 0.8; h += 0.08) m = Math.min(m, f(x + (a / l) * 0.07, y + h, z + (c / l) * 0.07) + 0.12 * h);
      return clamp(0.5 - m / 0.3);
    },
    /* how far behind its rim: there the grass begins, not in one line */ hot: (x, y, z) => {
      const { s, e, top } = column(x, z);
      return top - y > 0.45 ? 0 : clamp((front(s, 0.3) - e - 1.1 * noise2(x * 1.1, z * 1.1) - 0.2) / 2.5);
    },
    bed: (x, y, z) => {
      const { s, top } = column(x, z),
        { i, v } = layer(s, top - y);
      return BEDS[i]![2] + 0.99 * (1 - clamp(v / Math.min(2, BEDS[i]![0])));
    },
  };
};
/** what stops him: a row of bodies along its foot */
export const faceBodies = (): Obstacle[] => FOOT.flatMap((_, i) => (i % 2 || S[i]! < 3 ? [] : [{ ...place(S[i]!, -0.55), r: 0.95, big: true, push: false }]));
/** Nothing grows out of the rock: whether it stands in the face, or on it */
export const inFace = (i: Pick<Item, 'x' | 'z'>, room: number) => {
  const { s, e } = along(i.x, i.z);
  return s > 0.5 && e > -2.3 - room && e < 1 + room;
};
/** how far something stands out from the foot, negative in or behind it */
export const before = (x: number, z: number) => along(x, z).e;
