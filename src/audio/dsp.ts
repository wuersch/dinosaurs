import type { Rng } from '../core/rng';
/** The tools every sound is made with. Plain numbers in, plain numbers out: no browser in here, so that tools/hear.mjs can measure the very same sounds. */
export const /** samples a second: nothing in this world is higher than 16 kHz */ RATE = 32000;
export type Take = Float32Array;
type Curve = number | ((t: number) => number);
const val = (c: Curve, t: number) => (typeof c === 'number' ? c : c(t));
export const room = (seconds: number): Take => new Float32Array(Math.ceil(seconds * RATE));
export type Shape = 'low' | 'high' | 'band';
/** A filter, on the spot. Its frequency may move with time. */
export function filter(x: Take, kind: Shape, f: Curve, q = 0.7): Take {
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    a1 = 0,
    a2 = 0,
    x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < x.length; i++) {
    if (i === 0 || (typeof f === 'function' && i % 32 === 0)) {
      const w = (2 * Math.PI * Math.min(RATE * 0.47, Math.max(15, val(f, i / RATE)))) / RATE,
        c = Math.cos(w),
        al = Math.sin(w) / (2 * q),
        a0 = 1 + al;
      a1 = (-2 * c) / a0;
      a2 = (1 - al) / a0;
      if (kind === 'low') b1 = 2 * (b0 = b2 = (1 - c) / 2 / a0);
      else if (kind === 'high') b1 = -2 * (b0 = b2 = (1 + c) / 2 / a0);
      else {
        b0 = al / a0;
        b1 = 0;
        b2 = -b0;
      }
    }
    const s = x[i]!,
      y = b0 * s + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = s;
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
  return x;
}
export const hiss = (r: Rng, seconds: number): Take => room(seconds).map(() => r.next() * 2 - 1);
/** up in `a` seconds, then dying away: down to a third every `d` */
export const hit = (a: number, d: number) => (t: number) => (t < 0 ? 0 : t < a ? 0.5 - 0.5 * Math.cos((Math.PI * t) / a) : Math.exp((a - t) / d));
/** up, and down again, over `d` seconds */
export const swell = (d: number, k = 1) => (t: number) => (t <= 0 || t >= d ? 0 : Math.sin((Math.PI * t) / d) ** k);
export function put(out: Take, x: Take, at = 0, gain: Curve = 1): Take {
  const o = Math.round(at * RATE);
  for (let i = Math.max(0, -o); i < x.length && o + i < out.length; i++) out[o + i]! += x[i]! * val(gain, i / RATE);
  return out;
}
/** A puff of filtered noise. */
export const puff = (out: Take, r: Rng, at: number, secs: number, kind: Shape, f: Curve, q: number, env: (t: number) => number, gain: number) =>
  put(out, filter(hiss(r, secs), kind, f, q), at, (t) => gain * env(t));
/** A voice: a tone that may slide, with a few overtones. */
export function tone(out: Take, at: number, secs: number, f: Curve, env: (t: number) => number, gain: number, over: number[] = []): Take {
  let p = 0;
  const o = Math.round(at * RATE),
    n = Math.min(Math.ceil(secs * RATE), out.length - o);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    p += (2 * Math.PI * val(f, t)) / RATE;
    let s = Math.sin(p);
    for (let k = 0; k < over.length; k++) s += over[k]! * Math.sin(p * (k + 2));
    out[o + i]! += s * gain * env(t);
  }
  return out;
}
/** An air bubble in water: a short tone that rises as the bubble comes up. */
export const bubble = (out: Take, at: number, f: number, d: number, gain: number, rise = 0.5) => tone(out, at, d * 6, (t) => f * (1 + (rise * t) / (d * 3)), hit(0.0015, d), gain);
/** Many small things, one after the other and never evenly: leaves, grit, drops. */
export function grains(r: Rng, n: number, from: number, to: number, lean: number, one: (at: number, k: number) => void) {
  for (let i = 0; i < n; i++) {
    const k = r.next() ** lean;
    one(from + (to - from) * k, (1 - 0.7 * k) * (0.3 + 0.7 * r.next() ** 2));
  }
}
/** What a place gives back: a cloud of ever duller echoes. */
export function echo(x: Take, r: Rng, secs: number, wet: number, first = 0.012, dull = 2600, n = 60): Take {
  const out = room(x.length / RATE + secs),
    d = filter(Float32Array.from(x), 'low', dull, 0.6),
    dd = filter(Float32Array.from(d), 'low', dull * 0.45, 0.6);
  put(out, x);
  for (let i = 0; i < n; i++) {
    const t = first + (secs - first) * ((i + r.next()) / n) ** 1.6;
    put(out, t < secs * 0.35 ? d : dd, t, ((r.next() < 0.5 ? -1 : 1) * wet * Math.exp((-4.6 * t) / secs)) / Math.sqrt(n / 12));
  }
  return out;
}
/** A line through points [t, value], for the pitch of a voice. */
export const path = (p: [number, number][]) => (t: number) => {
  let i = 1;
  while (i < p.length - 1 && t > p[i]![0]) i++;
  const [a, x] = p[i - 1]!,
    [b, y] = p[i]!,
    k = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x + (y - x) * k * k * (3 - 2 * k);
};
/** Slow and never the same: a line through random heights 0..1, `every` seconds a new one. */
export function drift(r: Rng, secs: number, every: number) {
  const v = Array.from({ length: Math.ceil(secs / every) + 3 }, () => r.next());
  return (t: number) => {
    const i = Math.floor(t / every),
      k = t / every - i;
    return v[i]! + (v[i + 1]! - v[i]!) * k * k * (3 - 2 * k);
  };
}
/** How loud it is to an ear, LUFS (ITU-R BS.1770): the loudest 0.4 s. A step is shorter than that, and counts for as much as it fills. */
export function loudness(x: Take, all = false): number {
  const y = Float32Array.from(x);
  /* the head lifts what is high by 4 dB */ const A = 10 ** (4 / 40),
    w = (2 * Math.PI * 1500) / RATE,
    c = Math.cos(w),
    al = Math.sin(w) / Math.SQRT2,
    s = 2 * Math.sqrt(A) * al,
    a0 = A + 1 - (A - 1) * c + s,
    B = [(A * (A + 1 + (A - 1) * c + s)) / a0, (-2 * A * (A - 1 + (A + 1) * c)) / a0, (A * (A + 1 + (A - 1) * c - s)) / a0],
    D = [(2 * (A - 1 - (A + 1) * c)) / a0, (A + 1 - (A - 1) * c - s) / a0];
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < y.length; i++) {
    const v = y[i]!,
      o = B[0]! * v + B[1]! * x1 + B[2]! * x2 - D[0]! * y1 - D[1]! * y2;
    x2 = x1;
    x1 = v;
    y2 = y1;
    y1 = o;
    y[i] = o;
  }
  filter(y, 'high', 38, 0.5);
  const W = 0.4 * RATE,
    H = W / 4;
  let sum = 0,
    top = 0;
  for (let i = 0; i < y.length; i++) sum += y[i]! ** 2;
  if (all) return -0.691 + 10 * Math.log10(sum / y.length + 1e-12);
  for (let a = 0; a === 0 || a + W <= y.length + H; a += H) {
    let e = 0;
    for (let i = a; i < Math.min(y.length, a + W); i++) e += y[i]! ** 2;
    top = Math.max(top, e / W);
  }
  return -0.691 + 10 * Math.log10(top + 1e-12);
}
