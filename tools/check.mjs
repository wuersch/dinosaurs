// Everything that can be checked without playing: the rules, the tables, saves, and the same game twice. Exits with 1 if something is wrong. About 20 s.
// usage: check [--only=trace|tables|saves|senses|walker|men|map|way|lines|rock|sound|loader] [--accept]   (--accept: the game was changed on purpose, store its new trace in tools/trace.json)
import { chromium } from 'playwright-core';
import { execFile } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { MORE, URL_, readFileSync, writeFileSync } from './lib.mjs';
import { landMoved, landNow, madeWith, rockKey } from './rockkey.mjs';
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7),
  accept = process.argv.includes('--accept'),
  root = new URL('..', import.meta.url),
  src = (f) => readFileSync(new URL(f, root), 'utf8');
/* the loading page's pictures of him: painted anew beside everything else, and compared */ const painted =
  !only || only === 'loader'
    ? new Promise((r) =>
        execFile(process.execPath, ['tools/loader.mjs', '--check'], { cwd: root, env: { ...process.env, HEADLESS: '1' }, timeout: 90000 }, (e, o, f) =>
          r([!e, (o + f).trim().slice(-600)]),
        ),
      )
    : null;
let bad = 0;
const ok = (name, good, seen = '') => {
  if (!good) bad++;
  console.log(good ? 'ok  ' : 'BAD ', name, good ? '' : JSON.stringify(seen).slice(0, 700));
};
const browser = await chromium.launch({ channel: 'chrome', headless: true }),
  page = await browser.newPage({ viewport: { width: 640, height: 360 } }),
  errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.addInitScript(() => {
  window.requestAnimationFrame = () => 0;
});
/* time moves only through step() */ const start = async (more = '') => {
  await page.goto(URL_ + '?new&skip&steer=screen' + MORE + more);
  await page.waitForFunction(() => window.dbg, null, { polling: 100, timeout: 20000 });
};
await start();
const all = {
  /** fixed input: a run through the camp, a sneak, the swamp with a dive, a night, and far away from everybody */
  async trace() {
    await start();
    const now = await page.evaluate(() => {
      const g = dbg.game,
        S = { moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, act: false, own: false },
        out = {};
      const PARTS = [
        ['start', null, 600, { moveX: -0.5, moveY: 0.85, run: true }],
        ['camp', [-20, -27, 3.4, 10], 700, { moveX: -0.2, moveY: 1, run: true }],
        ['camp, back', null, 600, { moveX: 0.6, moveY: -0.8, run: true }],
        ['sneak', [-33, -30, 1.5, 11], 500, { moveX: 1, sneak: true, neckY: -0.6 }],
        ['swamp', [44, -12, 1, 10], 500, { moveX: 0.6, moveY: 0.2, neckY: 0.9 }],
        ['dive', null, 400, { moveX: 0.4, neckY: -1 }],
        ['up again', null, 700, { moveX: -0.7, moveY: 0.2, neckY: 0.8 }],
        ['night', [-16, -27, 3.4, 22], 700, { moveX: -0.4, moveY: 0.8, run: true }],
      ];
      for (const [name, at, steps, it] of PARTS) {
        if (at) {
          dbg.setTime(at[3]);
          dbg.teleport(at[0], at[1], at[2]);
        }
        g.override = { ...S, ...it };
        for (let i = 0; i < steps; i++) g.step(1 / 60);
        const r = dbg.report(),
          s = dbg.story;
        out[name] = {
          x: r.x,
          z: r.z,
          yaw: r.yaw,
          head: r.head,
          events: r.events,
          slice: r.slice,
          loot: s.loot.map((l) => [l.spot.id, l.at, l.p.x, l.p.z]),
          friend: [s.friend.mode, s.friend.w.x, s.friend.w.z],
        };
      }
      g.override = null;
      return out;
    });
    const file = new URL('trace.json', import.meta.url);
    if (accept || !existsSync(file)) {
      writeFileSync(file, JSON.stringify(now, null, 1) + '\n');
      console.log('stored a new trace');
      return;
    }
    const was = JSON.parse(readFileSync(file, 'utf8')),
      diff = (a, b, p = '') =>
        a && b && typeof a === 'object' && typeof b === 'object'
          ? [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => diff(a[k], b[k], p + '/' + k))
          : a === b
            ? []
            : [`${p}: ${a} -> ${b}`];
    for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) {
      const d = diff(was[k], now[k]);
      ok(`same game as before: ${k}`, !d.length, [d.length + ' differences', ...d.slice(0, 6)]);
    }
    await start();
  },
  async tables() {
    const r = await page.evaluate(async () => {
      const M = await import('/src/world/marsh.ts'),
        T = await import('/src/world/terrain.ts'),
        L = await import('/src/game/layout.ts'),
        F = await import('/src/world/lines.ts'),
        I = await import('/src/ui/icons.ts'),
        solid = dbg.game.world.obstacles.filter((o) => !o.push && !o.his),
        out = {};
      out.round = M.ROUND.map((a, i) => {
        const b = M.ROUND[(i + 1) % M.ROUND.length];
        let m = 9;
        for (let t = 0; t <= 1; t += 0.02) m = Math.min(m, T.depthAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t));
        return m;
      });
      out.deep = [...M.TRAPS, ...M.PADS].map((p) => T.depthAt(p.x, p.z));
      out.loot = L.LOOT.filter((l) => T.edgeAt(l.x, l.z) > 0.5).map((l) => [l.id, T.edgeAt(l.x, l.z)]);
      out.twice = L.LOOT.map((l) => l.id).filter((x, i, a) => a.indexOf(x) !== i);
      /* a cave and its window: whoever lives there stands at the sill */ const cave = (o) => L.CAVES.some((c) => o.h === c.h && Math.hypot(o.x - c.x, o.z - c.z) < c.r + 1);
      out.caves = solid.filter(cave).length;
      out.stops = L.PEOPLE.flatMap((p) =>
        [...p.day, ...p.night].flatMap((s) =>
          solid
            .filter((o) => !cave(o) && Math.hypot(s.x - o.x, s.z - o.z) < o.r + 0.32 * p.size)
            .map(() => [p.id, s.act, s.x, s.z]),
        ),
      );
      out.links = F.LINK.flatMap(([a, b]) => {
        const A = F.NODE[a],
          B = F.NODE[b],
          dx = B.x - A.x,
          dz = B.z - A.z;
        return solid
          .filter((o) => {
            const t = Math.min(1, Math.max(0, ((o.x - A.x) * dx + (o.z - A.z) * dz) / (dx * dx + dz * dz)));
            return o.big && Math.hypot(A.x + dx * t - o.x, A.z + dz * t - o.z) < o.r + 0.4;
          })
          .map((o) => [a, b, o.x, o.z]);
      });
      out.icons = Object.keys(I.ICONS);
      out.kinds = [...new Set(L.LOOT.map((l) => l.kind))];
      const G = await import('/src/game/gaze.ts');
      let sheet = null;
      const gaze = new G.Gaze({ add: (m) => (sheet = m) });
      for (let i = 0; i < 20; i++) gaze.set('w' + i, i * 3, 0, 0, 8, 1, 1, { blocks: [] });
      /* the third number is how strongly a corner is drawn: a fan is there if its first corner is */ const f =
        sheet.geometry.attributes.aFan.array;
      const each = 13 * 8 * 3;
      out.fans = Array.from({ length: 20 }, (_, i) => f[i * each + 2] > 0.9).filter(Boolean).length;
      return out;
    });
    const union = [
        ...src('src/ui/icons.ts')
          .match(/export type Icon =([^;]+);/)[1]
          .matchAll(/'([^']+)'/g),
      ].map((m) => m[1]),
      events = [...src('src/core/events.ts').matchAll(/'?([a-z]+(?:\.[a-z]+)?)'?: (?:\{|Record)/g)]
        .map((m) => m[1])
        .filter((e) => e !== 'counts'),
      doc = src('docs/AUDIO_EVENTS.md');
    ok('the raft has water under it all the way round', Math.min(...r.round) >= 0.7, r.round);
    ok('traps and frog pads are in deep water', Math.min(...r.deep) > 1.5, r.deep);
    ok('all loot can be walked to', !r.loot.length, r.loot);
    ok('no loot id twice', !r.twice.length, r.twice);
    ok('nobody has to stand inside something', !r.stops.length, r.stops);
    ok('three caves, two of them with a window', r.caves === 5, r.caves);
    ok("no large thing on the friend's ways", !r.links.length, r.links);
    ok(
      'every icon in the type is drawn, and the other way round',
      union.length === r.icons.length && union.every((k) => r.icons.includes(k)),
      [union.filter((k) => !r.icons.includes(k)), r.icons.filter((k) => !union.includes(k))],
    );
    const none = r.kinds.filter((k) => !r.icons.includes(k));
    ok('every kind of loot has an icon', !none.length, none);
    const mute = events.filter((e) => !doc.includes(e));
    ok(`all ${events.length} events are in AUDIO_EVENTS.md`, events.length > 30 && !mute.length, mute);
    ok('a fan for every pair of eyes, however many there are', r.fans === 20, r.fans);
  },
  async saves() {
    const r = await page.evaluate(async () => {
      const { readSave, fresh } = await import('/src/game/save.ts'),
        f = fresh(),
        without = (k) => {
          const c = { ...f };
          delete c[k];
          return c;
        },
        read = (s) => {
          try {
            return readSave(typeof s === 'string' ? s : JSON.stringify(s));
          } catch (e) {
            return 'throws ' + e.message;
          }
        },
        whole = (q) =>
          !!q?.state &&
          [
            [f, q.state],
            [f.jungle, q.state.jungle],
            [f.swamp, q.state.swamp],
          ].every(([a, b]) => Object.keys(a).every((k) => b[k] !== undefined && !Number.isNaN(b[k]))) &&
          q.state.swamp.pups.length === f.swamp.pups.length;
      const full = {
          ...f,
          clock: 21.5,
          jungle: {
            ...f.jungle,
            given: ['corn', 'fruit'],
            hat: 'worn',
            hatAt: [3, 4],
            pal: 'ally',
            rope: true,
            caught: 7,
            naps: 2,
          },
          learn: ['neck'],
          loot: [['corn', 'rug', 1, 2]],
          seconds: 99,
          swamp: { ...f.swamp, entered: true, pups: [2, 1, 0], found: ['choir'] },
          caves: { ...f.caves, bowl: 'hatched' },
        },
        out = {};
      out['comes back exactly as it was written'] =
        JSON.stringify(Object.entries(read(full).state).sort()) === JSON.stringify(Object.entries(full).sort());
      for (const k of Object.keys(f)) if (k !== 'v') out['playable without ' + k] = whole(read(without(k)));
      /* version 4 had the camp's fields at the top */ const { jungle, ...rest } = full;
      out['version 4 is carried over whole'] =
        JSON.stringify(
          Object.entries(read({ ...rest, ...jungle, v: 4, swamp: { ...full.swamp, tads: full.swamp.pups } }).state).sort(),
        ) === JSON.stringify(Object.entries(full).sort());
      for (const part of ['jungle', 'swamp'])
        out['playable with nonsense in ' + part] = whole(
          read({ ...f, [part]: Object.fromEntries(Object.keys(f[part]).map((k) => [k, '?'])) }),
        );
      out['playable with nonsense in every field'] = whole(
        read(Object.fromEntries(Object.keys(f).map((k) => [k, k === 'v' ? f.v : '?']))),
      );
      out['the star of the bats, who are gone, no longer counts, the others do'] =
        read({ ...full, caves: { ...full.caves, found: ['bats', 'prints'] } }).state.caves.found.join() === 'prints';
      out['playable with too few pups'] = whole(read({ ...f, swamp: { ...f.swamp, pups: [2] } }));
      out['loot in an unknown place is dropped'] =
        read({
          ...f,
          loot: [
            ['corn', 'orbit', 0, 0],
            ['stone', 'mouth', 0, 0],
          ],
        }).state.loot.length === 0;
      out['a newer save is left alone'] = read({ ...f, v: f.v + 1 }) === null;
      for (const s of ['{"v":3,', 'null', '7', '[]', '']) out['no save: ' + (s || 'empty')] = read(s) === null;
      return out;
    });
    for (const [k, v] of Object.entries(r)) ok('save: ' + k, v === true, v);
  },
  async map() {
    const r = await page.evaluate(async () => {
      const { Reveal } = await import('/src/world/terrain.ts'),
        a = new Reveal(),
        b = new Reveal(),
        c = new Reveal();
      a.splash(0, 0, 9, 1, 1);
      a.splash(30, -20, 5, 0.6, 1);
      b.unpack(a.pack());
      const N = Reveal.N,
        /* from before the swamp; whatever is there lies 64 rows further down since the caves */ H = 144,
        Y = 64 * N;
      let s = '',
        n = H * H;
      while (n > 0) {
        const k = Math.min(16, n);
        s += String.fromCharCode((15 << 4) | (k - 1));
        n -= k;
      }
      c.unpack(btoa(s));
      return {
        twice: a.pack() === b.pack() && a.pack().length > 40,
        old:
          c.v[Y] === 1 &&
          c.v[Y + (2 * H - 1) * N + 2 * H - 1] === 1 &&
          c.v[Y + 2 * H] === 0 &&
          c.v[Y + 2 * H * N] === 0 &&
          c.v[Y - N] === 0,
      };
    });
    ok('the painted map survives saving', r.twice);
    ok('a smaller map from before the swamp comes back in its place', r.old);
  },
  async senses() {
    const r = await page.evaluate(async () => {
      const { Senses } = await import('/src/game/senses.ts'),
        { heightAt } = await import('/src/world/terrain.ts'),
        { CAMP } = await import('/src/world/lines.ts'),
        X = CAMP.x,
        Z = CAMP.z + 6,
        g = heightAt(X, Z);
      const hero = (up, x = X) => {
          const p = (dz, y, w) => ({ x, y: g + y, z: Z + dz, w });
          return {
            spheres: [
              p(-0.6, 1.1, 0.85),
              p(0, 1.2, 0.95),
              p(0.6, 1.2, 0.85),
              p(0.9, 1.4, 0.4),
              p(1.0, up ? 3.6 : 1.2, 0.4),
              p(1.1, up ? 4.2 : 1.1, 0.55),
            ],
            neckY: up ? 1 : -1,
            neckX: 0,
            reachK: 0,
          };
        },
        bush = (x) => ({ x, z: Z, r: 2.2, h: 2.35 }),
        eye = { x: X - 7, y: g + 1.15, z: Z },
        E = Math.PI / 2,
        see = (s, h, yaw = E, range = 14) => s.see(eye, yaw, h, s.exposed(h, 0), range),
        open = new Senses([], []),
        hid = new Senses([bush(X)], []),
        out = {};
      const low = hero(false),
        high = hero(true),
        o = hid.exposed(low, 0),
        u = hid.exposed(high, 0);
      out['neck down in a bush: nothing shows'] = [o.body === 0 && o.head === 0, o];
      out['neck up in a bush: only the head shows'] = [u.body === 0 && u.head === 1, u];
      const run = hid.exposed(low, 4);
      out['running through a bush gives him away'] = [run.body > 0.5, run];
      const a = see(open, low);
      out['seen in the open'] = [a.body > 0.3, a];
      const b = see(open, low, -E);
      out['not seen from behind'] = [b.body === 0 && b.head === 0, b];
      const c = see(open, low, E, 6);
      out['not seen beyond the range'] = [c.body === 0, c];
      const rock = new Senses([], [{ x: X - 3.5, z: Z, r: 2.2, h: 6 }]),
        d = see(rock, high);
      out['a tall rock hides all of him'] = [d.body === 0 && d.head === 0, d];
      const p = see(new Senses([bush(X - 3)], []), low),
        q = see(new Senses([bush(X - 3)], []), high);
      out['a bush in between hides what is low'] = [p.body < a.body * 0.5, p];
      out['and not a raised head'] = [q.head > 0, q];
      return out;
    });
    for (const [k, [v, x]] of Object.entries(r)) ok('sight: ' + k, v, x);
  },
  async walker() {
    const r = await page.evaluate(async () => {
      const { Walker } = await import('/src/game/walker.ts'),
        { CAMP } = await import('/src/world/lines.ts'),
        X = CAMP.x,
        Z = CAMP.z,
        wall = Array.from({ length: 9 }, (_, i) => ({ x: X - 4 + i, z: Z, r: 0.7 })),
        go = (solid, x, z) => {
          const w = new Walker(X, Z - 4, 0.35, solid);
          let t = 0,
            in_ = 0;
          while (t < 40 && !w.go(x, z, 1.4, 1 / 60)) {
            t += 1 / 60;
            for (const o of solid) in_ = Math.max(in_, o.r + w.r - Math.hypot(w.x - o.x, w.z - o.z));
          }
          return { t, left: w.dist(x, z), in_ };
        };
      return { straight: go([], X, Z + 4), wall: go(wall, X, Z + 4), inside: go([{ x: X, z: Z + 4, r: 1.5 }], X, Z + 4) };
    });
    ok('walks straight there', r.straight.t < 8 && r.straight.left < 0.3, r.straight);
    ok('finds the way round a wall', r.wall.t < 25 && r.wall.left < 0.3 && r.wall.in_ < 0.1, r.wall);
    ok('stops beside a place that is taken', r.inside.t < 39 && r.inside.left < 2.6, r.inside);
  },
  async men() {
    const r = await page.evaluate(async () => {
      const { Caveman, RULES } = await import('/src/game/caveman.ts'),
        { PEOPLE } = await import('/src/game/layout.ts'),
        { Bus } = await import('/src/core/events.ts'),
        { Rng } = await import('/src/core/rng.ts'),
        { CAMP } = await import('/src/world/lines.ts'),
        X = CAMP.x,
        Z = CAMP.z + 8,
        out = {};
      const scene = (id, d, o = {}) => {
          const m = new Caveman(
            { ...PEOPLE.find((p) => p.id === id), day: [{ x: X, z: Z, act: o.act ?? 'stand', t: 999, yaw: 0 }] },
            [],
            new Bus(),
            new Rng(3),
          );
          m.act = o.act ?? 'stand';
          const s = {
            m,
            t: 0,
            sight: { body: 1, head: 1 },
            caught: 0,
            modes: [],
            ctx: {
              time: 0,
              night: false,
              hero: { pos: { x: X, y: 0, z: Z + d }, neckY: 0 },
              ex: { body: 1, head: 1 },
              speed: 2,
              senses: { covers: [], see: () => s.sight },
              light: () => 1,
              odd: o.odd ?? 1,
              busy: false,
              men: [m],
              decoy: null,
              missing: () => false,
              caught: () => {
                s.caught++;
                m.set('shrug');
              },
              safe: false,
              out: false,
              inside: true,
              away: 0,
              beyond: () => false,
              robbed: false,
              shut: false,
            },
            run(sec, until) {
              const from = this.t;
              while (this.t - from < sec) {
                this.t += 1 / 60;
                this.ctx.time = this.t;
                m.update(1 / 60, this.ctx);
                if (this.modes.at(-1) !== m.mode) this.modes.push(m.mode);
                if (until?.()) return true;
              }
              return false;
            },
          };
          return s;
        },
        hunts = (s) => s.modes.some((q) => ['alarm', 'chase', 'lunge'].includes(q));
      {
        const s = scene('sweeper', 9),
          full = 1 / (1.2 * RULES.notice);
        s.sight = { body: 1, head: 1 };
        const a = s.run(9, () => s.m.mode === 'alarm');
        out['in full view the alarm comes when it should'] = [a && Math.abs(s.t - full) < 0.3, [s.t, full, s.modes]];
        const c = s.run(3, () => s.m.mode === 'chase');
        out['then he gives chase'] = [c, s.modes];
        s.sight = { body: 0, head: 0 };
        s.ctx.ex = { body: 0, head: 0 };
        s.ctx.hero.pos.x += 14;
        const f = s.run(12, () => s.m.mode === 'search');
        out['out of sight he searches'] = [f, s.modes];
        const e = s.run(20, () => s.m.mode === 'routine');
        out['and gives up'] = [e, s.modes];
      }
      {
        const s = scene('sweeper', 3);
        s.run(12, () => s.caught);
        out['whoever stays put is caught'] = [s.caught === 1, s.modes];
      }
      {
        const s = scene('sweeper', 6);
        s.run(9, () => s.m.mode === 'chase');
        s.ctx.safe = true;
        s.run(0.2);
        out['no chase where he is safe'] = [s.m.mode === 'shrug', s.modes];
      }
      {
        const s = scene('sweeper', 6);
        s.run(9, () => s.m.mode === 'chase');
        s.ctx.out = true;
        s.ctx.inside = false;
        s.ctx.hero.pos.z += 12;
        s.ctx.beyond = (x, z) => z > Z + 9;
        s.ctx.away = 11;
        out['at the line he waves his arms for as long as the big one stands there'] = [s.run(12, () => s.m.mode === 'shoo') && !s.run(20, () => s.m.mode !== 'shoo'), s.modes];
        s.ctx.away = 15;
        s.run(12, () => s.m.mode === 'routine');
        const n = s.modes.length;
        s.run(30);
        out['then he shrugs, goes home and is quiet as long as he stays out'] = [s.modes.includes('shoo') && s.m.mode === 'routine' && s.modes.length === n && !s.caught, s.modes];
        s.ctx.out = false;
        s.ctx.away = 0;
        s.ctx.inside = true;
        s.ctx.beyond = () => false;
        s.ctx.hero.pos.z -= 14;
        out['when he comes in again it begins again'] = [s.run(12, () => s.m.mode === 'alarm'), s.modes];
      }
      {
        const s = scene('kid', 5);
        s.run(30);
        out['the kid adores him and never raises the alarm'] = [!hunts(s) && s.modes.includes('adore'), s.modes];
      }
      {
        const s = scene('sweeper', 6, { odd: 0 });
        s.run(20);
        out['the wig works from a distance'] = [!hunts(s) && s.modes.includes('greet'), s.modes];
      }
      {
        const s = scene('sweeper', 2.4, { odd: 0 });
        s.run(12);
        out['and not from close by'] = [hunts(s), s.modes];
      }
      const steps = (r, d) => {
        const s = scene('sweeper', 30, { act: 'sleep' });
        s.sight = { body: 0, head: 0 };
        s.run(1);
        const slept = s.m.asleep;
        for (let i = 0; i < 8; i++) {
          s.m.hear(X, Z + d, r, false);
          s.run(0.42);
        }
        return [slept, s.modes];
      };
      {
        const [a, q] = steps(3.6, 1.5);
        out['walking past does not wake him'] = [a && q.length === 1, q];
      }
      {
        /* they have wool over their ears, all of them */ const [a, q] = steps(8.5, 2);
        out['nor does running past'] = [a && q.length === 1, q];
      }
      return out;
    });
    for (const [k, [v, x]] of Object.entries(r)) ok('men: ' + k, v, x);
  },
};
/* whoever follows the pointer arrives: along the ways, through the caves, never through rock */ all.way = async () => {
  const r = await page.evaluate(async () => {
    const S = await import('/src/world/stone.ts'),
      T = await import('/src/world/terrain.ts'),
      { BOWL } = await import('/src/world/lines.ts'),
      croc = { x: 46, z: -25 },
      drum = { x: -21.7, z: -42.8 },
      out = {},
      walk = (a, b) => {
        let p = { ...a };
        for (let i = 0; i < 400; i++) {
          const q = S.lead(p, b) ?? b,
            d = Math.hypot(q.x - p.x, q.z - p.z);
          if (q === b && (d < 2 || b !== BOWL)) return d < 2 || Math.hypot(b.x - p.x, b.z - p.z) < 45 ? 'there' : [p.x, p.z];
          p = { x: p.x + (q.x - p.x) / d, z: p.z + (q.z - p.z) / d };
          if (p.z < -60 && T.edgeAt(p.x, p.z) > 1.2) return ['off the land', p.x, p.z];
          if (T.pondDist(p.x, p.z) < 0) return ['through the pond', p.x, p.z];
        }
        return ['round and round', p.x, p.z];
      };
    for (const [n, a, b] of [
      ['nest to bowl', { x: 0, z: 0 }, BOWL],
      ['nest to swamp', { x: 0, z: 0 }, croc],
      ['swamp to nest', { x: 36, z: -8 }, { x: 0, z: 0 }],
      ['caves to nest', { x: 16, z: -75 }, { x: 0, z: 0 }],
      ['caves to the drum', { x: 16, z: -75 }, drum],
      ['steps to bowl', { x: 24, z: -76 }, BOWL],
      ['swamp to bowl', { x: 28, z: -41 }, BOWL],
      ['hall to swamp', { x: 24, z: -98 }, croc],
      ['outlook to swamp', { x: 61, z: -97 }, croc],
      ['outlook to drum', { x: 61, z: -97 }, drum],
    ])
      out[n] = walk(a, b);
    return out;
  });
  for (const [k, v] of Object.entries(r)) ok('pointer: ' + k, v === 'there', v);
};
/* the ways and the water: every way begins and ends at a place or on another way, crosses water only at a ford, and nothing solid stands in it. Last, because it opens the caves */ all.lines =
  async () => {
    const r = await page.evaluate(async () => {
      dbg.story.caves.stage({ fed: true, open: true, told: true });
      return (await import('/src/dev/atlas.ts')).faults(dbg.game.world.obstacles.filter((o) => !o.push && !o.his), dbg.game.world.items);
    });
    for (const q of r) ok(`lines: ${q.id}: ${q.text}`, false);
    if (!r.length) ok('lines: every way and all the water is as it should be', true);
  };
