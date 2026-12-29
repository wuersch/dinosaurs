// Real time, real keys, the built game at 1080p: frame times and memory, minute by minute. usage: URL=http://127.0.0.1:5390/ soak [minutes]
import { chromium } from 'playwright-core';
import { URL_, MOUTH, SNEAK, mkdirSync, writeFileSync } from './lib.mjs';
/* before the long run, so that its rows are not lost at the end */ mkdirSync('captures', { recursive: true });
const MIN = Number(process.argv[2] ?? 30),
  br = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: [
      '--window-size=1960,1240',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--disable-features=MacWebContentsOcclusion',
      '--js-flags=--expose-gc',
      '--enable-precise-memory-info',
    ],
  }),
  page = await br.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }),
  errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await page.addInitScript(() => {
  const T = (window.__f = []);
  let l = 0;
  const f = (t) => {
    if (l) T.push(t - l);
    l = t;
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
});
await page.goto(URL_ + '?new');
await page.waitForTimeout(9000);
await page.evaluate(() => (window.__f.length = 0));
let s = 7;
const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647,
  K = ['w', 'a', 's', 'd'],
  rows = [];
const cdp = await br.newBrowserCDPSession().catch(() => null);
void cdp;
for (let m = 1; m <= MIN; m++) {
  const end = Date.now() + 60000;
  while (Date.now() < end) {
    const k = [
      K[Math.floor(rnd() * 4)],
      ...(rnd() < 0.5 ? [K[Math.floor(rnd() * 4)]] : []),
      ...(rnd() < 0.35 ? ['Shift'] : rnd() < 0.25 ? [SNEAK] : []),
    ];
    for (const q of k) await page.keyboard.down(q);
    await page.mouse.move(960 + (rnd() * 2 - 1) * 800, 540 + (rnd() * 2 - 1) * 480, { steps: 8 });
    await page.waitForTimeout(900 + rnd() * 2600);
    if (rnd() < 0.4) await page.keyboard.press(MOUTH, { delay: rnd() < 0.3 ? 800 : 80 });
    for (const q of k) await page.keyboard.up(q);
  }
  const r = await page.evaluate(() => {
    const f = window.__f.splice(0).sort((a, b) => a - b),
      p = (q) => +f[Math.min(f.length - 1, Math.floor(f.length * q))].toFixed(1);
    gc();
    const v = JSON.parse(localStorage.getItem('sauropod.save') ?? '{}');
    return {
      fps: +(f.length / (f.reduce((a, b) => a + b, 0) / 1000)).toFixed(1),
      p50: p(0.5),
      p95: p(0.95),
      p99: p(0.99),
      max: p(1),
      over20: f.filter((x) => x > 20).length,
      over50: f.filter((x) => x > 50).length,
      frames: f.length,
      heapMB: +(performance.memory.usedJSHeapSize / 1e6).toFixed(1),
      clock: +(v.clock ?? 0).toFixed(1),
      at: v.hero?.slice(0, 2).map((q) => Math.round(q)),
      caught: v.jungle?.caught,
    };
  });
  rows.push(r);
  console.log(String(m).padStart(2), JSON.stringify(r));
}
const avg = (a, k) => a.reduce((x, r) => x + r[k], 0) / a.length,
  n = Math.min(5, Math.floor(MIN / 2)) || 1,
  A = rows.slice(0, n),
  B = rows.slice(-n);
console.log(
  JSON.stringify({
    minutes: MIN,
    fpsFirst: +avg(A, 'fps').toFixed(1),
    fpsLast: +avg(B, 'fps').toFixed(1),
    p95First: +avg(A, 'p95').toFixed(1),
    p95Last: +avg(B, 'p95').toFixed(1),
    worstP99: Math.max(...rows.map((r) => r.p99)),
    heapFirst: +avg(A, 'heapMB').toFixed(1),
    heapLast: +avg(B, 'heapMB').toFixed(1),
    framesOver20ms: rows.reduce((a, r) => a + r.over20, 0),
    frames: rows.reduce((a, r) => a + r.frames, 0),
    consoleErrors: errs.length,
  }),
);
if (errs.length) console.log(errs.slice(0, 5).join('\n'));
writeFileSync('captures/soak.json', JSON.stringify(rows));
await br.close();
