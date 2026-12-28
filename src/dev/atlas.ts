/** The world as a map, for tools only: paths, regions, places with names, where he can walk and what stops him. Nothing in the game reads this. */
import { pageEnd } from '../world/outer';
import type { Game } from '../main';
import { BOG } from '../game/swamp';
import { RULES } from '../game/caveman';
import { FROG_SEAT, FRUIT, GRAN, NEST, PEOPLE, POST, CAVES, SIGNS, CORNER, atWindow } from '../game/layout';
import { seg, type P2 } from '../world/ground';
import * as M from '../world/marsh';
import * as R from '../world/stone';
import { SPECIES } from '../world/plants';
import { streamDist } from '../world/stream';
import * as K from '../world/lines';
import { CAMP, FALLS, FORDS, GATE, GLADE, HOLLOW, PEEK, POND, STALL, WORLD, type Way } from '../world/lines';
import { lineOf } from '../world/ways';
import { depthAt, walkEdge as edgeAt, edgeOut, heightAt, openness, pondDist } from '../world/terrain';

/** half his width when he bumps into something, as BODY in hero.ts */ const BODY = 0.88;
const CELL = 0.4;

export interface Path {
  id: string;
  name: string;
  /** the middle of the trodden ground, a point every metre or so */ line: P2[];
}
const path = (w: Way): Path => ({
  id: w.id,
  name: w.name,
  line: w.kind === 'bare' ? curveless(w.points) : lineOf(w),
});
/** straight from corner to corner, a point every metre */
const curveless = (pts: P2[]) => {
  const o: P2[] = [];
  pts.slice(1).forEach((b, i) => {
    const a = pts[i]!,
      n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z)));
    for (let k = i ? 1 : 0; k <= n; k++) o.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
  });
  return o;
};
export const PATHS: Path[] = [
  K.TO_SWAMP,
  K.TO_GRANNY,
  K.TO_CAMP,
  K.BACK,
  K.TO_CAVES,
  K.TO_MOUTH,
  K.FERNWAY,
  K.THROUGH_HALL,
  ...K.TRAILS,
].map(path);
export const REGIONS = [
  { name: 'HOME', x: 0, z: 0, r: WORLD - 3.5 },
  { name: 'CAMP', ...CAMP },
  { name: "GRANNY'S GLADE", ...GLADE },
  { name: 'HOLLOW', ...HOLLOW },
  { name: 'SWAMP', ...K.SWAMP },
  { name: 'BARE ROCK', ...K.STEPS },
  { name: 'HALL', x: 20.75, z: -98, r: 0, line: [K.HALL.a, K.HALL.b], w: K.HALL.r },
  { name: 'OUTLOOK', ...K.OUTLOOK },
];
export const PLACES: { name: string; x: number; z: number }[] = [
  { name: 'nest', ...NEST },
  { name: 'pond (first frog)', x: POND.x, z: POND.z },
  { name: 'high fruit', ...FRUIT },
  { name: 'old stall place', ...STALL },
  { name: '4 keep-out signs', x: (SIGNS[0]!.x + SIGNS[3]!.x) / 2, z: (SIGNS[0]!.z + SIGNS[3]!.z) / 2 },
  { name: 'frog seat', ...FROG_SEAT },
  { name: 'gate and guard', x: GATE.x, z: GATE.z },
  { name: 'drum and totem', ...POST },
  { name: 'kitchen window', ...atWindow(2, 0.6) },
  { name: 'peephole', ...PEEK },
  { name: 'cave 1', ...CAVES[0]! },
  { name: 'cave 3', ...CAVES[2]! },
  { name: 'granny', ...GRAN },
  { name: 'wig stand', ...CORNER.stand },
  { name: 'mushroom ring', x: HOLLOW.x, z: HOLLOW.z },
  { name: 'ford', x: FORDS[0]!.x, z: FORDS[0]!.z },
  { name: 'waterfall', ...FALLS },
  { name: 'fisherman lands', ...M.GATE },
  { name: 'crocodile and egg', ...M.CROC },
  { name: "fisherman's place", ...M.MOOR },
  { name: 'frog choir', ...M.PADS[2]! },
  { name: 'the drowned one', ...M.BONES },
  { name: 'the island', ...M.TURTLE },
  { name: 'portraits', ...M.GALLERY },
  ...M.TRAPS.map((q, i) => ({ name: `trap ${i + 1}`, ...q })),
  { name: 'cave mouth (hungry one)', ...K.MOUTH },
  { name: 'big fire', ...R.FIRE },
  { name: 'armoured one', ...K.PLUG },
  { name: 'burnt stump', ...K.STUMP },
  { name: 'warm stones', ...K.BOWL },
  { name: 'view of the volcano', ...K.VIEW },
];

