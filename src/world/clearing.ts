import * as THREE from 'three';
import { Rng, clamp, smooth } from '../core/rng';
import type { Bus } from '../core/events';
import type { Obstacle } from '../hero/hero';
import { SPECIES, Pen } from './plants';
import {
  heightAt,
  openness as openAll,
  openHome as openness,
  pondDist,
  POND,
  WORLD,
  buildTerrain,
  buildBog,
  depthAt,
  noise2,
  TRAILS,
  Reveal,
} from './terrain';
import { plantMaterials, groundMaterial, waterMaterial, bogMaterial, printMaterial } from '../render/materials';
import type { Pipeline } from '../render/pipeline';
import { U } from '../render/glsl';
import { furnish, makeRoom, overgrow, tidy, wilds, FURNISHED } from './dressing';
import { swampland } from './bog';
import { cavern, caveRock } from './cavern';
import { SWAMP, MOOR } from './marsh';
import { addSmoke } from './smoke';
import { brook, meadow, buildStream } from './brook';
import { FALLS } from './stream';
import { BEACON, BOWL, FIRE as DEN_FIRE, HEARTH, SPRINGS } from './stone';
import { CORNER, FIRE, PITS } from '../game/layout';
interface Lod {
  g: THREE.InstancedBufferGeometry;
  pos: THREE.InstancedBufferAttribute;
  rot: THREE.InstancedBufferAttribute;
  bend: THREE.InstancedBufferAttribute;
}
/** How far reeds are drawn bent while he is among them. */
const LAIR_BEND = 0.22;
const FADE = 4;
interface Batch {
  /** soft and low: out of the picture first, a long way off */ brush: boolean;
  /** only the reeds of a hiding place: 0..1, how much each one stays up for him */ hold: Float32Array | null;
  bend: Float32Array;
  pos: Float32Array;
  rot: Float32Array;
  tall: number;
  duck: Float32Array;
  ghost: Float32Array;
  top: number;
  view: Lod;
  shade: Lod | null;
  vel: Float32Array;
  x: Float32Array;
  z: Float32Array;
  r: Float32Array;
  soft: boolean;
  awake: boolean;
}
interface Item {
  dead?: boolean;
  s: string;
  x: number;
  z: number;
  k: number;
  yaw: number;
  tint: number;
}
export class Clearing {
  readonly reveal = new Reveal();
  readonly obstacles: Obstacle[] = [];
  /** everything that was planted, for tools */ items: Item[] = [];
  private batches: Batch[] = [];
  private pPos: THREE.InstancedBufferAttribute;
  private pRot: THREE.InstancedBufferAttribute;
  private pI = 0;
  private rip = 0;
  private rustleAt = 0;
  private revT = 0;
  constructor(
    private pipe: Pipeline,
    private bus: Bus,
    seed: number,
    /** bare shapes on bare ground: the room where the sneaking is tuned */ gray = false,
  ) {
    const r = new Rng(seed),
      add = (m: THREE.Object3D) => {
        m.frustumCulled = false;
        pipe.scene.add(m);
        return m;
      };
    const terr = buildTerrain();
    add(new THREE.Mesh(terr, groundMaterial())).renderOrder = 5;
    U.uReveal.value = this.reveal.tex;
    const wm = waterMaterial();
    wm.uniforms.uPond!.value.set(POND.x, POND.z, POND.r);
    const wg = new THREE.PlaneGeometry(16, 14);
    wg.rotateX(-Math.PI / 2);
    const w = add(new THREE.Mesh(wg, wm));
    w.position.set(POND.x, POND.level, POND.z);
    add(new THREE.Mesh(buildBog(), bogMaterial()));
    addSmoke(pipe.scene, [
      { ...FIRE, size: 0.72, rise: 8.5, n: 10 },
      ...PITS.map((p) => ({ ...p, size: 0.62, rise: 5, n: 7 })),
      { ...CORNER.fire, size: 0.5, rise: 3.6, n: 7 },
      { ...BOWL, size: 0.6, rise: 2.6, n: 8 },
      { x: MOOR.x + 2.9, z: MOOR.z + 0.3, size: 0.42, rise: 3.4, n: 6 },
      { ...DEN_FIRE, size: 0.28, rise: 2.6, n: 5 },
      { ...BEACON, size: 0.42, rise: 4, n: 6 },
      /* spray */ { x: FALLS.x, z: FALLS.z + 3.6, size: 0.6, rise: 0.9, n: 7 },
      { ...HEARTH, size: 0.42, rise: 3.4, n: 6 },
      ...SPRINGS.map((p) => ({ x: p.x, z: p.z, size: 0.75, rise: 2.2, n: 6 })),
    ]);
    // footprints
    const pg = new THREE.InstancedBufferGeometry(),
      pl = new THREE.PlaneGeometry(2.4, 2.4);
    pl.rotateX(-Math.PI / 2);
    pg.setIndex(pl.index);
    pg.setAttribute('position', pl.attributes.position!);
    this.pPos = new THREE.InstancedBufferAttribute(new Float32Array(1600).fill(-99), 4);
    this.pRot = new THREE.InstancedBufferAttribute(new Float32Array(1600), 4);
    pg.setAttribute('iPos', this.pPos);
    pg.setAttribute('iRot', this.pRot);
    pg.instanceCount = 400;
    add(new THREE.Mesh(pg, printMaterial()));
    if (gray) {
      this.reveal.fill(1);
      const items: Item[] = [];
      furnish(items, this.obstacles, true);
      this.plant(items, seed);
      return;
    }
    // ---- planting. Composition first: a stage, a dark frame behind it, low things in front, three ways out.
    const LEAFY = ['fern', 'broadleaf', 'cycad', 'youngfern', 'treefern'],
      hue = (s: string, x: number, z: number) => {
        const t = SPECIES[s]!.tints,
          one = r.pick(t);
        return LEAFY.includes(s)
          ? t[Math.min(t.length - 1, Math.floor(clamp((noise2(x * 0.13 + 3, z * 0.13 + 7) - 0.5) * 1.5 + 0.5) * t.length))]!
          : one;
      }; // neighbours share a colour, so the thicket reads as a few masses
    const items: Item[] = [],
      put = (s: string, x: number, z: number, k: number, tint?: number, yaw?: number) => {
        items.push({ s, x, z, k, yaw: yaw ?? r.range(0, 6.28), tint: tint ?? hue(s, x, z) });
        const sp = SPECIES[s]!;
        if (sp.look.stiff >= 0.4 && !['mushroom', 'log', 'pebble'].includes(s))
          this.obstacles.push({
            x,
            z,
            r: sp.radius * k * (s === 'treefern' || s === 'youngfern' ? 0.8 : 1),
            big: s === 'bigtree' || (s === 'rock' && k > 0.9),
            push: !!sp.push,
            tall: s === 'bigtree',
            ...(s === 'bigtree' ? { h: 9 } : s === 'rock' ? { h: 0.85 * k } : {}),
          });
      };
    const free = (x: number, z: number, d: number, list: string[]) =>
      items.every((i) => !list.includes(i.s) || Math.hypot(i.x - x, i.z - z) > d);
    const big = ['bigtree', 'treefern', 'youngfern', 'rock', 'cycad'];
    put('bigtree', -9.8, -8.2, 1.05, 0);
    put('bigtree', 4.6, -14.2, 1.15, 8);
    put('treefern', -5.2, -12.4, 1.0, 0);
    put('treefern', 9.8, -11.6, 0.95, 1);
    put('treefern', -13.6, -2.6, 0.9, 8);
    put('treefern', 17.6, -6.5, 1.05, 0);
    put('cycad', -7.4, -5.0, 1.0, 0);
    put('cycad', 7.2, 6.4, 0.72, 1);
    put('rock', -5.2, 4.6, 0.95);
    put('rock', 6.7, -6.8, 1.35);
    put('rock', 13.4, 3.9, 0.8);
    put('rock', -8.3, 7.4, 1.4);
    const log = { x: -10.4, z: -2.6, a: 0.75 };
    put('log', log.x, log.z, 1.0, 4, log.a);
    for (const o of [-1.8, -0.9, 0, 0.9, 1.8])
      this.obstacles.push({ x: log.x + o * Math.cos(log.a), z: log.z - o * Math.sin(log.a), r: 0.5, big: true, push: false });
    for (let i = 0; i < 1400 && items.length < 75; i++) {
      const a = r.range(0, 6.283),
        d = Math.sqrt(r.range(0.16, 1)) * 34,
        x = Math.cos(a) * d,
        z = Math.sin(a) * d;
      if (openness(x, z) > 0.12 || pondDist(x, z) < 1.5) continue;
      const south = z > 4 || (z > 0 && Math.abs(x) < 13);
      if (!free(x, z, south ? 5 : 3.5, big)) continue;
      put(
        south ? r.pick(['rock', 'cycad']) : r.pick(['treefern', 'bigtree', 'youngfern', 'youngfern', 'cycad', 'rock']),
        x,
        z,
        south ? r.range(0.6, 0.85) : r.range(0.8, 1.2),
      );
    }
    const scatter = (
      s: string,
      n: number,
      gap: number,
      k: [number, number],
      ok: (x: number, z: number, d: number) => number,
      group = [s],
    ) => {
      let c = 0;
      for (let i = 0; i < n * 30 && c < n; i++) {
        const a = r.range(0, 6.283),
          d = Math.sqrt(r.next()) * 33,
          x = Math.cos(a) * d,
          z = Math.sin(a) * d;
        if (r.next() > ok(x, z, d) || pondDist(x, z) < 0.35 || !free(x, z, gap, group) || !free(x, z, 0.75, big)) continue;
        put(s, x, z, r.range(...k));
        c++;
      }
    };
    const wild = (x: number, z: number) => 1 - smooth(0.02, 0.5, openness(x, z)),
      clump = (x: number, z: number, f: number) => smooth(0.45, 0.7, 0.5 + 0.5 * Math.sin(x * f + 1) * Math.cos(z * f * 1.3 + 2));
    // paths have shoulders: low things at the edge, tall leaves only a few steps back
    const deep = (x: number, z: number) =>
      [
        [2.3, 0],
        [-2.3, 0],
        [0, 2.3],
        [0, -2.3],
      ].every(([a, b]) => openness(x + a!, z + b!) < 0.3)
        ? 1
        : 0;
    // big shapes first, then medium, then small, with rests between the groups
    scatter('broadleaf', 20, 4.2, [1.3, 1.75], (x, z) => wild(x, z) * deep(x, z) * (z > 4 ? 0.12 : 1));
    scatter('fern', 38, 3.2, [1.5, 2.1], (x, z) => wild(x, z) * deep(x, z) * (z > 6 ? 0.2 : 1), ['fern', 'broadleaf']);
    scatter('fern', 140, 1.2, [0.5, 1.1], (x, z) => wild(x, z) * (0.06 + 0.94 * clump(x + 3, z, 0.5)) * (z > 7 ? 0.65 : 1));
    scatter('broadleaf', 46, 1.8, [0.6, 1.0], (x, z) => wild(x, z) * clump(x, z, 0.42) * (z > 6 ? 0.35 : 1));
    scatter('horsetail', 34, 0.8, [0.6, 1.0], (x, z) => (1 - smooth(0.4, 1.8, pondDist(x, z))) * (z < POND.z + 1 ? 1 : 0.15));
    scatter(
      'grass',
      220,
      0.7,
      [0.7, 1.4],
      (x, z) =>
        0.02 + 0.98 * smooth(0.1, 0.4, openness(x, z)) * (1 - smooth(0.5, 0.98, openness(x, z))) + 0.02 * clump(x, z, 0.8),
    );
    scatter('flower', 30, 0.7, [0.8, 1.2], (x, z, d) =>
      d > 5 ? 0.8 * smooth(0.15, 0.4, openness(x, z)) * smooth(0.6, 0.95, clump(x + 5, z, 0.42)) : 0,
    );
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * 6.283;
      put('mushroom', -9.4 + Math.cos(a) * 1.9 - 7.6, 7.2 + Math.sin(a) * 1.7, r.range(0.8, 1.5));
      /* they stood in the way; now they are in the west, see tidy */ items[items.length - 1]!.dead = true;
    }
    scatter('mushroom', 16, 1.5, [0.7, 1.2], (x, z) => 0.3 * smooth(0.05, 0.4, wild(x, z)));
    // the stage stays quiet; stones and leaves gather where the ground meets the green
    const rim = (x: number, z: number) => smooth(0.12, 0.4, openness(x, z)) * (1 - smooth(0.72, 0.97, openness(x, z)));
    scatter('pebble', 34, 0.7, [0.5, 2.6], (x, z) => rim(x, z) * clump(x, z, 0.7));
    scatter('litter', 60, 0.6, [0.8, 1.7], (x, z) => rim(x, z) * clump(x + 9, z, 0.5));
    for (const [x, z, k] of [
      [-11.4, -5.4, 1.05],
      [0.9, -11.6, 1.0],
      [12.6, -8.6, 1.1],
      [-3.4, -15.2, 1.15],
      [8.0, -15.6, 1.0],
      [-14.6, 2.2, 0.9],
      [16.8, -1.4, 0.95],
    ] as const)
      put('youngfern', x, z, k);
    put('broadleaf', -10.6, 7.2, 1.25, 1);
    put('broadleaf', 9.4, 4.4, 1.15, 0);
    put('broadleaf', 1.2, 9.6, 1.0, 1);
    // the walkable jungle ends in a hedge, and every path in something he can see is in the way
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * 6.283,
        R = 25.3 + 0.9 * Math.sin(i * 2.4),
        x = Math.cos(a) * R,
        z = Math.sin(a) * R;
      put(['cycad', 'fern', 'broadleaf', 'fern'][i % 4]!, x, z, [1.15, 2.1, 1.7, 1.8][i % 4]!);
    }
    for (const t of TRAILS)
      put('rock', Math.cos(t.a) * 25.2 - Math.sin(t.a) * 0.6, Math.sin(t.a) * 25.2 + Math.cos(t.a) * 0.6, 1.5);
    // hiding ferns inside the stage, thick enough to duck a head into
    for (const [cx, cz, n] of [
      [-4.6, 0.6, 6],
      [3.8, 3.9, 5],
      [2.6, -5.4, 4],
    ] as const)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28 + cx;
        put('fern', cx + Math.cos(a) * 0.8, cz + Math.sin(a) * 0.65, r.range(0.8, 1.2));
      }
    // the world has grown past the first clearing: what stood in the new ways out is taken up. It keeps its place in the lists, so nothing else changes its shape.
    const opened = (x: number, z: number) =>
      openAll(x, z) > openness(x, z) + 0.25 || FURNISHED.some((f) => Math.hypot(f.x - x, f.z - z) < f.r);
    for (const i of items) if (opened(i.x, i.z)) i.dead = true;
    {
      const keep = this.obstacles.filter((o) => !opened(o.x, o.z));
      this.obstacles.length = 0;
      this.obstacles.push(...keep);
    }
    furnish(items, this.obstacles, false);
    const sown = items.length;
    wilds(items, this.obstacles, new Rng(seed + 500));
    makeRoom(items, this.obstacles, sown);
    swampland(items, this.obstacles, new Rng(seed + 900));
    cavern(items, this.obstacles, new Rng(seed + 1300));
    overgrow(items, this.obstacles, new Rng(seed + 1700));
    tidy(items, this.obstacles, sown, new Rng(seed + 2100));
    brook(items, this.obstacles, new Rng(seed + 2500));
    meadow(items, this.obstacles, new Rng(seed + 2900));
    buildStream(pipe.scene);
    caveRock(pipe.scene);
    this.plant(items, seed);
  }
  private plant(items: Item[], seed: number) {
    this.items = items;
    for (const [name, sp] of Object.entries(SPECIES)) {
      const all = items.filter((i) => i.s === name);
      for (let v = 0; v < sp.variants; v++)
        this.batch(
          sp,
          all.filter((_, i) => i % sp.variants === v),
          new Rng(seed + v * 31 + name.length * 7),
          name === 'log' ? 0 : 1,
          sp.look.stiff < 0.6 && sp.look.tall < 5 && name !== 'flame',
        );
    }
  }
  private batch(
    sp: {
      hides?: boolean;
      look: Parameters<typeof plantMaterials>[0];
      build: (P: Pen, r: Rng) => void;
      radius: number;
      push?: boolean;
      float?: boolean;
    },
    it: Item[],
    r: Rng,
    sway: number,
    brush: boolean,
  ) {
    if (!it.length) return;
    const P = new Pen();
    sp.build(P, r);
    const g = P.build(),
      n = it.length,
      pos = new Float32Array(n * 4),
      rot = new Float32Array(n * 4);
    it.forEach((i, k) => {
      pos.set([i.x, i.dead ? -200 : sp.float ? SWAMP.level + 0.015 : heightAt(i.x, i.z) - 0.03, i.z, i.k], k * 4);
      rot.set([i.yaw, r.next(), i.tint, sway], k * 4);
    });
    const lod = (): Lod => {
      const q = new THREE.InstancedBufferGeometry();
      q.setIndex(g.index);
      for (const a of ['position', 'normal', 'aLeaf', 'aInfo']) q.setAttribute(a, g.attributes[a]!);
      const mk = (s: string) => {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
        a.setUsage(THREE.DynamicDrawUsage);
        q.setAttribute(s, a);
        return a;
      };
      return { g: q, pos: mk('iPos'), rot: mk('iRot'), bend: mk('iBend') };
    };
    const view = lod(),
      shade = sp.look.tall > 0.5 ? lod() : null,
      m = plantMaterials(sp.look),
      add = (s: THREE.Scene, x: THREE.Material, l: Lod) => {
        const q = new THREE.Mesh(l.g, x);
        q.frustumCulled = false;
        s.add(q);
      };
    add(this.pipe.scene, m.main, view);
    if (m.hull) add(this.pipe.scene, m.hull, view);
    if (shade) add(this.pipe.shadowScene, m.depth, shade);
    this.batches.push({
      brush,
      hold: sp.hides ? new Float32Array(n) : null,
      bend: new Float32Array(n * 4),
      pos,
      rot,
      tall: sp.look.tall,
      duck: new Float32Array(n).fill(1),
      ghost: new Float32Array(n),
      top: P.p.reduce((m, v, i) => (i % 3 === 1 && v > m ? v : m), 0),
      view,
      shade,
      vel: new Float32Array(n * 2),
      x: Float32Array.from(it, (i) => i.x),
      z: Float32Array.from(it, (i) => i.z),
      r: Float32Array.from(it, (i) => sp.radius * i.k),
      soft: sp.look.stiff < 0.5 || !!sp.push,
      awake: true,
    });
  }
  /** How far from the middle of the picture things are drawn, m. Brush goes leaf by leaf over the last FADE metres; trees, rocks and houses stay to the end. */ readonly far =
    { brush: 26, all: 36 };
  private fr = new THREE.Frustum();
  private pv = new THREE.Matrix4();
  private sph = new THREE.Sphere();
  /** Only what the camera, or the sun around him, can see is sent to the GPU. */
  cull(cam: THREE.PerspectiveCamera, focus: THREE.Vector3) {
    cam.updateMatrixWorld();
    this.fr.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const s = this.sph,
      sun = U.uSun.value;
    const h = U.uSph.value[1]!,
      hd = U.uSph.value[5]!,
      C = cam.position,
      hx = h.x - C.x,
      hy = h.y + 0.5 - C.y,
      hz = h.z - C.z,
      L2 = hx * hx + hz * hz;
    // soft plants between the camera and him duck; whole trees, palms and rocks lift off the page until only a faint outline is left
    const L = Math.sqrt(L2);
    for (const b of this.batches) {
      const solid = b.tall > 2 || (b.tall === 1 && !b.soft),
        crown = b.tall > 8.5 ? 3.6 : b.tall > 4 ? 2.6 : b.tall > 2 ? 1.5 : 0.7,
        trunk = b.tall > 8.5 ? 0.8 : b.tall > 2 ? 0.4 : 0.9;
      if (b.tall > 0.95)
        for (let i = 0; i < b.x.length; i++) {
          if (Math.abs(b.x[i]! - C.x) > 34 || Math.abs(b.z[i]! - C.z) > 34) continue;
          const dx = b.x[i]! - C.x,
            dz = b.z[i]! - C.z,
            t = (dx * hx + dz * hz) / L2;
          if (t < -0.15 || t > 1.3) {
            b.ghost[i]! *= 0.92;
            b.duck[i]! += (1 - b.duck[i]!) * 0.08;
            continue;
          }
          const off = Math.abs(dx * hz - dz * hx) / L,
            line = C.y + hy * t,
            k = b.pos[i * 4 + 3]!,
            top = b.pos[i * 4 + 1]! + b.top * k;
          if (solid) {
            const g = b.ghost[i]!,
              m = 2.9 * Math.max(0, t) + (g > 0.3 ? 0.5 : 0),
              stem = t < 0.95 && off < trunk * k + m && top > line - 1.6,
              leaves =
                b.tall > 2 &&
                t < (b.tall > 5 ? 0.98 : 1.03) &&
                off < crown * k + m &&
                top > line - 1.4 &&
                top - (b.tall > 8.5 ? 4.5 : 2.2) * k < line + 1.6;
            const over =
              b.tall > 2 &&
              top - hd.y < 2.2 &&
              Math.hypot(b.x[i]! - hd.x, b.z[i]! - hd.z) < 2.3 * k &&
              dx * hx + dz * hz < (hd.x - C.x) * hx + (hd.z - C.z) * hz + 2.0 * L;
            b.ghost[i] = g + ((stem || leaves || over ? 1 : 0) - g) * 0.09;
          } else {
            const blocks = t > 0.2 && t < 0.93 && off < 1.9 && b.pos[i * 4 + 1]! + b.tall * k > line - 1.4;
            const lair = !!b.hold && this.inLair(b, i);
            if (b.hold) b.hold[i]! += ((lair ? 1 : 0) - b.hold[i]!) * 0.08;
            b.duck[i]! += ((blocks && !lair ? 0.4 : 1) - b.duck[i]!) * 0.08;
          }
        }
    }
    const pack = (l: Lod, b: Batch, ok: () => boolean) => {
      let c = 0;
      const far = focus;
      const P = l.pos.array as Float32Array,
        R = l.rot.array as Float32Array,
        B = l.bend.array as Float32Array;
      for (let i = 0; i < b.x.length; i++) {
        const j = i * 4,
          k = b.pos[j + 3]!;
        if (Math.abs(b.pos[j]! - far.x) > 40 || Math.abs(b.pos[j + 2]! - far.z) > 40 || b.pos[j + 1]! < -100) continue;
        s.center.set(b.pos[j]!, b.pos[j + 1]! + b.tall * k * 0.5, b.pos[j + 2]!);
        s.radius = b.tall * k * 0.6 + 1.3 * k + (b.tall > 5 ? 1.8 : 0);
        if (!ok()) continue;
        const o = c++ * 4;
        for (let q = 0; q < 4; q++) {
          P[o + q] = b.pos[j + q]!;
          R[o + q] = b.rot[j + q]!;
          B[o + q] = b.bend[j + q]!;
        }
        P[o + 3]! *= b.duck[i]!;
        B[o + 3] =
          l === b.view && b.brush
            ? Math.max(
                b.ghost[i]!,
                smooth(this.far.brush - FADE, this.far.brush, Math.hypot(b.pos[j]! - far.x, b.pos[j + 2]! - far.z)),
              )
            : b.ghost[i]!;
        if (b.hold && b.hold[i]! > 0.01) {
          const l = Math.hypot(B[o]!, B[o + 1]!);
          if (l > LAIR_BEND) {
            const m = 1 - b.hold[i]! * (1 - LAIR_BEND / l);
            B[o]! *= m;
            B[o + 1]! *= m;
          }
        }
      }
      l.g.instanceCount = c;
      if (c)
        for (const a of [l.pos, l.rot, l.bend]) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, c * 4);
          a.needsUpdate = true;
        }
    };
    for (const b of this.batches) {
      pack(
        b.view,
        b,
        () =>
          this.fr.intersectsSphere(s) &&
          Math.hypot(s.center.x - focus.x, s.center.z - focus.z) < (b.brush ? this.far.brush : this.far.all),
      );
      if (b.shade)
        pack(b.shade, b, () => {
          const r = s.radius;
          s.center.x -= sun.x * r * 0.8;
          s.center.z -= sun.z * r * 0.8;
          s.radius = r * 1.7;
          return Math.hypot(s.center.x - focus.x, s.center.z - focus.z) < 22;
        });
    }
  }
  /** Ripples start as a foot lands; prints are revealed as it lifts. */
  print(x: number, z: number, yaw: number, w: number, landing: boolean) {
    if (pondDist(x, z) < 0.15 || depthAt(x, z) > 0.06) {
      if (
        !landing ||
        U.uRip.value.some((q) => U.uTime.value - q.z < 1.1 && U.uTime.value >= q.z && Math.hypot(q.x - x, q.y - z) < 1.0)
      )
        return;
      /* one ring at a time in one place, or they tangle */ const u = U.uRip.value[this.rip++ % 10]!;
      u.set(x, z, U.uTime.value, clamp(0.5 + w));
      return;
    }
    if (landing) return;
    for (let q = Math.max(0, this.pI - 24); q < this.pI; q++) {
      const j = (q % 400) * 4,
        a = this.pPos.array;
      if (Math.hypot(a[j]! - x, a[j + 2]! - z) < 0.42) return;
    } // no cobblestones
    const i = this.pI++ % 400,
      e = 0.25;
    this.pPos.setXYZW(i, x, heightAt(x, z), z, yaw);
    this.pRot.setXYZW(
      i,
      0.55 + 0.45 * w,
      openAll(x, z),
      (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e),
      (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e),
    );
    this.pPos.needsUpdate = this.pRot.needsUpdate = true;
  }
  /** The hiding place he is in, if any. Its reeds are drawn upright round him, so that hidden looks hidden. Only drawn: they swing and rustle, and are heard, as before. */
  lair: { x: number; z: number; r: number } | null = null;
  private inLair(b: Batch, i: number) {
    const q = this.lair;
    return !!q && Math.hypot(b.x[i]! - q.x, b.z[i]! - q.z) < q.r + 0.3;
  }
  update(dt: number, sph: THREE.Vector4[], vx: number, vz: number, time: number) {
    const sp = Math.hypot(vx, vz);
    let shook = 0,
      sx = 0,
      sz = 0;
    for (const b of this.batches) {
      if (!b.soft) continue;
      const a = b.bend;
      for (let i = 0; i < b.x.length; i++) {
        let fx = 0,
          fz = 0,
          hit = 0;
        const px = b.x[i]!,
          pz = b.z[i]!;
        if (Math.abs(px - sph[1]!.x) < 6 && Math.abs(pz - sph[1]!.z) < 6)
          for (let k = 0; k < 12; k++) {
            const s = sph[k]!,
              y = s.y - s.w;
            if (y > heightAt(px, pz) + 1.5) continue;
            const dx = px - s.x,
              dz = pz - s.z,
              d = Math.hypot(dx, dz) + 1e-3,
              m = s.w + b.r[i]! * 0.75;
            if (d < m) {
              const q = (m - d) / m;
              fx += (dx / d) * q + vx * 0.1 * q;
              fz += (dz / d) * q + vz * 0.1 * q;
              hit = Math.max(hit, q);
            }
          }
        const j = i * 4,
          x = a[j]!,
          z = a[j + 1]!,
          ux = b.vel[i * 2]!,
          uz = b.vel[i * 2 + 1]!;
        if (!hit && Math.abs(x) + Math.abs(z) + Math.abs(ux) + Math.abs(uz) < 0.002) continue;
        const l = Math.hypot(fx, fz),
          c = l > 0.95 ? 0.95 / l : 1,
          K = hit ? 190 : 85,
          D = hit ? 17 : 4.2,
          h = Math.min(dt, 0.033) / 2;
        let X = x,
          Z = z,
          A = ux,
          B = uz;
        for (let q = 0; q < 2; q++) {
          A += (K * (fx * c - X) - D * A) * h;
          B += (K * (fz * c - Z) - D * B) * h;
          X += A * h;
          Z += B * h;
        }
        if (hit && Math.hypot(A, B) > 1.6) {
          shook = Math.max(shook, Math.hypot(A, B));
          sx = px;
          sz = pz;
        }
        a[j] = X;
        a[j + 1] = Z;
        a[j + 2] = clamp(Math.hypot(A, B) * 0.25);
        b.vel[i * 2] = A;
        b.vel[i * 2 + 1] = B;
      }
    }
    if (shook > 1.6 && time > this.rustleAt) {
      this.rustleAt = time + 0.25;
      this.bus.emit('foliage.rustle', { strength: clamp(shook / 5), x: sx, z: sz });
    }
    // colour follows him; the raised head paints further than the body
    const b = sph[1]!,
      hd = sph[5]!,
      up = clamp((hd.y - b.y - 2.4) / 2);
    this.reveal.splash(b.x, b.z, 6.0, 1.15 + sp * 0.15, dt);
    this.reveal.splash(hd.x, hd.z, 4.0 + 7 * up, 0.9, dt);
    this.revT += dt;
    if (this.revT > 1) {
      this.revT = 0;
      this.bus.emit('region.color', { fraction: this.reveal.measure() });
    }
  }
  get size() {
    return WORLD;
  }
}
