// A listener who has never seen this game: two networks trained on real recordings say what they hear. usage: ear [name ...] [--wav=file.wav]
// They are not part of the repo. Once: cd captures/ear && npm i @huggingface/transformers@4.4.0; the first run fetches the models (about 260 MB) from huggingface.co.
import { existsSync, readFileSync } from 'node:fs';
import { NAMES, RATE, render } from './soundlib.mjs';
const home = new URL('../captures/ear/', import.meta.url);
if (!existsSync(new URL('node_modules', home))) throw new Error('first: cd captures/ear && npm i @huggingface/transformers@4.4.0');
const { pipeline, env } = await import(new URL('node_modules/@huggingface/transformers/dist/transformers.node.mjs', home));
env.cacheDir = new URL('models/', home).pathname;
/* a sentence for each sound, and none of them says that it is made up; every sound is judged against all of them and the decoys */
const SAY = {
    'step.earth': 'footsteps on packed dirt', 'step.grass': 'footsteps on grass', 'step.leaves': 'footsteps on dry leaves', 'step.twigs': 'twigs and branches cracking', 'step.stone': 'footsteps on stone',
    'step.hall': 'footsteps echoing in a cave', 'step.crust': 'footsteps on gravel', 'step.mud': 'footsteps squelching in mud', 'step.water': 'footsteps splashing in shallow water', 'step.deep': 'wading through deep water',
    'step.paper': 'paper being crumpled', 'air.breeze': 'low wind blowing', 'air.leaves': 'wind rustling leaves in trees', 'bird.tit': 'a small songbird singing', 'bird.chirp': 'a sparrow chirping', 'bird.evening': 'a blackbird whistling its song',
    'bird.wings': 'a bird flapping its wings', owl: 'an owl hooting', cricket: 'a cricket chirping at night', bee: 'a bee buzzing', plip: 'a water drop', drum: 'a big drum being hit',
  },
  DECOY = ['a car engine', 'a dog barking', 'people talking', 'a telephone ringing', 'typing on a keyboard', 'electronic beeps', 'static noise', 'a gunshot', 'a door slamming', 'a piano'];
const up = (x, to) => {
  const out = new Float32Array(Math.floor((x.length * to) / RATE));
  for (let i = 0; i < out.length; i++) {
    const p = (i * RATE) / to,
      a = Math.floor(p);
    out[i] = (x[a] ?? 0) + ((x[a + 1] ?? 0) - (x[a] ?? 0)) * (p - a);
  }
  return out;
};
/* a step alone is too short to be known: five seconds of walking, and other short sounds a few times over; loud enough */
const scene = (n) => {
  const x = new Float32Array(RATE * 6),
    gap = () => (n.startsWith('step.') ? 0.46 + 0.12 * die.next() : 1.5),
    die = { s: 7, next: () => (die.s = (die.s * 16807) % 2147483647) / 2147483647 },
    first = render(n, 5);
  if (first.length > RATE * 2.5) x.set(first.subarray(0, x.length));
  else for (let t = 0.1, i = 0; t < 5.4; t += gap(), i++) render(n, 5 + i, 0).forEach((v, k) => (x[Math.floor(t * RATE) + k] = (x[Math.floor(t * RATE) + k] ?? 0) + v));
  /* and a breath of air behind it, as in the game: no recording is ever quite silent */ const top = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
    air = render('air.breeze', 9);
  return n.startsWith('air.') ? x.map((v) => (v / top) * 0.7) : x.map((v, i) => (v / top) * 0.7 + air[i + RATE * 3] * 0.35);
};
const asked = process.argv.slice(2).filter((a) => !a.startsWith('--')),
  names = NAMES.filter((n) => !asked.length || asked.some((a) => n.startsWith(a))),
  file = process.argv.find((a) => a.startsWith('--wav='))?.slice(6),
  [hears, matches] = await Promise.all([
    pipeline('audio-classification', 'Xenova/ast-finetuned-audioset-10-10-0.4593', { dtype: 'q8' }),
    pipeline('zero-shot-audio-classification', 'Xenova/clap-htsat-unfused', { dtype: 'q8' }),
  ]),
  tell = async (x) => (await hears(up(x, 16000), { top_k: 5 })).map((q) => `${q.label} ${(q.score * 100).toFixed(0)}`).join(', ');
if (file) {
  const b = readFileSync(file),
    rate = b.readUInt32LE(24),
    x = Float32Array.from({ length: (b.length - 44) / 2 }, (_, i) => b.readInt16LE(44 + i * 2) / 32768),
    y = Float32Array.from({ length: Math.floor((x.length * RATE) / rate) }, (_, i) => x[Math.floor((i * rate) / RATE)]);
  for (let a = 0; a < y.length; a += RATE * 10) console.log(`${a / RATE} s`.padEnd(8), await tell(y.subarray(a, a + RATE * 10)));
} else {
  let first = 0;
  for (const n of names) {
    const x = scene(n),
      m = (await matches(up(x, 48000), [...Object.values(SAY), ...DECOY], { hypothesis_template: 'This is a sound of {}.' })).sort((a, b) => b.score - a.score),
      place = m.findIndex((q) => q.label === SAY[n]) + 1;
    if (place <= 3) first++;
    console.log(n.padEnd(13), `free: ${await tell(x)}\n${' '.repeat(14)}of ${m.length}: "${SAY[n]}" is no. ${place}; first ${m.slice(0, 3).map((q) => `${q.label} ${(q.score * 100).toFixed(0)}`).join(', ')}`);
  }
  console.log(`${first} of ${names.length} among the first three of ${Object.keys(SAY).length + DECOY.length}`);
}
