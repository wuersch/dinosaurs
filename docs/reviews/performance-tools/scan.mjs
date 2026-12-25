import { open } from './lib.mjs'; import { readFileSync, writeFileSync } from 'node:fs';
const { browser, page, errors } = await open(); await page.waitForTimeout(1000); await page.evaluate(readFileSync(new URL('./bench.js', import.meta.url), 'utf8'));
const REG = { clearing: [0, 0, 27], camp: [-23.2, -39.7, 20], glade: [-37, 15.3, 11], stall: [-8.8, -21.5, 6], swamp: [46.5, -15.4, 24], back: [-45, -15, 12] };
const pts = []; for (let x = -60; x <= 72; x += 6) for (let z = -62; z <= 30; z += 6) { let best = null; for (const [n, [cx, cz, r]] of Object.entries(REG)) { const d = Math.hypot(x - cx, z - cz); if (d < r && (!best || d / r < best.q)) best = { n, q: d / r }; } if (best) pts.push({ x, z, region: best.n }); }
const out = []; for (const p of pts) for (const neck of [1, 0]) { const r = await page.evaluate(([x, z, neck]) => { B.place(x, z, { neck }); return B.cost(24, 8); }, [p.x, p.z, neck]); out.push({ ...p, neck, ...r }); }
writeFileSync(new URL('./scan.json', import.meta.url), JSON.stringify(out)); console.log('points', pts.length, 'errors', errors.length, errors.slice(0, 3)); await browser.close();
