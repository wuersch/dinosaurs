// Contact sheet of every camera bookmark. usage: shots [tag] [--only=a,b]
import { open, sheet, mkdirSync, writeFileSync } from './lib.mjs';
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1],
  tag = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'latest',
  dir = `captures/${tag}`;
mkdirSync(dir, { recursive: true });
const { browser, page, errors } = await open();
const names = arg('only')?.split(',') ?? (await page.evaluate(() => dbg.bookmarks)),
  cells = [];
for (const n of names) {
  await page.evaluate(
    ([n]) => {
      dbg.jump(n);
    },
    [n],
  );
  await page.waitForTimeout(60);
  await page.evaluate(() => dbg.game.render());
  const png = await page.screenshot({ path: `${dir}/${n}.png` });
  cells.push({ png, label: n });
}
await sheet(browser, cells, 2, `${dir}/sheet.png`, 1900);
console.log('console errors:', errors.length, errors.join('\n'));
await browser.close();
