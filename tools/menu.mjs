// The menu and its pages with real keys and a real mouse: ways in and back, settings that hold at once and are kept, old saves with the easy game on, a world that is untouched after Credits, and the way from the end of the game through Credits to the menu and on. About a minute, no window. usage: menu [--only=title|pad|neck|game|end]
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
/** The neck between mouse and gamepad, in a game where he is up: asleep he holds it as he lies */
const mouseAndPad = async () => {
  const { browser, page } = await start('?new&skip', false);
  await page.evaluate(() => {
    window.pad_ = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    navigator.getGamepads = () => [null, window.pad_];
  });
  /* the mouse lies where it was left, up on the right: it has the neck until the stick is pushed, and again as soon as it moves */
  const neck = async () => {
    await page.waitForTimeout(900);
    return page.evaluate(() => {
      const { neckX, neckY } = dbg.game.input.read(0),
        h = dbg.game.hero;
      return { x: +neckX.toFixed(2), y: +neckY.toFixed(2), hisX: +h.neckX.toFixed(2) };
    });
  };
  await page.mouse.move(640, 360);
  await page.mouse.move(1150, 90, { steps: 4 });
  let g = await neck();
  check('pad: until the pad is used the mouse has the neck', g.x > 0.6 && g.y > 0.6 && g.hisX > 0.5, g);
  await page.evaluate(() => (window.pad_.axes[2] = -1));
  g = await neck();
  check('pad: the right stick takes the neck from the mouse', g.x === -1 && g.y === 0 && g.hisX < -0.8, g);
  await page.evaluate(() => (window.pad_.axes[2] = 0));
  g = await neck();
  check('pad: let go of, the neck goes back to rest and not to the mouse', g.x === 0 && g.y === 0 && Math.abs(g.hisX) < 0.1, g);
  await page.mouse.move(1100, 100, { steps: 4 });
  g = await neck();
  check('pad: a mouse that moves has the neck again', g.x > 0.6 && g.hisX > 0.5, g);
  await browser.close();
};
/** a gamepad that is not there: 17 buttons, 4 axes, in the browser's standard layout. X is 0, circle 1, L1 and R1 4 and 5, L2 and R2 6 and 7, options 9, a click of the left stick 10, the cross 12 to 15 */
const pad = async () => {
  const { browser, page, names, at, now } = await start('?new=title', true),
    down = (i, v) => page.evaluate(([i, v]) => ((window.pad_.buttons[i] = { pressed: v, touched: v, value: +v })), [i, v]),
    tap = async (...l) => {
      for (const i of l) {
        await down(i, true);
        await page.waitForTimeout(90);
        await down(i, false);
        await page.waitForTimeout(90);
      }
      await page.waitForTimeout(650);
    },
    stick = (n, v) => page.evaluate(([n, v]) => ((window.pad_.axes[n] = v)), [n, v]),
    game = () => page.evaluate(() => (({ act, camX, run, sneak }) => ({ act, camX, run, sneak, open: dbg.game.session.front.menu.open, title: dbg.game.session.front.title, paused: dbg.game.session.paused, high: dbg.game.rig.high }))(dbg.game.input.read(0)));
  await page.evaluate(() => {
    window.pad_ = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    navigator.getGamepads = () => [null, window.pad_];
  });
  await tap(13, 13);
  check('pad: the cross goes down two entries', (await at()) === 'settings', await at());
  await tap(0);
  check('pad: X opens the page', (await names()).includes('Antialiasing'), await names());
  await tap(15);
  check('pad: right changes a setting', (await now()).aa === 4, await now());
  await tap(14, 1);
  check('pad: circle goes back, to its own entry', (await at()) === 'settings' && (await now()).aa === 2, await at());
  await stick(1, -1);
  await page.waitForTimeout(200);
  await stick(1, 0);
  await page.waitForTimeout(100);
  check('pad: one push of the stick is one entry', (await at()) === 'controls', await at());
  await stick(1, 1);
  await page.waitForTimeout(720);
  await stick(1, 0);
  const far = await at();
  check('pad: held, it goes on', !['controls', 'settings'].includes(far), far);
  await tap(1);
  check('pad: circle does not leave the title', (await game()).title && (await game()).open);
  for (let i = 0; i < 4 && (await at()) !== 'start'; i++) await tap(12);
  await down(0, true);
  await page.waitForTimeout(400);
  let g = await game();
  check('pad: X starts, and the same press is not his mouth', !g.title && !g.open && !g.act, g);
  await down(0, false);
  await page.waitForTimeout(5200);
  await tap(9);
  g = await game();
  check('pad: options opens the menu over the game', g.open && g.paused, g);
  await down(0, true);
  await page.waitForTimeout(300);
  g = await game();
  check('pad: X goes on, and he does not bite', !g.open && !g.paused && !g.act, g);
  await down(0, false);
  await page.waitForTimeout(100);
  /* every button does its own thing and nothing else */
  for (const [i, n, want] of [
    [0, 'X is his mouth', { act: true }],
    [7, 'R2 is his mouth', { act: true }],
    [4, 'L1 turns the camera left', { camX: -1 }],
    [5, 'R1 turns the camera right', { camX: 1 }],
    [14, 'the cross turns the camera left', { camX: -1 }],
    [15, 'the cross turns the camera right', { camX: 1 }],
    [6, 'L2 runs', { run: true }],
  ]) {
    await down(i, true);
    await page.waitForTimeout(60);
    g = await game();
    const all = { act: false, camX: 0, run: false, sneak: false, ...want };
    check(`pad: ${n}, and nothing else`, Object.keys(all).every((q) => g[q] === all[q]), g);
    await down(i, false);
    await page.waitForTimeout(60);
  }
  await page.evaluate(() => (window.pad_.buttons[7] = { pressed: true, touched: true, value: 0.3 }));
  await page.waitForTimeout(60);
  g = await game();
  check('pad: a finger that rests on R2 does not bite', !g.act, g);
  await down(7, false);
  await tap(10);
  g = await game();
  check('pad: a click of the left stick, and he sneaks on by himself', g.sneak && !g.run, g);
  await tap(9);
  await tap(10);
  await tap(9);
  g = await game();
  check('pad: he still sneaks after the menu, and a click in it changes nothing', !g.open && g.sneak, g);
  await tap(10);
  g = await game();
  check('pad: another click ends it', !g.sneak, g);
  await tap(10);
  await down(6, true);
  await page.waitForTimeout(100);
  g = await game();
  check('pad: L2 ends it too, and he runs', g.run && !g.sneak, g);
  await down(6, false);
  await page.waitForTimeout(100);
  g = await game();
  check('pad: after the run he walks', !g.run && !g.sneak, g);
  await tap(9);
  await down(7, true);
  await page.waitForTimeout(100);
  await tap(9);
  g = await game();
  check('pad: R2 held while the menu closes is no bite', !g.open && !g.act, g);
  await down(7, false);
  await page.waitForTimeout(100);
  await down(7, true);
  await page.waitForTimeout(60);
  g = await game();
  check('pad: pulled again, it is one', g.act, g);
  await down(7, false);
  /* what was used last is what is shown, on the page Controls and in the hints */
  const lines = () => page.evaluate(() => [...document.querySelectorAll('nav [aria-label]')].map((e) => e.getAttribute('aria-label')).join(' | ')),
    hints = () => page.evaluate(() => dbg.game.session.page.pad);
  await tap(9);
  for (let i = 0; i < 6 && (await at()) !== 'controls'; i++) await tap(13);
  await tap(0);
  check('pad: Controls shows its buttons', /padMouth padCross: /.test(await lines()) && (await hints()), await lines());
  await page.mouse.move(300, 300);
  await page.mouse.move(340, 330);
  await page.waitForTimeout(200);
  check('pad: the mouse moves, and it shows keys', /Mouse: /.test(await lines()) && !/pad[A-Z]/.test(await lines()) && !(await hints()), await lines());
  await stick(2, 0.8);
  await page.waitForTimeout(200);
  await stick(2, 0);
  check('pad: a stick moves, and it shows buttons again', /padNeck: /.test(await lines()) && (await hints()), await lines());
  await page.keyboard.press('KeyT');
  await page.waitForTimeout(200);
  check('pad: a key, and it shows keys', !/pad[A-Z]/.test(await lines()) && !(await hints()), await lines());
  const steer = (await lines()).includes('ahead, back');
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(200);
  check('V over the resting game: the page shows the other steering', (await lines()).includes('ahead, back') !== steer, await lines());
  await page.keyboard.press('KeyV');
  await tap(1, 1);
  g = await game();
  check('pad: circle twice, and the game goes on', !g.open && (await hints()), g);
  await tap(9, 9);
  g = await game();
  check('pad: options twice, and the game goes on', !g.open && !g.paused, g);
  await browser.close();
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
  for (const how of ['keys', 'mouse']) {
    const other = page.waitForEvent('popup', { timeout: 5000 }).catch(() => null);
    if (how === 'keys') await k('ArrowDown', 'Enter');
    else await page.locator('nav a').click();
    const p = await other,
      text = p ? await p.waitForLoadState().then(() => p.evaluate(() => document.body.innerText)) : '';
    check(`All sounds and licences opens beside the game, with the ${how}`, /xtrgamr[^]*SergeQuadrado[^]*PanPiper5/.test(text) && (await page.evaluate(() => !!dbg.game.session.front.portrait)), text.slice(0, 80));
    await p?.close();
    await page.bringToFront();
    if (how === 'keys') await k('ArrowUp');
  }
  /* the mouse has left the link chosen */ await k('ArrowUp');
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
/* one window at a time */ if (!only || only === 'title') await title();
if (!only || only === 'pad') await pad();
if (!only || only === 'neck') await mouseAndPad();
if (!only || only === 'game') await game();
if (!only || only === 'end') await end();
check('no errors', !errs.flat().length, errs.flat().slice(0, 3));
console.log(bad ? `${bad} FAILED` : 'all good');
process.exit(bad ? 1 : 0);
