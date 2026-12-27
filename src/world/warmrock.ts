import { clamp, lerp, smooth } from '../core/rng';
import { WARM_ROCKS, type WarmRock } from './lines';
import { noise3, relief, type Body } from './rock';
import { WARM, rimmed, warmHeight } from './warmland';
/** The rock round the warm ground, as a solid, in the mountain's own beds: masses that are narrow above the foot and wide at the top, deposit that hangs from their edge, and the rims the springs have built. Made ahead: node tools/rock.mjs --of=warm */
const SQUARE = 2.3,
  /* the mountain's beds lean down to the east; here they come up again, or the lowest would be missing */ lift = (x: number) => 3.6 * smooth(48, 56, x) + 0.06 * Math.max(0, x - 56);
interface Mass {
  x: number;
  z: number;
  r: number;
  top: number;
  over: number;
  id: number;
}
const at = (m: Mass, x: number, y: number, z: number) => {
  const dx = x - m.x,
    dz = z - m.z,
    /* no two have the same outline */ k = 1 + 0.5 * (noise3(m.id * 3.1 + (dx / m.r) * 0.7, 1.7, (dz / m.r) * 0.7 + 7) - 0.5),
    q = (Math.abs(dx) ** SQUARE + Math.abs(dz) ** SQUARE) ** (1 / SQUARE) / k,
    H = m.top + 0.9,
    t = (y + 0.9) / H,
    cap = m.r * (1 + 0.24 * m.over),
    waist = m.r * (1 - 0.3 * m.over),
    R = t < 0.5 ? lerp(m.r * 1.12, waist, smooth(0, 0.42, t)) : lerp(waist, cap, smooth(0.5, 0.74, t)),
    rim = Math.min(0.55, H * 0.2),
    u = q - R + rim,
    v = y - m.top - 0.25 * (noise3(x * 0.4, m.id, z * 0.4) - 0.5) + rim;
  let d = Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - rim;
  if (d < 2.5) {
    const big = clamp((m.r - 1) / 1.6);
    /* its top is one whole slab */ d -= relief(x, y + lift(x), z) * lerp(0.22, 0.42, big) * lerp(0.25, 1, smooth(0.1, 0.9, m.top - y));
  }
  /* what hangs from its edge: the water has run over it and left its lime there */ if (m.over > 0.45) {
    const L = Math.hypot(dx, dz) || 1,
      /* the place on the edge it belongs to */ ex = m.x + (dx / L) * cap,
      ez = m.z + (dz / L) * cap,
      from = m.top - H * 0.17,
      n = noise3(ex * 1.7, m.id * 2.3, ez * 1.7),
      len = (0.15 + 2.1 * Math.max(0, n - 0.34)) * Math.min(1, H / 4) * (0.6 + 0.6 * m.over),
      s = (from - y) / len;
    if (s > -0.6 && s < 1.3) {
      const w = 0.27 * (1 - 0.75 * clamp(s)),
        c = Math.max(Math.abs(q - (cap - 0.12)) - w, (s - 1) * len, y - from - 0.4);
      d = Math.min(d, c * 0.8);
    }
  }
  return d;
};
export const warm = (): Body & { all: Mass[] } => {
  const all: Mass[] = WARM_ROCKS[WARM].map(([x, z, r, top, over]: WarmRock, id) => ({ x, z, r, top, over, id })),
    f = (x: number, y: number, z: number, near = all) => {
      let d = 9;
      for (const m of near) {
        const q = at(m, x, y, z),
          h = Math.max(0, 0.5 - Math.abs(d - q)) / 0.5;
        d = Math.min(d, q) - h * h * 0.5 * 0.25;
      }
      if (y < 2) {
        const k = rimmed(x, z);
        if (k > 0) d = Math.min(d, (y - warmHeight(x, z) + 0.6 * (1 - smooth(0, 0.6, k))) * 0.62);
      }
      return d;
    };
  return {
    f,
    all,
    near: (x, y, z, r) => all.filter((m) => Math.hypot(x - m.x, z - m.z) - m.r * 1.9 < r && y - m.top < r + 0.5),
    cell: 0.19,
    low: [46.5, -1.7, -123.5],
    size: [36, 9.6, 42.5],
    deep: () => 0,
    lift,
  };
};
