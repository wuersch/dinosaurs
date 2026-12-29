import type { Bus } from '../core/events';
import type { Hero } from '../hero/hero';
import type { Obstacle } from '../world/ground';
import { clamp, damp, wrapAngle, type Rng, smooth } from '../core/rng';
import { STOVE, type Person, type Stop } from './layout';
import { Senses, type Sight } from './senses';
import { Walker } from './walker';
import { Watcher, type Signal } from './watch';
import { SHORE, CAMP } from '../world/lines';
/** Every number that decides how hard it is to be sneaky. Tuned in the gray room (tools/room.mjs). */
export const RULES = {
  range: 14,
  nightRange: 7.5,
  notice: 0.45,
  /** how much of that is left when he sneaks or stands still */ sly: 0.32,
  forget: 0.2,
  curious: 0.34,
  run: 4.1,
  walk: 1.35,
  hurry: 2.4,
  /** he can be caught in the camp and as far as this beyond the gate, m. There whoever is after him stops, waves his arms */ line: 8,
  /** and sees to it that he leaves: only when he is so far from the gate they shrug and go home */ gone: 14,
  /** whoever gave up inside the camp leaves him alone for so long, s; outside until he comes in again */ enough: 15,
  breath: 9.5,
  lose: 1.9,
  search: 9,
  lungeAt: 2.1,
  lungeSpeed: 5.9,
  grab: 1.15,
};
/** the wig does not stand a look from nearer than this */
export const CLOSE = 3.0,
  /** nor from somebody who has just waved, if he comes this near; from middle to middle, and the two of them take up 1.2 m of it */ NEAR = 2.3,
  /** how much of a dinosaur he is from so near, 0..1 */ ODD = 0.75;
/** how long he wonders about the tall fellow before he is satisfied */
export const WONDER = 1.4;
/** seconds between blows, and how many a sign takes */
export const BEAT = 0.7,
  STRIKES = 7;
export type Mode =
  | 'routine'
  | 'curious'
  | 'investigate'
  | 'alarm'
  | 'chase'
  | 'lunge'
  | 'down'
  | 'search'
  | 'puff'
  | 'shoo'
  | 'shrug'
  | 'puzzled'
  | 'adore'
  | 'greet'
  | 'charmed'
  | 'after'
  | 'post'
  | 'stomp';
