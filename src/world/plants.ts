/** The shape of everything that stands in the world by the dozen: the plants, and also rock, stones, the camp's furniture and the fires. `Pen`, with which all of it is written, is here too, and other files use it for meshes of their own. */
import * as THREE from 'three';
import { Rng, clamp, lerp } from '../core/rng';
type P3 = [number, number, number];
/** Mesh writer for ink-aware geometry. aLeaf = (across -1..1, along 0..1, rand, half width); aInfo = (rand, flutter, palette or -1, surface: 0 blade 1 solid 2 bark) */
export class Pen {
  p: number[] = [];
  n: number[] = [];
  l: number[] = [];
  f: number[] = [];
  i: number[] = [];
  private v(p: P3, n: P3, l: number[], f: number[]) {
    this.p.push(...p);
    this.n.push(...n);
    this.l.push(...l);
    this.f.push(...f);
    return this.p.length / 3 - 1;
  }
  /** A leaf blade along a centre line; side is its flat direction, fold lifts the edges into a V. */
  blade(
    c: P3[],
    w: number[],
    side: P3,
    r: number,
    o: { flutter?: number; pal?: number; fold?: number; stem?: boolean; round?: boolean } = {},
  ) {
    const S = new THREE.Vector3(...side).normalize(),
      T = new THREE.Vector3(),
      N = new THREE.Vector3();
    let prev: number[] | null = null;
    c.forEach((q, k) => {
      const a = c[Math.max(0, k - 1)]!,
        b = c[Math.min(c.length - 1, k + 1)]!;
      T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      N.crossVectors(S, T).normalize();
      if (N.y < 0) N.negate();
      const s = S.clone().addScaledVector(T, -S.dot(T)).normalize(),
        h = w[k]!,
        fd = (o.fold ?? 0.25) * h,
        t = k / (c.length - 1),
        inf = [r, (o.flutter ?? 1) * t, o.pal ?? -1, o.stem ? 0.25 : 0],
        E = o.round ? [-1, -0.55, 0, 0.55, 1] : [-1, 0, 1],
        row: number[] = [];
      for (const e of E) {
        /* round: rises gently from the midrib and rolls over at the margin, like a living leaf and not a folded card */ const u =
            o.round ? 1.9 * Math.abs(e) - 1.9 * e * e : Math.abs(e),
          du = o.round ? 1.9 * Math.sign(e) - 3.8 * e : e,
          m = N.clone()
            .addScaledVector(s, -du * (o.fold ?? 0.25))
            .normalize();
        row.push(
          this.v(
            [q[0] + s.x * h * e + N.x * fd * u, q[1] + s.y * h * e + N.y * fd * u, q[2] + s.z * h * e + N.z * fd * u],
            [m.x, m.y, m.z],
            [e, t, r, h],
            inf,
          ),
        );
      }
      if (prev)
        for (let j = 0; j < E.length - 1; j++) this.i.push(prev[j]!, prev[j + 1]!, row[j]!, prev[j + 1]!, row[j + 1]!, row[j]!);
      prev = row;
    });
  }
  quad(a: P3, b: P3, c: P3, d: P3, n: P3, pal: number, kind: number) {
    const i = [a, b, c, d].map((p) => this.v(p, n, [0, 0, 0.5, 1], [0.5, 0, pal, kind]));
    this.i.push(i[0]!, i[1]!, i[2]!, i[0]!, i[2]!, i[3]!);
  }
  /** Round solid along a centre line. */
  tube(c: P3[], r: number[], seg: number, pal: number, kind = 1, rnd = 0.5, wob = 0) {
    let base = -1;
    c.forEach((q, k) => {
      const a = c[Math.max(0, k - 1)]!,
        b = c[Math.min(c.length - 1, k + 1)]!,
        T = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
        X = new THREE.Vector3(0, 0, 1).addScaledVector(T, -T.z).normalize(),
        Y = new THREE.Vector3().crossVectors(T, X),
        st = this.p.length / 3;
      for (let j = 0; j <= seg; j++) {
        const g = (j / seg) * Math.PI * 2,
          d = X.clone().multiplyScalar(Math.cos(g)).addScaledVector(Y, Math.sin(g)),
          R = r[k]! * (1 + wob * Math.sin(g * 5 + rnd * 9) * (k === 0 ? 1 : k === 1 ? 0.45 : 0.12));
        const sl =
            (r[Math.min(c.length - 1, k + 1)]! - r[Math.max(0, k - 1)]!) /
            (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + 1e-5),
          m = d
            .clone()
            .addScaledVector(T, -Math.max(-6, Math.min(6, sl)))
            .normalize();
        this.v(
          [q[0] + d.x * R, q[1] + d.y * R, q[2] + d.z * R],
          [m.x, m.y, m.z],
          [j / seg, k / (c.length - 1), rnd, r[k]!],
          [rnd, 0, pal, kind],
        );
      }
      if (base >= 0) for (let j = 0; j < seg; j++) this.i.push(base + j, base + j + 1, st + j, base + j + 1, st + j + 1, st + j);
      base = st;
    });
  }
  blob(
    c: P3,
    r: P3,
    rng: Rng,
    rough: number,
    pal: number,
    flat = -9,
    detail = 8,
    /** how many flat faces are struck off it: 0 = a pebble, 8 = quarried rock */ cuts = 0,
  ) {
    const faces = Array.from({ length: cuts }, (_, k) => {
      const a = k * 2.4 + rng.range(-0.4, 0.4),
        y = k % 4 === 3 ? rng.range(0.75, 0.95) : rng.range(-0.15, 0.45),
        h = Math.sqrt(1 - y * y);
      return [Math.cos(a) * h, y, Math.sin(a) * h, rng.range(0.66, 0.84)] as const;
    });
    const g = new THREE.IcosahedronGeometry(1, detail),
      q = g.attributes.position!,
      m = new Map<string, number>(),
      ph = [rng.next() * 9, rng.next() * 9, rng.next() * 9] as const,
      start = this.p.length / 3,
      idx: number[] = [],
      pos: THREE.Vector3[] = [];
    for (let i = 0; i < q.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(q, i),
        key = v
          .toArray()
          .map((x) => x.toFixed(3))
          .join();
      let id = m.get(key);
      if (id === undefined) {
        id = pos.length;
        m.set(key, id);
        const k =
          1 + rough * (Math.sin(v.x * 2.7 + ph[0]) * Math.sin(v.y * 2.3 + ph[1]) + 0.6 * Math.sin(v.z * 3.1 + ph[2] + v.x * 2));
        v.multiplyScalar(k);
        for (const f of faces) {
          const o = v.x * f[0] + v.y * f[1] + v.z * f[2] - f[3];
          if (o > 0) {
            v.x -= f[0] * o * 0.94;
            v.y -= f[1] * o * 0.94;
            v.z -= f[2] * o * 0.94;
          }
        }
        pos.push(new THREE.Vector3(c[0] + v.x * r[0], Math.max(flat, c[1] + v.y * r[1]), c[2] + v.z * r[2]));
      }
      idx.push(id);
    }
    const nn = pos.map(() => new THREE.Vector3()),
      e1 = new THREE.Vector3(),
      e2 = new THREE.Vector3();
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, d] = [idx[i]!, idx[i + 1]!, idx[i + 2]!];
      e1.subVectors(pos[b]!, pos[a]!);
      e2.subVectors(pos[d]!, pos[a]!);
      e1.cross(e2);
      nn[a]!.add(e1);
      nn[b]!.add(e1);
      nn[d]!.add(e1);
    }
    pos.forEach((v, i) => {
      const k = nn[i]!.normalize();
      this.v([v.x, v.y, v.z], [k.x, k.y, k.z], [0, 0, 0.5, 1], [0.5, 0, pal, 1]);
    });
    for (const k of idx) this.i.push(start + k);
    g.dispose();
  }
  build() {
    const g = new THREE.InstancedBufferGeometry(),
      a = (n: string, d: number[], s: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, s));
    a('position', this.p, 3);
    a('normal', this.n, 3);
    a('aLeaf', this.l, 4);
    a('aInfo', this.f, 4);
    g.setIndex(this.i);
    return g;
  }
}
export const arc = (yaw: number, len: number, rise: number, droop: number, n: number, y0 = 0, r0 = 0): P3[] =>
  Array.from({ length: n + 1 }, (_, k) => {
    const t = k / n,
      out = r0 + len * (t * 0.85 + 0.15 * t * t),
      y = y0 + rise * Math.sin(t * Math.PI * 0.62) - droop * t * t * t;
    return [Math.cos(yaw) * out, y, Math.sin(yaw) * out];
  });
