// Shared by the scripts in this folder. They need a build that has the debug API (window.dbg):
// the dev server (default), or a minified copy:  NODE_ENV=development npx vite build --outDir /tmp/dbg && npx vite preview --outDir /tmp/dbg --port 5391
// load.mjs needs a real production build:        npx vite build --outDir /tmp/prod && npx vite preview --outDir /tmp/prod --port 5392
// Run them one at a time, with nothing else drawing on the GPU, and under `caffeinate -d` if they take longer than the display's sleep timer.
import { chromium } from 'playwright-core';
export { chromium };
export const DBG = process.env.URL ?? 'http://localhost:5173/', PROD = process.env.PROD ?? 'http://localhost:5392/';
export const ARGS = ['--window-size=1960,1240', '--window-position=0,0', '--disable-features=MacWebContentsOcclusion,CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--js-flags=--expose-gc', '--enable-precise-memory-info'];
export async function open({ w = 1920, h = 1080, query = '?skip&steer=screen', url = DBG, init } = {}) {
  const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ARGS });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }), errors = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(m.type() + ': ' + m.text().slice(0, 600)); }); page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  if (init) await page.addInitScript(init);
  await page.goto(url + query); await page.waitForFunction(() => window.dbg?.game.frames > 2, null, { timeout: 30000, polling: 200 }).catch(() => errors.push('never started'));
  return { browser, page, errors };
}
