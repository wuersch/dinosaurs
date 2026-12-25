import type { Bus } from '../core/events';
import type { Obstacle } from '../hero/hero';
import { CAMP, GLADE, STALL, BACK } from '../world/terrain';
import { DIP, SHORE, TOAD, WADE } from '../world/marsh';
import { FRIEND_NEST, PEEK } from './layout';
import { Walker } from './walker';
/** Way points he knows. Straight lines between them are free of large things. */
const C = (x: number, z: number) => ({ x: CAMP.x + x, z: CAMP.z + z });
export const NODE = {
  home: { x: -1, z: -2 },
  trail: { x: -7.6, z: -12.2 },
  stall: { x: STALL.x - 3.4, z: STALL.z + 1.4 },
  gate: C(9.2, 15.4),
  south: C(-0.5, 16.0),
  sw: C(-11.0, 12.2),
  west: C(-15.4, 5.4),
  peek: PEEK,
  glade: { x: GLADE.x + 1, z: GLADE.z },
  b0: BACK[0]!,
  b1: BACK[1]!,
  b2: BACK[2]!,
  yard: C(3.2, 7.4),
  east: { x: 19, z: -12.6 },
  shore: SHORE,
};
type N = keyof typeof NODE;
export const LINK: [N, N][] = [
  ['home', 'trail'],
  ['trail', 'stall'],
  ['stall', 'gate'],
  ['gate', 'south'],
  ['south', 'sw'],
  ['sw', 'west'],
  ['west', 'peek'],
  ['home', 'glade'],
  ['glade', 'b0'],
  ['b0', 'b1'],
  ['b1', 'b2'],
  ['b2', 'peek'],
  ['gate', 'yard'],
  ['home', 'shore'],
  ['stall', 'east'],
  ['east', 'shore'],
];
function route(from: { x: number; z: number }, to: N): { x: number; z: number }[] {
  const D = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z),
    names = Object.keys(NODE) as N[],
    start = names.reduce((a, b) => (D(NODE[a], from) < D(NODE[b], from) ? a : b)),
    prev = new Map<N, N>(),
    cost = new Map<N, number>([[start, 0]]),
    open = new Set<N>([start]);
  while (open.size) {
    const n = [...open].reduce((a, b) => (cost.get(a)! < cost.get(b)! ? a : b));
    open.delete(n);
    if (n === to) break;
    for (const [a, b] of LINK) {
      const m = a === n ? b : b === n ? a : null;
      if (!m) continue;
      const c = cost.get(n)! + D(NODE[n], NODE[m]);
      if (c < (cost.get(m) ?? 1e9)) {
        cost.set(m, c);
        prev.set(m, n);
        open.add(m);
      }
    }
  }
  const out = [NODE[to]];
  let n: N | undefined = to;
  while ((n = prev.get(n))) out.unshift(NODE[n]);
  if (out.length > 1 && D(from, out[1]!) < D(out[0]!, out[1]!)) out.shift();
  return out.slice();
}
export type FriendMode =
  | 'away'
  | 'arrive'
  | 'greet'
  | 'ask'
  | 'lead'
  | 'wait'
  | 'joy'
  | 'follow'
  | 'putdown'
  | 'charge'
  | 'dizzy'
  | 'decoy'
  | 'fetch'
  | 'doze';