export function frond(
  P: Pen,
  r: Rng,
  yaw: number,
  len: number,
  rise: number,
  droop: number,
  pairs: number,
  wide: number,
  y0 = 0,
  pal = -1,
  r0 = 0,
) {
  const c = arc(yaw, len, rise, droop, pairs + 2, y0, r0),
    side: P3 = [-Math.sin(yaw), 0, Math.cos(yaw)],
    q = r.next();
  P.blade(
    c,
    c.map((_, k) => lerp(0.022, 0.006, k / c.length) * len),
    side,
    q,
    { flutter: 0.5, pal, fold: 0, stem: true },
  );
  {
    const e = c.length - 1,
      tip = [c[e - 2]!, c[e - 1]!, c[e]!];
    P.blade(tip, [0.03 * len, wide * len * 0.24, wide * len * 0.05], side, q, { flutter: 0.7, pal, fold: 0.1 });
  } // the rib ends in a leaflet, not in a needle
  for (let k = 1; k < pairs + 1; k++) {
    const t = k / (pairs + 1),
      a = c[k]!,
      b = c[k + 1]!,
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2],
      dl = Math.hypot(dx, dy, dz),
      L = wide * len * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14)), 0.75) * r.range(0.88, 1.1);
    for (const s of [-1, 1]) {
      const f = 0.62,
        ex: P3 = [
          a[0] + (side[0] * s + (dx / dl) * f) * L,
          a[1] + (dy / dl) * f * L - L * 0.3,
          a[2] + (side[2] * s + (dz / dl) * f) * L,
        ],
        mid: P3 = [lerp(a[0], ex[0], 0.5), lerp(a[1], ex[1], 0.5) + L * 0.09, lerp(a[2], ex[2], 0.5)],
        w = (len / pairs) * 0.5;
      P.blade(
        [
          a,
          mid,
          [lerp(mid[0], ex[0], 0.4), lerp(mid[1], ex[1], 0.3), lerp(mid[2], ex[2], 0.4)],
          [lerp(mid[0], ex[0], 0.75), lerp(mid[1], ex[1], 0.65), lerp(mid[2], ex[2], 0.75)],
          ex,
        ],
        [w * 0.5, w * 1.05, w * 1.16, w * 0.92, w * 0.22],
        [dx / dl, dy / dl, dz / dl],
        q * 0.98 + r.next() * 0.02,
        { flutter: 0.8 * t, pal, fold: 0.1 },
      );
    }
  }
}
/** Low fern: one continuous arching rib with many slim, round-tipped leaflets that overlap into a single feather shape. */
function feather(P: Pen, r: Rng, yaw: number, len: number, rise: number, droop: number, pairs: number, wide: number) {
  const n = pairs + 2,
    c = arc(yaw, len, rise, droop, n),
    side: P3 = [-Math.sin(yaw), 0, Math.cos(yaw)],
    q = r.next();
  P.blade(
    c,
    c.map((_, k) => lerp(0.02, 0.005, k / n) * len),
    side,
    q,
    { flutter: 0.5, fold: 0, stem: true },
  );
  for (let k = 1; k < n; k++) {
    const t = k / n,
      a = c[k]!,
      b = c[k + 1]!,
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2],
      dl = Math.hypot(dx, dy, dz),
      L = wide * len * Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.8)), 0.85),
      w = (len / n) * 0.62;
    for (const s of [-1, 1]) {
      const f = 0.35 + 0.75 * t,
        g = (u: number, up: number): P3 => [
          a[0] + (side[0] * s * u + (dx / dl) * f * u * u) * L,
          a[1] + (dy / dl) * f * L * u * u - L * 0.26 * u * u + L * up,
          a[2] + (side[2] * s * u + (dz / dl) * f * u * u) * L,
        ];
      P.blade(
        [a, g(0.35, 0.05), g(0.72, 0.05), g(1, 0)],
        [w * 0.75, w * 1.05, w * 0.85, w * 0.16],
        [dx / dl, dy / dl, dz / dl],
        q * 0.98 + r.next() * 0.02,
        { flutter: 0.8 * t, fold: 0.08 },
      );
    }
  }
}
export interface Species {
  /** the reeds of a hiding place: they stay up while he is among them */ hides?: boolean;
  look: { stiff: number; tall: number; veins: number; hull: number; lean?: number };
  variants: number;
  radius: number;
  /** thin enough for him to lean over and walk through */ push?: boolean;
  /** made by somebody, and low, or a liana: it neither shrinks nor fades when it stands before him. Things lie and hang on it */ still?: boolean;
  /** lies on the swamp's water instead of standing on its ground */ float?: boolean;
  /** v: which of its shapes, for a kind of which two stand side by side */ build: (P: Pen, r: Rng, v: number) => void;
  tints: readonly number[];
}
/** Adding a plant = adding an entry here, and sowing or setting it where it grows: homewood, bog, deepwood, dressing, cavern or brook. */
export const SPECIES: Record<string, Species> = {
  fern: {
    look: { stiff: 0, tall: 1.0, veins: 0, hull: 0 },
    variants: 3,
    radius: 0.8,
    tints: [0, 1, 1, 8],
    build: (P, r) => {
      const n = 8;
      for (let k = 0; k < n; k++)
        feather(
          P,
          r,
          (k / n) * 6.283 + r.range(-0.25, 0.25),
          r.range(0.95, 1.3),
          r.range(0.65, 1.05),
          r.range(0.25, 0.5),
          9,
          0.34,
        );
      for (let k = 0; k < 2; k++) {
        const y = r.range(0, 6.28);
        P.blade(arc(y, 0.22, 0.75, 0.0, 4), [0.02, 0.018, 0.018, 0.03, 0.012], [-Math.sin(y), 0, Math.cos(y)], r.next(), {
          pal: 2,
        });
      }
    },
  },
  broadleaf: {
    look: { stiff: 0, tall: 1.5, veins: 9, hull: 0 },
    variants: 3,
    radius: 0.9,
    tints: [0, 1, 0, 8],
    build: (P, r) => {
      const n = 9;
      for (let k = 0; k < n; k++) {
        // tall arching leaves inside, low broad ones outside
        const inner = k / (n - 1),
          y = k * 2.4 + r.range(-0.25, 0.25),
          h = 0.3 + 0.95 * inner + r.range(-0.08, 0.08),
          out = 0.42 - 0.26 * inner,
          c = Math.cos(y),
          s = Math.sin(y),
          L = r.range(0.85, 1.15) * (1.05 - 0.2 * inner),
          tw = r.range(-0.35, 0.35),
          up = 0.3 + 0.45 * inner,
          drop = 0.75 + 0.25 * inner;
        P.tube(
          [
            [0, 0, 0],
            [c * out * 0.35, h * 0.55, s * out * 0.35],
            [c * out, h, s * out],
          ],
          [0.036, 0.026, 0.016],
          5,
          1,
          1,
          r.next(),
        );
        const pts: P3[] = [],
          w: number[] = [];
        for (let i = 0; i <= 12; i++) {
          const t = i / 12,
            o = out + L * (t - 0.18 * t * t),
            side = tw * L * 0.35 * t * t;
          pts.push([c * o - s * side, h + up * L * Math.sin(t * 2.0) - drop * L * t * t * t, s * o + c * side]);
          w.push(
            L *
              0.3 *
              Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, 0.05 + t * 0.95), 0.62)), 0.75) *
              (1 + 0.05 * Math.sin(t * 19 + k)) +
              0.003,
          );
        }
        P.blade(pts, w, [-s, 0, c], r.next(), { fold: 0.2, round: true });
      }
    },
  },
  grass: {
    look: { stiff: 0, tall: 0.45, veins: 0, hull: 0 },
    variants: 3,
    radius: 0.35,
    tints: [1, 2, 2, 7],
    build: (P, r) => {
      const n = 6 + Math.floor(r.next() * 4);
      for (let k = 0; k < n; k++) {
        const y = r.range(0, 6.28),
          L = r.range(0.14, 0.34),
          h = r.range(0.25, 0.55);
        P.blade(
          arc(y, L, h, 0.08, 4, 0, r.range(0, 0.06)),
          [0.022, 0.026, 0.022, 0.014, 0.002],
          [-Math.sin(y), 0, Math.cos(y)],
          r.next(),
          { fold: 0 },
        );
      }
    },
  },
  horsetail: {
    look: { stiff: 0, tall: 1.9, veins: 0, hull: 0 },
    variants: 2,
    radius: 0.4,
    tints: [2, 1],
    build: (P, r) => {
      for (let k = 0; k < 5; k++) {
        const x = r.range(-0.35, 0.35),
          z = r.range(-0.35, 0.35),
          h = r.range(1.1, 2.1),
          lx = r.range(-0.12, 0.12);
        P.tube(
          [
            [x, 0, z],
            [x + lx * 0.5, h * 0.5, z],
            [x + lx, h, z],
          ],
          [0.034, 0.028, 0.012],
          5,
          -1,
          1,
          r.next(),
        );
        for (let j = 1; j < 7; j++) {
          const t = j / 7.2,
            yy = h * t,
            R = 0.26 * (1.15 - t);
          for (let i = 0; i < 7; i++) {
            const a = (i / 7) * 6.283 + j;
            const px = x + lx * t,
              c = Math.cos(a),
              s = Math.sin(a);
            P.blade(
              [
                [px, yy, z],
                [px + c * R * 0.6, yy + 0.06, z + s * R * 0.6],
                [px + c * R, yy + 0.17, z + s * R],
              ],
              [0.012, 0.012, 0.002],
              [-s, 0, c],
              r.next(),
              { fold: 0 },
            );
          }
        }
      }
    },
  },
  flower: {
    look: { stiff: 0, tall: 0.7, veins: 0, hull: 0 },
    variants: 2,
    radius: 0.3,
    tints: [1, 2],
    build: (P, r) => {
      for (let k = 0; k < 4; k++) {
        const y = r.range(0, 6.28),
          h = r.range(0.4, 0.75),
          o = r.range(0.05, 0.25),
          x = Math.cos(y) * o,
          z = Math.sin(y) * o;
        P.blade(
          [
            [x * 0.2, 0, z * 0.2],
            [x * 0.7, h * 0.6, z * 0.7],
            [x, h, z],
          ],
          [0.012, 0.011, 0.009],
          [-Math.sin(y), 0, Math.cos(y)],
          r.next(),
          { fold: 0 },
        );
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * 6.283,
            c = Math.cos(a),
            s = Math.sin(a);
          P.blade(
            [
              [x, h, z],
              [x + c * 0.08, h + 0.05, z + s * 0.08],
              [x + c * 0.15, h + 0.02, z + s * 0.15],
            ],
            [0.014, 0.045, 0.006],
            [-s, 0, c],
            r.next(),
            { pal: k % 2 ? 7 : 5 },
          );
        }
        const c = Math.cos(y + 2),
          s = Math.sin(y + 2);
        P.blade(
          [
            [0, 0.02, 0],
            [c * 0.16, 0.16, s * 0.16],
            [c * 0.34, 0.12, s * 0.34],
          ],
          [0.02, 0.06, 0.004],
          [-s, 0, c],
          r.next(),
        );
      }
    },
  },
  mushroom: {
    look: { stiff: 0.8, tall: 0.4, veins: 0, hull: 0.6 },
    variants: 2,
    radius: 0.3,
    tints: [5],
    build: (P, r) => {
      for (let k = 0; k < 4; k++) {
        const x = r.range(-0.28, 0.28),
          z = r.range(-0.28, 0.28),
          h = r.range(0.14, 0.42),
          R = h * 0.62;
        P.tube(
          [
            [x, 0, z],
            [x, h * 0.9, z],
          ],
          [h * 0.16, h * 0.12],
          8,
          7,
          1,
          r.next(),
        );
        P.tube(
          [
            [x, h * 0.8, z],
            [x, h * 0.86, z],
            [x, h * 1.02, z],
            [x, h * 1.18, z],
            [x, h * 1.23, z],
          ],
          [R * 0.3, R, R * 0.85, R * 0.42, 0.001],
          12,
          5,
          1,
          r.next(),
        );
      }
    },
  },
  pebble: {
    look: { stiff: 1, tall: 0.9, veins: 0, hull: 0.5 },
    variants: 2,
    radius: 0,
    tints: [6],
    build: (P, r) => {
      for (let k = 0; k < 5; k++) {
        const s = r.range(0.03, 0.1);
        P.blob([r.range(-0.4, 0.4), s * 0.4, r.range(-0.3, 0.3)], [s * 1.3, s * 0.75, s], r, 0.12, k % 3 ? 6 : 4, -9, 2);
      }
    },
  },
  litter: {
    look: { stiff: 0.2, tall: 0.2, veins: 0, hull: 0 },
    variants: 3,
    radius: 0.2,
    tints: [7, 5, 2, 4],
    build: (P, r) => {
      for (let k = 0; k < 4; k++) {
        const x = r.range(-0.5, 0.5),
          z = r.range(-0.4, 0.4),
          y = r.range(0, 6.28),
          c = Math.cos(y),
          s = Math.sin(y),
          L = r.range(0.1, 0.18);
        P.blade(
          [
            [x, 0.045, z],
            [x + c * L * 0.5, 0.07, z + s * L * 0.5],
            [x + c * L, 0.05, z + s * L],
          ],
          [0.008, 0.05, 0.003],
          [-s, 0, c],
          r.next(),
          { flutter: 0, fold: 0.1 },
        );
      }
    },
  },
  rock: {
    look: { stiff: 1, tall: 1, veins: 0, hull: 1 },
    variants: 4,
    radius: 0.85,
    tints: [6],
    build: (P, r) => {
      P.blob([0, 0.3, 0], [0.95, 0.68, 0.78], r, 0.17, 6, -0.3);
      if (r.next() > 0.3) P.blob([r.range(0.7, 1), 0.12, r.range(-0.4, 0.6)], [0.42, 0.33, 0.38], r, 0.15, 6, -0.3);
    },
  },
  log: {
    look: { stiff: 1, tall: 1, veins: 0, hull: 1 },
    variants: 1,
    radius: 0.6,
    tints: [4],
    build: (P, r) => {
      P.tube(
        [
          [-2.31, 0.42, 0],
          [-2.3, 0.42, 0],
          [-1.2, 0.44, 0.08],
          [0, 0.42, 0],
          [1.2, 0.4, -0.1],
          [2.2, 0.38, -0.05],
          [2.21, 0.38, -0.05],
        ],
        [0.001, 0.52, 0.45, 0.43, 0.41, 0.42, 0.001],
        14,
        4,
        2,
        r.next(),
        0.05,
      );
      P.tube(
        [
          [0.5, 0.7, 0],
          [0.7, 1.15, 0.15],
          [0.75, 1.45, 0.2],
        ],
        [0.13, 0.09, 0.06],
        7,
        4,
        2,
        0.3,
      );
      for (let k = 0; k < 5; k++) {
        const y = r.range(0, 6.28);
        frond(P, r, y, 0.5, 0.35, 0.15, 6, 0.27, 0.8, 1);
      }
    },
  },
  cycad: {
    look: { stiff: 0.45, tall: 2.6, veins: 0, hull: 0, lean: 1.15 },
    push: true,
    variants: 2,
    radius: 0.55,
    tints: [0, 8, 1],
    build: (P, r) => {
      const h = r.range(0.9, 1.4);
      P.tube(
        [
          [0, -0.2, 0],
          [0.02, h * 0.5, 0],
          [0, h, 0],
        ],
        [0.36, 0.3, 0.24],
        10,
        4,
        2,
        r.next(),
        0.1,
      );
      for (let k = 0; k < 13; k++)
        frond(
          P,
          r,
          (k / 13) * 6.283 + r.range(-0.1, 0.1),
          r.range(1.35, 1.9),
          r.range(0.55, 1.15),
          r.range(0.5, 0.95),
          8,
          0.26,
          h,
          -1,
          0.05,
        );
    },
  },
  treefern: {
    look: { stiff: 0.8, tall: 8, veins: 0, hull: 1 },
    variants: 4,
    radius: 0.55,
    tints: [0, 1, 8],
    build: (P, r) => {
      const h = r.next() < 0.5 ? r.range(2.8, 4.2) : r.range(5.4, 7.4),
        lx = r.range(-0.7, 0.7),
        lz = r.range(-0.4, 0.4),
        c: P3[] = [
          [0, -0.4, 0],
          [0.02, 0.35, 0],
          [lx * 0.15, h * 0.3, lz * 0.15],
          [lx * 0.5, h * 0.65, lz * 0.5],
          [lx, h, lz],
        ];
      P.tube(c, [0.62, 0.38, 0.27, 0.23, 0.2], 12, 4, 2, r.next(), 0.2);
      const Q = new Pen();
      for (let k = 0; k < 13; k++)
        frond(
          Q,
          r,
          (k / 13) * 6.283 + r.range(-0.12, 0.12),
          r.range(2.2, 3.1),
          r.range(0.5, 1.5),
          r.range(0.9, 1.9),
          11,
          0.2,
          0,
          -1,
          0.05,
        );
      merge(P, Q, lx, h, lz);
      heart(P, r, lx, h, lz, 0.2);
    },
  },
  youngfern: {
    look: { stiff: 0.55, tall: 4.2, veins: 0, hull: 0.9, lean: 1.3 },
    push: true,
    variants: 3,
    radius: 0.45,
    tints: [1, 0, 1],
    build: (P, r) => {
      const h = r.range(1.5, 2.9),
        lx = r.range(-0.35, 0.35);
      P.tube(
        [
          [0, -0.3, 0],
          [0.01, 0.25, 0],
          [lx * 0.4, h * 0.55, 0],
          [lx, h, 0],
        ],
        [0.38, 0.25, 0.19, 0.16],
        10,
        4,
        2,
        r.next(),
        0.16,
      );
      const Q = new Pen();
      for (let k = 0; k < 11; k++)
        frond(
          Q,
          r,
          (k / 11) * 6.283 + r.range(-0.12, 0.12),
          r.range(1.8, 2.5),
          r.range(0.7, 1.5),
          r.range(0.7, 1.4),
          8,
          0.25,
          0,
          -1,
          0.05,
        );
      merge(P, Q, lx, h, 0);
      heart(P, r, lx, h, 0, 0.16);
    },
  },
  bigtree: {
    look: { stiff: 0.85, tall: 9, veins: 0, hull: 1.2 },
    variants: 2,
    radius: 0.95,
    tints: [0, 8, 3],
    build: (P, r) => {
      const h = r.range(6.5, 8);
      P.tube(
        [
          [0, -0.5, 0],
          [0, 0.5, 0],
          [0.1, 1.7, 0],
          [0.2, h * 0.6, 0.1],
          [0.1, h, 0],
          [0, h + 0.7, 0],
        ],
        [1.45, 0.82, 0.6, 0.5, 0.26, 0.05],
        20,
        4,
        2,
        r.next(),
        0.26,
      );
      // the crown is built like the ferns: every limb ends in an umbrella of drooping sprays, painted as one mass
      const spray = (x: number, y: number, z: number, R: number, n: number) => {
        const Q = new Pen(),
          a0 = r.range(0, 6.28);
        for (let k = 0; k < n; k++)
          frond(
            Q,
            r,
            a0 + (k / n) * 6.283 + r.range(-0.2, 0.2),
            R * r.range(0.8, 1.15),
            R * r.range(0.22, 0.5),
            R * r.range(0.5, 0.85),
            4,
            0.42,
            0,
            -1,
            0.02,
          );
        merge(P, Q, x, y, z);
      };
      for (let b = 0; b < 7; b++) {
        const a = (b / 7) * 6.283 + r.range(-0.25, 0.25),
          R = r.range(1.9, 2.9),
          by = h * r.range(0.7, 0.96),
          ex = Math.cos(a) * R,
          ez = Math.sin(a) * R,
          ey = by + r.range(0.5, 1.3);
        P.tube(
          [
            [0.1, by - 0.8, 0],
            [ex * 0.5, by + 0.15, ez * 0.5],
            [ex, ey, ez],
          ],
          [0.21, 0.12, 0.03],
          7,
          4,
          2,
          r.next(),
        );
        spray(ex, ey, ez, r.range(1.25, 1.6), 8);
        spray(ex * 0.55, by + 0.55, ez * 0.55, r.range(1.0, 1.3), 6);
      }
      spray(0, h + 0.75, 0, 1.6, 9);
      for (let k = 0; k < 5; k++) {
        const a = r.range(0, 6.28),
          R = r.range(1.2, 2.4),
          x = Math.cos(a) * R,
          z = Math.sin(a) * R,
          L = r.range(1.6, 3.4);
        P.blade(
          [
            [x, h + 0.2, z],
            [x + 0.1, h - L * 0.5, z],
            [x, h - L, z + 0.05],
          ],
          [0.02, 0.018, 0.012],
          [1, 0, 0],
          r.next(),
          { flutter: 2, fold: 0, pal: 1 },
        );
      }
    },
  },
};
/** Gray room: every thing as the plainest shape that has its size. */
const g = (build: (P: Pen, r: Rng) => void, tall: number, stiff = 0.86): Species => ({
  look: { stiff, tall, veins: 0, hull: 1 },
  variants: 1,
  radius: 0,
  tints: [6],
  build,
});
Object.assign(SPECIES, {
  g_cave: g((P) => {
    P.tube(
      [
        [0, -0.1, 0],
        [0, 1.2, 0],
        [0, 1.25, 0],
      ],
      [1, 0.85, 0.02],
      20,
      6,
    );
    P.tube(
      [
        [0, 0, 0.9],
        [0, 0.5, 0.99],
        [0, 0.7, 0.95],
      ],
      [0.35, 0.35, 0.02],
      12,
      13,
      3,
    );
  }, 1),
  g_cave2: g((P) => {
    P.tube(
      [
        [0, -0.1, 0],
        [0, 1.2, 0],
        [0, 1.25, 0],
      ],
      [1, 0.85, 0.02],
      20,
      6,
    );
  }, 1),
  g_crag: g(
    (P) =>
      P.tube(
        [
          [0, -0.2, 0],
          [0, 1.3, 0],
          [0, 1.32, 0],
        ],
        [1, 0.8, 0.02],
        9,
        6,
      ),
    1,
  ),
  g_ridge: g(
    (P) =>
      P.tube(
        [
          [-0.8, 0.5, 0],
          [0.8, 0.5, 0],
        ],
        [0.6, 0.6],
        6,
        6,
      ),
    1,
  ),
  g_block: g(
    (P) =>
      P.tube(
        [
          [0, 0, 0],
          [0, 0.8, 0],
          [0, 0.82, 0],
        ],
        [0.5, 0.5, 0.01],
        10,
        6,
      ),
    0.9,
  ),
  g_cover: g(
    (P) => {
      P.tube(
        [
          [0, 0, 0],
          [0, 0.9, 0],
          [0, 1.1, 0],
        ],
        [0.95, 1, 0.02],
        18,
        1,
      );
    },
    2.3,
    0.3,
  ),
  g_rug: g(
    (P) =>
      P.tube(
        [
          [0, 0, 0],
          [0, 0.05, 0],
          [0, 0.06, 0],
        ],
        [1, 1, 0.01],
        16,
        7,
      ),
    0.2,
  ),
  g_nest: g(
    (P) =>
      P.tube(
        [
          [0, 0, 0],
          [0, 0.08, 0],
          [0, 0.09, 0],
        ],
        [1.5, 1.5, 0.01],
        18,
        7,
      ),
    0.2,
  ),
  g_stump: g(
    (P) =>
      P.tube(
        [
          [0, 0, 0],
          [0, 1.6, 0],
          [0, 1.62, 0],
        ],
        [0.16, 0.16, 0.01],
        8,
        4,
      ),
    1.6,
  ),
  g_boulder: g(
    (P) =>
      P.tube(
        [
          [0, 0, 0],
          [0, 1.6, 0],
          [0, 1.62, 0],
        ],
        [0.8, 0.7, 0.01],
        8,
        6,
      ),
    1.6,
  ),
});
const rockLook = { stiff: 1, tall: 1, veins: 0, hull: 1 },
  made = (build: (P: Pen, r: Rng) => void, variants = 1, tall = 0.9, stiff = 0.88): Species => ({
    look: { stiff, tall, veins: 0, hull: 0.9 },
    still: tall <= 2,
    variants,
    radius: 0,
    tints: [6],
    build,
  });