/** What the camp knows this frame. */
export interface Ctx {
  time: number;
  night: boolean;
  hero: Hero;
  ex: Sight;
  speed: number;
  senses: Senses;
  light: (x: number, z: number) => number;
  /** 1 = plainly a dinosaur, 0 = plainly one of us */ odd: number;
  busy: boolean;
  men: Caveman[];
  decoy: { x: number; z: number } | null;
  missing: (m: Caveman) => boolean;
  caught: (m: Caveman) => void;
  safe: boolean;
  /** he is beyond the line before the gate: nobody follows him there, and nobody minds him */ out: boolean;
  /** he is past the gate */ inside: boolean;
  /** metres from him to the gate */ away: number;
  /** a place out there, beyond the same line */ beyond: (x: number, z: number) => boolean;
  /** the bread is gone from the window */ robbed: boolean;
  /** the kitchen is shut for the night */ shut: boolean;
}
export class Caveman extends Watcher {
  readonly w: Walker;
  mode: Mode = 'routine';
  t = 0;
  /** seconds he has not lived through yet */ owed = 0;
  wary = 0;
  seen: Sight = { body: 0, head: 0 };
  act: string;
  stop = 0;
  private stopT = 0;
  private chaseT = 0;
  prey: 'hero' | 'friend' = 'hero';
  headYaw = 0;
  private plan: Stop[];
  private pokes: { x: number; z: number }[] = [];
  private cool = 0;
  private friendly = 0;
  /** he has given up: he may see him as well as he likes. Seconds left of it, while the hero is in the camp */ private enough = 0;
  range = 0;
  private wasIn = true;
  private n = 0;
  beat = 0;
  frozen = false;
  constructor(
    readonly p: Person,
    solid: Obstacle[],
    private bus: Bus,
    private rng: Rng,
  ) {
    super();
    this.plan = p.day;
    const s = p.day[0]!;
    this.w = new Walker(s.x, s.z, 0.32 * p.size, solid);
    this.w.yaw = s.yaw ?? 0;
    this.act = s.act;
    this.n = Math.floor(rng.next() * 3);
  }
  get calm() {
    return this.mode === 'routine' || this.mode === 'greet' || this.mode === 'puzzled' || this.mode === 'adore';
  }
  /** busy with her own things and no danger to anybody */ get aside() {
    return this.p.kind === 'granny' || this.p.kind === 'girl' || this.gate;
  }
  /** he fills the way in and does not leave it, least of all for a dinosaur */ get gate() {
    return this.p.kind === 'guard';
  }
  /** the wig will do from this near; somebody who has just waved lets him come nearer */ get close() {
    return this.friendly > 0 && this.sus < 0.3 ? NEAR : CLOSE;
  }
  /** he has a sign to put up, and eyes for nothing else */ get posting() {
    return this.mode === 'post' || this.mode === 'stomp';
  }
  get asleep() {
    return this.mode === 'routine' && (this.act === 'sleep' || this.act === 'nap') && this.w.speed < 0.1;
  }
  get hunting() {
    return this.mode === 'alarm' || this.mode === 'chase' || this.mode === 'lunge';
  }
  get signal(): Signal {
    if (this.mode === 'alarm') return 'alarm';
    if (this.hunting || this.mode === 'shoo') return 'hunt';
    if (this.mode === 'search' || this.mode === 'curious' || this.mode === 'investigate') return 'doubt';
    return this.mode === 'shrug' ? 'giveup' : 'calm';
  }
  set(m: Mode) {
    if (m === this.mode) return;
    const was = this.mode;
    this.mode = m;
    this.t = 0;
    if (m === 'curious') this.bus.emit('caveman.suspicious', { id: this.p.id, x: this.w.x, z: this.w.z });
    if (m === 'alarm') this.bus.emit('caveman.alarm', { id: this.p.id, x: this.w.x, z: this.w.z });
    if (m === 'shrug' && was !== 'routine') this.bus.emit('caveman.giveup', { id: this.p.id });
    if (m === 'chase') this.chaseT = 0;
    if ((m === 'puff' || (m === 'shrug' && was === 'shoo')) && this.prey === 'hero') this.enough = RULES.enough;
    /* or he would shout once more on the spot */ if (m === 'puff' || m === 'shoo') this.sus = 0;
    if (m === 'shrug') this.sus = Math.min(this.sus, 0.1); // or he raises the alarm once more
    if (m === 'routine') {
      this.prey = 'hero';
      this.stopT = 0;
    }
  }
  /** after the small one, all of them, and nobody comes back before he has slept */ trail: { x: number; z: number }[] | null = null;
  private wait = 0;
  rush(way: { x: number; z: number }[], wait: number) {
    this.trail = way;
    this.wait = wait;
    this.set('after');
  }
  /** it is over: he goes back to what he does all day. `reset` puts him there */ settleDown() {
    this.trail = null;
  }
  private after(dt: number, c: Ctx) {
    const w = this.w,
      p = this.trail![0]!,
      end = this.trail![this.trail!.length - 1]!;
    if (this.t < this.wait + 0.8) {
      this.act = this.t < this.wait ? 'look' : 'alarm';
      w.stop(dt);
      return;
    }
    if (w.dist(end.x, end.z) > 1 && w.dist(c.hero.pos.x, c.hero.pos.z) > 38) {
      w.x = end.x;
      w.z = end.z;
      this.trail = [end];
    }
    if (!w.go(p.x, p.z, RULES.run * (0.95 + 0.12 * Math.sin(this.p.size * 40)), dt, this.trail!.length > 1 ? 1.4 : 0.5)) {
      this.act = 'run';
      return;
    }
    if (this.trail!.length > 1) {
      this.trail!.shift();
      return;
    }
    /* there is water, and he is not in it */ w.stop(dt);
    w.face(SHORE.x + 20, SHORE.z, dt);
    this.act = (['peer', 'scratch', 'shrug', 'look'] as const)[Math.floor((c.time + this.p.size * 30) / 2.6) % 4]!;
  }
  reset() {
    if (this.trail) {
      const end = this.trail[this.trail.length - 1]!;
      this.trail = [end];
      this.mode = 'after';
      this.t = 99;
      this.w.x = end.x;
      this.w.z = end.z;
      return;
    }
    this.mode = 'routine';
    this.sus = 0;
    this.wary = 6;
    this.unseen = 9;
    this.enough = 0;
    this.t = 0;
    this.prey = 'hero';
    const s = this.plan[this.stop]!;
    this.w.x = s.x;
    this.w.z = s.z;
    this.w.speed = 0;
  }
  /** Somebody made a noise. r is how far it carries. */
  hear(x: number, z: number, r: number, loud: boolean) {
    if (this.enough > 0 || this.aside || this.p.kind === 'kid' || this.hunting || this.posting || this.mode === 'shoo' || this.mode === 'down' || this.mode === 'after')
      return;
    /* with wool over his ears */ if (this.asleep) return;
    const d = this.w.dist(x, z);
    if (d > r) return;
    if (loud) {
      this.noted({ x, z });
      this.sus = Math.max(this.sus, 0.5);
      this.set('investigate');
      return;
    }
    this.sus = Math.min(0.92, this.sus + 0.2 * (1 - d / r) + 0.05);
    if (this.sus > RULES.curious && this.calm) {
      this.noted({ x, z });
      this.set('curious');
    }
  }
  /** he has given up his post for what charms him, for good */ moved = false;
  private light: { x: number; z: number } | null = null;
  /** Something glows in the dark, or a frog sings to the guard. Whoever is awake and not after him goes there and looks at nothing else. True while it holds him. */
  charm(at: { x: number; z: number } | null) {
    this.light = at;
    if (at && this.calm && !this.asleep && (!this.aside || this.gate) && this.p.id !== 'chief') this.set('charmed');
    if (!at && this.mode === 'charmed') this.set('shrug');
    return this.mode === 'charmed';
  }
  private charmed(dt: number) {
    const q = this.light;
    if (!q) return;
    const there = this.w.go(q.x, q.z, RULES.walk * 1.25, dt, this.moved ? 1.3 : 1.7);
    this.act = !there ? 'walk' : this.moved ? 'sit' : 'adore';
    if (there) {
      this.w.stop(dt);
      this.w.face(q.x, q.z, dt, 5);
    }
  }
  /** something to eat keeps a child quiet for a good while */
  treat() {
    this.cool = 120;
    this.sus = 0;
    this.set('routine');
  }
  update(dt: number, c: Ctx) {
    const w = this.w,
      h = c.hero,
      R = RULES,
      plan = c.night ? this.p.night : this.p.day;
    this.t += dt;
    this.wary = Math.max(0, this.wary - dt);
    this.cool -= dt;
    this.friendly -= dt;
    /* outside it does not run out; coming in again is asking for it */ if (c.inside) this.enough = this.wasIn ? Math.max(0, this.enough - dt) : 0;
    this.wasIn = c.inside;
    if (plan !== this.plan) {
      this.plan = plan;
      this.stop = 0;
      this.stopT = 0;
    }
    if (this.posting) {
      this.sus = 0;
      this.seen = { body: 0, head: 0 };
      this[this.mode](dt, c);
      this.headYaw = damp(this.headYaw, 0, 6, dt);
      return;
    }
    if (this.mode === 'charmed') {
      this.sus = 0;
      this.unseen = 9;
      this.seen = { body: 0, head: 0 };
      this.charmed(dt);
      this.headYaw = damp(this.headYaw, 0, 6, dt);
      return;
    }
    if (this.mode === 'after') {
      this.sus = 0;
      this.seen = { body: 0, head: 0 };
      this.after(dt, c);
      this.headYaw = damp(this.headYaw, this.trail!.length > 1 ? 0 : 0.7 * Math.sin(c.time * 1.3 + this.p.size * 9), 6, dt);
      return;
    }
    if (this.gate) {
      const d = w.dist(h.pos.x, h.pos.z);
      this.sus = 0;
      this.seen = { body: 0, head: 0 };
      if (this.mode === 'shrug') this.shrug(dt);
      else this.routine(dt, c);
      /* no. no. no */ const no = d < 6 && this.act === 'look';
      if (no) this.act = 'stand';
      this.headYaw = damp(
        this.headYaw,
        d < 9
          ? clamp(wrapAngle(Math.atan2(h.pos.x - w.x, h.pos.z - w.z) - w.yaw), -1, 1) + (no ? 0.45 * Math.sin(c.time * 7) : 0)
          : 0.7 * Math.sin(c.time * 0.9),
        9,
        dt,
      );
      return;
    }
    if (this.p.kind === 'girl') {
      this.kitchen(dt, c);
      return;
    }
    if (this.p.kind === 'granny') {
      w.stop(dt);
      this.act = 'sit';
      const d = w.dist(h.pos.x, h.pos.z);
      w.turn(d < 7 ? Math.atan2(h.pos.x - w.x, h.pos.z - w.z) : this.p.day[0]!.yaw!, dt, 2.5);
      this.act = d < 7 && Math.sin(c.time * 0.5) > 0.6 ? 'sitwave' : 'sit';
      return;
    }
    // ---- eyes, a few times a second
    const lit = c.light(h.pos.x, h.pos.z);
    this.range = this.asleep
      ? 0
      : (R.nightRange + (R.range - R.nightRange) * lit) *
        (this.wary > 0 ? 1.12 : 1);
    if (this.n++ % 3 === 0)
      this.seen =
        this.asleep || c.safe
          ? { body: 0, head: 0 }
          : c.senses.see({ x: w.x, y: w.y + 1.15 * this.p.size, z: w.z }, w.yaw + this.headYaw * 0.7, h, c.ex, this.range);
    const v = this.seen.body * 0.75 + this.seen.head * 0.45,
      known = this.hunting || this.mode === 'search',
      odd = known
        ? 1
        : Math.max(
            c.odd,
            /* the wig does not stand a close look */ c.odd < 1 && this.p.kind !== 'kid' && w.dist(h.pos.x, h.pos.z) < this.close
              ? ODD
              : 0,
          ),
/* beyond the line he is nobody's business any more, and whoever has given up has had enough of him. Whoever is still after him runs on to the line */ past = (c.out && !this.hunting) || this.mode === 'shoo' || this.enough > 0,
      sees = !past && v * odd > 0.04;
    this.unseen = sees ? 0 : this.unseen + dt;
    if (this.prey === 'hero' && !this.hunting) {
      const gain =
        (past ? 0 : v) *
        odd *
        (c.speed > 3 ? 1.35 : c.speed < 1.4 ? R.sly : 1) *
        (c.busy ? 1.4 : 1) *
        (this.wary > 0 ? 1.5 : 1) *
        R.notice;
      this.weigh(gain > 0.02 ? gain : 0, R.forget, 0.8, dt);
      if (sees) this.noted(h.pos);
    }
    if (this.p.kind === 'kid') {
      if (this.sus >= 0.8 && this.cool < 0) {
        this.set('adore');
        this.cool = 26;
        for (const m of c.men)
          if (m !== this && m.calm && !m.asleep && !m.aside && m.w.dist(w.x, w.z) < 7) {
            m.noted(w);
            m.set('curious');
          }
      }
      this.sus = Math.min(this.sus, 0.8);
    } else if (this.sus >= 1 && !this.hunting && this.mode !== 'down') {
      /* he was after him already: no second shout */ this.set(this.mode === 'search' ? 'chase' : 'alarm');
    } else if (this.sus > R.curious && (this.mode === 'routine' || this.mode === 'greet')) this.set('curious');
    else if (c.decoy && this.mode === 'investigate' && w.dist(c.decoy.x, c.decoy.z) < 8) {
      this.prey = 'friend';
      this.set('alarm');
    }
    // a plain neighbour, if a tall one: a second look from a distance, then a wave
    if (
      c.odd < 0.05 &&
      this.mode === 'routine' &&
      !this.asleep &&
      this.act !== 'drum' &&
      this.friendly < 0 &&
      w.dist(h.pos.x, h.pos.z) < 9 &&
      w.dist(h.pos.x, h.pos.z) > this.close &&
      v > 0.12
    ) {
      this.friendly = 24;
      this.set('greet');
    }
    this[this.mode](dt, c);
    this.headYaw = damp(this.headYaw, this.gaze(c), 6, dt);
  }
  /** She cooks with her back half turned, looks out of the window now and then, and if a dinosaur looks in she is under the sill before anybody can say egg. */
  duck = 0;
  private hid = 0;
  private kitchen(dt: number, c: Ctx) {
    const w = this.w,
      h = c.hero.pos,
      win = this.p.day[0]!.yaw!,
      s = this.t % 11,
      out = s > 7.8,
      away = Math.atan2(h.x - w.x, h.z - w.z),
      there = !c.safe && w.dist(h.x, h.z) < 9 && Math.cos(away - win) > 0.4;
    /* bedtime: down she goes and takes the bread with her, and in the morning she comes up again */ if (c.shut) {
      this.hid = 0;
      this.act = 'stir';
      this.duck = damp(this.duck, 1.05, 5, dt);
      return;
    }
    if (this.hid > 0) {
      this.hid -= dt;
      this.act = 'alarm';
      w.turn(away, dt, 9);
      this.duck = damp(this.duck, this.hid < 3.4 && this.hid > 0.5 ? 1 : 0, 11, dt);
      if (this.hid <= 0) this.t = 0;
      return;
    }
    this.duck = damp(this.duck, 0, 6, dt);
    w.turn(out ? (there ? away : win) : Math.atan2(STOVE.x - w.x, STOVE.z - w.z), dt, 5);
    this.headYaw = out && !there ? 0.5 * Math.sin(this.t * 2) : 0;
    this.act = out ? (there || c.robbed ? 'look' : 'sniff') : c.robbed && s > 4 ? 'scratch' : 'stir';
    if (out && there && s > 8.4) {
      if (c.odd < 0.3) this.act = 'wave';
      else this.hid = 4.1;
    }
  }
  private gaze(c: Ctx) {
    const w = this.w,
      to = (x: number, z: number) => clamp(wrapAngle(Math.atan2(x - w.x, z - w.z) - w.yaw), -1.1, 1.1);
    if (this.mode === 'curious' || this.mode === 'investigate')
      return (
        to(this.last.x, this.last.z) * (this.mode === 'curious' ? 1 : 0.5) +
        (this.mode === 'investigate' ? 0.5 * Math.sin(this.t * 2) : 0)
      );
    if (this.hunting || this.mode === 'shoo' || this.mode === 'greet' || this.mode === 'adore') return to(c.hero.pos.x, c.hero.pos.z);
    if (this.act === 'look' || this.mode === 'search') return 0.85 * Math.sin(c.time * 1.1 + this.n * 0);
    if (this.sus > 0.12) return to(this.last.x, this.last.z) * 0.6;
    return 0;
  }
  private routine(dt: number, c: Ctx) {
    const s = this.plan[this.stop]!,
      w = this.w;
    if (this.frozen) {
      w.stop(dt);
      return;
    }
    if (w.go(s.x, s.z, R_WALK(this) * (c.night && s.act !== 'sleep' ? 0.9 : 1), dt, 0.22)) {
      this.act = s.act;
      if (s.yaw !== undefined) w.turn(s.yaw, dt, 5);
      this.stopT += dt;
      if (this.stopT > s.t && this.plan.length > 1) {
        this.stop = (this.stop + 1) % this.plan.length;
        this.stopT = 0;
      }
      if (this.stopT > 0.8 && !this.asleep && !this.gate && this.act !== 'drum' && c.missing(this)) this.set('puzzled');
    } else this.act = 'walk';
  }
  /** Hammers the sign in, looks at his hands, stomps off home. */
  private post(dt: number) {
    this.w.stop(dt);
    this.act = this.t < STRIKES * BEAT ? 'hammer' : 'dust';
    if (this.t > STRIKES * BEAT + 1.7) this.set('stomp');
  }
  private stomp(dt: number) {
    this.act = 'stomp';
    if (this.w.go(CAMP.x + 8.2, CAMP.z + 12.2, 1.9, dt, 0.8) || this.t > 9) this.set('routine');
  }
  private greet(dt: number, c: Ctx) {
    this.act = this.t < WONDER ? 'peer' : 'wave';
    if (this.t < WONDER && c.odd > 0.3) return this.set('curious');
    this.w.face(c.hero.pos.x, c.hero.pos.z, dt);
    this.w.stop(dt);
    if (this.t > WONDER + 2.2) this.set('routine');
  }
  private puzzled(dt: number) {
    this.act = 'scratch';
    this.w.stop(dt);
    this.wary = 45;
    if (this.t > 3) this.set('routine');
  }
  private curious(dt: number) {
    this.act = 'peer';
    this.w.stop(dt);
    this.w.face(this.last.x, this.last.z, dt, 5);
    if (this.unseen < 0.1) this.t = Math.min(this.t, 1.2);
    if (this.t > 2.4) this.set(this.sus > 0.12 || this.rng.next() < 0.5 ? 'investigate' : 'routine');
  }
  private investigate(dt: number, c: Ctx) {
    this.act = 'stalk';
    const w = this.w,
      far = c.beyond(this.last.x, this.last.z);
    if (far || w.go(this.last.x, this.last.z, RULES.hurry, dt, 1.4) || this.t > 9) {
      this.act = 'look';
      w.stop(dt);
      this.chaseT += dt;
      if (this.chaseT > 2.6 || far) {
        this.chaseT = 0;
        this.sus = 0;
        this.set('shrug');
      }
    } else this.chaseT = 0;
    if (this.unseen < 0.1 && c.safe) this.set('shrug');
  }
  private alarm(dt: number, c: Ctx) {
    this.act = 'alarm';
    const q = this.at(c);
    this.w.stop(dt);
    this.w.face(q.x, q.z, dt, 12);
    if (this.t > 1.25) {
      for (const m of c.men)
        /* whoever has given up has had enough */ if (m.enough > 0 || m.mode === 'shoo') continue;
        else if (m !== this && !m.hunting && !m.aside && m.p.kind !== 'kid' && m.w.dist(this.w.x, this.w.z) < 9) {
          m.prey = this.prey;
          m.noted(q);
          m.sus = Math.max(m.sus, 0.7);
          m.set('investigate');
        }
      this.set('chase');
    }
  }
  private at(c: Ctx) {
    return this.prey === 'friend' && c.decoy ? c.decoy : c.hero.pos;
  }
  private chase(dt: number, c: Ctx) {
    const w = this.w;
    this.act = 'run';
    this.chaseT += dt;
    if (this.prey === 'friend') {
      if (!c.decoy || this.chaseT > 8) return this.set('puff');
      w.go(c.decoy.x, c.decoy.z, RULES.run, dt, 1.2);
      return;
    }
    const p = c.hero.pos;
    if (this.unseen < 0.3 || (this.chaseT < 1.2 && c.ex.body > 0)) {
      this.noted(p);
    }
    const d = w.dist(p.x, p.z);
    if (c.safe) return this.set('shrug');
    /* he has seen him off, and that is all he wanted */ if (c.beyond(w.x, w.z) || (c.out && d < RULES.lungeAt)) return this.set('shoo');
    if (d < RULES.lungeAt && this.unseen < 0.4 && Math.abs(wrapAngle(Math.atan2(p.x - w.x, p.z - w.z) - w.yaw)) < 0.7)
      return this.set('lunge');
    const arrived = w.go(
        this.last.x,
        this.last.z,
        RULES.run * (0.96 + 0.05 * Math.sin(this.p.size * 40)) * (1 - 0.26 * smooth(1.5, 7, this.chaseT)),
        dt,
        0.8,
      ); /* they start hot and run out of puff */
    if (this.chaseT > RULES.breath) return this.set(c.out ? 'shoo' : 'puff');
    /* he is out of reach, and the last anybody saw of him was beyond the line */ if (c.out && (arrived || this.unseen > RULES.lose)) return this.set('shoo');
    if (this.unseen > RULES.lose || (arrived && this.unseen > 0.4)) {
      this.pokes = c.senses.covers
        .filter((q) => Math.hypot(q.x - this.last.x, q.z - this.last.z) < 7)
        .sort((a, b) => Math.hypot(a.x - this.last.x, a.z - this.last.z) - Math.hypot(b.x - this.last.x, b.z - this.last.z))
        .slice(0, 2);
      this.set('search');
    }
  }
  private lunge(dt: number, c: Ctx) {
    const w = this.w,
      p = c.hero.pos;
    this.act = 'dive';
    if (this.t < 0.5) {
      w.speed = RULES.lungeSpeed * (1 - this.t * 0.9);
      w.x += Math.sin(w.yaw) * w.speed * dt;
      w.z += Math.cos(w.yaw) * w.speed * dt;
      if (this.t > 0.12 && w.dist(p.x, p.z) < RULES.grab && !c.safe && !c.out) {
        c.caught(this);
        return;
      }
    } else {
      w.speed = 0;
      this.set('down');
    }
    w.stop(dt);
  }
  private down(dt: number, c: Ctx) {
    this.act = 'down';
    this.w.stop(dt);
    this.sus = 0.95;
    if (this.t > 1.5) this.set(this.w.dist(c.hero.pos.x, c.hero.pos.z) < 9 && c.ex.body > 0.2 ? 'chase' : 'search');
  }
  /** Looks where he last saw him and prods the nearest bushes. Holding still in one is safe unless he is stepped on. */
  private search(dt: number, c: Ctx) {
    const w = this.w;
    this.sus = Math.min(this.sus, 0.8);
    if (this.unseen < 0.05 && this.seen.body * 0.75 + this.seen.head * 0.45 > 0.22) {
      this.sus = 1;
      return this.set('chase');
    }
    if (c.out || c.beyond(w.x, w.z)) return this.set('shoo');
    if (this.t > RULES.search || c.safe) {
      this.sus = 0;
      this.wary = 40;
      return this.set('shrug');
    }
    const q = this.pokes[0] ?? this.last;
    if (w.go(q.x, q.z, RULES.hurry, dt, this.pokes.length ? 2.5 : 0.9)) {
      this.act = this.pokes.length ? 'poke' : 'look';
      this.w.face(q.x, q.z, dt);
      this.chaseT += dt;
      if (this.chaseT > 2.2 && this.pokes.length) {
        this.chaseT = 0;
        this.pokes.shift();
      }
    } else {
      this.act = 'stalk';
      this.chaseT = 0;
    }
  }
  /** At the line he stops and waves his arms, for as long as it takes until the big one has really gone. */
  private shoo(dt: number, c: Ctx) {
    this.act = 'alarm';
    this.w.stop(dt);
    this.w.face(c.hero.pos.x, c.hero.pos.z, dt, 6);
    if (c.safe || (c.out && c.away > RULES.gone)) return this.set('shrug');
    /* he dares to come back: after him, without another word */ if (c.inside || c.away < RULES.line - 0.5) {
      this.noted(c.hero.pos);
      this.unseen = 0;
      this.set('chase');
    }
  }
  private puff(dt: number) {
    this.act = 'puff';
    this.w.stop(dt);
    this.sus = 0;
    this.wary = 25;
    if (this.t > 2.8) this.set('shrug');
  }
  private shrug(dt: number) {
    this.act = 'shrug';
    this.w.stop(dt);
    this.sus = Math.min(this.sus, 0.1);
    if (this.t > 1.9) this.set('routine');
  }
  private adore(dt: number, c: Ctx) {
    const p = c.hero.pos,
      w = this.w;
    if (this.t > 7 || c.safe) {
      this.sus = 0;
      return this.set('routine');
    }
    if (w.dist(p.x, p.z) > 3.2) {
      this.act = 'run';
      w.go(p.x, p.z, 3.3, dt, 3);
    } else {
      this.act = 'hop';
      w.stop(dt);
      w.face(p.x, p.z, dt);
    }
  }
}
const R_WALK = (m: Caveman) => RULES.walk * (m.p.kind === 'kid' ? 1.8 : m.p.kind === 'chief' ? 0.9 : 1);
