// iPad with a keyboard: the neck by finger, everything else by keys. usage: touch
import { chromium } from 'playwright-core';
import { URL_, MOUTH } from './lib.mjs';
const br = await chromium.launch({
    channel: 'chrome',
    headless: false,
    args: ['--disable-features=MacWebContentsOcclusion', '--disable-backgrounding-occluded-windows'],
  }),
  cx = await br.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, hasTouch: true }),
  page = await cx.newPage(),
  errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await page.goto(URL_ + '?new&skip&steer=screen');
await page.waitForFunction(() => window.dbg?.game.frames > 5);
const cdp = await cx.newCDPSession(page),
  T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }),
  S = () =>
    page.evaluate(() => {
      const r = dbg.report(),
        s = dbg.story;
      return {
        x: +r.x.toFixed(2),
        z: +r.z.toFixed(2),
        neckY: +r.neckY.toFixed(2),
        neckX: +dbg.game.hero.neckX.toFixed(2),
        carry: s.report().carry,
        ate: s.S.jungle.ate,
        scroll: scrollY,
        zoom: visualViewport.scale,
      };
    });
let bad = 0;
const check = (n, ok, v) => {
  if (!ok) bad++;
  console.log(ok ? 'ok  ' : 'FAIL', n, JSON.stringify(v));
};
const drag = async (dx, dy) => {
  await T('touchStart', 700, 450);
  for (let i = 1; i <= 10; i++) {
    await T('touchMove', 700 + (dx * i) / 10, 450 + (dy * i) / 10);
    await page.waitForTimeout(25);
  }
  await page.waitForTimeout(700);
};
const a = await S();
await drag(0, -330);
const up = await S();
await T('touchEnd');
check('finger up lifts the neck', up.neckY > 0.5, up);
await drag(0, 330);
const dn = await S();
await T('touchEnd');
check('finger down lowers it', dn.neckY < -0.3, dn);
await drag(330, 0);
const sd = await S();
await T('touchEnd');
check('finger sideways turns it', Math.abs(sd.neckX) > 0.4, sd);
check(
  'touch neither walks, bites, scrolls nor zooms',
  Math.hypot(sd.x - a.x, sd.z - a.z) < 0.3 && !sd.carry && sd.scroll === 0 && sd.zoom === 1,
  sd,
);
await drag(0, -200);
await page.keyboard.down('d');
await page.waitForTimeout(900);
const mv = await S();
await page.keyboard.up('d');
await T('touchEnd');
check('keys walk while a finger steers', Math.hypot(mv.x - a.x, mv.z - a.z) > 0.8 && mv.neckY > 0.2, mv);
await page.evaluate(() => {
  const l = dbg.story.loot.find((q) => q.spot.id === 'fruit');
  dbg.teleport(l.p.x + 1.4, l.p.z + 0.9, 0);
});
await drag(0, -340);
await page.keyboard.press(MOUTH, { delay: 90 });
await page.waitForTimeout(1200);
const g = await S();
check('F takes the fruit with the neck held up by touch', g.carry === 'fruit', g);
await page.keyboard.down(MOUTH);
await page.waitForTimeout(1100);
await page.keyboard.up(MOUTH);
await T('touchEnd');
const e = await S();
check('holding F eats it', e.ate, e);
await page.screenshot({ path: 'captures/tmp/touch.png' });
console.log(bad ? `${bad} failed` : 'all touch checks pass', '| console errors', errs.length, errs.join('\n'));
await br.close();
