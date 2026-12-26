import type { Obstacle } from '../hero/hero';
import { Rng, clamp, smooth } from '../core/rng';
import { SPECIES } from './plants';
import {
  atWindow,
  CAVES,
  CORNER,
  COVERS,
  COVERS_ONCE,
  FURNITURE,
  FORAGER,
  RUG,
  NEST,
  FRUIT,
  FIRE,
  PITS,
  GRAN,
} from '../game/layout';
import { openness as openNow, openBefore as openness, edgeBefore as edgeAt, noise2, pondDist } from './terrain';
import { RIDGES, CRAGS, STALL, CAMP, GLADE, HOLLOW, NORTH } from './lines';
interface Item {
  dead?: boolean;
  s: string;
  x: number;
  z: number;
  k: number;
  yaw: number;
  tint: number;
}
/** spots in the old clearing that were cleared for something */
export const FURNISHED = [
  { ...FORAGER, r: 2.4 },
  /* where the old woman used to sit; it stays open, and what is sown round it stays as it was */ { x: -9.3, z: -20.8, r: 2.6 },
  { x: STALL.x, z: STALL.z, r: 3 },
  { ...FRUIT, r: 1.4 },
  { x: -5.0, z: -10.4, r: 2 },
  { x: -17.2, z: -21.4, r: 2 },
];
/** Caves, ridges, camp furniture and hiding places, from the numbers in layout.ts. */
export function furnish(items: Item[], solid: Obstacle[], gray: boolean) {
  const q = new Rng(77),
    put = (s: string, x: number, z: number, k = 1, yaw = 0, tint = 6) => {
      const g = gray || !SPECIES[s] ? `g_${s}` : s;
      if (gray && !SPECIES[g] && s !== 'slab' && s !== 'rack' && s !== 'fire' && s !== 'pit') return;
      items.push({ s: SPECIES[g] ? g : 'g_block', x, z, k, yaw, tint });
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
  for (const [a, b] of RIDGES) {
    const L = Math.hypot(b.x - a.x, b.z - a.z),
      n = Math.max(1, Math.round(L / 1.45)),
      yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      put('ridge', a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, q.range(0.92, 1.08), yaw + (q.next() < 0.5 ? Math.PI : 0));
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
      const hue = q.pick([1, 8, 1]);
      for (let i = 0; i < 10; i++) {
        const a = (i / 9) * 6.283,
          d = i === 9 ? 0 : c.r * 0.58;
        put('reeds', c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, q.range(0.85, 1.05), q.range(0, 6.28), hue);
      }
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 6.283 + 0.3;
        put(
          'fern',
          c.x + Math.cos(a) * c.r * 0.98,
          c.z + Math.sin(a) * c.r * 0.98,
          q.range(0.6, 0.85),
          q.range(0, 6.28),
          hue === 1 ? 8 : 1,
        );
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
  put('vine', GLADE.x + 4.2, GLADE.z - 4.4, 0.99, 2);
}
/** The old woman has moved to the glade, where things were growing: they make room, and nothing else changes its place. */
export function makeRoom(items: Item[], solid: Obstacle[], from: number) {
  const near = (x: number, z: number, d: number) =>
    Math.hypot(x - GRAN.x - 0.4, z - GRAN.z) < d || Math.hypot(x - GRAN.x - 2.6, (z - GRAN.z + 2.4) * 1.25) < d + 0.5;
  items.forEach((i, k) => {
    if (k >= from && near(i.x, i.z, 3.4)) i.dead = true;
  });
  const own = Object.values(CORNER);
  for (let i = solid.length - 1; i >= 0; i--) {
    const o = solid[i]!;
    if (near(o.x, o.z, 3.4) && !own.some((q) => q.x === o.x && q.z === o.z)) solid.splice(i, 1);
  }
}
/** The jungle around the lanes and the hollow. Same planting rules as the clearing: masses of one hue, shoulders of low things along the paths, rests between groups. */
export function wilds(items: Item[], solid: Obstacle[], r: Rng) {
  const LEAFY = ['fern', 'broadleaf', 'cycad', 'youngfern', 'treefern'],
    own = items.length,
    taken: Item[] = items.filter((i) => !i.dead),
    camp = (x: number, z: number) => Math.hypot(x - CAMP.x, z - CAMP.z);
  const put = (s: string, x: number, z: number, k: number) => {
    const sp = SPECIES[s]!,
      t = sp.tints,
      it: Item = {
        s,
        x,
        z,
        k,
        yaw: r.range(0, 6.28),
        tint: LEAFY.includes(s)
          ? t[Math.min(t.length - 1, Math.floor(clamp((noise2(x * 0.13 + 3, z * 0.13 + 7) - 0.5) * 1.5 + 0.5) * t.length))]!
          : r.pick(t),
      };
    items.push(it);
    taken.push(it);
    if (sp.look.stiff >= 0.4 && !['mushroom', 'log', 'pebble'].includes(s))
      solid.push({
        x,
        z,
        r: sp.radius * k * (s === 'treefern' || s === 'youngfern' ? 0.8 : 1),
        big: false,
        push: !!sp.push,
        tall: s === 'bigtree',
        ...(s === 'bigtree' ? { h: 9 } : s === 'rock' ? { h: 0.85 * k } : {}),
      });
  };
  const free = (x: number, z: number, d: number, list: string[]) =>
      taken.every((i) => !list.includes(i.s) || Math.abs(i.x - x) > d || Math.hypot(i.x - x, i.z - z) > d),
    BIG = ['bigtree', 'treefern', 'youngfern', 'rock', 'cycad'],
    clear = (x: number, z: number) =>
      FURNISHED.every((f) => Math.hypot(f.x - x, f.z - z) > f.r + 0.5) &&
      COVERS_ONCE.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 0.7) &&
      Math.hypot(GLADE.x + 4.2 - x, GLADE.z - 4.4 - z) > 1.2;
  const sow = (
    s: string | string[],
    n: number,
    gap: number,
    k: [number, number],
    ok: (x: number, z: number, e: number, o: number) => number,
    group = [s].flat(),
  ) => {
    let c = 0;
    for (let i = 0; i < n * 40 && c < n; i++) {
      const x = r.range(-62, 12),
        z = r.range(-66, 30),
        e = edgeAt(x, z);
      if (e > 9 || Math.hypot(x, z) < 26.5 || !clear(x, z)) continue;
      const o = openness(x, z);
      if (r.next() > ok(x, z, e, o) || !free(x, z, gap, group)) continue;
      put(typeof s === 'string' ? s : r.pick(s), x, z, r.range(...k));
      c++;
    }
  };
  const wild = (o: number) => 1 - smooth(0.02, 0.4, o),
    clump = (x: number, z: number, f: number) => smooth(0.45, 0.7, 0.5 + 0.5 * Math.sin(x * f + 1) * Math.cos(z * f * 1.3 + 2));
  put('bigtree', GLADE.x + 6.2, GLADE.z - 6.6, 1.05);
  put('bigtree', -8.4, -27.6, 1.0);
  put('treefern', -4.6, -24.8, 1.0);
  put('bigtree', -49.6, -9, 1.1);
  put('treefern', -42.6, -20, 1);
  sow(
    ['treefern', 'bigtree', 'youngfern', 'youngfern', 'cycad', 'treefern'],
    120,
    3.7,
    [0.8, 1.2],
    (x, z, e, o) => (o < 0.06 && e > -0.4 && camp(x, z) > 20.5 ? 1 : 0),
    BIG,
  );
  sow('rock', 26, 4, [0.7, 1.5], (x, z, e, o) => (o < 0.12 && e > -1 && camp(x, z) > 20 ? 0.6 : 0), BIG);
  sow('broadleaf', 46, 2.6, [0.9, 1.6], (x, z, e, o) => wild(o) * (e > -0.6 ? 1 : 0.2) * (camp(x, z) > 18.5 ? 1 : 0));
  sow('fern', 90, 2.2, [1.2, 2.0], (x, z, e, o) => wild(o) * (e > -1 ? 1 : 0.25) * (camp(x, z) > 17.5 ? 1 : 0.1), [
    'fern',
    'broadleaf',
  ]);
  sow('fern', 170, 1.1, [0.5, 1.0], (x, z, _e, o) => wild(o) * (0.08 + 0.92 * clump(x, z, 0.5)) * (camp(x, z) > 17 ? 1 : 0.25));
  sow(
    'grass',
    230,
    0.7,
    [0.7, 1.4],
    (x, z, _e, o) => smooth(0.1, 0.4, o) * (1 - smooth(0.6, 1, o)) + (camp(x, z) < 15 ? 0.05 : 0),
  );
  sow(
    'flower',
    46,
    0.8,
    [0.8, 1.3],
    (x, z, _e, o) =>
      0.8 * smooth(0.15, 0.4, o) * clump(x + 5, z, 0.42) * (camp(x, z) < 16 ? 0.15 : 1) +
      (Math.hypot(x - GLADE.x, z - GLADE.z) < 7 ? 0.25 : 0),
  );
  sow('mushroom', 22, 1.5, [0.7, 1.2], (_x, _z, _e, o) => 0.4 * smooth(0.05, 0.4, wild(o)));
  sow('pebble', 60, 0.8, [0.6, 2.4], (x, z, _e, o) =>
    camp(x, z) < 17 ? 0.8 : 0.35 * smooth(0.12, 0.4, o) * (1 - smooth(0.7, 0.97, o)),
  );
  sow('litter', 70, 0.7, [0.8, 1.7], (x, z, _e, o) => smooth(0.12, 0.4, o) * (1 - smooth(0.7, 1, o)) * clump(x + 9, z, 0.5));
  void own;
}
/** The path that once came into the camp from the west has grown over; it ends in a small clearing. Sown last, by dice of its own. */
export function overgrow(items: Item[], solid: Obstacle[], r: Rng) {
  const inside = (q: { x: number; z: number }) => Math.hypot(q.x - HOLLOW.x, q.z - HOLLOW.z) < HOLLOW.r - 0.5;
  for (const i of items) if (inside(i)) i.dead = true;
  for (let i = solid.length - 1; i >= 0; i--) if (inside(solid[i]!)) solid.splice(i, 1);
  const own: Item[] = [];
  for (let i = 0; i < 900 && own.length < 34; i++) {
    const x = r.range(-50, -36),
      z = r.range(-40, -24);
    if (openness(x, z) < 0.3 || openNow(x, z) > 0.08 || Math.hypot(x - CAMP.x, z - CAMP.z) < 20.5) continue;
    const s = ['treefern', 'broadleaf', 'fern', 'youngfern', 'fern', 'rock'][own.length % 6]!;
    if (own.some((q) => Math.hypot(q.x - x, q.z - z) < (s === 'treefern' || s === 'youngfern' ? 2.4 : 1.2))) continue;
    own.push({ s, x, z, k: r.range(0.9, 1.4), yaw: r.range(0, 6.28), tint: SPECIES[s]!.tints[0]! });
  }
  items.push(...own);
}
/** Seen while playing and set right afterwards, so that nothing else moves: what stood in a way or hid what matters, and stones that lay about anyhow. from = where the sowing of the wilds began. */
export function tidy(items: Item[], solid: Obstacle[], from: number, r: Rng) {
  const away = (ok: (i: Item, k: number) => boolean) => {
    items.forEach((i, k) => {
      if (i.dead || !ok(i, k)) return;
      i.dead = true;
      const n = solid.findIndex((o) => o.x === i.x && o.z === i.z);
      if (n >= 0) solid.splice(n, 1);
    });
  };
  const TALL = ['treefern', 'youngfern', 'cycad', 'bigtree'],
    LOW = ['fern', 'broadleaf'];
  /* the last bit of the way to the gate, between it and whoever looks at it */ away(
    (i, k) =>
      (TALL.includes(i.s) && i.x > -17.4 && i.x < -9.5 && i.z > -27.4 && i.z < -15) ||
      (i.s === 'treefern' && Math.hypot(i.x + 5.2, i.z + 12.4) < 0.1) ||
      (k >= from && LOW.includes(i.s) && i.x > -11.4 && i.x < -5 && i.z > -27.5 && i.z < -21.5),
  );
  for (const i of items) if (LOW.includes(i.s) && i.x > -19 && i.x < -4 && i.z > -31 && i.z < -15.5) i.k *= 0.62;
  /* the hiding place beside the lane */ const c = COVERS[COVERS.length - 2]!;
  away(
    (i) =>
      i.s !== 'reeds' &&
      i.s !== 'grass' &&
      !(i.s === 'fern' && Math.abs(Math.hypot(i.x - c.x, i.z - c.z) - c.r * 0.98) < 0.01) &&
      Math.hypot(i.x - c.x, i.z - c.z) < c.r + 0.3,
  );
  /* a ring of mushrooms where hardly anybody goes. Nobody knows why */ for (let n = 0; n < 11; n++) {
    const a = (n / 11) * 6.283;
    items.push({
      s: 'mushroom',
      x: HOLLOW.x + Math.cos(a) * 2.15,
      z: HOLLOW.z - 0.4 + Math.sin(a) * 1.95,
      k: r.range(0.95, 1.7),
      yaw: r.range(0, 6.28),
      tint: SPECIES.mushroom!.tints[0]!,
    });
  }
  /* stones lie where something has stopped them: at a rock, a trunk, the green edge, the water */ const stops = items.filter(
    (i) => !i.dead && ['rock', 'bigtree', 'boulder', 'crag', 'dome', 'block'].includes(i.s),
  );
  const more: Item[] = [];
  for (const i of items) {
    if (i.dead || i.s !== 'pebble') continue;
    if (openNow(i.x, i.z) < 0.45 && i.z > NORTH.z) continue;
    const at = stops.reduce<[number, Item | null]>(
      (b, q) => {
        const d = Math.hypot(q.x - i.x, q.z - i.z);
        return d < b[0] ? [d, q] : b;
      },
      [5.5, null],
    )[1];
    const shore = pondDist(i.x, i.z);
    if (shore > 0 && shore < 1.4) continue;
    if (!at) {
      i.dead = true;
      continue;
    }
    const a = Math.atan2(i.x - at.x, i.z - at.z),
      R = (SPECIES[at.s]?.radius || 0.8) * at.k + 0.32;
    if (at.s === 'dome' || at.s === 'block') continue;
    i.x = at.x + Math.sin(a) * R;
    i.z = at.z + Math.cos(a) * R;
    if (r.next() < 0.55)
      more.push({
        s: 'rock',
        x: i.x + 0.42 * Math.cos(a),
        z: i.z - 0.42 * Math.sin(a),
        k: r.range(0.26, 0.42),
        yaw: r.range(0, 6.28),
        tint: 6,
      });
  }
  items.push(...more);
}
