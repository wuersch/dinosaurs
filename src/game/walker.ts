import type { Obstacle } from '../hero/hero';
import { heightAt } from '../world/terrain';
import { damp, wrapAngle, clamp } from '../core/rng';
/** Anybody on two legs: turns, walks, slides round things, never stands pushing against them. */
export class Walker {
  y = 0; yaw = 0; speed = 0; private want = 0; private stuck = 0; private side = 1; private sideT = 0; turnRate = 7;
  constructor(public x: number, public z: number, readonly r: number, private solid: Obstacle[]) { this.y = heightAt(x, z); }
  face(x: number, z: number, dt: number, rate = 6) { this.turn(Math.atan2(x - this.x, z - this.z), dt, rate); }
  turn(a: number, dt: number, rate = 6) { this.yaw = wrapAngle(this.yaw + wrapAngle(a - this.yaw) * (1 - Math.exp(-rate * dt))); }
  dist(x: number, z: number) { return Math.hypot(this.x - x, this.z - z); }
  /** Returns true on arrival. */
  go(x: number, z: number, speed: number, dt: number, near = 0.25, inside = 0) {
    const d = this.dist(x, z); if (d < near) { this.want = 0; this.step(dt, inside); return true; }
    let a = Math.atan2(x - this.x, z - this.z); const look = 0.7 + speed * 0.35; this.sideT -= dt;
    for (const o of this.solid) { if (o.push || (inside && o.cave === inside)) continue; const dx = o.x - this.x, dz = o.z - this.z, R = o.r + this.r + 0.12, t = dx * Math.sin(a) + dz * Math.cos(a), b = dx * Math.cos(a) - dz * Math.sin(a); if (t < -0.1 || t > look + R || t > d + 0.1 || Math.abs(b) > R) continue; if (this.sideT < 0) { this.side = b > 0 ? -1 : 1; this.sideT = 0.5; } a += this.side * Math.asin(clamp(R / Math.max(R, Math.hypot(dx, dz)), 0, 1)) - 0 + Math.sign(this.side) * 0.1; break; }
    this.turn(a, dt, this.turnRate); const off = Math.abs(wrapAngle(a - this.yaw)); this.want = speed * clamp(1.25 - off, 0.15, 1); const ox = this.x, oz = this.z; this.step(dt, inside);
    if (Math.hypot(this.x - ox, this.z - oz) < speed * dt * 0.12) { this.stuck += dt; if (this.stuck > 0.5) { this.side = -this.side; this.sideT = 0.9; this.stuck = 0; } } else this.stuck = 0; return false;
  }
  stop(dt: number) { this.want = 0; this.step(dt, 0); }
  private step(dt: number, inside: number) {
    this.speed = damp(this.speed, this.want, this.want > this.speed ? 7 : 10, dt); if (this.speed < 0.02) this.speed = 0; this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt;
    for (const o of this.solid) { if (o.push || (inside && o.cave === inside)) continue; const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz), m = o.r + this.r; if (d < m && d > 1e-4) { this.x += (dx / d) * (m - d); this.z += (dz / d) * (m - d); } } this.y = damp(this.y, heightAt(this.x, this.z), 14, dt);
  }
}
