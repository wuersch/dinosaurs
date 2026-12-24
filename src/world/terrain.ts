import * as THREE from 'three';
import { clamp, smooth } from '../core/rng';
export const WORLD = 27;                                   // playable radius
export const POND = { x: 11.5, z: -3.5, r: 4.3, level: -0.16 };
/** Trails leaving the clearing: angle, half width. North is -z, away from the camera. */
export const TRAILS = [{ a: -0.32, w: 1.9 }, { a: 2.75, w: 2.0 }, { a: -2.1, w: 1.7 }, { a: 0.13, w: 1.5 }];
const h2 = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise2(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v;
}
export function pondDist(x: number, z: number) {
  const dx = x - POND.x, dz = (z - POND.z) * 1.3, a = Math.atan2(dz, dx);
  return Math.hypot(dx, dz) - POND.r * (1 + 0.13 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5));
}
export function heightAt(x: number, z: number) {
  const r = Math.hypot(x, z);
  let h = (noise2(x * 0.16 + 9, z * 0.16) - 0.5) * 0.7 * smooth(3, 12, r) + smooth(13, 34, r) * 1.7 * (0.6 + 0.8 * noise2(x * 0.07, z * 0.07 + 4));
  const p = pondDist(x, z); h = h * smooth(0.2, 3.5, p) - 0.5 * smooth(0.9, -1.6, p);
  return h;
}
/** 0 off the trail .. 1 on it. The clearing itself counts as open ground. */
export function openness(x: number, z: number) {
  const r = Math.hypot(x, z), wob = 1 + 0.16 * Math.sin(Math.atan2(z, x) * 5) + 0.1 * Math.sin(Math.atan2(z, x) * 3 + 2);
  let o = 1 - smooth(7.6 * wob, 9.6 * wob, r);
  for (const t of TRAILS) {
    const c = Math.cos(t.a), s = Math.sin(t.a), along = x * c + z * s, off = Math.abs(-x * s + z * c + Math.sin(along * 0.4) * 1.1);
    if (along > 0) o = Math.max(o, (1 - smooth(t.w * 0.75, t.w * 1.3, off)) * (1 - smooth(21, 24, along)));
  }
  return Math.max(o, 1 - smooth(-0.2, 0.9, pondDist(x, z)));
}
export function buildTerrain() {
  const N = 150, S = 92, g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute, o = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, heightAt(x, z)); o[i * 2] = openness(x, z); o[i * 2 + 1] = pondDist(x, z); }
  g.setAttribute('aGround', new THREE.BufferAttribute(o, 2)); g.computeVertexNormals(); return g;
}
/** Where colour has washed in. One byte per cell: paper (0) .. wet front .. dry paint (1). */
export class Reveal {
  static N = 160; static SIZE = 84;
  readonly v = new Float32Array(Reveal.N ** 2); private b = new Uint8Array(Reveal.N ** 2);
  readonly tex = new THREE.DataTexture(this.b, Reveal.N, Reveal.N, THREE.RedFormat);
  fraction = 0;
  constructor() { this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.unpackAlignment = 1; this.tex.needsUpdate = true; }
  splash(x: number, z: number, r: number, rate: number, dt: number) {
    const N = Reveal.N, k = N / Reveal.SIZE, cx = (x + Reveal.SIZE / 2) * k - 0.5, cz = (z + Reveal.SIZE / 2) * k - 0.5, R = r * k;
    for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(N - 1, cz + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(N - 1, cx + R); i++) {
      const d = Math.hypot(i - cx, j - cz) / R; if (d >= 1) continue;
      const q = j * N + i, t = 1 - d * d; if (this.v[q]! < 1) this.v[q] = Math.min(1, Math.max(this.v[q]!, Math.min(1, this.v[q]! + rate * dt * t)));
      this.b[q] = this.v[q]! * 255;
    }
    this.tex.needsUpdate = true;
  }
  fill(v: number) { this.v.fill(v); this.b.fill(v * 255); this.tex.needsUpdate = true; }
  measure() { let n = 0, t = 0; const N = Reveal.N, k = Reveal.SIZE / N; for (let j = 0; j < N; j += 2) for (let i = 0; i < N; i += 2) if (Math.hypot((i + 0.5) * k - 42, (j + 0.5) * k - 42) < WORLD) { t++; if (this.v[j * N + i]! > 0.5) n++; } return (this.fraction = clamp(n / t)); }
}
