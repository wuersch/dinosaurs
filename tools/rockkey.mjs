// What rock.bin depends on, as one short text: if it differs from the one in the file, the rock has to be made again.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import * as L from '../src/world/lines.ts';
export const rockKey = (of = 'rock') =>
  createHash('sha1')
    .update(readFileSync('src/world/rock.ts'))
    .update(of === 'warm' ? readFileSync('src/world/warmrock.ts') + readFileSync('src/world/warmland.ts') : '')
    .update(of === 'wall' ? of + ['face', 'high', 'terrain'].map((f) => readFileSync(`src/world/${f}.ts`)).join('') + JSON.stringify([L.HIGH, L.CAMP]) : '')
    .update(JSON.stringify(of === 'warm' ? [L.WARM_ROCKS, L.WARM_EDGE, L.WARM_POOLS, L.VENT] : [L.MOUNTAIN, L.GATES, L.FALLS, L.TARN, L.MOUTH]))
    .digest('hex')
    .slice(0, 12);
export const madeWith = (name = 'rock') => {
  const f = readFileSync(`public/assets/${name}.bin`);
  return JSON.parse(f.subarray(4, 4 + f.readUInt32LE(0)).toString()).key;
};
/**
 * The ground the rock was made on, in cm, one height a metre: what lies under the ground is left out of the file, so other ground means other rock.
 * Kept in tools/rockland.json and not in the file, players have no use for it. The camp's face needs none, its key holds the text of terrain.ts.
 */
const LAND = new URL('rockland.json', import.meta.url),
  lands = () => (existsSync(LAND) ? JSON.parse(readFileSync(LAND)) : {});
/** page: any page of the dev server */ export const landNow = (page, of) =>
  page.evaluate(async (of) => {
    const { heightAt } = await import('/src/world/terrain.ts'),
      { under, WARM_BOX: W } = await import('/src/world/warmland.ts'),
      { MOUNTAIN } = await import('/src/world/lines.ts'),
      { mountDist } = await import('/src/world/stone.ts'),
      xs = MOUNTAIN.map((p) => p.x),
      zs = MOUNTAIN.map((p) => p.z),
      warm = of === 'warm',
      b = warm ? W : { x0: Math.min(...xs) - 4, x1: Math.max(...xs) + 4, z0: Math.min(...zs) - 4, z1: Math.max(...zs) + 4 },
      out = [];
    for (let z = Math.ceil(b.z0); z < b.z1; z++)
      for (let x = Math.ceil(b.x0); x < b.x1; x++) if (warm || mountDist(x, z) < 3) out.push(Math.round(100 * (warm ? under(x, z, heightAt(x, z)) : heightAt(x, z))));
    return out;
  }, of);
export const keepLand = (of, now) => writeFileSync(LAND, JSON.stringify({ ...lands(), [of]: now }) + '\n');
/** at how many of the places the ground is more than 2 cm off what it was when the rock was made */ export const landMoved = (of, now) => {
  const was = lands()[of];
  return was?.length === now.length ? now.filter((h, i) => Math.abs(h - was[i]) > 2).length : now.length;
};
