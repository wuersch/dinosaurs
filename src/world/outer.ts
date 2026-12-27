import type { P2 } from './ground';
import { inside } from './ground';
import { JAM, OUTER } from './lines';
import type { Sower } from './sow';
import { SPECIES } from './plants';
/** What stands on the outer edge of the world and stops him there. Until the user has chosen how it looks: ?edge=a|b|c opens the border and shows one of three, without it the old border holds.
 * a: as planned, every side its own (rock step, fallen giants, volcanic blocks). b: fallen giants everywhere. c: a thicket of trunks. The shore of the swamp is dead cypresses in all three. */
export const EDGE = /[?&]edge=([abc])/.exec(location.search)?.[1] as 'a' | 'b' | 'c' | undefined;
/** metres to the outer edge, negative inside */
export const outerDist = (x: number, z: number) => inside(x, z, OUTER.line);
/** which side a piece of the line belongs to, by the number of its first corner. The rest of it is the mountain and the ledges of the warm ground */
const SIDES = [
  { to: 6, kind: 'west' },
  { to: 11, kind: 'south' },
  { to: 15, kind: 'swamp' },
  { to: 17, kind: 'east' },
] as const;
export function outerEdge(f: Sower) {
  if (!EDGE) return;
  const L = OUTER.line;
  let since = 9,
    n = 0;
  for (let i = 0; i < 17; i++) {
    const a = L[i]!,
      b = L[i + 1]!,
      len = Math.hypot(b.x - a.x, b.z - a.z),
      /* inwards */ s = outerDist((a.x + b.x) / 2 - (b.z - a.z) / len, (a.z + b.z) / 2 + (b.x - a.x) / len) < 0 ? 1 : -1,
      nx = (-(b.z - a.z) / len) * s,
      nz = ((b.x - a.x) / len) * s,
      along = Math.atan2(-(b.z - a.z), b.x - a.x),
      side = SIDES.find((q) => i < q.to)!.kind,
      what = side === 'swamp' ? 'dead' : EDGE === 'c' ? 'thicket' : EDGE === 'b' || side === 'south' ? 'giants' : side === 'west' ? 'rock' : 'blocks',
      step = { dead: 2.5, thicket: 1.7, giants: 5.4, rock: 1.75, blocks: 1.45 }[what],
      at = (t: number, off: number): P2 => ({ x: a.x + ((b.x - a.x) * t) / len + nx * off, z: a.z + ((b.z - a.z) * t) / len + nz * off });
    for (let t = 0; t < len; t += 0.25, since += 0.25) {
      if (since < step) continue;
      since = 0;
      n++;
      const p = at(t, 0),
        r = f.at(p.x, p.z, 'edge');
      if (Math.hypot(p.x - JAM.x, p.z - JAM.z) < 3.6) continue;
      const put = (s: string, q: P2, k: number, yaw = r.range(0, 6.28), y?: number) => f.set(s, q.x, q.z, k, r.pick(SPECIES[s]!.tints), yaw, y),
        ferns = (from: number, to: number, k: [number, number]) => {
          if (r.next() < 0.75) put(r.next() < 0.7 ? 'fern' : 'broadleaf', at(t + r.range(-0.8, 0.8), r.range(from, to)), r.range(...k));
        };
      if (what === 'rock') {
        put('crag', at(t, r.range(-0.3, 0.2)), r.range(1.15, 1.6), Math.atan2(nx, nz) + r.range(-0.25, 0.25));
        ferns(-1.9, -1.2, [1.2, 1.8]);
        if (n % 3 === 0) put('rock', at(t, r.range(0.9, 1.2)), r.range(0.4, 0.65));
      } else if (what === 'blocks') {
        put('block', at(t, r.range(-0.2, 0.2)), r.range(1.5, 2.2), along + r.range(-0.3, 0.3));
      } else if (what === 'giants') {
        /* they lie one over the end of the other, never quite in line */ put('log', at(t + 2.7, r.range(-0.2, 0.25)), r.range(1.6, 1.95), along + r.range(-0.13, 0.13) + (n % 2 ? Math.PI : 0));
        for (let k = 0; k < 4; k++) if (r.next() < 0.8) put(k % 2 ? 'fern' : 'cycad', at(t + k * 1.4, r.range(-2, -1.2)), k % 2 ? r.range(1.2, 1.7) : r.range(0.55, 0.8));
      } else if (what === 'thicket') {
        put(['bigtree', 'youngfern', 'treefern', 'youngfern'][n % 4]!, at(t, r.range(-0.7, 0)), r.range(0.8, 1.15));
        ferns(-0.4, 0.5, [1.3, 1.9]);
        ferns(-1.5, -0.8, [1.4, 2]);
      } else {
        if (n % 3 === 0) put('log', at(t, 0), r.range(1.5, 1.8), along + r.range(-0.25, 0.25));
        else put(n % 3 === 1 ? 'snag' : 'cypress', at(t, r.range(-0.7, 0)), r.range(0.7, 1));
        put('knees', at(t + 1.2, r.range(-0.3, 0.4)), r.range(1.1, 1.6));
      }
    }
    /* one closed row of bodies under all of it */ for (let t = 0; t < len; t += 0.9) {
      const p = at(t, 0);
      if (Math.hypot(p.x - JAM.x, p.z - JAM.z) > 2.6) f.solid.push({ ...p, r: 0.85, big: true, push: false });
    }
  }
}
