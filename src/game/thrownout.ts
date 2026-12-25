import type { Game } from '../main';
import type { Icon } from '../ui/icons';
import type { Page } from '../ui/page';
/** seconds from being caught: the page is blank from .. to, he is put down in the middle of that, and sighs and gets up at the end */
export interface Timing {
  blank: [number, number];
  put: number;
  up: number;
  /** what the blank page says, and when */ plate: { icons: Icon[]; from: number; to: number };
}
/** Caught, carried off, put down somewhere else. Nothing is lost but what he had in his mouth. */
export class ThrownOut {
  /** -1 while nothing of the kind is going on */ t = -1;
  constructor(
    private g: Game,
    private page: Page,
    private when: Timing,
    /** where he lands, and what else happens while nobody can see it */ private put: () => { x: number; z: number; yaw: number },
    private done: () => void,
  ) {}
  get on() {
    return this.t >= 0;
  }
  start() {
    this.t = 0;
  }
  stop() {
    this.t = -1;
  }
  update(dt: number) {
    if (!this.on) return;
    const was = this.t,
      h = this.g.hero,
      { blank, put, up } = this.when;
    this.t += dt;
    this.page.blank = this.t > blank[0] && this.t < blank[1] ? 1 : 0;
    if (was < put && this.t >= put) {
      const q = this.put();
      h.teleport(q.x, q.z, q.yaw);
      h.lie = h.lieS = 1;
      this.g.rig.snap(h);
    }
    if (this.t > up) {
      h.lie = 0;
      h.sighNow();
      this.stop();
      this.done();
    }
  }
  /** on the bare page, after everything else */
  plate() {
    const p = this.when.plate;
    if (this.t > p.from && this.t < p.to) this.page.plate(p.icons);
  }
}
