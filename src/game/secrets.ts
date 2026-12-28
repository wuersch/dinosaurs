import type { Icon } from '../ui/icons';
import { words } from '../core/read';
/** Every secret there is, by the region that keeps it. How many there are, how many are found and how that is drawn is said here and nowhere else. */
export const SECRETS = {
  /** the drowned relative, the four frogs, the staring match, the fisherman's portraits */ swamp: ['relative', 'choir', 'stare', 'gallery'],
  /** the kitten in bed, his nose among the hands, the running herd, the spring that is just right */ caves: ['cosy', 'prints', 'herd', 'bath'],
} as const satisfies Record<string, readonly string[]>;
type Where = keyof typeof SECRETS;
export type Secret<W extends Where = Where> = (typeof SECRETS)[W][number];
/** From a save: each one once, and only those that exist. A bat on his head was one until the bats went, and older saves still have it. */
export const readFound = <W extends Where>(w: W, x: unknown) => {
  const had = words(x);
  return SECRETS[w].filter((s) => had.includes(s)) as Secret<W>[];
};
/** all of them, for the menu */ export const tally = (s: Record<Where, { found: readonly string[] }>) => ({
  found: s.swamp.found.length + s.caves.found.length,
  of: SECRETS.swamp.length + SECRETS.caves.length,
});
/** those of one region as a row, for the bubble: a star for each that is found, an empty place for each that is not */
export const row = (w: Where, found: readonly string[]): Icon[] => SECRETS[w].map((_, i) => (i < found.length ? 'star' : 'slot'));
