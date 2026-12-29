// The bread by day with real keys, from the open gate to the window and out again, played in three ways: `walk` straight there as he is, `sneak` from reed to reed with his neck down, waiting for the sweeper to turn away, `wig` straight there with the wig on. Prints for each try whether he has the bread, and who caught him where. usage: bread --way=walk|sneak|wig [--n=4] [--rate=2] [--hour=10]; one way per window, two windows at most
import { player } from './bot.mjs';
import { MOUTH } from './lib.mjs';
import { CAMP } from '../src/world/lines.ts';
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d,
  WAY = arg('way', 'walk'),
  N = +arg('n', 4),
  RATE = +arg('rate', 2),
  HOUR = +arg('hour', 10),
  b = await player(`?new&skip&rate=${RATE}`, { w: 800, h: 500 }),
  { page, see } = b,
  C = (x, z) => [CAMP.x + x, CAMP.z + z],
  wait = (ms) => b.wait(ms / RATE),
  hush = WAY === 'sneak',
  /* the reeds on the way, and the open ways between */ IN = hush ? [C(8, 9.4), C(6.2, 9.6), C(-2.6, 9.4), C(-10.2, 7.8), C(-15.2, 4)] : [C(8, 9), C(2, 8.6), C(-6, 9.4), C(-13.4, 6.4)],
  OUT = [...IN].reverse().concat([C(11.6, 15.4), C(14, 19)]),
  WINDOW = C(-14.4, 0.9);
let got = 0,
  caught = 0;
for (let i = +arg("first", 0); i < +arg("first", 0) + N; i++) {
  await page.evaluate(
    ([x, z, hat, hour, i]) => {
      const s = dbg.story;
      s.noSave();
      dbg.trial(x, z);
      dbg.setTime(hour);
      Object.assign(s.S.jungle, { ate: true, turned: true, frog: true, hat });
      s.S.learn = ['move', 'neck', 'act', 'sneak', 'run', 'eat'];
      dbg.game.session.regions.find((r) => r.name === 'jungle').settle();
      /* they are at another point of their round each time */ for (const m of s.men) if (m.p.day.length > 1) { m.stop = i % m.p.day.length; m.w.x = m.p.day[m.stop].x; m.w.z = m.p.day[m.stop].z; }
    },
    [...C(11.6, 15.4), WAY === 'wig' ? 'worn' : 'stall', HOUR, i],
  );
  await wait(400);
  const t0 = (await see()).t,
    over = (s) => s.s.caught > 0 || s.t - t0 > 220,
    go = async (p) => {
      /* where one looks before the next stretch: is anybody there who could see it */ if (hush)
        for (let k = 0; k < 200; k++) {
          const s = await see(),
            /* how near he stands to the stretch ahead */ off = (m) => {
              const dx = p[0] - s.x, dz = p[1] - s.z, q = Math.max(0, Math.min(1, ((m.x - s.x) * dx + (m.z - s.z) * dz) / (dx * dx + dz * dz)));
              return Math.hypot(s.x + dx * q - m.x, s.z + dz * q - m.z);
            };
          if (over(s) || !s.s.men.some((m) => ['sweeper', 'cook'].includes(m.id) && (m.sus > 0.08 || off(m) < 4.5 || (Math.hypot(m.x - p[0], m.z - p[1]) < 11 && Math.cos(Math.atan2(p[0] - m.x, p[1] - m.z) - m.yaw) > 0.2)))) break;
          await b.wait(80);
        }
      return b.goto(...p, { near: 0.9, max: 14 / RATE, sneak: hush, until: over });
    };
  await b.neck(0, hush ? -0.6 : 0);
  let where = '';
  const trip = async (pts) => {
    for (const p of pts) {
      if (over(await see())) return;
      await go(p);
      const s = await see();
      if (!s.s.caught) where = `${(s.x - CAMP.x).toFixed(0)},${(s.z - CAMP.z).toFixed(0)}`;
    }
  };
  await trip([...IN, WINDOW]);
  for (let k = 0; k < 3 && !(await see()).s.carry && !over(await see()); k++) {
    await b.neck(0, -0.5);
    await wait(700);
    await b.tap(MOUTH, 60);
    await wait(1100);
  }
  const has = !!(await see()).s.carry;
  if (has) await trip(OUT);
  await b.stop();
  const s = await see(),
    out = has && !!s.s.carry && !s.s.caught;
  got += out;
  caught += s.s.caught > 0;
  console.log(`${WAY} ${i + 1}: ${out ? 'has it and is out' : has ? 'had it, lost it' : 'no bread'}, ${s.s.caught ? 'CAUGHT after ' + where : 'not caught'}, ${(s.t - t0).toFixed(0)} s, alarms ${s.s.detections}, chases got away ${s.s.escapes}`);
}
console.log(`${WAY}: bread ${got} of ${N}, caught in ${caught} | console errors ${b.errors.length}`);
await b.browser.close();
