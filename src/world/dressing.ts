import { clamp, smooth } from '../core/rng';
import { SPECIES } from './plants';
import { atWindow, CAVES, CORNER, COVERS, FURNITURE, WILD, RUG, NEST, FRUIT, FRUIT2, FIRE, PITS, GRAN } from '../game/layout';
import { tendedEdge, openness, noise2, pondDist } from './terrain';
import { RIDGES, CRAGS, CHINKS, STALL, CAMP, FALLS, GLADE, GRANNY, HOLLOW, HOME, LAWNS, LINK, NODE, NORTH, WORLD } from './lines';
import { seg, type P2 } from './ground';
import { marshMask } from './marsh';
import { bareAt, rockEdge } from './stone';
import { streamDist } from './stream';
import { shoreDist } from './outer';
import { trailDist } from './ways';
import { SMALL, type Sower } from './sow';
/** kinds that need room round them */ export const TREES = ['bigtree', 'treefern', 'youngfern', 'rock', 'cycad'];
const LEAFY = ['fern', 'broadleaf', 'cycad', 'youngfern', 'treefern'],
  TALL = ['treefern', 'youngfern', 'cycad', 'bigtree'],
  LOW = ['fern', 'broadleaf'];
/** spots that are kept clear for something */
const CLEARED = [
  /* a small lawn where the old woman used to sit, beside the wide place */ { x: -9.3, z: -20.8, r: 2.6 },
  { x: STALL.x, z: STALL.z, r: 3 },
  { ...WILD, r: 1.3 },
  { ...FRUIT, r: 1.4 },
  { ...FRUIT2, r: 0.7 },
  ...COVERS.map((c) => ({ x: c.x, z: c.z, r: c.r + 0.2 })),
];
/** The last bit of the way to the gate, between it and whoever looks at it: no trees, no leaves right before it, and round about only small ones. x from, to, z from, to */
const GATE_VIEW = { trees: [-17.4, -9.5, -27.4, -15], leaves: [-11.4, -5, -27.5, -21.5], small: [-19, -4, -31, -15.5] } as const,
  inside = ([a, b, c, d]: readonly [number, number, number, number], x: number, z: number) => x > a && x < b && z > c && z < d;
/** the old woman and her things need room */
const hers = (x: number, z: number) =>
  Math.hypot(x - GRAN.x - 0.4, z - GRAN.z) < 3.4 || Math.hypot(x - GRAN.x - 2.6, (z - GRAN.z + 2.4) * 1.25) < 3.9;
/** not in the stream and not under the fall */
export const dry = (x: number, z: number) => streamDist(x, z) > 0.45 && Math.hypot(x - FALLS.x, z - FALLS.z - 1.6) > 3.4;
/** Whether something of the forest may stand here at all: not in the swamp, on the rock, in the water, or where room is kept for something. */
export const woods = (s: string, x: number, z: number) =>
  marshMask(x, z) < 0.35 &&
  bareAt(x, z) < 0.12 &&
  /* soft things come right up to the road, or it would lie in a lawn */ rockEdge(x, z) >
    (SMALL.includes(s) ? -1.5 : LOW.includes(s) ? -1.1 : 0.4) &&
  /* a trail winds between the trees */ !(TREES.includes(s) && trailDist(x, z) < 2) &&
  dry(x, z) &&
  /* room for the dead trees of the far shore */ !(TREES.includes(s) && shoreDist(x, z) < 1.8) &&
  !hers(x, z) &&
  CLEARED.every((f) => Math.hypot(f.x - x, f.z - z) > f.r + 0.5) &&
  /* the friend walks straight from one of his points to the next */ !(
    TREES.includes(s) && LINK.some(([a, b]) => seg(x, z, NODE[a], NODE[b]) < 2.4)
  ) &&
  !(TALL.includes(s) && inside(GATE_VIEW.trees, x, z)) &&
  /* nor a tree before the old woman, with its shadow on her things */ !(
    TALL.includes(s) &&
    Math.abs(x - GRANNY.x - 1.5) < 10 &&
    z > GRANNY.z + 1.9 &&
    z < GRANNY.z + 9.9
  ) &&
  !(LOW.includes(s) && inside(GATE_VIEW.leaves, x, z)) &&
  !(SPECIES[s]!.look.tall > 2.5 && onLawn(x, z));
