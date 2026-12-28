// The menu's pages in pictures, opened with real keys: Controls, Settings and Credits from the title and over a running game. usage: pages <dir under captures> [--at=title,day,night,hall] [--w=1280 --h=720] [--only=controls,settings,credits]
import { open, mkdirSync } from './lib.mjs';
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d,
  dir = `captures/${process.argv[2] ?? 'pages'}`,
  only = arg('only', 'controls,settings,credits').split(','),
  ORDER = { controls: 0, settings: 1, credits: 2 };
process.env.HEADLESS ??= '1';
mkdirSync(dir, { recursive: true });
for (const at of arg('at', 'title,day,night').split(',')) {
  const title = at === 'title',
    { browser, page, errors } = await open({ w: +arg('w', 1280), h: +arg('h', 720), query: title ? '?new=title&steer=own' : '?new&skip&steer=own', title });
  await page.waitForSelector('#loading', { state: 'detached' });
  if (!title) {
    await page.evaluate((at) => {
      dbg.story.noSave();
      dbg.reveal(1);
      dbg.setTime(at === 'night' ? 23.5 : 10);
      dbg.teleport(...(at === 'hall' ? [20, -100.4, 1.2] : [1, -1, 0.8]));
    }, at);
    await page.waitForTimeout(1500);
    await page.keyboard.press('Escape');
  }
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${dir}/${at}_menu.png` });
  const first = title ? 1 : 2;
  for (const n of only) {
    for (let i = 0; i < first + ORDER[n]; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${dir}/${at}_${n}.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(900);
    /* back on the entry that led there: up to the first again */ for (let i = 0; i < first + ORDER[n]; i++) await page.keyboard.press('ArrowUp');
  }
  console.log(at, 'errors', errors.length, errors.slice(0, 3).join('\n'));
  await browser.close();
}
