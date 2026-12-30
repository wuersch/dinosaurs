/* Part of the sound tools: loads the game's own sounds into Node, and measures them. */
import { build } from 'vite';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
const made = await build({
  root: fileURLToPath(new URL('..', import.meta.url)),
  configFile: false,
  logLevel: 'error',
  publicDir: false,
  build: { write: false, minify: false, lib: { entry: fileURLToPath(new URL('../src/audio/offline.ts', import.meta.url)), formats: ['es'] } },
});
export const { SOUNDS, NAMES, render, RATE, loudness, filter } = await import('data:text/javascript;base64,' + Buffer.from([made].flat()[0].output[0].code).toString('base64'));
export const db = (v) => 20 * Math.log10(v + 1e-9);
const turns = new Map();
/** size of every frequency in one window of n samples */
export function fft(re, im = new Float64Array(re.length)) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) [re[i], re[j], im[i], im[j]] = [re[j], re[i], im[j], im[i]];
  }
  if (!turns.has(n)) turns.set(n, [Float64Array.from({ length: n / 2 }, (_, k) => Math.cos((2 * Math.PI * k) / n)), Float64Array.from({ length: n / 2 }, (_, k) => -Math.sin((2 * Math.PI * k) / n))]);
  const [C, S] = turns.get(n);
  for (let l = 2; l <= n; l <<= 1) {
    const w = n / l;
    for (let i = 0; i < n; i += l)
      for (let k = 0; k < l / 2; k++) {
        const c = C[k * w],
          s = S[k * w],
          p = i + k,
          q = p + l / 2,
          x = re[q] * c - im[q] * s,
          y = re[q] * s + im[q] * c;
        re[q] = re[p] - x;
        im[q] = im[p] - y;
        re[p] += x;
        im[p] += y;
      }
  }
  return [re, im];
}
/** power over time and pitch: rows of `bands` steps from lo to hi, evenly in octaves */
export function gram(x, { win = 1024, hop = 256, bands = 64, lo = 50, hi = 14000, rate = RATE } = {}) {
  const out = [];
  for (let a = -win / 2; a < x.length - win / 2 || !out.length; a += hop) {
    const [re, im] = fft(Float64Array.from({ length: win }, (_, i) => (x[a + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / win)))),
      row = new Float64Array(bands);
    for (let b = 0; b < bands; b++) {
      const f = (k) => ((lo * (hi / lo) ** (k / bands)) / rate) * win,
        p = f(b),
        q = Math.max(p + 1, f(b + 1));
      let e = 0;
      for (let k = Math.floor(p); k < q && k < win / 2; k++) e += (re[k] ** 2 + im[k] ** 2) * Math.min(1, k + 1 - p, q - k);
      row[b] = e / win;
    }
    out.push(row);
  }
  return out;
}
/** size of the sound every `ms` */
export const envelope = (x, ms = 4) => {
  const n = Math.round((RATE * ms) / 1000);
  return Array.from({ length: Math.ceil(x.length / n) }, (_, i) => Math.sqrt(x.subarray(i * n, (i + 1) * n).reduce((s, v) => s + v * v, 0) / n));
};
export function measure(x) {
  const e = envelope(x),
    top = Math.max(...e),
    at = e.indexOf(top),
    spec = gram(x, { win: 4096, hop: 2048, bands: 240 }).reduce((s, r) => s.map((v, i) => v + r[i]), new Array(240).fill(0)),
    all = spec.reduce((a, b) => a + b),
    hz = (i) => 50 * (14000 / 50) ** ((i + 0.5) / 240),
    first = e.findIndex((v) => v > top * 0.1);
  let last = e.length - 1;
  while (e[last] < top * 0.1) last--;
  /* how evenly it swells and fades: the strongest rhythm of the envelope between 2 and 45 a second */ const mean = e.reduce((a, b) => a + b) / e.length;
  let beat = 0,
    best = 0;
  for (let f = 1.5; f < 45; f += 0.15) {
    let c = 0,
      s = 0;
    e.forEach((v, i) => ((c += (v - mean) * Math.cos(2 * Math.PI * f * i * 0.004)), (s += (v - mean) * Math.sin(2 * Math.PI * f * i * 0.004))));
    const m = Math.hypot(c, s);
    if (m > best) [best, beat] = [m, f];
  }
  const small = filter(filter(Float32Array.from(x), 'high', 180, 0.7), 'high', 180, 0.7);
  return {
    secs: x.length / RATE,
    peak: db(x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)),
    lufs: loudness(x),
    /** middle of the spectrum, in octaves */ mid: 2 ** (spec.reduce((s, v, i) => s + v * Math.log2(hz(i)), 0) / all),
    pitch: hz(spec.indexOf(Math.max(...spec))),
    /** share of the loudest third of an octave: near 1 is a whistle */ pure: Math.max(...spec.map((_, i) => spec.slice(i, i + 10).reduce((a, b) => a + b))) / all,
    attack: (at - first) * 0.004,
    long: (last - first) * 0.004,
    beat,
    /** what a laptop's or a tablet's own speaker leaves away, dB */ lost: loudness(x) - loudness(small),
    edge: Math.max(Math.abs(x[0]), Math.abs(x[x.length - 1])),
    dc: Math.abs(x.reduce((a, b) => a + b, 0) / x.length),
    bad: x.some((v) => !Number.isFinite(v)),
  };
}
/** a spectrogram as a picture: time to the right, pitch upwards, ink on paper */
export function picture(x, secs, w = 300, h = 110, range = 55) {
  const g = gram(x, { bands: h, win: 1024, hop: Math.max(32, Math.round((secs * RATE) / w)) }).map((r) => r.map((v) => 10 * Math.log10(v + 1e-12))),
    top = Math.max(...g.map((r) => Math.max(...r))),
    raw = Buffer.alloc(h * (w + 1));
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) raw[j * (w + 1) + 1 + i] = 255 - 235 * Math.max(0, Math.min(1, 1 + ((g[i]?.[h - 1 - j] ?? -999) - top) / range));
  const T = Array.from({ length: 256 }, (_, n) => {
      for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
      return n >>> 0;
    }),
    crc = (b) => (b.reduce((c, v) => T[(c ^ v) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0,
    chunk = (t, d) => {
      const b = Buffer.concat([Buffer.from(t), d]),
        o = Buffer.alloc(b.length + 8);
      o.writeUInt32BE(d.length);
      b.copy(o, 4);
      o.writeUInt32BE(crc(b), b.length + 4);
      return o;
    },
    head = Buffer.alloc(13);
  head.writeUInt32BE(w);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
export function wav(x, rate = RATE) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF');
  b.writeUInt32LE(36 + x.length * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(32767 * Math.max(-1, Math.min(1, v))), 44 + i * 2));
  return b;
}