/** in front of the grass where the ways part nothing tall stands */
const onLawn = (x: number, z: number) => LAWNS.some((l) => Math.abs(x - l.x) < l.r + 3.5 && z > l.z - 2 && z < l.z + l.r + 7);
/** Neighbours share a colour, so the thicket reads as a few masses. */
export const leafy = (f: Sower, s: string, x: number, z: number) => {
  const t = SPECIES[s]!.tints;
  return LEAFY.includes(s)
    ? t[Math.min(t.length - 1, Math.floor(clamp((noise2(x * 0.13 + 3, z * 0.13 + 7) - 0.5) * 1.5 + 0.5) * t.length))]!
    : f.at(x, z, 'hue').pick(t);
};
/** Something of the forest, with its body if it has one. stops: he stops at it if it is large, instead of sliding round it. */
export function big(
  f: Sower,
  s: string,
  x: number,
  z: number,
  k: number,
  stops: boolean,
  tint = leafy(f, s, x, z),
  yaw?: number,
) {
  const sp = SPECIES[s]!;
  f.grow(s, x, z, LOW.includes(s) && inside(GATE_VIEW.small, x, z) ? k * 0.62 : k, tint, yaw);
  if (sp.look.stiff >= 0.4 && !['mushroom', 'log', 'pebble'].includes(s))
    f.solid.push({
      x,
      z,
      r: sp.radius * k * (s === 'treefern' || s === 'youngfern' ? 0.8 : 1),
      big: stops && (s === 'bigtree' || (s === 'rock' && k > 0.9)),
      push: !!sp.push,
      tall: s === 'bigtree',
      ...(s === 'bigtree' ? { h: 9 } : s === 'rock' ? { h: 0.85 * k } : {}),
    });
}
/** Caves, ridges, camp furniture and hiding places, from the numbers in layout.ts. */
export function furnish(f: Sower, gray: boolean) {
  const { solid } = f,
    put = (s: string, x: number, z: number, k = 1, yaw = 0, tint = 6) => {
      const g = gray || !SPECIES[s] ? `g_${s}` : s;
      if (gray && !SPECIES[g] && s !== 'slab' && s !== 'rack' && s !== 'fire' && s !== 'pit') return;
      f.set(SPECIES[g] ? g : 'g_block', x, z, k, tint, yaw);
    },
    block = (x: number, z: number, r: number, h: number, cave?: number) =>
      solid.push({ x, z, r, big: false, push: false, ...(h ? { h } : {}), ...(cave ? { cave } : {}) });
  for (const c of CAVES) {
    put(c.id === 1 ? 'cave' : 'cave2', c.x, c.z, c.r, c.mouth);
    block(c.x, c.z, c.r, c.h, c.id);
  }
  for (const id of [1, 2]) {
    const c = CAVES[id - 1]!,
      big = id === 2,
      o = atWindow(id, -2.4),
      b = atWindow(id, big ? 0.5 : 0.05);
    put(big ? 'kitchen' : 'window', o.x, o.z, 1, c.hole);
    block(b.x, b.z, big ? 1.4 : 0.85, c.h, c.id);
  }
  for (const [deg, d, k] of CRAGS) {
    const a = (deg * Math.PI) / 180,
      x = CAMP.x + Math.sin(a) * d,
      z = CAMP.z + Math.cos(a) * d;
    put('crag', x, z, k, a + Math.PI);
    block(x, z, k * 0.8, k * 1.4);
  }
  /* between two of them there may be a slit he does not fit through, and it looked like a way in (user, 2026-12-28): a smaller one stands in it */ CRAGS.forEach(([deg, d, k], i) => {
    const n = CRAGS[i + 1];
    if (!n) return;
    const at = (q: readonly [number, number, number]) => ({ x: CAMP.x + Math.sin((q[0] * Math.PI) / 180) * q[1], z: CAMP.z + Math.cos((q[0] * Math.PI) / 180) * q[1] }),
      a = at([deg, d, k]),
      b = at(n),
      L = Math.hypot(b.x - a.x, b.z - a.z),
      gap = L - (k + n[2]) * 0.8;
    if (gap < 0.4) return;
    const t = (k * 0.8 + gap / 2) / L,
      x = a.x + (b.x - a.x) * t,
      z = a.z + (b.z - a.z) * t,
      w = 1.15 + gap * 0.45;
    put('crag', x, z, w, (((deg + n[0]) / 2) * Math.PI) / 180 + Math.PI);
    block(x, z, w * 0.8, w * 1.4);
  });
  for (const [x, z, w] of CHINKS) {
    put('crag', x, z, w, Math.atan2(x - CAMP.x, z - CAMP.z) + Math.PI);
    block(x, z, w * 0.8, w * 1.4);
  }
  for (const [a, b] of RIDGES) {
    const L = Math.hypot(b.x - a.x, b.z - a.z),
      n = Math.max(1, Math.round(L / 1.45)),
      yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        x = a.x + (b.x - a.x) * t,
        z = a.z + (b.z - a.z) * t,
        r = f.at(x, z);
      put('ridge', x, z, r.range(0.92, 1.08), yaw + (r.next() < 0.5 ? Math.PI : 0));
    }
    const m = Math.ceil(L / 0.6);
    for (let i = 0; i <= m; i++) block(a.x + ((b.x - a.x) * i) / m, a.z + ((b.z - a.z) * i) / m, 0.36, 1.2);
  }
  for (const [s, x, z, yaw, h, r] of FURNITURE) {
    if (s) put(s, x, z, s === 'boulder' && h > 2 ? 1.45 : 1, yaw);
    block(x, z, r, h);
  }
  // a hiding place is one thick clump that can be told from a mere fern at a glance: tall blades, seed heads, a skirt of ferns
  for (const c of COVERS)
    if (gray) put('cover', c.x, c.z, c.r, 0, 1);
    else {
      const hue = f.at(c.x, c.z).pick([1, 8, 1]);
      for (let i = 0; i < 10; i++) {
        const a = (i / 9) * 6.283,
          d = i === 9 ? 0 : c.r * 0.58,
          x = c.x + Math.cos(a) * d,
          z = c.z + Math.sin(a) * d,
          r = f.at(x, z);
        put('reeds', x, z, r.range(0.85, 1.05), r.range(0, 6.28), hue);
      }
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 6.283 + 0.3,
          x = c.x + Math.cos(a) * c.r * 0.98,
          z = c.z + Math.sin(a) * c.r * 0.98,
          r = f.at(x, z);
        put('fern', x, z, r.range(0.6, 0.85) * (inside(GATE_VIEW.small, x, z) ? 0.62 : 1), r.range(0, 6.28), hue === 1 ? 8 : 1);
      }
    }
  put('rug', RUG.x, RUG.z, 1.1, 0.3);
  put('nest', NEST.x, NEST.z, 1.15, 0);
  if (gray) return;
  put('flame', FIRE.x, FIRE.z, 1.15, 0, 5);
  for (const p of PITS) put('flame', p.x, p.z, 0.62, 1, 5);
  const K = CORNER;
  put('stand', K.stand.x, K.stand.z, 1, 0);
  block(K.stand.x, K.stand.z, 0.3, 0);
  put('flame', K.fire.x, K.fire.z, 0.7, 2, 5);
  put('pit', K.fire.x, K.fire.z, 1.05, 0);
  block(K.fire.x, K.fire.z, 0.6, 0);
  put('tent', K.tent.x, K.tent.z, 1, 0.12);
  block(K.tent.x, K.tent.z, 1.35, 2.2);
  put('hideframe', K.frame.x, K.frame.z, 1, -0.45);
  block(K.frame.x, K.frame.z, 0.8, 0);
  put('bench', K.bench.x, K.bench.z, 1, -0.95);
  block(K.bench.x, K.bench.z, 0.7, 0);
  put('woodpile', K.wood.x, K.wood.z, 1, -0.5);
  block(K.wood.x, K.wood.z, 0.55, 0);
  put('vine', FRUIT.x, FRUIT.z, 1, 0);
  put('vine', FRUIT2.x, FRUIT2.z, 0.99, 2);
}
/** Trees that were set by hand beyond the first clearing, and a ring of mushrooms where hardly anybody goes. Nobody knows why. */
export function landmarks(f: Sower) {
  for (const [s, x, z, k] of [
    ['bigtree', GLADE.x + 6.2, GLADE.z - 6.6, 1.05],
    /* north of the road, between it and the stones */ ['bigtree', -7.3, -33.3, 1.0],
    ['treefern', -4.6, -24.8, 1.0],
    ['bigtree', -49.6, -9, 1.1],
    ['treefern', -42.6, -20, 1],
  ] as const)
    big(f, s, x, z, k, false);
  for (let n = 0; n < 11; n++) {
    const a = (n / 11) * 6.283,
      x = HOLLOW.x + Math.cos(a) * 2.15,
      z = HOLLOW.z - 0.4 + Math.sin(a) * 1.95;
    f.grow('mushroom', x, z, f.at(x, z).range(0.95, 1.7), SPECIES.mushroom!.tints[0]!);
  }
}
/** How far the forest of the west goes: metres round lines from place to place. Not measured from the ways, or a way that moves would move its far edge. */
const BELT: [P2, P2, number][] = [
  [HOME, HOME, 32.5],
  [CAMP, CAMP, 26],
  [GLADE, GLADE, 17.5],
  [HOME, CAMP, 12.6],
  [HOME, GLADE, 12.4],
  [GLADE, { x: -46, z: -6 }, 12],
  [{ x: -46, z: -6 }, HOLLOW, 12],
  [HOLLOW, CAMP, 12],
];
/** The jungle around the lanes and the hollow. Same planting rules as round the nest: masses of one hue, shoulders of low things along the paths, rests between groups. */
export function wilds(f: Sower) {
  const camp = (x: number, z: number) => Math.hypot(x - CAMP.x, z - CAMP.z),
    belt = (x: number, z: number) =>
      Math.hypot(x, z) > 26.5 && BELT.some(([a, b, r]) => (a === b ? Math.hypot(x - a.x, z - a.z) : seg(x, z, a, b)) < r),
    sow = (
      kinds: string | string[],
      dice: number,
      tries: number,
      gap: number,
      size: [number, number],
      ok: (x: number, z: number, e: number, o: number) => number,
      name = [kinds].flat()[0]!,
      apart = [kinds].flat(),
    ) =>
      f.sow({
        name: 'west ' + name,
        dice,
        tries,
        area: [-62, 12, -66, 30],
        kinds,
        size,
        gap,
        apart,
        ok: (x, z, s) => (belt(x, z) && woods(s, x, z) ? ok(x, z, tendedEdge(x, z, false), openness(x, z)) : 0),
        put: (s, x, z, k) => big(f, s, x, z, k, false),
      }),
    wild = (o: number) => 1 - smooth(0.02, 0.4, o),
    clump = (x: number, z: number, f: number) => smooth(0.45, 0.7, 0.5 + 0.5 * Math.sin(x * f + 1) * Math.cos(z * f * 1.3 + 2));
  sow(
    ['treefern', 'bigtree', 'youngfern', 'youngfern', 'cycad', 'treefern'],
    142,
    1.34,
    3.7,
    [0.8, 1.2],
    (x, z, e, o) => (o < 0.06 && e > -0.4 && camp(x, z) > 20.5 ? 1 : 0),
    'trees',
    TREES,
  );
  sow('broadleaf', 1006, 0.0236, 2.6, [0.9, 1.6], (x, z, e, o) => wild(o) * (e > -0.6 ? 1 : 0.2) * (camp(x, z) > 18.5 ? 1 : 0));
  sow(
    'fern',
    1,
    0.0759,
    2.2,
    [1.2, 2.0],
    (x, z, e, o) => wild(o) * (e > -1 ? 1 : 0.25) * (camp(x, z) > 17.5 ? 1 : 0.1),
    'large ferns',
    ['fern', 'broadleaf'],
  );
  sow(
    'fern',
    1,
    0.205,
    1.1,
    [0.5, 1.0],
    (x, z, _e, o) => wild(o) * (0.08 + 0.92 * clump(x, z, 0.5)) * (camp(x, z) > 17 ? 1 : 0.25),
  );
  sow(
    'grass',
    2,
    1.18,
    0.7,
    [0.7, 1.4],
    (x, z, _e, o) => smooth(0.1, 0.4, o) * (1 - smooth(0.6, 1, o)) + (camp(x, z) < 15 ? 0.05 : 0),
  );
  sow(
    'flower',
    2,
    0.272,
    0.8,
    [0.8, 1.3],
    (x, z, _e, o) =>
      0.8 * smooth(0.15, 0.4, o) * clump(x + 5, z, 0.42) * (camp(x, z) < 16 ? 0.15 : 1) +
      (Math.hypot(x - GLADE.x, z - GLADE.z) < 7 ? 0.25 : 0),
  );
  sow('mushroom', 1, 0.0206, 1.5, [0.7, 1.2], (_x, _z, _e, o) => 0.4 * smooth(0.05, 0.4, wild(o)));
  sow(
    'litter',
    2,
    0.335,
    0.7,
    [0.8, 1.7],
    (x, z, _e, o) => smooth(0.12, 0.4, o) * (1 - smooth(0.7, 1, o)) * clump(x + 9, z, 0.5),
  );
}
/** Pebbles lie where something has stopped them: at a rock, a trunk, a boulder, now and then with a larger one beside them. On open ground there are no others. */
export function stones(f: Sower) {
  for (const i of [...f.items]) {
    if (!['rock', 'bigtree', 'boulder', 'crag'].includes(i.s) || (i.s === 'rock' && i.k < 0.5)) continue;
    /* the stream and the rock have their own */ if (
      (i.x > 12 && i.z < -24) ||
      i.x > 30 ||
      i.z < NORTH.z ||
      marshMask(i.x, i.z) > 0
    )
      continue;
    const r = f.at(i.x, i.z, STONES.dice),
      R = (SPECIES[i.s]!.radius || 0.8) * i.k + 0.32,
      from = r.range(0, 6.283);
    let want = Math.floor(STONES.share * (Math.hypot(i.x, i.z) < WORLD ? 0.4 : 1) + r.next());
    for (let n = 0; n < 8 && want > 0; n++) {
      const a = from + (n * 3 * 6.283) / 8,
        x = i.x + Math.sin(a) * R,
        z = i.z + Math.cos(a) * R,
        shore = pondDist(x, z);
      if (openness(x, z) < 0.45 || (shore > -1 && shore < 1.4) || !dry(x, z)) continue;
      f.grow('pebble', x, z, r.range(0.6, 2.4), f.at(x, z, 'hue').pick(SPECIES.pebble!.tints));
      if (r.next() < 0.36) f.grow('rock', x + 0.42 * Math.cos(a), z - 0.42 * Math.sin(a), r.range(0.26, 0.42), 6);
      want--;
    }
  }
}
/** share: how many lie at each, on average, where there is room; round the nest it stays quiet */ const STONES = {
  dice: 'stones 478',
  share: 3.64,
};
