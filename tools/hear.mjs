// Measures every sound without ears: eight takes of each, against what a sound of that name has to be like, and draws them. No game, a few seconds. usage: hear [name ...]
import { chromium } from 'playwright-core';
import { sheet } from './lib.mjs';
import { NAMES, SOUNDS, db, gram, measure, picture, render } from './soundlib.mjs';
const asked = process.argv.slice(2),
  names = NAMES.filter((n) => !asked.length || asked.some((a) => n.startsWith(a))),
  N = 8;
/* Written down before the first measurement, from what is known of the real thing; [least, most]. pitch Hz, beat = swells a second, attack and long in seconds, pure = how much of a whistle */
const STEP = { attack: [0, 0.06], lost: [0, 9], long: [0.05, 0.7] },
  WANT = {
    'step.earth': { ...STEP, mid: [100, 700], long: [0.05, 0.25] },
    'step.grass': { ...STEP, mid: [150, 1800], attack: [0, 0.12] },
    'step.leaves': { ...STEP, mid: [600, 4000], attack: [0, 0.12] },
    'step.twigs': { ...STEP, mid: [300, 2500], attack: [0, 0.12] },
    'step.stone': { ...STEP, mid: [200, 1200], attack: [0, 0.02], long: [0.03, 0.2] },
    'step.hall': { ...STEP, mid: [200, 1200], attack: [0, 0.02], secs: [1.2, 2.5] },
    'step.crust': { ...STEP, mid: [150, 1500] },
    'step.mud': { ...STEP, mid: [120, 1000], long: [0.2, 0.6], attack: [0, 0.35] },
    'step.water': { ...STEP, mid: [500, 3000], long: [0.12, 0.7] },
    'step.deep': { ...STEP, mid: [200, 900], attack: [0.05, 0.5], long: [0.25, 1] },
    'step.paper': { ...STEP, mid: [500, 5000], attack: [0, 0.2] },
    'air.breeze': { mid: [100, 500], pure: [0, 0.6], secs: [10, 20] },
    'air.leaves': { mid: [1200, 4500], pure: [0, 0.4], secs: [8, 20] },
    'bird.tit': { pitch: [3200, 5700], pure: [0.35, 1], beat: [2.5, 9] },
    'bird.chirp': { pitch: [2600, 5600], pure: [0.25, 1] },
    'bird.evening': { pitch: [1300, 3200], pure: [0.25, 1], secs: [0.8, 4.5] },
    'bird.wings': { beat: [10, 20], pure: [0, 0.5], mid: [600, 3000], secs: [0.6, 1.5] },
    owl: { pitch: [320, 440], pure: [0.85, 1], secs: [2, 6] },
    cricket: { pitch: [3500, 5000], pure: [0.85, 1], secs: [2, 12] },
    bee: { pitch: [150, 900], secs: [3, 8] },
    plip: { pitch: [500, 2500], pure: [0.4, 1], long: [0.02, 0.3] },
    drum: { pitch: [60, 260], mid: [60, 350], attack: [0, 0.03], lost: [0, 9], secs: [0.8, 2.5] },
  };
let bad = 0;
const ok = (good, text) => {
    if (!good) bad++;
    console.log(good ? 'ok  ' : 'BAD ', text);
  },
  f = (v) => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(3)),
  cells = [],
  prints = [];
