// What stands in the world, counted: kinds by region. For every change to the planting, and to see how far a change to a way reaches.
// usage: census <name>, change something, census <other>, then census --cmp <name> <other>   (exits with 1 if a kind is off by more than 5% and more than one plant)
//        census --move           moves one way after the other by 5 m, in the browser only, and says how far from it the farthest plant changed
import { chromium } from 'playwright-core';
import { URL_, mkdirSync, readFileSync, writeFileSync } from './lib.mjs';
const [a, b, c] = process.argv.slice(2),
  file = (n) => `captures/census/${n}.json`;
const REGIONS = ['home', 'west', 'east', 'rock', 'swamp'];
if (!a) {
  console.log('census <name> | census --cmp <name> <other> | census --move');
  process.exit(1);
}
if (a === '--cmp') {
  const count = (n) => {
      const o = {};
      for (const i of JSON.parse(readFileSync(file(n), 'utf8'))) {
        const k = (o[i.s] ??= {});
        k[i.region] = (k[i.region] ?? 0) + 1;
        k.all = (k.all ?? 0) + 1;
      }
      return o;
    },
    A = count(b),
    B = count(c),
    all = { was: {}, is: {} };
  let bad = 0;
  const cell = (x = 0, y = 0) => {
    const off = Math.abs(x - y) > Math.max(1, 0.05 * x);
    if (off) bad++;
    return (x || y ? `${x} > ${y}${off ? ' !' : ''}` : '').padEnd(14);
  };
  console.log('kind'.padEnd(12) + [...REGIONS, 'all'].map((r) => r.padEnd(14)).join(''));
  for (const s of [...new Set([...Object.keys(A), ...Object.keys(B)])].sort()) {
    for (const r of [...REGIONS, 'all']) {
      all.was[r] = (all.was[r] ?? 0) + (A[s]?.[r] ?? 0);
      all.is[r] = (all.is[r] ?? 0) + (B[s]?.[r] ?? 0);
    }
    console.log(s.padEnd(12) + [...REGIONS, 'all'].map((r) => cell(A[s]?.[r], B[s]?.[r])).join(''));
  }
  console.log('everything'.padEnd(12) + [...REGIONS, 'all'].map((r) => cell(all.was[r], all.is[r])).join(''));
  console.log(bad ? `${bad} numbers off (!)` : 'every number within 5%, or within one plant where there are few');
  process.exit(bad ? 1 : 0);
}
const browser = await chromium.launch({ channel: 'chrome', headless: true });
/** the plants, with the region each stands in; more = lines added to world/lines.ts for this page only */
async function plants(more = '', put = null) {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  await page.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
  });
  if (more)
    await page.route(/\/src\/world\/lines\.ts/, async (r) => {
      const q = await r.fetch();
      await r.fulfill({ response: q, body: (await q.text()) + '\n' + more });
    });
  await page.goto(URL_ + '?new&skip&steer=screen');
  await page.waitForFunction(() => window.dbg, null, { polling: 50, timeout: 20000 });
  const l = await page.evaluate(async () => {
    const M = await import('/src/world/marsh.ts'),
      R = await import('/src/world/stone.ts');
    return dbg.game.world.items.map((i) => ({
      ...i,
      region:
        M.marshMask(i.x, i.z) >= 0.35
          ? 'swamp'
          : R.bareAt(i.x, i.z) >= 0.12
            ? 'rock'
            : Math.hypot(i.x, i.z) < 26.5
              ? 'home'
              : i.x < 12
                ? 'west'
                : 'east',
    }));
  });
  /* every way as it is laid on the ground, a point each metre or so */ if (put)
    Object.assign(
      put,
      await page.evaluate(async () => {
        const own = (f) => import(performance.getEntriesByType('resource').map((q) => q.name).find((n) => n.includes(f))),
          L = await own('/src/world/lines.ts'),
          W = await own('/src/world/ways.ts');
        return { BACK: W.lineOf(L.BACK), FERNWAY: W.lineOf(L.FERNWAY), TO_CAVES: W.lineOf(L.TO_CAVES) };
      }),
    );
  await page.close();
  return l;
}
if (a === '--move') {
  const { BACK, FERNWAY, TO_CAVES } = await import('../src/world/lines.ts'),
    laid = {},
    was = await plants('', laid),
    key = (i) => [i.s, i.x, i.z, i.k, i.yaw, i.tint, i.v].join(),
    seg = (p, a, b) => {
      const dx = b.x - a.x,
        dz = b.z - a.z,
        t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
    };
  for (const [name, , n, x, z] of [
    ['BACK', BACK, 1, -5, 0],
    ['FERNWAY', FERNWAY, 1, 0, -5],
    ['TO_CAVES', TO_CAVES, 1, 5, 0],
    ['TO_CAVES', TO_CAVES, 3, -5, 0],
  ]) {
    const then = {},
      now = await plants(`${name}.points[${n}] = { x: ${name}.points[${n}].x + ${x}, z: ${name}.points[${n}].z + ${z} };`, then),
      A = new Set(was.map(key)),
      B = new Set(now.map(key)),
      /* the parts that lie elsewhere now, where they were and where they are */ far = (p, l) => Math.min(...l.slice(1).map((q, i) => seg(p, l[i], q))),
      part = (a, b) => a.slice(1).flatMap((q, i) => (far(q, b) > 0.02 || far(a[i], b) > 0.02 ? [[a[i], q]] : [])),
      legs = [...part(laid[name], then[name]), ...part(then[name], laid[name])],
      d = [...was.filter((i) => !B.has(key(i))), ...now.filter((i) => !A.has(key(i)))].map((i) => [
        Math.min(...legs.map(([p, q]) => seg(i, p, q))),
        i,
      ]);
    d.sort((p, q) => q[0] - p[0]);
    console.log(
      `${name.padEnd(9)} corner ${n} by ${x}, ${z}: ${d.length} of ${was.length} plants differ, ${d.filter((q) => q[0] > 8).length} of them more than 8 m away; farthest ${d
        .slice(0, 3)
        .map(([m, i]) => `${m.toFixed(1)} m (${i.s} at ${i.x.toFixed(1)}, ${i.z.toFixed(1)})`)
        .join(', ')}`,
    );
  }
  const again = await plants(),
    same = JSON.stringify(again) === JSON.stringify(was);
  console.log(same ? 'taken back: every plant is where it was' : 'BAD: taken back, but the plants are not the same');
  await browser.close();
  process.exit(same ? 0 : 1);
}
mkdirSync('captures/census', { recursive: true });
const l = await plants();
writeFileSync(file(a), JSON.stringify(l));
console.log(l.length, 'things in', file(a));
await browser.close();
