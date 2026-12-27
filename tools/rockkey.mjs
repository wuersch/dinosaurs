// What rock.bin depends on, as one short text: if it differs from the one in the file, the rock has to be made again.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as L from '../src/world/lines.ts';
export const rockKey = () =>
  createHash('sha1')
    .update(readFileSync('src/world/rock.ts'))
    .update(JSON.stringify([L.MOUNTAIN, L.GATES, L.FALLS, L.TARN, L.MOUTH]))
    .digest('hex')
    .slice(0, 12);
export const madeWith = () => {
  const f = readFileSync('public/assets/rock.bin');
  return JSON.parse(f.subarray(4, 4 + f.readUInt32LE(0)).toString()).key;
};
