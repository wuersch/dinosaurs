/** The run, posed by hand: a rocking, heavy gallop he would rather not be doing. One cycle is one stride.
 *  Hind feet land at 0.00 and 0.09, front feet at 0.42 and 0.52; he is off the ground, gathered, from 0.86 to 1.
 *  Weight: he sinks deep under each landing and the head arrives late. Effort: the rump drops before every push. */
export interface Pose {
  t: number;
  y: number;
  z: number;
  pitch: number;
  hips: number;
  chest: number;
  neck: number;
  curl: number;
  head: number;
  tail: number;
}
// y height, z surge along the path, pitch nose-down +, hips/chest extra pitch, neck lift in degrees, curl more of it towards the head, head tilt, tail lift
export const RUN: readonly Pose[] = [
  { t: 0.0, y: -0.04, z: -0.03, pitch: -0.05, hips: -0.16, chest: 0.08, neck: 6, curl: 4, head: -6, tail: 0.18 }, // hind feet reach under him and touch
  { t: 0.15, y: -0.25, z: -0.09, pitch: -0.21, hips: -0.1, chest: 0.02, neck: 12, curl: 8, head: -12, tail: 0.34 }, // crouch: everything sits down on the haunches
  { t: 0.34, y: 0.0, z: 0.09, pitch: -0.13, hips: 0.14, chest: -0.12, neck: -8, curl: -8, head: 12, tail: -0.12 }, // heave: long and stretched, neck thrown forward
  { t: 0.46, y: -0.05, z: 0.06, pitch: 0.1, hips: 0.12, chest: -0.05, neck: -11, curl: -4, head: 8, tail: -0.1 }, // front feet hit
  { t: 0.62, y: -0.25, z: -0.04, pitch: 0.21, hips: 0.02, chest: 0.05, neck: -12, curl: -6, head: -10, tail: 0.02 }, // the whole weight falls onto the shoulders, head last
  { t: 0.8, y: 0.03, z: -0.02, pitch: 0.17, hips: -0.08, chest: 0.1, neck: -4, curl: -8, head: -4, tail: 0.12 }, // vaults over the front feet, rump high
  { t: 0.91, y: 0.17, z: 0.02, pitch: 0.04, hips: -0.18, chest: 0.12, neck: 5, curl: 0, head: 4, tail: 0.22 }, // gathered in the air, barely
];
/** Path of a lifted foot: t through the swing, e how far along, lift, toe curl. */
type Swing = readonly (readonly [number, number, number, number])[];
export const HIND: Swing = [
  [0, 0, 0, 0],
  [0.18, 0.03, 0.17, 0.75],
  [0.45, 0.42, 0.33, 0.55],
  [0.75, 0.92, 0.24, 0.05],
  [0.92, 1.03, 0.08, -0.22],
  [1, 1, 0, 0],
];
export const FORE: Swing = [
  [0, 0, 0, 0],
  [0.22, 0.05, 0.24, 0.95],
  [0.5, 0.38, 0.4, 1.05],
  [0.76, 0.9, 0.34, 0.3],
  [0.92, 1.05, 0.12, -0.25],
  [1, 1, 0, 0],
];
const KEYS = ['y', 'z', 'pitch', 'hips', 'chest', 'neck', 'curl', 'head', 'tail'] as const;
/** Smooth curve through uneven keys (cubic Hermite, slopes from the neighbours). */
const curve = (a: number, b: number, c: number, d: number, ta: number, tb: number, tc: number, td: number, t: number) => {
  const h = tc - tb,
    u = (t - tb) / h,
    m = ((c - a) / (tc - ta)) * h,
    n = ((d - b) / (td - tb)) * h,
    u2 = u * u,
    u3 = u2 * u;
  return b * (2 * u3 - 3 * u2 + 1) + m * (u3 - 2 * u2 + u) + c * (3 * u2 - 2 * u3) + n * (u3 - u2);
};
export function runPose(phase: number, out: Pose): Pose {
  const N = RUN.length,
    t = ((phase % 1) + 1) % 1;
  let i = N - 1;
  while (i > 0 && RUN[i]!.t > t) i--;
  const at = (j: number) => RUN[((j % N) + N) % N]!,
    tm = (j: number) => at(j).t + Math.floor(j / N);
  for (const k of KEYS)
    out[k] = curve(at(i - 1)[k], at(i)[k], at(i + 1)[k], at(i + 2)[k], tm(i - 1), tm(i), tm(i + 1), tm(i + 2), t);
  return out;
}
export function swing(s: Swing, t: number, col: 1 | 2 | 3) {
  let i = 0;
  while (i < s.length - 2 && s[i + 1]![0] < t) i++;
  const p = (j: number) => s[Math.min(s.length - 1, Math.max(0, j))]!,
    a = i > 0 ? p(i - 1) : p(i),
    d = i < s.length - 2 ? p(i + 2) : p(i + 1);
  return curve(
    a[col],
    p(i)[col],
    p(i + 1)[col],
    d[col],
    a[0] - (i ? 0 : 0.01),
    p(i)[0],
    p(i + 1)[0],
    d[0] + (i < s.length - 2 ? 0 : 0.01),
    t,
  );
}
