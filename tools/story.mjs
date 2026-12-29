// The rules the story hangs on, fixed steps, no walking: old saves, what is lost comes back, what granny takes. usage: story
import { open, readFileSync } from './lib.mjs';
import { RUG } from '../src/world/lines.ts';
let bad = 0;
const ok = (n, c, x = '') => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'BAD ', n, c ? '' : JSON.stringify(x));
};
const old = JSON.parse(readFileSync(new URL('old-save.json', import.meta.url), 'utf8')),
  L = (o) => old.loot.map((l) => (o[l[0]] ? [l[0], o[l[0]], l[2], l[3]] : l)),
  sw = (o) => ({ ...old.swamp, ...o });
/** version 3, as it was before the egg moved */
const SAVES = {
  'all children home': {
    ...old,
    pal: 'met',
    given: ['fruit'],
    hat: 'stall',
    swamp: sw({ tads: [2, 2, 2] }),
    loot: L({ stone: 'place' }),
  },
  'egg with the friend': { ...old, pal: 'ally', loot: L({ stone: 'dome' }) },
  'ear defenders on': {
    ...old,
    pal: 'none',
    given: [],
    hat: 'stall',
    hero: [0, 0.5, 1.2],
    swamp: sw({ tads: [2, 2, 2], wool: true, slept: true }),
    loot: L({ stone: 'place' }),
  },
  'drum home': { ...old, pal: 'ally', rope: false, done: true, loot: L({ stone: 'gone', drum: 'ground' }) },
  'three foods without the bread': {
    ...old,
    given: ['fruit', 'corn', 'melon'],
    hat: 'rug',
    pal: 'none',
    loot: L({ stone: 'place' }),
  },
  'two foods, one was bread': {
    ...old,
    given: ['bread', 'corn'],
    hat: 'stall',
    pal: 'none',
    loot: L({ stone: 'place', bread: 'rug' }),
  },
  /* from before the man at his lunch left: once as the game wrote it, once with the word that it never writes */ ...Object.fromEntries(
    ['ground', 'mouth'].map((at) => [
      `his melon in the mouth (${at})`,
      {
        v: 7,
        hero: [-8.2, -9.4, 1],
        clock: 11,
        seconds: 300,
        caught: 1,
        learn: ['move', 'neck', 'act', 'eat'],
        jungle: { ate: true, turned: true, caught: 1, given: [] },
        loot: [
          ['fruit', 'gone', 0, 0],
          ['lunch', at, -8.2, -9.4],
        ],
      },
    ]),
  ),
  /* on the short way down there was until run 5 of docs/MAP_PLAN.md, and in the passage: rock and forest stand there now */ ...Object.fromEntries(
    [
      [57, -86.9],
      [52, -83.5],
      [45, -79.5],
      [38, -77],
      [33, -76.5],
      [40, -95],
      [49.5, -98],
    ].map(([x, z]) => [
      `asleep where rock is now (${x}, ${z})`,
      {
        v: 7,
        hero: [x, z, 1],
        clock: 11,
        seconds: 300,
        caught: 1,
        learn: ['move', 'neck', 'act', 'eat'],
        jungle: { ate: true, turned: true, caught: 1, given: [] },
        caves: { met: true, entered: true, fed: true, open: true, told: true, slide: true },
        loot: [],
      },
    ]),
  ),
};
const N = { moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, act: false, own: false };
const loads = async () => {
  const { browser, page, errors } = await open({ query: '?new&skip', w: 640, h: 360 });
  for (const [n, s] of Object.entries(SAVES)) {
    await page.evaluate((s) => {
      dbg.story.noSave();
      localStorage.setItem('sauropod.save', s);
    }, JSON.stringify(s));
    await page.goto(page.url().replace(/\?.*/, '?play&steer=screen'));
    await page.waitForFunction(() => window.dbg?.game.frames > 2);
    const r = await page.evaluate((N) => {
      const g = dbg.game,
        s = dbg.story;
      g.frozen = true;
      g.override = N;
      for (let i = 0; i < 200; i++) g.step(1 / 60);
      const at = Object.fromEntries(s.loot.map((l) => [l.spot.id, l.at]));
      let nap = null;
      if (Math.hypot(g.hero.pos.x, g.hero.pos.z - 0.5) < 2 && !s.S.jungle.done) {
        s.nap = 0;
        for (let i = 0; i < 90; i++) g.step(1 / 60);
        nap = g.hero.wide;
      }
      s.nap = -1;
      s.save();
      return {
        at,
        S: { ...s.S, map: 0 },
        free: s.swamp.eggFree,
        pal: s.friend.mode,
        plan: s.plan(),
        nap,
        any: s.anyGiven,
        men: s.men.map((m) => m.p.id),
        carry: s.carry,
        lies: s.caves.fall.a > 1.2,
        fed: (([x, z]) => {
          dbg.teleport(16, -78, 3);
          g.step(1 / 60);
          const q = [s.S.caves.fed, s.caves.loaf.visible];
          dbg.teleport(x, z, 1);
          return q;
        })([g.hero.pos.x, g.hero.pos.z]),
        v: JSON.parse(localStorage.getItem('sauropod.save')).v,
        aside: localStorage.getItem('sauropod.save.aside'),
      };
    }, N);
    ok(`${n}: loads, saved as version 7`, r.v === 7 && r.S.jungle.caught === s.caught && r.S.seconds >= s.seconds, r);
    if (n === 'all children home') ok('  the egg lies ready', r.free && r.at.stone === 'place', r);
    if (n === 'egg with the friend')
      ok(
        '  he keeps it and helps',
        r.at.stone === 'gone' && r.pal === 'follow' && r.S.caves.bowl === 'hatched' && r.S.jungle.rope,
        r,
      );
    if (n === 'ear defenders on')
      ok('  the egg lies ready, and he lies awake while the drum is there', r.free && r.nap > 0.9 && !('wool' in r.S.swamp), r);
    if (n.startsWith('his melon'))
      ok(
        '  he and his melon are gone, nothing else is, and there is still enough for granny outside the camp',
        !r.men.includes('forager') &&
          !('lunch' in r.at) &&
          r.carry === null &&
          ['fruit2', 'fish', 'wild'].every((k) => r.at[k] === 'place') &&
          r.at.fruit === 'gone',
        r,
      );
    if (n.startsWith('asleep')) {
      /* he walks to the clearing before the cave, out of the hall by the way that leads through it */ const w =
        await page.evaluate(async (N) => {
          const g = dbg.game,
            h = g.hero,
            { STEPS, THROUGH_HALL } = await import('/src/world/lines.ts'),
            from = [h.pos.x, h.pos.z],
            far = (q) => Math.hypot(q.x - h.pos.x, q.z - h.pos.z),
            back = [...THROUGH_HALL.points].reverse(),
            way = h.pos.z > -86 ? [STEPS] : back.slice(back.indexOf(back.reduce((a, b) => (far(b) < far(a) ? b : a))));
          let i = 0;
          for (; i < 5400 && Math.hypot(h.pos.x - STEPS.x, h.pos.z - STEPS.z) > 3; i++) {
            if (way[1] && Math.hypot(h.pos.x - way[0].x, h.pos.z - way[0].z) < 2.2) way.shift();
            const q = way[0],
              d = Math.hypot(q.x - h.pos.x, q.z - h.pos.z) || 1;
            g.override = { ...N, moveX: (q.x - h.pos.x) / d, moveY: -(q.z - h.pos.z) / d };
            g.step(1 / 60);
          }
          return { from, to: [h.pos.x, h.pos.z], secs: i / 60 };
        }, N);
      ok(`  wakes at ${w.from.map((v) => v.toFixed(1))} and walks to the clearing in ${w.secs.toFixed(0)} s`, w.secs < 89, w);
    }
    ok(`  the burnt stump ${r.pal === 'follow' ? 'lies' : 'stands'}`, r.lies === (r.S.jungle.pal === 'ally'), r);
    ok(`  the hungry one ${r.fed[0] ? 'has his bread by the fire' : 'has no bread'}`, r.fed[0] === r.fed[1], r.fed);
    if (n === 'drum home')
      ok('  stays finished', r.S.jungle.done && r.S.jungle.empty && r.at.stone === 'gone' && r.at.drum === 'ground', r);
    if (n === 'three foods without the bread') ok('  keeps the wig', r.S.jungle.hat === 'rug', r);
    if (n === 'two foods, one was bread')
      ok(
        '  the bread counts: he gets the wig, and there is a new one in the window',
        r.at.loaf === 'place' && r.S.jungle.hat === 'rug',
        r,
      );
  }
  ok('no console errors (saves)', !errors.length, errors);
  await browser.close();
};
const rules = async () => {
  const { browser, page, errors } = await open({ query: '?new&skip&steer=screen', w: 640, h: 360 });
  const r = await page.evaluate(
    async ([N, RUG]) => {
      const R = await import('/src/world/stone.ts');
      let ny = -1;
      const g = dbg.game,
        s = dbg.story,
        m = s.swamp,
        o = {},
        go = (t) => {
          for (let i = 0; i < t * 60; i++) g.step(1 / 60);
        },
        L = (id) => s.loot.find((l) => l.spot.id === id),
        hold = (l) => {
          l.at = 'mouth';
          s.carry = l;
        },
        drop = () => {
          const l = s.carry;
          g.override = { ...N, neckY: ny };
          go(1.2);
          s.letGo(l);
          go(1);
          g.override = N;
          return l.at;
        },
        rug = () => dbg.teleport(RUG.x + 0.1, RUG.z + 2.8, 3.3);
      g.frozen = true;
      g.override = N;
      s.noSave();
      dbg.setTime(10);
      const egg = L('stone'),
        loaf = L('loaf');
      dbg.teleport(45.6, -22.4, 3.1);
      go(1);
      o.lockedBefore = s.reachable(egg) === 0 && !m.eggFree;
      // one after the other, never two at once
      s.S.swamp.pups = [1, 1, 1];
      m.settle();
      const homes = [];
      let n = 0;
      for (let i = 0; i < 60 * 9; i++) {
        g.step(1 / 60);
        const k = s.S.swamp.pups.filter((t) => t === 2).length;
        if (k !== n) {
          homes.push([k - n, +(i / 60).toFixed(1)]);
          n = k;
        }
      }
      o.homes = homes;
      o.free = m.eggFree && s.reachable(egg) > 0;
      hold(egg);
      m.out.start();
      m.counts.netted++;
      go(4);
      o.netted = [egg.at, s.carry === null, m.eggFree];
      hold(egg);
      dbg.teleport(-14, -30, 0);
      s.caught(s.men[1]);
      go(4);
      o.caught = egg.at;
      // granny: two foods, and she does not want the bread
      rug();
      s.S.jungle.given = [];
      s.S.jungle.hat = 'stall';
      const give = (id) => {
        s.grace = 99;
        rug();
        go(0.1);
        hold(L(id));
        return drop();
      };
      ny = 0.6;
      o.high = [give('corn'), s.S.jungle.given.length];
      ny = -1;
      o.gives = [give('corn'), give('melon'), give('gourd')];
      o.after3 = [s.S.jungle.given.length, s.S.jungle.hat];
      o.wig = s.S.jungle.hat;
      s.S.jungle.given = [];
      s.S.jungle.hat = 'stall';
      o.bread = give('loaf');
      // bread eaten comes back to the window
      s.S.jungle.given = [];
      s.S.jungle.hat = 'stall';
      loaf.home();
      hold(loaf);
      s.eat(loaf);
      dbg.teleport(0, 0.5, 0);
      go(1);
      o.eaten = loaf.at;
      go(25);
      o.baked = loaf.at;
      // the hungry one wants nothing else, and then he lets him through
      const north = (id) => {
        s.grace = 99;
        dbg.teleport(19.6, -81.9, 2.95);
        go(0.3);
        ny = -0.65;
        hold(L(id));
        return drop();
      };
      o.level =
        ((ny = 0),
        dbg.teleport(19.6, -81.9, 2.95),
        hold(L('loaf')),
        (g.override = { ...N, neckY: 0.6 }),
        go(1),
        s.letGo(loaf),
        go(0.2),
        s.S.caves.fed);
      /* holding the key never eats it */ s.S.caves.fed = false;
      loaf.home();
      dbg.teleport(0, 0.5, 0);
      hold(loaf);
      g.override = { ...N, act: true };
      go(2);
      g.override = N;
      go(0.5);
      o.held = [loaf.at, s.carry === loaf];
      o.hungry = [s.S.caves.fed, north('corn'), s.S.caves.fed, north('loaf'), s.S.caves.fed];
      go(9);
      dbg.teleport(20, -83, 3);
      dbg.force({ ...N, moveY: 1 });
      go(4);
      dbg.force(N);
      o.inside = s.caves.report().dark;
      o.rebaked = (dbg.teleport(0, 0.5, 0), go(25), loaf.at);
      /* his bread by the fire: carried there, there again after loading, and the same when it was only left lying near him */ const { HEARTH } = R,
        byFire = () => {
          dbg.teleport(16, -78, 3);
          go(0.5);
          const q = s.caves.loaf,
            e = q.m.elements;
          return q.visible && Math.hypot(e[12] - HEARTH.x, e[14] - HEARTH.z) < 3.2 && e[13] < 1 && loaf.at === 'gone';
        };
      o.byFire = [byFire()];
      s.caves.settle();
      o.byFire.push(byFire());
      s.S.caves.fed = false;
      s.caves.settle();
      go(0.2);
      o.byFire.push(!s.caves.loaf.visible);
      loaf.home();
      loaf.at = 'ground';
      loaf.p.set(18.5, 0.6, -81.5);
      go(4.5);
      o.byFire.push(s.S.caves.fed);
      go(14);
      o.byFire.push(byFire());
      s.S.caves.fed = false;
      loaf.home();
      hold(loaf);
      dbg.teleport(-14, -30, 0);
      s.trip = -1;
      s.caught(s.men[1]);
      go(4);
      o.breadCaught = loaf.at;
      // his steps are heard, before his first meal and right after it
      go(8);
      s.S.jungle.ate = false;
      s.S.jungle.hat = 'stall';
      s.grace = 0;
      const m0 = s.men[0],
        hear = m0.hear;
      let heard = 0;
      m0.hear = function (...q) {
        heard++;
        return hear.apply(this, q);
      };
      const run = () => {
        heard = 0;
        dbg.teleport(-3, 2, 1.5);
        g.override = { ...N, moveX: 1, run: true };
        go(2);
        g.override = N;
        return heard;
      };
      const before = run();
      hold(loaf);
      s.eat(loaf);
      o.steps = [before, run()];
      delete m0.hear;
      return o;
    },
    [N, RUG],
  );
  ok('the egg cannot be had before the children are back', r.lockedBefore);
  ok(
    'children go home one by one',
    r.homes.length === 3 && r.homes.every((h) => h[0] === 1) && r.homes[1][1] - r.homes[0][1] > 1.5,
    r.homes,
  );
  ok('then it can', r.free);
  ok('netted: the egg is back with her, and still his to take', r.netted.join() === 'place,true,true', r.netted);
  ok('caught: the same', r.caught === 'place', r.caught);
  ok('with the neck up nothing can be given, and he keeps it', r.high.join() === 'mouth,0' && !r.level, [r.high, r.level]);
  ok('holding the key never loses the bread', r.held.join() === 'mouth,true', r.held);
  ok('granny takes two foods of any kind, not a third', r.gives.join() === 'rug,rug,ground' && r.after3.join() === '2,rug', r);
  ok('the bread is not for her', r.bread === 'ground', r.bread);
  ok('the hungry one takes the bread and nothing else', r.hungry.join() === 'false,ground,false,gone,true', r.hungry);
  ok('it lies by his fire, also after loading, and also when it was only left near him', r.byFire.join() === 'true,true,true,true,true', r.byFire);
  ok('and then the way into the cave is free', r.inside > 0.9, r.inside);
  ok('and no more bread is baked for him', r.rebaked === 'gone', r.rebaked);
  ok('the wig is there', r.wig === 'rug', r.wig);
  ok('bread eaten is baked again', r.eaten === 'gone' && r.baked === 'place', [r.eaten, r.baked]);
  ok('caught with the bread: back in the window', r.breadCaught === 'place', r.breadCaught);
  ok('his steps are heard before and after his first meal', r.steps[0] > 1 && r.steps[1] > 1, r.steps);
  ok('no console errors (rules)', !errors.length, errors);
  await browser.close();
};
/** the camp has run off and he lies down before he has the drum: he sleeps, and they are back at it. The totem can be rammed again */
const lull = async () => {
  const { browser, page, errors } = await open({ query: '?new&skip', w: 640, h: 360 });
  const r = await page.evaluate((N) => {
    const g = dbg.game,
      s = g.session,
      j = s.regions.find((r) => r.name === 'jungle'),
      go = (t) => {
        for (let i = 0; i < t * 60; i++) g.step(1 / 60);
      },
      camp = () => ({ empty: j.S.empty, rope: j.S.rope, out: j.men.filter((m) => m.mode === 'after').length, chief: j.chief.act, pal: j.friend.mode });
    let beats = 0;
    g.bus.on('camp.drum', () => beats++);
    g.frozen = true;
    g.override = N;
    const night = (hour) => {
      Object.assign(j.S, { pal: 'ally', hat: 'rug', rope: false, empty: true });
      for (const q of s.regions) q.settle();
      g.clock = hour;
      dbg.teleport(0, 0.5);
      go(1);
      const o = { before: camp() };
      beats = 0;
      j.pressIdle();
      go(1);
      o.asleep = { wide: g.hero.wide, beats };
      go(4);
      o.back = { wide: g.hero.wide, beats, ...camp() };
      go(1);
      o.awake = { wide: g.hero.wide, beats };
      go(3);
      return { ...o, clock: g.clock, after: camp(), busy: s.busy, wide: g.hero.wide, kept: s.S.jungle.rope && !s.S.jungle.empty };
    };
    const day = night(9),
      eve = night(20.5);
    /* once more, as the first time */ const post = s.thing('drum').p;
    dbg.teleport(post.x + 2.5, post.z + 2.5, -2.4);
    Object.assign(j.friend.w, { x: post.x + 3.5, z: post.z + 3.5 });
    j.friend.bonk(j.bonkTarget(), g.hero.pos);
    go(3);
    eve.again = camp();
    return { day, eve };
  }, N);
  for (const [n, q] of Object.entries(r)) {
    ok(`the camp has run off, he lies down (${n}): he sleeps, and nothing drums`, q.before.out > 3 && !q.asleep.wide && !q.asleep.beats && !q.back.wide && !q.back.beats, q);
    ok('  then a beat wakes him, and he can go', q.awake.wide === 1 && q.awake.beats > 0 && !q.busy && q.wide === 0, q);
    ok('  they are back, the drum is tied, the friend is with him', !q.after.empty && q.after.rope && !q.after.out && q.after.pal === 'follow' && q.kept, q);
  }
  ok('  and the totem can be rammed once more', !r.eve.again.rope && r.eve.again.empty && r.eve.again.out > 3, r.eve.again);
  ok('no console errors (lull)', !errors.length, errors);
  await browser.close();
};
/** the ending is stored as soon as he sleeps, and a page closed during the credits loads as a finished game */
const ending = async () => {
  const { browser, page, errors } = await open({ query: '?new&skip', w: 640, h: 360 }),
    stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('sauropod.save') ?? 'null')?.jungle.done ?? null);
  await page.evaluate((N) => {
    const g = dbg.game,
      s = g.session,
      drum = s.thing('drum');
    g.frozen = true;
    g.override = N;
    Object.assign(s.S.jungle, { pal: 'ally', hat: 'rug', rope: false, empty: true });
    for (const r of s.regions) r.settle();
    drum.at = 'ground';
    drum.p.set(g.hero.pos.x + 1.5, drum.p.y, g.hero.pos.z);
    for (let i = 0; i < 60; i++) g.step(1 / 60);
    s.save();
    s.regions.find((r) => r.name === 'jungle').fin = 0;
    for (let i = 0; i < 60 * 5; i++) g.step(1 / 60);
  }, N);
  const before = await stored();
  const busy = await page.evaluate(() => {
    const g = dbg.game;
    for (let i = 0; i < 60 * 12; i++) g.step(1 / 60);
    return g.session.busy;
  });
  ok('the ending is stored during the credits, not before he sleeps, and he still cannot walk', before === false && (await stored()) === true && busy, [before, await stored(), busy]);
  await page.goto(page.url().replace(/\?.*/, '?play&steer=screen'));
  await page.waitForFunction(() => window.dbg?.game.frames > 2);
  const r = await page.evaluate(() => {
    const s = dbg.game.session;
    return { done: s.S.jungle.done, drum: s.thing('drum').at, busy: s.busy, away: Math.hypot(s.g.hero.pos.x, s.g.hero.pos.z) };
  });
  ok('  closed there, it loads as finished: he is at his nest with the drum and free to go', r.done && r.drum === 'ground' && !r.busy && r.away < 5, r);
  ok('no console errors (ending)', !errors.length, errors);
  await browser.close();
};
/** food put down where he sleeps or broods: the key takes it up again, and lays him down only when none is there */
const bed = async () => {
  const { browser, page, errors } = await open({ query: '?new&skip', w: 640, h: 360 }),
    r = await page.evaluate(async () => {
      const { BOWL } = await import('/src/world/lines.ts'),
        { NEST } = await import('/src/game/layout.ts'),
        g = dbg.game,
        s = g.session,
        N = { moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, act: false, own: false },
        st = (o, n) => {
          g.override = { ...N, ...o };
          for (let i = 0; i < n; i++) g.step(1 / 60);
        },
        l = s.loot.find((q) => q.kind === 'fruit'),
        jungle = s.regions.find((q) => q.name === 'jungle'),
        out = {};
      dbg.story.noSave();
      g.frozen = true;
      for (const [name, at] of [['nest', NEST], ['bowl', BOWL]]) {
        s.S.caves.bowl = name === 'bowl' ? 'egg' : s.S.caves.bowl;
        const bad = [];
        for (const d of [0, 1, 2, 3])
          for (const a of [0, 1.57, 3.14, 4.71])
            for (const neckY of [0, -1, 0.8]) {
              s.mute();
              s.carry = s.grab = s.give = null;
              l.at = 'gone';
              dbg.teleport(at.x - Math.sin(a) * d, at.z - Math.cos(a) * d, a);
              st({ neckY }, 40);
              l.at = 'ground';
              l.p.set(at.x, g.hero.pos.y, at.z);
              st({ neckY }, 3);
              st({ neckY, act: true }, 6);
              st({ neckY }, 60);
              const took = s.carry === l;
              if (jungle.nap >= 0 || took !== neckY < 0.5) bad.push([d, a, neckY, took, jungle.nap]);
            }
        s.mute();
        s.carry = s.grab = s.give = null;
        l.at = 'gone';
        dbg.teleport(at.x, at.z, 0);
        st({}, 40);
        st({ act: true }, 6);
        out[name] = { bad, sleeps: jungle.nap >= 0 };
      }
      return out;
    });
  for (const n of ['nest', 'bowl']) {
    ok(`food in the ${n} can be taken up again, and with his neck up he does not lie down on it`, !r[n].bad.length, r[n].bad);
    ok(`  without any he lies down in the ${n}`, r[n].sleeps, r[n]);
  }
  ok('no console errors (bed)', !errors.length, errors);
  await browser.close();
};
/** the game opened again far from the swamp: nothing of it may stand about, unplaced, in his nest */
const strays = async () => {
  const { browser, page, errors } = await open({ query: '?new&skip', w: 640, h: 360 }),
    save = await page.evaluate(() => (dbg.game.session.save(), localStorage.getItem('sauropod.save')));
  for (const x of [0, -4, -20]) {
    await page.evaluate(
      ([s, x]) => {
        dbg.story.noSave();
        localStorage.setItem('sauropod.save', JSON.stringify({ ...JSON.parse(s), hero: [x, 0.5, 1.25] }));
      },
      [save, x],
    );
    await page.goto(page.url().replace(/\?.*/, '?play&steer=screen'));
    await page.waitForFunction(() => window.dbg?.game.frames > 2);
    const r = await page.evaluate(() => {
      const w = dbg.game.session.regions.find((q) => q.name === 'swamp');
      return { at: dbg.game.hero.pos.x, seen: [w.raft, w.hat, w.pole, w.net, w.sack, ...w.floats, ...w.traps, ...w.pups.map((q) => q.p)].filter((q) => q.visible).map((q) => q.kind) };
    });
    ok(`opened again at x ${x}: nothing from the swamp stands in his nest`, Math.abs(r.at - x) < 1 && !r.seen.length, r);
  }
  ok('no console errors (strays)', !errors.length, errors);
  await browser.close();
};
await loads();
await strays();
await rules();
await lull();
await bed();
await ending();
/* one window after the other: several at once are too much for a small laptop */ console.log(
  bad ? `${bad} BAD` : 'all as expected',
);
process.exitCode = bad ? 1 : 0;
