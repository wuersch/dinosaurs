// Short sequences as frame strips, stepped at a fixed rate so motion is comparable between runs.
import { open, sheet, mkdirSync } from './lib.mjs';
const tag = process.argv[2] ?? 'latest',
  only = process.argv[3]?.split(','),
  dir = `captures/${tag}`;
mkdirSync(dir, { recursive: true });
const S = {
  // start, input over time, sampling, crop
  idle: { at: [0, 0.5, 1.25], act: () => ({}), every: 24 },
  walk: { at: [-4, 1.5, 1.57], act: () => ({ moveX: 1 }), every: 5, warm: 50 },
  sneak: { at: [-3, 1.5, 1.57], act: () => ({ moveX: 1, sneak: true }), every: 9, warm: 60 },
  run: { at: [-6, 1.5, 1.57], act: () => ({ moveX: 1, run: true }), every: 3, warm: 50 },
  neck: { at: [0, 0.5, 1.25], act: (i) => ({ neckY: i < 5 ? 1 : i < 9 ? -1 : 0, neckX: i > 6 ? 0.9 : 0 }), every: 11 },
  turn: { at: [0, 0.5, 1.57], act: (i) => ({ moveX: i < 1 ? 1 : -1 }), every: 9, warm: 30 },
  brush: { at: [-2.2, 0.7, -1.57], act: (i) => ({ moveX: i < 7 ? -1 : 0 }), every: 9 },
  pan: { at: [-3, 1.5, 1.57], act: () => ({ moveX: 1 }), every: 3, warm: 50, clip: { x: 760, y: 640, width: 470, height: 300 } },
  far: { at: [-3, 1.5, 1.57], act: () => ({ moveX: 1 }), every: 1, warm: 50, clip: { x: 900, y: 0, width: 470, height: 300 } },
  wash: { at: [3, 2, -2.4], act: () => ({ moveX: -0.7, moveY: 0.7 }), every: 22, reveal: 0, wide: true },
};
const { browser, page, errors } = await open();
for (const [n, s] of Object.entries(S)) {
  if (only && !only.includes(n)) continue;
  const cells = [];
  await page.evaluate(
    ([at, rv]) => {
      dbg.jump('stage');
      dbg.reveal(rv);
      dbg.teleport(...at);
    },
    [s.at, s.reveal ?? 1],
  );
  const go = (a, k) =>
    page.evaluate(
      ([a, k]) => {
        dbg.force({ moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, ...a });
        dbg.step(k);
      },
      [a, k],
    );
  if (s.warm) await go(s.act(0), s.warm);
  for (let i = 0; i < 12; i++) {
    await go(s.act(i), s.every);
    const png = await page.screenshot({ clip: s.clip ?? (s.wide ? undefined : { x: 420, y: 130, width: 1080, height: 800 }) });
    cells.push({ png, label: `${n} ${i} (+${((i * s.every) / 60).toFixed(2)}s)` });
  }
  await sheet(browser, cells, 4, `${dir}/strip_${n}.png`, 1900);
}
console.log('console errors:', errors.length, errors.join('\n'));
await browser.close();