type Solid = Game['world']['obstacles'][number];
export interface Floor {
  /** cells he can stand on: "i,j" */ cells: Set<string>;
  solid: Solid[];
}
/** The ground he gets to from his nest, flooded like tools/reach.mjs, with the width he bumps into things with. `his`: also what stops only him. */
export function flood(solid: Solid[]): Floor {
  const grid = new Map<string, Solid[]>(),
    G = 4;
  for (const o of solid) {
    const q = o.r + BODY;
    for (let i = Math.floor((o.x - q) / G); i <= Math.floor((o.x + q) / G); i++)
      for (let j = Math.floor((o.z - q) / G); j <= Math.floor((o.z + q) / G); j++) {
        const k = `${i},${j}`;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k)!.push(o);
      }
  }
  const ok = (x: number, z: number) =>
      edgeAt(x, z) < 0 &&
      (grid.get(`${Math.floor(x / G)},${Math.floor(z / G)}`) ?? []).every((o) => Math.hypot(o.x - x, o.z - z) > o.r + BODY),
    cells = new Set(['0,2']),
    q: [number, number][] = [[0, 2]];
  while (q.length) {
    const [i, j] = q.pop()!;
    for (const [a, b] of [
      [i + 1, j],
      [i - 1, j],
      [i, j + 1],
      [i, j - 1],
    ] as const) {
      const k = `${a},${b}`;
      if (cells.has(k) || !ok(a * CELL, b * CELL)) continue;
      cells.add(k);
      q.push([a, b]);
    }
  }
  return { cells, solid };
}
/** what stops him: something with a body, the edge of the land with green in front of it or with rock, the end of the page where the drawing runs out, or the edge with nothing there to see */
export type Why = 'thing' | 'green' | 'cliff' | 'page' | 'story' | 'nothing';
export interface Stop {
  x: number;
  z: number;
  why: Why;
  what: string;
  /** the way out */ nx: number;
  nz: number;
}
const FLAT = ['grass', 'flower', 'litter', 'pebble', 'mushroom', 'flatstone', 'rug', 'lily', 'glowcaps'];
/** Every border cell of that ground with its reason. rock: points of the cliffs' meshes near the ground. story: solid things that go away later, with names. */
export function stops(g: Game, f: Floor, rock: P2[], story: { o: Solid; name: string }[]): Stop[] {
  const items = g.world.items.filter((i) => !FLAT.includes(i.s) && SPECIES[i.s]!.look.tall * i.k > 0.35 && !SPECIES[i.s]!.float),
    near = <T extends P2>(l: T[]) => {
      const m = new Map<string, T[]>();
      for (const q of l) {
        const k = `${Math.floor(q.x / 4)},${Math.floor(q.z / 4)}`;
        if (!m.has(k)) m.set(k, []);
        m.get(k)!.push(q);
      }
      return (x: number, z: number) => {
        const o: T[] = [];
        for (let a = -1; a <= 1; a++)
          for (let b = -1; b <= 1; b++) o.push(...(m.get(`${Math.floor(x / 4) + a},${Math.floor(z / 4) + b}`) ?? []));
        return o;
      };
    },
    items_ = near(items),
    rock_ = near(rock),
    out: Stop[] = [];
  for (const c of f.cells) {
    const [i, j] = c.split(',').map(Number) as [number, number];
    let nx = 0,
      nz = 0;
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const)
      if (!f.cells.has(`${i + a},${j + b}`)) {
        nx += a;
        nz += b;
      }
    if (!nx && !nz) continue;
    const L = Math.hypot(nx, nz),
      x = i * CELL,
      z = j * CELL;
    nx /= L;
    nz /= L;
    const o = f.solid.find((q) => Math.hypot(q.x - x - nx * 0.45, q.z - z - nz * 0.45) < q.r + BODY),
      s = o && story.find((q) => q.o === o);
    if (o) {
      const it = items.reduce<[number, string]>(
        (m, q) => {
          const d = Math.hypot(q.x - o.x, q.z - o.z);
          return d < m[0] ? [d, q.s] : m;
        },
        [1.2, 'solid without a plant or rock of its own'],
      )[1];
      out.push({ x, z, nx, nz, why: s ? 'story' : 'thing', what: s ? s.name : it });
      continue;
    }
    /* the edge of the land: is there anything a player would take for a border, within a step and a half? */ const px =
        x + nx * 1.3,
      pz = z + nz * 1.3,
      by = items_(px, pz).filter((q) => Math.hypot(q.x - px, q.z - pz) < 0.7 + Math.max(SPECIES[q.s]!.radius, 0.6) * q.k),
      /* low plants and a single fern are nothing one stops at: something as high as his back, or a thicket */ v = by.find((q) => SPECIES[q.s]!.look.tall * q.k > 1.6) ?? (by.length > 3 ? by[0] : undefined);
    if (pageEnd(x, z) < 1.2) out.push({ x, z, nx, nz, why: 'page', what: 'the drawing runs out' });
    else if (rock_(px, pz).some((q) => Math.hypot(q.x - px, q.z - pz) < 1.9)) out.push({ x, z, nx, nz, why: 'cliff', what: 'cliff' });
    else if (v) out.push({ x, z, nx, nz, why: 'green', what: v.s });
    else out.push({ x, z, nx, nz, why: 'nothing', what: 'edge of the land' });
  }
  return out;
}
/** Stops of the same kind that touch each other, as one stretch with its length. */
export function stretches(l: Stop[], gap = 1.0) {
  const left = new Set(l),
    out: { x: number; z: number; n: number; metres: number; open: number; nx: number; nz: number }[] = [];
  while (left.size) {
    const first = left.values().next().value!,
      q = [first],
      all: Stop[] = [];
    left.delete(first);
    while (q.length) {
      const a = q.pop()!;
      all.push(a);
      for (const b of left)
        if (Math.hypot(a.x - b.x, a.z - b.z) < gap) {
          left.delete(b);
          q.push(b);
        }
    }
    const m = (k: (s: Stop) => number) => all.reduce((a, s) => a + k(s), 0) / all.length,
      cx = m((s) => s.x),
      cz = m((s) => s.z),
      mid = all.reduce((a, s) => (Math.hypot(s.x - cx, s.z - cz) < Math.hypot(a.x - cx, a.z - cz) ? s : a));
    out.push({
      x: +mid.x.toFixed(1),
      z: +mid.z.toFixed(1),
      nx: mid.nx,
      nz: mid.nz,
      n: all.length,
      metres: +(all.length * CELL * 0.85).toFixed(1),
      /* trodden ground just beyond: it does not only stop, it looks as if it went on */ open: +m((s) =>
        openness(s.x + s.nx * 1.5, s.z + s.nz * 1.5),
      ).toFixed(2),
    });
  }
  return out.sort((a, b) => b.metres - a.metres);
}
/** Whoever watches, where he stands in his day, and how far he sees. The same rays as the game's, at the height of his body. */
export function sights(
  g: Game,
  men: { p: { id: string; kind: string } }[],
  fisher: { x: number; z: number; look: number },
  painter: P2,
) {
  const senses = g.session.senses,
    out: { name: string; x: number; z: number; watches: boolean; fan: P2[] }[] = [];
  const fan = (x: number, z: number, yaw: number, range: number) => {
    const l: P2[] = [],
      a = { x, y: heightAt(x, z) + 1.5, z };
    for (let k = -14; k <= 14; k++) {
      const w = yaw + (k / 14) * 0.95;
      let d = 0.5;
      while (d < range) {
        const b = { x: x + Math.sin(w) * (d + 0.5), y: 0, z: z + Math.cos(w) * (d + 0.5) };
        b.y = heightAt(b.x, b.z) + 1.3;
        if (!senses.clear(a, b)) break;
        d += 0.5;
      }
      l.push({ x: x + Math.sin(w) * d, z: z + Math.cos(w) * d });
    }
    return l;
  };
  for (const { p } of men)
    for (const s of PEOPLE.find((q) => q.id === p.id)!.day) {
      const watches = !['granny', 'girl', 'guard', 'kid'].includes(p.kind);
      out.push({ name: p.id, x: s.x, z: s.z, watches, fan: watches ? fan(s.x, s.z, s.yaw ?? 0, RULES.range) : [] });
    }
  out.push({ name: 'fisherman', x: fisher.x, z: fisher.z, watches: true, fan: fan(fisher.x, fisher.z, fisher.look, BOG.sight) });
  out.push({ name: 'painter', x: painter.x, z: painter.z, watches: false, fan: [] });
  return out;
}
/** Along a path: how open the ground is, whether he can stand there, how deep the water is, and how far the line is from being straight. */
export function survey(p: Path, f: Floor) {
  let len = 0,
    straight = 0,
    run: { at: P2; to: P2; metres: number } | null = null;
  const pts = p.line.map((q, i) => {
    if (i) len += Math.hypot(q.x - p.line[i - 1]!.x, q.z - p.line[i - 1]!.z);
    return {
      s: +len.toFixed(1),
      x: +q.x.toFixed(1),
      z: +q.z.toFixed(1),
      open: +openness(q.x, q.z).toFixed(2),
      stand: f.cells.has(`${Math.round(q.x / CELL)},${Math.round(q.z / CELL)}`),
      wet: +Math.max(depthAt(q.x, q.z), pondDist(q.x, q.z) < 0 ? 0.3 : 0, streamDist(q.x, q.z) < 0 ? 0.2 : 0).toFixed(2),
    };
  });
  /* longest piece that stays within 0.6 m of its own chord */ for (let i = 0; i < p.line.length; i++)
    for (let k = p.line.length - 1; k > i + 1; k--) {
      const a = p.line[i]!,
        b = p.line[k]!,
        L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L <= straight) break;
      if (p.line.slice(i, k).every((q) => seg(q.x, q.z, a, b) < 0.6)) {
        straight = L;
        run = { at: a, to: b, metres: +L.toFixed(1) };
        break;
      }
    }
  return { id: p.id, name: p.name, metres: +len.toFixed(1), straight: run, pts };
}
/** What is wrong with the lines themselves: a way that begins or ends nowhere, runs through water without a ford, or has something solid in it, and a stream that does not reach the water it runs to. */
export function faults(solid: Solid[], items: { s: string; x: number; z: number }[] = []): { id: string; what: 'nowhere' | 'water' | 'thing' | 'mouth' | 'wood'; text: string }[] {
  const ENDS: { name: string; x: number; z: number; r: number }[] = [
      { name: 'the clearing', ...K.HOME, r: K.CLEARING.w },
      { name: 'the bay of the clearing', ...K.CLEARING.bay.to, r: 1 },
      { name: 'the camp', ...CAMP },
      { name: "granny's glade", ...GLADE },
      { name: 'the wide place', ...STALL },
      { name: 'the hollow', ...HOLLOW },
      { name: 'the swamp', ...K.SWAMP },
      { name: 'the steps', ...K.STEPS },
      { name: 'the outlook', ...K.OUTLOOK },
      { name: 'the mouth of the cave', ...K.MOUTH, r: 1 },
      { name: 'the pond', x: POND.x, z: POND.z, r: POND.r + 1.6 },
    ],
    out: ReturnType<typeof faults> = [],
    D = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.z - b.z),
    n = (v: number) => v.toFixed(1),
    inPlace = (p: P2) => ENDS.some((e) => D(e, p) < e.r);
  for (const w of PATHS) {
    for (const [end, p] of [
      ['begins', w.line[0]!],
      ['ends', w.line[w.line.length - 1]!],
    ] as const) {
      /* on another way is as good as at a place */ if (
        inPlace(p) ||
        PATHS.some((o) => o !== w && o.line.some((q) => D(q, p) < 1.5))
      )
        continue;
      const near = ENDS.reduce((a, b) => (D(a, p) - a.r < D(b, p) - b.r ? a : b));
      out.push({
        id: w.id,
        what: 'nowhere',
        text: `${end} nowhere, at ${n(p.x)}, ${n(p.z)}: ${n(D(near, p) - near.r)} m from the edge of ${near.name}`,
      });
    }
    /* in the swamp the water is the place */ const wet = w.line.filter(
      (p) =>
        D(p, K.SWAMP) > K.SWAMP.r &&
        FORDS.every((f) => D(f, p) > 2.6) &&
        (pondDist(p.x, p.z) < 0 || streamDist(p.x, p.z) < 0 || depthAt(p.x, p.z) > 0.2),
    );
    if (wet.length) {
      const a = wet[0]!,
        b = wet[wet.length - 1]!;
      out.push({
        id: w.id,
        what: 'water',
        text: `runs through water without a ford, ${n(a.x)}, ${n(a.z)} to ${n(b.x)}, ${n(b.z)}`,
      });
    }
    for (const o of solid) {
      const d = Math.min(...w.line.slice(1).map((b, i) => seg(o.x, o.z, w.line[i]!, b))) - o.r - BODY;
      if (d < 0)
        out.push({
          id: w.id,
          what: 'thing',
          text: `something solid at ${n(o.x)}, ${n(o.z)} (radius ${n(o.r)}) reaches ${n(-d)} m into where he walks`,
        });
    }
  }
  /* nothing solid stands in stream or pond. In the swamp trees belong in the water, and the fall comes down between two rocks */ for (const o of [
    ...solid,
    ...items.filter((i) => ['bigtree', 'treefern', 'youngfern', 'cycad', 'cypress', 'snag'].includes(i.s)),
  ])
    if ((streamDist(o.x, o.z) < 0 || pondDist(o.x, o.z) < 0) && M.marshMask(o.x, o.z) < 0.35 && D(o, FALLS) > 3.4)
      out.push({ id: 'water', what: 'wood', text: `${'s' in o ? o.s : 'something solid'} stands in the water at ${n(o.x)}, ${n(o.z)}` });
  const last = K.COURSE[K.COURSE.length - 1]!,
    gap = Math.min(...Object.values(K.POOLS).map((q) => D({ x: K.SWAMP.x + q.x, z: K.SWAMP.z + q.z }, last) - q.r));
  if (gap > 0)
    out.push({ id: 'stream', what: 'mouth', text: `stops at ${n(last.x)}, ${n(last.z)}, ${n(gap)} m before the nearest pool` });
  return out;
}
export { edgeAt, edgeOut, openness, heightAt, CELL };
