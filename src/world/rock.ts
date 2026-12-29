import * as THREE from 'three';
import { Rng, clamp, lerp, smooth } from '../core/rng';
import { inside, noise2 } from './ground';
import { FALLS, HALL, MOUNTAIN, MOUTH, TARN } from './lines';
/** The mountain as a solid: masses that stand side by side and behind each other, with the mouth, the hall and the tunnel cut out of them, and then a skin laid round what is left. */
/* ------------------------------------------------ noise */
const N = 32,
  LAT = (() => {
    const r = new Rng(4711);
    return Float32Array.from({ length: N ** 3 }, () => r.next());
  })();
/** 0..1, smooth, in space */
export const noise3 = (x: number, y: number, z: number) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  let u = x - i,
    v = y - j,
    w = z - k;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const at = (a: number, b: number, c: number) => LAT[(((k + c) & 31) << 10) | (((j + b) & 31) << 5) | ((i + a) & 31)]!,
    q = (c: number) => (at(0, 0, c) * (1 - u) + at(1, 0, c) * u) * (1 - v) + (at(0, 1, c) * (1 - u) + at(1, 1, c) * u) * v;
  return q(0) * (1 - w) + q(1) * w;
};
/* ------------------------------------------------ how the rock is made */
/** thickness of the beds from below; thin ones are soft and lie further back */
const BEDS = [1.5, 0.8, 2.0, 1.2, 0.7, 2.3, 1.0, 1.7, 0.7, 2.5, 1.3, 0.8, 1.9, 1.1, 2.2, 0.8, 1.6, 2.4],
  FROM = BEDS.reduce<number[]>((a, b) => [...a, a[a.length - 1]! + b], [-1.2]);
/** which bed, and how far up in it: 3.25 is a quarter up in the fourth */
export const bedAt = (y: number) => {
  let i = 0;
  while (i < BEDS.length - 1 && y > FROM[i + 1]!) i++;
  return i + clamp((y - FROM[i]!) / BEDS[i]!, 0, 0.9999);
};
/** the beds are not level: they lean to the east and sag */
export const lean = (x: number, z: number) => 0.06 * (x - 20) + 3.4 * (noise3(x * 0.05, 3.3, z * 0.05) - 0.5);
/** how far the surface stands out there, in metres */
export const relief = (x: number, y: number, z: number) => {
    const b = bedAt(y - lean(x, z)),
      i = Math.floor(b),
      t = BEDS[i]!,
      e = Math.min(b - i, 1 - b + i) * t,
      /* a rounded rim above and below, a groove between two */ k = Math.sqrt(clamp(e / 0.42)),
      hard = smooth(0.7, 1.8, t),
      /* every bed breaks off along its own line */ br = noise3(x * 0.24 + i * 5.1, i * 2.3, z * 0.24),
      o = lerp(-0.6, 0.35, hard) + 1.5 * (smooth(0.32, 0.62, br) - 0.5) + 0.5 * (noise3(x * 0.55 + i * 3.7, i, z * 0.55) - 0.5),
      /* and water has cut gullies down through all of them */ g = Math.abs(noise3(x * 0.13 + 4, y * 0.02, z * 0.13 + 8) - 0.5) * 2;
    return lerp(-0.7, o, k) - 1.9 * (1 - smooth(0, 0.2, g)) + 0.2 * (noise3(x * 0.7, y * 0.4, z * 0.7) - 0.5);
};
/** how much wider a mass is at the top, how softly two grow together, round or square, its rim */
const OVER = 0.2,
  SOFT = 0.25,
  SQUARE = 2.4,
  RIM = 0.7;
