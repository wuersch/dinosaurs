// Builds nothing: serves dist/ as plain files, plays 12 s on real keys, reports console errors, failed requests and whether the picture moves. Then loads in which a packed file does not arrive, a model and a rock file, refused and broken off half way: the page has to open all the same. Run `npm run build` first.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { resolve, extname } from 'node:path';
const root = resolve('dist'),
  type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary' },
  served = [],
  LAME = ['/assets/hero.glb.gz', '/assets/rock.bin.gz'];
let fault = null,
  lame = null;
const srv = createServer(async (q, r) => {
  const p = resolve(root, '.' + (q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0]));
  try {
    if (!p.startsWith(root)) throw 0;
    const b = await readFile(p);
    if (q.url === lame && fault === 'refused') throw 0;
    if (q.url === lame && fault === 'broken off') {
      r.writeHead(200, { 'content-length': b.length });
      return r.write(b.subarray(0, b.length >> 1), () => setTimeout(() => r.destroy(), 200));
    }
    served.push(q.url);
    r.writeHead(200, { 'content-type': type[extname(p)] ?? 'application/octet-stream' });
    r.end(b);
  } catch {
    r.writeHead(404);
    r.end();
  }
}).listen(0, '127.0.0.1');
await new Promise((ok) => srv.once('listening', ok));
const b = await chromium.launch({ channel: 'chrome', headless: false }),
  p = await b.newPage({ viewport: { width: 1920, height: 1080 } }),
  bad = [];
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && bad.push(m.text()));
p.on('pageerror', (e) => bad.push(e.message));
p.on('response', (r) => r.status() >= 400 && !r.url().endsWith('favicon.ico') && bad.push(r.status() + ' ' + r.url()));
await p.goto(`http://127.0.0.1:${srv.address().port}/`);
/* from the title: Start, down to him, awake */ await p.waitForSelector('nav button', { timeout: 30000 });
await p.waitForSelector('#loading', { state: 'detached', timeout: 30000 });
await p.keyboard.press('Enter');
await p.waitForTimeout(6500);
const a = await p.screenshot();
for (const keys of [['d', 'Shift'], ['w'], ['a', 'Shift'], ['s']]) {
  for (const k of keys) await p.keyboard.down(k);
  await p.waitForTimeout(2500);
  for (const k of keys) await p.keyboard.up(k);
}
const z = await p.screenshot({ path: 'captures/prod.png' });
const files = [...served],
  devApiShipped = await p.evaluate(() => 'dbg' in window);
await p.close();
served.length = 0;
/** seconds until the loading page has gone, or null after 20 */ const opens = {};
for (lame of LAME)
  for (fault of ['refused', 'broken off']) {
    const q = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(),
      t = Date.now();
    await q.goto(`http://127.0.0.1:${srv.address().port}/`);
    const s = await q.waitForSelector('#loading', { state: 'detached', timeout: 20000 }).then(
      () => (Date.now() - t) / 1000,
      () => null,
    );
    (opens[lame] ??= {})[fault] = s;
    if (s === null) bad.push(`${lame} ${fault}: the loading page stays`);
    if (!served.includes(lame.slice(0, -3))) bad.push(`${lame} ${fault}: the plain file was never asked for`);
    served.length = 0;
    await q.context().close();
  }
console.log(
  JSON.stringify({
    files,
    pictureChanged: !a.equals(z),
    devApiShipped,
    opensWithout: opens,
    problems: bad,
  }),
);
await b.close();
srv.close();
process.exitCode = bad.length ? 1 : 0;
