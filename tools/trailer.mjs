// The trailer for the article. Every shot is the game itself with its own camera, stepped at 1/60 s and photographed frame by frame, so nothing is dropped or doubled.
// usage: trailer look <out dir> [--only=a,b]   four pictures of each shot, on one sheet
//        trailer stills <out dir>   one picture of each, with the lines between which everything that matters has to stay
import { open, sheet, mkdirSync } from './lib.mjs';
import { CAMP, GATE } from '../src/world/lines.ts';
const [mode, out] = process.argv.slice(2),
  opt = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1],
  C = (x, z) => [CAMP.x + x, CAMP.z + z];
/** at: where he starts. reveal: how much of the page is painted. state, den: how far the story is. pre: seconds before the picture starts, with the keys of its first moment. keys(t): what is held, t in seconds. path: points he walks to instead, from second `go` on. men: who is after him, from where. end: a title beside him, 'above' in the title scene, 'beside' in the game. secs: how long */
export const SHOTS = {
  wash: {
    still: 2.2,
    text: 'He stands in a white world, then walks, and color comes with him',
    at: [0, 0.5, 1.25],
    secs: 4.5,
    pre: 0.1,
    keys: (t) => (t < 0.8 ? {} : { moveX: 1, moveY: -0.1 }),
  },
  hide: {
    still: 1.5,
    text: 'Hidden in a bush, but not all of him',
    at: [...C(4.6, 3.9), -2.4],
    reveal: 1,
    hour: 10,
    state: { frog: true },
    secs: 4.5,
    pre: 1.5,
    keys: (t) => ({ neckY: t < 1 ? -1 : 0.9, sneak: true }),
  },
  chase: {
    still: 1.1,
    text: 'They noticed',
    at: [...C(7.6, 11), 0.5],
    reveal: 1,
    hour: 10,
    state: { frog: true },
    secs: 4.5,
    pre: 0.1,
    men: [C(3.5, 5), C(1.2, 6.4), C(5.4, 3), C(0.4, 3.4)],
    path: [
      [GATE.x, GATE.z],
      [-12.4, -21.4],
      [-9.5, -16],
      [-6.1, -10.4],
      [0, 0],
    ],
    run: true,
    keys: () => ({}),
  },
  wig: {
    still: 1.2,
    text: 'With a wig he passes for a man',
    at: [...C(5, 6.5), -2.2],
    reveal: 1,
    hour: 10,
    state: { hat: 'worn', frog: true },
    secs: 4.5,
    pre: 1.5,
    keys: () => ({ moveX: -0.35, moveY: 0.2 }),
  },
  swamp: {
    still: 3.6,
    text: 'In deep water only the neck is left; a heron takes it for a post',
    at: [44, -12, 1],
    reveal: 1,
    hour: 10,
    secs: 5,
    pre: 3,
    keys: () => ({ neckY: 0.8 }),
  },
  shadow: {
    still: 1.5,
    text: 'In the cave his shadow is bigger than he is',
    at: [14, -101, 1.5],
    reveal: 1,
    secs: 5,
    pre: 1,
    den: { fed: true, poses: 0 },
    keys: (t) => ({ moveX: 0.7, neckY: t < 1.6 ? 0 : 0.7 }),
  },
  volcano: {
    still: 3.0,
    text: 'Out on the far side: a volcano',
    at: [55, -98, 1.8],
    reveal: 0,
    secs: 4.5,
    pre: 0.6,
    den: { fed: true, poses: 3, told: true, open: true },
    keys: () => ({ moveX: 0.8, moveY: 0.25 }),
  },
  beside: {
    still: 1.4,
    text: 'The end, beside him: he stands in the white and blinks',
    end: 'beside',
    at: [0, 0.5, 1.25],
    secs: 4,
    pre: 0.4,
    keys: (t) => ({ neckY: t > 1.5 ? -0.25 : 0 }),
  },
  /* in reserve */ night: {
    still: 2.7,
    text: 'Night at home, with fireflies',
    at: [-5, 3, 1.4],
    reveal: 1,
    hour: 21,
    secs: 4,
    pre: 4,
    keys: (t) => ({ moveX: 0.6, moveY: 0.15, neckY: t > 2 ? 0.7 : 0 }),
  },
  forest: {
    still: 2.6,
    text: 'On through the white forest',
    at: [-5, 2.6, -1.4],
    secs: 4,
    pre: 0.8,
    path: [
      [-15.2, 6.3],
      [-31, 12.2],
    ],
    keys: () => ({}),
  },
  above: {
    still: 3.0,
    text: 'The end, from above: he lies in his nest, the name on the paper',
    end: 'above',
    secs: 4,
    pre: 0.5,
    keys: () => ({}),
  },
};
/** Puts the game where a shot begins. */
export const stage = (page, s) =>
  page.evaluate(
    async ([s, first]) => {
      const S = dbg.story;
      S.noSave();
      /* everybody back to his place, whatever the shot before did */ dbg.trial(0, 0);
      dbg.jump('stage');
      const pg = S.page,
        say = pg.constructor.prototype.bubble;
      /* the keys and pointers that teach, and the sounds at the margin, are not in the picture */ for (const f of [
        'hint',
        'wasd',
        'point',
        'ring',
      ])
        pg[f] = () => {};
      /* nor what stands over his own head to tell the player something. What people think stays */ pg.bubble = (id, ...a) =>
        /^(think|bird|turn|fit|here|sing)/.test(id) || say.call(pg, id, ...a);
      S.S.learn = ['move', 'neck', 'aim', 'act', 'act2', 'sneak', 'run', 'eat', 'put', 'give', 'hat', 'heron', 'bonk'];
      Object.assign(S.S.jungle, { hat: 'stall', frog: false, ...s.state });
      S.caves.S.bowl = 'none';
      dbg.game.session.regions.find((r) => r.name === 'jungle').settle();
      if (s.den) S.caves.stage(s.den);
      dbg.setTime(s.hour ?? 9.5);
      dbg.reveal(s.reveal ?? 0);
      if (s.at) dbg.teleport(...s.at);
      const N = { moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, act: false, own: false };
      window.shot = { N, path: s.path && [...s.path], run: s.run };
      for (let i = 0; i < s.pre * 60; i++) {
        dbg.force({ ...N, ...first });
        dbg.game.step(1 / 60);
        dbg.game.world.cull(dbg.game.rig.cam, dbg.game.rig.focus);
        dbg.game.session.draw(1 / 60);
      }
      if (s.men)
        S.men
          .filter((m) => !['kid', 'chief', 'granny'].includes(m.p.id) && m.p.kind !== 'kid')
          .slice(0, s.men.length)
          .forEach((m, i) => {
            [m.w.x, m.w.z] = s.men[i];
            m.sus = 1;
            m.set('chase');
          });
      if (s.end) await window.title(s.end);
    },
    [{ ...s, keys: undefined }, s.keys(0)],
  );