/* ------------------------------------------------ the masses */
interface Mass {
  x: number;
  z: number;
  r: number;
  top: number;
  over: number;
  /** its turn */ c: number;
  s: number;
  id: number;
}
const west = (x: number) => 0.27 + 0.73 * smooth(-19, 5, x);
/** the line round the mountain's foot */
export const round = () => {
  const c = new THREE.CatmullRomCurve3(
    MOUNTAIN.map((p) => new THREE.Vector3(p.x, 0, p.z)),
    true,
    'centripetal',
  );
  c.arcLengthDivisions = 1200;
  return c;
};
const masses = (): Mass[] => {
  const rng = new Rng(77),
    o: Mass[] = [],
    c = round(),
    put = (x: number, z: number, r: number, top: number, over = 1) => {
      const a = rng.range(-0.5, 0.5);
      /* a terrace ends where a bed ends */ const l = lean(x, z),
        y = FROM.reduce((b, q) => (Math.abs(q + l - top * west(x)) < Math.abs(b - top * west(x)) ? q + l : b), 99);
      o.push({ x, z, r, top: y, over: over * OVER * r, c: Math.cos(a), s: Math.sin(a), id: o.length });
    };
  const L = c.getLength(),
    row = (step: number, inn: number, r: [number, number], top: [number, number]) => {
      for (let s = rng.range(0, step); s < L; ) {
        const p = c.getPointAt(s / L),
          t = c.getTangentAt(s / L),
          R = rng.range(...r),
          d = inn + R * 0.96;
        let nx = -t.z,
          nz = t.x;
        if (inside(p.x + nx, p.z + nz, MOUNTAIN) > 0) [nx, nz] = [-nx, -nz];
        const x = p.x + nx * d,
          z = p.z + nz * d,
          /* the mouth and the gate have masses of their own */ own =
            (inn < 1 && Math.abs(p.x - 20.3) < 9.5 && p.z > -95) || (inn < 1 && p.x > 40 && Math.abs(p.z + 98) < 7) || Math.abs(p.x - FALLS.x) < 2.2 && inn < 1 && p.z > -95;
        if (!own && inside(x, z, MOUNTAIN) < -R * 0.5) put(x, z, R, rng.range(...top));
        s += R * rng.range(1.35, 1.95);
      }
    };
  /* over the mouth one that leans far out, and one on each side that carries it */
  put(20.9, -89.6, 6.0, 12.6, 1.5);
  put(13.4, -87.6, 3.9, 8.6);
  put(27.3, -87.4, 3.7, 7.6);
  put(10.4, -88.4, 3.6, 12.2);
  put(29.6, -90.2, 4.4, 13.6);
  put(37.6, -88.6, 3.8, 11.4);
  /* two that stand out from the foot */ put(2.6, -83.4, 3.0, 6.2, 1.4);
  put(38.8, -83.6, 2.9, 5.4, 1.4);
  /* and on both sides of the gate */ put(45.2, -91.2, 3.4, 9.4);
  put(45.0, -105.6, 3.6, 11.8);
  put(43.8, -98.4, 4.6, 14.2, 1.3);
  row(4, 0, [2.8, 4.4], [6.5, 12.5]);
  row(5, 5.5, [3.8, 5.4], [12.5, 17.5]);
  row(6, 10.5, [4.6, 6.4], [17.5, 22.5]);
  return o;
};
const massAt = (m: Mass, x: number, y: number, z: number) => {
  const dx = x - m.x,
    dz = z - m.z,
    a = Math.abs(dx * m.c - dz * m.s),
    b = Math.abs(dx * m.s + dz * m.c),
    q = (a ** SQUARE + b ** SQUARE) ** (1 / SQUARE),
    t = y / Math.max(2, m.top),
    /* narrow above its foot, widest just under its rim */ R = m.r - 0.35 * m.over * Math.sin(clamp(t * 2.2) * Math.PI) + m.over * smooth(0.45, 0.85, t),
    u = q - R + RIM,
    v = y - m.top + RIM;
  return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - RIM;
};
/* ------------------------------------------------ what is cut out */
const arch = (a: number, y: number, w: number, h: number) =>
  ((Math.pow(Math.abs(a) / w, 2.6) + Math.pow(Math.max(0, y) / h, 2.6)) ** (1 / 2.6) - 1) * Math.min(w, h) * 0.9;
