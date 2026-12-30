// Records every place on the listening page as it is played, all side by side, and measures the mix: how loud, how calm, what sticks out, whether anything comes back. No game window. usage: places [--secs=60]
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { URL_, sheet } from './lib.mjs';
import { RATE, db, gram, loudness, picture, wav } from './soundlib.mjs';
import { start, stop, tap } from './tap.mjs';
const secs = Number(process.argv.find((a) => a.startsWith('--secs='))?.slice(7) ?? 60),
  PLACES = ['Nest', 'Camp', 'Swamp', 'Warm ground'].flatMap((p) => [`${p}, day`, `${p}, night`]),
  b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });
let bad = 0;
const ok = (good, text) => {
  if (!good) bad++;
  console.log(good ? 'ok  ' : 'BAD ', text);
};
/** How much the sound is like itself some seconds later, 1 = the same again, and how many seconds. The slow coming and going of the wind is taken out, it says nothing about a loop. */
function returns(x) {
  const g = gram(x, { hop: RATE / 10, win: 4096, bands: 20, lo: 100, hi: 9000 }).map((r) => [...r].map((v) => 10 * Math.log10(v + 1e-12))),
    z = g.map((r, i) => {
      const near = g.slice(Math.max(0, i - 20), i + 20);
      return r.map((v, k) => v - near.reduce((s, q) => s + q[k], 0) / near.length);
    });
  let most = [0, 0];
  for (let lag = 40; lag < g.length - 200; lag++) {
    let c = 0,
      p = 0,
      q = 0;
    for (let i = 60; i + lag < g.length; i++)
      for (let k = 0; k < 20; k++) {
        c += z[i][k] * z[i + lag][k];
        p += z[i][k] ** 2;
        q += z[i + lag][k] ** 2;
      }
    if (c / Math.sqrt(p * q) > most[0]) most = [c / Math.sqrt(p * q), lag / 10];
  }
  return most;
}
/* the second time without the drum: a beat has to come back, and only what lies around it must not */ const take = (drum) => Promise.all(
  PLACES.map(async (name, i) => {
    const page = await (await b.newContext({ viewport: { width: 1000, height: 900 } })).newPage(),
      errors = [];
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await tap(page);
    await page.goto(URL_ + 'listen.html');
    await page.waitForFunction(() => window.listen);
    if (!drum)
      await page.evaluate(() => {
        const s = listen.sound,
          play = s.play;
        s.play = (name, ...q) => (name === 'drum' ? null : play.call(s, name, ...q));
      });
    if (!i && drum) await page.screenshot({ path: 'captures/listen.png', fullPage: true });
    await page.locator('button', { hasText: name }).click();
    await page.waitForFunction(() => listen.sound.on);
    await start(page);
    await page.waitForTimeout(secs * 1000);
    const [l, r] = await stop(page);
    const log = await page.evaluate(() => listen.sound.log);
    await page.close();
    return { name, l, r, errors, log };
  }),
);
const got = await take(true),
  calm = await take(false);
const cells = [];
for (const [i, { name, l, r, errors, log }] of got.entries()) {
  const mono = l.map((v, i) => (v + r[i]) / 2),
    whole = loudness(mono.subarray(5 * RATE), true),
    parts = [];
  for (let a = 5 * RATE; a + 0.4 * RATE <= mono.length; a += 0.4 * RATE) parts.push(loudness(mono.subarray(a, a + 0.4 * RATE)));
  const sorted = [...parts].sort((p, q) => p - q),
    low = sorted[Math.floor(parts.length * 0.1)],
    high = sorted[Math.floor(parts.length * 0.95)],
    peak = Math.max(...[l, r].map((x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0))),
    first = Math.max(...[0, 0.25].map((t) => db(mono.subarray(t * RATE, (t + 0.25) * RATE).reduce((m, v) => Math.max(m, Math.abs(v)), 0))));
  const alone = calm[i].l.map((v, k) => (v + calm[i].r[k]) / 2),
    [back, lag] = returns(alone),
    /* the same recording as a real loop, so that one sees the measure works */ [loop] = returns(alone.map((_, i) => alone[RATE * 10 + (i % (RATE * 13))]));
  const n = {};
  for (const e of log) (n[e.name] ??= []).push(e);
  console.log(`\n${name}: ${secs} s`);
  ok(peak < 0.9 && db(peak) < -6, `never cut off: peak ${db(peak).toFixed(1)} dB`);
  ok(first < -45, `no blast at the start: first half second peaks at ${first.toFixed(0)} dB`);
  ok(whole > -56 && whole < -28, `loudness ${whole.toFixed(1)} LUFS, quiet moments ${low.toFixed(1)}, lively ones ${high.toFixed(1)}`);
  ok(back < 0.5 && loop > 0.9, `nothing but the drum comes back: at most ${back.toFixed(2)}, after ${lag.toFixed(1)} s; 13 s of it as a real loop: ${loop.toFixed(2)}`);
  const single = log.filter((e) => e.why !== 'air');
  console.log(`      single sounds: ${((single.length * 60) / secs).toFixed(1)} a minute`);
  ok(!errors.length, `console ${errors.join('; ')}`);
  const wide = db(Math.sqrt(l.reduce((s, v, i) => s + (v - r[i]) ** 2, 0) / l.length)) - db(Math.sqrt(l.reduce((s, v, i) => s + (v + r[i]) ** 2, 0) / l.length));
  console.log(`      left against right: ${wide.toFixed(1)} dB (0 = as wide as can be, -30 = all in the middle)`);
  for (const [k, v] of Object.entries(n)) console.log(`      ${k.padEnd(13)} ${String(v.length).padStart(3)} times  ${v.map((e) => e.level).reduce((a, q) => Math.max(a, q)).toFixed(0)} LUFS at most, ${Math.min(...v.map((e) => e.far)).toFixed(0)} to ${Math.max(...v.map((e) => e.far)).toFixed(0)} m, pan ${Math.min(...v.map((e) => e.pan)).toFixed(1)}..${Math.max(...v.map((e) => e.pan)).toFixed(1)}`);
  cells.push({ png: picture(mono, secs, 1500, 190, 65), label: `${name}: ${secs} s, 50 Hz to 14 kHz` });
  writeFileSync(`captures/place-${name.replace(/\W+/g, '-')}.wav`, wav(mono));
}
await sheet(b, cells, 1, 'captures/places.png', 1540);
await b.close();
console.log(bad ? `\n${bad} BAD` : '\nall good');
process.exit(bad ? 1 : 0);
