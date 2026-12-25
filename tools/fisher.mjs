// Eight ways to play against the fisherman, four times 45 s each, fixed steps. Staying put should end in the net, swimming off should not. usage: fisher [metres from the raft = 5]
import { open } from './lib.mjs';
const { browser, page, errors } = await open({
  query: `?skip&new&steer=screen&dd=${process.argv[2] ?? 5}`,
  w: 640,
  h: 360,
  steady: true,
});
console.log(
  await page.evaluate(() => {
    const g = dbg.game,
      s = dbg.story,
      m = s.swamp,
      f = m.man;
    g.frozen = true;
    const N = { moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, act: false, own: false };
    const P = {
      // each gets time, under, breath; returns intent
      'peeks 0.8 s, dives 3 s, stays': (t) => ({ neckY: t % 3.8 < 0.8 ? 0.9 : -1 }),
      'peeks 0.8 s, dives 6 s, stays': (t) => ({ neckY: t % 6.8 < 0.8 ? 0.9 : -1 }),
      'peeks 2 s, dives 3 s, stays': (t) => ({ neckY: t % 5 < 2 ? 0.9 : -1 }),
      'dives when the net is raised, stays': (t) => ({
        neckY: ['aim', 'throw', 'lurk'].includes(f.mood) && m.breath > 0.1 ? -1 : 0.9,
      }),
      'dives when alarmed, swims off 5 s': (t, S) => {
        if ((f.hunting || f.mood === 'alarm') && S.d === undefined) S.d = t;
        if (S.d !== undefined && t - S.d > 7) S.d = undefined;
        return S.d !== undefined && t - S.d < 5 && m.breath > 0.12
          ? { neckY: -1, moveX: -0.9, moveY: -0.3, run: true }
          : { neckY: 0.6 };
      },
      'ducks at the net and leaves the ring': (t) => {
        const n = ['aim', 'throw'].includes(f.mood);
        return n && m.breath > 0.05
          ? { neckY: -1, moveX: -1, run: false }
          : f.mood === 'lurk' && m.breath > 0.3
            ? { neckY: -1, moveX: -1 }
            : { neckY: 0.6 };
      },
      'head up, never ducks': () => ({ neckY: 0.9 }),
      'low and still': () => ({ neckY: -0.12 }),
    };
    const out = [];
    for (const d of [+new URLSearchParams(location.search).get('dd') || 5])
      for (const [n, pol] of Object.entries(P)) {
        let net = 0,
          dod = 0,
          al = 0,
          T = 0,
          first = [];
        for (let k = 0; k < 4; k++) {
          dbg.setTime(10);
          s.S.jungle.ate = true;
          m.mute();
          m.heron.t = -999;
          f.x = 52.5 + k * 0.4;
          f.z = -12.8;
          f.mood = 'fish';
          f.t = 0;
          f.look = -Math.PI / 2;
          f.sus = 0;
          f.rest = 0;
          f.tries = 0;
          dbg.teleport(52.5 - d, -12.8 + k * 0.5, 0);
          const c0 = { ...m.counts };
          let S = {},
            was = '',
            gone = 0;
          for (let i = 0; i < 60 * 45; i++) {
            const t = i / 60;
            g.override = { ...N, ...pol(t, S) };
            g.rig.yaw = 0;
            g.step(1 / 60);
            T += 1 / 60;
            if (f.mood !== was) {
              if (f.mood === 'alarm') al++;
              was = f.mood;
            }
            if (m.counts.netted > c0.netted) {
              net++;
              first.push(t.toFixed(0));
              break;
            }
          }
          dod += m.counts.nets - c0.nets;
        }
        out.push(`d ${d} ${n.padEnd(38)} netted ${net}/4 after ${first.join(',') || '-'} s | alarms ${al} | nets thrown ${dod}`);
      }
    return out.join('\n');
  }),
  '\nconsole errors',
  errors.length,
);
await browser.close();
