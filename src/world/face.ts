import { clamp, smooth } from '../core/rng';
import type { Obstacle } from '../hero/hero';
import { noise2, seg } from './ground';
import { FOOT, highDist, type Face } from './high';
import { HIGH } from './lines';
import { bedAt, lean, noise3, relief, type Body } from './rock';
import type { Item } from './sow';
import { land } from './terrain';
/** The face of the camp's high ground, as a solid: the mountain's beds, counted from the top down, so that a hard one always ends it. Made ahead: node tools/rock.mjs --of=wall, --of=steps */
const /** how much thinner they are here, and the height in the mountain at which this one ends: on top of a hard bed */ THIN = 1.25,
  TOP = 4.3,
  S = FOOT.reduce<number[]>((a, p, i) => (i ? [...a, a[i - 1]! + Math.hypot(p.x - FOOT[i - 1]!.x, p.z - FOOT[i - 1]!.z)] : [0]), []);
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
const END = S[FOOT.findIndex((p) => p.z < HIGH.built)]!,
  dice = (a: number, b: number) => {
    const v = Math.sin(a * 91.7 + b * 47.3 + 5.1) * 43758.5453;
    return v - Math.floor(v);
  };
/** where in the mountain's beds a place is, by how far it lies under the top: they sag and dip against it */
const level = (s: number, u: number) => TOP - THIN * Math.max(0.02, u + smooth(0, 0.8, u) * (0.9 * (noise2(s * 0.17, 7.7) - 0.5) + 0.2 * (noise2(s * 0.7, 2.2) - 0.5)));
const BREAKS = [6.3, 9.4, 14.6, 18.8, 99];
/** how far the front stands out: the mountain's own relief, and masses that come forward and go back */
const front = (x: number, z: number, s: number, u: number) => {
  const y = level(s, u),
    /* the uppermost bed keeps its front up to its edge */ r = relief(x * THIN + 40, Math.min(y, TOP - 0.45) + lean(x * THIN + 40, z * THIN), z * THIN),
    mass = 1.35 * smooth(0.3, 0.7, noise2(s * 0.3 + 0.12 * u, 3.3)) - 0.35;
  /* the top slab has broken three times, and each piece ends at a line of its own */ const n = BREAKS.findIndex((b) => s < b + 0.25 * (u - 0.5)),
    b = BREAKS.reduce((m, q) => Math.min(m, Math.abs(s - q - 0.25 * (u - 0.5))), 9),
    top = 1 - smooth(0.9, 1.5, u);
  return clamp(0.85 * r + mass + (0.55 * (dice(n + 2, 41) - 0.5) - 0.9 * (1 - smooth(0.08, 0.38, b))) * (0.35 + 0.65 * top), -0.6, 1.5);
};
/** what broke off and lies at the foot: s, metres out, half its length, height, half its width, its turn */
const FALLEN: Record<Face, [number, number, number, number, number, number][]> = {
  wall: [
    [9.6, 1.1, 0.62, 0.62, 0.45, 0.4],
    [15.2, 1.2, 0.9, 0.85, 0.65, -0.5],
    [16.8, 1.5, 0.42, 0.36, 0.34, 0.8],
  ],
  steps: [
    [8.2, 1.9, 0.6, 0.5, 0.45, 0.9],
    [12.9, 2.3, 0.95, 0.9, 0.7, -0.3],
    [14.6, 2.5, 0.5, 0.42, 0.4, 0.5],
    [20.6, 2.1, 0.85, 0.75, 0.6, 0.2],
  ],
};
/** The second way: what broke off a step lower and further out. One piece after the other along the foot, some missing: how far out, and how far under the top. Not beside the gate */
const step = (s: number, tall: number) => {
  const c = s / 2.3 + 0.35 * noise2(s * 0.4, 5.5),
    n = Math.floor(c);
  return {
    out: dice(n, 21) < 0.22 ? 0 : (0.75 + 0.95 * dice(n, 22)) * smooth(4.5, 7, s),
    under: Math.max(1.1, tall * (0.36 + 0.3 * dice(n, 23))),
    joint: Math.min(c - n, 1 - c + n) * 2.3,
  };
};
export const face = (kind: Face): Body => {
  const blocks = FALLEN[kind].map(([s, o, a, h, b, turn]) => {
      const i = Math.max(1, S.findIndex((v) => v > s)),
        p = FOOT[i]!,
        q = FOOT[i - 1]!,
        l = Math.hypot(p.x - q.x, p.z - q.z),
        /* outwards */ x = p.x - ((p.z - q.z) / l) * o,
        z = p.z + ((p.x - q.x) / l) * o,
        w = Math.atan2(p.z - q.z, p.x - q.x) + turn;
      return { x, z, y: land(x, z, 1), a, h, b, c: Math.cos(w), s: Math.sin(w), tip: 0.22 * Math.sin(s * 3) };
    }),
    block = (x: number, y: number, z: number) => {
      let d = 9;
      for (const m of blocks) {
        const dx = x - m.x,
          dz = z - m.z,
          u = dx * m.c + dz * m.s,
          v = dz * m.c - dx * m.s,
          h = y - m.y + m.tip * u,
          q = [Math.abs(u) - m.a, Math.abs(v) - m.b, Math.abs(h - m.h / 2 + 0.2) - m.h / 2 - 0.2].map((k) => k + 0.13) as [number, number, number];
        d = Math.min(d, Math.hypot(...(q.map((k) => Math.max(k, 0)) as [number, number, number])) + Math.min(Math.max(...q), 0) - 0.13 + 0.16 * (noise3(x * 0.9, y * 0.9, z * 0.9) - 0.5));
      }
      return d;
    },
    memo = new Map<number, { s: number; e: number; top: number; tall: number }>(),
    /* the same columns are asked for again and again */ column = (x: number, z: number) => {
      const k = Math.round((x + 40) * 1000) * 200000 + Math.round((z + 80) * 1000);
      let c = memo.get(k);
      if (!c) {
        const top = land(x, z, 0);
        c = { ...along(x, z), top, tall: top - land(x, z, 1) };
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
        rough = 0.12 * (noise3(x * 1.3, y * 1.3, z * 1.3) - 0.5),
        out = front(x, z, s, u) * k + rough,
        n = Math.floor(s / 1.9 + 0.8 * noise2(s * 0.5, 1.4)),
        /* its rim: one block higher than the next; behind it goes under the grass */ lid = u + (0.05 + 0.42 * dice(n, 31) ** 2) * k * smooth(-1.3, -0.5, e - out) + 0.06 - 0.5 * smooth(-2.1, -2.7, e) - 0.6 * (1 - k);
      let d = both(e - Math.max(-0.6, out), -lid, 0.1);
      if (kind === 'steps') {
        const st = step(s, tall);
        if (st.out > 0.1 && tall > 1.6) d = Math.min(d, both(e - st.out - 0.55 * Math.max(-0.6, out) + 0.3 * (1 - smooth(0, 0.2, st.joint)), st.under - u + 0.16 * (noise2(x * 0.7, z * 0.7) - 0.5) + 0.08 * e, 0.12));
      }
      d = Math.max(d, -(e + 3.1), s - END + 1.2 * (noise2(y * 1.1, 5) - 0.5));
      return Math.min(d, block(x, y, z));
    };
  return {
    f,
    near: () => null,
    cell: 0.1,
    low: [-11, -0.4, -51.5],
    size: [17, 7.2, 24],
    /* what has rock right over it, seen straight from below: there, and nowhere else, it is dark */ deep: (x, y, z) => {
      const e = 0.1,
        a = f(x + e, y, z) - f(x - e, y, z),
        c = f(x, y, z + e) - f(x, y, z - e),
        l = Math.hypot(a, c) || 1;
      let m = 9;
      for (let h = 0.12; h < 0.8; h += 0.08) m = Math.min(m, f(x + (a / l) * 0.07, y + h, z + (c / l) * 0.07) + 0.12 * h);
      return clamp(0.5 - m / 0.3);
    },
    /* how far behind its rim: there the grass begins */ hot: (x, y, z) => {
      const { s, e, top, tall } = column(x, z);
      return top - y > 0.45 ? 0 : clamp((Math.max(-0.6, front(x, z, s, 0.3) * smooth(0.15, 1.5, tall)) - e) / 2.5);
    },
    bed: (x, y, z) => {
      const { s, e, top, tall } = column(x, z),
        st = step(s, tall);
      /* what has come down is a piece of one bed */ if (block(x, y, z) < 0.05 || (kind === 'steps' && st.out > 0.1 && tall > 1.6 && top - y > st.under - 0.2 && e > Math.max(-0.6, front(x, z, s, top - y)) + 0.12)) return 2.2 + 0.6 * clamp((y + 0.5) / 5);
      return bedAt(level(s, top - y));
    },
  };
};
/** what stops him: a row of bodies along its foot */
export const faceBodies = (kind: Face): Obstacle[] =>
  FOOT.flatMap((p, i) => {
    if (i % 2 || !i || S[i]! > END || S[i]! < 3) return [];
    const q = FOOT[i - 1]!,
      l = Math.hypot(p.x - q.x, p.z - q.z),
      o = -0.75 + (kind === 'steps' ? step(S[i]!, 4).out : 0.2);
    return [{ x: p.x - ((p.z - q.z) / l) * o, z: p.z + ((p.x - q.x) / l) * o, r: 0.95, big: true, push: false }];
  });
/** Nothing grows out of the rock: whether it stands in the face, or on it */
export const inFace = (kind: Face, i: Pick<Item, 'x' | 'z'>, room: number) => {
  const { s, e } = along(i.x, i.z);
  return s > 1.5 && s < END + 0.5 && e > -2.3 - room && e < 1 + room + (kind === 'steps' ? 0.9 : 0);
};
