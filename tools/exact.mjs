// Every bookmark with the clock stopped before the page loads, so that the same code gives the same picture to the pixel. usage: exact <name>, change something, exact <other>, then exact --cmp <name> <other> (exits with 1 if a picture differs)
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { URL_ } from './lib.mjs';
const [a, b, c] = process.argv.slice(2),
  dir = (n) => `captures/exact/${n}/`,
  browser = await chromium.launch({ channel: 'chrome', headless: true });
if (!a) {
  console.log('exact <name> | exact --cmp <name> <other>');
  process.exit(1);
}
if (a === '--cmp') {
  const page = await browser.newPage(),
    png = (n, f) => readFileSync(dir(n) + f).toString('base64');
  let bad = 0;
  for (const f of readdirSync(dir(b)).filter((q) => q.endsWith('.png'))) {
    const [any, much] = await page.evaluate(
      async (two) => {
        const [x, y] = await Promise.all(
          two.map(async (s) => {
            const i = new Image();
            i.src = 'data:image/png;base64,' + s;
            await i.decode();
            const k = new OffscreenCanvas(i.width, i.height).getContext('2d');
            k.drawImage(i, 0, 0);
            return k.getImageData(0, 0, i.width, i.height).data;
          }),
        );
        let any = 0,
          much = 0;
        for (let q = 0; q < x.length; q += 4) {
          const d = Math.max(Math.abs(x[q] - y[q]), Math.abs(x[q + 1] - y[q + 1]), Math.abs(x[q + 2] - y[q + 2]));
          if (d) any++;
          if (d > 16) much++;
        }
        return [any, (400 * much) / x.length];
      },
      [png(b, f), png(c, f)],
    );
    if (any) {
      bad++;
      console.log(f.replace('.png', '').padEnd(12), any, 'pixels differ,', much.toFixed(2) + '% clearly');
    }
  }
  console.log(bad ? `${bad} pictures differ` : 'all pictures are the same');
  await browser.close();
  process.exit(bad ? 1 : 0);
}
mkdirSync(dir(a), { recursive: true });
let errors = 0,
  names = [null];
const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
await context.addInitScript(() => {
  window.requestAnimationFrame = () => 0;
});
for (let i = 0; i < names.length; i++) {
  const page = await context.newPage();
  page.on('pageerror', () => errors++);
  page.on('console', (m) => {
    if (m.type() === 'error') errors++;
  });
  await page.goto(URL_ + '?new&skip&steer=screen');
  await page.waitForFunction(() => window.dbg, null, { polling: 50 });
  if (!i) names = await page.evaluate(() => dbg.bookmarks);
  await page.evaluate((n) => dbg.jump(n), names[i]);
  await page.screenshot({ path: `${dir(a)}${names[i]}.png` });
  await page.close();
}
console.log(names.length, 'pictures in', dir(a), '| console errors', errors);
await browser.close();
