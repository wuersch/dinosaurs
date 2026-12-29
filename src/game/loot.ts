import * as THREE from 'three';
import { heightAt, waterAt } from '../world/terrain';
import { atWindow, type LootKind, type LootSpot } from './layout';
import type { Prop } from './props';
import type { Where } from './save';
export const FOOD: LootKind[] = ['fruit', 'melon', 'corn', 'bread', 'berries', 'gourd', 'fish'],
  isFood = (k: LootKind) => FOOD.includes(k);
/** where a thing dropped here comes to rest: on the ground, or on the water */
export const floorAt = (x: number, z: number) => Math.max(waterAt(x, z) - 0.16, heightAt(x, z));
/** Something he can take in his mouth. */
export class Loot {
  hop = 0;
  at: Where = 'place';
  readonly p = new THREE.Vector3();
  noticed = false;
  fall = 0;
  yaw = 0;
  /** how high its middle lies over the ground */ rest: number;
  constructor(
    readonly spot: LootSpot,
    readonly prop: Prop,
  ) {
    this.rest = spot.kind === 'drum' ? 0 : spot.kind === 'frog' || spot.kind === 'glowcap' ? 0.02 : 0.26;
    this.home();
  }
  get kind() {
    return this.spot.kind;
  }
  vanish() {
    this.at = 'gone';
  }
  home() {
    this.at = this.spot.late ? 'gone' : 'place';
    const q = this.spot.cave ? atWindow(this.spot.cave, -2.4) : this.spot;
    /* a sill is level, whatever the ground does */ this.p.set(this.spot.x, floorAt(q.x, q.z) + this.spot.y, this.spot.z);
    this.noticed = false;
  }
}
