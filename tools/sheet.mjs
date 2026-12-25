// The rule for the size of the sheet (src/render/sheet.ts) on made-up machines, no browser needed. usage: sheet
import { Sheet } from '../src/render/sheet.ts';
let seed = 3,
  bad = 0;
const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** load = GPU ms at full size, falls with the number of pixels; other = ms that do not */
const run = (name, secs, hz, load, want, other = () => 0) => {
  const s = new Sheet(),
    v = 1000 / hz,
    log = [];
  let t = 0,
    debt = 0;
  while (t < secs * 1000) {
    debt += Math.max(load(t) * s.scale ** 2 * (0.95 + 0.1 * R()), other(t));
    const ms = v * Math.max(1, Math.ceil((debt - v * 0.6) / v)) * (1 + 0.02 * (R() - 0.5));
    debt = Math.max(0, Math.min(debt - ms, v));
    t += ms;
    if (s.frame(ms)) log.push(`${(t / 1000).toFixed(1)}s>${s.scale.toFixed(2)}`);
  }
  const ok = Math.abs(s.scale - want) < 0.02;
  if (!ok) bad++;
  console.log(ok ? 'ok ' : 'BAD', name.padEnd(32), 'end', s.scale.toFixed(2), '|', log.slice(0, 9).join(' '));
};
run('60 Hz, plenty', 120, 60, () => 10, 1);
run('30 Hz display', 120, 30, () => 10, 1);
run('GPU 20 ms', 240, 60, () => 20, 0.88);
run('GPU 26 ms', 240, 60, () => 26, 0.76);
run('GPU 40 ms', 240, 60, () => 40, 0.65);
run(
  '5 s of trouble from outside',
  60,
  60,
  () => 10,
  1,
  (t) => (t > 5000 && t < 10000 ? 33 : 0),
);
run('20 s of heavy GPU, then light', 90, 60, (t) => (t > 5000 && t < 25000 ? 22 : 10), 1);
run('120 Hz, 10 ms', 60, 120, () => 10, 1);
run(
  'CPU 33 ms',
  60,
  60,
  () => 5,
  1,
  () => 33,
);
console.log(bad ? `${bad} BAD` : 'all as expected');
process.exitCode = bad ? 1 : 0;
