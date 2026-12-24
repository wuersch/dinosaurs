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
}
type Fn<K extends keyof GameEvents> = (e: GameEvents[K]) => void;
export class Bus {
  private m = new Map<string, Set<(e: never) => void>>();
  readonly counts: Record<string, number> = {};
  on<K extends keyof GameEvents>(k: K, f: Fn<K>) { let s = this.m.get(k); if (!s) this.m.set(k, (s = new Set())); s.add(f as never); return () => s.delete(f as never); }
  emit<K extends keyof GameEvents>(k: K, e: GameEvents[K]) { this.counts[k] = (this.counts[k] ?? 0) + 1; this.m.get(k)?.forEach((f) => (f as Fn<K>)(e)); }
}
/** Ships silent: subscribed to everything, plays nothing. */
export class NoopAudio { constructor(bus: Bus) { bus.on('footstep', () => {}); bus.on('foliage.rustle', () => {}); } }
