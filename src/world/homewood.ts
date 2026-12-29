import type { Obstacle } from '../hero/hero';
import { smooth } from '../core/rng';
import { atOnce, type Work } from '../core/work';
import { swampland } from './bog';
import { brook, meadow } from './brook';
import { cavern } from './cavern';
import { deepwood, foot } from './deepwood';
import { big, furnish, landmarks, stones, TREES, wilds, woods } from './dressing';
import { before, inFace } from './face';
import { PLAIN, earthAt, vergeEdge } from './high';
import { LOOT } from '../game/layout';
import { CAMP, CLEARING, HIGH, NEST_TRAIL, POND } from './lines';
import { BROODED, EGG } from './marsh';
import { SPECIES } from './plants';
import { seg } from './ground';
import { farShore, pageDist, stays } from './outer';
import { lineOf, trailDist, wayDist } from './ways';
import { Sower, type Bed, type Item } from './sow';
import { homeOut, openness, pondDist } from './terrain';
const LOW = ['grass', 'flower', 'pebble', 'litter', 'clover'];
const clump = (x: number, z: number, f: number) => smooth(0.45, 0.7, 0.5 + 0.5 * Math.sin(x * f + 1) * Math.cos(z * f * 1.3 + 2));
/** Everything that stands and grows in the world. What is set by hand comes first, then every region is sown, large things before small ones. */
/** in one go, for the tools */ export const plantAll = (seed: number, solid: Obstacle[]) => atOnce(planting(seed, solid));
export function* planting(seed: number, solid: Obstacle[]): Work<Item[]> {
  const f = new Sower(seed, solid);
  stage(f);
  yield 0.03;
  furnish(f, false);
  yield 0.07;
  landmarks(f);
  yield 0.1;
  farShore(f);
  yield 0.13;
  homewood(f);
  yield 0.17;
  wilds(f);
  yield 0.2;
  swampland(f);
  yield 0.23;
  cavern(f);
  yield 0.27;
  brook(f);
  yield 0.3;
  meadow(f);
  yield 0.33;
  stones(f);
  yield 0.37;
  deepwood(f);
  yield 0.95;
  for (const [x, z, k, yaw] of HIGH.stones) {
    f.set('crag', x, z, k, SPECIES.crag!.tints[0]!, yaw);
    solid.push({ x, z, r: k * 0.8, h: k * 1.4, big: false, push: false });
  }
  /* grass on the soil at the foot of the face */ HIGH.earth.forEach(([x, z, r], n) => {
    for (let k = 0; k < r * 9; k++) {
      const a = k * 2.4 + n,
        d = r * 0.85 * Math.sqrt((k + 0.5) / (r * 9)),
        q = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d };
      if (earthAt(q.x, q.z) > 0.5 && !solid.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < o.r + 0.2) && /* not out of a stone */ !f.items.some((o) => ['block', 'waymark'].includes(o.s) && Math.hypot(o.x - q.x, o.z - q.z) < o.k * 1.1 + 0.15)) f.set(k % 6 === 5 ? 'flower' : 'grass', q.x, q.z, 0.9 + 0.5 * ((k * 0.37) % 1), 0, a);
    }
  });
  for (const [s, x, z, k, yaw] of HIGH.hedge) big(f, s, x, z, k, true, undefined, yaw);
  const at = (a: { x: number; z: number }, x: number, z: number, d = 0.08) => Math.abs(a.x - x) < d && Math.abs(a.z - z) < d,
    RING = ['crag', 'ridge', 'boulder', 'dome'];
  for (const [x, z, X, Z, size, yaw] of HIGH.moved) {
    const i = f.items.find((q) => RING.includes(q.s) && at(q, x, z)),
      o = i && solid.find((q) => q.x === i.x && q.z === i.z);
    if (o) Object.assign(o, { x: X, z: Z, r: o.r * size });
    if (i) Object.assign(i, { x: X, z: Z, k: i.k * size, yaw });
  }
  const O = HIGH.out,
    far = (q: { x: number; z: number }) => {
      const d = Math.hypot(q.x - CAMP.x, q.z - CAMP.z),
        a = ((Math.atan2(q.x - CAMP.x, q.z - CAMP.z) * 180) / Math.PI + 360) % 360;
      return d > 13 && d < O.d && (a > O.from || a < O.to) ? O.d / d : 1;
    },
    shift = (q: { x: number; z: number }) => {
      const k = far(q);
      q.x = CAMP.x + (q.x - CAMP.x) * k;
      q.z = CAMP.z + (q.z - CAMP.z) * k;
      return k;
    };
  /* the row of small bodies of the low wall */ for (const o of solid) if (o.r === 0.36 && shift(o) > 1) o.r = 0.42;
  for (const i of f.items)
    if (RING.includes(i.s) && far(i) > 1) {
      const o = solid.find((q) => q.x === i.x && q.z === i.z),
        k = shift(i);
      if (i.s === 'ridge') i.k *= k;
      if (o) Object.assign(o, { x: i.x, z: i.z });
    }
  const gone = f.items.filter((q) => RING.includes(q.s) && HIGH.gone.some(([x, z]) => at(q, x, z)));
  /* a ridge's bodies are a row of their own */ for (let n = solid.length - 1; n >= 0; n--)
    if (gone.some((q) => (q.s === 'ridge' ? solid[n]!.r === 0.36 && at(solid[n]!, q.x, q.z, 0.85) : at(solid[n]!, q.x, q.z)))) solid.splice(n, 1);
  /* where the camp's face stands nothing grows; the ring itself is rock too */ const out = f.items.filter(
    (i) =>
      !HIGH.hedge.some(([s, x, z]) => s === i.s && at(i, x, z)) &&
      (gone.includes(i) ||
      /* the crocodile's egg lies free, and nothing grows on its way there. Taken out here and not left unsown: so everything else stays where it is */ (!['pebble', 'litter'].includes(i.s) && seg(i.x, i.z, BROODED, EGG) < 1.5) ||
      (!['crag', 'ridge', 'boulder', 'dome'].includes(i.s) && inFace(i, TREES.includes(i.s) ? 0.7 : 0.1)) ||
      /* nor a tree between it and whoever looks at it from the road */ (TREES.includes(i.s) && i.x > -3 && i.x < 7 && i.z > -29 && i.z < -22) ||
      /* what grows in front of it is low, so that it is seen from its foot to its rim */ (![...LOW, 'waymark', 'block', 'juniper', 'pit', 'flame', 'stool'].includes(i.s) && i.z < -30 && ((e) => e > 0 && e < 6)(before(i.x, i.z)))),
  );
  for (const i of out) {
    const k = solid.findIndex((o) => o.x === i.x && o.z === i.z);
    if (k >= 0) solid.splice(k, 1);
  }
  /* where the page runs out */ for (const i of f.items) {
      if (stays(pageDist(i.x, i.z), f.at(i.x, i.z, 'page').next(), TREES.includes(i.s))) continue;
      out.push(i);
      const k = solid.findIndex((o) => o.x === i.x && o.z === i.z);
      if (k >= 0) solid.splice(k, 1);
    }
  const gone_ = new Set(out),
    left = f.items.filter((i) => !gone_.has(i));
  /* what grows at its foot comes last: everything else there was taken out just now */ {
    const n = f.items.length;
    foot(f);
    left.push(...f.items.slice(n));
  }
  /* on the strip before the face he can walk now, so what stands there has a body */ for (const i of left) {
    const r = (SPECIES[i.s]?.radius ?? 0) * i.k;
    if (r > 0.15 && !LOW.includes(i.s) && vergeEdge(i.x, i.z) < 1 && !solid.some((o) => Math.hypot(o.x - i.x, o.z - i.z) < 0.3)) solid.push({ x: i.x, z: i.z, r, big: r > 1.1, push: false });
  }
  /* the hand stone beside the gate is gone (user, 2026-12-27). The stored trace runs against it, so for that check its body stays */ if (PLAIN) solid.push({ x: -7.4, z: -30.9, r: 0.55, big: false, push: false });
  return left;
}
/** Round the nest, by hand. Composition first: a stage, a dark frame behind it, low things in front, three ways out. */
function stage(f: Sower) {
  const put = (s: string, x: number, z: number, k: number, tint?: number, yaw?: number) => big(f, s, x, z, k, true, tint, yaw);
  put('bigtree', -9.8, -8.2, 1.05, 0);
  put('bigtree', 4.6, -14.2, 1.15, 8);
  put('treefern', 9.8, -11.6, 0.95, 1);
  put('treefern', -13.6, -2.6, 0.9, 8);
  put('cycad', 7.2, 6.4, 0.72, 1);
  put('rock', -5.3, 5.0, 0.95);
  put('rock', 6.7, -6.8, 1.35);
  put('rock', 15.4, 7.3, 0.8);
  put('rock', -8.3, 7.4, 1.4);
  const log = { x: -10.4, z: -2.6, a: 0.75 };
  put('log', log.x, log.z, 1.0, 4, log.a);
  for (const o of [-1.8, -0.9, 0, 0.9, 1.8])
    f.solid.push({ x: log.x + o * Math.cos(log.a), z: log.z - o * Math.sin(log.a), r: 0.5, big: true, push: false });
  for (const [x, z, k] of [
    [-11.4, -5.4, 1.05],
    [-2.6, -11.4, 1.0],
    [12.6, -8.6, 1.1],
    [-3.4, -15.2, 1.15],
    [8.0, -15.6, 1.0],
    [-14.0, -0.2, 0.9],
    [16.8, -1.4, 0.95],
  ] as const)
    put('youngfern', x, z, k);
  put('broadleaf', -10.6, 7.2, 1.25, 1);
  put('broadleaf', 10.2, 7.0, 1.15, 0);
  put('broadleaf', 1.2, 9.6, 1.0, 1);
  // hiding ferns inside the stage, thick enough to duck a head into
  for (const [cx, cz, n] of [
    [-4.6, 0.6, 6],
    [3.8, 3.9, 5],
    [4.7, -4.9, 4],
  ] as const)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + cx,
        x = cx + Math.cos(a) * 0.8,
        z = cz + Math.sin(a) * 0.65;
      put('fern', x, z, f.at(x, z).range(0.8, 1.2));
    }
  trace(f);
  // the walkable jungle ends in a hedge. Where a way or a trail goes on, it makes room
  const row = (s: string, x: number, z: number, k: number) => {
    if (openness(x, z) < 0.55 && trailDist(x, z) > 1.5 && woods(s, x, z)) put(s, x, z, k);
  };
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * 6.283,
      R = 25.3 + 0.9 * Math.sin(i * 2.4);
    row(['cycad', 'fern', 'broadleaf', 'fern'][i % 4]!, Math.cos(a) * R, Math.sin(a) * R, [1.15, 2.1, 1.7, 1.8][i % 4]!);
  }
}
/** Somebody goes to the road this way now and then: ferns on both sides, pushed apart, a pair every few metres. That is all there is to see of it. */
function trace(f: Sower) {
  const line = lineOf(NEST_TRAIL);
  for (let i = 1; i < line.length - 2; i += 3) {
    const a = line[i]!,
      b = line[i + 1]!,
      L = Math.hypot(b.x - a.x, b.z - a.z),
      nx = -(b.z - a.z) / L,
      nz = (b.x - a.x) / L;
    for (const side of [-1, 1]) {
      const r = f.at(a.x, a.z, 'trace' + side),
        /* where it has become a road they stand beside it */ d = side * r.range(0.95, 1.25) * (NEST_TRAIL.grows ? 1 + 1.1 * smooth(NEST_TRAIL.grows.from, NEST_TRAIL.grows.to, a.z) : 1),
        x = a.x + nx * d,
        z = a.z + nz * d;
      big(f, 'fern', x, z, i < 6 ? r.range(1.15, 1.4) : r.range(0.8, 1.15), true);
      f.lean(nx * side * 0.62 + ((b.x - a.x) / L) * 0.25, nz * side * 0.62 + ((b.z - a.z) / L) * 0.25);
    }
  }
}
/** and his kind's prints in the soft ground where it begins: x, z, heading */
export const TRACKS = [3, 4, 9].map((i, n) => {
  const line = lineOf(NEST_TRAIL),
    a = line[i]!,
    b = line[i + 1]!,
    yaw = Math.atan2(b.x - a.x, b.z - a.z),
    d = n % 2 ? 0.24 : -0.24;
  return { x: a.x + Math.cos(yaw) * d, z: a.z - Math.sin(yaw) * d, yaw };
});
/** what he can take near the nest is seen from it: nothing grows on it or a few metres before it */
const TAKEN = LOOT.filter((l) => ['fruit', 'wild', 'frog3'].includes(l.id)),
  hides = (x: number, z: number) => TAKEN.some((l) => Math.abs(x - l.x - (z - l.z) * -0.3 * Math.sign(l.x)) < 1.5 && z > l.z - 1 && z < l.z + (l.id === 'frog3' ? 2.6 : 5));
