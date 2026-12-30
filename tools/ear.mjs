// What a recording is like, for somebody who can't hear: a picture, its hiss, clipping and loudness, and what a network trained on real recordings hears in it. usage: ear <freesound number ...>
// The previews land in captures/freesound, throwaway copies that git ignores. The network is not part of the repo either. Once: cd captures/ear && npm i @huggingface/transformers@4.4.0; the first run fetches the model from huggingface.co.
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { CC0, preview, sound } from './freesound.mjs';
import { RATE, db, gram, measure, picture } from './soundlib.mjs';
const home = new URL('../captures/ear/', import.meta.url),
  ids = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
if (!ids.length) throw new Error('usage: ear <freesound number ...>');
if (!existsSync(new URL('node_modules', home))) throw new Error('first: cd captures/ear && npm i @huggingface/transformers@4.4.0');
const { pipeline, env } = await import(new URL('node_modules/@huggingface/transformers/dist/transformers.node.mjs', home));
env.cacheDir = new URL('models/', home).pathname;
const net = await pipeline('audio-classification', 'Xenova/ast-finetuned-audioset-10-10-0.4593', { dtype: 'q8', session_options: { intraOpNumThreads: 2 } }),
  pcm = (file, rate) => {
    const b = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-t', '90', '-ac', '1', '-ar', String(rate), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
    return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  },
  part = (a, p) => [...a].sort((u, v) => u - v)[Math.floor((a.length - 1) * p)],
  sum = (r) => 10 * Math.log10(r.reduce((a, b) => a + b, 0) + 1e-12);
for (const id of ids) {
  const s = await sound(id),
    file = await preview(s),
    x = pcm(file, RATE),
    y = pcm(file, 16000),
    rows = gram(x, { hop: RATE / 20, win: 2048, bands: 24, lo: 60 }),
    all = rows.map(sum),
    high = rows.map((r) => sum(r.slice(19))),
    top = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
    m = measure(x),
    heard = {};
  /* three samples in a row at the very top: the tops are cut off */ let flat = 0;
  for (let i = 2; i < x.length; i++) if (Math.min(Math.abs(x[i]), Math.abs(x[i - 1]), Math.abs(x[i - 2])) > top * 0.985) flat++;
  for (let a = 0, c = 0; a < y.length && c < 3; a += Math.max(160000, Math.floor(y.length / 3)), c++) for (const p of await net(y.subarray(a, a + 160000), { top_k: 6 })) heard[p.label] = Math.max(heard[p.label] ?? 0, p.score);
  writeFileSync(file.replace(/mp3$/, 'png'), picture(x, x.length / RATE, 900, 150, 65));
  console.log(`${id} ${s.name} (${s.username}), ${CC0.test(s.license) ? 'CC0' : 'NOT CC0: ' + s.license}, ${s.duration.toFixed(1)} s
  ${m.lufs.toFixed(0)} LUFS, peak ${db(top).toFixed(1)} dB, cut tops ${flat}, loud to quiet ${(part(all, 0.95) - part(all, 0.1)).toFixed(0)} dB, hiss in the pauses ${(part(high, 0.1) - part(all, 0.95)).toFixed(0)} dB, a small speaker loses ${m.lost.toFixed(0)} dB
  hears ${Object.entries(heard).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, v]) => `${n.split(',')[0]} ${(v * 100).toFixed(0)}`).join(', ')}`);
}
