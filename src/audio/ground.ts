import { HOME, CAMP } from '../world/lines';
import { earthAt } from '../world/high';
import { marshMask } from '../world/marsh';
import { pageDist } from '../world/outer';
import { ROCK, bareAt, darkAt, tunnelAt } from '../world/stone';
import { dampAt, depthAt, openness, pondDist } from '../world/terrain';
import { glowAt, warmWater } from '../world/warmland';
import { trodden } from '../world/ways';
/** What he hears under his foot. The world itself knows only earth and water, and that is what people go by when they listen; this here is for the ear alone. */
export type Under = 'earth' | 'grass' | 'leaves' | 'twigs' | 'stone' | 'hall' | 'crust' | 'mud' | 'water' | 'deep' | 'paper';
/** the nest's own size, as dressing.ts puts it down */ const NEST = 1.25;
export function under(x: number, z: number): Under {
  const deep = depthAt(x, z);
  if (deep > 0.6) return 'deep';
  if (deep > 0.05 || pondDist(x, z) < 0.1 || warmWater(x, z) > -Infinity) return 'water';
  if (Math.hypot(x - HOME.x, z - HOME.z - 0.5) < NEST) return 'twigs';
  /* beyond the painted land there is only the sheet */ if (pageDist(x, z) < 0.9) return 'paper';
  if (darkAt(x, z) > 0.5 || tunnelAt(x, z) > 0.15) return 'hall';
  if (glowAt(x, z) > 0.5) return 'crust';
  if (bareAt(x, z) > 0.5) return 'stone';
  if (marshMask(x, z) > 0.35 || dampAt(x, z) > 0.5) return 'mud';
  if (trodden(x, z)[1] > 0.45 || earthAt(x, z) > 0.45 || Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.r - 2.5) return 'earth';
  /* up at the mountain there is short grass between the rocks, and no undergrowth */ return openness(x, z) > 0.4 || ROCK.mask(x, z) > 0.5 ? 'grass' : 'leaves';
}
