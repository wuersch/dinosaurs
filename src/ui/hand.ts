/** The handwriting of the menu and its pages. It is not a font: every letter is a few strokes of a pen, drawn for this game, so it ships with the code and needs nobody's licence. */
/** [how wide, stroke, stroke ...]: capitals 100 high, y down, the line they stand on is 0. A letter the menu needs and that is missing here is a type error in no place but a gap on the page: `unwritten` finds it. */
const LETTERS: Record<string, [number, ...string[]]> = {
  S: [60, 'M50 -84 C44 -104 12 -104 9 -79 C7 -54 53 -58 53 -27 C53 3 15 7 3 -15'],
  B: [60, 'M11 -95 C10 -62 10 -28 9 1', 'M3 -91 C28 -106 54 -94 48 -72 C44 -56 28 -52 13 -51 C34 -56 58 -46 54 -24 C50 0 26 5 3 -1'],
  C: [64, 'M59 -82 C46 -106 8 -96 6 -48 C5 3 44 8 62 -15'],
  H: [66, 'M11 -96 C10 -62 10 -28 8 3', 'M56 -97 C55 -62 55 -28 57 2', 'M10 -48 C26 -51 40 -51 56 -50'],
  I: [22, 'M12 -97 C10 -62 10 -28 11 3'],
  J: [48, 'M38 -96 C37 -62 40 -26 34 -10 C28 6 8 4 4 -14'],
  K: [60, 'M10 -97 C9 -60 11 -30 9 3', 'M54 -92 C40 -72 26 -58 11 -46 C28 -38 42 -18 61 2'],
  A: [68, 'M36 -98 C28 -64 16 -28 3 3', 'M36 -98 C44 -64 54 -26 66 1', 'M14 -34 C28 -38 42 -37 57 -36'],
  D: [66, 'M12 -95 C10 -62 11 -30 10 1', 'M3 -92 C34 -106 64 -84 61 -46 C58 -8 30 4 4 -1'],
  E: [54, 'M50 -95 C36 -93 24 -93 12 -95 C10 -62 9 -28 10 -2 C24 0 38 -1 53 -4', 'M11 -50 C22 -52 32 -52 43 -51'],
  F: [52, 'M52 -96 C38 -93 24 -93 11 -95 C10 -62 11 -28 9 3', 'M11 -49 C22 -52 31 -52 42 -50'],
  G: [68, 'M60 -80 C48 -106 9 -98 6 -48 C4 2 50 10 58 -34', 'M38 -39 C46 -41 54 -41 64 -39 C61 -24 61 -10 62 4'],
  L: [50, 'M11 -98 C9 -64 8 -30 8 -2 C22 1 36 -1 50 -5'],
  M: [80, 'M6 3 C9 -32 12 -66 15 -96 C22 -68 31 -42 40 -22 C48 -44 57 -70 65 -96 C67 -62 70 -28 75 2'],
  N: [66, 'M8 3 C9 -32 10 -66 11 -96 C24 -66 40 -30 56 -2 C57 -34 57 -66 58 -98'],
  O: [68, 'M40 -97 C12 -102 4 -70 5 -46 C7 6 58 10 62 -44 C64 -80 46 -102 28 -93'],
  P: [58, 'M11 -94 C10 -62 10 -28 9 3', 'M3 -90 C28 -106 58 -94 53 -68 C49 -46 28 -42 11 -44'],
  Q: [70, 'M40 -97 C12 -102 4 -70 5 -46 C7 6 58 10 62 -44 C64 -80 46 -102 28 -93', 'M40 -24 C48 -14 58 -4 69 5'],
  R: [62, 'M11 -94 C10 -62 10 -28 9 3', 'M3 -90 C28 -106 57 -96 52 -71 C48 -52 28 -48 12 -49 C28 -40 44 -20 61 2'],
  T: [60, 'M3 -92 C20 -96 40 -95 59 -96', 'M31 -94 C30 -62 28 -28 29 3'],
  U: [64, 'M9 -96 C6 -58 4 -8 28 0 C52 4 56 -50 54 -97'],
  V: [62, 'M4 -96 C12 -62 21 -28 30 1 C38 -30 49 -66 60 -98'],
  W: [86, 'M4 -96 C9 -62 16 -28 23 0 C30 -24 37 -46 44 -64 C50 -42 57 -20 64 0 C70 -30 77 -66 83 -98'],
  X: [60, 'M7 -96 C22 -64 40 -28 57 2', 'M54 -98 C38 -62 20 -28 4 2'],
  Y: [58, 'M5 -97 C12 -76 20 -58 29 -47', 'M54 -98 C44 -72 34 -48 28 -28 C27 -16 27 -8 27 3'],
  Z: [58, 'M6 -92 C22 -96 38 -95 54 -95 C38 -64 20 -32 5 -3 C22 -6 38 -4 56 -5'],
  b: [50, 'M12 -104 C9 -66 8 -32 8 -2', 'M9 -28 C16 -56 45 -54 44 -25 C43 6 14 8 8 -14'],
  f: [36, 'M38 -96 C26 -110 14 -98 15 -76 C16 -46 14 -20 14 3', 'M2 -52 C12 -54 22 -54 34 -53'],
  h: [50, 'M12 -104 C9 -66 8 -32 7 2 C9 -27 18 -54 33 -50 C43 -46 38 -16 50 -2'],
  j: [22, 'M14 -49 C13 -20 18 14 8 32 C3 41 -7 38 -11 31', 'M15 -73 C18 -77 21 -72 18 -68 C15 -67 14 -71 17 -73'],
  k: [48, 'M12 -104 C9 -66 8 -32 7 3', 'M41 -50 C31 -38 21 -30 10 -24 C22 -20 34 -10 47 2'],
  m: [76, 'M7 -50 C10 -30 9 -12 8 2 C9 -27 16 -54 29 -50 C39 -46 36 -18 36 1 C37 -27 45 -54 58 -50 C68 -46 64 -16 75 -2'],
  q: [50, 'M41 -42 C31 -56 5 -50 5 -23 C6 5 34 5 41 -26 C43 -34 42 -42 43 -50 C41 -20 40 10 41 42'],
  w: [68, 'M4 -49 C7 -30 12 -12 18 0 C25 -14 30 -28 35 -40 C39 -26 44 -12 50 0 C56 -16 61 -34 65 -51'],
  x: [44, 'M5 -49 C16 -34 28 -16 42 1', 'M40 -51 C28 -34 16 -16 3 1'],
  z: [44, 'M5 -47 C16 -50 28 -49 39 -49 C28 -32 15 -16 4 -2 C16 -5 28 -2 42 -4'],
  '&': [66, 'M60 -42 C52 -16 36 4 19 2 C-2 -2 2 -34 22 -47 C40 -58 46 -72 38 -85 C28 -98 13 -84 20 -66 C28 -44 44 -20 64 2'],
  '.': [18, 'M5 -5 C8 -9 12 -5 9 -1 C6 1 5 -3 8 -5'],
  ':': [20, 'M7 -42 C10 -46 14 -42 11 -38 C8 -36 7 -40 10 -42', 'M6 -8 C9 -12 13 -8 10 -4 C7 -2 6 -6 9 -8'],
  _: [50, 'M3 5 C16 8 32 3 47 6'],
  ',': [20, 'M10 -6 C12 2 8 10 3 15'],
  a: [50, 'M41 -42 C31 -56 6 -50 5 -22 C5 7 34 5 41 -26 C42 -34 42 -40 43 -49 C40 -26 40 -5 52 -2'],
  c: [43, 'M38 -41 C28 -55 5 -48 5 -22 C6 6 29 6 41 -9'],
  d: [52, 'M41 -40 C31 -56 5 -50 5 -21 C6 8 34 5 41 -23', 'M44 -106 C41 -60 40 -18 52 -1'],
  e: [42, 'M6 -24 C20 -22 39 -28 36 -41 C31 -56 5 -52 5 -22 C6 7 31 5 42 -10'],
  g: [50, 'M41 -42 C31 -56 5 -50 5 -23 C6 5 34 5 41 -26 C43 -34 42 -42 43 -50 C42 -20 45 14 36 30 C28 47 8 41 3 28'],
  i: [20, 'M9 -49 C8 -30 6 -4 18 -3', 'M10 -73 C13 -77 16 -72 13 -68 C10 -67 9 -71 12 -73'],
  l: [21, 'M11 -104 C8 -60 5 -14 10 -3 C13 3 18 0 22 -4'],
  n: [50, 'M7 -50 C10 -30 9 -12 8 2 C9 -27 18 -54 33 -50 C43 -46 38 -16 50 -2'],
  o: [48, 'M28 -50 C8 -52 3 -30 5 -17 C8 7 41 5 42 -23 C43 -43 32 -52 20 -47'],
  p: [50, 'M8 -50 C10 -20 8 10 5 42', 'M9 -34 C18 -58 45 -53 44 -25 C43 5 18 7 8 -9'],
  r: [36, 'M7 -50 C10 -32 9 -14 8 2 C9 -24 17 -54 37 -45'],
  s: [40, 'M34 -43 C27 -55 8 -52 9 -38 C10 -25 35 -29 34 -12 C33 5 10 4 3 -7'],
  t: [35, 'M18 -84 C15 -50 11 -8 20 0 C26 4 32 -1 36 -6', 'M2 -53 C12 -55 22 -56 35 -54'],
  u: [51, 'M6 -49 C4 -20 4 2 20 1 C34 0 41 -20 42 -49 C39 -24 40 -4 53 -2'],
  v: [44, 'M4 -49 C10 -30 16 -12 21 0 C27 -16 33 -36 42 -50'],
  y: [48, 'M6 -49 C5 -26 8 -8 20 -6 C32 -5 38 -26 40 -49', 'M41 -49 C40 -20 42 14 32 32 C24 45 8 40 3 30'],
  0: [54, 'M30 -90 C10 -92 5 -62 6 -42 C7 6 45 8 48 -44 C50 -76 38 -94 22 -87'],
  1: [30, 'M5 -72 C12 -78 17 -84 20 -91 C18 -60 18 -30 19 2'],
  2: [50, 'M7 -72 C10 -96 44 -96 41 -68 C38 -44 18 -22 5 -2 C18 -6 34 -3 47 -5'],
  3: [48, 'M7 -80 C16 -96 42 -92 38 -70 C35 -54 24 -51 17 -50 C32 -52 46 -42 43 -22 C39 4 12 6 4 -12'],
  4: [54, 'M31 -91 C24 -66 14 -46 4 -30 C18 -32 36 -31 51 -33', 'M36 -56 C34 -36 34 -16 35 3'],
  5: [50, 'M43 -89 C32 -88 22 -89 13 -88 C12 -76 10 -66 9 -54 C24 -64 47 -54 44 -28 C41 4 12 6 4 -10'],
  6: [50, 'M38 -90 C16 -78 4 -46 6 -22 C8 6 44 4 44 -26 C43 -52 14 -50 7 -26'],
  7: [48, 'M4 -87 C18 -89 32 -87 45 -89 C34 -62 22 -32 17 3'],
  8: [50, 'M40 -78 C34 -96 10 -92 11 -72 C12 -52 44 -48 43 -22 C41 5 6 5 6 -20 C7 -46 42 -52 40 -78'],
  9: [50, 'M42 -66 C42 -92 8 -94 7 -64 C7 -40 38 -40 42 -66 C42 -40 38 -16 28 4'],
  '/': [40, 'M36 -98 C26 -64 14 -28 4 8'],
  '?': [46, 'M6 -82 C10 -104 44 -104 42 -78 C40 -58 22 -54 23 -30', 'M23 -6 L24 -2'],
  ' ': [30],
};
const GAP = 6;
/** what a text asks for and nobody has drawn */ export const unwritten = (s: string) => [...s].filter((c) => !LETTERS[c]);
/** how wide it gets when a capital is `size` high */
export const spread = (s: string, size: number) => ([...s].reduce((w, c) => w + (LETTERS[c]?.[0] ?? 0) + GAP, -GAP) * size) / 100;
/** The same dice every time, so that a word looks the same whenever it is drawn. */
function dice(seed: number) {
  return () => {
    const s = Math.sin(seed++ * 91.7) * 43758.5;
    return s - Math.floor(s);
  };
}
const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
/** Points along a path, about so far apart. Asking the browser for them is slow, a page of words took a second; so every letter is asked for once. */
const walked = new Map<string, [number, number][]>();
function walk(d: string, step: number, keep = false) {
  const had = walked.get(d);
  if (had) return had;
  path.setAttribute('d', d);
  const l = path.getTotalLength(),
    n = Math.max(2, Math.ceil(l / step)),
    p = Array.from({ length: n + 1 }, (_, i): [number, number] => {
      const q = path.getPointAtLength((l * i) / n);
      return [q.x, q.y];
    });
  if (keep) walked.set(d, p);
  return p;
}
/** One stroke: it swells on the way down and is thin where the pen is set down and lifted. */
function stroke(c: CanvasRenderingContext2D, p: [number, number][], w: number, r: () => number) {
  const f = r() * 9,
    a: [number, number][] = [],
    b: [number, number][] = [];
  p.forEach(([x, y], i) => {
    const q = p[Math.max(0, i - 1)]!,
      s = p[Math.min(p.length - 1, i + 1)]!,
      dx = s[0] - q[0],
      dy = s[1] - q[1],
      l = Math.hypot(dx, dy) || 1,
      t = i / (p.length - 1),
      k =
        (w / 2) *
        (0.78 + (0.3 * dy) / l + 0.12 * Math.sin(t * 7 + f)) *
        Math.min(1, 0.45 + t * 9) *
        Math.min(1, 0.3 + (1 - t) * 6) *
        (0.96 + 0.08 * r());
    a.push([x - (dy / l) * k, y + (dx / l) * k]);
    b.unshift([x + (dy / l) * k, y - (dx / l) * k]);
  });
  c.beginPath();
  for (const q of [...a, ...b]) c.lineTo(q[0], q[1]);
  c.closePath();
  c.fill();
}
/** Writes a text, its line at y. Capitals are `size` high, the pen is `w` wide. */
export function write(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, w: number, ink = '#1b181d') {
  const r = dice(s.length * 7 + s.charCodeAt(0) + 3),
    k = size / 100;
  let X = 0;
  c.fillStyle = ink;
  for (const ch of s) {
    const [adv, ...ds] = LETTERS[ch] ?? [30],
      up = (r() - 0.5) * 4,
      a = (r() - 0.5) * 0.035;
    for (const d of ds) {
      stroke(
        c,
        walk(d, 2.5, true).map(([u, v]) => [x + (X + u * Math.cos(a) - v * Math.sin(a)) * k, y + (v * Math.cos(a) + u * Math.sin(a) + up) * k]),
        w,
        r,
      );
    }
    X += adv + GAP;
  }
}
/** Along a path on the page, in the same pen. */
function line(c: CanvasRenderingContext2D, d: string, w: number, r: () => number) {
  stroke(c, walk(d, 3), w, r);
}
/** how wide a key gets when the capital on it is `size` high */ export const keyWide = (s: string, size: number) => Math.max(1.62 * size, spread(s, size * 0.86) + size * 0.9);
/** A key, seen from a little above, with its letter on it. y is the line the letter stands on. */
export function key(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, ink = '#1b181d') {
  const r = dice(s.charCodeAt(0) * 3 + s.length),
    j = () => (r() - 0.5) * size * 0.07,
    W = keyWide(s, size),
    [l, R, t, b] = [x + size * 0.06, x + W - size * 0.06, y - size * 1.17, y + size * 0.27],
    k = size * 0.24,
    u = size * 0.2,
    face = `M${l + k + j()} ${t + j()} L${R - k} ${t + j()} Q${R + j()} ${t} ${R + j()} ${t + k} L${R + j()} ${b - k} Q${R} ${b + j()} ${R - k} ${b + j()} L${l + k} ${b + j()} Q${l + j()} ${b} ${l + j()} ${b - k} L${l + j()} ${t + k} Q${l} ${t + j()} ${l + k + size * 0.12} ${t + j()}`;
  c.save();
  /* its face is the paper itself, so that at night it is as dark as that; the front edge is only a shade on it */ c.globalAlpha = 0.24;
  c.fillStyle = '#5a4020';
  c.fill(new Path2D(`M${l} ${b - k} Q${l} ${b} ${l + k} ${b} L${R - k} ${b} Q${R} ${b} ${R} ${b - k} L${R} ${b + u - k} Q${R} ${b + u} ${R - k} ${b + u} L${l + k} ${b + u} Q${l} ${b + u} ${l} ${b + u - k}Z`));
  c.restore();
  c.fillStyle = ink;
  line(c, face, size * 0.085, r);
  line(c, `M${l + j() / 2} ${b - k} L${l} ${b + u - k} Q${l} ${b + u + j() / 2} ${l + k} ${b + u + j() / 2} L${R - k} ${b + u} Q${R} ${b + u} ${R} ${b + u - k} L${R + j() / 2} ${b - k}`, size * 0.08, r);
  write(c, s, x + (W - spread(s, size * 0.86)) / 2, y - size * 0.02, size * 0.86, size * 0.1, ink);
}
/** Drawn under a word, not with a ruler. */
export function under(c: CanvasRenderingContext2D, x: number, y: number, w: number, pen: number, seed: number, ink = '#1b181d') {
  const r = dice(seed),
    b = (r() - 0.5) * pen * 3;
  c.fillStyle = ink;
  line(c, `M${x} ${y + b / 2} C${x + w * 0.3} ${y - b} ${x + w * 0.7} ${y + b} ${x + w} ${y - b / 3}`, pen, r);
}
/** Drawn round a word with one turn of the pen, the end past the beginning. */
export function ring(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, pen: number, seed: number, ink = '#1b181d') {
  const r = dice(seed),
    [a, b] = [w / 2, h / 2],
    P = Array.from({ length: 64 }, (_, i): [number, number] => {
      const t = -2.0 + (i / 63) * 6.9,
        k = 1 + 0.05 * Math.sin(t * 2 + seed) + (i / 63) * 0.07;
      return [x + a + a * k * Math.cos(t), y + b + b * k * Math.sin(t)];
    });
  c.fillStyle = ink;
  stroke(c, P, pen, r);
}
/** One pull of a wet brush under a word, twice, the second a little beside the first. */
export function swipe(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string, seed = 3) {
  const u = h / 64;
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = col;
  for (const [o, a] of [
    [0, 0.62],
    [5, 0.4],
  ] as const) {
    const P = [
      [x + o * u, y + 6 * u],
      [x + w * 0.5, y - o * u],
      [x + w - 12 * u, y + 3 * u],
      [x + w, y + h * 0.6],
      [x + w * 0.6, y + h + o * u],
      [x + 6 * u, y + h - 4 * u],
    ] as const;
    c.globalAlpha = a;
    c.beginPath();
    let i = 0;
    P.forEach((p, j) => {
      const q = P[(j + 1) % P.length]!,
        n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / (9 * u));
      for (let m = 0; m < n; m++, i++) {
        const t = i * 0.11;
        c.lineTo(
          p[0] + ((q[0] - p[0]) * m) / n + 5 * u * (0.8 * Math.sin(t) + 0.5 * Math.sin(t * 2.7 + 1) + 0.18 * Math.sin(t * 7.1 + seed + o)),
          p[1] + ((q[1] - p[1]) * m) / n + 5 * u * (0.8 * Math.cos(t * 0.9 + 2) + 0.4 * Math.sin(t * 3.1) + 0.18 * Math.sin(t * 8.3)),
        );
      }
    });
    c.closePath();
    c.fill();
  }
  c.restore();
}
