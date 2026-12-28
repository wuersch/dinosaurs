// The trailer for the article. Every shot is the game itself with its own camera, stepped at 1/60 s and photographed frame by frame, so nothing is dropped or doubled.
// usage: trailer film <folder>          the whole trailer: records every shot, cuts them, checks the result. Brings its own server. --only=wig,night records only these again
//        trailer cut <folder>           only the cut, from what is recorded
//        trailer stills <dir>           one picture of each shot, with the lines between which everything that matters has to stay; look <dir>: four of each. In captures/
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { open, sheet, mkdirSync } from './lib.mjs';
import { CAMP } from '../src/world/lines.ts';
const [mode, out] = process.argv.slice(2),
  opt = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1],
  C = (x, z) => [CAMP.x + x, CAMP.z + z],
  W = 1920,
  H = 1080,
  FPS = 60,
  /** seconds recorded past the end of each shot */ SPARE = 0.8,
  TAGS = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709'];
/**
 * at: where he starts. secs: how long it is in the film. still: the moment for the sheet. reveal: how much of the page is painted. state, den: how far the story is.
 * pre: seconds before the picture starts. keys(t): what is held, t in seconds, before the picture below 0. path: points he runs to instead, at `pace` of his full speed.
 * cast: who of the camp stands where. men: who is after him, from where. mum: bubbles that belong to nobody in the picture. blink: when he shuts his eyes for a moment.
 * moment: how many seconds the game has been running when the picture starts; the fireflies glow in turn, and then most of them do.
 * zoom, from: a larger window, and which part of it is taken (0 left or top .. 1): the same picture, only closer. rise: the camera looks up past him by so many degrees, as it does before the mountain.
 * end: a title beside him, 'above' in the title scene, 'beside' in the game.
 */
