// A player made of real key presses and mouse moves. It may look at the game state, as eyes would, but never calls a game function.
import { open } from './lib.mjs';
export async function player(query = '', o = {}) {
  const { browser, page, errors } = await open({ query, ...o }), held = new Set(), k = page.keyboard, wait = (ms) => page.waitForTimeout(ms), W = o.w ?? 1920, H = o.h ?? 1080;
  const key = async (c, on) => { if (on && !held.has(c)) { held.add(c); await k.down(c); } else if (!on && held.has(c)) { held.delete(c); await k.up(c); } };
  const see = () => page.evaluate(() => { const r = dbg.report(), h = dbg.game.hero, s = dbg.game.slice; return { x: r.x, z: r.z, yaw: r.yaw, neckY: r.neckY, speed: r.speed, cam: dbg.game.rig.yaw, blocked: r.blocked, busy: s.busy, head: r.head, s: r.slice, friend: { x: s.friend.w.x, z: s.friend.w.z, mode: s.friend.mode }, t: dbg.game.time, clock: dbg.game.clock, exposed: s.senses.exposed(h, r.speed) }; });
  const stop = async () => { for (const c of [...held]) await key(c, false); };
  const steer = async (s, x, z, { run = false, sneak = false } = {}) => { const a = Math.atan2(x - s.x, z - s.z) - s.cam, dx = Math.sin(a), dz = Math.cos(a); await key('d', dx > 0.38); await key('a', dx < -0.38); await key('s', dz > 0.38); await key('w', dz < -0.38); await key('Shift', run); await key('Space', sneak); };
  /** walk to a point; ends on arrival, on `until`, or when time is up. Goes round what blocks him like a person would: a few steps to the side. */
  const goto = async (x, z, q = {}) => { const { near = 0.7, max = 45, until, each } = q, t0 = Date.now(); let side = 0, sideT = 0, last = null, still = 0; while (Date.now() - t0 < max * 1000) { const s = await see(); if (until?.(s)) { await stop(); return 'until'; } await each?.(s); if (Math.hypot(s.x - x, s.z - z) < near) { if (!q.flow) await stop(); return 'there'; } if (last && Math.hypot(s.x - last.x, s.z - last.z) < 0.02 && !s.busy) still++; else still = 0; last = s; if (still > 9) { side = side > 0 ? -1.4 : 1.4; sideT = 12; still = 0; } let tx = x, tz = z; if (sideT-- > 0) { const a = Math.atan2(x - s.x, z - s.z) + side; tx = s.x + Math.sin(a) * 5; tz = s.z + Math.cos(a) * 5; } await steer(s, tx, tz, typeof q.how === 'function' ? q.how(s) : q); await wait(45); } await stop(); return 'time'; };
  /** neck: -1..1 each way, by mouse */
  const neck = (nx, ny) => page.mouse.move(W / 2 + (nx * W) / 2, H / 2 - (ny * H) / 2, { steps: 6 });
  const tap = async (c = 'e', ms = 90) => { await k.down(c); await wait(ms); await k.up(c); };
  return { browser, page, errors, see, goto, neck, tap, stop, wait, key, steer };
}
