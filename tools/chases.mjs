// 52 chases that leave the roads, on fixed steps, with the villagers' own eyes and the friend along: 28 through the forest round the camp, 12 straight at the end of the page, 12 in which he stops 4 to 26 m beyond the gate and waits in full view. Is anybody stuck for more than 3 s, is the friend ever lost, does anybody follow him onto the bare paper, does anybody follow or catch him beyond the line before the gate (RULES.line), or shout twice in one chase? Then the whole camp on the run to the swamp. usage: chases [--trace]
import { open } from './lib.mjs';
const run = async (half) => {
  const { browser, page, errors } = await open({ query: '?new&skip', w: 320, h: 180 });
  const r = await page.evaluate(async (half) => {
    const O = await import('/src/world/outer.ts'), T = await import('/src/world/terrain.ts'), K = await import('/src/world/lines.ts'),
      g = dbg.game, h = g.hero, st = dbg.story, J = g.session.regions.find((q) => q.name === 'jungle'), f = st.friend, out = [], wrap = (a) => ((a + 9.42477796) % 6.28318531) - 3.14159265;
    g.frozen = true;
    st.noSave();
    const free = (x, z, r = 1.2) => T.walkEdge(x, z) < -1 && O.outerDist(x, z) < -1 && Math.hypot(x - K.CAMP.x, z - K.CAMP.z) > (r === 1 ? 17 : 20) && h.obstacles.every((o) => o.push || Math.hypot(o.x - x, o.z - z) > o.r + r);
    let q = 11 + half;
    const R = () => (q = (q * 16807) % 2147483647) / 2147483647, RUN = ['chase', 'lunge', 'search', 'investigate'];
    for (let i = half; i < 52; i += 2) {
      const edge = i >= 28 && i < 40, stay = i >= 40 ? 4 + (i - 40) * 2 : 0;
      /* he comes out of the gate with somebody 4.5 m behind him, or, for the end of the page, along the foot of the ring's stones; then off through the forest to a point 12 to 30 m away */ let x, z, a, bx, bz, tries = 0, goal;
      do {
        if (edge) {
          const b = 3.3 + ((i - 28) / 11) * 1.9 + (R() - 0.5) * 0.3, c = [K.CAMP.x + Math.sin(b) * 20.6, K.CAMP.z + Math.cos(b) * 20.6];
          bx = c[0]; bz = c[1]; a = b + (R() - 0.5) * 0.5;
          x = bx + Math.sin(a) * 4.5; z = bz + Math.cos(a) * 4.5;
        } else {
          x = K.NODE.gate.x + (R() - 0.5) * 4 + 1; z = K.NODE.gate.z + 3 + R() * 3; bx = K.NODE.gate.x; bz = K.NODE.gate.z;
          a = -2.2 + (((stay ? (i - 40) * 2.4 : i) / 27) * 4.6);
        }
        goal = { x: x + Math.sin(a) * 40, z: z + Math.cos(a) * 40 };
      } while ((!free(x, z, 1) || (edge && !free(bx, bz, 0.45))) && ++tries < 4000);
      dbg.trial(x, z); dbg.setTime(11);
      Object.assign(st.S.jungle, { ate: true, turned: true, frog: true, hat: 'stall' });
      J.settle();
      h.teleport(x, z, a);
      const able = st.men.filter((m) => !m.aside && m.p.kind !== 'kid'), m = able[i % able.length], c0 = st.S.caught ?? g.session.S?.caught;
      m.w.x = bx; m.w.z = bz; m.w.yaw = a; m.sus = 1; m.noted(h.pos); m.set('chase');
      f.set('follow'); f.w.x = x + Math.cos(a) * 2; f.w.z = z - Math.sin(a) * 2;
      let swam = false, yaw = a, still = 0, held = 0, mstill = 0, mheld = 0, fr = 0, paper = 99, mine = 99, alarms = 0, modes = [m.mode], ran = 0, caught = 0, turnT = 0, fromCamp = 0, beyond = 0, got = null, quit = null, left = null, idle = 0, again = 0, who = {}, gap = 99, slowBy = null;
      const off = g.bus.on?.('hero.caught', () => { caught++; got = +Math.hypot(h.pos.x - K.GATE.x, h.pos.z - K.GATE.z).toFixed(1); }), offA = g.bus.on?.('caveman.alarm', (e) => (who[e.id] = (who[e.id] ?? 0) + 1)), was = dbg.report().slice.caught;
      for (let k = 0; k < 60 * 22; k++) {
        const X = h.pos.x, Z = h.pos.z, mx = m.w.x, mz = m.w.z;
        /* a player who is held turns aside for a moment */ if (still > 0.7 && O.pageEnd(X, Z) > 1.5 && turnT <= 0) { yaw += (R() < 0.5 ? -1 : 1) * (0.8 + R() * 0.6); turnT = 0.8; } else if (turnT < -1.2) yaw = a;
        turnT -= 1 / 60;
        const halt = stay && Math.hypot(X - K.GATE.x, Z - K.GATE.z) > stay;
        dbg.force({ moveX: halt ? 0 : Math.sin(yaw), moveY: halt ? 0 : -Math.cos(yaw), neckX: 0, neckY: 0, run: !halt, sneak: false, camX: 0, own: false });
        g.step(1 / 60);
        const e = O.pageEnd(h.pos.x, h.pos.z);
        still = Math.hypot(h.pos.x - X, h.pos.z - Z) * 60 < 0.12 ? still + 1 / 60 : 0;
        if (e > 1.5 && !halt) held = Math.max(held, still);
        const going = ['chase', 'investigate'].includes(m.mode) && m.act !== 'look' && m.w.dist(m.last.x, m.last.z) > 1.6;
        mstill = going && Math.hypot(m.w.x - mx, m.w.z - mz) * 60 < 0.12 ? mstill + 1 / 60 : 0;
        mheld = Math.max(mheld, mstill);
        if (m.mode === 'chase') ran += Math.hypot(m.w.x - mx, m.w.z - mz);
        if (modes.at(-1) !== m.mode) { modes.push(m.mode); if (m.mode === 'alarm') alarms++; if (m.mode === 'shoo') quit ??= +Math.hypot(m.w.x - K.GATE.x, m.w.z - K.GATE.z).toFixed(1); }
        /* home again for 4 s, off the page's end: nothing more to see */ if (left !== null && m.mode === 'routine' && !edge && (idle += 1 / 60) > 4) break;
        if (m.mode === 'shrug' && quit !== null) left ??= +Math.hypot(h.pos.x - K.GATE.x, h.pos.z - K.GATE.z).toFixed(1);
        for (const o of able) if (o.hunting && !J.isIn(o.w.x, o.w.z)) beyond = Math.max(beyond, Math.hypot(o.w.x - K.GATE.x, o.w.z - K.GATE.z));
        /* he cannot swim: while the big one is in the swamp he waits at the shore, that is a rule of the game */ if (T.depthAt(h.pos.x, h.pos.z) > 0.3 || Math.hypot(h.pos.x - K.SWAMP.x, h.pos.z - K.SWAMP.z) < 24) swam = true; else if (!swam) fr = Math.max(fr, Math.hypot(f.w.x - h.pos.x, f.w.z - h.pos.z));
        for (const o of st.men) if (o.p.kind !== 'granny' && o.p.kind !== 'girl') { const p = O.pageEnd(o.w.x, o.w.z); if (p < paper) paper = p; if (O.outerDist(o.w.x, o.w.z) > 0) paper = -1; }
        mine = Math.min(mine, e); fromCamp = Math.max(fromCamp, Math.hypot(m.w.x - K.CAMP.x, m.w.z - K.CAMP.z));
        gap = Math.min(gap, m.w.dist(h.pos.x, h.pos.z));
      }
      off?.(); offA?.();
      out.push({ i, edge, stay, got, beyond: +beyond.toFixed(1), quit, left, most: Math.max(0, ...Object.values(who)), who, x: +x.toFixed(0), z: +z.toFixed(0), held: +held.toFixed(1), mheld: +mheld.toFixed(1), ran: +ran.toFixed(0), friend: +fr.toFixed(1), friendEnd: +Math.hypot(f.w.x - h.pos.x, f.w.z - h.pos.z).toFixed(1), paper: +paper.toFixed(1), mine: +mine.toFixed(1), leash: +fromCamp.toFixed(1), gap: +gap.toFixed(1), caught: dbg.report().slice.caught - was + caught, modes: modes.join('>'), tries, alarms, swam, at: [+h.pos.x.toFixed(0), +h.pos.z.toFixed(0)], pal: [f.mode, +f.w.x.toFixed(0), +f.w.z.toFixed(0)] });
    }
    let rout = null;
    if (half === 0) {
      dbg.trial(...[K.CAMP.x + 8, K.CAMP.z + 9]); J.settle();
      h.teleport(K.NODE.shore.x - 9, K.NODE.shore.z + 3, 0);
      J.rout();
      let t = 0;
      const men = st.men.filter((m) => m.mode === 'after'), n = men.length, still = men.map(() => 0), held = men.map(() => 0);
      while (t < 60) {
        const was = men.map((m) => [m.w.x, m.w.z]);
        /* he stays near them: far from him they take a short cut */ if (Math.round(t * 60) % 30 === 0) h.teleport(was.reduce((a, p) => a + p[0], 0) / n, was.reduce((a, p) => a + p[1], 0) / n + 7, 0);
        dbg.force({ moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, own: false });
        g.step(1 / 60); t += 1 / 60;
        men.forEach((m, i) => { const far = Math.hypot(m.w.x - K.SHORE.x, m.w.z - K.SHORE.z) > 9; still[i] = far && Math.hypot(m.w.x - was[i][0], m.w.z - was[i][1]) * 60 < 0.12 ? still[i] + 1 / 60 : 0; held[i] = Math.max(held[i], still[i]); });
        if (men.every((m) => Math.hypot(m.w.x - K.SHORE.x, m.w.z - K.SHORE.z) < 9)) break;
      }
      rout = { n, arrived: men.filter((m) => Math.hypot(m.w.x - K.SHORE.x, m.w.z - K.SHORE.z) < 9).length, seconds: +t.toFixed(0), held: +Math.max(0, ...held).toFixed(1) };
    }
    return { out, rout };
  }, half);
  await browser.close();
  return { ...r, errors };
};
const [A, B] = await Promise.all([run(0), run(1)]), all = [...A.out, ...B.out].sort((a, b) => a.i - b.i);
if (process.argv.includes('--trace')) for (const q of all) console.log(JSON.stringify(q));
for (const [n, l] of [['forest', all.filter((q) => !q.edge && !q.stay)], ['end of the page', all.filter((q) => q.edge)], ['waits in view', all.filter((q) => q.stay)]])
  console.log(`${n}: ${l.length} chases | they ran ${Math.min(...l.map((q) => q.ran))} to ${Math.max(...l.map((q) => q.ran))} m | he was held at most ${Math.max(...l.map((q) => q.held))} s, a chaser ${Math.max(...l.map((q) => q.mheld))} s | friend, but for ${l.filter((q) => q.swam).length} that end in the swamp, at most ${Math.max(...l.map((q) => q.friend))} m away, at the end ${Math.max(...l.filter((q) => !q.swam).map((q) => q.friendEnd))} | nearest a villager came to the end of the page ${Math.min(...l.map((q) => q.paper))} m, he himself ${Math.min(...l.map((q) => q.mine))} | went home when he was ${Math.min(99, ...l.filter((q) => q.left !== null).map((q) => q.left))} m or more from the gate (${l.filter((q) => q.left !== null).length} of ${l.length}) | stopped ${Math.min(...l.map((q) => q.quit ?? 99))} to ${Math.max(...l.map((q) => q.quit ?? 0))} m from the gate, farthest anybody ran after him ${Math.max(...l.map((q) => q.beyond))} | alarms by one man in one chase at most ${Math.max(...l.map((q) => q.most))}, more than one in ${l.filter((q) => q.most > 1).length} | caught ${l.filter((q) => q.got !== null).length}, at most ${Math.max(0, ...l.map((q) => q.got))} m from the gate`);
const bad = all.filter((q) => q.held > 3 || q.mheld > 3 || q.friend > 26 || q.got > 9 || q.most > 1 || q.beyond > 10 || q.paper < 5);
for (const q of bad) console.log('BAD ', JSON.stringify(q));
console.log('the whole camp to the swamp:', JSON.stringify(A.rout));
console.log(bad.length || A.rout.arrived < A.rout.n ? 'not good' : 'all good', '| console errors', A.errors.length + B.errors.length, [...A.errors, ...B.errors].slice(0, 2).join('\n'));
