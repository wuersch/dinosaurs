import * as THREE from 'three';
import { Rng, clamp, smooth } from '../core/rng';
import { part, type Work } from '../core/work';
import type { Bus } from '../core/events';
import type { Obstacle } from './ground';
import { SPECIES, Pen } from './plants';
import { heightAt, openness, pondDist, buildTerrain, buildBog, depthAt, Reveal } from './terrain';
import { plantMaterials, groundMaterial, waterMaterial, bogMaterial, printMaterial } from '../render/materials';
import type { Pipeline } from '../render/pipeline';
import { U } from '../render/glsl';
import { furnish } from './dressing';
import { TRACKS, planting } from './homewood';
import { Sower, spot, type Item } from './sow';
import { caveRock } from './cavern';
import { LAKE_STEAM, rimNear } from './warmland';
import { addSmoke } from './smoke';
import { buildStream } from './brook';
import { FIRE as DEN_FIRE, HEARTH } from './stone';
import { CORNER, FIRE, PITS } from '../game/layout';
import { POND, SWAMP, BOWL, STUMP, VENT, EMBERS } from './lines';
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
  /** how they hang when nobody touches them: x, z */ rest: Float32Array;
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
  /** as high as a fern or higher, and so heard when he pushes through */ big: boolean[];
  soft: boolean;
  still: boolean;
  awake: boolean;
}
/** The whole world he walks through: ground, water and everything planted, what is solid, where colour has come to, and what is drawn of it. */
export class World {
  readonly reveal = new Reveal();
  readonly obstacles: Obstacle[] = [];
  /** everything that was planted, for tools */ items: Item[] = [];
  private batches: Batch[] = [];
  private pPos!: THREE.InstancedBufferAttribute;
  private pRot!: THREE.InstancedBufferAttribute;
  private pI = 0;
  /** the first so many are not his own, and stay */ private old = 0;
  private rip = 0;
  private rustleAt = 0;
  /** how hard he pushes through large plants just now, 0..1, and where. For the ear alone */ readonly brush = { k: 0, x: 0, z: 0 };
  private revT = 0;
  constructor(
    private pipe: Pipeline,
    private bus: Bus,
  ) {}
  /** gray: bare shapes on bare ground, the room where the sneaking is tuned */ *build(seed: number, gray = false): Work<void> {
    const { pipe } = this;
    const add = (m: THREE.Object3D) => {
      m.frustumCulled = false;
      pipe.scene.add(m);
      return m;
    };
    const terr = yield* part(buildTerrain(), 0, 0.6);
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
      { ...BOWL, size: 0.6, rise: 2.6, n: 8, brood: true },
      { ...EMBERS, size: 0.42, rise: 3.4, n: 6 },
      { ...DEN_FIRE, size: 0.28, rise: 2.6, n: 5 },
      /* it still smoulders */ { x: STUMP.x, z: STUMP.z, size: 0.34, rise: 4.6, n: 6 },
      { ...HEARTH, size: 0.42, rise: 3.4, n: 6 },
      { x: VENT.x, z: VENT.z, size: 0.75, rise: 2.2, n: 6 },
      /* over the hot lake it lies thin and low */ ...LAKE_STEAM.map(([x, z]) => ({ x, z, size: 1.3, rise: 1.0, n: 3, thin: 1 })),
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
      const f = new Sower(seed, this.obstacles);
      furnish(f, true);
      this.items = f.items;
      yield* this.plant(seed);
      return;
    }
    for (const q of TRACKS) this.mark(this.old++, q.x, q.z, q.yaw, 1);
    this.items = yield* part(planting(seed, this.obstacles), 0.62, 0.82);
    buildStream(pipe.scene);
    yield 0.84;
    caveRock(pipe.scene, pipe.shadowScene);
    yield 0.88;
    yield* part(this.plant(seed), 0.88, 1);
  }
  private *plant(seed: number): Work<void> {
    const { items } = this,
      kinds = Object.entries(SPECIES);
    for (const [n, [name, sp]] of kinds.entries()) {
      yield n / kinds.length;
      const all = items.filter((i) => i.s === name);
      for (let v = 0; v < sp.variants; v++)
        this.batch(
          sp,
          all.filter((i) => i.v === v),
          new Rng(seed + v * 31 + name.length * 7),
          name === 'log' ? 0 : 1,
          sp.look.stiff < 0.6 && sp.look.tall < 5 && name !== 'flame',
          v,
        );
    }
  }
  private batch(
    sp: {
      hides?: boolean;
      look: Parameters<typeof plantMaterials>[0];
      build: (P: Pen, r: Rng, v: number) => void;
      radius: number;
      push?: boolean;
      still?: boolean; float?: boolean;
    },
    it: Item[],
    r: Rng,
    sway: number,
    brush: boolean,
    v: number,
  ) {
    if (!it.length) return;
    const P = new Pen();
    sp.build(P, r, v);
    const g = P.build(),
      n = it.length,
      pos = new Float32Array(n * 4),
      rot = new Float32Array(n * 4);
    it.forEach((i, k) => {
      pos.set([i.x, sp.float ? SWAMP.level + 0.015 : (i.y ?? heightAt(i.x, i.z)) - 0.03, i.z, i.k], k * 4);
      rot.set([i.yaw, spot(i.x, i.z, 'look').next(), i.tint, sway], k * 4);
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
      bend: Float32Array.from({ length: n * 4 }, (_, j) => (j % 4 < 2 ? (it[j >> 2]!.lean?.[j % 4] ?? 0) : 0)),
      rest: Float32Array.from({ length: n * 2 }, (_, j) => it[j >> 1]!.lean?.[j % 2] ?? 0),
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
      big: it.map((i) => sp.look.tall * i.k > 0.65),
      soft: sp.look.stiff < 0.5 || !!sp.push,
      still: !!sp.still,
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
    // soft plants between the camera and him duck; whole trees, palms and rocks lift off the page
    const L = Math.sqrt(L2);
    for (const b of this.batches) {
      const solid = b.tall > 2 || !b.soft,
        crown = b.tall > 8.5 ? 3.6 : b.tall > 4 ? 2.6 : b.tall > 2 ? 1.5 : 0.7,
        trunk = b.tall > 8.5 ? 0.8 : b.tall > 2 ? 0.4 : 0.9;
      if (b.tall > 0.95 && !b.still)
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
    /* in a basin and on its wall he leaves none */ if (rimNear(x, z) < 0.8) return;
    for (let q = Math.max(0, this.pI - 24); q < this.pI; q++) {
      const j = (this.old + (q % (400 - this.old))) * 4,
        a = this.pPos.array;
      if (Math.hypot(a[j]! - x, a[j + 2]! - z) < 0.42) return;
    } // no cobblestones
    this.mark(this.old + (this.pI++ % (400 - this.old)), x, z, yaw, w);
  }
  private mark(i: number, x: number, z: number, yaw: number, w: number) {
    const e = 0.25;
    this.pPos.setXYZW(i, x, heightAt(x, z), z, yaw);
    this.pRot.setXYZW(
      i,
      0.55 + 0.45 * w,
      openness(x, z),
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
    this.brush.k = 0;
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
        if (hit > this.brush.k && b.big[i]) {
          this.brush.k = hit;
          this.brush.x = px;
          this.brush.z = pz;
        }
        const j = i * 4,
          x = a[j]!,
          z = a[j + 1]!,
          ux = b.vel[i * 2]!,
          uz = b.vel[i * 2 + 1]!,
          rx = b.rest[i * 2]!,
          rz = b.rest[i * 2 + 1]!;
        if (!hit && Math.abs(x - rx) + Math.abs(z - rz) + Math.abs(ux) + Math.abs(uz) < 0.002) continue;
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
          A += (K * (fx * c + (hit ? 0 : rx) - X) - D * A) * h;
          B += (K * (fz * c + (hit ? 0 : rz) - Z) - D * B) * h;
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
    this.brush.k = clamp(this.brush.k * 2.5) * clamp(sp / 2);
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
}
