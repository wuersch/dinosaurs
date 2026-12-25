import { NEST, type LootKind } from './layout';
import { freshSwamp, type SwampState } from './swamp';
export const KEY = 'sauropod.save';
export type Where = 'place' | 'mouth' | 'ground' | 'gone' | 'rug' | 'dome';
/** What is worth remembering between visits. */
export interface State { v: 3; hero: [number, number, number]; clock: number; ate: boolean; given: LootKind[]; hat: 'stall' | 'rug' | 'worn' | 'ground'; hatAt: [number, number]; pal: 'none' | 'met' | 'ally'; rope: boolean; tugged: boolean; done: boolean; caught: number; naps: number; eaten: number; learn: string[]; loot: [string, Where, number, number][]; seconds: number; swamp: SwampState }
export const fresh = (): State => ({ v: 3, hero: [NEST.x, NEST.z, 1.25], clock: 8, ate: false, given: [], hat: 'stall', hatAt: [0, 0], pal: 'none', rope: true, tugged: false, done: false, caught: 0, naps: 0, eaten: 0, learn: [], loot: [], seconds: 0, swamp: freshSwamp() });