export interface FriendCtx {
  hero: { x: number; z: number };
  speed: number;
  sneaking: boolean;
  hasStone: boolean;
  danger: { x: number; z: number } | null;
  night: boolean;
}
/** Small, solid, and thrilled about everything. He has a stone he believes is an egg. He helps by running into things head first. */
export class Friend {
  readonly w: Walker;
  mode: FriendMode = 'away';
  t = 0;
  act = 'idle';
  private path: { x: number; z: number }[] = [];
  private a = 0;
  target: { x: number; z: number; r: number } | null = null;
  readonly stoneAt = { x: 0, z: 0 };
  stoneDown = false;
  /** at the water: 0 waits, 1 goes to the edge, 2 plucks up courage, 3 runs in, 4 is out again and shakes himself, 5 comes back, 6 asks */ trying = 0;
  private tryT = 0;
  onThud?: () => void;
  onHit?: (t: { x: number; z: number }) => void;
  private trips = 0;
  constructor(
    solid: Obstacle[],
    private bus: Bus,
  ) {
    this.w = new Walker(FRIEND_NEST.x, FRIEND_NEST.z, 0.4, solid);
    this.w.turnRate = 9;
  }
  set(m: FriendMode) {
    this.trying = 0;
    this.tryT = 0;
    this.mode = m;
    this.t = 0;
    this.path = [];
    this.bus.emit('friend.mood', { mode: m });
  }
  get visible() {
    return this.mode !== 'away';
  }
  get ready() {
    return this.mode === 'follow';
  }
  private travel(to: N, sp: number, dt: number) {
    if (!this.path.length) this.path = route(this.w, to);
    const p = this.path[0]!;
    if (this.w.go(p.x, p.z, sp, dt, this.path.length > 1 ? 1.2 : 0.5) && this.path.length > 1) this.path.shift();
    return this.path.length === 1 && this.w.dist(p.x, p.z) < 0.7;
  }
  /** Two dinosaurs do not fit in one place: the small one gives way. */
  yield(s: { x: number; z: number; w: number }[], dt: number) {
    const w = this.w;
    for (const b of s) {
      const dx = w.x - b.x,
        dz = w.z - b.z,
        d = Math.hypot(dx, dz),
        m = b.w + (this.act === 'spin' ? 0.85 : 0.6);
      if (d >= m) continue;
      const k = (m - d) * (1 - Math.exp(-16 * dt)),
        n = d > 0.01 ? d : 1;
      w.x += (d > 0.01 ? dx / n : 1) * k;
      w.z += (dz / n) * k;
    }
  }
  bonk(t: { x: number; z: number; r: number }) {
    this.target = t;
    this.set('putdown');
  }
  update(dt: number, c: FriendCtx) {
    const w = this.w,
      h = c.hero,
      d = w.dist(h.x, h.z);
    this.t += dt;
    switch (this.mode) {
      case 'away':
        this.act = 'idle';
        return;
      case 'arrive':
        this.act = 'run';
        if (w.go(h.x, h.z, 5.6, dt, 2.6) || this.t > 12) {
          this.a = Math.atan2(w.x - h.x, w.z - h.z);
          this.set('greet');
        }
        return;
      case 'greet': {
        // twice round him, then falls over
        if (this.t < 4.2) {
          this.act = 'run';
          this.a += dt * 2.9;
          w.go(h.x + Math.sin(this.a) * 2.7, h.z + Math.cos(this.a) * 2.7, 6.2, dt, 0.1);
        } else if (this.t < 5.6) {
          this.act = 'tumble';
          w.stop(dt);
        } else if (this.t < 7) {
          this.act = 'hop';
          w.stop(dt);
          w.face(h.x, h.z, dt);
        } else this.set('ask');
        return;
      }
      case 'ask':
        this.act = this.t % 3 < 1.2 ? 'hop' : 'beg';
        w.stop(dt);
        w.face(h.x, h.z, dt);
        if (c.hasStone) this.set('follow');
        else if (this.t > 9) this.set('lead');
        return;
      case 'lead': {
        // runs ahead, comes to a stop, hops until he is followed
        if (c.hasStone) return this.set('follow');
        if (d > 9 && w.dist(SHORE.x, SHORE.z) < Math.hypot(h.x - SHORE.x, h.z - SHORE.z)) {
          this.act = 'hop';
          w.stop(dt);
          w.face(h.x, h.z, dt);
          this.path = [];
          return;
        }
        const near = Math.hypot(w.x - CAMP.x, w.z - CAMP.z) < 21;
        this.act = near ? 'tiptoe' : 'run';
        if (this.travel('shore', near ? 2.2 : 3.6, dt)) this.set('wait');
        return;
      }
      case 'wait': {
        // he cannot swim. He tries, again and again, and then looks at the one with the neck
        if (c.hasStone) {
          if (d < 9) return this.set('follow');
          this.trying = 0;
        }
        this.tryT += dt;
        const next = (n: number) => {
            this.trying = n;
            this.tryT = 0;
          },
          taken = Math.hypot(h.x - WADE.x, h.z - WADE.z) < 2.6;
        if (this.trying > 0 && this.trying < 3 && taken) next(5);
        switch (this.trying) {
          case 1:
            this.act = 'run';
            if (w.go(WADE.x, WADE.z, 3.6, dt, 0.35) || this.tryT > 6) next(2);
            return;
          case 2:
            this.act = 'hop';
            w.stop(dt);
            w.face(TOAD.x, TOAD.z, dt, 9);
            if (this.tryT > 1.6) next(3);
            return;
          case 3:
            this.act = 'run';
            if (w.go(DIP.x, DIP.z, 4, dt, 0.2) || this.tryT > 0.6) {
              this.onThud?.();
              next(4);
            }
            return;
          case 4:
            if (this.tryT < 0.9) {
              this.act = 'run';
              w.go(WADE.x - 1, WADE.z + 1.8, 5.5, dt, 0.2);
            } else {
              this.act = 'spin';
              w.stop(dt);
              w.yaw += dt * 11;
            }
            if (this.tryT > 2.1) next(5);
            return;
          case 5:
            this.act = 'walk';
            if (w.go(SHORE.x, SHORE.z, 2.4, dt, 0.5) || this.tryT > 6) next(6);
            return;
          case 6:
            this.act = 'beg';
            w.stop(dt);
            w.face(h.x, h.z, dt);
            if (this.tryT > 3.5) next(0);
            return;
          default:
            this.act = d < 5 ? 'point' : 'peek';
            w.stop(dt);
            w.face(TOAD.x, TOAD.z, dt);
            if (this.tryT > 2.5 && d < 18 && !taken && !c.hasStone) next(1);
            return;
        }
      }
      case 'joy':
        this.act = this.t < 2.2 ? 'spin' : 'hop';
        if (this.t < 2.2) {
          w.stop(dt);
          w.yaw += dt * 9;
        } else {
          w.stop(dt);
          w.face(h.x, h.z, dt);
        }
        if (this.t > 4.5) this.set('follow');
        return;
      case 'follow': {
        const run = c.speed > 2.6 || d > 7;
        if (d > 26) {
          this.trips++;
          w.x = h.x - 9;
          w.z = h.z + 6;
        }
        if (d > 2.9) {
          w.go(h.x, h.z, c.sneaking && d < 6 ? 1.6 : run ? 5.4 : 2.8, dt, 2.3);
          this.act = c.sneaking && d < 6 ? 'tiptoe' : run ? 'run' : 'walk';
        } else {
          w.stop(dt);
          w.face(h.x, h.z, dt, 3);
          this.act = c.night ? 'yawn' : this.t % 9 < 1.4 && !c.sneaking ? 'hop' : 'idle';
        }
        return;
      }
      case 'putdown':
        this.act = 'bow';
        w.stop(dt);
        w.face(this.target!.x, this.target!.z, dt, 9);
        if (this.t > 0.7) {
          this.stoneAt.x = w.x + Math.cos(w.yaw) * 0.7;
          this.stoneAt.z = w.z - Math.sin(w.yaw) * 0.7;
          this.stoneDown = true;
          this.set('charge');
        }
        return;
      case 'charge':
        this.act = 'ram';
        if (w.go(this.target!.x, this.target!.z, 7.5, dt, this.target!.r + 0.95) || this.t > 2.5) {
          this.onHit?.(this.target!);
          this.bus.emit('friend.bonk', { x: this.target!.x, z: this.target!.z });
          this.set('dizzy');
        }
        return;
      case 'dizzy':
        this.act = 'dizzy';
        w.stop(dt);
        if (this.t > 1.7) this.set(c.danger ? 'decoy' : 'fetch');
        return;
      case 'decoy': {
        this.act = 'run';
        const q = c.danger;
        if (this.t > 9 || !q) {
          this.set('fetch');
          return;
        }
        this.travel(this.t < 0.1 || this.path.length ? 'b1' : 'b1', 5.2, dt);
        return;
      }
      case 'fetch':
        this.act = 'run';
        if (w.go(this.stoneAt.x, this.stoneAt.z, 4.6, dt, 0.7) || this.t > 14) {
          this.stoneDown = false;
          this.set('follow');
        }
        return;
      case 'doze':
        this.act = 'doze';
        w.stop(dt);
        return;
    }
  }
}