/** neither fades nor gives way to the lens (lean -1, see plantMaterials) */
const liana = (s: Species): Species => ({ ...s, still: true, look: { ...s.look, lean: -1 } });
/** An outcrop: stacked, leaning masses, never one egg. Unit radius. */
const mass = (P: Pen, r: Rng, open: number[]) => {
  P.blob([0, 0.4, 0], [0.98, 0.78, 0.96], r, 0.09, 6, -0.25, 11, 9);
  P.blob([0.1, 0.92, -0.14], [0.66, 0.36, 0.6], r, 0.12, 6, -9, 8, 7);
  P.blob([-0.3, 1.1, -0.22], [0.36, 0.26, 0.34], r, 0.12, 6, -9, 6, 6);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * 6.283 + r.range(-0.2, 0.2);
    if (open.some((o) => Math.cos(a - o) > 0.66)) continue;
    const s = r.range(0.26, 0.5);
    P.blob(
      [Math.sin(a) * 0.82, s * r.range(0.35, 0.8), Math.cos(a) * 0.82],
      [s * r.range(0.8, 1.2), s * r.range(0.8, 1.6), s * 0.9],
      r,
      0.12,
      6,
      -0.25,
      7,
      7,
    );
  }
};
/** a dark opening with a lip of stones: a = heading, w = half width, y0 = sill */
const opening = (P: Pen, r: Rng, a: number, w: number, y0: number, h: number, R: number) => {
  const S = Math.sin(a),
    K = Math.cos(a),
    at = (u: number, y: number, d: number): P3 => [S * d + K * u, y, K * d - S * u];
  const n = 11,
    ds: P3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI,
      u = -Math.cos(t) * w,
      y = y0 + Math.pow(Math.sin(t), 0.7) * h;
    ds.push(at(u, y, R));
    if (i % 2 === 1 && (y0 > 0.2 || i < n)) {
      const s = r.range(0.13, 0.19) * (w > 0.25 ? 1.25 : 0.72);
      P.blob(
        at(u * 1.26, y0 + (y - y0) * 1.16 + 0.02, R - 0.05),
        [s * r.range(0.9, 1.3), s * r.range(0.8, 1.2), s],
        r,
        0.12,
        6,
        -9,
        6,
        7,
      );
    }
  }
  if (y0 > 0.2) for (let i = 1; i < 5; i++) P.blob(at((-1 + i * 0.4) * w, y0 - 0.03, R), [0.07, 0.06, 0.08], r, 0.2, 6, -9, 4);
  for (let i = 0; i < n; i++) {
    const b0 = [ds[i]![0], y0 - 0.02, ds[i]![2]] as P3,
      b1 = [ds[i + 1]![0], y0 - 0.02, ds[i + 1]![2]] as P3;
    P.quad(b0, b1, ds[i + 1]!, ds[i]!, [S, 0, K], 13, 3);
  }
};
Object.assign(SPECIES, {
  cave: {
    look: rockLook,
    variants: 1,
    radius: 1,
    tints: [6],
    build: (P: Pen, r: Rng) => {
      mass(P, r, [0, Math.PI / 2]);
      opening(P, r, 0, 0.36, -0.02, 0.66, 0.97);
    },
  },
  cave2: {
    look: rockLook,
    variants: 2,
    radius: 1,
    tints: [6],
    build: (P: Pen, r: Rng) => {
      mass(P, r, [0, Math.PI, -2.22]);
      opening(P, r, 0, 0.38, -0.02, 0.64, 0.97);
    },
  },
  crag: {
    look: rockLook,
    variants: 3,
    radius: 1,
    tints: [6],
    build: (P: Pen, r: Rng) => {
      for (let k = 0; k < 5; k++) {
        const x = -0.8 + k * 0.4 + r.range(-0.12, 0.12),
          h = r.range(0.75, 1.65) * (1 - 0.32 * Math.abs(x)),
          w = r.range(0.34, 0.56);
        P.blob([x, h * 0.4, r.range(-0.3, 0.2)], [w, h * 0.76, w * 0.85], r, 0.1, 6, -0.4, 9, 9);
      }
      for (let k = 0; k < 4; k++) {
        const s = r.range(0.14, 0.3);
        P.blob([r.range(-1, 1), s * 0.4, r.range(0.4, 0.8)], [s * 1.3, s, s], r, 0.12, 6, -0.3, 6, 7);
      }
    },
  },
  ridge: {
    look: rockLook,
    variants: 4,
    radius: 0.7,
    tints: [6],
    build: (P: Pen, r: Rng) => {
      for (let k = 0; k < 3; k++) {
        const x = -0.56 + k * 0.56 + r.range(-0.1, 0.1),
          s = r.range(0.34, 0.56);
        P.blob(
          [x, s * 0.6, r.range(-0.18, 0.18)],
          [s * r.range(0.95, 1.35), s * r.range(0.8, 1.6), s * 0.85],
          r,
          0.12,
          6,
          -0.25,
          7,
          8,
        );
      }
      P.blob([r.range(-0.6, 0.6), 0.1, 0.5], [0.2, 0.16, 0.17], r, 0.12, 6, -0.25, 5, 6);
    },
  },
  boulder: {
    look: rockLook,
    variants: 2,
    radius: 0.8,
    tints: [6],
    build: (P: Pen, r: Rng) => {
      P.blob([0, 0.7, 0], [0.76, 1.08, 0.66], r, 0.11, 6, -0.3, 9, 9);
      P.blob([0.55, 0.26, 0.25], [0.46, 0.42, 0.42], r, 0.12, 6, -0.3, 6, 7);
      P.blob([-0.5, 0.18, 0.38], [0.34, 0.28, 0.3], r, 0.12, 6, -0.3, 5, 6);
    },
  },
  fire: made((P, r) => {
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * 6.283,
        s = r.range(0.15, 0.21);
      P.blob([Math.cos(a) * 0.74, s * 0.55, Math.sin(a) * 0.74], [s * 1.15, s, s], r, 0.15, 6, -0.1, 4);
    }
    P.tube(
      [
        [0, 0.02, 0],
        [0, 0.05, 0],
        [0, 0.06, 0],
      ],
      [0.62, 0.5, 0.01],
      14,
      13,
      3,
    );
    for (let k = 0; k < 5; k++) {
      const a = k * 1.257 + 0.3,
        c = Math.cos(a),
        s = Math.sin(a);
      P.tube(
        [
          [c * 0.62, 0.05, s * 0.62],
          [c * 0.3, 0.3, s * 0.3],
          [-c * 0.04, 0.52, -s * 0.04],
        ],
        [0.085, 0.08, 0.06],
        7,
        4,
        2,
        r.next(),
      );
    }
  }),
  // the kitchen side of a cave, in metres, +z is out: a bay of rock, a dark window, a wall under it and a broad sill
  window: {
    look: { ...rockLook, hull: 1 },
    variants: 1,
    radius: 0,
    tints: [6],
    build: (P: Pen, r: Rng) => {
      P.blob([0, 1.3, 1.45], [1.3, 1.85, 0.78], r, 0.05, 6, -0.3, 9, 5);
      P.quad([-0.86, 1.5, 2.28], [0.86, 1.5, 2.28], [0.82, 2.86, 2.28], [-0.82, 2.86, 2.28], [0, 0, 1], 13, 3);
      P.blob([-0.32, 0.66, 2.6], [0.86, 1.08, 0.52], r, 0.06, 6, -0.3, 8, 6);
      P.blob([0.46, 0.64, 2.6], [0.8, 1.08, 0.5], r, 0.06, 6, -0.3, 8, 6);
      for (const s of [-1, 1]) {
        P.blob([s * 0.98, 1.95, 2.55], [0.21, 0.36, 0.24], r, 0.08, 6, -9, 6, 6);
        P.blob([s * 0.94, 2.52, 2.52], [0.2, 0.3, 0.22], r, 0.08, 6, -9, 6, 6);
      }
      P.blob([0.04, 2.92, 2.5], [1.24, 0.19, 0.42], r, 0.06, 6, -9, 7, 5);
      P.blob([0, 1.63, 2.86], [1.16, 0.1, 0.4], r, 0.03, 4, -9, 7);
    },
  },
  // a real room in front of the rock, open to +z, in metres: five walls lit by the stove, and boulders stacked round them
  kitchen: {
    look: { ...rockLook, hull: 1 },
    variants: 1,
    radius: 0,
    tints: [6],
    build: (P: Pen, r: Rng) => {
      const X = 1.22,
        B = 2.5,
        F = 4.0,
        L = 0.9,
        T = 3.2,
        q = (a: P3, b: P3, c: P3, d: P3, n: P3) => P.quad(a, b, c, d, n, 13, 4);
      q([-X, L, B], [X, L, B], [X, T, B], [-X, T, B], [0, 0, 1]);
      q([-X, L, F], [-X, L, B], [-X, T, B], [-X, T, F], [1, 0, 0]);
      q([X, L, B], [X, L, F], [X, T, F], [X, T, B], [-1, 0, 0]);
      q([-X, L, F], [X, L, F], [X, L, B], [-X, L, B], [0, 1, 0]);
      q([-X, T, B], [X, T, B], [X, T, F], [-X, T, F], [0, -1, 0]);
      for (const s of [-1, 1]) {
        P.blob([s * 1.72, 1.1, 3.05], [0.56, 1.7, 0.95], r, 0.05, 6, -0.3, 9, 6);
        P.blob([s * 1.62, 2.55, 3.35], [0.46, 0.75, 0.7], r, 0.07, 6, -9, 8, 6);
        P.blob([s * 1.5, 1.98, 3.95], [0.3, 0.4, 0.28], r, 0.08, 6, -9, 6, 6);
        P.blob([s * 1.44, 2.7, 3.92], [0.28, 0.42, 0.26], r, 0.08, 6, -9, 6, 6);
      }
      P.blob([-0.55, 0.62, 3.98], [1.05, 1.05, 0.42], r, 0.05, 6, -0.3, 9, 6);
      P.blob([0.75, 0.6, 3.98], [0.98, 1.05, 0.4], r, 0.05, 6, -0.3, 9, 6);
      P.blob([0, 1.63, 4.12], [1.62, 0.11, 0.46], r, 0.03, 4, -9, 8);
      P.blob([0.05, 3.42, 3.3], [1.95, 0.3, 1.05], r, 0.05, 6, -9, 10, 7);
      P.blob([-0.5, 3.8, 2.7], [1.05, 0.5, 0.8], r, 0.08, 6, -9, 8, 7);
      P.blob([0.75, 3.7, 2.6], [0.8, 0.42, 0.75], r, 0.08, 6, -9, 8, 7);
    },
  },
  pit: made((P, r) => {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 6.283,
        s = r.range(0.13, 0.18);
      P.blob([Math.cos(a) * 0.5, s * 0.55, Math.sin(a) * 0.5], [s * 1.15, s, s], r, 0.15, 6, -0.1, 4);
    }
    P.tube(
      [
        [0, 0.02, 0],
        [0, 0.06, 0],
        [0, 0.07, 0],
      ],
      [0.42, 0.3, 0.01],
      12,
      13,
      3,
    );
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1,
        c = Math.cos(a),
        s = Math.sin(a);
      P.tube(
        [
          [c * 0.4, 0.06, s * 0.4],
          [-c * 0.12, 0.26, -s * 0.12],
        ],
        [0.06, 0.05],
        6,
        4,
        2,
      );
    }
  }),
  flame: {
    look: { stiff: 0, tall: 1.21, veins: 0, hull: 0 },
    still: true,
    variants: 2,
    radius: 0,
    tints: [5],
    build: (P: Pen, r: Rng) => {
      for (let k = 0; k < 13; k++) {
        const a = k * 2.4,
          d = 0.05 + 0.022 * k,
          h = r.range(0.55, 1.25) * (1 - d * 1.1),
          x = Math.cos(a) * d,
          z = Math.sin(a) * d,
          w = r.range(0.15, 0.23);
        P.blade(
          [
            [x, 0.1, z],
            [x * 1.1, 0.1 + h * 0.35, z * 1.1],
            [x * 0.7, 0.1 + h * 0.7, z * 0.7],
            [x * 0.4, 0.1 + h, z * 0.4],
          ],
          [w * 0.7, w, w * 0.55, 0.004],
          [Math.sin(a * 1.7), 0, Math.cos(a * 1.7)],
          r.next(),
          { pal: k % 3 ? 5 : 7, fold: 0.1, flutter: 3 },
        );
      }
    },
  },
  stump: made(
    (P, r) => {
      P.tube(
        [
          [0, -0.2, 0],
          [0.02, 0.5, 0],
          [0, 1.25, 0.02],
          [0.02, 1.32, 0],
        ],
        [0.24, 0.16, 0.14, 0.02],
        9,
        4,
        2,
        r.next(),
        0.15,
      );
      for (let k = 0; k < 3; k++)
        P.tube(
          Array.from(
            { length: 10 },
            (_, i) => [Math.cos(i * 0.7) * 0.18, 0.42 + k * 0.05 + 0.01 * Math.sin(i), Math.sin(i * 0.7) * 0.18] as P3,
          ),
          Array(10).fill(0.026),
          5,
          12,
        );
    },
    1,
    1.4,
  ),
  slab: made((P, r) => {
    P.blob([-0.5, 0.25, 0], [0.24, 0.34, 0.3], r, 0.15, 6, -0.2, 4);
    P.blob([0.5, 0.25, 0.05], [0.26, 0.34, 0.28], r, 0.15, 6, -0.2, 4);
    P.blob([0, 0.62, 0], [0.92, 0.13, 0.5], r, 0.07, 6, -9, 6);
  }),
  rack: made(
    (P, r) => {
      for (const s of [-1, 1])
        for (const z of [-0.35, 0.35])
          P.tube(
            [
              [s * 0.9, -0.1, z],
              [s * 0.86, 1.3, z * 0.2],
              [s * 0.83, 2.0, -z * 0.5],
            ],
            [0.05, 0.045, 0.03],
            6,
            4,
            2,
            r.next(),
          );
      P.tube(
        [
          [-1.15, 1.82, 0],
          [0, 1.74, 0],
          [1.15, 1.84, 0],
        ],
        [0.045, 0.05, 0.04],
        7,
        4,
        2,
      );
      for (let k = 0; k < 5; k++) {
        const x = -0.7 + k * 0.32;
        if (k === 2) continue;
        P.blade(
          [
            [x, 1.76, 0],
            [x + 0.02, 1.4, 0.03],
            [x - 0.02, 1.05, 0.02],
          ],
          [0.09, 0.15, 0.03],
          [1, 0, 0],
          r.next(),
          { pal: k % 2 ? 10 : 11, flutter: 0.4 },
        );
      }
    },
    1,
    2.0,
  ),
  // where the old woman sleeps: poles, a hide thrown over them, a dark way in
  tent: made(
    (P, r) => {
      P.tube(
        [
          [0, -0.1, 0],
          [0, 0.5, 0],
          [0, 1.25, 0],
          [0, 1.95, 0],
          [0, 2.25, 0],
        ],
        [1.5, 1.22, 0.74, 0.27, 0.12],
        22,
        10,
        1,
        0.35,
        0.05,
      );
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * 6.283 + 0.25,
          c = Math.cos(a),
          s = Math.sin(a),
          o = r.range(0.28, 0.42);
        P.tube(
          [
            [c * 1.56, -0.1, s * 1.56],
            [c * 0.8, 1.2, s * 0.8],
            [-c * 0.02, 2.2, -s * 0.02],
            [-c * o, 2.2 + r.range(0.45, 0.8), -s * o],
          ],
          [0.05, 0.045, 0.04, 0.025],
          6,
          4,
          2,
          r.next(),
        );
      }
      /* the way in, and the flap folded back from it */ P.blade(
        [
          [0, 0.02, 1.5],
          [0, 0.7, 1.13],
          [0, 1.42, 0.66],
        ],
        [0.52, 0.4, 0.02],
        [1, 0, 0],
        0.4,
        { pal: 13, fold: 0 },
      );
      P.tube(
        [
          [0.56, 0.0, 1.5],
          [0.44, 0.7, 1.16],
          [0.04, 1.48, 0.68],
        ],
        [0.15, 0.13, 0.04],
        8,
        12,
        1,
        0.6,
      );
      for (let k = 0; k < 6; k++) {
        const a = [2.2, 2.9, 0.7, 0.15, 4.1, 5.3][k]!,
          y = [0.7, 1.25, 0.62, 1.2, 0.9, 1.0][k]!,
          R = 1.42 - y * 0.57;
        P.blob([Math.cos(a) * R, y, Math.sin(a) * R], [0.2, 0.24, 0.2], r, 0.1, 11, -9, 4);
      }
    },
    1,
    2.9,
  ),
  // a hide stretched in a frame to dry
  hideframe: made(
    (P, r) => {
      for (const s of [-1, 1])
        P.tube(
          [
            [s * 0.98, -0.1, 0.06],
            [s * 0.94, 1.0, 0],
            [s * 0.9, 2.05, -0.05],
          ],
          [0.06, 0.05, 0.035],
          7,
          4,
          2,
          r.next(),
        );
      for (const y of [0.32, 1.84])
        P.tube(
          [
            [-1.14, y, 0],
            [0, y + 0.04, 0.02],
            [1.14, y - 0.02, 0],
          ],
          [0.04, 0.045, 0.035],
          7,
          4,
          2,
          r.next(),
        );
      const e: P3[] = Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * 6.283,
          q = 1 + 0.16 * Math.cos(a * 4) + 0.05 * Math.sin(a * 7);
        return [Math.cos(a) * 0.66 * q, 1.08 + Math.sin(a) * 0.55 * q, 0.02];
      });
      for (let i = 0; i < 16; i++) P.quad([0, 1.08, 0.05], [0, 1.08, 0.05], e[i]!, e[(i + 1) % 16]!, [0, 0, 1], 11, 1);
      for (const [x, y, k] of [
        [-0.2, 1.25, 0.15],
        [0.24, 0.95, 0.12],
        [0.12, 1.36, 0.08],
      ] as const)
        P.blob([x, y, 0.06], [k, k * 1.2, 0.015], r, 0.1, 12, -9, 3);
      for (const [x, y] of [
        [-0.95, 1.78],
        [0.92, 1.78],
        [-0.96, 0.4],
        [0.95, 0.4],
      ] as const)
        P.tube(
          [
            [x, y, 0.02],
            [x * 0.6, 1.08 + (y - 1.08) * 0.66, 0.03],
          ],
          [0.014, 0.014],
          5,
          12,
        );
    },
    1,
    2.1,
  ),
  // where wigs are made: a wooden head with half a head of hair, tufts waiting, a bone needle
  bench: made(
    (P, r) => {
      for (const s of [-1, 1]) P.blob([s * 0.62, 0.2, 0], [0.2, 0.3, 0.32], r, 0.12, 6, -0.1, 4);
      P.tube(
        [
          [-1.06, 0.55, 0],
          [-1.0, 0.55, 0],
          [1.0, 0.57, 0],
          [1.06, 0.57, 0],
        ],
        [0.05, 0.3, 0.3, 0.05],
        9,
        4,
        2,
        r.next(),
      );
      P.tube(
        [
          [-0.42, 0.75, 0],
          [-0.42, 0.98, 0],
        ],
        [0.07, 0.06],
        7,
        4,
      );
      P.blob([-0.42, 1.18, 0], [0.24, 0.27, 0.25], r, 0.02, 10, -9, 6);
      for (let k = 0; k < 9; k++) {
        const a = 1.7 + k * 0.38,
          c = Math.cos(a),
          s = Math.sin(a);
        P.tube(
          [
            [-0.42 + c * 0.06, 1.45, s * 0.06],
            [-0.42 + c * 0.24, 1.34, s * 0.25],
            [-0.42 + c * 0.31, 1.12, s * 0.32],
            [-0.42 + c * 0.32, 0.92, s * 0.33],
          ],
          [0.05, 0.09, 0.08, 0.006],
          6,
          16,
          1,
          r.next(),
        );
      }
      for (let k = 0; k < 4; k++)
        P.blob([0.15 + k * 0.17, 0.87, r.range(-0.12, 0.12)], [0.1, 0.06, 0.12], r, 0.25, k % 2 ? 16 : 11, -9, 3);
      P.tube(
        [
          [0.62, 0.9, 0.22],
          [0.92, 0.92, 0.1],
        ],
        [0.03, 0.008],
        6,
        9,
      );
    },
    1,
    1.5,
  ),
  woodpile: made(
    (P, r) => {
      for (const [x, y] of [
        [-0.3, 0.13],
        [0, 0.13],
        [0.3, 0.13],
        [-0.15, 0.37],
        [0.15, 0.37],
        [0, 0.6],
      ] as const) {
        const L = r.range(0.5, 0.66),
          o = r.range(-0.06, 0.06);
        P.tube(
          [
            [x + o, y, -L],
            [x + o, y, -L + 0.01],
            [x - o, y, L - 0.01],
            [x - o, y, L],
          ],
          [0.01, 0.135, 0.14, 0.01],
          9,
          4,
          2,
          r.next(),
        );
        P.blob([x - o, y, L], [0.105, 0.105, 0.015], r, 0, 10, -9, 3);
      }
    },
    1,
    0.8,
  ),
  bones: made(
    (P, r) => {
      for (let k = 0; k < 5; k++) {
        const z = -0.9 + k * 0.42,
          h = 1.25 - Math.abs(k - 2) * 0.16;
        for (const s of [-1, 1])
          P.tube(
            [
              [s * 0.12, 0.05, z],
              [s * 0.62, h * 0.55, z + 0.05],
              [s * 0.42, h, z + 0.16],
              [s * 0.1, h * 1.05, z + 0.24],
            ],
            [0.07, 0.07, 0.055, 0.02],
            7,
            9,
            1,
            r.next(),
          );
      }
      P.tube(
        [
          [0, 0.12, -1.3],
          [0, 0.14, 0],
          [0, 0.1, 1.1],
        ],
        [0.05, 0.11, 0.08],
        8,
        9,
      );
      P.blob([0.1, 0.32, 1.5], [0.36, 0.3, 0.46], r, 0.12, 9, -9, 5);
      for (const s of [-1, 1]) P.blob([0.1 + s * 0.2, 0.42, 1.78], [0.09, 0.1, 0.07], r, 0, 13, -9, 2);
    },
    1,
    1.2,
  ),
  stool: made((P, r) => {
    P.blob([0, 0.2, 0], [0.34, 0.24, 0.3], r, 0.08, 6, -0.1, 5);
    P.blob([0, 0.42, 0], [0.3, 0.07, 0.27], r, 0.1, 11, -9, 4);
  }),
  rug: made(
    (P, r) => {
      const n = 14,
        ring: P3[] = Array.from({ length: n }, (_, i) => {
          const a = (i / n) * 6.283,
            q = 1 + 0.1 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 7);
          return [Math.cos(a) * 1.15 * q, 0.045, Math.sin(a) * 0.82 * q];
        });
      for (let i = 0; i < n; i++) P.quad([0, 0.06, 0], [0, 0.06, 0], ring[(i + 1) % n]!, ring[i]!, [0, 1, 0], 11, 1);
      for (let k = 0; k < 9; k++) {
        const a = r.range(0, 6.28),
          d = r.range(0.2, 0.75);
        P.blob([Math.cos(a) * d, 0.055, Math.sin(a) * d * 0.7], [0.09, 0.012, 0.07], r, 0.1, 12, -9, 3);
      }
    },
    1,
    0.2,
  ),
  // a bowl: a bed of straw, a thick woven rim, leaves tucked in for comfort. Lower in front, so that his feet stay clear
  nest: made(
    (P, r) => {
      const E = 0.82,
        rise = (a: number) => 0.62 + 0.38 * clamp(0.5 - Math.sin(a) * 0.9),
        at = (a: number, R: number, y: number): P3 => [Math.cos(a) * R, y, Math.sin(a) * R * E];
      P.blob([0, -0.02, 0], [1.62, 0.07, 1.62 * E], r, 0.02, 10, -0.1, 7);
      for (let k = 0; k < 90; k++) {
        const a = r.range(0, 6.28),
          d = Math.sqrt(r.next()) * 1.35,
          t = a + r.range(1.0, 2.2),
          L = r.range(0.18, 0.36),
          x = Math.cos(a) * d,
          z = Math.sin(a) * d * E,
          c = Math.cos(t) * L,
          s = Math.sin(t) * L;
        P.blade(
          [
            [x - c, 0.055, z - s],
            [x, 0.085, z],
            [x + c, 0.055, z + s],
          ],
          [0.008, 0.03, 0.006],
          [-s, 0.1, c],
          r.next(),
          { pal: k % 4 ? 12 : 4, flutter: 0 },
        );
      }
      for (let k = 0; k < 64; k++) {
        const lay = k / 64,
          a = k * 2.4 + r.range(-0.2, 0.2),
          L = r.range(0.5, 0.85),
          up = lay * 0.3,
          R = 1.72 - 0.16 * Math.abs(lay - 0.45) + r.range(-0.07, 0.07),
          w = r.range(0.045, 0.075),
          h = rise(a),
          cr = r.range(-0.07, 0.07);
        P.tube(
          [0, 0.33, 0.67, 1].map((t) =>
            at(a + L * (t - 0.5), R + cr * (t - 0.5) * 2 + (t === 0 || t === 1 ? 0.05 : 0), 0.05 + up * h + cr * (0.5 - t) * 0.8),
          ),
          [w * 0.45, w, w, w * 0.35],
          6,
          [4, 12, 10, 4, 12][k % 5]!,
          1,
          r.next(),
        );
      }
      for (let k = 0; k < 11; k++) {
        const a = (k / 11) * 6.283 + r.range(-0.2, 0.2),
          h = rise(a) * 0.36,
          L = r.range(0.42, 0.6);
        P.blade(
          [
            at(a, 1.45, h * 0.7),
            at(a + 0.05, 1.68, h + 0.1),
            at(a + 0.09, 1.68 + L * 0.55, h * 0.75),
            at(a + 0.12, 1.68 + L, 0.05),
          ],
          [0.05, 0.15, 0.13, 0.008],
          [-Math.sin(a), 0, Math.cos(a)],
          r.next(),
          { pal: k % 3 ? 1 : 8, flutter: 0.3, fold: 0.2 },
        );
      }
    },
    1,
    0.5,
  ),
  stand: made(
    (P, r) => {
      P.tube(
        [
          [0, -0.1, 0],
          [0.03, 0.7, 0],
          [0, 1.25, 0],
        ],
        [0.06, 0.045, 0.04],
        7,
        4,
        2,
        r.next(),
      );
      for (const s of [-1, 1])
        P.tube(
          [
            [0, 0.8, 0],
            [s * 0.2, 1.05, 0],
          ],
          [0.035, 0.02],
          6,
          4,
          2,
        );
      for (let k = 0; k < 6; k++) {
        const s = r.range(0.1, 0.17);
        P.blob([Math.cos(k) * 0.24, s * 0.5, Math.sin(k) * 0.24], [s, s * 0.8, s], r, 0.15, 6, -0.1, 3);
      }
    },
    1,
    1.3,
  ),
  /* the high fruit hangs on it. It leads up out of the picture and stays when the tree fades, or the fruit would hang from nothing */ vine: liana(made(
    (P, r) => {
      P.blade(
        [
          [0, 17, 0],
          [0.12, 9, 0.05],
          [0, 5.35, 0],
        ],
        [0.07, 0.065, 0.05],
        [1, 0, 0],
        r.next(),
        { pal: 8, flutter: 0.2, fold: 0 },
      );
      for (let k = 0; k < 9; k++) {
        const y = 5.5 + k * 0.36,
          a = r.range(0, 6.28);
        P.blade(
          [
            [0.05, y, 0],
            [Math.cos(a) * 0.18, y + 0.05, Math.sin(a) * 0.18],
            [Math.cos(a) * 0.34, y - 0.08, Math.sin(a) * 0.34],
          ],
          [0.02, 0.07, 0.004],
          [-Math.sin(a), 0, Math.cos(a)],
          r.next(),
          { pal: 8 },
        );
      }
    },
    1,
    3,
  )),
  hoard: made(
    (P, r) => {
      for (let k = 0; k < 13; k++) {
        const a = k * 2.4,
          d = 0.22 * Math.sqrt(k),
          s = r.range(0.15, 0.26);
        P.blob([Math.cos(a) * d, s * 0.8, Math.sin(a) * d], [s, s * 1.08, s], r, 0.03, [6, 9, 10, 6][k % 4]!, -9, 5);
      }
    },
    1,
    0.5,
  ),
  reeds: {
    hides: true,
    look: { stiff: 0, tall: 1.9, veins: 0, hull: 0 },
    variants: 3,
    radius: 0.7,
    tints: [1, 8, 0],
    build: (P: Pen, r: Rng) => {
      for (let k = 0; k < 30; k++) {
        const y = r.range(0, 6.28),
          L = r.range(0.35, 0.95),
          h = r.range(1.35, 2.35),
          q = r.range(0, 0.42);
        P.blade(
          arc(y, L, h, r.range(0.15, 0.7), 6, 0, q),
          [0.05, 0.075, 0.085, 0.08, 0.06, 0.035, 0.004],
          [-Math.sin(y), 0, Math.cos(y)],
          r.next(),
          { fold: 0.22 },
        );
      }
      for (let k = 0; k < 3; k++) {
        const y = r.range(0, 6.28),
          h = r.range(2.1, 2.6);
        P.tube(
          [
            [Math.cos(y) * 0.2, 0, Math.sin(y) * 0.2],
            [Math.cos(y) * 0.3, h * 0.8, Math.sin(y) * 0.3],
            [Math.cos(y) * 0.34, h, Math.sin(y) * 0.34],
          ],
          [0.016, 0.014, 0.012],
          5,
          1,
        );
        P.tube(
          [
            [Math.cos(y) * 0.33, h - 0.05, Math.sin(y) * 0.33],
            [Math.cos(y) * 0.34, h + 0.12, Math.sin(y) * 0.34],
            [Math.cos(y) * 0.35, h + 0.3, Math.sin(y) * 0.35],
          ],
          [0.03, 0.06, 0.004],
          7,
          10,
        );
      }
    },
  },
});
/** Trunk top runs out into a tapering bud with a few upright, half-rolled young fronds. */
function heart(P: Pen, r: Rng, x: number, y: number, z: number, R: number) {
  P.tube(
    [
      [x, y - 0.06, z],
      [x, y + 0.1, z],
      [x, y + 0.3, z],
      [x, y + 0.42, z],
    ],
    [R * 1.05, R * 1.15, R * 0.55, 0.004],
    9,
    4,
    2,
    r.next(),
  );
  const Q = new Pen();
  for (let k = 0; k < 4; k++)
    frond(Q, r, k * 1.7 + r.range(-0.3, 0.3), r.range(0.7, 1.0), r.range(1.0, 1.4), 0.1, 5, 0.2, 0, -1, 0.02);
  merge(P, Q, x, y + 0.12, z);
}
export function merge(P: Pen, Q: Pen, x: number, y: number, z: number) {
  const o = P.p.length / 3;
  for (let i = 0; i < Q.p.length; i += 3) P.p.push(Q.p[i]! + x, Q.p[i + 1]! + y, Q.p[i + 2]! + z);
  for (const v of Q.n) P.n.push(v);
  for (const v of Q.l) P.l.push(v);
  for (const v of Q.f) P.f.push(v);
  for (const v of Q.i) P.i.push(v + o);
}
