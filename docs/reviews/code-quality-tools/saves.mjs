// Save handling, measured against the running dev server. Headless, own browser profile: the user's save is not touched.
import { createRequire } from 'node:module';
const require = createRequire(process.cwd() + '/package.json');
const { chromium } = require('playwright-core');
const URL_ = 'http://localhost:5173/';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
async function load(save, query = '?skip&steer=screen') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  if (save !== undefined) await ctx.addInitScript((s) => { if (!sessionStorage.getItem('planted')) { localStorage.setItem('sauropod.save', s); sessionStorage.setItem('planted', '1'); } }, typeof save === 'string' ? save : JSON.stringify(save));
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
  await page.goto(URL_ + query);
  const started = await page.waitForFunction(() => window.dbg?.game.frames > 2, null, { timeout: 12000 }).then(() => true, () => false);
  return { ctx, page, errors, started };
}
const out = {};
// 0. a real save to start from
let base;
{ const { ctx, page, started, errors } = await load(undefined, '?new&skip&steer=screen'); await page.waitForTimeout(1500); await page.evaluate(() => dbg.game.slice.save()); base = JSON.parse(await page.evaluate(() => localStorage.getItem('sauropod.save'))); out.fresh = { started, errors, keys: Object.keys(base), bytes: JSON.stringify(base).length, mapBytes: base.map?.length }; await ctx.close(); }
const { map, ...bare } = base;
const cases = {
  'v3 only': { v: 3 },
  'v3 without loot': (() => { const { loot, ...r } = bare; return r; })(),
  'v3 without hero': (() => { const { hero, ...r } = bare; return r; })(),
  'v3 without clock': (() => { const { clock, ...r } = bare; return r; })(),
  'v3 before the swamp (no swamp key)': (() => { const { swamp, ...r } = bare; return r; })(),
  'v2 otherwise valid': { ...bare, v: 2 },
  'v4 from a newer build': { ...bare, v: 4 },
  'not json': '{"v":3,',
  'json null': 'null',
  'bad map': { ...bare, map: '!!!not base64!!!' },
  'unknown loot id and place': { ...bare, loot: [...bare.loot, ['pineapple', 'ground', 1, 1], ['fruit', 'orbit', 0, 0]] },
  'two foods on the rug': { ...bare, given: ['fruit', 'corn'], loot: bare.loot.map((l) => (l[0] === 'fruit' || l[0] === 'corn' ? [l[0], 'rug', l[2], l[3]] : l)) },
  'tads shorter than TRAPS': { ...bare, swamp: { ...bare.swamp, tads: [0, 0] } },
  'stone in mouth (hand-edited)': { ...bare, loot: bare.loot.map((l) => (l[0] === 'stone' ? ['stone', 'mouth', l[2], l[3]] : l)) },
};
for (const [name, save] of Object.entries(cases)) {
  const { ctx, page, started, errors } = await load(save);
  const r = { started, errors: errors.slice(0, 2) };
  if (started) { await page.waitForTimeout(700); Object.assign(r, await page.evaluate(() => { const s = dbg.game.slice, h = dbg.game.hero; return { hero: [+h.pos.x.toFixed(1), +h.pos.z.toFixed(1)], clock: dbg.game.clock, seconds: s.S.seconds && +s.S.seconds.toFixed(1), tads: s.S.swamp?.tads, rug: s.loot.filter((l) => l.at === 'rug').map((l) => [l.spot.id, +l.p.x.toFixed(2), +l.p.z.toFixed(2)]), odd: s.loot.filter((l) => !['place', 'ground', 'gone', 'rug', 'dome', 'mouth'].includes(l.at)).map((l) => [l.spot.id, l.at]), mouth: s.loot.filter((l) => l.at === 'mouth').map((l) => l.spot.id), carry: s.carry?.spot.id ?? null, stored: (localStorage.getItem('sauropod.save') ?? '').slice(0, 30) }; })); }
  else r.stored = (await page.evaluate(() => (localStorage.getItem('sauropod.save') ?? '').slice(0, 40)).catch(() => '?'));
  // does a plain reload get the player out of it?
  if (!started) { await page.reload(); r.reloadStarts = await page.waitForFunction(() => window.dbg?.game.frames > 2, null, { timeout: 8000 }).then(() => true, () => false); }
  out[name] = r; await ctx.close();
}
console.log(JSON.stringify(out, null, 1)); await browser.close();
