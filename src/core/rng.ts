/** Seeded RNG. Nothing in the game may call Math.random, or captures stop being comparable. */
export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  next() {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) {
    return a + (b - a) * this.next();
  }
  pick<T>(a: readonly T[]) {
    return a[Math.floor(this.next() * a.length)]!;
  }
}
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Damped spring, stable for the step sizes we use. */
export class Spring {
  x: number;
  v = 0;
  constructor(
    x = 0,
    public hz = 2,
    public zeta = 0.7,
  ) {
    this.x = x;
  }
  step(target: number, dt: number) {
    const w = 2 * Math.PI * this.hz,
      f = 1 + 2 * dt * this.zeta * w,
      oo = w * w,
      h = dt * oo,
      hh = dt * h,
      det = 1 / (f + hh);
    const x = (f * this.x + dt * this.v + hh * target) * det;
    this.v = (this.v + h * (target - this.x)) * det;
    this.x = x;
    return x;
  }
}
