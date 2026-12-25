// Is the game the same game twice? rAF is stopped before the page loads; time only moves through dbg.step.
import { createRequire } from 'node:module'; import { createHash } from 'node:crypto';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const md5 = (b) => createHash('md5').update(b).digest('hex').slice(0, 10);
async function run(script) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  const page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://localhost:5173/?new&skip&steer=screen'); await page.waitForFunction(() => window.dbg, null, { timeout: 20000, polling: 200 });
  const t0 = Date.now();
  const trace = await page.evaluate((script) => { const out = []; for (const [n, it] of script) { dbg.force(it); for (let i = 0; i < n; i++) dbg.step(1); const r = dbg.report(); delete r.firstFrame; delete r.calls; delete r.tris; delete r.geometries; delete r.textures; delete r.renderScale; out.push(JSON.stringify(r)); } return out; }, script);
  const ms = Date.now() - t0, png = await page.screenshot(); await ctx.close(); return { trace, png: md5(png), ms, errors };
}
const still = { moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, act: false, own: false };
// north-west towards the camp at a run, until somebody minds; then east; neck up and down on the way
const script = [[120, still], [600, { ...still, moveX: -0.5, moveY: 0.85, run: true }], [300, { ...still, moveX: -0.5, moveY: 0.85, neckY: 1 }], [600, { ...still, moveX: -0.5, moveY: 0.85, run: true }], [300, { ...still, moveX: 1, moveY: -0.2, sneak: true, neckY: -1 }], [600, { ...still, moveX: 1, moveY: 0.1, run: true }]];
const a = await run(script), b = await run(script);
const h = (t) => t.map((s) => md5(s));
console.log('steps', script.reduce((n, s) => n + s[0], 0), 'wall ms', a.ms, b.ms, 'errors', a.errors, b.errors);
console.log('trace A', h(a.trace).join(' ')); console.log('trace B', h(b.trace).join(' '));
console.log('traces identical:', a.trace.every((s, i) => s === b.trace[i]), '| final png identical:', a.png === b.png, a.png, b.png);
if (!a.trace.every((s, i) => s === b.trace[i])) { const i = a.trace.findIndex((s, k) => s !== b.trace[k]); const A = JSON.parse(a.trace[i]), B = JSON.parse(b.trace[i]); const diff = (x, y, p = '') => Object.keys(x).flatMap((k) => (typeof x[k] === 'object' && x[k] && y[k] ? diff(x[k], y[k], p + k + '.') : JSON.stringify(x[k]) !== JSON.stringify(y[k]) ? [`${p}${k}: ${JSON.stringify(x[k])} / ${JSON.stringify(y[k])}`] : [])); console.log('first difference at segment', i, diff(A, B).slice(0, 12)); }
const last = JSON.parse(a.trace.at(-1)); console.log('end state', { x: last.x.toFixed(1), z: last.z.toFixed(1), events: last.events, steps: last.slice.steps, detections: last.slice.detections, caught: last.slice.caught });
await browser.close();
