import type { Obstacle } from '../hero/hero';
import { Rng, smooth } from '../core/rng';
import { SPECIES } from './plants';
/** One thing that stands or lies on the ground. */
export interface Item {
  s: string;
  x: number;
  z: number;
  k: number;
  yaw: number;
  tint: number;
  /** which of its kind's shapes */ v: number;
  /** height it stands at, if not on the ground: on a rock */ y?: number;
  /** somebody has pushed it aside for good: this far, in x and z */ lean?: [number, number];
}
/** Things that lie low enough to walk over. */
export const SMALL = ['pebble', 'litter', 'grass', 'flower'];
const CELL = 2,
  mix = (h: number, n: number) => {
    h = Math.imul(h ^ n, 0x5bd1e995);
    h ^= h >>> 13;
    h = Math.imul(h, 0x27d4eb2f);
    return h ^ (h >>> 15);
  },
  word = (s: string) => [...s].reduce((h, c) => mix(h, c.charCodeAt(0)), 7);
/** 0..1, for what stands in groups with gaps between them; f: how close the groups are */
export const clump = (x: number, z: number, f: number) => smooth(0.45, 0.7, 0.5 + 0.5 * Math.sin(x * f + 1) * Math.cos(z * f * 1.3 + 2));
/** The dice of one spot: the same place, the same throw. */
export const spot = (x: number, z: number, what = '', seed = 0) =>
  new Rng(mix(mix(mix(word(what), seed), Math.round(x * 100)), Math.round(z * 100)));
/** A piece of planting. What it asks the land may only depend on what is near: then a change to the land moves only what stands beside it. */
export interface Bed {
  /** its own dice; another number, another throw */ name: string;
  dice: number;
  /** tries on each square metre */ tries: number;
  /** x from, to, z from, to */ area: readonly [number, number, number, number];
  kinds: string | string[];
  size: [number, number];
  /** 0..1, how likely something takes here */ ok: (x: number, z: number, s: string) => number;
  /** metres to others of the kinds in `apart` (its own if there is none), or a rule of its own */ gap:
    number | ((x: number, z: number) => boolean);
  apart?: string[];
  put: (s: string, x: number, z: number, k: number, r: Rng) => void;
}
/**
 * Everything that is planted. Each square of the ground throws its own dice, so a plant's place, kind, size, turn and shape come from where it stands
 * and not from its number in a list: a change to the land changes only what grows there.
 */
export class Sower {
  readonly items: Item[] = [];
  private grid = new Map<string, Item[]>();
  private made: Record<string, number> = {};
  constructor(
    private seed: number,
    readonly solid: Obstacle[],
  ) {}
  /** the dice of one spot */
  at(x: number, z: number, what = '') {
    return spot(x, z, what, this.seed);
  }
  private add(i: Item) {
    this.items.push(i);
    const k = `${Math.floor(i.x / 4)},${Math.floor(i.z / 4)}`,
      l = this.grid.get(k);
    if (l) l.push(i);
    else this.grid.set(k, [i]);
  }
  /** Grown: turn and shape come from the spot. */
  grow(s: string, x: number, z: number, k: number, tint: number, yaw?: number) {
    const r = this.at(x, z, s),
      turn = r.range(0, 6.28);
    this.add({ s, x, z, k, yaw: yaw ?? turn, tint, v: Math.floor(r.next() * SPECIES[s]!.variants) });
  }
  /** Pushes aside what was planted last. */
  lean(x: number, z: number) {
    this.items[this.items.length - 1]!.lean = [x, z];
  }
  /** Set by hand: its shape goes by the order in which its kind is set, so that neighbours differ. Only for what always stands there: whatever is left out where there is no room must be grown. */
  set(s: string, x: number, z: number, k: number, tint: number, yaw: number, y?: number) {
    const n = (this.made[s] = (this.made[s] ?? -1) + 1);
    this.add({ s, x, z, k, yaw, tint, v: n % SPECIES[s]!.variants, ...(y === undefined ? {} : { y }) });
  }
  /** everything within d metres */
  near(x: number, z: number, d: number) {
    const o: Item[] = [];
    for (let a = Math.floor((x - d) / 4); a <= Math.floor((x + d) / 4); a++)
      for (let b = Math.floor((z - d) / 4); b <= Math.floor((z + d) / 4); b++)
        for (const i of this.grid.get(`${a},${b}`) ?? []) if (Math.hypot(i.x - x, i.z - z) <= d) o.push(i);
    return o;
  }
  free(x: number, z: number, d: number, kinds: string[]) {
    return !this.near(x, z, d).some((i) => kinds.includes(i.s));
  }
  sow(b: Bed) {
    const [x0, x1, z0, z1] = b.area,
      id = mix(mix(word(b.name), this.seed), b.dice),
      kinds = [b.kinds].flat(),
      apart = b.apart ?? kinds,
      up: { turn: number; s: string; x: number; z: number; k: number; r: Rng }[] = [];
    for (let i = Math.floor(x0 / CELL); i * CELL < x1; i++)
      for (let j = Math.floor(z0 / CELL); j * CELL < z1; j++) {
        const r = new Rng(mix(mix(id, i), j));
        for (let n = Math.floor(b.tries * CELL * CELL + r.next()); n > 0; n--) {
          const x = (i + r.next()) * CELL,
            z = (j + r.next()) * CELL,
            luck = r.next(),
            turn = r.next(),
            s = r.pick(kinds),
            k = r.range(...b.size),
            own = new Rng(r.next() * 4294967296);
          if (x < x0 || x > x1 || z < z0 || z > z1 || luck > b.ok(x, z, s)) continue;
          up.push({ turn, s, x, z, k, r: own });
        }
      }
    /* whoever drew the lower number takes the room; the number belongs to the spot too, so what happens far away does not matter */ up.sort(
      (a, c) => a.turn - c.turn,
    );
    for (const { s, x, z, k, r } of up)
      if (typeof b.gap === 'number' ? this.free(x, z, b.gap, apart) : b.gap(x, z)) b.put(s, x, z, k, r);
  }
}
