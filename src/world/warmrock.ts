import { clamp, lerp, smooth } from '../core/rng';
import { WARM_ROCKS } from './lines';
import { bedAt, lean, noise3, relief, type Body } from './rock';
import { LAKE, LIP, POOLS_WARM, floorAt, hotAt, lakeward, lipAt, rimDist, thickAt, type Pool } from './warmland';
/** The rock round the warm ground, as a solid: outcrops of the mountain's own beds, and the basins the hot water has built. Made ahead: node tools/rock.mjs --of=warm */
const SQUARE = 3.4,
  /* the mountain's beds lean down to the east; here they come up again, or the lowest would be missing */ lift = (x: number) => 3.6 * smooth(48, 56, x) + 0.06 * Math.max(0, x - 56);
interface Mass {
  x: number;
  z: number;
  a: number;
  b: number;
  c: number;
  s: number;
  top: number;
}
/** the nearest height at which a thick bed ends: a thin one on top would look like a lid */
const ends = (x: number, z: number, y: number) => {
  let best = y,
    d = 9;
  for (let t = -2; t < 2; t += 0.02) {
    const q = y + t + lift(x) - lean(x, z);
    if (Math.floor(bedAt(q)) !== Math.floor(bedAt(q + 0.02)) && ![1, 4, 6, 8, 11, 15].includes(Math.floor(bedAt(q))) && Math.abs(t) < d) [best, d] = [y + t, Math.abs(t)];
  }
  return best;
};
const at = (m: Mass, x: number, y: number, z: number) => {
  const dx = x - m.x,
    dz = z - m.z,
    u = Math.abs(dx * m.c + dz * m.s),
    v = Math.abs(dz * m.c - dx * m.s),
    /* round its line as far as it is long, and square at the ends */ q = (Math.max(0, u - (m.a - m.b)) ** SQUARE + v ** SQUARE) ** (1 / SQUARE),
    t = y / Math.max(2, m.top),
    /* broad at the foot: these stand alone, and nothing here may look like a cap on a stalk */ R = m.b * (1.16 - 0.2 * smooth(0, 0.9, t)),
    rim = Math.min(0.32, m.b * 0.2),
    /* it has broken off along joints, not in a curve */ br = 1.1 * m.b * (noise3(x * 0.42 + m.x, 0.3, z * 0.42 + m.z) - 0.5) + 0.35 * (noise3(x * 1.1, 5.1, z * 1.1) - 0.5),
    e = q - R + rim + br,
    f = y - m.top + rim,
    d = Math.hypot(Math.max(e, 0), Math.max(f, 0)) + Math.min(Math.max(e, f), 0) - rim;
  if (d > 3) return d;
  /* what is small has small steps */ return d - relief(x, y + lift(x), z) * lerp(0.26, 0.5, clamp((m.b - 0.8) / 1.8)) * lerp(0.45, 1, smooth(0.2, 3, m.top));
};
/** a basin: a wall round it with folds in it, then hollowed out */
const basin = (d: number, p: Pool, x: number, y: number, z: number) => {
  const m = rimDist(p, x, z);
  if (m > 2) return d;
  const lip = lipAt(p, x, z),
    a = Math.atan2(z - p.mid.z, x - p.mid.x),
    low = clamp((lip - y) / 0.9),
    out = thickAt(p, x, z) + 0.16 * low + 0.07 * low * Math.sin(a * Math.round(p.far * 7) + 2 * Math.sin(a * 3)),
    u = m - out + 0.12,
    v = y - lip + 0.12,
    wall = Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - 0.12;
  d = Math.min(d, wall);
  return m < 0.3 ? Math.max(d, Math.min(-m, 0.6 * (y - floorAt(p, x, z, Math.min(m, 0))))) : d;
};
export const warm = (): Body & { all: Mass[] } => {
  const all: Mass[] = WARM_ROCKS.map(([x, z, a, b, w, top]) => ({ x, z, a, b, c: Math.cos(w), s: Math.sin(w), top: top < 1.5 ? top : ends(x, z, top) })),
    f = (x: number, y: number, z: number, near = all) => {
      let d = 9;
      for (const m of near) {
        const q = at(m, x, y, z),
          h = Math.max(0, 0.25 - Math.abs(d - q)) / 0.25;
        d = Math.min(d, q) - h * h * 0.25 * 0.25;
      }
      if (y < 3) for (const p of POOLS_WARM) d = basin(d, p, x, y, z);
      return d;
    };
  return {
    f,
    all,
    near: (x, y, z, r) => all.filter((m) => Math.hypot(x - m.x, z - m.z) - m.a - 1 < r && y - m.top < r + 0.5),
    cell: 0.17,
    low: [44.5, -2.1, -124.5],
    size: [38, 11.5, 48],
    deep: () => 0,
    lift,
    hot: (x, y, z) => {
      const pool = !all.some((m) => at(m, x, y, z) < 0.12) && POOLS_WARM.some((p) => rimDist(p, x, z) < 0.75 && y < p.level + LIP + 0.1),
        /* a basin is coloured down to its foot, rock only where the water touches it */ d = pool ? Math.min(0.64, hotAt(x, y, z)) : hotAt(x, y, z),
        own = pool || (lakeward(x, z) > 0.3 && y < LAKE + 0.4);
      return own ? clamp(1 - d / 1.6) : 0;
    },
  };
};
