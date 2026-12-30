import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
/** the key for the mouth, as in src/core/input.ts, and the one for sneaking */
export const MOUTH = 'f',
  SNEAK = 'c';
export const URL_ = process.env.URL ?? 'http://localhost:5173/';
/** more for the address, for every tool that opens the game: MORE='&coloured' node tools/ring.mjs */ export const MORE = process.env.MORE ?? '';
export async function open({ w = 1920, h = 1080, query = '', url = URL_, steady = false, strict = false, /* the title scene or the menu first, as a player gets them; else straight into the game */ title = false } = {}) {
  const browser = await chromium.launch({
    channel: 'chrome',
    /* HEADLESS=1: no window, for when the screen is locked or asleep; macOS draws none then and the game would stand still */ headless: !!process.env.HEADLESS,
    args: [
      '--window-size=1960,1240',
      `--window-position=${(process.pid % 8) * 60},${(process.pid % 5) * 40}`,
      /* macOS pauses pages it thinks are covered by another window */ '--disable-features=MacWebContentsOcclusion,CalculateNativeWinOcclusion',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--js-flags=--expose-gc',
      '--enable-precise-memory-info',
    ],
  });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }),
    errors = [];
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) errors.push(m.type() + ': ' + m.text().slice(0, 1500));
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  /* whoever plays with a real gamepad meanwhile does not play in here too */ await page.addInitScript(() => (navigator.getGamepads = () => []));
  /* as with a browser that plays nothing before it has seen a hand. A tool's own questions to the page count as one, so it could not tell */ if (strict)
    await page.addInitScript(() => (HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('', 'NotAllowedError'))));
  /* the first pictures, before a tool takes over, come at exactly 60 a second and stop after the fourth: the same start every time */ if (
    steady
  )
    await page.addInitScript(() => {
      const raf = window.requestAnimationFrame.bind(window);
      let n = 0;
      /* only the game's own loop, not whoever else waits for a picture */ window.requestAnimationFrame = (f) =>
        f.name !== 'loop' ? raf(f) : n < 4 ? raf(() => f(1000 + (n++ * 1000) / 60)) : 0;
    });
  /* the bots think in directions on the screen */ if (!/steer=/.test(query))
    query += (query.includes('?') ? '&' : '?') + 'steer=screen';
  if (!title) query += '&play';
  await page.goto(url + query + MORE);
  await page
    .waitForFunction((n) => window.dbg?.game.frames > n, steady ? 3 : 2, { timeout: 20000 })
    .catch(() => errors.push('never started'));
  return { browser, page, errors };
}
export async function sheet(browser, cells, cols, out, width) {
  mkdirSync('captures', { recursive: true });
  const p = await browser.newPage({ viewport: { width, height: 400 }, deviceScaleFactor: 1 });
  await p.setContent(
    `<body style="margin:0;background:#333;font:13px sans-serif;color:#fff"><div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px;padding:4px">${cells.map((c) => `<figure style="margin:0"><img style="width:100%;display:block" src="data:image/png;base64,${c.png.toString('base64')}"><figcaption>${c.label}</figcaption></figure>`).join('')}</div></body>`,
  );
  await p.waitForFunction(() => [...document.images].every((i) => i.complete));
  await p.screenshot({ path: out, fullPage: true });
  await p.close();
  console.log('wrote', out);
}
export { readFileSync, writeFileSync, mkdirSync };