for (const n of names) {
  const t0 = performance.now(),
    takes = Array.from({ length: N }, (_, i) => render(n, 1000 + i * 17, i % 4)),
    cost = (performance.now() - t0) / N,
    m = takes.map(measure),
    span = (k) => [Math.min(...m.map((q) => q[k])), Math.max(...m.map((q) => q[k]))],
    mean = (k) => m.reduce((s, q) => s + q[k], 0) / N,
    off = [];
  for (const [k, [a, b]] of Object.entries(WANT[n])) if (mean(k) < a || mean(k) > b) off.push(`${k} ${f(mean(k))} not ${a}..${b}`);
  if (span('peak')[1] > -1) off.push(`peak ${f(span('peak')[1])} dB`);
  if (Math.max(...m.map((q) => Math.abs(q.lufs - SOUNDS[n].level))) > 1) off.push(`loudness ${span('lufs').map(f)}`);
  if (!SOUNDS[n].lap && span('edge')[1] > 0.002) off.push(`click at an end ${span('edge')[1]}`);
  if (span('dc')[1] > 0.001) off.push('not round zero');
  if (m.some((q) => q.bad)) off.push('not a number');
  /* how far two takes are from each other, dB on average where there is something */ const print = takes.map((x) => {
      const g = gram(x.subarray(0, 32000 * 1.2), { bands: 24, hop: 640 }).map((r) => [...r].map((v) => Math.max(-70, 10 * Math.log10(v + 1e-12))));
      while (g.length < 60) g.push(new Array(24).fill(-70));
      return g.flat();
    }),
    far = (a, b) => {
      let s = 0,
        n = 0;
      const top = Math.max(...a, ...b) - 40;
      a.forEach((v, i) => (v > top || b[i] > top) && ((s += (Math.max(v, top) - Math.max(b[i], top)) ** 2), n++));
      return Math.sqrt(s / n);
    };
  prints.push(...print.map((p) => [n, p]));
  let near = 99;
  for (let i = 0; i < N; i++) for (let j = 0; j < i; j++) near = Math.min(near, far(print[i], print[j]));
  if (near < 1.5) off.push(`two takes are nearly the same: ${f(near)} dB`);
  ok(
    !off.length,
    `${n.padEnd(13)} ${f(mean('secs'))} s  peak ${f(span('peak')[1])}  ${f(mean('lufs'))} LUFS  mid ${f(mean('mid'))}  pitch ${f(mean('pitch'))}  pure ${mean('pure').toFixed(2)}  attack ${f(mean('attack') * 1000)} ms  long ${f(mean('long'))}  beat ${f(mean('beat'))}  small speaker -${f(mean('lost'))}  takes ${f(near)} dB apart  ${f(cost)} ms ${off.length ? '\n       ' + off.join('; ') : ''}`,
  );
  const secs = Math.max(0.7, Math.ceil(Math.max(...takes.map((x) => x.length)) / 3200) / 10);
  for (let i = 0; i < 4; i++) cells.push({ png: picture(takes[i], secs), label: i ? '' : `${n}, ${secs} s` });
}
/* can one hear what he walks on? Every take is given to the ground whose other takes it resembles most */ const steps = prints.filter(([n]) => n.startsWith('step.'));
if (!asked.length) {
  const wrong = [];
  steps.forEach(([n, p], i) => {
    let best = ['', 1e9];
    steps.forEach(([m, q], j) => {
      const d = i === j ? 1e9 : p.reduce((s, v, k) => s + (v - q[k]) ** 2, 0);
      if (d < best[1]) best = [m, d];
    });
    if (best[0] !== n) wrong.push(`${n} as ${best[0]}`);
  });
  ok(wrong.length <= steps.length * 0.05, `grounds told apart: ${steps.length - wrong.length} of ${steps.length} steps ${wrong.join(', ')}`);
  const mid = (n) => Array.from({ length: N }, (_, i) => measure(render(n, 1000 + i * 17)).mid).reduce((a, b) => a + b) / N,
    order = ['step.leaves', 'step.grass', 'step.earth'].map(mid);
  ok(order[0] > order[1] && order[1] > order[2], `leaves are brighter than grass, grass than earth: ${order.map(f).join(' > ')} Hz`);
}
const b = await chromium.launch({ channel: 'chrome', headless: true });
await sheet(b, cells, 8, 'captures/sounds.png', 1900);
await b.close();
console.log(bad ? `${bad} BAD` : 'all good');
process.exit(bad ? 1 : 0);
