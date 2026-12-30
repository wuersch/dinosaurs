// The moments one can only hear at certain points of the story, each opened on its spot: the armoured one who makes room, the trunk that breaks, the totem that only cracks, the click of the menu, the children's laugh, the fisherman's splash, picking up and putting down, his snoring to the end of the pictures. One game window, about a minute. usage: cues [name]
process.env.HEADLESS ??= '1';
const { open } = await import('./lib.mjs');
const only = process.argv[2];
let bad = 0;
const ok = (good, text) => {
  if (!good) bad++;
  console.log(good ? 'ok  ' : 'BAD ', text);
};
const { browser, page, errors } = await open({ w: 960, h: 540, query: '?new&skip&try=friend' });
const at = async (name, more = '') => {
    await page.goto(new URL(`/?new&skip&steer=screen&play&try=${name}${more}`, page.url()).href);
    await page.waitForFunction(() => window.dbg?.game?.sound && dbg.game.firstFrame, null, { timeout: 20000 });
    await page.evaluate(() => {
      window.seen = [];
      const g = dbg.game;
      for (const k of ['giant.step', 'trunk.break', 'hero.snore', 'item.grab', 'item.place', 'kid.laugh', 'fisher.dunked']) g.bus.on(k, (e) => seen.push({ k, t: g.sound.ctx?.currentTime ?? 0, ...e }));
    });
    /* any key wakes the sound; F would lay him down in his nest */ await page.keyboard.press('KeyP');
    await page.waitForFunction(() => dbg.game.sound.bank.size > 15, null, { timeout: 8000 });
    await page.evaluate(() => (seen.length = 0, (window.from = dbg.game.sound.log.length)));
  },
  got = () => page.evaluate(() => ({ seen, log: dbg.game.sound.log.slice(window.from), t: dbg.game.sound.ctx.currentTime })),
  /** every event has its sound, at once */ fits = (r, event, name) => {
    const e = r.seen.filter((q) => q.k === event),
      s = r.log.filter((q) => q.name.startsWith(name) && q.why === event);
    return { e, s, all: e.length > 0 && Math.abs(e.length - s.length) <= 1 && s.every((q) => e.some((p) => Math.abs(p.t - q.t) < 0.03)) };
  };
