// A player made of real key presses and mouse moves. It may look at the game state, as eyes would, but never calls a game function.
import { open, MOUTH, SNEAK } from './lib.mjs';
export async function player(query = '', o = {}) {
  const { browser, page, errors } = await open({ query, ...o }),
    held = new Set(),
    k = page.keyboard,
    wait = (ms) => page.waitForTimeout(ms),
    W = o.w ?? 1920,
    H = o.h ?? 1080;
  const key = async (c, on) => {
    if (on && !held.has(c)) {
      held.add(c);
      await k.down(c);
    } else if (!on && held.has(c)) {
      held.delete(c);
      await k.up(c);
    }
  };
  const see = () =>
    page.evaluate(() => {
      const r = dbg.report(),
        h = dbg.game.hero,
        s = dbg.story;
      return {
        x: r.x,
        z: r.z,
        yaw: r.yaw,
        neckY: r.neckY,
        speed: r.speed,
        cam: dbg.game.rig.yaw,
        blocked: r.blocked,
        busy: s.busy,
        head: r.head,
        s: r.slice,
        friend: { x: s.friend.w.x, z: s.friend.w.z, mode: s.friend.mode },
        t: dbg.game.time,
        clock: dbg.game.clock,
        exposed: s.senses.exposed(h, r.speed),
      };
    });
  const stop = async () => {
    for (const c of [...held]) await key(c, false);
  };
  const steer = async (s, x, z, { run = false, sneak = false } = {}) => {
    const a = Math.atan2(x - s.x, z - s.z) - s.cam,
      dx = Math.sin(a),
      dz = Math.cos(a);
    await key('d', dx > 0.38);
    await key('a', dx < -0.38);
    await key('s', dz > 0.38);
    await key('w', dz < -0.38);
    await key('Shift', run);
    await key(SNEAK, sneak);
  };
  /** walk to a point; ends on arrival, on `until`, or when time is up. Goes round what blocks him like a person would: a few steps to the side. */
  const goto = async (x, z, q = {}) => {
    const { near = 0.7, max = 45, until, each } = q,
      t0 = Date.now();
    let side = 0,
      sideT = 0,
      last = null,
      still = 0;
    while (Date.now() - t0 < max * 1000) {
      const s = await see();
      if (until?.(s)) {
        await stop();
        return 'until';
      }
      await each?.(s);
      if (Math.hypot(s.x - x, s.z - z) < near) {
        if (!q.flow) await stop();
        return 'there';
      }
      if (last && Math.hypot(s.x - last.x, s.z - last.z) < 0.02 && !s.busy) still++;
      else still = 0;
      last = s;
      if (still > 9) {
        side = side > 0 ? -1.4 : 1.4;
        sideT = 12;
        still = 0;
      }
      let tx = x,
        tz = z;
      if (sideT-- > 0) {
        const a = Math.atan2(x - s.x, z - s.z) + side;
        tx = s.x + Math.sin(a) * 5;
        tz = s.z + Math.cos(a) * 5;
      }
      await steer(s, tx, tz, typeof q.how === 'function' ? q.how(s) : q);
      await wait(45);
    }
    await stop();
    return 'time';
  };
  /** the way round what stands about, as eyes would find it: corner points from here to there */
  const plan = (x, z) =>
    page.evaluate(
      async ([x, z]) => {
        const T = await import('/src/world/terrain.ts'),
          h = dbg.game.hero.pos,
          solid = dbg.game.world.obstacles.filter((o) => !o.push),
          c = 0.4,
          W = 1.05,
          N = 640,
          free = (a, b, w) =>
            T.edgeAt(a, b) < -0.2 && solid.every((o) => Math.abs(o.x - a) > o.r + w || Math.hypot(o.x - a, o.z - b) > o.r + w),
          I = (v) => Math.round(v / c) + N / 2,
          V = (i) => (i - N / 2) * c,
          memo = new Map(),
          ok = (i, j) => {
            const k = i * N + j;
            if (!memo.has(k)) memo.set(k, free(V(i), V(j), W));
            return memo.get(k);
          };
        const s = I(h.x) * N + I(h.z),
          prev = new Map([[s, -1]]),
          q = [s];
        let best = s,
          bd = Infinity;
        for (let n = 0; n < q.length; n++) {
          const k = q[n],
            i = Math.floor(k / N),
            j = k % N,
            d = Math.hypot(V(i) - x, V(j) - z);
          if (d < bd) {
            bd = d;
            best = k;
          }
          if (d < 0.35) break;
          for (const [a, b] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1],
          ]) {
            const m = (i + a) * N + j + b;
            if (
              prev.has(m) ||
              !(ok(i + a, j + b) || (Math.hypot(V(i + a) - h.x, V(j + b) - h.z) < 1.5 && free(V(i + a), V(j + b), 0.6)))
            )
              continue;
            prev.set(m, k);
            q.push(m);
          }
        }
        const path = [];
        for (let k = best; k !== -1; k = prev.get(k)) path.unshift([V(Math.floor(k / N)), V(k % N)]);
        const see = (a, b) => {
          const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          for (let t = 0; t <= L; t += 0.3)
            if (!free(a[0] + ((b[0] - a[0]) * t) / L, a[1] + ((b[1] - a[1]) * t) / L, W - 0.1)) return false;
          return true;
        };
        const out = [];
        let at = 0;
        while (at < path.length - 1) {
          let n = path.length - 1;
          while (n > at + 1 && !see(path[at], path[n])) n--;
          out.push(path[n]);
          at = n;
        }
        return bd < 1.6 ? out : null;
      },
      [x, z],
    );
  /** neck: -1..1 each way, by mouse */
  const neck = (nx, ny) => page.mouse.move(W / 2 + (nx * W) / 2, H / 2 - (ny * H) / 2, { steps: 6 });
  const tap = async (c = MOUTH, ms = 90) => {
    const n = await page.evaluate(() => dbg.game.frames);
    await k.down(c);
    await wait(ms);
    /* the key is read once a picture: on a busy machine a short tap would fall between two of them */ await page
      .waitForFunction((n) => dbg.game.frames > n + 1, n, { timeout: 2000 })
      .catch(() => {});
    await k.up(c);
  };
  /** stand so that his lowered head is over a place on the ground (or level with a pair of hands: ny), facing it. from: heading in which he stands off it */
  const over = async (go, x, z, from, ny = -1, off = 2.75) => {
    const s = Math.sin(from),
      c = Math.cos(from);
    for (let i = 0; i < 5; i++) {
      await go(x + s * (off + 1.7), z + c * (off + 1.7), { near: 0.5 });
      await go(x + s * off, z + c * off, { near: 0.45 });
      const q = await see(),
        a = Math.atan2(x - q.x, z - q.z) - q.yaw;
      if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.4) break;
    }
    await neck(0, ny);
  };
  /** is his lowered head over that place? The game takes what he gives from up to 1.8 m beside it and 2.1 m above; a little less, because the head sways */
  const headOver = (x, z) =>
    page.evaluate(
      ([x, z]) => {
        const h = dbg.game.hero.spheres[5];
        return Math.hypot(h.x - x, h.z - z) < 1.5 && h.y - dbg.game.hero.pos.y < 1.9;
      },
      [x, z],
    );
  return { browser, page, errors, see, plan, goto, neck, tap, stop, wait, key, steer, over, headOver };
}
