// Watches everybody in the camp, with him far away and then standing at eight spots around and in it, and lists odd behaviour: turning on the spot, walking without getting anywhere, marching in place at a stop. usage: camp [game minutes per spot=4]
import { open } from './lib.mjs';
import { CAMP } from '../src/world/lines.ts';
const MIN = Number(process.argv[2] ?? 4),
  SPOTS = [null, [7.6, 8.5], [6.2, 9.6], [11.2, 4.6], [-2.6, 9.4], [-10.2, 7.8], [-13.4, 1.2], [5.2, -10.6], [4.6, 3.9]];
const watch = async (spots) => {
  const { browser, page, errors } = await open({ query: '?skip&new', w: 960, h: 540 }),
    out = await page.evaluate(
      ([MIN, spots, CAMP]) => {
        const all = {};
        for (const spot of spots)
          for (const sneak of spot ? [true, false] : [false]) {
            const g = dbg.game,
              s = dbg.story,
              W = 180 /* 3 s */,
              D = 1 / 60,
              hist = s.men.map(() => []),
              odd = {};
            dbg.freeze();
            if (spot) dbg.trial(spot[0] + CAMP.x, spot[1] + CAMP.z);
            dbg.force({ moveX: 0, moveY: 0, neckX: 0, neckY: sneak ? -0.8 : 0, sneak, run: false, camX: 0, act: false });
            for (let i = 0; i < MIN * 3600; i++) {
              g.step(D);
              g.frames++;
              if (i % 2) continue;
              s.men.forEach((m, n) => {
                const h = hist[n],
                  p = h.at(-1),
                  dy = p ? Math.atan2(Math.sin(m.w.yaw - p.yaw), Math.cos(m.w.yaw - p.yaw)) : 0;
                h.push({ yaw: m.w.yaw, dy, x: m.w.x, z: m.w.z, act: m.act, mode: m.mode, sp: m.w.speed });
                if (h.length > W / 2) h.shift();
                if (h.length < W / 2 || i % 60) return;
                const turned = h.reduce((a, q) => a + Math.abs(q.dy), 0),
                  box =
                    Math.max(...h.map((q) => q.x)) -
                    Math.min(...h.map((q) => q.x)) +
                    Math.max(...h.map((q) => q.z)) -
                    Math.min(...h.map((q) => q.z)),
                  walks = h.filter((q) => q.act === 'walk' || q.sp > 0.12).length / h.length,
                  flips = h.filter((q, k) => k && q.act !== h[k - 1].act).length;
                const why =
                  turned > 5 && box < 2 ? 'spins' : walks > 0.9 && box < 0.8 ? 'walks nowhere' : flips > 5 ? 'flickers' : '';
                if (!why) return;
                const q = s.men[n],
                  st = q.plan[q.stop],
                  k = `${q.p.id} ${why} ${q.mode} stop ${q.stop} ${st.act} clock~${Math.round(g.clock / 6) * 6}`,
                  o = (odd[k] ??= {
                    seconds: 0,
                    at: [+(m.w.x - CAMP.x).toFixed(1), +(m.w.z - CAMP.z).toFixed(1)],
                    goal: [+(st.x - CAMP.x).toFixed(1), +(st.z - CAMP.z).toFixed(1)],
                  });
                o.seconds++;
              });
            }
            for (const k in odd) if (odd[k].seconds < 2) delete odd[k];
            /* a quick look round is no oddity */ if (Object.keys(odd).length)
              all[`him at ${spot ?? 'home'}${sneak ? ' sneaking' : ''}, caught ${s.counts.caught}`] = odd;
          }
        return all;
      },
      [MIN, spots, CAMP],
    );
  await browser.close();
  return { out, errors };
};
const { out, errors } = await watch(SPOTS),
  odd = Object.keys(out).length;
for (const [k, v] of Object.entries(out)) console.log(k, JSON.stringify(v));
console.log(
  odd ? `${odd} odd places` : `nothing odd in ${MIN} game minutes per spot`,
  '| console errors',
  errors.length,
  errors.join('\n').slice(0, 800),
);
process.exit(odd ? 1 : 0);
