/** The handwriting of the menu. It is not a font: every letter is a few strokes of a pen, drawn for this game, so it ships with the code and needs nobody's licence. */
/** [how wide, stroke, stroke ...]: capitals 100 high, y down, the line they stand on is 0. A letter the menu needs and that is missing here is a type error in no place but a gap on the page: `unwritten` finds it. */
const LETTERS: Record<string, [number, ...string[]]> = {
  S: [60, 'M50 -84 C44 -104 12 -104 9 -79 C7 -54 53 -58 53 -27 C53 3 15 7 3 -15'],
  C: [64, 'M59 -82 C46 -106 8 -96 6 -48 C5 3 44 8 62 -15'],
  K: [60, 'M10 -97 C9 -60 11 -30 9 3', 'M54 -92 C40 -72 26 -58 11 -46 C28 -38 42 -18 61 2'],
  a: [50, 'M41 -42 C31 -56 6 -50 5 -22 C5 7 34 5 41 -26 C42 -34 42 -40 43 -49 C40 -26 40 -5 52 -2'],
  c: [43, 'M38 -41 C28 -55 5 -48 5 -22 C6 6 29 6 41 -9'],
  d: [52, 'M41 -40 C31 -56 5 -50 5 -21 C6 8 34 5 41 -23', 'M44 -106 C41 -60 40 -18 52 -1'],
  e: [42, 'M6 -24 C20 -22 39 -28 36 -41 C31 -56 5 -52 5 -22 C6 7 31 5 42 -10'],
  g: [50, 'M41 -42 C31 -56 5 -50 5 -23 C6 5 34 5 41 -26 C43 -34 42 -42 43 -50 C42 -20 45 14 36 30 C28 47 8 41 3 28'],
  i: [20, 'M9 -49 C8 -30 6 -4 18 -3', 'M11 -72 L12 -69'],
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
      path.setAttribute('d', d);
      const l = path.getTotalLength(),
        n = Math.max(2, Math.ceil(l / 2.5));
      stroke(
        c,
        Array.from({ length: n + 1 }, (_, i) => {
          const q = path.getPointAtLength((l * i) / n);
          return [x + (X + q.x * Math.cos(a) - q.y * Math.sin(a)) * k, y + (q.y * Math.cos(a) + q.x * Math.sin(a) + up) * k];
        }),
        w,
        r,
      );
    }
    X += adv + GAP;
  }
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
