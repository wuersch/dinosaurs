import type { Obstacle } from '../hero/hero';
import { heightAt } from '../world/terrain';
import { damp, wrapAngle, clamp } from '../core/rng';
interface P2 {
  x: number;
  z: number;
}
/** Anybody on two legs: turns, walks, slides round things, never stands pushing against them. */
export class Walker {
  y = 0;
  yaw = 0;
  speed = 0;
  private goal = { x: 1e9, z: 0 };
  private best = 0;
  private lag = 0;
  /** how much he has turned lately: a man going in circles is lost */ private dizzy = 0;
  private path: P2[] | null = null;
  private short = false;
  /** as near as anybody can get */ private there = false;
  private want = 0;
  private stuck = 0;
  private side = 1;
  private sideT = 0;
  turnRate = 7;
  constructor(
    public x: number,
    public z: number,
    readonly r: number,
    private solid: Obstacle[],
  ) {
    this.y = heightAt(x, z);
  }
  face(x: number, z: number, dt: number, rate = 6) {
    this.turn(Math.atan2(x - this.x, z - this.z), dt, rate);
  }
  turn(a: number, dt: number, rate = 6) {
    this.yaw = wrapAngle(this.yaw + wrapAngle(a - this.yaw) * (1 - Math.exp(-rate * dt)));
  }
  dist(x: number, z: number) {
    return Math.hypot(this.x - x, this.z - z);
  }
  /** The way round things, as corner points on a coarse grid. Ends at the nearest free spot if the goal itself is not free. */
  private route(gx: number, gz: number) {
    const N = 121,
      c = 0.4,
      mid = 60,
      ox = (this.x + gx) / 2,
      oz = (this.z + gz) / 2,
      X = (i: number) => ox + (i - mid) * c,
      Z = (j: number) => oz + (j - mid) * c,
      at = (v: number, o: number) => clamp(Math.round((v - o) / c) + mid, 0, N - 1),
      w = this.r + 0.14,
      shut = new Uint8Array(N * N);
    for (const o of this.solid) {
      if (o.push || o.his || o.who === this) continue;
      const R = o.r + w;
      for (
        let i = Math.max(0, Math.ceil((o.x - R - ox) / c) + mid);
        i <= Math.min(N - 1, Math.floor((o.x + R - ox) / c) + mid);
        i++
      )
        for (
          let j = Math.max(0, Math.ceil((o.z - R - oz) / c) + mid);
          j <= Math.min(N - 1, Math.floor((o.z + R - oz) / c) + mid);
          j++
        ) {
          const D = Math.hypot(X(i) - o.x, Z(j) - o.z);
          if (D < R) shut[i * N + j] = D < o.r + this.r || shut[i * N + j] === 2 ? 2 : 1;
        }
    } // 1 a tight squeeze, 2 nobody can stand there
    const s = at(this.x, ox) * N + at(this.z, oz),
      prev = new Int32Array(N * N).fill(-2),
      q = [s];
    prev[s] = -1;
    let end = s,
      bd = Infinity;
    for (let n = 0; n < q.length; n++) {
      const k = q[n]!,
        i = Math.floor(k / N),
        j = k % N,
        d = Math.hypot(X(i) - gx, Z(j) - gz);
      if (d < bd && shut[k] !== 2) {
        bd = d;
        end = k;
      }
      if (d < c * 0.75) break;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ] as const) {
        const I = i + a,
          J = j + b,
          m = I * N + J;
        if (I < 0 || J < 0 || I >= N || J >= N || prev[m] !== -2 || (shut[m] && Math.hypot(X(I) - this.x, Z(J) - this.z) > 0.8))
          continue;
        prev[m] = k;
        q.push(m);
      }
    }
    const cells: P2[] = [];
    for (let k = end; k !== -1; k = prev[k]!) cells.unshift({ x: X(Math.floor(k / N)), z: Z(k % N) });
    const open = (a: P2, b: P2) => {
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      for (let t = 0; t <= L; t += 0.2)
        if (shut[at(a.x + ((b.x - a.x) * t) / (L || 1), ox) * N + at(a.z + ((b.z - a.z) * t) / (L || 1), oz)]) return false;
      return true;
    };
    const out: P2[] = [];
    for (let i = 0; i < cells.length - 1;) {
      let n = cells.length - 1;
      while (n > i + 1 && !open(cells[i]!, cells[n]!)) n--;
      out.push(cells[n]!);
      i = n;
    }
    this.short = bd > c * 0.75;
    return out;
  }
  /** Returns true on arrival, or when there is no getting any nearer. */
  go(x: number, z: number, speed: number, dt: number, near = 0.25, inside = 0) {
    const d = this.dist(x, z);
    if (Math.hypot(x - this.goal.x, z - this.goal.z) > 0.5) {
      this.goal = { x, z };
      this.best = d;
      this.lag = 0;
      this.path = null;
      this.there = false;
    }
    if (d < near || (this.there && d < this.best + 0.6)) {
      this.path = null;
      this.lag = 0;
      this.want = 0;
      this.step(dt, inside);
      return true;
    }
    // straight on, round small things; when that gets him nowhere he thinks about it once and takes the way round
    if (d < this.best - 0.1) {
      this.best = d;
      this.lag = 0;
    } else this.lag += dt;
    this.dizzy *= Math.exp(-dt / 1.2);
    if (!this.path && (this.lag > 0.7 || this.dizzy > 2.6)) {
      this.dizzy = 0;
      this.path = this.route(x, z);
      this.lag = 0;
    }
    if (this.path) {
      while (this.path.length && this.dist(this.path[0]!.x, this.path[0]!.z) < 0.3) this.path.shift();
      if (!this.path.length) {
        this.path = null;
        this.best = d;
        this.lag = 0;
        this.there = this.short;
      } else if (this.lag > 14) {
        this.path = null;
        this.lag = 0;
      }
    }
    const p = this.path?.[0];
    let a = p ? Math.atan2(p.x - this.x, p.z - this.z) : Math.atan2(x - this.x, z - this.z);
    const look = 0.7 + speed * 0.35;
    this.sideT -= dt;
    if (!p)
      for (const o of this.solid) {
        if (o.push || o.his || o.who === this || (inside && o.cave === inside)) continue;
        const dx = o.x - this.x,
          dz = o.z - this.z,
          R = o.r + this.r + 0.12,
          t = dx * Math.sin(a) + dz * Math.cos(a),
          b = dx * Math.cos(a) - dz * Math.sin(a);
        if (t < -0.1 || t > look + R || t > d + 0.1 || Math.abs(b) > R) continue;
        if (this.sideT < 0) {
          this.side = b > 0 ? -1 : 1;
          this.sideT = 0.5;
        }
        a += this.side * Math.asin(clamp(R / Math.max(R, Math.hypot(dx, dz)), 0, 1)) - 0 + Math.sign(this.side) * 0.1;
        break;
      }
    const y0 = this.yaw;
    this.turn(a, dt, this.turnRate);
    this.dizzy += Math.abs(wrapAngle(this.yaw - y0));
    const off = Math.abs(wrapAngle(a - this.yaw));
    this.want = speed * clamp(1.25 - off, 0.15, 1);
    const ox = this.x,
      oz = this.z;
    this.step(dt, inside);
    if (Math.hypot(this.x - ox, this.z - oz) < speed * dt * 0.12) {
      this.stuck += dt;
      if (this.stuck > 0.5) {
        this.side = -this.side;
        this.sideT = 0.9;
        this.stuck = 0;
      }
    } else this.stuck = 0;
    return false;
  }
  stop(dt: number) {
    this.want = 0;
    this.step(dt, 0);
  }
  private step(dt: number, inside: number) {
    this.speed = damp(this.speed, this.want, this.want > this.speed ? 7 : 10, dt);
    if (this.speed < 0.02) this.speed = 0;
    this.x += Math.sin(this.yaw) * this.speed * dt;
    this.z += Math.cos(this.yaw) * this.speed * dt;
    for (const o of this.solid) {
      if (o.push || o.his || o.who === this || (inside && o.cave === inside)) continue;
      const dx = this.x - o.x,
        dz = this.z - o.z,
        d = Math.hypot(dx, dz),
        m = o.r + this.r;
      if (d < m && d > 1e-4) {
        this.x += (dx / d) * (m - d);
        this.z += (dz / d) * (m - d);
      }
    }
    this.y = damp(this.y, heightAt(this.x, this.z), 14, dt);
  }
}
