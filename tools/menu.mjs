// The menu and its pages with real keys and a real mouse: ways in and back, settings that hold at once and are kept, old saves with the easy game on, a world that is untouched after Credits, and the way from the end of the game through Credits to the menu and on. About a minute, no window. usage: menu [--only=title|game|end]
import { open, readFileSync } from './lib.mjs';
process.env.HEADLESS ??= '1';
let bad = 0;
const check = (what, ok, saw) => {
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : '  ' + JSON.stringify(saw)}`);
  },
  errs = [];
const start = async (query, title, before) => {
  const o = await open({ w: 1280, h: 720, query: `${query}&steer=own`, title });
  if (before) {
    await o.page.evaluate(before[0], before[1]);
    await o.page.goto(o.page.url().replace(/[?&]new(=title)?/, ''));
    await o.page.waitForFunction(() => window.dbg?.game.frames > 2);
  }
  await o.page.waitForSelector('#loading', { state: 'detached' });
  errs.push(o.errors);
  const { page } = o,
    k = async (...keys) => {
      for (const q of keys) await page.keyboard.press(q);
      await page.waitForTimeout(700);
    },
    names = () => page.evaluate(() => (dbg.game.session.front.menu.open ? [...document.querySelectorAll('nav [aria-label]')].map((e) => e.getAttribute('aria-label')) : [])),
    at = () => page.evaluate(() => dbg.game.session.front.menu.selected),
    now = () => page.evaluate(() => ({ aa: dbg.game.pipe.g.samples, hints: dbg.game.session.hints, pointers: dbg.game.session.page.pointers, kept: localStorage.getItem('sauropod.settings'), easy: localStorage.getItem('sauropod.easy') })),
    click = async (label) => {
      await page.locator(`nav button[aria-label="${label}"]`).click();
      await page.waitForTimeout(700);
    };
  return { ...o, k, names, at, now, click };
};
const title = async () => {
  const { browser, page, k, names, at, now, click } = await start('?new=title', true);
  check('nothing in the title menu is grey', !(await page.locator('nav [aria-disabled], nav .soon').count()));
  for (const [n, word] of [
    ['controls', 'Controls'],
    ['settings', 'Settings'],
    ['credits', 'Credits'],
  ]) {
    await click(word);
    const on = await names();
    check(`${word}: the mouse opens it, with a way back`, on.includes('Back') && !on.includes('Start'), on);
    await k('Escape');
    check(`${word}: Esc goes back, to its own entry`, (await names()).includes('Start') && (await at()) === n, await at());
    await k('Enter');
    check(`${word}: Enter opens it`, !(await names()).includes('Start'));
    await click('Back');
    check(`${word}: Back by mouse`, (await at()) === n, await at());
  }
  await click('Controls');
  const missing = await page.evaluate(async () => {
    const { KEYS } = await import('/src/core/input.ts'),
      said = [...document.querySelectorAll('nav [aria-label]')].map((e) => e.getAttribute('aria-label')),
      map = await navigator.keyboard?.getLayoutMap?.();
    return Object.entries(KEYS).flatMap(([what, codes]) =>
      codes.filter((c) => {
        if (/^Arrow/.test(c)) return !said.some((s) => /arrow keys/.test(s));
        const w = { Escape: 'Esc', ShiftLeft: 'Shift', ShiftRight: 'Shift' }[c] ?? (/^Key/.test(c) ? (map?.get(c)?.toUpperCase() ?? c.slice(3)) : c);
        return !said.some((s) => s.split(/[:,]? /).some((q) => q.replace(/[:,]/, '') === w));
      }).map((c) => `${what} ${c}`),
    );
  });
  check('Controls names every key the game reads', !missing.length, missing);
  const a = await names();
  await k('v');
  const b = await names();
  check('V there: the page says how he is steered now', a.join() !== b.join(), b);
  await k('v', 'Escape');
  await click('Settings');
  const s0 = await now();
  check('a new player: 2x, hints hidden', s0.aa === 2 && !s0.hints && !s0.kept, s0);
  await click('4x');
  await click('Show');
  let s = await now();
  check('by mouse: 4x and hints hold at once', s.aa === 4 && s.hints && s.pointers, s);
  await k('ArrowLeft');
  await k('ArrowRight');
  s = await now();
  check('by keys, left and right', !s.hints && s.aa === 4, s);
  await k('ArrowLeft', 'Escape', 'ArrowUp', 'ArrowUp', 'Enter');
  await page.waitForTimeout(4800);
  check('Start still starts, hints shown', !(await page.evaluate(() => dbg.game.session.front.title)) && (await now()).hints);
  await k('Escape');
  await click('Start over');
  await Promise.all([page.waitForNavigation(), page.locator('nav button[aria-label="Start over"]').click()]);
  await page.waitForFunction(() => window.dbg?.game.frames > 2);
  await page.waitForSelector('#loading', { state: 'detached' });
  s = await now();
  check('after Start over the settings are the same', s.aa === 4 && s.hints && (await names()).includes('Start'), s);
  await browser.close();
};
const game = async () => {
  /* an old save, with the easy game on as H stored it */ const { browser, page, k, names, now, click, at } = await start('?new', true, [
    (s) => {
      dbg.story.noSave();
      localStorage.setItem('sauropod.save', s);
      localStorage.setItem('sauropod.easy', '1');
    },
    readFileSync('tools/old-save.json', 'utf8'),
  ]);
  let s = await now();
  check('old save with the easy game: hints are shown', s.hints && (await names()).includes('Continue'), s);
  await click('Settings');
  await click('Hide');
  s = await now();
  check('hiding them there holds, and the old key is gone', !s.hints && !s.pointers && !s.easy && JSON.parse(s.kept).hints === false, s);
  await page.reload();
  await page.waitForFunction(() => window.dbg?.game.frames > 2);
  await page.waitForSelector('#loading', { state: 'detached' });
  check('and is still so after a reload', !(await now()).hints && (await names()).includes('Continue'), await now());
  /* a slow machine paints a smaller sheet, and then no two pictures are alike */ await page.evaluate(() => (dbg.story.noSave(), (dbg.game.adapt = () => {})));
  const world = () =>
    page.evaluate(() => {
      const g = dbg.game,
        u = g.pipe.comp.uniforms;
      return JSON.stringify([
        g.hero.pos.toArray(), g.hero.yaw, g.hero.spheres.map((q) => q.toArray()), g.time, g.clock, { ...g.bus.counts }, g.rig.cam.position.toArray(),
        ...['uPaper', 'uInkC', 'uGlaze', 'uDeep'].map((n) => u[n].value.toArray()), u.uGlazeAmt.value, u.uDeepAmt.value, g.pipe.lamps.map((l) => l.toArray()), g.pipe.margin.toArray(), g.pipe.sheet.toArray(), g.pipe.words.toArray().map((q) => +q.toFixed(2)), g.pipe.paperOff.toArray(), g.pipe.paperScale, g.rig.cam.projectionMatrix.elements,
      ]);
    });
  /* the menu stands still when everything has arrived */ const still = () => page.waitForFunction(() => dbg.game.session.front.still, null, { timeout: 8000 });
  await click('Credits');
  await page.waitForTimeout(500);
  await k('Escape');
  await still();
  /* a plant before the lens fades out picture by picture, also behind the menu: until that is over */ await page.evaluate(() => {
    for (let i = 0; i < 150; i++) dbg.game.render();
  });
  /* without the sheet on top: what is drawn there wobbles, as ever */ await page.evaluate(() => (dbg.game.session.page.el.style.opacity = '0'));
  const shot = (n) => page.screenshot({ path: `captures/menu_${n}.png`, clip: { x: 0, y: 0, width: 800, height: 720 } }),
    w0 = await world(),
    p0 = await shot('before');
  await k('Enter');
  check('Credits is open over the game', await page.evaluate(() => !!dbg.game.session.front.portrait));
  await k('w', 'f', ' ');
  check('Space on Back leaves it', (await at()) === 'credits' && !(await page.evaluate(() => dbg.game.session.front.portrait)));
  await still();
  await page.waitForTimeout(400);
  const w1 = await world(),
    p1 = await shot('after');
  check('after Credits the game is as it was, to the pixel', w0 === w1 && p0.equals(p1), [w0 === w1 || [w0, w1], p0.equals(p1)]);
  await k('Enter');
  await k('Escape');
  await k('Escape');
  check('Esc twice from there: the game goes on', !(await page.evaluate(() => dbg.game.session.paused)));
  await k('Escape');
  await click('Controls');
  await k('h');
  check('H does nothing any more', !(await now()).hints);
  await browser.close();
};
const end = async () => {
  const { browser, page, k, names, click } = await start('?new', true, [
    (s) => {
      dbg.story.noSave();
      localStorage.setItem('sauropod.save', s);
    },
    readFileSync('tools/old-save.json', 'utf8'),
  ]);
  const see = () =>
      page.evaluate(() => {
        const { front, paused } = dbg.game.session,
          { high, glide } = dbg.game.rig;
        return { page: !!front.portrait, open: front.menu.open, resting: front.resting, high, glide, paused, fin: dbg.game.session.regions.find((r) => 'fin' in r).fin, clock: dbg.game.clock };
      }),
    shot = (n) => page.screenshot({ path: `captures/end_${n}.png` });
  await click('Continue');
  /* the end from its beginning, with the game's own steps but not in real time, up to the last picture */ await page.evaluate(() => {
    dbg.story.noSave();
    dbg.game.adapt = () => {};
    const j = dbg.game.session.regions.find((r) => 'fin' in r);
    j.fin = 0;
    for (let i = 0; i < 9000 && !dbg.game.session.page.blank | (j.fin < 15); i++) dbg.game.step(1 / 60);
  });
  await page.waitForTimeout(1200);
  await shot('1_picture');
  /* somebody who holds a key down does not skip it */ await page.keyboard.down('f');
  await page.waitForFunction(() => dbg.game.session.front.portrait, null, { timeout: 90000 });
  await page.keyboard.down('f');
  await page.waitForTimeout(1500);
  let s = await see();
  check('after the pictures of the end comes Credits', s.page && s.open && s.resting && s.high === 0 && (await names()).includes('Back'), [s, await names()]);
  await page.keyboard.up('f');
  await shot('2_credits');
  await page.waitForTimeout(2500);
  const w = await see();
  check('it waits, and the night with it', w.page && w.fin === s.fin && w.clock === s.clock, [s, w]);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => dbg.game.rig.high > 0.1, null, { timeout: 15000 });
  s = await see();
  check('Esc: the camera goes up, no menu yet', !s.page && !s.open && s.resting && s.glide === 1, s);
  await shot('3_up');
  await page.waitForFunction(() => dbg.game.session.front.menu.open, null, { timeout: 40000 });
  s = await see();
  check('up there is the menu', s.high === 1 && s.resting && !s.paused && (await names()).includes('Continue'), [s, await names()]);
  await page.waitForTimeout(1500);
  await shot('4_menu');
  await click('Credits');
  await k('Escape');
  check('Credits from there goes back to the menu', (await names()).includes('Continue') && (await see()).high === 1, await see());
  await click('Continue');
  await page.waitForFunction(() => dbg.game.session.regions.find((r) => 'fin' in r).fin < 0 && dbg.game.rig.high === 0, null, { timeout: 60000 });
  s = await see();
  check('Continue: it is morning and the game goes on', !s.resting && !s.paused && !s.open && Math.abs(s.clock - 7.5) < 1, s);
  await browser.close();
};
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
/* two windows at most */ await Promise.all([(!only || only === 'title') && title(), (!only || only === 'game') && game()]);
if (!only || only === 'end') await end();
check('no errors', !errs.flat().length, errs.flat().slice(0, 3));
console.log(bad ? `${bad} FAILED` : 'all good');
process.exit(bad ? 1 : 0);
