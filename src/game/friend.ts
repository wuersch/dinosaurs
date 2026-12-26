import type { Bus } from '../core/events';
import type { Obstacle } from '../hero/hero';
import { CAMP, GLADE, STALL, BACK } from '../world/terrain';
import { SHORE } from '../world/marsh';
import { BOWL } from '../world/stone';
import { PEEK } from './layout';
import { Walker } from './walker';
/** Way points he knows. Straight lines between them are free of large things. */
const C = (x: number, z: number) => ({ x: CAMP.x + x, z: CAMP.z + z });
export const NODE = {
  home: { x: -1, z: -2 },
  trail: { x: -7.6, z: -12.2 },
  stall: { x: STALL.x - 3.4, z: STALL.z + 1.4 },
  gate: C(11.0, 14.6),
  in: C(8.2, 9.2),
  west: C(-15.4, 5.4),
  peek: PEEK,
  glade: { x: GLADE.x + 5, z: GLADE.z + 1.5 },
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
  ['gate', 'in'],
  ['in', 'yard'],
  ['yard', 'west'],
  ['west', 'peek'],
  ['home', 'glade'],
  ['glade', 'b0'],
  ['b0', 'b1'],
  ['b1', 'b2'],
  ['b2', 'peek'],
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
export type FriendMode = 'away' | 'nest' | 'greet' | 'follow' | 'windup' | 'charge' | 'dizzy' | 'decoy' | 'chased' | 'doze';
export interface FriendCtx {
  hero: { x: number; z: number };
  speed: number;
  sneaking: boolean;
  danger: { x: number; z: number } | null;
  night: boolean;
  /** may he stand there */ land: (x: number, z: number) => boolean;
}
/** Small, solid, a day old, and thrilled about everything. He helps by running into things head first. */
export class Friend {
  readonly w: Walker;
  mode: FriendMode = 'away';
  t = 0;
  act = 'idle';
  private path: { x: number; z: number }[] = [];
  private a = 0;
  target: { x: number; z: number; r: number } | null = null;
  /** what he has just hit has woken everybody */ rouse = false;
  onHit?: (t: { x: number; z: number }) => void;
  constructor(
    solid: Obstacle[],
    private bus: Bus,
  ) {
    this.w = new Walker(BOWL.x, BOWL.z, 0.4, solid);
    this.w.turnRate = 9;
  }
  set(m: FriendMode) {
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
    this.set('windup');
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
      /* he sits in what is left of the egg and has seen nobody yet */ case 'nest':
        this.act = this.t % 5 < 3.4 ? 'peek' : 'yawn';
        w.stop(dt);
        if (d < 12) w.face(h.x, h.z, dt);
        this.a = Math.atan2(w.x - h.x, w.z - h.z);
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
        } else this.set('follow');
        return;
      }
      case 'follow': {
        const run = c.speed > 2.6 || d > 7;
        if (d > 26) {
          /* out of sight he takes a short cut */ const q = [
            [-9, 6],
            [9, 6],
            [0, 9],
            [0, -9],
            [-2, 1],
          ].find(([a, b]) => c.land(h.x + a!, h.z + b!)) ?? [0, 0];
          w.x = h.x + q[0]!;
          w.z = h.z + q[1]!;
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
      case 'windup':
        this.act = 'bow';
        w.stop(dt);
        w.face(this.target!.x, this.target!.z, dt, 9);
        if (this.t > 0.7) this.set('charge');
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
        if (this.t > 1.7) this.set(this.rouse ? 'chased' : c.danger ? 'decoy' : 'follow');
        return;
      case 'decoy':
        this.act = 'run';
        if (this.t > 9 || !c.danger) this.set('follow');
        else this.travel('b1', 5.2, dt);
        return;
      /* the whole camp behind him: to the water and round about, and nobody knows how he got back */ case 'chased':
        this.act = 'run';
        this.rouse = false;
        if (this.travel('shore', 5.6, dt) || this.t > 15) this.set('follow');
        return;
      case 'doze':
        this.act = 'doze';
        w.stop(dt);
        return;
    }
  }
}
