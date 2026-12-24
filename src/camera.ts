import * as THREE from 'three';
import { Spring, damp, clamp } from './core/rng';
import type { Hero } from './hero/hero';
/** Composes like an illustrator: hero low in frame, room where he is heading, back and up when he scouts. */
export class Rig {
  readonly cam = new THREE.PerspectiveCamera(27, 16 / 9, 0.4, 120); readonly focus = new THREE.Vector3(); yaw = 0; private yawT = 0; private lx = new Spring(0, 0.55, 1); private lz = new Spring(0, 0.55, 1); private fx = new Spring(0, 1.5, 1); private fz = new Spring(0, 1.5, 1); private zoom = new Spring(0, 0.8, 1); private y = 0; locked = false;
  snap(h: Hero) { this.fx.x = h.pos.x; this.fz.x = h.pos.z; this.fx.v = this.fz.v = this.lx.v = this.lz.v = 0; this.lx.x = this.lz.x = 0; this.y = h.pos.y; this.update(0.0001, h, 0); }
  update(dt: number, h: Hero, turn: number) {
    if (this.locked) return; this.yawT = clamp(this.yawT + turn * dt * 1.1, -0.65, 0.65); if (!turn && Math.hypot(h.vel.x, h.vel.z) > 0.5) this.yawT = damp(this.yawT, 0, 0.12, dt); this.yaw = damp(this.yaw, this.yawT, 5, dt);
    const lx = this.lx.step(h.vel.x * 0.48 + Math.sin(h.yaw) * 0.5, dt), lz = this.lz.step(h.vel.z * 0.42 + Math.cos(h.yaw) * 0.3, dt), up = Math.max(0, h.neckY), dn = Math.max(0, -h.neckY), sp = Math.hypot(h.vel.x, h.vel.z);
    const z = this.zoom.step(up * 3.6 - dn * 1.6 + sp * 0.45 - (h.gait === 'sneak' ? 1.2 : 0), dt); this.y = damp(this.y, h.pos.y, 3, dt); this.focus.set(this.fx.step(h.pos.x, dt) + lx, this.y + 1.95 + up * 1.15 - dn * 0.25, this.fz.step(h.pos.z, dt) + lz);
    const d = 17 + z, p = (22 + up * 6 - dn * 1) * (Math.PI / 180); this.cam.position.set(this.focus.x - Math.sin(-this.yaw) * Math.cos(p) * d * -1, this.focus.y + Math.sin(p) * d, this.focus.z + Math.cos(this.yaw) * Math.cos(p) * d); this.cam.lookAt(this.focus);
  }
}
