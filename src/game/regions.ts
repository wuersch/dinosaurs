import { ROUND } from '../world/marsh';
import { Caves } from './caves';
import { Jungle } from './jungle';
import type { Region } from './region';
import type { Session } from './session';
import { Swamp } from './swamp';
/** Every region of the game, in the order in which they are asked. A new one is added here; its land goes into GROUNDS in world/terrain.ts. */
export function regions(s: Session): Region[] {
  const swamp = new Swamp(s, ROUND),
    jungle = new Jungle(s, swamp);
  /* the egg the camp's story needs is with the croc mother */ return [jungle, swamp, new Caves(s, jungle, swamp)];
}
