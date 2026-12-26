// The ground from above as letters, for placing things: map x0 x1 z0 z1 [step]. '.' open, ',' half, ' ' green, T tall and solid, f fern or leaf, r reeds, o stone, S sign, * anything else
import { open } from './lib.mjs';
const [x0, x1, z0, z1, st = 0.7] = process.argv.slice(2).map(Number),
  { browser, page } = await open({ query: '?skip', w: 320, h: 180 });
console.log(
  await page.evaluate(
    async ([x0, x1, z0, z1, st]) => {
      const T = await import('/src/world/terrain.ts'),
        L = await import('/src/game/layout.ts'),
        { GATE } = await import('/src/world/lines.ts'),
        rows = [],
        put = (g, x, z, c) => {
          const i = Math.round((x - x0) / st),
            j = Math.round((z - z0) / st);
          if (g[j]?.[i] !== undefined) g[j][i] = c;
        };
      const g = [];
      for (let z = z0; z <= z1; z += st) {
        const r = [];
        for (let x = x0; x <= x1; x += st) {
          const o = T.openness(x, z);
          r.push(T.edgeAt(x, z) > 0 ? '#' : o > 0.6 ? '.' : o > 0.25 ? ',' : ' ');
        }
        g.push(r);
      }
      const mark = {
        bigtree: 'T',
        treefern: 'T',
        youngfern: 'y',
        cycad: 'y',
        rock: 'O',
        fern: 'f',
        broadleaf: 'F',
        reeds: 'r',
        pebble: 'o',
        mushroom: 'm',
      };
      for (const i of dbg.game.world.items)
        if (!i.dead && !['grass', 'flower', 'litter'].includes(i.s)) put(g, i.x, i.z, mark[i.s] ?? '*');
      for (const q of L.SIGNS) put(g, q.x, q.z, 'S');
      put(g, GATE.x, GATE.z, 'G');
      put(g, L.RUG.x, L.RUG.z, 'R');
      return g.map((r, j) => (z0 + j * st).toFixed(1).padStart(7) + ' ' + r.join('')).join('\n') + '\nfrom x ' + x0;
    },
    [x0, x1, z0, z1, st],
  ),
);
await browser.close();
