import { clamp, lerp, smooth } from '../core/rng';
import { noise2, seg, type Obstacle } from './ground';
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
const dice = (a: number, b: number) => {
  const v = Math.sin(a * 91.7 + b * 47.3 + 5.1) * 43758.5453;
  return v - Math.floor(v);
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
    [0.15, -1, 3, 0.1],
    [0.29, -1, 9, -0.16],
    [0.5, -1, 9, 0.2],
    [0.64, 1.2, 9, 0.15],
    [0.83, -1, 3, -0.2],
  ] as const,
  /** where the wall juts out, or (the last) goes back: how far along, half its width, how far, and how deep under the top it begins */ JUTS = [
    [0.21, 2.1, 1.2, 1.1],
    [0.43, 3.4, 1.9, 0],
    [0.73, 2.5, 1.6, 1.3],
    [0.57, 2.6, -0.5, -9],
  ] as const,
  /** where the top bed lies back and leaves a ledge: how far along, half its width */ LEDGES = [
    [0.33, 2.4],
    [0.88, 2.2],
  ] as const,
  L = S.at(-1)!,
  /** every bed is broken into blocks of uneven length: where each ends */ ENDS = BEDS.map((_, i) => {
    const o = [0];
    while (o.at(-1)! < L) o.push(o.at(-1)! + 2.2 + 5.2 * dice(i * 7 + o.length, 61) ** 1.4);
    return o;
  });
/** something every block of a bed has of its own, 0..1, going over quickly from one to the next */
const own = (i: number, s: number, what: number) => {
  const e = ENDS[i]!,
    n = Math.max(1, e.findIndex((q) => q > s));
  return lerp(lerp(dice(i * 50 + n - 1, what), dice(i * 50 + n, what), smooth(-0.16, 0.16, s - e[n - 1]!)), dice(i * 50 + n + 1, what), smooth(-0.16, 0.16, s - e[n]!));
};
/** how far the wall juts out there */
const jut = (s: number, u: number) =>
  JUTS.reduce((m, [at, half, out, from]) => m + out * (1 - smooth(0.72, 1.12, (Math.abs(s - at * L) + 0.5 * (noise2(s * 0.4, u * 0.5 + at * 30) - 0.5)) / half)) * smooth(from - 0.08, from + 0.08, u), 0);
