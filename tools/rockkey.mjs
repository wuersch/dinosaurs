// What rock.bin depends on, as one short text: if it differs from the one in the file, the rock has to be made again.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as L from '../src/world/lines.ts';
export const rockKey = (of = 'rock') =>
  createHash('sha1')
    .update(readFileSync('src/world/rock.ts'))
    .update(of === 'warm' ? readFileSync('src/world/warmrock.ts') + readFileSync('src/world/warmland.ts') : '')
    .update(['wall', 'steps'].includes(of) ? of + ['face', 'high', 'terrain'].map((f) => readFileSync(`src/world/${f}.ts`)).join('') + JSON.stringify([L.HIGH, L.CAMP]) : '')
    .update(JSON.stringify(of === 'warm' ? [L.WARM_ROCKS, L.WARM_EDGE, L.WARM_POOLS, L.VENT] : [L.MOUNTAIN, L.GATES, L.FALLS, L.TARN, L.MOUTH]))
    .digest('hex')
    .slice(0, 12);
export const madeWith = (name = 'rock') => {
  const f = readFileSync(`public/assets/${name}.bin`);
  return JSON.parse(f.subarray(4, 4 + f.readUInt32LE(0)).toString()).key;
};
