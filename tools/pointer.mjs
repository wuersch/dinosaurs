// The pointer that is shown with the hints: does whoever follows it get through the whole chain? For every step of the story he walks where it points, on fixed steps, turning aside when something holds him, until he is where that step happens. Exits with 1 if he does not get there or it falls silent. usage: pointer [--half=0|1] [--trace]; about a minute, both halves side by side
import { open } from './lib.mjs';
const only = process.argv.find((a) => a.startsWith('--half='))?.slice(7);
const run = async (half) => {
  const { browser, page, errors } = await open({ query: '?new&skip', w: 320, h: 180 });
  const out = await page.evaluate(async (half) => {
    const K = await import('/src/world/lines.ts'), M = await import('/src/world/marsh.ts'), L = await import('/src/game/layout.ts'),
      g = dbg.game, h = g.hero, s = g.session, J = s.regions.find((r) => r.name === 'jungle'), st = dbg.story, res = [];
    g.frozen = true; st.noSave();
    const wig = { ate: true, turned: true, given: ['fruit', 'berries'], hat: 'worn' }, fed = { met: true, fed: true }, told = { ...fed, entered: true, poses: 3, told: true }, pups = { entered: true, asked: true, pups: [2, 2, 2] },
      C = (x, z) => [K.CAMP.x + x, K.CAMP.z + z], xz = (p) => [p.x, p.z],
      /* name, from, to, how near, camp, caves, swamp, in his mouth */ STEPS = [
        ['turned away, to the old woman', C(12.4, 17), xz(K.RUG), 6, { ate: true, turned: true }],
        ['the wig, to the frog', xz(K.RUG), [7.3, -1.3], 4, wig],
        ['the frog, to the gate', [6, 0], xz(K.GATE), 13, wig, {}, {}, 'frog3'],
        ['the guard has moved, to the bread', [0, 0.5], xz(L.atWindow(2, 1.75, -0.7)), 5, { ...wig, frog: true }],
        ['the bread, out and to the cave', C(-13, 4), xz(K.MOUTH), 7, { ...wig, frog: true }, {}, {}, 'loaf'],
        /* it falls silent where he sees the cave */ ['fed, from the nest to the cave', [0, 0.5], xz(K.MOUTH), 10, { ...wig, frog: true }, fed],
        ['the story, to the crocodile', [16, -84], xz(M.CROC), 9, { ...wig, frog: true }, told],
        ['the egg, to the warm ground', [44, -22], xz(K.BOWL), 6, { ...wig, frog: true }, { ...told, open: true }, pups, 'stone'],
        ['the friend, back to the drum', [60, -98], xz(L.DRUM), 6, { ...wig, frog: true, pal: 'ally' }, { ...told, open: true, bowl: 'hatched' }, pups],
        ['the drum, home', C(3, 0), xz(L.NEST), 4, { ...wig, frog: true, pal: 'ally', rope: false, empty: true }, { ...told, open: true, bowl: 'hatched' }, pups, 'drum'],
      ];
    let q = 5; const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = half; i < STEPS.length; i += 2) {
      const [name, from, to, near, camp, caves = {}, swamp = {}, mouth] = STEPS[i];
      dbg.trial(...from); dbg.setTime(9);
      Object.assign(s.S.jungle, camp); Object.assign(s.S.caves, caves); Object.assign(s.S.swamp, swamp);
      for (const r of s.regions) r.settle();
      h.teleport(...from, 0);
      if (mouth) { const l = s.thing(mouth); l.at = 'mouth'; s.carry = l; }
      /* this is about the way, not about being seen */ const was = J.caught; J.caught = () => {};
      let t = 0, still = 0, turn = 0, side = 0, silent = 0, seen = [], d = 99, icon = '';
      for (; t < 170; t += 1 / 60) {
        const w = J.where(), X = h.pos.x, Z = h.pos.z;
        d = Math.hypot(X - to[0], Z - to[1]);
        if (d < near) break;
        if (w) { const n = `${w[1]} ${w[0].x.toFixed(0)},${w[0].z.toFixed(0)}`; if (n !== icon) seen.push((icon = n)); silent = 0; } else if ((silent += 1 / 60) > 6) break;
        const T = w?.[0] ?? { x: X, z: Z }, a = Math.atan2(T.x - X, T.z - Z) + (turn > 0 ? side : 0);
        turn -= 1 / 60;
        dbg.force({ moveX: w ? Math.sin(a) : 0, moveY: w ? -Math.cos(a) : 0, neckX: 0, neckY: 0, run: !mouth, sneak: false, camX: 0, own: false });
        g.step(1 / 60);
        still = Math.hypot(h.pos.x - X, h.pos.z - Z) * 60 < 0.25 ? still + 1 / 60 : 0;
        if (still > 0.6 && turn <= 0) { side = (R() < 0.5 ? -1 : 1) * (0.9 + R() * 0.9); turn = 1.3; still = 0; }
      }
      J.caught = was;
      res.push({ i, name, ok: d < near, seconds: +t.toFixed(0), left: +d.toFixed(1), at: [+h.pos.x.toFixed(0), +h.pos.z.toFixed(0)], silent: silent > 5, seen });
    }
    return res;
  }, half);
  await browser.close();
  return { out, errors };
};
const all = await Promise.all((only ? [+only] : [0, 1]).map(run)), res = all.flatMap((a) => a.out).sort((a, b) => a.i - b.i);
for (const r of res) console.log(r.ok ? 'there' : 'LOST ', r.name, `${r.seconds} s`, r.ok ? '' : JSON.stringify(r), process.argv.includes('--trace') ? r.seen.join(' > ') : '');
const bad = res.filter((r) => !r.ok).length;
console.log(bad ? `${bad} not reached` : 'all reached', '| console errors', all.flatMap((a) => a.errors).length, all.flatMap((a) => a.errors)[0] ?? '');
process.exit(bad ? 1 : 0);
