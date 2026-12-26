import * as THREE from 'three';
import { loadModel } from '../core/model';
import { castMaterials } from '../render/materials';
import type { Pipeline } from '../render/pipeline';
import type { Person } from './layout';
import { Puppet } from './puppet';
/** The modelled people and the friend. One file, many bodies: each gets its own bones and colours and shares the meshes. */
/** Both skeletons have a head and hips; the loader numbers the second set to keep names apart. */
const own = (n: string) => n.replace(/_\d+$/, '');
export class Cast {
  private mesh = new Map<string, THREE.SkinnedMesh>();
  private rest = new Map<string, Map<string, THREE.Matrix4>>();
  private up = new Map<string, Map<string, string | null>>();
  async load() {
    for (const g of (await Promise.all(['cast', 'swamp', 'caves'].map(loadModel))).map((f) => f.scene)) {
      g.updateMatrixWorld(true);
      g.traverse((o) => {
        const m = o as THREE.SkinnedMesh;
        if (!m.isSkinnedMesh) return;
        const a = m.geometry.attributes;
        if (!a._tint) m.geometry.setAttribute('_tint', a._TINT!);
        this.mesh.set(m.name, m);
        const rig = m.name.split('_')[0]!;
        if (!this.rest.has(rig)) {
          const r = new Map<string, THREE.Matrix4>(),
            u = new Map<string, string | null>();
          for (const b of m.skeleton.bones) {
            const n = own(b.name);
            r.set(n, b.matrixWorld.clone());
            u.set(n, (b.parent as THREE.Bone | null)?.isBone ? own(b.parent!.name) : null);
          }
          this.rest.set(rig, r);
          this.up.set(rig, u);
        }
      });
    }
  }
  person(p: Person, pipe: Pipeline, seed: number) {
    const parts = ['Body', 'Face', 'Brow', p.hair, ...(p.beard ? [p.beard] : []), ...(p.kind === 'chief' ? ['Crown'] : [])];
    return new Body(
      this,
      'Man',
      parts.map((n) => 'Man_' + n),
      pipe,
      p.size,
      seed,
      { hair: p.hairC, hide: p.hideC },
    );
  }
  croc(pipe: Pipeline) {
    return new Body(this, 'Croc', ['Croc_Body', 'Croc_Face'], pipe, 1.12, 3, {});
  }
  heron(pipe: Pipeline) {
    return new Body(this, 'Heron', ['Heron_Body'], pipe, 1.25, 5, {});
  }
  turtle(pipe: Pipeline) {
    return new Body(this, 'Turtle', ['Turtle_Body'], pipe, 1.35, 6, {});
  }
  anky(pipe: Pipeline) {
    return new Body(this, 'Anky', ['Anky_Body', 'Anky_Head', 'Anky_Face'], pipe, 1.22, 8, {});
  }
  kitten(pipe: Pipeline) {
    return new Body(this, 'Kitten', ['Kitten_Body', 'Kitten_Head', 'Kitten_Face'], pipe, 1.55, 9, {});
  }
  bat(pipe: Pipeline, i: number) {
    return new Body(this, 'Bat', ['Bat_Body'], pipe, 0.95 + 0.06 * (i % 3), 10 + i, {});
  }
  friend(pipe: Pipeline) {
    return new Body(this, 'Pal', ['Pal_Body', 'Pal_Dome', 'Pal_Face'], pipe, 1.02, 7, {});
  }
  build(rig: string, names: string[], pipe: Pipeline, size: number, seed: number, u: Parameters<typeof castMaterials>[1]) {
    const bones = new Map<string, THREE.Bone>(),
      rest = this.rest.get(rig)!,
      view: THREE.Object3D[] = [],
      near: THREE.Object3D[] = [],
      far: THREE.Object3D[] = [];
    for (const n of rest.keys()) {
      const b = new THREE.Bone();
      b.name = n;
      b.matrixAutoUpdate = false;
      bones.set(n, b);
    }
    for (const n of names) {
      const src = this.mesh.get(n)!,
        sk = new THREE.Skeleton(
          src.skeleton.bones.map((b) => bones.get(own(b.name))!),
          src.skeleton.boneInverses,
        ),
        q = castMaterials(/Face/.test(n) ? 0.45 : 0.95, u),
        mk = (m: THREE.Material, s: THREE.Scene, list: THREE.Object3D[]) => {
          const c = new THREE.SkinnedMesh(src.geometry, m);
          c.bind(sk, src.bindMatrix);
          c.frustumCulled = false;
          c.matrixAutoUpdate = false;
          s.add(c);
          list.push(c);
        };
      mk(q.main, pipe.scene, view);
      mk(q.hull!, pipe.scene, view);
      if (!/Face|Brow/.test(n)) {
        mk(q.depth, pipe.heroShadow, near);
        mk(q.depth, pipe.shadowScene, far);
      }
    }
    return {
      puppet: new Puppet([...bones.values()], rest, this.up.get(rig)!, size, seed),
      view,
      near,
      far,
    };
  }
}
export class Body {
  readonly puppet: Puppet;
  private view: THREE.Object3D[];
  private near: THREE.Object3D[];
  private far: THREE.Object3D[];
  constructor(
    c: Cast,
    rig: string,
    names: string[],
    pipe: Pipeline,
    size: number,
    seed: number,
    u: Parameters<typeof castMaterials>[1],
  ) {
    const b = c.build(rig, names, pipe, size, seed, u);
    this.puppet = b.puppet;
    this.view = b.view;
    this.near = b.near;
    this.far = b.far;
  }
  /** close to him the shadow is redrawn every frame, further off with the plants */
  show(on: boolean, close: boolean) {
    for (const m of this.view) m.visible = on;
    for (const m of this.near) m.visible = on && close;
    for (const m of this.far) m.visible = on && !close;
  }
}
