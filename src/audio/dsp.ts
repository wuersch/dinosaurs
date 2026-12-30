/** What the sound tools measure with. Nothing of it is in the game. */
export const /** samples a second the tools work at */ RATE = 32000;
export type Take = Float32Array;
type Curve = number | ((t: number) => number);
const val = (c: Curve, t: number) => (typeof c === 'number' ? c : c(t));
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
