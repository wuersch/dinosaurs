// Builds nothing: serves dist/ as plain files, plays 12 s on real keys, reports console errors, failed requests and whether the picture moves. Run `npm run build` first.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { resolve, extname } from 'node:path';
const root = resolve('dist'),
  type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary' },
  served = [];
const srv = createServer(async (q, r) => {
  const p = resolve(root, '.' + (q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0]));
  try {
    if (!p.startsWith(root)) throw 0;
    const b = await readFile(p);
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
console.log(
  JSON.stringify({
    files: served,
    pictureChanged: !a.equals(z),
    devApiShipped: await p.evaluate(() => 'dbg' in window),
    problems: bad,
  }),
);
await b.close();
srv.close();
