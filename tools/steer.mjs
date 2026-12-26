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
/* the menu, sneaking, and the camera by hand */
const G = () =>
  page.evaluate(() => {
    const g = dbg.game;
    return {
      menu: g.session.paused,
      sneak: g.input.sneaking,
      neckY: +g.hero.neckY.toFixed(2),
      neckX: +g.hero.neckX.toFixed(2),
      yaw: +g.rig.yaw.toFixed(2),
    };
  });
for (const key of ['Space', 'Escape']) {
  await k.press(key);
  await page.waitForTimeout(120);
  const a = await G();
  await k.press(key);
  await page.waitForTimeout(120);
  const b = await G();
  check(`${key} opens the menu and closes it`, a.menu && !b.menu, [a.menu, b.menu]);
}
await k.down('Space');
await page.waitForTimeout(700);
let g = await G();
await k.up('Space');
check('held down, Space opens it once and does not sneak', g.menu && !g.sneak, g);
await k.press('Space');
for (const [key, want] of [
  ['Control', false],
  ['c', true],
]) {
  await k.down(key);
  await page.waitForTimeout(150);
  g = await G();
  await k.up(key);
  check(`${key} ${want ? 'sneaks' : 'does nothing'}`, g.sneak === want, g);
}
await page.mouse.move(480, 90, { steps: 5 });
await page.waitForTimeout(900);
const n0 = await G();
await page.mouse.down({ button: 'right' });
await page.mouse.move(610, 300, { steps: 12 });
await page.waitForTimeout(500);
const n1 = await G();
check(
  'dragging right turns the camera and leaves the neck alone',
  Math.abs(n1.yaw - n0.yaw) > 0.3 && Math.abs(n1.neckY - n0.neckY) < 0.06 && Math.abs(n1.neckX - n0.neckX) < 0.06,
  [n0, n1],
);
await page.mouse.up({ button: 'right' });
await page.mouse.move(612, 302);
await page.waitForTimeout(700);
const n2 = await G();
check(
  'nor does it jump when the button is let go',
  Math.abs(n2.neckY - n1.neckY) < 0.08 && Math.abs(n2.neckX - n1.neckX) < 0.08,
  n2,
);
await page.mouse.move(612, 535, { steps: 8 });
await page.waitForTimeout(900);
g = await G();
check('and the whole way down is still there', g.neckY < -0.8, g);
await page.mouse.down({ button: 'right' });
await page.evaluate(() => dispatchEvent(new Event('blur')));
await page.mouse.up({ button: 'right' });
await page.mouse.move(480, 60, { steps: 8 });
await page.waitForTimeout(900);
g = await G();
check('after losing the window the pointer is the neck again', g.neckY > 0.6, g);
console.log(bad ? `${bad} failed` : 'steering is right', '| console errors', errors.length, errors.join('\n').slice(0, 800));
await browser.close();
process.exit(bad ? 1 : 0);