/** One picture further. */
export const next = (page, keys, draw = true) =>
  page.evaluate(
    ([k, draw]) => {
      const { N, path, run } = window.shot,
        h = dbg.game.hero.pos;
      if (path?.length) {
        const [x, z] = path[0],
          d = Math.hypot(x - h.x, z - h.z);
        /* round the bends, not through them */ if (d < 1.6 && path.length > 1) path.shift();
        k = { ...k, run, moveX: (x - h.x) / d, moveY: (h.z - z) / d };
      }
      dbg.force({ ...N, ...k });
      dbg.game.step(1 / 60);
      if (draw) return dbg.game.render();
      dbg.game.world.cull(dbg.game.rig.cam, dbg.game.rig.focus);
      dbg.game.session.draw(1 / 60);
    },
    [keys, draw],
  );
/** The name on the menu's paper, in the menu's handwriting, where the game has its entries. */
const titled = (page) =>
  page.evaluate(async () => {
    const { write, spread } = await import('/src/ui/hand.ts');
    document.querySelector('nav').style.display = 'none';
    const c = document.createElement('canvas'),
      W = (c.width = innerWidth),
      H = (c.height = innerHeight),
      g = c.getContext('2d');
    c.style.cssText = 'position:fixed;inset:0;z-index:5;pointer-events:none;display:none';
    document.body.append(c);
    window.title = (how) => {
      const { front } = dbg.game.session,
        { pipe, rig } = dbg.game,
        above = how === 'above',
        /* the paper's share of the width */ share = above ? 0.44 : 0.46,
        mid = W * (1 - share / 2 + 0.005);
      front.draw = () => {
        rig.paper = share;
        pipe.margin.set(1 - share, 1);
        /* no drawing behind the words */ pipe.words.set(mid / W, 1 - 0.5, spread('dinosaurs.omnom.ch', H * 0.042) / 2 / W, 0.1);
        pipe.sheet.set(0.09, 0, above ? rig.crown : 9);
        rig.shift(above ? 0 : 0.2, 1);
      };
      if (above) {
        front.title = true;
        rig.high = 1;
        dbg.game.hero.lie = dbg.game.hero.lieS = dbg.game.hero.shut = 1;
      }
      front.draw();
      for (const [s, y, size] of [
        ['Sauropod', 0.49, 0.1],
        ['dinosaurs.omnom.ch', 0.585, 0.042],
      ])
        write(g, s, mid - spread(s, H * size) / 2, H * y, H * size, H * size * 0.1);
      c.style.display = '';
    };
  });
if (mode === 'look' || mode === 'stills') {
  const dir = `captures/${out}`,
    only = opt('only')?.split(','),
    cells = [];
  mkdirSync(dir, { recursive: true });
  let last;
  for (const [n, s] of Object.entries(SHOTS)) {
    if (only && !only.includes(n)) continue;
    /* a new page for each: the same shot comes out, whatever was before it */ await last?.close();
    const { browser, page, errors } = await open({ query: '?skip', w: 1920, h: 1080 });
    last = browser;
    await page.evaluate(() => dbg.aa(4));
    await titled(page);
    await stage(page, s);
    const N = Math.round(s.secs * 60),
      at = mode === 'stills' ? [Math.round(s.still * 60)] : [1, Math.round(N / 3), Math.round((2 * N) / 3), N];
    for (let i = 1; i <= at.at(-1); i++) {
      await next(page, s.keys(i / 60), at.includes(i));
      if (at.includes(i)) {
        let png = await page.screenshot({ path: `${dir}/${n}_${at.indexOf(i)}.jpg`, type: 'jpeg', quality: 88 });
        if (mode === 'stills') {
          /* what LinkedIn may cut off, only on the sheet */ await page.evaluate(() => {
            const d = document.createElement('div');
            d.id = 'band';
            d.style.cssText =
              'position:fixed;inset:0;z-index:9;border-style:solid;border-color:#1b181d44;border-width:140px 0;pointer-events:none';
            document.body.append(d);
          });
          png = await page.screenshot({ type: 'jpeg', quality: 88 });
          await page.evaluate(() => document.getElementById('band').remove());
        }
        cells.push({ png, label: mode === 'stills' ? `<b>${n}</b> · ${s.text}` : `${n} ${(i / 60).toFixed(1)} s` });
      }
    }
    console.log(n, 'console errors', errors.length, errors.slice(0, 3).join('\n'));
  }
  await sheet(last, cells, mode === 'stills' ? 3 : 4, `${dir}/sheet_${only?.[0] ?? 'all'}.png`, 1900);
  await last.close();
}
