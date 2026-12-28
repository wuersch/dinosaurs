import type { Intent } from '../core/input';
import type { Icon } from '../ui/icons';
import type { Cast } from './cast';
import type { Loot } from './loot';
import type { Where } from './save';
import type * as THREE from 'three';
/** a light at night: its own flicker, where, how far it reaches, how bright */
export type PutLamp = (seed: number, x: number, y: number, z: number, r: number, w: number, cold?: boolean) => void;
/** Somebody or something that takes what he puts down here: how it is called, where the thing goes, what becomes of it, and what follows. */
export interface Taker {
  to: string;
  at: THREE.Vector3;
  /** on the ground: his head has to be down there. Else in somebody's hands: level with them */ low: boolean;
  as: Where;
  done(): void;
}
/** What a hint is about: the thing in front of his mouth, or anything else. */
export type HintFor = 'near' | 'else';
/**
 * A place with its own people, rules and story. The session asks every region in the order of regions.ts; one that has nothing to say leaves a method out.
 * Its land is a Ground (world/ground.ts), what stands on it is planted by the world.
 */
export interface Region {
  readonly name: string;
  /** models and people, once */ load(cast: Cast): void;
  /** the state is there, new or from a save: everybody to where it says */ settle(): void;
  /** a new game begins, with him asleep or not */ begin?(asleep: boolean): void;
  /** he was saved here and may not wake up here: where instead */ shelter?(x: number, z: number): [number, number] | null;

  /** a scene plays by itself, the player waits */ readonly busy: boolean;
  /** in the middle of something no save may remember */ readonly midway: boolean;
  /** the day stands still */ readonly timeless?: boolean;
  /** has something over his head that no thought may cover */ readonly speaking?: boolean;
  /** how far the camera steps back, 0 = as usual */ readonly room?: number;
  /** by how many degrees it looks up */ readonly tilt?: number;
  /** and by how many more past him, for something high */ readonly rise?: number;

  /** the player's wishes, changed where he is not free to follow them */ steer(it: Intent, dt: number): Intent;
  /** the action key, mouth empty. True when it was for this region, before anything is picked up */ press(): boolean;
  /** he is about to take this. True when it goes differently */ takes?(l: Loot): boolean;
  /** the action key, and nothing within reach */ pressIdle?(): boolean;
  /** not to be had yet, whatever he does */ guards?(l: Loot): boolean;
  /** it is not there at this hour */ hides?(l: Loot): boolean;
  /** who would take it here, if his head were in the right place. Asked every frame */ wants?(l: Loot): Taker | null;
  /** not wanted, or his head is not where it can be taken */ refuse?(l: Loot): void;
  /** he put it on the ground */ dropped?(l: Loot): void;
  /** he has eaten something */ ate?(): void;
  /** a noise everybody hears */ hear?(x: number, z: number, r: number): void;

  /** rules and people, every step */ update(dt: number, it: Intent): void;
  /** after his mouth has moved: whoever follows him, and all bodies */ after?(dt: number, it: Intent): void;
  /** what he has on his mind here, for a player who stands still */ plan?(): Icon[];

  /** how he feels, for the same player in the plain game */ mood?(): Icon[];

  lamps?(put: PutLamp, night: number): void;
  /** over the heads, first */ marks?(dt: number): void;
  /** what people want, and where to go */ draw?(dt: number): void;
  /** a key cap where it works. True when no other hint of this sort is needed */ hint?(
    dt: number,
    about: HintFor,
    l: Loot | null,
  ): boolean;
  /** on the bare page, over everything */ plate?(): void;

  /** captures and trials: nothing running, nothing to say */ mute(): void;
  /** gray room: everybody back to his place */ trial?(): void;
  report(): object;
}
