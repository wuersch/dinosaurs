import * as THREE from 'three';
import { gazeMaterial } from '../render/materials';
import { heightAt } from '../world/terrain';
import { SWAMP, marshMask } from '../world/marsh';
import type { Senses } from './senses';
const RAYS = 12,
  STEPS = 7,
  FAN = (RAYS + 1) * (STEPS + 1),
  HALF = 0.95;
/** Pencil fans on the ground, one per pair of eyes. They stop at walls, so what is safe can simply be seen. */
export class Gaze {
  private pos = new Float32Array(0);
  private fan = new Float32Array(0);
  private shown: number[] = [];
  /** who has which fan, in the order in which they first looked */ private own = new Map<string, number>();
  private mesh: THREE.Mesh;
  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), gazeMaterial());
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
    this.room(8);
  }
  /** Makes room for n fans and keeps what is drawn already. */
  private room(n: number) {
    const g = new THREE.BufferGeometry(),
      idx: number[] = [],
      more = (old: Float32Array) => {
        const a = new Float32Array(n * FAN * 3);
        a.set(old);
        return a;
      };
    for (let q = 0; q < n; q++)
      for (let i = 0; i < RAYS; i++)
        for (let j = 0; j < STEPS; j++) {
          const o = q * FAN + i * (STEPS + 1) + j;
          idx.push(o, o + 1, o + STEPS + 1, o + 1, o + STEPS + 2, o + STEPS + 1);
        }
    this.pos = more(this.pos);
    this.fan = more(this.fan);
    for (const [k, v] of [
      ['position', this.pos],
      ['aFan', this.fan],
    ] as const) {
      const b = new THREE.BufferAttribute(v, 3);
      b.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, b);
    }
    g.setIndex(idx);
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
  }
  get fans() {
    return this.own.size;
  }
  set(who: string, x: number, z: number, yaw: number, range: number, show: number, dt: number, s: Senses) {
    let n = this.own.get(who);
    if (n === undefined) {
      this.own.set(who, (n = this.own.size));
      this.shown[n] = 0;
      if (this.own.size * FAN * 3 > this.pos.length) this.room(this.own.size + 8);
    }
    this.shown[n]! += (show - this.shown[n]!) * (1 - Math.exp(-7 * dt));
    const al = this.shown[n]!;
    let o = n * FAN * 3;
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
  }
  flush() {
    const a = this.mesh.geometry.attributes;
    a.position!.needsUpdate = a.aFan!.needsUpdate = true;
  }
}
