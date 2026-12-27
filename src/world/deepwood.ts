import { clamp, smooth } from '../core/rng';
import { big, leafy, TREES, woods } from './dressing';
import { before, inFace } from './face';
import { highDist, vergeEdge } from './high';
import { inside, noise2 } from './ground';
import { CAMP, HIGH, LAWN, OUTER, STEPS, SWAMP } from './lines';
import { armDist, marshMask } from './marsh';
import { bareAt, lawnAt, mountDist } from './stone';
import type { Bed, Sower } from './sow';
import { tendedEdge, homeOut, openness } from './terrain';
import { trailDist } from './ways';
import { warmMask } from './warmland';
/** The forest between the places and out beyond the edge of the world (run 6). It is sown after everything else and takes the room that is left, so nothing that stood there before has moved. */
const AREA = [-88, 81, -122, 45] as const;
/** how deep the forest is: 1 up to some way beyond the outer edge, then less, and a few trees to the end of the sheet */
const depth = (x: number, z: number) => 1 - 0.8 * smooth(OUTER.deep, OUTER.deep + OUTER.thin, Math.max(0, inside(x, z, OUTER.line)));
/** above the camp's face everything stays low, so that the ring of stones is seen from the road */
const rim = (x: number, z: number) => x > -15 && z < -30 && highDist(x, z) < 0 && highDist(x, z) > -10;
/** what is looked at from the south and must be seen: the mountain with mouth and fall, and the warm ground over its ledges */
const view = (x: number, z: number) => (z < -73 && x > -8 && x < 47) || (x >= 47 && z < -62);
/** he walks a few metres behind it: a trunk would stand before him */
const beforeHim = (x: number, z: number) => [2, 4, 6].some((d) => tendedEdge(x, z - d) < -0.6);
export function deepwood(f: Sower) {
  const free = (x: number, z: number, s: string) =>
      woods(s, x, z) && mountDist(x, z) > 2.5 && warmMask(x, z) < 0.02 && marshMask(x, z) < 0.12 && Math.hypot(x - CAMP.x, z - CAMP.z) > 20.5,
    sow = (name: string, kinds: string[], dice: number, tries: number, gap: number, size: [number, number], ok: Bed['ok'], apart = kinds) =>
      f.sow({
        name: 'deep ' + name,
        dice,
        tries,
        area: AREA,
        kinds,
        size,
        ok: (x, z, s) => (free(x, z, s) ? ok(x, z, s) * depth(x, z) : 0),
        gap: (x, z) => f.free(x, z, gap, apart) && (apart === TREES || f.free(x, z, 0.75, TREES)),
        apart,
        put: (s, x, z, k) => big(f, s, x, z, k, false),
      }),
    /* off the ways and not on a trail; the near side of a way belongs to low things */ off = (x: number, z: number, e: number) =>
      openness(x, z) < 0.1 && tendedEdge(x, z) > e && vergeEdge(x, z) > e && trailDist(x, z) > 2.2,
    clump = (x: number, z: number) => smooth(0.3, 0.6, noise2(x * 0.22 + 60, z * 0.22 + 20));
  sow('trunks', ['bigtree', 'bigtree', 'treefern'], 1, 0.5, 4.6, [0.85, 1.25], (x, z) => (off(x, z, 1.6) && !rim(x, z) && !view(x, z) && !beforeHim(x, z) ? 1 : 0), TREES);
  sow('trees', ['treefern', 'youngfern', 'youngfern', 'cycad'], 2, 0.6, 3.3, [0.8, 1.2], (x, z) => (off(x, z, 1.2) && !rim(x, z) && !view(x, z) && !beforeHim(x, z) ? 0.85 : 0), TREES);
  /* south of the nest he can walk a long way through the ferns: single trees there, none of them between the camera and the nest. No big trees: when one fades before him, its outline and the foot stay */ f.sow({
    name: 'deep southern trees',
    dice: 13,
    tries: 0.8,
    area: AREA,
    kinds: ['treefern', 'treefern', 'youngfern'],
    size: [0.85, 1.15],
    apart: TREES,
    gap: (x, z) => f.free(x, z, 5, ['bigtree', 'treefern', 'youngfern']) && f.free(x, z, 1.7, ['rock', 'cycad']),
    ok: (x, z, s) =>
      free(x, z, s) && z > 8 && x > -24 && x < 30 && openness(x, z) < 0.1 && trailDist(x, z) > 2.2 && homeOut(x, z) > 7 && (z > 19 || Math.abs(x) > 13) ? 0.9 : 0,
    put: (s, x, z, k) => big(f, s, x, z, k, false),
  });
  /* where no trunk may stand: before him, and under a view */ sow('low trees', ['cycad', 'rock'], 3, 0.3, 4, [0.55, 0.85], (x, z) => (off(x, z, 0.9) && !rim(x, z) && z > -62 && beforeHim(x, z) ? 1 : 0), TREES);
  /* a trunk does not end on bare ground: ferns at its foot, away from the nest, whose trunks are set by hand */ f.sow({
    name: 'deep feet',
    dice: 14,
    tries: 1.6,
    area: AREA,
    kinds: ['fern', 'fern', 'broadleaf'],
    size: [0.45, 0.8],
    gap: 0.8,
    apart: ['fern', 'broadleaf'],
    ok: (x, z, s) => (free(x, z, s) && homeOut(x, z) > 9 && openness(x, z) < 0.3 && trailDist(x, z) > 1.2 && f.free(x, z, 1, TREES) && !f.free(x, z, 1.8, ['bigtree']) ? 0.8 : 0),
    put: (s, x, z, k) => big(f, s, x, z, k, false),
  });
  sow('large leaves', ['fern', 'fern', 'broadleaf'], 4, 0.36, 2.2, [1.2, 1.9], (x, z) => (off(x, z, 0.8) && !rim(x, z) ? (view(x, z) ? 0.35 : 0.8) : 0), ['fern', 'broadleaf']);
  sow('ferns', ['fern', 'fern', 'fern', 'broadleaf'], 5, 0.42, 1.35, [0.55, 1.1], (x, z) => (openness(x, z) < 0.3 && trailDist(x, z) > 1.2 ? (rim(x, z) ? 0.25 : 0.35 + 0.65 * clump(x, z)) : 0), ['fern', 'broadleaf']);
  /* the wet ground does not end in a line: its rushes stand among the ferns, fewer and fewer */ for (const [s, dice, tries, gap] of [
    ['sedge', 6, 0.5, 0.8],
    ['bulrush', 7, 0.2, 0.9],
    ['horsetail', 8, 0.3, 0.9],
  ] as const)
    sow('damp ' + s, [s], dice, tries, gap, [0.55, 0.95], (x, z) => {
      const d = Math.min(Math.hypot(x - SWAMP.x, z - SWAMP.z) - 22, armDist(x, z) - 4);
      return openness(x, z) < 0.5 && trailDist(x, z) > 1.2 ? (1 - smooth(1, 9, d)) * clump(x + 30, z) : 0;
    });
  sow('mushroom', ['mushroom'], 9, 0.02, 1.5, [0.7, 1.2], (x, z) => (openness(x, z) < 0.3 && homeOut(x, z) > 16 ? 0.5 : 0));
  /* the clearing before the cave */ const lawn = (x: number, z: number) => (bareAt(x, z) < 0.4 ? lawnAt(x, z) * (1 - smooth(0.6, 0.9, openness(x, z))) : 0);
  for (const [s, dice, tries, gap, size] of [
    ['grass', 10, 1.3, 0.75, [0.7, 1.4]],
    ['flower', 11, 0.14, 1.1, [0.8, 1.3]],
  ] as [string, number, number, number, [number, number]][])
    f.sow({
      name: 'lawn ' + s,
      dice,
      tries,
      area: [STEPS.x - LAWN.r - 3, STEPS.x + LAWN.r + 3, STEPS.z - LAWN.r - 3, STEPS.z + LAWN.r + 3],
      kinds: s,
      size,
      gap,
      ok: (x, z) => lawn(x, z) * (0.25 + 0.75 * clump(x, z)),
      put: (q, x, z, k) => f.grow(q, x, z, k, leafy(f, q, x, z)),
    });
  /* and grass on both sides of the people's road, all the way up */ f.sow({
    name: 'road grass',
    dice: 12,
    tries: 1.1,
    area: [-1, 22, -72, -44],
    kinds: ['grass', 'grass', 'grass', 'grass', 'grass', 'grass', 'grass', 'flower'],
    size: [0.7, 1.3],
    gap: 0.75,
    ok: (x, z) => {
      const o = openness(x, z);
      return bareAt(x, z) < 0.2 && before(x, z) > 1 ? 0.08 + 0.9 * smooth(0.08, 0.35, o) * (1 - smooth(0.5, 0.9, o)) : 0;
    },
    put: (q, x, z, k) => f.grow(q, x, z, k, leafy(f, q, x, z)),
  });
}
/** At the foot of the camp's face: ferns in groups and a few stones, with bare stretches between them. All of it stands on the ground before the rock, never in it. */
export function foot(f: Sower) {
  const line = HIGH.face,
    r = f.at(HIGH.up, 6, 'foot');
  for (let i = 3; i < line.length - 3; i++) {
    const a = line[i]!,
      b = line[i + 1]!,
      L = Math.hypot(b.x - a.x, b.z - a.z);
    for (let t = 0; t < L; t += 0.62) {
      const x0 = a.x + ((b.x - a.x) * t) / L,
        z0 = a.z + ((b.z - a.z) * t) / L,
        thick = noise2(x0 * 0.35 + 3, z0 * 0.35 + 8);
      if (thick < 0.39) continue;
      const stone = r.next() < 0.16,
        k = stone ? r.range(0.32, 0.6) : r.range(0.45, 0.85);
      /* from the rock outwards to the first spot with room */ for (let d = 0; d < 4.5; d += 0.2) {
        const x = x0 + ((a.z - b.z) / L) * d,
          z = z0 + ((b.x - a.x) / L) * d;
        if (!clearOfRock(x, z, k)) continue;
        if (f.free(x, z, stone ? 1 : 0.85, ['fern', 'rock', 'waymark', 'block', 'juniper'])) f.grow(stone ? 'rock' : 'fern', x, z, k, stone ? 6 : clamp(Math.floor(thick * 3) - 1, 0, 1));
        break;
      }
    }
  }
}
const clearOfRock = (x: number, z: number, k: number) => before(x, z) > 0 && !rockAt(x, z, 0.35 + 0.45 * k);
/** the same test that takes everything else out of the face */
const rockAt = (x: number, z: number, room: number) => inFace({ x, z }, room - 0.5);
