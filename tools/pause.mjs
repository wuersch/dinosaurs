// The menu in the middle of the game, with real keys: in the camp, in a chase, while he is being thrown out, in deep water. While it is open nothing may move; a setting changed there holds; then the game goes on where it was. After that the page is loaded again and Continue has to bring him to a place where he can walk on. Exits with 1 if not. usage: pause [--only=camp|chase|out|water]; one part takes about 20 s, two may run side by side
import { player } from './bot.mjs';
import { CAMP, NODE, SWAMP } from '../src/world/lines.ts';
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7),
  part = (n) => !ONLY || ONLY === n,
  b = await player('?new&skip&rate=2', { w: 1000, h: 640 }),
  { page, see } = b,
  C = (x, z) => [CAMP.x + x, CAMP.z + z];
/** the address without what the tools add, with the steering as it was */ const at = ({ play }) => {
  const u = new URL(page.url());
  for (const k of ['new', 'skip', 'play']) u.searchParams.delete(k);
  if (play) u.searchParams.set('play', '1');
  return u.href;
};
let bad = 0;
const ok = (what, good, saw) => {
  if (!good) bad++;
  console.log(`${good ? 'ok  ' : 'FAIL'} ${what}${good ? '' : '  ' + JSON.stringify(saw)}`);
};
/** everything that lives, as it is this moment */ const world = () =>
  page.evaluate(() => {
    const g = dbg.game,
      s = g.session,
      R = Object.fromEntries(s.regions.map((r) => [r.name, r.report()]));
    return JSON.stringify([g.time, g.clock, g.hero.pos.toArray(), g.hero.yaw, g.hero.vel.toArray(), s.S.seconds, s.S.jungle, s.S.swamp, s.S.caves, s.carry?.spot.id, s.chased, s.loot.map((l) => [l.at, l.p.toArray()]), dbg.story.men.map((m) => [m.mode, m.t, m.sus, m.w.x, m.w.z]), R]);
  });
const begin = async (hero, q = {}) => {
  await page.evaluate(
    ([hero, q]) => {
      const S = JSON.parse(JSON.stringify(dbg.story.S));
      dbg.story.noSave();
      localStorage.setItem('sauropod.save', JSON.stringify({ ...S, hero, clock: q.clock ?? 10, learn: ['move', 'neck', 'act', 'eat', 'sneak', 'run'], jungle: { ...S.jungle, ate: true, turned: true, frog: true, ...q.jungle } }));
    },
    [hero, q],
  );
  await page.goto(at({ play: true }));
  await page.waitForFunction(() => globalThis.dbg?.game?.frames > 10, null, { timeout: 20000 });
};
const menu = async (where) => {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => dbg.game.session.paused, null, { timeout: 3000 }).catch(() => {});
  const w0 = await world();
  await b.wait(1200);
  /* keys that would do something in the game */ for (const k of ['w', 'f', 'c']) await page.keyboard.down(k);
  await b.wait(400);
  for (const k of ['w', 'f', 'c']) await page.keyboard.up(k);
  const open = await page.evaluate(() => dbg.game.session.front.menu.open);
  /* F is the mouth, and must not press Continue */ ok(`${where}: the menu is open and stays open`, open);
  ok(`${where}: nothing moves behind it`, w0 === (await world()), 'differs');
  const was = await page.evaluate(() => JSON.parse(localStorage.getItem('sauropod.settings') ?? '{"aa":2}').aa);
  await page.locator('nav button[aria-label="Settings"]').click();
  await b.wait(500);
  await page.locator(`nav button[aria-label="${was === 4 ? '2x' : '4x'}"]`).click();
  await b.wait(500);
  await page.keyboard.press('Escape');
  await b.wait(400);
  ok(`${where}: nor after a page of the menu`, w0 === (await world()), 'differs');
  return { w0, aa: was === 4 ? 2 : 4 };
};
const on = async (where) => {
  const t = (await see()).t;
  await page.keyboard.press('Escape');
  await b.wait(400);
  ok(`${where}: Esc, and it goes on`, (await see()).t > t && !(await page.evaluate(() => dbg.game.session.paused)));
};
const again = async (where, aa) => {
  await page.keyboard.press('Escape');
  await b.wait(400);
  await page.goto(at({}));
  await page.waitForFunction(() => globalThis.dbg?.game?.frames > 2, null, { timeout: 20000 });
  await page.waitForSelector('#loading', { state: 'detached' });
  await page.waitForSelector('nav button');
  ok(`${where}, loaded again: Continue is the first entry`, (await page.locator('nav button').first().getAttribute('aria-label')) === 'Continue');
  ok(`${where}, loaded again: the setting is kept`, (await page.evaluate(() => dbg.game.pipe.samples)) === aa);
  await page.keyboard.press('Enter');
  await b.wait(1500);
  const p = await see();
  let best = 0;
  for (const a of [0, 1.57, 3.14, 4.71]) {
    const q = await see();
    await b.goto(q.x + Math.sin(a) * 6, q.z + Math.cos(a) * 6, { near: 1, max: 5, until: (s) => Math.hypot(s.x - q.x, s.z - q.z) > 3.5 });
    const e = await see();
    best = Math.max(best, Math.hypot(e.x - q.x, e.z - q.z));
  }
  ok(`${where}, loaded again: he walks on, ${best.toFixed(1)} m from ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`, best > 3, best);
};
const hunted = async () => {
  /* a save in the camp wakes outside it, that is a rule: so he walks in */ await begin([...C(11.6, 15.4), 3.6]);
  await b.neck(0, 0.6);
  await b.goto(...C(6.5, 7.5), { near: 0.8, max: 6, until: (s) => s.s.men.some((m) => ['alarm', 'chase'].includes(m.mode)) });
  /* he shows himself until somebody comes */ await b.neck(0, 0.9);
  await page.waitForFunction(() => dbg.story.men.some((m) => ['chase', 'lunge'].includes(m.mode)), null, { timeout: 25000 });
};
if (part('camp')) {
  await begin([...C(10.6, 13.6), 3.6]);
  await b.goto(...C(8.2, 9.6), { near: 0.8, max: 5 });
  const m = await menu('in the camp');
  await on('in the camp');
  await again('in the camp', m.aa);
}
if (part('chase')) {
  await hunted();
  const m = await menu('in a chase');
  await on('in a chase');
  await again('in a chase', m.aa);
}
if (part('out')) {
  await hunted();
  await page.waitForFunction(() => dbg.game.session.busy, null, { timeout: 30000 }).catch(() => {});
  const m = await menu('while he is thrown out');
  await on('while he is thrown out');
  await again('while he is thrown out', m.aa);
}
if (part('water')) {
  await begin([SWAMP.x, SWAMP.z, 1.5]);
  await b.neck(0, -1);
  await b.wait(1500);
  const m = await menu('in deep water');
  await on('in deep water');
  await again('in deep water', m.aa);
}
console.log(bad ? `${bad} FAILED` : 'all good', '| console errors', b.errors.length, b.errors.slice(0, 3).join('\n'));
await b.browser.close();
process.exit(bad ? 1 : 0);
