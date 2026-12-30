// The looks side by side at one bookmark, one page load for all. usage: looks <out> "bog_mere,bog_dusk" [--of=ink,pass,strokes] [--raw]   (--raw: also every picture on its own)
import { mkdirSync, writeFileSync } from 'node:fs';
import { open, sheet } from './lib.mjs';
const [out, marks] = process.argv.slice(2),
  of = (process.argv.find((a) => a.startsWith('--of='))?.slice(5) ?? 'ink,pass,strokes').split(','),
  { browser, page, errors } = await open({ w: 1600, h: 900, query: '?new&skip', steady: true }),
  cells = [];
mkdirSync('captures/looks', { recursive: true });
for (const m of marks.split(','))
  for (const [i, l] of of.entries()) {
    const n = await page.evaluate(([m, l, i]) => { dbg.look(l === 'ink' ? null : l); if (!i) dbg.jump(m); else dbg.game.render(); return [dbg.game.pipe.oil?.count, dbg.game.pipe.stats.calls, dbg.game.pipe.stats.tris]; }, [m, l, i]);
    const png = await page.screenshot();
    if (process.argv.includes('--raw')) writeFileSync(`captures/looks/${out}_${m}_${l}.png`, png);
    cells.push({ png, label: `${m}, ${l}` });
    console.log(m, l, 'strokes sown', n[0], 'calls', n[1], 'triangles', n[2]);
  }
await sheet(browser, cells, of.length > 2 ? 2 : of.length, `captures/looks/${out}.png`, 1900);
console.log('console errors', errors.length, errors.join('\n').slice(0, 3000));
await browser.close();
