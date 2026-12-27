import * as THREE from 'three';
import { smokeMaterial } from '../render/materials';
import { heightAt } from './terrain';
import { LAKE, warmWater } from './warmland';
/** Columns of smoke over the fires: seen from far off, they say where the camp is. */
export function addSmoke(scene: THREE.Scene, from: { x: number; z: number; size: number; rise: number; n: number; thin?: number; /** ends when the egg lies there */ brood?: boolean }[]) {
  const total = from.reduce((a, f) => a + f.n, 0),
    g = new THREE.InstancedBufferGeometry(),
    q = new THREE.PlaneGeometry(2, 2),
    P = new Float32Array(total * 4),
    R = new Float32Array(total * 4);
  g.setIndex(q.index);
  g.setAttribute('position', q.attributes.position!);
  let i = 0;
  for (const f of from)
    for (let k = 0; k < f.n; k++, i++) {
      P.set([f.x, (f.thin ? Math.max(LAKE, warmWater(f.x, f.z)) : heightAt(f.x, f.z)) + 0.3, f.z, f.size], i * 4);
      R.set([k / f.n + (i % 3) * 0.013, f.thin ? 0.05 : 0.085, f.rise, f.brood ? -1 : (f.thin ?? 0)], i * 4);
    }
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(P, 4));
  g.setAttribute('iRot', new THREE.InstancedBufferAttribute(R, 4));
  g.instanceCount = total;
  const m = new THREE.Mesh(g, smokeMaterial());
  m.frustumCulled = false;
  m.renderOrder = 4;
  scene.add(m);
}
