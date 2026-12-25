import { LOOT, NEST, PRICE, type LootKind } from './layout';
import { TRAPS } from '../world/marsh';
import { freshSwamp, type SwampState } from './swamp';
export const KEY = 'sauropod.save',
  /** the last save that was given up or could not be read, kept for the day somebody wants it back */ ASIDE =
    'sauropod.save.aside',
  VERSION = 4;
export type Where = 'place' | 'mouth' | 'ground' | 'gone' | 'rug' | 'dome';
/** What is worth remembering between visits. */
export interface State {
  v: 4;
  hero: [number, number, number];
  clock: number;
  ate: boolean;
  given: LootKind[];
  hat: 'stall' | 'rug' | 'worn' | 'ground';
  hatAt: [number, number];
  pal: 'none' | 'met' | 'ally';
  rope: boolean;
  tugged: boolean;
  done: boolean;
  caught: number;
  naps: number;
  eaten: number;
  learn: string[];
  loot: [string, Where, number, number][];
  seconds: number;
  swamp: SwampState;
}
export const fresh = (): State => ({
  v: 4,
  hero: [NEST.x, NEST.z, 1.25],
  clock: 8,
  ate: false,
  given: [],
  hat: 'stall',
  hatAt: [0, 0],
  pal: 'none',
  rope: true,
  tugged: false,
  done: false,
  caught: 0,
  naps: 0,
  eaten: 0,
  learn: [],
  loot: [],
  seconds: 0,
  swamp: freshSwamp(),
});
/** One step per version, from the number it is filed under to the next. When a field changes its meaning, raise VERSION and add the step here. */
const MIGRATE: Record<number, (s: Record<string, unknown>) => Record<string, unknown>> = {
  /* 3 -> 4: the egg is with the toad mother, not in the kitchen; the ear defenders are put away; there is one bread, in the kitchen window. Bread given before still counts. */
  3: (s) => {
    const loot = (Array.isArray(s.loot) ? s.loot : []).filter(Array.isArray).flatMap((l) => {
      if (l[0] === 'pie' || l[0] === 'bread') return l[1] === 'rug' ? [['loaf', ...l.slice(1)]] : [];
      /* whoever is a friend has had his egg */ return l[0] === 'stone'
        ? [['stone', s.done ? 'gone' : s.pal === 'ally' ? 'dome' : l[1], l[2], l[3]]]
        : [l];
    });
    return {
      ...s,
      v: 4,
      loot,
      ...(Array.isArray(s.given) && s.given.length >= PRICE && s.hat === 'stall' ? { hat: 'rug' } : {}),
    };
  },
};
const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const flag = (x: unknown, d: boolean) => (typeof x === 'boolean' ? x : d);
const one = <T extends string>(x: unknown, of: readonly T[], d: T) => (of.includes(x as T) ? (x as T) : d);
const nums = <T extends number[]>(x: unknown, d: T) =>
  Array.isArray(x) && x.length === d.length && x.every((q) => Number.isFinite(q)) ? (x as T) : d;
const words = (x: unknown) => (Array.isArray(x) ? x.filter((q): q is string => typeof q === 'string') : []);
/** Whatever the text holds, the result can be played: a field that makes no sense gets its default. Null when there is nothing to go by: no save, not a save, or one from a newer build. */
export function readSave(raw: string | null): { state: State; map: string | null } | null {
  let s: unknown;
  try {
    s = JSON.parse(raw ?? 'null');
  } catch {
    return null;
  }
  if (!obj(s)) return null;
  let v = num(s.v, 0);
  while (v < VERSION && MIGRATE[v]) s = MIGRATE[v++]!(s as Record<string, unknown>);
  if (v !== VERSION || !obj(s)) return null;
  const d = fresh(),
    w = obj(s.swamp) ? s.swamp : {},
    D = d.swamp,
    tads = Array.isArray(w.tads) ? w.tads : [],
    kinds = new Set<string>(LOOT.map((l) => l.kind)),
    places: Where[] = ['place', 'ground', 'gone', 'rug', 'dome'];
  const loot = (Array.isArray(s.loot) ? s.loot : []).filter(
    (l): l is State['loot'][number] =>
      Array.isArray(l) && typeof l[0] === 'string' && places.includes(l[1]) && Number.isFinite(l[2]) && Number.isFinite(l[3]),
  );
  return {
    map: typeof s.map === 'string' ? s.map : null,
    state: {
      v: VERSION,
      hero: nums(s.hero, d.hero),
      clock: num(s.clock, d.clock),
      ate: flag(s.ate, d.ate),
      given: words(s.given).filter((k): k is LootKind => kinds.has(k)),
      hat: one(s.hat, ['stall', 'rug', 'worn', 'ground'], d.hat),
      hatAt: nums(s.hatAt, d.hatAt),
      pal: one(s.pal, ['none', 'met', 'ally'], d.pal),
      rope: flag(s.rope, d.rope),
      tugged: flag(s.tugged, d.tugged),
      done: flag(s.done, d.done),
      caught: num(s.caught, 0),
      naps: num(s.naps, 0),
      eaten: num(s.eaten, 0),
      learn: words(s.learn),
      loot,
      seconds: num(s.seconds, 0),
      swamp: {
        entered: flag(w.entered, D.entered),
        tads: TRAPS.map((_, i) => (tads[i] === 1 || tads[i] === 2 ? tads[i] : 0)),
        asked: flag(w.asked, D.asked),
        found: words(w.found),
        nets: num(w.nets, 0),
        dunks: num(w.dunks, 0),
      },
    },
  };
}
/** Before a save is replaced or given up it goes here. A game of under a minute never pushes out one that is there already. */
export function setAside(raw: string | null) {
  if (raw)
    try {
      if (localStorage.getItem(ASIDE) && num((JSON.parse(raw) as State).seconds, 0) < 60) return;
    } catch {
      /* not even readable: keep it, it may be a cut-off one */
    }
  if (raw)
    try {
      localStorage.setItem(ASIDE, raw);
    } catch {
      /* no room: the save itself matters more */
    }
}