/** the way in: wide and high outside, narrower further in, never quite the same on both sides */
const throat = (x: number, y: number, z: number) => {
  if (z < -95 || z > -76) return 9;
  const out = smooth(-88, -82.5, z),
    cx = MOUTH.x + 0.3 - 0.35 * Math.max(0, -87 - z),
    n = 1.1 * (noise3(x * 0.22, y * 0.22 + 5, z * 0.22) - 0.5);
  return arch(x - cx, y + 0.4, 4.6 + 2.6 * out, 6.6 + 2.6 * out) + n;
};
const hall = (x: number, y: number, z: number) => {
  const q = Math.hypot(x - clamp(x, HALL.a.x, HALL.b.x), z + 100.6) - 12;
  /* a vault: lower towards its edges, so that it never comes near the outside */ return Math.max(q, y - 8.6 + 4 * smooth(-5, 0, q));
};
const tunnel = (x: number, y: number, z: number) => (x < 34 || x > 56 ? 9 : arch(z + 98.2, y + 0.4, 4.3 + 0.8 * smooth(45, 50, x), 6.4 + smooth(45, 50, x)));
/** where the fall comes down nothing may stand before it */
const chute = (x: number, z: number) => Math.max(Math.abs(x - FALLS.x) - 1.7, -85.6 - z);
/* ------------------------------------------------ where the water comes down */
/** the water up there, and how high it lies */ const LAKE = 19.3,
  /** the slab it leaves the mountain over: how high, how far out */ SILL = 12.4,
  BRINK = -84.9;
