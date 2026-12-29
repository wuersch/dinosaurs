import { CAVES_PART, type CavesState } from './caves';
import { nums, num, obj, words, type Raw } from '../core/read';
import { JUNGLE, type JungleState } from './jungle';
import { NEST, PRICE } from './layout';
import { SWAMP_PART, type SwampState } from './swamp';
export const KEY = 'sauropod.save',
  /** the last save that was given up or could not be read, kept for the day somebody wants it back */ ASIDE =
    'sauropod.save.aside',
  VERSION = 7;
export type Where = 'place' | 'mouth' | 'ground' | 'gone' | 'rug' | 'dome';
/** What is worth remembering between visits. */
export interface State {
  v: 7;
  hero: [number, number, number];
  clock: number;
  eaten: number;
  learn: string[];
  loot: [string, Where, number, number][];
  seconds: number;
  /* every region has a part of its own */
  jungle: JungleState;
  swamp: SwampState;
  caves: CavesState;
}
export const fresh = (): State => ({
  v: 7,
  hero: [NEST.x, NEST.z, 1.25],
  clock: 8,
  eaten: 0,
  learn: [],
  loot: [],
  seconds: 0,
  jungle: JUNGLE.fresh(),
  swamp: SWAMP_PART.fresh(),
  caves: CAVES_PART.fresh(),
});
/** One step per version, from the number it is filed under to the next. When a field changes its meaning, raise VERSION and add the step here. */
const MIGRATE: Record<number, (s: Raw) => Raw> = {
  /* 3 -> 4: the egg is with the croc mother, not in the kitchen; the ear defenders are put away; there is one bread, in the kitchen window. Bread given before still counts. */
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
  /* 5 -> 6: granny asks for two foods, and the bread is for the one at the caves. What she already has counts, also bread; there is a new one in the window. */
  5: (s) => {
    const j = (s.jungle ?? {}) as Raw,
      loot = (Array.isArray(s.loot) ? s.loot : []).filter(
        (l) => !(Array.isArray(l) && l[0] === 'loaf' && (l[1] === 'rug' || l[1] === 'gone')),
      );
    return {
      ...s,
      v: 6,
      loot,
      jungle: Array.isArray(j.given) && j.given.length >= PRICE && j.hat === 'stall' ? { ...j, hat: 'rug' } : j,
    };
  },
  /* 6 -> 7: one chain. The friend comes out of the egg: whoever has him has hatched it, whoever had only met him has not. A light for the armoured one means that he has made room. The post is whole again unless the drum is home. */
  6: (s) => {
    const j = (s.jungle ?? {}) as Raw,
      c = (s.caves ?? {}) as Raw,
      sw = (s.swamp ?? {}) as Raw,
      ally = j.pal === 'ally',
      done = j.done === true;
    return {
      ...s,
      v: 7,
      loot: (Array.isArray(s.loot) ? s.loot : [])
        .filter(Array.isArray)
        .flatMap((l) =>
          l[0] === 'stone' && ally ? [['stone', 'gone', l[2], l[3]]] : l[0] === 'glow' && l[1] === 'rug' ? [] : [l],
        ),
      swamp: { ...sw, pups: sw.tads },
      jungle: { ...j, pal: ally ? 'ally' : 'none', rope: !done, empty: done },
      caves: {
        ...c,
        bowl: ally ? 'hatched' : 'none',
        open: c.lit === true,
        told: c.lit === true,
        poses: c.lit === true ? 3 : c.poses,
      },
    };
  },
  /* 4 -> 5: what belongs to the camp's story has a part of its own, as the swamp already had */
  4: (s) => ({ ...s, v: 5, jungle: s }),
};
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
  while (v < VERSION && MIGRATE[v]) s = MIGRATE[v++]!(s as Raw);
  if (v !== VERSION || !obj(s)) return null;
  const d = fresh(),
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
      eaten: num(s.eaten, 0),
      learn: words(s.learn),
      loot,
      seconds: num(s.seconds, 0),
      jungle: JUNGLE.read(obj(s.jungle) ? s.jungle : {}),
      swamp: SWAMP_PART.read(obj(s.swamp) ? s.swamp : {}),
      caves: CAVES_PART.read(obj(s.caves) ? s.caves : {}),
    },
  };
}
/** What is stored, or nothing where the browser refuses to say. */
export function stored() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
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
