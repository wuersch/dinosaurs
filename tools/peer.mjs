// The look at the page's end, with real keys, as a strip and as a film: he runs at it in the west, south and east. usage: peer [out]
// Prints when it begins and ends, and how fast he is off again when the player turns away in the middle of it.
import { open, writeFileSync } from './lib.mjs';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] ?? 'captures/peer';
mkdirSync(out, { recursive: true });
const { browser, page, errors } = await open({ query: '?skip&peer&coloured', w: 960, h: 540 });
await page.mouse.move(480, 270);
/* the tools steer by the screen; here he goes where he faces, as in the game */ await page.keyboard.press('v');
const at = await page.evaluate(async () => {
  const K = await import('/src/world/lines.ts'), T = await import('/src/world/terrain.ts'), O = await import('/src/world/outer.ts');
  dbg.story.noSave(); dbg.story.mute?.(); dbg.setTime(10);
  return Object.fromEntries(Object.entries({ west: 4, south: 7, east: 15 }).map(([n, i]) => {
    const a = K.OUTER.line[i], b = K.OUTER.line[i + 1], x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, o = T.edgeOut(x, z);
    let d = 0; while (O.pageEnd(x - Math.sin(o) * d, z - Math.cos(o) * d) < 5) d += 0.1;
    return [n, [x - Math.sin(o) * d, z - Math.cos(o) * d, o]];
  }));
});
const see = () => page.evaluate(() => { const h = dbg.game.hero; return { t: +dbg.game.time.toFixed(2), x: h.pos.x, z: h.pos.z, v: Math.hypot(h.vel.x, h.vel.z), peer: h.peerT, yaw: h.yaw }; });
for (const [n, p] of Object.entries(at)) {
  await page.evaluate((p) => dbg.teleport(...p), p);
  await page.waitForTimeout(500);
  await page.keyboard.down('w');
  let t0 = null, end = null;
  const shots = [];
  for (let i = 0; i < 90 && end === null; i++) {
    const s = await see();
    if (s.peer >= 0 && t0 === null) t0 = s.t;
    if (t0 !== null && s.peer < 0) end = s.t;
    if (t0 !== null || i % 3 === 0) { const f = `${out}/${n}_${String(shots.length).padStart(2, '0')}.jpg`; await page.screenshot({ path: f, type: 'jpeg', quality: 80 }); shots.push(+(s.t - (t0 ?? s.t)).toFixed(2)); }
    await page.waitForTimeout(40);
  }
  await page.keyboard.up('w');
  /* again, and this time he turns away in the middle */ await page.evaluate((p) => dbg.teleport(...p), p);
  await page.waitForTimeout(700);
  await page.keyboard.down('w');
  for (let i = 0; i < 200 && (await see()).peer < 0.6; i++) await page.waitForTimeout(20);
  const a = await see();
  await page.keyboard.down('a');
  let off = null, turn = null;
  for (let i = 0; i < 100 && (off === null || turn === null); i++) { const s = await see(); if (s.peer < 0 && off === null) off = s.t - a.t; if (Math.abs(((s.yaw - a.yaw + 9.42) % 6.28) - 3.14) > 0.1 && turn === null) turn = s.t - a.t; await page.waitForTimeout(10); }
  await page.keyboard.up('a'); await page.keyboard.up('w');
  console.log(n.padEnd(6), t0 === null ? 'NEVER' : `lasts ${(end - t0).toFixed(1)} s`, `| turned away in the middle: broken off after ${off?.toFixed(2)} s, he turns after ${turn?.toFixed(2)} s | pictures ${shots.length}: ${shots.join(' ')}`);
}
console.log('console errors', errors.length, errors.slice(0, 2).join('\n'));
await browser.close();