export const SHOTS = {
  wash: {
    secs: 3.5,
    still: 2.2,
    text: 'He stands in a white world, then walks, and color comes with him',
    at: [0, 0.5, 1.25],
    pre: 0.1,
    blink: 0.3,
    keys: (t) => (t < 0.8 ? {} : { moveX: 1, moveY: -0.1 }),
  },
  hide: {
    secs: 4,
    still: 1.7,
    text: 'Hidden in a bush, but not all of him',
    at: [...C(4.6, 3.9), -2.4],
    reveal: 1,
    hour: 10,
    state: { frog: true },
    pre: 1.5,
    zoom: 1.2,
    from: [0.35, 0.35],
    keys: (t) => ({ neckY: t < 1.1 ? -1 : 0.9, sneak: true }),
  },
  chase: {
    secs: 2.1,
    still: 0.6,
    text: 'They noticed',
    at: [...C(-7, 2.6), 1.6],
    reveal: 1,
    hour: 10,
    state: { frog: true },
    pre: 0.3,
    zoom: 1.15,
    from: [0.3, 0.6],
    mum: ['girl'],
    men: [C(-10, 0.9), C(-9.6, 3), C(-8.4, 4.9)],
    path: [C(-1.5, 3.6), C(1.4, 6.6), C(2.4, 12)],
    run: true,
    pace: 0.8,
    keys: () => ({}),
  },
  wig: {
    secs: 3,
    still: 1.6,
    text: 'With a wig he passes for a man',
    at: [...C(-9, 3), 1.6],
    reveal: 1,
    hour: 10,
    state: { hat: 'worn', frog: true },
    pre: 0.4,
    zoom: 1.5,
    from: [0.55, 0.45],
    mum: ['girl'],
    cast: [['cook', C(-3.8, 3.2), -1.6]],
    blink: 1.9,
    keys: (t) => (t < 0.8 ? { moveX: 0.45 } : {}),
  },
  swamp: {
    secs: 3,
    still: 2.4,
    text: 'In deep water only the neck is left; a heron takes it for a post',
    at: [44, -12, 1],
    reveal: 1,
    hour: 10,
    pre: 3.9,
    zoom: 1.35,
    from: [0.3, 0.15],
    mum: true,
    blink: 2.3,
    keys: () => ({ neckY: 0.8 }),
  },
  shadow: {
    secs: 2.6,
    still: 1.4,
    text: 'In the cave his shadow is bigger than he is',
    at: [19.4, -101.6, 1.5],
    reveal: 1,
    pre: 1.2,
    rise: 3.5,
    mum: true,
    den: { fed: true, poses: 0 },
    keys: (t) => ({ moveX: t < 0.2 ? 0.3 : 0, neckY: t < 0.6 ? -0.3 : 0.5 }),
  },
  volcano: {
    secs: 2.5,
    still: 2,
    text: 'Out on the far side: a volcano',
    at: [55.6, -99, 1.6],
    reveal: 0,
    pre: 2.8,
    zoom: 1.1,
    from: [0, 1],
    rise: 4,
    den: { fed: true, poses: 3, told: true, open: true },
    keys: (t) => ({ moveX: t < -0.6 ? 0 : 0.2, moveY: 0.03 }),
  },
  night: {
    secs: 3,
    still: 1.5,
    text: 'Night at home, with fireflies',
    at: [-26, 16, 1.5],
    reveal: 1,
    hour: 22.5,
    pre: 2,
    moment: 53,
    zoom: 1.4,
    from: [0.85, 0.6],
    mum: true,
    keys: (t) => ({ neckY: 0.3 }),
  },
  beside: {
    secs: 4,
    still: 2,
    text: 'The end, beside him: he stands in the white and blinks',
    end: 'beside',
    at: [0, 0.5, 1.25],
    pre: 0.1,
    blink: 1.9,
    keys: (t) => ({ neckY: t > 2.6 ? -0.2 : 0 }),
  },
};
/** Puts the game where a shot begins. */
export const stage = (page, s) =>
  page.evaluate(
    async ([s, held]) => {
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
        /^(think|bird|turn|fit|here|sing|slip|disguised)/.test(id) ||
        s.mum === true ||
        s.mum?.includes(id) ||
        say.call(pg, id, ...a);
      const mark = pg.constructor.prototype.mark;
      pg.mark = (id, ...a) => id === 'eye' || mark.call(pg, id, ...a);
      /* the fisherman is not in any of these pictures: he is at home, on the far side */ S.swamp.man.update = () => {};
      Object.assign(S.swamp.man, { x: 63, z: -14 });
      S.S.learn = ['move', 'neck', 'aim', 'act', 'act2', 'sneak', 'run', 'eat', 'put', 'give', 'hat', 'heron', 'bonk'];
      Object.assign(S.S.jungle, { hat: 'stall', frog: false, ...s.state });
      S.caves.S.bowl = 'none';
      dbg.game.session.regions.find((r) => r.name === 'jungle').settle();
      if (s.den) S.caves.stage(s.den);
      dbg.setTime(s.hour ?? 9.5);
      dbg.reveal(s.reveal ?? 0);
      if (s.at) dbg.teleport(...s.at);
      const N = { moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, act: false, own: false };
      /* the camera looks up past him by so many degrees, as it does before the mountain and at the camp's rock */ if (s.rise)
        Object.defineProperty(S.caves, 'rise', { get: () => s.rise, configurable: true });
      window.shot = { N, path: s.path && [...s.path], run: s.run, pace: s.pace ?? 1, n: 0, blink: s.blink, turn: s.turn ?? 0 };
      /* where the player has turned the camera to, with Q and E */ dbg.game.rig.yaw = dbg.game.rig.yawT = window.shot.turn;
      const put = (m, [x, z], yaw) => {
        [m.w.x, m.w.z] = [x, z];
        if (yaw !== undefined) m.w.yaw = yaw;
      };
      for (const [id, at, yaw] of s.cast ?? [])
        put(
          S.men.find((m) => m.p.id === id),
          at,
          yaw,
        );
      if (s.moment) dbg.game.time = s.moment - s.pre;
      for (const k of held) {
        dbg.force({ ...N, ...k });
        dbg.game.step(1 / 60);
        dbg.game.world.cull(dbg.game.rig.cam, dbg.game.rig.focus);
        dbg.game.session.draw(1 / 60);
      }
      if (s.men)
        S.men
          .filter((m) => ['guard', 'cook', 'sweeper'].includes(m.p.id))
          .slice(0, s.men.length)
          .forEach((m, i) => {
            put(m, s.men[i]);
            m.sus = 1;
            m.set('chase');
          });
      if (s.end) await window.title(s.end);
    },
    [{ ...s, keys: undefined }, Array.from({ length: Math.round(s.pre * 60) }, (_, i) => s.keys(i / 60 - s.pre - 1e-6))],
  );