/** The start of the trail behind the nest stays open: the bay, and the strip between the two trunks (user, 2026-12-27) */
const strip = (x: number, z: number) => z > -21 && Math.min(wayDist(NEST_TRAIL, x, z), seg(x, z, CLEARING.bay.from, CLEARING.bay.to)) < 1.9;
/** the pond, and whatever would stand between it and the viewer */
const shore = (x: number, z: number) => x > 4.5 && x < 18 && z > -7.5 && z < 6;
/** what he sees of the north from his nest: no new trunk stands in it */
const outlook = (x: number, z: number) => x > -5 && x < 8.5 && z > -17.5 && z < 0;
/** The jungle round the nest, up to 33 m. */
function homewood(f: Sower) {
  const area = [-34, 34, -34, 34] as const,
    here = (x: number, z: number, s: string) =>
      Math.hypot(x, z) < 33 && Math.hypot(x - CAMP.x, z - CAMP.z) > 17 && pondDist(x, z) > 0.35 && woods(s, x, z) && !(strip(x, z) && !LOW.includes(s) && s !== 'mushroom') && !(hides(x, z) && ['fern', 'broadleaf', ...TREES].includes(s)),
    wild = (x: number, z: number) => 1 - smooth(0.02, 0.5, openness(x, z)),
    // paths have shoulders: low things at the edge, tall leaves only a few steps back
    deep = (x: number, z: number) =>
      [
        [2.3, 0],
        [-2.3, 0],
        [0, 2.3],
        [0, -2.3],
      ].every(([a, b]) => openness(x + a!, z + b!) < 0.3)
        ? 1
        : 0,
    sow = (
      kinds: string | string[],
      dice: number,
      tries: number,
      gap: number,
      size: [number, number],
      ok: Bed['ok'],
      name = [kinds].flat()[0]!,
      apart = [kinds].flat(),
    ) =>
      f.sow({
        name: 'home ' + name,
        dice,
        tries,
        area,
        kinds,
        size,
        ok: (x, z, s) => (here(x, z, s) ? ok(x, z, s) : 0),
        gap: (x, z) => f.free(x, z, gap, apart) && (apart === TREES || f.free(x, z, 0.75, TREES)),
        put: (s, x, z, k) => big(f, s, x, z, k, true),
      });
  /* trees in the north and at the sides, in the south only what the camera can look over */ const south = (
      x: number,
      z: number,
    ) => z > 4 || (z > 0 && Math.abs(x) < 13),
    tall = (x: number, z: number) => ((Math.hypot(x, z) > 13.6 || (homeOut(x, z) > 2.2 && !outlook(x, z) && !shore(x, z))) && openness(x, z) <= 0.12 && pondDist(x, z) > 1.5 ? 1 : 0);
  sow(
    ['treefern', 'bigtree', 'youngfern', 'youngfern', 'cycad', 'rock'],
    158,
    0.123,
    3.5,
    [0.8, 1.2],
    (x, z) => (south(x, z) ? 0 : tall(x, z)),
    'trees',
    TREES,
  );
  sow(['rock', 'cycad'], 114, 0.546, 5, [0.6, 0.85], (x, z) => (south(x, z) ? tall(x, z) : 0), 'south', TREES);
  /* where the clearing used to be the forest closes in. between trunks, with ferns under them */ const ring = (x: number, z: number) =>
    homeOut(x, z) > 0.3 && Math.hypot(x, z) < 15 && wild(x, z) > 0.5 ? (z > 4 ? 0.5 : 1) : 0;
  /* two of them where he sees them from the nest, one on each side of the gap and well away from it */ big(f, 'bigtree', -3.9, -13.9, 0.95, true);
  big(f, 'bigtree', 9.2, -8.9, 1.0, true);
  /* and a big one at the left edge of the clearing, level with him: that he lives in a forest is seen at once */ big(f, 'bigtree', -7.8, -3.2, 1.2, true);
  sow(['bigtree', 'bigtree', 'treefern'], 62, 0.6, 3, [0.8, 1.1], (x, z) => (south(x, z) || outlook(x, z) || shore(x, z) || Math.hypot(x, z) > 17 || homeOut(x, z) < 2 ? 0 : wild(x, z)), 'near trunks', TREES);
  sow('fern', 63, 0.35, 1.5, [0.9, 1.5], ring, 'under trunks', ['fern', 'broadleaf']);
  // big shapes first, then medium, then small, with rests between the groups
  sow('broadleaf', 8, 0.03, 4.2, [1.3, 1.75], (x, z) => wild(x, z) * deep(x, z) * (z > 4 ? 0.12 : 1), 'large leaves');
  sow('fern', 18, 0.119, 3.2, [1.5, 2.1], (x, z) => wild(x, z) * deep(x, z) * (z > 6 ? 0.2 : 1), 'large ferns', [
    'fern',
    'broadleaf',
  ]);
  sow('fern', 28, 0.208, 1.2, [0.5, 1.1], (x, z) => wild(x, z) * (0.06 + 0.94 * clump(x + 3, z, 0.5)) * (z > 7 ? 0.65 : 1));
  sow('broadleaf', 34, 0.0695, 1.8, [0.6, 1.0], (x, z) => wild(x, z) * clump(x, z, 0.42) * (z > 6 ? 0.35 : 1));
  sow('horsetail', 2, 0.231, 0.8, [0.6, 1.0], (x, z) => (1 - smooth(0.4, 1.8, pondDist(x, z))) * (z < POND.z + 1 ? 1 : 0.15));
  sow('grass', 115, 1.22, 0.7, [0.7, 1.4], (x, z) => {
    const o = openness(x, z);
    return 0.02 + 0.98 * smooth(0.1, 0.4, o) * (1 - smooth(0.5, 0.98, o)) + 0.02 * clump(x, z, 0.8);
  });
  sow('flower', 2, 0.148, 0.7, [0.8, 1.2], (x, z) =>
    Math.hypot(x, z) > 5 ? 0.8 * smooth(0.15, 0.4, openness(x, z)) * smooth(0.6, 0.95, clump(x + 5, z, 0.42)) : 0,
  );
  sow('mushroom', 5, 0.0187, 1.5, [0.7, 1.2], (x, z) => 0.3 * smooth(0.05, 0.4, wild(x, z)));
  // the stage stays quiet; leaves gather where the ground meets the green
  sow('litter', 60, 0.439, 0.6, [0.8, 1.7], (x, z) => {
    const o = openness(x, z);
    return smooth(0.12, 0.4, o) * (1 - smooth(0.72, 0.97, o)) * clump(x + 9, z, 0.5);
  });
}
