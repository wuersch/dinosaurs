// Steering from his point of view, with real keys: W goes where he faces, A and D turn him to his own left and right, S backs up, V switches to directions on the screen and back. usage: steer
import { open } from './lib.mjs';
const { browser, page, errors } = await open({ query: '?skip&new&steer=own', w: 960, h: 540 }),
  k = page.keyboard;
let bad = 0;
const S = () =>
    page.evaluate(() => {
      const h = dbg.game.hero;
      return { x: h.pos.x, z: h.pos.z, yaw: h.yaw, halted: h.halted };
    }),
  check = (n, ok, v) => {
    if (!ok) bad++;
    console.log(ok ? 'ok  ' : 'FAIL', n, JSON.stringify(v));
  },
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const hold = async (keys, ms, yaw = 0) => {
  await page.evaluate((y) => dbg.teleport(0, 0.5, y), yaw);
  await page.waitForTimeout(250);
  const a = await S();
  for (const x of keys) await k.down(x);
  await page.waitForTimeout(ms);
  const b = await S();
  for (const x of keys) await k.up(x);
  await page.waitForTimeout(200);
  const dx = b.x - a.x,
    dz = b.z - a.z;
  return {
    ahead: +(dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw)).toFixed(2),
    side: +(dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw)).toFixed(2),
    turn: +wrap(b.yaw - a.yaw).toFixed(2),
  };
};
for (const yaw of [0, 1.57, 3.1, -1.57]) {
  const r = await hold(['w'], 900, yaw);
  check(`W walks ahead, facing ${yaw}`, r.ahead > 0.8 && Math.abs(r.turn) < 0.5, r);
}
let r = await hold(['d'], 700);
check('D turns him to his right, on the spot', r.turn < -0.5 && Math.hypot(r.ahead, r.side) < 0.4, r);
r = await hold(['a'], 700);
check('A turns him to his left', r.turn > 0.5, r);
r = await hold(['w', 'a'], 900);
check('W and A walk a curve', r.turn > 0.5 && r.ahead > 0.4, r);
r = await hold(['s'], 1300);
check('S backs up without turning', r.ahead < -0.4 && Math.abs(r.turn) < 0.2, r);
r = await hold(['s', 'd'], 900);
check('S and D back up in a curve', r.ahead < -0.2 && r.turn < -0.4, r);
r = await hold(['w', 'Shift'], 1200, 1.57);
check('Shift runs', r.ahead > 2, r);
await k.press('v');
r = await hold(['d'], 1300);
check('after V, D walks to the right of the screen', r.turn > 0.8 && r.side > 0.5, r);
await k.press('v');
r = await hold(['w'], 900, 1.57);
check('V again: W walks ahead', r.ahead > 0.8, r);
console.log(bad ? `${bad} failed` : 'steering is right', '| console errors', errors.length, errors.join('\n').slice(0, 800));
await browser.close();
process.exit(bad ? 1 : 0);