/* the mountain is made ahead */ all.rock = async () => {
  ok('rock.bin fits rock.ts and lines.ts (else: node tools/rock.mjs)', madeWith() === rockKey());
  ok('warm.bin fits warmrock.ts (else: node tools/rock.mjs --of=warm)', madeWith('warm') === rockKey('warm'));
  ok('wall.bin fits face.ts (else: node tools/rock.mjs --of=wall)', madeWith('wall') === rockKey('wall'));
  for (const [of, how] of [
    ['rock', ''],
    ['warm', ' --of=warm'],
  ]) {
    const n = landMoved(of, await landNow(page, of));
    ok(`${of}.bin was made on the ground there is now (else: node tools/rock.mjs${how}, and compare pictures)`, !n, `${n} places differ`);
  }
};
/* every sound in the game has its entry in the ledger, and every entry its file */ all.sound = async () => {
  const doc = readFileSync(new URL('../docs/SOUND.md', import.meta.url), 'utf8'),
    rows = doc.slice(doc.indexOf('<!-- ledger'), doc.indexOf('<!-- /ledger')).split('\n').filter((l) => l.startsWith('| `')).map((l) => l.split('|').slice(1, -1).map((q) => q.trim())),
    files = readdirSync(new URL('../public/sound/', import.meta.url)).filter((f) => !f.startsWith('.')),
    used = new Set(Object.values(JSON.parse(readFileSync(new URL('../src/audio/takes.json', import.meta.url), 'utf8'))).map((t) => t.file)),
    credits = readFileSync(new URL('../src/game/front.ts', import.meta.url), 'utf8'),
    named = rows.map((q) => q[0].slice(1, -1)),
    /* the exceptions to CC0, by Michael's word */ by = { 321971: 'by', 636955: 'by-nc' },
    free = (id, licence) => by[id] && licence.includes(`(https://creativecommons.org/licenses/${by[id]}/4.0/)`),
    notice = readFileSync(new URL('../public/licenses.txt', import.meta.url), 'utf8');
  ok(`ledger: every sound file has an entry (${files.length} files)`, files.every((f) => named.includes(f)), files.filter((f) => !named.includes(f)));
  ok(`ledger: every entry has a file, once (${rows.length} entries)`, rows.length > 0 && named.every((f, i) => files.includes(f) && named.indexOf(f) === i), named.filter((f) => !files.includes(f)));
  ok('ledger: the game plays these files and no others', files.every((f) => used.has(f)) && [...used].every((f) => files.includes(f)));
  const fault = rows.filter(([, id, title, author, licence, date, from, changed]) => !(/^\d+$/.test(id) && title.includes(`/sounds/${id}/)`) && (/\(https?:\/\/creativecommons\.org\/publicdomain\/zero\/1\.0\/\)/.test(licence) || free(id, licence)) && /^20\d\d-\d\d-\d\d$/.test(date) && from.startsWith(`\`${id}__${author.toLowerCase()}__`) && changed));
  ok('ledger: every entry is whole, CC0 or one of the two that Michael allowed, and its original file bears its number and author', !fault.length, fault.map((q) => q[0]));
  ok('not CC0: author, page, licence and what was changed stand in the notice that is published with the game', rows.filter((q) => !q[4].includes('/zero/')).every(([, id, , author]) => new RegExp(`by ${author}\\n\\S+/sounds/${id}/\\nlicensed under CC ${by[id]?.toUpperCase()} 4\\.0, https://creativecommons\\.org/licenses/${by[id]}/4\\.0/\\n(.*\\n)?Changes: `).test(notice)));
  ok('every sound file stands in that notice with its author and page', rows.every(([file, id, , author]) => notice.includes(`sound/${file.slice(1, -1)}`) && notice.includes(`by ${author}\n`) && notice.includes(`/sounds/${id}/`)), rows.filter(([file]) => !notice.includes(`sound/${file.slice(1, -1)}`)).map((q) => q[0]));
  ok('credits: every author of a sound is named, nobody else, and the page leads to the notice', rows.every((q) => credits.includes(`'${q[3]}'`)) && credits.match(/names: \[(.*?)\]/)[1].split(',').length === new Set(rows.map((q) => q[3])).size && credits.includes("href: '/licenses.txt'"), rows.filter((q) => !credits.includes(`'${q[3]}'`)).map((q) => q[3]));
};
all.loader = async () => ok('the dinosaur on the loading page is the one in the game (else: node tools/loader.mjs)', ...(await painted));
if (only && !all[only]) {
  console.log('no such check:', only, '| there are', Object.keys(all).join(' '));
  process.exit(1);
}
for (const [k, f] of Object.entries(all)) if (!only || k === only) await f();
ok('no console errors', !errors.length, errors);
console.log(bad ? `${bad} wrong` : 'all fine');
await browser.close();
process.exit(bad ? 1 : 0);
