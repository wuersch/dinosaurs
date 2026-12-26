/** Semantic gameplay events. Keep docs/AUDIO_EVENTS.md in step with this map. */
export interface GameEvents {
  footstep: { surface: 'earth' | 'water'; weight: number; x: number; z: number };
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
  'fisher.dunked': Record<string, never>;
  'heron.land': Record<string, never>;
  'heron.leave': Record<string, never>;
  'geyser.blow': { x: number; z: number };
  'water.falls': { x: number; z: number };
  'giant.yawn': { x: number; z: number };
  'belly.rumble': { x: number; z: number };
  'mural.pose': { n: number };
  'kitten.pounce': { n: number };
  'bats.fly': { x: number; z: number };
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
/** Ships silent: subscribed to everything, plays nothing. */
export class NoopAudio {
  constructor(bus: Bus) {
    bus.on('footstep', () => {});
    bus.on('foliage.rustle', () => {});
  }
}
