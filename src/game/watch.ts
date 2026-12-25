import type * as THREE from 'three';
import { clamp, smooth } from '../core/rng';
import type { Page } from '../ui/page';
/** What the player is told about somebody who watches, whoever it is: has just seen him, is after him, wonders, has given up, or is busy with his own things. */
export type Signal = 'alarm' | 'hunt' | 'doubt' | 'giveup' | 'calm';
/** Anybody who may notice him. What he then does about it is his own affair. */
export abstract class Watcher {
  /** 0 suspects nothing .. 1 is sure */ sus = 0;
  /** seconds since he last saw anything of him */ protected unseen = 9;
  /** where that was */ readonly last = { x: 0, z: 0 };
  abstract get signal(): Signal;
  noted(at: { x: number; z: number }) {
    this.last.x = at.x;
    this.last.z = at.z;
  }
  /** Suspicion grows by what he sees and fades once he has seen nothing for a while. */
  protected weigh(gain: number, forget: number, after: number, dt: number) {
    this.sus = clamp(this.sus + (gain > 0 ? gain : this.unseen > after ? -forget : 0) * dt);
  }
}
/** how strongly his fan is drawn on the ground */
export const fanStrength = (sus: number) => 0.55 + 0.45 * smooth(0.3, 0.9, sus);
/** The mark over his head. The same for everybody: it is all the player has to go by. */
export function drawSignal(page: Page, id: string, top: THREE.Vector3, w: Watcher, dt: number) {
  const s = w.signal;
  if (s === 'alarm' || s === 'hunt') page.mark(id, top, 'bang', dt, 1, s === 'alarm' ? 92 : 62);
  else if (s === 'doubt') page.mark(id, top, 'ask', dt, clamp(0.25 + w.sus * 0.8), 68);
  else if (s === 'giveup') page.mark(id, top, 'dots', dt, 1, 52);
  else if (w.sus > 0.1) page.mark(id, top, 'ask', dt, clamp(w.sus), 54);
}