/** One picture further. */
export const next = (page, keys, draw = true) =>
  page.evaluate(
    ([k, draw]) => {
      const { N, path, run, pace, turn } = window.shot,
        { rig } = dbg.game,
        h = dbg.game.hero.pos;
      rig.yawT = turn;
      const t = window.shot.n++ / 60;
      if (window.shot.blink !== undefined && t >= window.shot.blink) {
        dbg.game.hero['blinkT'] = 0;
        delete window.shot.blink;
      }
      window.titled?.(t);
      if (path?.length) {
        const [x, z] = path[0],
          d = Math.hypot(x - h.x, z - h.z) / pace;
        /* round the bends, not through them */ if (d * pace < 1.6 && path.length > 1) path.shift();
        /* the keys steer by the screen, and that may be turned */ const [c, q] = [Math.cos(rig.yaw), Math.sin(rig.yaw)],
          [a, b] = [(x - h.x) / d, (z - h.z) / d];
        k = { ...k, run, moveX: a * c - b * q, moveY: -a * q - b * c };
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
      /* it is written onto the paper a moment after the cut */ window.titled = (t) =>
        (c.style.opacity = Math.min(1, Math.max(0, (t - 0.35) / 0.5)));
      window.titled(0);
    };
  });
/** A page of its own for every shot: the same comes out, whatever was before it. shoot() gives the picture as it is in the film. */
async function set(n) {
  const s = SHOTS[n],
    z = s.zoom ?? 1,
    [fx, fy] = s.from ?? [0, 0],
    { browser, page, errors } = await open({ query: '?skip', w: Math.round(W * z), h: Math.round(H * z) }),
    clip = { x: Math.round(W * (z - 1) * fx), y: Math.round(H * (z - 1) * fy), width: W, height: H };
  await page.evaluate(() => dbg.aa(4));
  await titled(page);
  await stage(page, s);
  return { s, browser, page, errors, shoot: (quality) => page.screenshot({ type: 'jpeg', quality, clip }) };
}
const names = opt('only')?.split(',') ?? Object.keys(SHOTS);
if (mode === 'look' || mode === 'stills') {
  const cells = [];
  let last;
  for (const n of names) {
    await last?.close();
    const { s, browser, page, errors, shoot } = await set(n),
      N = Math.round(s.secs * FPS),
      at = mode === 'stills' ? [Math.round(s.still * FPS)] : [1, Math.round(N / 3), Math.round((2 * N) / 3), N];
    last = browser;
    for (let i = 1; i <= at.at(-1); i++) {
      await next(page, s.keys(i / FPS), at.includes(i));
      if (at.includes(i))
        cells.push({
          png: await shoot(88),
          label: mode === 'stills' ? `<b>${n}</b> · ${s.text}` : `${n} ${(i / FPS).toFixed(1)} s`,
        });
    }
    console.log(n, 'console errors', errors.length, errors.slice(0, 3).join('\n'));
  }
  mkdirSync(`captures/${out}`, { recursive: true });
  await sheet(last, cells, mode === 'stills' ? 3 : 4, `captures/${out}/sheet_${names[0]}.png`, 1900);
  await last.close();
}
/* one shot after the other into <folder>/shots, longer than needed */ if (mode === 'record')
  for (const n of names) {
    const { s, browser, page, errors, shoot } = await set(n),
      N = Math.round((s.secs + SPARE) * FPS),
      ff = spawn(
        'ffmpeg',
        [
          '-v',
          'error',
          '-y',
          '-f',
          'image2pipe',
          '-c:v',
          'mjpeg',
          '-framerate',
          `${FPS}`,
          '-i',
          '-',
          '-vf',
          `scale=out_color_matrix=bt709:out_range=tv,format=yuv420p`,
          ...TAGS,
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          '8',
          `${out}/shots/${n}.mp4`,
        ],
        { stdio: ['pipe', 'inherit', 'inherit'] },
      );
    let was = '',
      twice = 0;
    for (let i = 1; i <= N; i++) {
      await next(page, s.keys(i / FPS));
      const jpg = await shoot(97),
        now = createHash('md5').update(jpg).digest('hex');
      if (now === was) twice++;
      was = now;
      if (!ff.stdin.write(jpg)) await once(ff.stdin, 'drain');
    }
    ff.stdin.end();
    const [code] = await once(ff, 'close');
    console.log(
      `${n}: ${N} frames, ${twice} the same as the one before, console errors ${errors.length}`,
      errors.slice(0, 2).join('\n'),
    );
    await browser.close();
    if (code || errors.length) process.exitCode = 1;
  }
