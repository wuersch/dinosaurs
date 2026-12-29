import type * as THREE from 'three';
import type { Hero } from '../hero/hero';
import type { Obstacle } from '../world/ground';
import { heightAt } from '../world/terrain';
import { clamp } from '../core/rng';
import type { Cover } from './layout';
interface P {
  x: number;
  y: number;
  z: number;
}
export interface Sight {
  body: number;
  head: number;
}
/** What can be seen from where. Plants hide what is inside or behind them and lower than they are; crags, rocks and trunks hide everything behind them. */
export class Senses {
  constructor(
    readonly covers: Cover[],
    readonly blocks: Obstacle[],
  ) {}
  /** the plant this point is inside of, if it is low enough to be out of sight there */
  cover(p: P, slack = 0) {
    return this.covers.find((c) => Math.hypot(p.x - c.x, p.z - c.z) < c.r + slack && p.y < heightAt(c.x, c.z) + c.h);
  }
  clear(a: P, b: P) {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      L2 = dx * dx + dz * dz + 1e-6;
    const hit = (o: { x: number; z: number; r: number }, top: number) => {
      const t = clamp(((o.x - a.x) * dx + (o.z - a.z) * dz) / L2, 0.03, 0.97);
      return Math.hypot(a.x + dx * t - o.x, a.z + dz * t - o.z) < o.r && a.y + (b.y - a.y) * t < top;
    };
    for (const o of this.blocks) if (hit(o, heightAt(o.x, o.z) + o.h!)) return false;
    for (const c of this.covers)
      if (
        Math.hypot(a.x - c.x, a.z - c.z) > c.r &&
        Math.hypot(b.x - c.x, b.z - c.z) > c.r &&
        hit({ x: c.x, z: c.z, r: c.r * 0.8 }, heightAt(c.x, c.z) + c.h * 0.85)
      )
        return false;
    return true;
  }
  /** 0..1 of his body and of his neck that is out in the open, before anyone looks. */
  exposed(h: Hero, speed: number): Sight {
    // crouched in a bush he tucks his head in, unless the player lifts it or snakes it out sideways
    const tuck = this.cover(h.spheres[1]!, 0.25) && h.neckY < -0.15 && Math.abs(h.neckX) < 0.5 && h.reachK < 0.2 ? 1.5 : 0;
    const leak = speed > 3 ? 0.7 : speed > 1.5 ? 0.3 : 0,
      s = h.spheres,
      open = (v: THREE.Vector4, slack: number) => (this.cover(v, slack) ? leak : 1);
    return {
      body: (open(s[0]!, 0.25) + open(s[1]!, 0.25) + open(s[2]!, 0.35)) / 3,
      head: Math.max(open(s[5]!, 0.45 + tuck), open(s[4]!, 0.4 + tuck) * 0.8),
    };
  }
  /** What one pair of eyes gets of him. */
  see(eye: P, yaw: number, h: Hero, ex: Sight, range: number): Sight {
    const s = h.spheres,
      one = (v: THREE.Vector4) => {
        const dx = v.x - eye.x,
          dz = v.z - eye.z,
          d = Math.hypot(dx, dz);
        if (d > range) return 0;
        const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - yaw), Math.cos(Math.atan2(dx, dz) - yaw)));
        const cone = off < 0.95 ? 1 : off < 1.45 && d < 4.5 ? 0.6 : d < 1.6 ? 0.5 : 0;
        return cone && this.clear(eye, v) ? cone * clamp((1 - d / range) * 1.5 + (d < 3 ? 1 : 0), 0, 2) : 0;
      };
    return {
      body: ex.body > 0 ? ((one(s[0]!) + one(s[1]!) + one(s[2]!)) / 3) * ex.body : 0,
      head: ex.head > 0 ? Math.max(one(s[5]!), one(s[4]!)) * ex.head : 0,
    };
  }
}
