import { smooth } from '../core/rng';
import { curve, noise2, seg, type P2 } from './ground';
import { EDGE } from './outer';
import { BACK, FERNWAY, HIGH, TO_CAMP, TO_CAVES, TO_GRANNY, TO_MOUTH, TO_SWAMP, TRAILS, type Way } from './lines';
/** The ways as they lie on the ground. One line for each, bent and swinging, and everything asks this one: what is painted, where he can walk, what grows beside it, the map and the check. */
interface Laid {
  way: Way;
  line: P2[];
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}
/** how far from a line anybody asks */ const REACH = 13;
const lay = (way: Way): Laid => {
  const line = way.kind === 'bare' ? way.points : curve(way.points, 1.3, way.swing),
    xs = line.map((p) => p.x),
    zs = line.map((p) => p.z);
  return {
    way,
    line,
    x0: Math.min(...xs) - REACH,
    x1: Math.max(...xs) + REACH,
    z0: Math.min(...zs) - REACH,
    z1: Math.max(...zs) + REACH,
  };
};
const LAID = new Map([TO_SWAMP, TO_CAMP, TO_GRANNY, BACK, TO_CAVES, TO_MOUTH, FERNWAY, ...TRAILS].map((w) => [w, lay(w)])),
  DRAWN = [...LAID.values()].filter((l) => l.way.trod);
/** its middle line, a point every metre or so */
export const lineOf = (w: Way) => LAID.get(w)!.line;
const metres = (l: Laid, x: number, z: number) => {
  if (x < l.x0 || x > l.x1 || z < l.z0 || z > l.z1) return 99;
  let d = 99;
  for (let i = 1; i < l.line.length; i++) d = Math.min(d, seg(x, z, l.line[i - 1]!, l.line[i]!));
  return d;
};
/** metres to the middle of a way; 99 where it is far away */
export const wayDist = (w: Way, x: number, z: number) => metres(LAID.get(w)!, x, z);
/** metres to the nearest trail that is only a gap in the plants */
export const trailDist = (x: number, z: number) => Math.min(...TRAILS.map((t) => wayDist(t, x, z)));
/** how trodden the ground is, 0..1, and how much of that is the people's brown earth */
export function trodden(x: number, z: number): [open: number, earth: number] {
  let open = 0,
    earth = 0;
  for (const l of DRAWN) {
    const d = metres(l, x, z),
      { kind, thin, soil, grows } = l.way,
      /* how far it has become a road */ g = grows ? smooth(grows.from, grows.to, z) : 0,
      trod = grows ? l.way.trod!.map((t, i) => t + (grows.trod[i]! - t) * g) : l.way.trod;
    if (d > 4) continue;
    /* no edge is even: wide and narrow in turn, and ragged */ const k =
        (1 + 0.36 * (noise2(x * 0.21 + 50, z * 0.21) - 0.5)) * (thin ? 1 - (1 - thin.k) * smooth(thin.from, thin.to, z) : 1),
      e = d + (noise2(x * 1.1 + 7, z * 1.1) - 0.5) * (kind === 'people' ? 0.5 : 0.25 + 0.25 * g),
      o = 1 - smooth(trod![0] * k, trod![1] * k, e);
    /* a trail is a line of lower plants and no more; and where only he walks, grass stays between his feet */ open = Math.max(
      open,
      kind === 'faint' ? (0.34 + 0.66 * g) * o : l.way.green ? o * (1 - 0.5 * (1 - smooth(0.08, 0.42, d))) : o,
    );
    earth = Math.max(earth, o * (kind === 'people' ? 1 : soil ? smooth(soil[0], soil[1], z) : /* first only patches of it */ smooth(0.2, 0.95, g)));
  }
  {
    const { x: a, z: b, r } = HIGH.court,
      o = 1 - smooth(r - 0.9, r + 0.2, Math.hypot(x - a, z - b) + 1.5 * (noise2(x * 0.45 + 11, z * 0.45) - 0.5) + 0.4 * (noise2(x * 1.3, z * 1.3) - 0.5));
    open = Math.max(open, o);
    earth = Math.max(earth, o);
  }
  return [open, earth];
}
const LANED = [TO_SWAMP, BACK, ...TRAILS.filter((t) => EDGE || !t.shut)].map((w) => LAID.get(w)!);
/** metres to the edge of the ground he can walk on along the ways, negative on it; without the trails if one asks for what may grow there. Those over the rock are in stone.ts */
export const laneEdge = (x: number, z: number, trails = true) => {
  let d = 99;
  for (const l of LANED) if (trails || l.way.kind !== 'faint') d = Math.min(d, metres(l, x, z) - l.way.lane);
  return d;
};