/** which bed lies u metres under the top there, and how far in it: they sag and rise slowly along the ridge */
const layer = (s: number, u: number) => {
  let v = u + smooth(0, 1.2, u) * (1.3 * (noise2(s * 0.075, 7.7) - 0.5) + 0.35 * (noise2(s * 0.3, 1.2) - 0.5)),
    i = 0;
  while (i < BEDS.length - 1 && v > BEDS[i]![0]) v -= BEDS[i++]![0];
  return { i, v: Math.max(0, v) };
};
/** how far the front stands out */
const front = (s0: number, u: number) => {
  /* joints do not run straight down */ const s = s0 + 0.18 * u + 0.35 * (noise2(u * 0.7, s0 * 0.2) - 0.5),
    { i, v } = layer(s, u),
    [t, o] = BEDS[i]!,
    /* how far back the soft beds lie: in places nearly as far out as the others, there two beds are one */ back = lerp(-0.5, 0.05, smooth(0.58, 0.72, noise2(s * 0.14 + 4.7, 2.1))),
    ledge = i ? 0 : LEDGES.reduce((m, [at, half]) => Math.max(m, 1 - smooth(0.85, 1.05, Math.abs(s - at * L) / half)), 0),
    out = Math.max(back + 0.1, o + 1.15 * (own(i, s, 81) - 0.5) + 0.7 * (noise2(s * 0.12 + i * 9.1, i * 3.3) - 0.5)) - 1.3 * ledge,
    /* a hard bed has an edge above and below, only a little worn */ k = o > 0 ? Math.sqrt(clamp(Math.min(i ? v : 9, t - v) / 0.16)) : 0;
  let d = lerp(Math.min(back, out), out, k) + jut(s, u);
  for (const [at, from, to, tilt] of CRACKS)
    if (u > from && u < to) d -= 1.3 * (1 - smooth(0.06, 0.34, Math.abs(s0 - at * L - tilt * u - 0.5 * (noise2(u * 0.9, at * 50) - 0.5))));
  return clamp(d, -0.85, 3.2);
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
/** Slabs that lie on the rim, unevenly, one or two on each other: how far along, how far in, half its length, half its depth, its thickness, how it is turned, how it leans, what it lies on */
const SLABS = (
  [
    [0.4, -0.2, 3.1, 1.5, 0.8, -0.08, -0.03, 0],
    [0.425, -0.7, 1.9, 1.15, 0.62, 0.22, 0.05, 0.75],
    [0.6, -0.6, 2.2, 1.1, 0.6, 0.1, 0.04, 0],
    [0.745, -0.3, 2.9, 1.5, 0.9, 0.1, 0.03, 0],
    [0.77, -0.8, 1.6, 1.1, 0.55, -0.25, -0.06, 0.85],
  ] as const
).map(([at, e, a, b, h, turn, lean, on]) => {
  const p = place(at * L, e + 0.6 * jut(at * L, 1)),
    q = place(at * L + 0.5, e + 0.6 * jut(at * L, 1)),
    w = Math.atan2(q.z - p.z, q.x - p.x) + turn,
    i = place(at * L, -2);
  return { ...p, y: land(i.x, i.z, 0) + 0.12 + on + h / 2, a, b, h: h / 2, c: Math.cos(w), s: Math.sin(w), lean, id: at * 90 };
});
/** metres to the nearest of them */
const slab = (x: number, y: number, z: number) => {
  let d = 9;
  for (const m of SLABS) {
    const dx = x - m.x,
      dz = z - m.z;
    if (Math.abs(dx) > m.a + 2 || Math.abs(dz) > m.a + 2) continue;
    const a = dx * m.c + dz * m.s,
      b = dz * m.c - dx * m.s,
      h = y - m.y - m.lean * a,
      r = 0.1,
      /* broken, not cut: its outline is uneven, and one corner is off */ q = [
        Math.abs(a) - m.a + 0.9 * (noise2(b * 1.1 + m.id, 1.5) - 0.15),
        Math.abs(b) - m.b + 0.9 * (noise2(a * 0.7 + m.id, 4.5) - 0.2),
        Math.abs(h) - m.h + 0.3 * (noise2(a * 0.45, b * 0.6 + m.id) - 0.5),
      ].map((k) => k + r) as [number, number, number],
      off = (a * Math.sign(Math.sin(m.id)) + b * 0.9 - (m.a + m.b) * 0.72) * 0.74;
    d = Math.min(d, Math.max(Math.hypot(...(q.map((k) => Math.max(k, 0)) as [number, number, number])) + Math.min(Math.max(...q), 0) - r, off));
  }
  return d;
};
export const face = (): Body => {
  const memo = new Map<number, { s: number; e: number; top: number; tall: number }>(),
    /* the same columns are asked for again and again */ column = (x: number, z: number) => {
      const k = Math.round((x + 40) * 1000) * 200000 + Math.round((z + 100) * 1000);
      let c = memo.get(k);
      if (!c) {
        const a = along(x, z),
          edge = place(a.s, -2),
          /* its top follows the land a little behind the edge, so that the rim runs smoothly */ top = land(edge.x, edge.z, 0) + 0.06 + 0.42 * own(0, a.s, 83);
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
        out = front(s, u) * k + 0.14 * (noise3(x * 1.1, y * 1.1, z * 1.1) - 0.5),
        /* behind its rim it goes under the grass */ lid = -u + 0.55 * smooth(-1.5 - 0.5 * noise2(s * 0.2, 8.8), -2.9, e) + 0.35 * (1 - k);
      return Math.min(Math.max(both(e - out, lid, 0.12), -(e + 3.1)), slab(x, y, z));
    };
  return {
    f,
    near: () => null,
    cell: 0.11,
    low: [-12, -0.6, -87],
    size: [20.5, 8.2, 58.5],
    /* what has rock right over it, seen straight from below: there, and nowhere else, it is dark */ deep: (x, y, z) => {
      const e = 0.1,
        a = f(x + e, y, z) - f(x - e, y, z),
        c = f(x, y, z + e) - f(x, y, z - e),
        l = Math.hypot(a, c) || 1;
      let m = 9;
      for (let h = 0.12; h < 0.75; h += 0.07) m = Math.min(m, f(x + (a / l) * 0.05, y + h, z + (c / l) * 0.05) + 0.1 * h);
      return clamp(0.5 - m / 0.3);
    },
    /* how far behind its rim: there the grass begins, not in one line */ hot: (x, y, z) => {
      const { s, e, top } = column(x, z);
      return top - y > 0.45 || slab(x, y, z) < 0.05 ? 0 : clamp((front(s, 0.3) - e + 0.9 - 1.6 * noise2(x * 0.35, z * 0.35) - 0.8 * noise2(x * 1.3, z * 1.3)) / 2.5);
    },
    bed: (x, y, z) => {
      const { s, top } = column(x, z),
        { i, v } = layer(s, top - y);
      if (slab(x, y, z) < 0.05) return 5.5;
      return BEDS[i]![2] + 0.99 * (1 - clamp(v / Math.min(2, BEDS[i]![0])));
    },
  };
};
/** What stops him: a row of bodies along its foot. Where the wall juts out they stand further out, and a second one stays at the foot: else he could come from above into the rock behind the first */
export const faceBodies = (): Obstacle[] =>
  FOOT.flatMap((_, i) => {
    if (i % 2 || S[i]! < 3) return [];
    const out = Math.max(0, jut(S[i]!, 2));
    return (out > 0.1 ? [out, 0] : [out]).map((e) => ({ ...place(S[i]!, e - 0.55), r: 0.95, big: true, push: false }));
  });
/** Nothing grows out of the rock: whether it stands in the face, or on it */
export const inFace = (i: Pick<Item, 'x' | 'z'>, room: number) => {
  const { s, e } = along(i.x, i.z);
  return s > 0.5 && e > -2.3 - room && e < 1 + room + Math.max(0, jut(s, 2));
};
/** how far something stands out from the foot, negative in or behind it */
export const before = (x: number, z: number) => along(x, z).e;
/** The same with whatever juts out over it. For the picture: it is not to be taken through the rock */
export const beside = (x: number, z: number) => {
  const { s, e } = along(x, z);
  return e - 0.4 - Math.max(0, jut(s, 1.5));
};
