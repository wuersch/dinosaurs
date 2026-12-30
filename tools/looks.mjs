// The looks side by side. Every bookmark gets a page of its own, for a jump keeps the camera's turn from the one before. usage: looks <out> "bog_mere,bog_dusk" [--of=ink,pass,strokes] [--hour=19] [--raw]   (--raw: also every picture on its own)
import { mkdirSync, writeFileSync } from 'node:fs';
import { open, sheet } from './lib.mjs';
const [out, marks] = process.argv.slice(2),
  of = (process.argv.find((a) => a.startsWith('--of='))?.slice(5) ?? 'ink,pass,strokes').split(','),
  hour = Number(process.argv.find((a) => a.startsWith('--hour='))?.slice(7) ?? 0),
  cells = [];
mkdirSync('captures/looks', { recursive: true });
let bad = 0, last;
for (const m of marks.split(',')) {
  await last?.close();
  const { browser, page, errors } = await open({ w: 1600, h: 900, query: '?new&skip', steady: true });
  last = browser;
  for (const [i, l] of of.entries()) {
    const n = await page.evaluate(([m, l, i, hour]) => { dbg.look(l === 'ink' ? null : l); if (!i) { dbg.jump(m); if (hour) { dbg.setTime(hour); dbg.step(5); } } dbg.game.render(); return [dbg.game.pipe.oil?.count, dbg.game.pipe.stats.calls, dbg.game.pipe.stats.tris]; }, [m, l, i, hour]);
    const png = await page.screenshot();
    if (process.argv.includes('--raw')) writeFileSync(`captures/looks/${out}_${m}_${l}.png`, png);
    cells.push({ png, label: `${m}, ${l}` });
    console.log(m, l, 'strokes sown', n[0], 'calls', n[1], 'triangles', n[2]);
  }
  bad += errors.length;
  if (errors.length) console.log(errors.join('\n').slice(0, 2500));
}
await sheet(last, cells, of.length > 2 ? 2 : of.length, `captures/looks/${out}.png`, 1900);
console.log('console errors', bad);
await last.close();