/** The rock of A with the work of the water on it. It touches nothing further than a few metres from the fall. */
const washed = (d: number, x: number, y: number, z: number) => {
  const t = Math.hypot(x - TARN.x, z - TARN.z) - TARN.r;
  if (t < 3 && y > LAKE - 4) {
    /* the tarn lies in a flat place of its own */ d = Math.min(d, Math.max(t - 1.6, y - LAKE - 0.25));
    d = Math.max(d, -Math.max(t - 1.2, LAKE + 0.25 - y), -(Math.hypot(Math.max(0, t + 2.6), (y - LAKE - 0.2) * 3.2) - 2.6) / 2);
  }
  const side = x - FALLS.x;
  if (side < -5.8 || side > 10 || z < -101) return d;
  const n = noise3(x * 0.35, y * 0.4, z * 0.35) - 0.5,
    /* a shallow bend behind the water: the beds go back in it and come out again on the other side */ back =
      side > 0
        ? lerp(lerp(-86.2, -84.3, smooth(0.8, 5.5, side)), -78.5, smooth(7.2, 9.8, side))
        : lerp(-86.2, -83.1, smooth(0.4, 5.8, -side)),
    left = smooth(1, 4, -side);
  if (y < 12.5 && z > -90) {
    const bed = relief(x, y, z) * (0.2 + 0.45 * left),
      round = (a: number, b: number, w: number) => {
        const h = Math.max(0, w - Math.abs(a - b)) / w;
        return Math.max(a, b) + (h * h * w) / 4;
      };
    d = round(d, -Math.max(back + 0.8 * n + bed - z, y - 10.9 + 0.06 * side * side), 0.9);
    /* old hollows in it are filled, less and less to the left, where they are A's own */ const fill = Math.max(
      z - back + 0.15 - 0.4 * n - bed + 1.6 * smooth(2.5, 5.4, -side),
      y - 10.6,
      -88.6 - z,
      -5.5 - side,
      side - 7.4,
    );
    d = -round(-d, -fill, 0.7);
  }
  /* over it a slab stands out, broken off on the left and on the right */ const top = SILL + 0.1 * n,
    qu = (Math.abs((side + 0.3) / 3.7) ** 4 + Math.abs((z + 89.4) / (89.4 + BRINK)) ** 4) ** 0.25 * 3.9 - 3.9 + 0.45,
    qv = Math.abs(y - (top - 0.85)) - 0.85 + 0.45,
    q = Math.hypot(Math.max(qu, 0), Math.max(qv, 0)) + Math.min(Math.max(qu, qv), 0) - 0.45 + 0.15 * n;
  d = Math.min(d, q);
  /* and the water comes out of a cleft above it */ const up = (y - SILL) / 4.4,
    cleft = Math.max(Math.abs(side + 0.25 * up + 0.5 * n) - 1.15 * Math.sqrt(Math.max(0, 1 - up * up)), SILL - y, up * 4.4 - 4.4, -93 - z);
  return Math.max(d, -cleft);
};
/* ------------------------------------------------ the solid */
/** metres in from the foot at which the core begins, by height */
const CORE: [number, number][] = [
  [-2, 0.7],
  [4, 1.7],
  [6.5, 4],
  [11, 5.4],
  [13, 8.4],
  [16, 10],
  [20, 15],
  [24, 24],
];
const core = (y: number) => {
  for (let i = 1; i < CORE.length; i++)
    if (y < CORE[i]![0]) {
      const [a, b] = [CORE[i - 1]!, CORE[i]!];
      return lerp(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0])));
    }
  return 24;
};
export const solid = () => {
  const all = masses(),
    k = SOFT;
  /** negative in the rock. near: only these masses */
  const plain = (x: number, y: number, z: number, near = all) => {
    let d = core(y / west(x)) + inside(x, z, MOUNTAIN);
    for (const m of near) {
      const q = massAt(m, x, y, z),
        h = Math.max(0, k - Math.abs(d - q)) / k;
      d = Math.min(d, q) - h * h * k * 0.25;
    }
    const cut = Math.min(throat(x, y, z), hall(x, y, z), tunnel(x, y, z), chute(x, z)),
      e = Math.max(d, -cut),
      /* the lip is worn round */ h = Math.max(0, 0.9 - Math.abs(d + cut)) / 0.9;
    d = e + h * h * 0.9 * 0.25;
    /* near the ground it keeps to the line where he is stopped */ const low = smooth(0.4, 4.5, y);
    return Math.abs(d) > 3 ? d : d - relief(x, y, z) * lerp(0.5, 1, low);
  };
  const f = (x: number, y: number, z: number, near = all) => {
    const d = washed(plain(x, y, z, near), x, y, z);
    /* west of the mouth the gullies must not reach through to the hall */ return x < 13.5 && z < -86 && z > -92 && y < 10
      ? Math.min(d, Math.max(Math.abs(z + 89.1) - 0.8, Math.abs(x - 5) - 7.5, y - 8.5))
      : d;
  };
  const near = (x: number, y: number, z: number, r: number) =>
    all.filter((m) => Math.hypot(x - m.x, z - m.z) - m.r - m.over < r && y - m.top < r);
  return { f, near, all };
};
/* ------------------------------------------------ the skin */
type F = (x: number, y: number, z: number, near?: any) => number;
/** a solid and the box it is looked for in */
export interface Body {
  f: F;
  /** whatever of it may reach a ball there; handed on to f */ near: (x: number, y: number, z: number, r: number) => unknown;
  cell: number;
  low: readonly [number, number, number];
  size: readonly [number, number, number];
  /** how far in from the light */ deep: (x: number, y: number, z: number) => number;
  /** by how much its beds lie higher in the ground than the mountain's */ lift?: (x: number) => number;
  /** which of its beds, if they are not as thick as the mountain's */ bed?: (x: number, y: number, z: number) => number;
  /** 1 at the edge of hot water, 0 where none is near */ hot?: (x: number, y: number, z: number) => number;
}
const mountain = (): Body => ({
  ...solid(),
  cell: 0.32,
  low: [-26, -1.3, -123],
  size: [82, 27, 44],
  deep: (x, y, z) => {
    const cut = Math.min(throat(x, y, z), hall(x, y, z), tunnel(x, y, z));
    return cut < 1.6 ? Math.min(smooth(-84, -89.5, z), smooth(48.5, 42, x)) * /* a cleft outside that comes near the hall is not in it */ (x < 12 ? smooth(1.2, 0.5, cut) * smooth(-88.5, -90, z) : 1) : 0;
  },
});
export interface Skin {
  geo: THREE.BufferGeometry;
  ms: number;
}
/** Surface nets: one corner in every cell the surface passes through. Only looked for where it can be. */
export function skin(body = mountain()): Skin {
  const t0 = performance.now(),
    { f, near, cell: CELL, low: LOW, size: SIZE, deep: inward, lift = () => 0, hot = () => 0, bed: layer = (x, y, z) => bedAt(y + lift(x) - lean(x, z)) } = body,
    B = 8,
    nx = Math.ceil(SIZE[0] / CELL / B) * B,
    ny = Math.ceil(SIZE[1] / CELL / B) * B,
    nz = Math.ceil(SIZE[2] / CELL / B) * B,
    X = nx + 1,
    Y = ny + 1,
    V = new Float32Array(X * Y * (nz + 1)).fill(9),
    at = (i: number, j: number, k: number) => (k * Y + j) * X + i,
    half = (B * CELL) / 2,
    /* the relief moves the surface by up to three metres, so it is looked for that much further out */ reach = half * 1.75 + 3.4,
    blocks: [number, number, number][] = [],
    P = (i: number, j: number, k: number) => [LOW[0] + i * CELL, LOW[1] + j * CELL, LOW[2] + k * CELL] as const;
  for (let k = 0; k < nz; k += B)
    for (let j = 0; j < ny; j += B)
      for (let i = 0; i < nx; i += B) {
        const [x, y, z] = P(i, j, k),
          l = near(x + half, y + half, z + half, reach + 1),
          d = f(x + half, y + half, z + half, l),
          hit = Math.abs(d) < reach;
        if (hit) blocks.push([i, j, k]);
        for (let c = k; c <= k + B; c++)
          for (let b = j; b <= j + B; b++)
            for (let a = i; a <= i + B; a++) {
              const q = at(a, b, c);
              if (!hit) {
                if (V[q] === 9) V[q] = d < 0 ? -9 : 8.9;
              } else if (Math.abs(V[q]!) > 8.8) V[q] = f(LOW[0] + a * CELL, LOW[1] + b * CELL, LOW[2] + c * CELL, l);
            }
      }
  const id = new Int32Array(X * Y * (nz + 1)).fill(-1),
    pos: number[] = [],
    idx: number[] = [],
    E: [number, number][] = [];
  for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  const g = [0, 0, 0, 0, 0, 0, 0, 0];
  for (const [bi, bj, bk] of blocks)
    for (let k = bk; k < bk + B; k++)
      for (let j = bj; j < bj + B; j++)
        for (let i = bi; i < bi + B; i++) {
          let m = 0;
          for (let c = 0; c < 8; c++) {
            g[c] = V[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]!;
            if (g[c]! < 0) m |= 1 << c;
          }
          if (m === 0 || m === 255) continue;
          let n = 0,
            x = 0,
            y = 0,
            z = 0;
          for (const [a, b] of E) {
            if (((m >> a) & 1) === ((m >> b) & 1)) continue;
            const t = g[a]! / (g[a]! - g[b]!);
            x += lerp(a & 1, b & 1, t);
            y += lerp((a >> 1) & 1, (b >> 1) & 1, t);
            z += lerp(a >> 2, b >> 2, t);
            n++;
          }
          id[at(i, j, k)] = pos.length / 3;
          pos.push(LOW[0] + (i + x / n) * CELL, LOW[1] + (j + y / n) * CELL, LOW[2] + (k + z / n) * CELL);
        }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, b, c, d);
    else idx.push(a, b, c, b, d, c);
  };
  for (const [bi, bj, bk] of blocks)
    for (let k = bk; k < bk + B; k++)
      for (let j = bj; j < bj + B; j++)
        for (let i = bi; i < bi + B; i++) {
          const s = V[at(i, j, k)]! < 0;
          if (j && k && V[at(i + 1, j, k)]! < 0 !== s) quad(id[at(i, j - 1, k - 1)]!, id[at(i, j, k - 1)]!, id[at(i, j - 1, k)]!, id[at(i, j, k)]!, !s);
          if (i && k && V[at(i, j + 1, k)]! < 0 !== s) quad(id[at(i - 1, j, k - 1)]!, id[at(i - 1, j, k)]!, id[at(i, j, k - 1)]!, id[at(i, j, k)]!, !s);
          if (i && j && V[at(i, j, k + 1)]! < 0 !== s) quad(id[at(i - 1, j - 1, k)]!, id[at(i, j - 1, k)]!, id[at(i - 1, j, k)]!, id[at(i, j, k)]!, !s);
        }
  const n = pos.length / 3,
    nor = new Float32Array(n * 3),
    inf = new Float32Array(n * 4),
    bed = new Float32Array(n),
    e = 0.25;
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3]!,
      y = pos[i * 3 + 1]!,
      z = pos[i * 3 + 2]!,
      l = near(x, y, z, 5),
      d = f(x, y, z, l);
    let a = f(x + e, y, z, l) - f(x - e, y, z, l),
      b = f(x, y + e, z, l) - f(x, y - e, z, l),
      c = f(x, y, z + e, l) - f(x, y, z - e, l);
    const L = Math.hypot(a, b, c) || 1;
    [a, b, c] = [a / L, b / L, c / L];
    nor.set([a, b, c], i * 3);
    /* how much rock stands round it: 0 out in the open, 1 deep in a fold */ let o = 0;
    for (const [r, w] of [
      [0.6, 0.35],
      [1.5, 0.35],
      [3.2, 0.3],
    ] as const)
      o += w * clamp(1 - (f(x + a * r, y + b * r + 0.15 * r, z + c * r, l) - d) / r);
    const deep = inward(x, y, z);
    inf.set([o, deep, noise2(x * 0.09, z * 0.09), hot(x, y, z)], i * 4);
    bed[i] = layer(x, y, z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('aRock', new THREE.BufferAttribute(inf, 4));
  geo.setAttribute('aBed', new THREE.BufferAttribute(bed, 1));
  geo.setIndex(idx);
  return { geo, ms: performance.now() - t0 };
}
/** The water. Each: height, z, half its width. The tarn on top; and what comes out of the cleft and falls clear of the rock, down to a little above the river, which it joins in a curve (brook.ts). */
export const water = () => {
  const { f } = solid(),
    R = (v: number) => Math.round(v * 1000) / 1000,
    tarn: number[][] = [],
    fall: number[][] = [];
  for (let i = 0; i <= 10; i++) {
    const u = -Math.cos((i / 10) * Math.PI);
    tarn.push([LAKE, TARN.z + u * TARN.r, Math.max(0.6, Math.sqrt(1 - u * u) * TARN.r * 1.1)]);
  }
  /* level in the cleft, then over the brink and down as anything falls that was slow before */ const y0 = SILL + 0.17,
    z0 = BRINK - 0.3;
  for (let z = -92; z < z0; z += 0.6) fall.push([y0, z, 0.85]);
  for (let t = 0; t < 1.5; t += 0.05) {
    const y = y0 - 4.9 * t * t;
    if (y < 2.2) break;
    fall.push([y, z0 + 1.2 * t, 0.85 + 0.3 * smooth(0, 1.4, t)]);
  }
  /* must be none: places on the sheet that lie in the rock */ let sunk = 0;
  for (const [y, z, w] of fall) for (let u = -1; u <= 1; u += 0.1) if (Math.abs(u) < 0.95 && z! > -86 && f(FALLS.x + u * w!, y!, z!) < 0.02) sunk++;
  return { tarn: tarn.map((q) => q.map(R)), fall: fall.map((q) => q.map(R)), sunk };
};
