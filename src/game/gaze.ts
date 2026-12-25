import * as THREE from 'three';
import { gazeMaterial } from '../render/materials';
import { heightAt } from '../world/terrain';
import { SWAMP, marshMask } from '../world/marsh';
import type { Senses } from './senses';
const RAYS = 12,
  STEPS = 7,
  N = 9,
  HALF = 0.95;
/** Pencil fans on the ground, one per pair of eyes. They stop at walls, so what is safe can simply be seen. */
export class Gaze {
  private pos = new Float32Array(N * (RAYS + 1) * (STEPS + 1) * 3);
  private fan = new Float32Array(this.pos.length);
  private g = new THREE.BufferGeometry();
  private a = new Float32Array(N);
  constructor(scene: THREE.Scene) {
    const idx: number[] = [];
    for (let n = 0; n < N; n++)
      for (let i = 0; i < RAYS; i++)
        for (let j = 0; j < STEPS; j++) {
          const o = n * (RAYS + 1) * (STEPS + 1),
            q = o + i * (STEPS + 1) + j;
          idx.push(q, q + 1, q + STEPS + 1, q + 1, q + STEPS + 2, q + STEPS + 1);
        }
    for (const [k, v] of [
      ['position', this.pos],
      ['aFan', this.fan],
    ] as const) {
      const b = new THREE.BufferAttribute(v, 3);
      b.setUsage(THREE.DynamicDrawUsage);
      this.g.setAttribute(k, b);
    }
    this.g.setIndex(idx);
    const m = new THREE.Mesh(this.g, gazeMaterial());
    m.frustumCulled = false;
    m.renderOrder = 6;
    scene.add(m);
  }
  set(n: number, x: number, y: number, z: number, yaw: number, range: number, show: number, dt: number, s: Senses) {
    if (n >= N) return;
    this.a[n]! += (show - this.a[n]!) * (1 - Math.exp(-7 * dt));
    const al = this.a[n]!;
    let o = n * (RAYS + 1) * (STEPS + 1) * 3;
    for (let i = 0; i <= RAYS; i++) {
      const u = (i / RAYS) * 2 - 1,
        a = yaw + u * HALF,
        sx = Math.sin(a),
        sz = Math.cos(a);
      let R = range * (1 - 0.12 * u * u);
      if (al > 0.02)
        for (const b of s.blocks) {
          if (b.h! < 1.1) continue;
          const dx = b.x - x,
            dz = b.z - z,
            t = dx * sx + dz * sz,
            q = dx * sz - dz * sx;
          if (t > 0 && Math.abs(q) < b.r) R = Math.min(R, Math.max(0.4, t - Math.sqrt(b.r * b.r - q * q)));
        }
      for (let j = 0; j <= STEPS; j++, o += 3) {
        const d = 0.5 + (Math.max(0.5, R) - 0.5) * (j / STEPS),
          px = x + sx * d,
          pz = z + sz * d;
        if (al > 0.02) {
          this.pos[o] = px;
          {
            const g = heightAt(px, pz);
            this.pos[o + 1] = (g < SWAMP.level && marshMask(px, pz) > 0.5 ? SWAMP.level : g) + 0.05;
          }
          this.pos[o + 2] = pz;
        } else this.pos[o + 1] = -99;
        this.fan[o] = u;
        this.fan[o + 1] = d / range;
        this.fan[o + 2] = al;
      }
    }
    void y;
  }
  flush() {
    this.g.attributes.position!.needsUpdate = this.g.attributes.aFan!.needsUpdate = true;
  }
}