if (!only || only === 'giant') {
  await at('giant');
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(3000);
  await page.keyboard.up('KeyD');
  await page.waitForTimeout(6000);
  const r = fits(await got(), 'giant.step', 'step.stone');
  ok(r.all && r.e.length > 8, `the armoured one: comes down ${r.e.length} times, ${r.s.length} heard, ${Math.max(...r.s.map((q) => q.level)).toFixed(0)} LUFS`);
  await page.screenshot({ path: 'captures/moment_giant.png' });
}
if (!only || only === 'stump') {
  await at('stump', '&crack=867699');
  await page.waitForFunction(() => seen.some((e) => e.k === 'trunk.break'), null, { timeout: 20000 }).catch(() => {});
  const fall = await page.evaluate(async () => {
    const c = dbg.game.session.regions.find((r) => r.fall),
      t = performance.now();
    while (c.jungle.felled && c.fall.v >= 0 && performance.now() - t < 5000) await new Promise(requestAnimationFrame);
    return (performance.now() - t) / 1000;
  });
  const r = fits(await got(), 'trunk.break', 'try.crack');
  ok(r.all, `the stump: ${r.e.length} break, ${r.s.length} heard, it lies after ${fall.toFixed(1)} s`);
  await page.screenshot({ path: 'captures/moment_stump.png' });
}
if (!only || only === 'totem') {
  /* the ram itself is played by slice.mjs: here it is about what is heard */ await at('friend', '&crack=867699');
  const [whole, cracks] = await page.evaluate(async () => {
    const s = dbg.game.sound,
      h = s.ear,
      out = [];
    for (const falls of [true, false]) {
      dbg.game.bus.emit('trunk.break', { x: h.x, z: h.z, falls });
      await new Promise((f) => setTimeout(f, 300));
      const v = s.voices.find((q) => q.src.buffer.duration > 7);
      out.push(v ? v.end - s.ctx.currentTime + 0.3 : 0);
      await new Promise((f) => setTimeout(f, 3000));
    }
    return out;
  });
  ok(whole > 2 && cracks > 0.4 && cracks < 0.8, `a trunk that falls is heard for ${whole.toFixed(1)} s, the totem cracks for ${cracks.toFixed(1)} s`);
}
if (!only || only === 'click') {
  await at('friend');
  for (const [key, wait] of [['Escape', 900], ['ArrowDown', 200], ['ArrowUp', 200], ['Enter', 900]]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(wait);
  }
  const s = (await got()).log.filter((q) => q.name === 'try.click');
  ok(s.length === 1, `the menu: opened, down, up, Continue: ${s.length} click, ${s[0]?.level.toFixed(0)} LUFS`);
  /* the very first touch is a click on Start */ await page.goto(new URL('/', page.url()).href);
  await page.waitForFunction(() => window.dbg?.game?.session.front.menu.open, null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  await page.locator('nav button').first().click();
  await page.waitForTimeout(900);
  ok((await page.evaluate(() => dbg.game.sound.log.filter((q) => q.name === 'try.click').length)) === 1, 'and Start is heard, though nothing was touched before it');
}
if (!only || only === 'pick') {
  await at('pick');
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('KeyF', { delay: 120 });
    await page.waitForTimeout(1600);
  }
  const r = await got(),
    up = fits(r, 'item.grab', 'try.grab'),
    down = fits(r, 'item.place', 'try.place');
  ok(up.all && down.all, `picking up ${up.e.length}, heard ${up.s.length}; putting down ${down.e.length}, heard ${down.s.length}`);
}
if (!only || only === 'kids') {
  await at('kids');
  await page.waitForTimeout(12000);
  const r = await got(),
    e = r.seen.filter((q) => q.k === 'kid.laugh'),
    s = r.log.filter((q) => q.name === 'laugh');
  ok(e.length > 3 && s.length === 1, `the children: ${e.length} hops in 12 s, ${s.length} laugh, ${s[0]?.level.toFixed(0)} LUFS`);
  await page.evaluate(() => {
    const c = dbg.game.session.regions.find((r) => r.kids);
    c.S.poses = 2;
    window.from = dbg.game.sound.log.length;
  });
  await page.waitForTimeout(5000);
  ok((await got()).log.filter((q) => q.name === 'laugh').length >= 1, 'and one laughs as it runs past him to its mat');
}
if (!only || only === 'fisher') {
  await at('fisher');
  await page.keyboard.down('KeyG');
  await page.waitForTimeout(1500);
  /* the raft is put over his head: here it is about the sound, the way there is played by swamp.mjs */ await page.evaluate(() => {
    const s = dbg.game.session.regions.find((r) => r.name === 'swamp'),
      f = Object.values(s).find((q) => q && typeof q.shove === 'function');
    window.over = setInterval(() => !seen.some((e) => e.k === 'fisher.dunked') && ((f.x = dbg.game.hero.headPos.x), (f.z = dbg.game.hero.headPos.z)), 10);
  });
  await page.keyboard.up('KeyG');
  await page.keyboard.down('KeyT');
  await page.waitForTimeout(2500);
  await page.keyboard.up('KeyT');
  const r = fits(await got(), 'fisher.dunked', 'splash');
  ok(r.all, `the fisherman: in the water ${r.e.length} times, ${r.s.length} heard, ${r.s[0]?.level.toFixed(0)} LUFS`);
  await page.screenshot({ path: 'captures/moment_fisher.png' });
}
if (!only || only === 'pad') {
  /* a gamepad that is not there, and a browser that has seen a hand: whether it takes a real button for one only a real gamepad can show */ const p = await browser.newPage();
  await p.addInitScript(() => {
    window.pad_ = { id: 'test', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => [window.pad_];
    HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('', 'NotAllowedError'));
    window.hand = false;
    Object.defineProperty(navigator, 'userActivation', { get: () => ({ hasBeenActive: window.hand }) });
  });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(new URL('/?new&skip&play', page.url()).href);
  await p.waitForFunction(() => window.dbg?.game.frames > 2, null, { timeout: 20000 });
  const state = () => p.evaluate(() => dbg.game.sound.ctx?.state ?? 'none'),
    press = async (hand) => {
      await p.evaluate((hand) => ((window.hand = hand), (pad_.buttons[1].pressed = true)), hand);
      await p.waitForTimeout(120);
      await p.evaluate(() => (pad_.buttons[1].pressed = false));
      await p.waitForTimeout(500);
      return state();
    };
  const before = await state(),
    refused = await press(false),
    woken = await press(true);
  ok(before === 'none' && refused === 'none' && woken !== 'none', `gamepad: untouched ${before}, a button the browser does not take ${refused}, one it takes ${woken}`);
  await p.close();
}
if (!only || only === 'end') {
  await at('end');
  const start = Date.now();
  await page.waitForFunction(() => dbg.game.session.front.resting, null, { timeout: 70000 });
  const r = await got(),
    q = fits(r, 'hero.snore', 'snore'),
    last = q.s.at(-1).t;
  ok(q.all && q.s.length > 5 && r.t - last < 7, `the end: ${q.s.length} snores in ${((Date.now() - start) / 1000).toFixed(0)} s, every ${((last - q.s[0].t) / (q.s.length - 1)).toFixed(1)} s, the last ${(r.t - last).toFixed(1)} s before the page Credits`);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'captures/moment_credits.png' });
}
ok(!errors.length, `no errors ${errors.join('; ')}`);
await browser.close();
console.log(bad ? `${bad} BAD` : 'all good');
process.exit(bad ? 1 : 0);
