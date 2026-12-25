import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs';
const root = process.cwd() + '/'; const require = createRequire(root + 'package.json');
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await (await browser.newContext()).newPage(); await page.goto('http://localhost:5173/?new&skip'); await page.waitForFunction(() => window.dbg?.game.frames > 2, null, { timeout: 20000 });
const r = await page.evaluate(async () => {
  const M = await import('/src/world/marsh.ts'), T = await import('/src/world/terrain.ts'), L = await import('/src/game/layout.ts'), F = await import('/src/game/friend.ts'), I = await import('/src/ui/icons.ts'), G = await import('/src/game/gaze.ts');
  const obs = dbg.game.world.obstacles, solid = obs.filter((o) => !o.push), out = {};
  // 1. "the round of the raft; every leg stays in deep water" (the raft stops where depth 1.1 m ahead < 0.7)
  out.round = M.ROUND.map((a, i) => { const b = M.ROUND[(i + 1) % M.ROUND.length]; let m = 9; for (let t = 0; t <= 1; t += 0.02) m = Math.min(m, T.depthAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)); return +m.toFixed(2); });
  out.traps = M.TRAPS.map((p) => +T.depthAt(p.x, p.z).toFixed(2)); out.pads = M.PADS.map((p) => +T.depthAt(p.x, p.z).toFixed(2));
  // 2. loot: walkable ground near it
  out.loot = L.LOOT.map((l) => [l.id, +T.edgeAt(l.x, l.z).toFixed(1)]).filter((q) => q[1] > -0.5);
  // 3. people: every stop free of solid things
  out.stops = []; let nStops = 0; for (const p of L.PEOPLE) for (const [when, plan] of [['day', p.day], ['night', p.night]]) plan.forEach((s, i) => { nStops++; for (const o of solid) { if (o.cave) continue; const d = Math.hypot(s.x - o.x, s.z - o.z) - o.r - 0.32 * p.size; if (d < 0) out.stops.push([p.id, when, i, s.act, +d.toFixed(2)]); } });
  out.nStops = nStops;
  // 4. friend: "Straight lines between them are free of large things"
  out.links = []; for (const [a, b] of F.LINK) { const A = F.NODE[a], B = F.NODE[b]; let worst = 9, w = null; for (const o of solid) { const dx = B.x - A.x, dz = B.z - A.z, t = Math.min(1, Math.max(0, ((o.x - A.x) * dx + (o.z - A.z) * dz) / (dx * dx + dz * dz))), d = Math.hypot(A.x + dx * t - o.x, A.z + dz * t - o.z) - o.r - 0.4; if (d < worst) { worst = d; w = o; } } if (worst < 0) out.links.push([a, b, +worst.toFixed(2), w.big ? 'big' : 'small', +w.r.toFixed(2)]); }
  out.nLinks = F.LINK.length;
  out.icons = Object.keys(I.ICONS); out.people = L.PEOPLE.length; out.lootKinds = [...new Set(L.LOOT.map((l) => l.kind))]; out.obstacles = obs.length;
  return out;
});
const src = (f) => readFileSync(root + f, 'utf8');
const union = [...src('src/ui/icons.ts').match(/export type Icon = ([^;]+);/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
r.iconUnionNotDrawn = union.filter((k) => !r.icons.includes(k)); r.drawnNotInUnion = r.icons.filter((k) => !union.includes(k)); r.lootWithoutIcon = r.lootKinds.filter((k) => !r.icons.includes(k)); r.nIcons = r.icons.length; delete r.icons;
const ev = [...src('src/core/events.ts').matchAll(/'?([a-z]+(?:\.[a-z]+)?)'?: (?:\{|Record)/g)].map((m) => m[1]), doc = src('docs/AUDIO_EVENTS.md');
r.eventsNotInDoc = ev.filter((e) => !doc.includes(e)); r.nEvents = ev.length;
r.gazeN = +src('src/game/gaze.ts').match(/N = (\d+)/)[1];
console.log(JSON.stringify(r)); await browser.close();