if (mode === 'film') {
  mkdirSync(`${out}/shots`, { recursive: true });
  const url = 'http://localhost:5192/',
    vite = spawn('npx', ['vite', '--port', '5192', '--strictPort'], { stdio: 'ignore', detached: true });
  try {
    for (let i = 0; i < 40 && !(await fetch(url).catch(() => null)); i++) await new Promise((f) => setTimeout(f, 250));
    /* two windows at once, no more: three have crashed the laptop */ const done = await Promise.all(
      [0, 1].map(async (k) => {
        const mine = names.filter((_, i) => i % 2 === k);
        if (!mine.length) return 0;
        const p = spawn('node', ['tools/trailer.mjs', 'record', out, `--only=${mine}`], {
          stdio: 'inherit',
          env: { HEADLESS: '1', ...process.env, URL: url },
        });
        return (await once(p, 'close'))[0];
      }),
    );
    if (done.some(Boolean)) throw new Error('a shot was not recorded cleanly');
  } finally {
    process.kill(-vite.pid);
  }
}
if (mode === 'film' || mode === 'cut') {
  const all = Object.entries(SHOTS),
    film = `${out}/trailer.mp4`,
    ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
  ff(
    ...all.flatMap(([n]) => ['-i', `${out}/shots/${n}.mp4`]),
    '-filter_complex',
    all.map(([, s], i) => `[${i}]trim=end_frame=${Math.round(s.secs * FPS)},setpts=PTS-STARTPTS[v${i}]`).join(';') +
      ';' +
      all.map((_, i) => `[v${i}]`).join('') +
      `concat=n=${all.length}[v]`,
    ...[
      '-map',
      '[v]',
      '-an',
      '-r',
      `${FPS}`,
      '-c:v',
      'libx264',
      '-profile:v',
      'high',
      '-pix_fmt',
      'yuv420p',
      '-preset',
      'slow',
      '-crf',
      '23',
      ...TAGS,
      '-movflags',
      '+faststart',
      film,
    ],
  );
  /* plays from start to end, and what it is */ ff('-i', film, '-f', 'null', '-');
  console.log(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-count_frames',
      '-show_entries',
      'stream=codec_type,codec_name,profile,width,height,pix_fmt,r_frame_rate,nb_read_frames:format=duration,size',
      '-of',
      'default=nw=1',
      film,
    ]).toString(),
  );
  /* the cover, where a video does not work */ ff('-ss', '2.4', '-i', `${out}/shots/wash.mp4`, '-frames:v', '1', `${out}/cover.png`);
  /* two pictures a second, in order */ ff(
    '-i',
    film,
    '-vf',
    'fps=2,scale=480:-1,tile=6x10:padding=4:color=0x333333',
    '-frames:v',
    '1',
    `${out}/contact-sheet.png`,
  );
  /* the last picture before every cut and the first after it */ const cuts = all
    .slice(0, -1)
    .map(([, s], i) => all.slice(0, i + 1).reduce((a, [, q]) => a + Math.round(q.secs * FPS), 0));
  ff(
    '-i',
    film,
    '-vf',
    `select='${cuts.map((c) => `eq(n,${c - 1})+eq(n,${c})`).join('+')}',scale=480:-1,tile=4x4:padding=4:color=0x333333`,
    '-frames:v',
    '1',
    '-fps_mode',
    'vfr',
    `${out}/cuts.png`,
  );
}
