/** Semantic gameplay events. Keep docs/AUDIO_EVENTS.md in step with this map. What is heard of them is in src/audio. */
export interface GameEvents {
  footstep: { surface: 'earth' | 'water'; weight: number; x: number; z: number; /** 0 left fore, 1 right fore, 2 left hind, 3 right hind */ foot: number };
  'foliage.rustle': { strength: number; x: number; z: number };
  'hero.gait': { gait: 'idle' | 'sneak' | 'walk' | 'run' };
  'hero.bump': { speed: number; x: number; z: number };
  'hero.blink': Record<string, never>;
  'hero.sigh': Record<string, never>;
  'critter.flee': { kind: string; x: number; z: number };
  'region.color': { fraction: number };
  'caveman.suspicious': { id: string; x: number; z: number };
  'caveman.alarm': { id: string; x: number; z: number };
  'caveman.giveup': { id: string };
  'sign.hammer': { x: number; z: number };
  'camp.drum': { x: number; z: number };
  'friend.mood': { mode: string };
  /** the small one puts a foot down: 0 left, 1 right */ 'friend.step': { foot: number; x: number; z: number };
  'friend.bonk': { x: number; z: number };
  'item.grab': { kind: string };
  'item.give': { kind: string; to: string };
  'item.eat': { kind: string };
  'item.place': { kind: string };
  'hero.caught': { by: string };
  'hero.escaped': Record<string, never>;
  'hero.sleep': Record<string, never>;
  'hero.disguise': { on: boolean };
  'hero.under': { on: boolean };
  'hero.gasp': Record<string, never>;
  'croc.sing': { x: number; z: number };
  'frog.croak': { x: number; z: number };
  'pup.free': { n: number };
  'pup.home': { n: number };
  'fisher.mood': { mode: string };
  'fisher.net': { hit: boolean };
  'fisher.dunked': { x: number; z: number };
  'heron.land': Record<string, never>;
  'heron.leave': Record<string, never>;
  'geyser.blow': { x: number; z: number };
  'water.falls': { x: number; z: number };
  /** a child in the hall has its fun. glad: with him, as it runs past; else with the one it pokes */ 'kid.laugh': { glad: boolean; x: number; z: number };
  /** the armoured one comes down again as he shuffles aside */ 'giant.step': { x: number; z: number };
  /** the burnt stump breaks, or the totem gives way */ 'trunk.break': { x: number; z: number };
  /** at the very end, as long as he sleeps and the pictures go by */ 'hero.snore': { x: number; z: number };
  'giant.yawn': { x: number; z: number };
  'belly.rumble': { x: number; z: number };
  'mural.pose': { n: number };
  'kitten.pounce': { n: number; x: number; z: number };
  'region.enter': { region: string };
  'secret.found': { id: string };
  'quest.step': { step: string };
}
type Fn<K extends keyof GameEvents> = (e: GameEvents[K]) => void;
export class Bus {
  private m = new Map<string, Set<(e: never) => void>>();
  readonly counts: Record<string, number> = {};
  on<K extends keyof GameEvents>(k: K, f: Fn<K>) {
    let s = this.m.get(k);
    if (!s) this.m.set(k, (s = new Set()));
    s.add(f as never);
    return () => s.delete(f as never);
  }
  emit<K extends keyof GameEvents>(k: K, e: GameEvents[K]) {
    this.counts[k] = (this.counts[k] ?? 0) + 1;
    this.m.get(k)?.forEach((f) => (f as Fn<K>)(e));
  }
}
