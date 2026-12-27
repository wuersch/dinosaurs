import * as THREE from 'three';
import { Rng, clamp, lerp, smooth } from '../core/rng';
import { inside, noise2 } from './ground';
import { FALLS, HALL, MOUNTAIN, MOUTH, TARN } from './lines';
import { heightAt } from './terrain';
/** The mountain as a solid: masses that stand side by side and behind each other, with the mouth, the hall and the tunnel cut out of them, and then a skin laid round what is left. */
export type Make = 'beds' | 'sinter' | 'blocks';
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
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};
/* ------------------------------------------------ how the rock is made */
/** thickness of the beds from below; thin ones are soft and lie further back */
const BEDS = [1.5, 0.8, 2.0, 1.2, 0.7, 2.3, 1.0, 1.7, 0.7, 2.5, 1.3, 0.8, 1.9, 1.1, 2.2, 0.8, 1.6, 2.4],
  FROM = BEDS.reduce<number[]>((a, b) => [...a, a[a.length - 1]! + b], [-1.2]);
/** which bed, and how far up in it: 3.25 is a quarter up in the fourth */
const bedAt = (y: number) => {
  let i = 0;
  while (i < BEDS.length - 1 && y > FROM[i + 1]!) i++;
  return i + clamp((y - FROM[i]!) / BEDS[i]!, 0, 0.9999);
};
/** the beds are not level: they lean to the east and sag */
const lean = (x: number, z: number) => 0.06 * (x - 20) + 3.4 * (noise3(x * 0.05, 3.3, z * 0.05) - 0.5);
const jointsAt = (x: number, y: number, z: number): [number, number, number] => {
  const wx = x + 1.6 * (noise3(x * 0.11, y * 0.07, z * 0.11) - 0.5),
    wz = z + 1.6 * (noise3(x * 0.11 + 9, y * 0.07, z * 0.11) - 0.5),
    /* the joints lean, and stand now close, now wide */ u0 = (wx * 0.94 + wz * 0.34 + y * 0.22) / 3.0,
    u = u0 + 0.28 * Math.sin(u0 * 2.1) + 0.2 * Math.sin(u0 * 0.9 + 2),
    w = (wz * 0.94 - wx * 0.34 + y * 0.12) / 3.4,
    q = hash(Math.floor(u) * 3.1 + Math.floor(w) * 7.7),
    v = (y - wx * 0.16 + 1.4 * (noise3(x * 0.07, 7.7, z * 0.07) - 0.5)) / lerp(2.6, 8, q * q) + q * 3;
  return [u, v, w];
};
/** how far the surface stands out there, in metres */
const relief: Record<Make, (x: number, y: number, z: number) => number> = {
  beds: (x, y, z) => {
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
  },
  sinter: (x, y, z) => {
    const a = Math.abs(noise3(x * 0.3, y * 0.3, z * 0.3) - 0.5) * 2,
      b = Math.abs(noise3(x * 0.75 + 7, y * 0.6, z * 0.75) - 0.5) * 2,
      /* what ran down it stands on it like folds of cloth */ c = Math.abs(noise3(x * 0.95 + 3, y * 0.07, z * 0.95) - 0.5) * 2;
    return 1.0 * Math.sqrt(a) - 0.65 + 0.22 * Math.sqrt(b) + 0.34 * Math.sqrt(c) - 0.25;
  },
  blocks: (x, y, z) => {
    const [u, v, w] = jointsAt(x, y, z),
      f = (q: number, m: number) => Math.min(q - Math.floor(q), 1 - q + Math.floor(q)) * m,
      e = Math.min(f(u, 3.1), f(v, 3.3), f(w, 3.4)),
      k = smooth(0.02, 0.4, e),
      o = 2.3 * (hash(Math.floor(u) * 1.3 + Math.floor(v) * 5.7 + Math.floor(w) * 9.1) - 0.5);
    return lerp(-0.6, o, k) + 0.2 * (noise3(x * 0.5, y * 0.5, z * 0.5) - 0.5);
  },
};
const HOW: Record<Make, { over: number; k: number; p: number; round: number }> = {
  /* how much wider at the top, how softly two masses grow together, round or square, its rim */ beds: { over: 0.2, k: 0.25, p: 2.4, round: 0.7 },
  sinter: { over: 0.42, k: 0.9, p: 2, round: 1.3 },
  blocks: { over: 0.1, k: 0.05, p: 5, round: 0.25 },
};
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
const masses = (how: Make): Mass[] => {
  const rng = new Rng(77),
    H = HOW[how],
    o: Mass[] = [],
    c = new THREE.CatmullRomCurve3(
      MOUNTAIN.map((p) => new THREE.Vector3(p.x, 0, p.z)),
      true,
      'centripetal',
    ),
    put = (x: number, z: number, r: number, top: number, over = 1) => {
      const a = rng.range(-0.5, 0.5);
      let y = top * west(x);
      /* a terrace ends where a bed ends */ if (how === 'beds') {
        const l = lean(x, z);
        y = FROM.reduce((b, q) => (Math.abs(q + l - y) < Math.abs(b - y) ? q + l : b), 99);
      }
      o.push({ x, z, r, top: y, over: over * H.over * r, c: Math.cos(a), s: Math.sin(a), id: o.length });
    };
  c.arcLengthDivisions = 1200;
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
const massAt = (m: Mass, x: number, y: number, z: number, p: number, round: number) => {
  const dx = x - m.x,
    dz = z - m.z,
    a = Math.abs(dx * m.c - dz * m.s),
    b = Math.abs(dx * m.s + dz * m.c),
    q = p === 2 ? Math.hypot(a, b) : (a ** p + b ** p) ** (1 / p),
    t = y / Math.max(2, m.top),
    /* narrow above its foot, widest just under its rim */ R = m.r - 0.35 * m.over * Math.sin(clamp(t * 2.2) * Math.PI) + m.over * smooth(0.45, 0.85, t),
    u = q - R + round,
    v = y - m.top + round;
  return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - round;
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
  /** the bed it has cut for itself on the way to the edge: z, height */ BED: [number, number][] = [
    [-100, LAKE - 0.15],
    [-92, 18.9],
    [-87.4, 18.3],
    [-86, 17.5],
    [-80, 17.3],
  ],
  /** where its middle is at each height: it does not fall in a straight line */ middle = (y: number) =>
    FALLS.x + 0.3 * Math.sin(y * 0.42 + 0.6) * smooth(18, 14, y) * smooth(0, 3, y);
/** shelves of the same beds, each broken off at another place: x, z, radius, height */
const SHELVES: Mass[] = (
  [
    [33.2, -88.6, 3.9, 8.2],
    [33.9, -85.9, 2.5, 6.9],
    [30.9, -86.2, 2.2, 5.6],
    [31.8, -84.9, 2.2, 4.1],
    [35.7, -85.4, 1.9, 3.3],
    [33.8, -84.1, 1.95, 2.3],
    [30.6, -84.2, 1.4, 1.5],
    [36.4, -84.3, 1.3, 1.2],
  ] as const
).map(([x, z, r, top], id) => ({ x, z, r, top, over: 0.12 * r, c: Math.cos(id * 1.9), s: Math.sin(id * 1.9), id: 900 + id }));
/** The rock of A with the work of the water on it. It touches nothing further than a few metres from the fall. */
const washed = (d: number, x: number, y: number, z: number) => {
  const t = Math.hypot(x - TARN.x, z - TARN.z) - TARN.r;
  if (t < 3 && y > LAKE - 4) {
    /* the tarn lies in a flat place of its own */ d = Math.min(d, Math.max(t - 1.6, y - LAKE - 0.25));
    d = Math.max(d, -Math.max(t - 1.2, LAKE + 0.25 - y), -(Math.hypot(Math.max(0, t + 2.6), (y - LAKE - 0.2) * 3.2) - 2.6) / 2);
  }
  if (Math.abs(x - FALLS.x) > 6 || z < -101) return d;
  if (y < 12) {
    let q = 9;
    for (const m of SHELVES) q = Math.min(q, massAt(m, x, y, z, 2.4, 0.55));
    if (q < 3) q -= relief.beds(x * 1.0 + 3, y, z) * 0.6;
    const h = Math.max(0, 0.4 - Math.abs(d - q)) / 0.4;
    d = Math.min(d, q) - h * h * 0.1;
  }
  let i = 1;
  while (i < BED.length - 1 && z > BED[i]![0]) i++;
  const [a, b] = [BED[i - 1]!, BED[i]!],
    yc = lerp(a[1], b[1], clamp((z - a[0]) / (b[0] - a[0]))),
    dx = Math.abs(x - middle(y)),
    /* a notch, wider above */ g = Math.max(dx - 0.95 - 0.35 * (y - yc) - 0.5 * (noise3(z * 0.4, y * 0.3, 2) - 0.5), yc - y),
    w = 0.5,
    h = Math.max(0, w - Math.abs(d + g)) / w;
  if (z > -100) d = Math.max(d, -g) + h * h * w * 0.25;
  /* and the face behind it is hollowed out */ return d + 0.75 * Math.exp(-((dx / 1.5) ** 2)) * smooth(7.6, 10, y) * smooth(18.5, 16, y);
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
export const solid = (how: Make) => {
  const all = masses(how),
    { k, p, round } = HOW[how],
    rel = relief[how];
  /** negative in the rock. near: only these masses */
  const plain = (x: number, y: number, z: number, near = all) => {
    let d = core(y / west(x)) + inside(x, z, MOUNTAIN);
    for (const m of near) {
      const q = massAt(m, x, y, z, p, round),
        h = Math.max(0, k - Math.abs(d - q)) / k;
      d = Math.min(d, q) - h * h * k * 0.25;
    }
    const cut = Math.min(throat(x, y, z), hall(x, y, z), tunnel(x, y, z), chute(x, z)),
      e = Math.max(d, -cut),
      /* the lip is worn round */ h = Math.max(0, 0.9 - Math.abs(d + cut)) / 0.9;
    d = e + h * h * 0.9 * 0.25;
    /* near the ground it keeps to the line where he is stopped */ const low = smooth(0.4, 4.5, y);
    return Math.abs(d) > 3 ? d : d - rel(x, y, z) * lerp(0.5, 1, low);
  };
  const f = (x: number, y: number, z: number, near = all) =>
    how === 'beds' ? washed(plain(x, y, z, near), x, y, z) : plain(x, y, z, near);
  const near = (x: number, y: number, z: number, r: number) =>
    all.filter((m) => Math.hypot(x - m.x, z - m.z) - m.r - m.over < r && y - m.top < r);
  return { f, near, all };
};
/* ------------------------------------------------ the skin */
const CELL = 0.32,
  LOW = [-26, -1.3, -123] as const,
  SIZE = [82, 27, 44] as const;
export interface Skin {
  geo: THREE.BufferGeometry;
  ms: number;
}
/** Surface nets: one corner in every cell the surface passes through. Only looked for where it can be. */
export function skin(how: Make): Skin {
  const t0 = performance.now(),
    { f, near, all } = solid(how),
    B = 8,
    nx = Math.ceil(SIZE[0] / CELL / B) * B,
    ny = Math.ceil(SIZE[1] / CELL / B) * B,
    nz = Math.ceil(SIZE[2] / CELL / B) * B,
    X = nx + 1,
    Y = ny + 1,
    V = new Float32Array(X * Y * (nz + 1)).fill(9),
    at = (i: number, j: number, k: number) => (k * Y + j) * X + i,
    half = (B * CELL) / 2,
    reach = half * 1.75 + 1.5,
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
  const own = pos.length / 3,
    dn: number[] = [];
  if (how === 'sinter') drips(all, f, pos, idx, dn);
  const n = pos.length / 3,
    nor = new Float32Array(n * 3),
    inf = new Float32Array(n * 4),
    bed = new Float32Array(n * 3),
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
    if (i >= own) [a, b, c] = dn.slice((i - own) * 3, (i - own) * 3 + 3) as [number, number, number];
    else [a, b, c] = [a / L, b / L, c / L];
    nor.set([a, b, c], i * 3);
    /* how much rock stands round it: 0 out in the open, 1 deep in a fold */ let o = 0;
    for (const [r, w] of [
      [0.6, 0.35],
      [1.5, 0.35],
      [3.2, 0.3],
    ] as const)
      o += w * clamp(1 - (f(x + a * r, y + b * r + 0.15 * r, z + c * r, l) - d) / r);
    const cut = Math.min(throat(x, y, z), hall(x, y, z), tunnel(x, y, z)),
      /* how far in from the light */ deep = cut < 1.6 ? Math.min(smooth(-84, -89.5, z), smooth(48.5, 42, x)) : 0;
    inf.set([o, deep, noise2(x * 0.09, z * 0.09), 0], i * 4);
    bed.set(how === 'beds' ? [0, bedAt(y - lean(x, z)), 0] : how === 'blocks' ? jointsAt(x, y, z) : [0, y, 0], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('aRock', new THREE.BufferAttribute(inf, 4));
  geo.setAttribute('aBed', new THREE.BufferAttribute(bed, 3));
  geo.setIndex(idx);
  return { geo, ms: performance.now() - t0 };
}
/** The water, made from the rock it runs over. Above: x, y, z, half its width, on the way to the edge. Falling: for every height and every column across it how far out it is, which is as far as the furthest rock above that place, and how far it is there from the rock behind it. */
export const water = () => {
  const { f } = solid('beds'),
    above: number[][] = [],
    M = 16,
    R = (v: number) => Math.round(v * 100) / 100;
  for (let i = 0; i <= 10; i++) {
    const u = -Math.cos((i / 10) * Math.PI);
    above.push([TARN.x, LAKE, TARN.z + u * TARN.r, Math.max(0.6, Math.sqrt(1 - u * u) * TARN.r * 1.1)]);
  }
  const lip = 17.6;
  for (let z = TARN.z + TARN.r + 0.4; z < -86.6; z += 0.5) {
    let y = LAKE;
    while (y > lip && f(middle(y), y, z) > 0) y -= 0.04;
    above.push([middle(y), y + 0.16, z, 0.75 + 0.1 * Math.sin(z)]);
  }
  const rows: { y: number; x: number[]; z: number[]; gap: number[] }[] = [],
    out = Array.from({ length: M + 1 }, () => -99),
    foot = heightAt(FALLS.x, FALLS.z + 3.3);
  /* half as wide as this: narrow in the notch, wider after every shelf */ const wide = (y: number) =>
    0.62 + 0.3 * smooth(17, 11, y) + 0.45 * smooth(8.5, 6, y) + 0.45 * smooth(5, 2.5, y) + 0.12 * Math.sin(y * 1.7);
  for (let y = lip + 0.15; y > foot; y -= 0.16) {
    const x: number[] = [],
      wall: number[] = [];
    for (let j = 0; j <= M; j++) {
      x.push(middle(y) + ((j / M) * 2 - 1) * wide(y));
      let z = -79.5;
      while (z > -92 && f(x[j]!, y, z) > 0) z -= 0.05;
      wall.push(z);
      out[j] = Math.max(out[j]! + 0.012, z + 0.07);
    }
    /* neighbours hold together */ const z = out.map((v, j) => Math.max(v - 0.12, (v * 2 + out[Math.max(0, j - 1)]! + out[Math.min(M, j + 1)]!) / 4));
    rows.push({ y: R(y), x: x.map(R), z: z.map(R), gap: z.map((v, j) => R(Math.min(3, v - wall[j]!))) });
  }
  return { above: above.map((q) => q.map(R)), rows };
};
/** What hangs from the rims: every mass has a fringe on the side that is free. */
function drips(all: Mass[], f: ReturnType<typeof solid>['f'], pos: number[], idx: number[], nor: number[]) {
  const r = new Rng(9);
  for (const m of all) {
    const R = m.r + m.over,
      n = Math.round(R * 4.5);
    for (let i = 0; i < n; i++) {
      const a = ((i + r.next() * 0.8) / n) * Math.PI * 2,
        q = R - r.range(0.5, 1.7),
        x = m.x + Math.cos(a) * q,
        z = m.z + Math.sin(a) * q,
        long = 0.35 + 3.4 * noise2(a * 3 + m.id * 9, 2) ** 2 + r.range(0, 0.8);
      let y = m.top - 0.8;
      if (f(x, y, z) > 0) continue;
      while (y > m.top * 0.4 && f(x, y, z) < 0) y -= 0.15;
      if (y <= m.top * 0.4 || y < 4 || f(x, y - 0.8, z) < 0 || f(x, y + 0.6, z) > -0.35) continue;
      const at = pos.length / 3,
        w = 0.15 + long * 0.11,
        S = 8,
        T = 6;
      for (let j = 0; j <= T; j++)
        for (let k = 0; k < S; k++) {
          const t = j / T,
            b = (k / S) * Math.PI * 2,
            c = w * (1 - t) ** 0.8 * (1 + 0.9 * (1 - t) ** 5) + 0.015;
          pos.push(x + Math.cos(b) * c, y + 0.7 - (long + 0.7) * t, z + Math.sin(b) * c);
          nor.push(Math.cos(b) * 0.98, -0.2, Math.sin(b) * 0.98);
          if (j < T) {
            const k1 = (k + 1) % S;
            idx.push(at + j * S + k, at + j * S + k1, at + (j + 1) * S + k, at + j * S + k1, at + (j + 1) * S + k1, at + (j + 1) * S + k);
          }
        }
    }
  }
}
