import * as THREE from 'three';
import type { Intent } from '../core/input';
import { flag, num, nums, one, words, type Part } from '../core/read';
import { Rng, clamp, damp, smooth } from '../core/rng';
import { CAMP, STALL, heightAt, edgeAt, waterAt } from '../world/terrain';
import type { Icon } from '../ui/icons';
import type { Body, Cast } from './cast';
import { BEAT, STRIKES, WONDER, Caveman, type Ctx } from './caveman';
import { Friend } from './friend';
import { Prop, type PropKind } from './props';
import { ThrownOut } from './thrownout';
import { drawSignal, fanStrength } from './watch';
import { DIP, SHORE, SWAMP } from '../world/marsh';
import { upNorth } from '../world/stone';
import { atWindow, STOVE, SIGNS, DRUM, FIRE, LOOT, NEST, PEOPLE, PITS, POST, PRICE, RUG, type LootKind } from './layout';
import { FOOD, isFood, type Loot } from './loot';
import type { HintFor, PutLamp, Region, Taker } from './region';
import type { Session } from './session';
import type { Swamp } from './swamp';
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** What the camp's story remembers between visits. */
export interface JungleState {
  ate: boolean;
  given: LootKind[];
  hat: 'stall' | 'rug' | 'worn' | 'ground';
  hatAt: [number, number];
  pal: 'none' | 'met' | 'ally';
  rope: boolean;
  tugged: boolean;
  done: boolean;
  caught: number;
  naps: number;
}
export const JUNGLE: Part<JungleState> = {
  fresh: () => ({
    ate: false,
    given: [],
    hat: 'stall',
    hatAt: [0, 0],
    pal: 'none',
    rope: true,
    tugged: false,
    done: false,
    caught: 0,
    naps: 0,
  }),
  read(s) {
    const d = JUNGLE.fresh(),
      kinds = new Set<string>(LOOT.map((l) => l.kind));
    return {
      ate: flag(s.ate, d.ate),
      given: words(s.given).filter((k): k is LootKind => kinds.has(k)),
      hat: one(s.hat, ['stall', 'rug', 'worn', 'ground'], d.hat),
      hatAt: nums(s.hatAt, d.hatAt),
      pal: one(s.pal, ['none', 'met', 'ally'], d.pal),
      rope: flag(s.rope, d.rope),
      tugged: flag(s.tugged, d.tugged),
      done: flag(s.done, d.done),
      caught: num(s.caught, 0),
      naps: num(s.naps, 0),
    };
  },
};
/** The clearing, the camp and everything between: the people, the friend, the wig, the drum, and how it all ends. */
export class Jungle implements Region {
  readonly name = 'jungle';
  men: Caveman[] = [];
  private bodies: Body[] = [];
  friend!: Friend;
  private pal!: Body;
  private hat!: Prop;
  private ropeProp!: Prop;
  private signs: Prop[] = [];
  private chick!: Prop;
  private shell!: Prop;
  private tools: { p: Prop; man: number; flame: boolean }[] = [];
  private trip!: ThrownOut;
  private chief!: Caveman;
  private guard!: Caveman;
  private eater!: Caveman;
  private nap = -1;
  private intro = -1;
  private fin = -1;
  private stepT = 0;
  private beatT = 0;
  private ringT = 0;
  private noise = 0;
  private zz = 0;
  private bonks = 0;
  private shakeT = 0;
  /** seconds after being thrown out in which nobody bothers */ private grace = 0;
  private tm = new THREE.Matrix4();
  private tv = new THREE.Vector3();
  /** how close he is to the camp */ private far = 99;
  /** somebody is near enough to see him */ private watch = false;
  constructor(
    private s: Session,
    private swamp: Swamp,
  ) {}
  private get S() {
    return this.s.S.jungle;
  }
  load(cast: Cast) {
    const { pipe, bus, world } = this.s.g;
    this.hearth = new Prop(pipe, 'hearth');
    this.blaze = new Prop(pipe, 'blaze');
    this.blaze.shadow = false;
    PEOPLE.forEach((p, i) => {
      this.men.push(new Caveman(p, world.obstacles, bus, new Rng(40 + i)));
      this.bodies.push(cast.person(p, pipe, i));
      const t = p.tool;
      if (t) this.tools.push({ p: new Prop(pipe, t), man: i, flame: false });
    });
    const who = (id: string) => {
      const m = this.men.find((q) => q.p.id === id);
      if (!m) throw new Error(`the story needs somebody called "${id}" in PEOPLE`);
      return m;
    };
    this.chief = who('chief');
    this.guard = who('guard');
    this.eater = who('forager');
    this.trip = this.tripOut();
    this.tools.push({ p: new Prop(pipe, 'torch'), man: this.men.indexOf(this.guard), flame: true });
    this.friend = new Friend(world.obstacles, bus);
    this.pal = cast.friend(pipe);
    this.hat = new Prop(pipe, 'hat');
    this.ropeProp = new Prop(pipe, 'rope');
    this.chick = new Prop(pipe, 'chick');
    this.shell = new Prop(pipe, 'shell');
    this.chick.visible = this.shell.visible = false;
    for (let i = 1; i <= SIGNS.length; i++) {
      const s = new Prop(pipe, `sign${i}` as PropKind);
      s.visible = false;
      this.signs.push(s);
    }
    this.mallet = new Prop(pipe, 'club');
    this.mallet.visible = false;
    this.friend.onThud = () => {
      for (let i = 0; i < 5; i++)
        this.s.page.puff(
          i % 2 ? 'bubble' : 'sweat',
          this.tv.set(DIP.x + 0.6 * Math.sin(i * 2.3), SWAMP.level + 0.5 + 0.12 * i, DIP.z + 0.4 * Math.cos(i * 2.3)),
          1.1,
        );
    };
    this.friend.onHit = (t) => {
      this.bonks++;
      this.s.counts.bonks++;
      this.shakeT = 0.5;
      this.s.loud(t.x, t.z, 24);
      this.s.page.puff('star', this.tv.set(t.x, heightAt(t.x, t.z) + 1.6, t.z), 1.2);
      this.s.page.puff('boom', this.tv, 0.7);
      if (this.S.rope && Math.hypot(t.x - POST.x, t.z - POST.z) < 1) {
        this.S.rope = false;
        this.s.step('rope');
        this.s.save();
      }
      const fruit = this.s.loot.find((l) => l.kind === 'fruit' && l.at === 'place' && Math.hypot(l.p.x - t.x, l.p.z - t.z) < 3);
      if (fruit) {
        fruit.at = 'ground';
      }
    };
    bus.on('footstep', (e) => {
      this.noise = Math.max(this.noise, e.weight < 0.3 ? 0.9 : e.weight > 0.9 ? 8.5 : 3.6);
    });
    bus.on('foliage.rustle', (e) => {
      if (e.strength > 0.45) this.noise = Math.max(this.noise, 5);
    });
    bus.on('hero.bump', () => {
      this.noise = 8;
    });
    bus.on('caveman.alarm', () => {
      this.s.counts.detections++;
    });
    bus.on('caveman.suspicious', () => {
      this.s.counts.suspicions++;
    });
  }
  // ---------------------------------------------------------------- beginning, saving
  begin(asleep: boolean) {
    if (!asleep) return;
    this.intro = 0;
    this.s.g.hero.lie = this.s.g.hero.lieS = 1;
  }
  /** not in the middle of the camp */
  shelter(x: number, z: number): [number, number] | null {
    return !this.S.done && Math.hypot(x - CAMP.x, z - CAMP.z) < 14 ? [STALL.x - 3.4, STALL.z + 2.4] : null;
  }
  settle() {
    const s = this.S,
      { x, z } = this.s.g.hero.pos;
    let laid = 0;
    for (const l of this.s.loot) if (l.at === 'rug') this.onRug(l, laid++);
    if (s.pal === 'ally') {
      this.friend.w.x = x - 2;
      this.friend.w.z = z + 2;
      this.friend.set('follow');
    } else if (s.pal === 'met') {
      this.friend.w.x = x - 3;
      this.friend.w.z = z + 1;
      this.friend.set('lead');
    }
    if (s.done) {
      this.chick.visible = this.shell.visible = true;
    }
    for (let i = 0; i < Math.min(SIGNS.length, s.caught); i++) this.plantSign(i);
    /* a fire can be seen for what it is from anywhere */ for (const p of [FIRE, ...PITS, { x: STALL.x + 1.9, z: STALL.z - 1.5 }])
      this.s.g.world.reveal.splash(p.x, p.z, 2.6, 1.4, 1);
  }
  // ---------------------------------------------------------------- what the player may do right now
  get busy() {
    return this.midway || this.nap >= 0;
  }
  get midway() {
    return this.timeless || this.trip.on;
  }
  get timeless() {
    return this.intro >= 0 || this.fin >= 0;
  }
  get speaking() {
    return this.watch && !!this.slipWhy;
  }
  get room() {
    return this.s.hunted ? 4 : this.far < 19 ? 2.6 : 0;
  }
  steer(it: Intent): Intent {
    return this.busy ? { ...it, moveX: 0, moveY: 0, run: false, sneak: false, neckX: it.neckX * 0.3, neckY: 0 } : it;
  }
  /** the wig, before anything else */
  press() {
    if (!this.hatNear()) return false;
    this.S.hat = 'worn';
    this.s.learn('hat');
    this.s.g.bus.emit('hero.disguise', { on: true });
    this.s.step('disguise');
    this.s.page.puff('star', this.s.g.hero.headPos);
    this.s.think(['me', 'plus', 'hat', 'arrow', 'man'], 6);
    this.s.save();
    return true;
  }
  /** the drum: tied to its post it only gives a jerk, and nobody takes it out of the chief's hands */
  takes(l: Loot) {
    if (l.kind !== 'drum') return false;
    const chief = this.chief;
    if (this.S.rope) {
      this.S.tugged = true;
      this.s.grab = { l, t: 0, got: false, by: (t) => this.tug(l, t) };
      this.s.think(['post', 'arrow', 'bonk'], 7);
      this.s.loud(DRUM.x, DRUM.z, 4);
      return true;
    }
    if (chief.act === 'drum' && chief.w.dist(DRUM.x, DRUM.z) < 1.8 && chief.mode === 'routine') chief.sus = 1;
    return false;
  }
  private tug(l: Loot, t: number) {
    if (!this.S.rope) return false;
    const h = this.s.g.hero;
    h.reach.copy(l.p);
    h.reach.y += 0.6;
    h.reachK = Math.min(1, smooth(0, 0.2, t)) * (1 - smooth(0.9, 1.3, t));
    if (t > 0.25 && t < 0.95) {
      h.reach.y += 0.5 + 0.12 * Math.sin(t * 40);
      l.p.y = heightAt(DRUM.x, DRUM.z) + 0.14 * Math.abs(Math.sin(t * 16));
    }
    if (t > 1.3) {
      l.home();
      this.s.grab = null;
      h.reachK = 0;
      h.sighNow();
    }
    return true;
  }
  /** his bed comes before his friend's head */
  pressIdle() {
    const h = this.s.g.hero,
      f = this.friend;
    if (Math.hypot(h.pos.x - NEST.x, h.pos.z - NEST.z) < 2.3 && !this.s.chased) {
      this.nap = 0;
      this.dreams = false;
      this.s.counts.naps++;
      this.S.naps++;
      this.s.g.bus.emit('hero.sleep', {});
      return true;
    }
    if (f.ready && f.w.dist(h.pos.x, h.pos.z) < 8) {
      const t = this.bonkTarget();
      if (t) {
        f.bonk(t);
        this.s.learn('bonk');
        return true;
      }
    }
    return false;
  }
  ate() {
    if (this.S.ate) return;
    this.S.ate = true;
    this.s.step('ate');
    this.s.think(['drum', 'arrow', 'awake'], 7);
  }
  hear(x: number, z: number, r: number) {
    for (const m of this.men) m.hear(x, z, r, true);
  }
  /** The friend gets his egg, granny what she still wants, the nest the drum. */
  wants(l: Loot): Taker | null {
    const h = this.s.g.hero,
      f = this.friend,
      S = this.S;
    if (l.kind === 'stone' && f.visible && f.w.dist(h.pos.x, h.pos.z) < 5)
      return {
        to: 'pal',
        as: 'dome',
        at: new THREE.Vector3(f.w.x, f.w.y + 1.75, f.w.z),
        done: () => {
          S.pal = 'ally';
          f.stoneDown = false;
          f.set('joy');
          this.s.step('favor');
          for (let i = 0; i < 3; i++) this.s.page.puff('heart', this.tv.set(f.w.x, f.w.y + 1.7, f.w.z), 1.2 + i * 0.4);
        },
      };
    if (isFood(l.kind) && Math.hypot(h.pos.x - RUG.x, h.pos.z - RUG.z) < 3.9 && S.hat === 'stall') {
      if (this.pays(l.kind))
        return {
          to: 'rug',
          as: 'rug',
          at: this.rugSpot(S.given.length),
          done: () => {
            S.given.push(l.kind);
            this.s.learn('give');
            this.s.page.puff('heart', this.tv.set(STALL.x + 0.7, heightAt(STALL.x, STALL.z) + 1.5, STALL.z - 0.7));
            this.s.step(`food ${S.given.length}`);
            if (S.given.length >= PRICE) S.hat = 'rug';
          },
        };
      this.s.page.puff(
        l.kind === 'bread' ? 'melon' : 'ask',
        this.tv.set(STALL.x + 0.7, heightAt(STALL.x, STALL.z) + 1.5, STALL.z - 0.7),
        1.8,
      );
    }
    if (l.kind === 'drum' && Math.hypot(h.pos.x - NEST.x, h.pos.z - NEST.z) < 6) {
      const q = this.tv.setFromMatrixPosition(h.mouth);
      return {
        to: 'nest',
        as: 'ground',
        at: new THREE.Vector3(q.x, heightAt(q.x, q.z), q.z),
        done: () => {
          this.fin = 0;
          this.s.step('drum home');
        },
      };
    }
    return null;
  }
  /** food in front of the child is as good as eaten */
  dropped(l: Loot) {
    const kid = this.men.find((m) => m.p.kind === 'kid')!;
    if (!isFood(l.kind) || kid.w.dist(l.p.x, l.p.z) >= 4.5) return;
    l.vanish();
    kid.treat();
    this.s.page.puff('heart', this.tv.set(kid.w.x, kid.w.y + 1.6, kid.w.z));
  }
  /** What the friend would run into: the post if the drum hangs on it, else whatever solid stands ahead. */
  bonkTarget() {
    const h = this.s.g.hero,
      P = { x: POST.x, z: POST.z, r: 0.25 };
    if (this.S.rope && Math.hypot(h.pos.x - P.x, h.pos.z - P.z) < 13) return P;
    let best = null as null | { x: number; z: number; r: number },
      d = 13;
    for (const o of this.s.g.world.obstacles) {
      if (o.push || !(o.h && o.h > 0.7) || o.r < 0.4) continue;
      const dx = o.x - h.pos.x,
        dz = o.z - h.pos.z,
        q = Math.hypot(dx, dz),
        ahead = (dx * Math.sin(h.yaw) + dz * Math.cos(h.yaw)) / (q + 0.01);
      if (ahead < 0.2) continue;
      if (q - o.r * 2 - ahead * 4 < d) {
        d = q - o.r * 2 - ahead * 4;
        best = o;
      }
    }
    return best;
  }
  private hatNear() {
    const S = this.S;
    if (S.hat !== 'rug' && S.hat !== 'ground') return false;
    const p = this.hatPos(),
      h = this.s.g.hero;
    return Math.hypot(p[0] - h.spheres[2]!.x, p[1] - h.spheres[2]!.z) < (S.hat === 'ground' ? 5 : 3.8);
  }
  private hatPos(): [number, number] {
    return this.S.hat === 'ground' ? this.S.hatAt : [RUG.x + 0.1, RUG.z + 0.2];
  }
  private get egg() {
    return this.s.thing('stone');
  }
  private get anyGiven() {
    return this.S.given.length;
  }
  /** Two foods of any kind. The bread is not for her: she says so. */
  private pays(k: LootKind) {
    return this.S.hat === 'stall' && isFood(k) && k !== 'bread' && this.anyGiven < PRICE;
  }
  private bakeT = 0; /** Bread that was eaten or fed to the child would end the story: she bakes another, while he is not looking. */
  private bake(dt: number) {
    const l = this.s.thing('loaf'),
      h = this.s.g.hero.pos;
    if (l.at !== 'gone' || this.s.S.caves.fed) {
      this.bakeT = 0;
      return;
    }
    this.bakeT += dt;
    if (this.bakeT > 20 && Math.hypot(h.x - l.spot.x, h.z - l.spot.z) > 14) l.home();
  }
  private rugSpot(i: number) {
    const x = RUG.x - 0.62 + i * 0.6,
      z = RUG.z + 0.25 - (i % 2) * 0.35;
    return new THREE.Vector3(x, heightAt(x, z) + 0.3, z);
  }
  private onRug(l: Loot, i: number) {
    l.p.copy(this.rugSpot(i));
  }
  // ---------------------------------------------------------------- every frame
  update(dt: number, it: Intent) {
    const g = this.s.g,
      h = g.hero,
      S = this.S,
      p = h.pos,
      sp = Math.hypot(h.vel.x, h.vel.z);
    this.stepT += dt;
    this.grace = Math.max(0, this.grace - dt);
    this.shakeT = Math.max(0, this.shakeT - dt);
    const dark = this.s.dark,
      hunted = this.men.some((m) => m.hunting && m.prey === 'hero');
    if (hunted && !this.s.chased) this.s.counts.chases++;
    if (this.s.chased && !hunted && !this.trip.on && this.men.every((m) => m.mode !== 'search')) {
      this.s.counts.escapes++;
      g.bus.emit('hero.escaped', {});
      this.s.chased = false;
    }
    this.s.hunted = hunted;
    if (hunted) this.s.chased = true;
    this.s.g.world.lair = this.s.senses.cover(h.spheres[1]!, 0.25) ?? null;
    const ex = this.s.senses.exposed(h, sp),
      c = this.s.carry,
      busy = !!c && c.spot.camp,
      odd =
        S.hat === 'worn'
          ? (it.run && sp > 2.6 ? 0.7 : 0) + (h.neckY > 0.55 ? 0.6 : 0) + (busy ? 0.55 : 0) + (this.s.grab ? 0.4 : 0)
          : 1,
      far = Math.hypot(p.x - CAMP.x, p.z - CAMP.z),
      safe =
        this.trip.on ||
        (this.grace > 0 && far > 17 && !busy && !this.s.grab) ||
        /* a guest at granny's fire is nobody's business */ Math.hypot(p.x - RUG.x, p.z - RUG.z) < 4.6 ||
        this.fin >= 0 ||
        this.nap >= 0 ||
        this.intro >= 0,
      f = this.friend;
    this.far = far;
    this.s.taken = safe || hunted;
    // what gives the wig away right now; it sits the more crooked for it
    const near = this.men.some((m) => !m.aside && m.p.kind !== 'kid' && !m.asleep && !m.posting && m.w.dist(p.x, p.z) < m.close);
    this.slipWhy =
      S.hat !== 'worn' || this.trip.on
        ? null
        : busy
          ? (c!.kind as Icon)
          : this.s.grab
            ? 'chew'
            : it.run && sp > 2.6
              ? 'gallop'
              : h.neckY > 0.55
                ? 'up'
                : near
                  ? 'eyeOpen'
                  : null;
    this.slip = damp(this.slip, S.hat === 'worn' && (this.slipWhy || hunted) ? 1 : 0, 7, dt);
    const nightK = this.s.night(),
      guard = this.guard,
      light = (x: number, z: number) =>
        clamp(
          1 -
            nightK * 0.85 +
            nightK *
              Math.max(
                1 - smooth(4, 8.5, Math.hypot(x - FIRE.x, z - FIRE.z)),
                1 - smooth(2.5, 5, guard.w.dist(x, z)),
                ...PITS.map((q) => 0.8 * (1 - smooth(2, 5, Math.hypot(x - q.x, z - q.z)))),
              ),
        ),
      decoy = f.mode === 'decoy' || f.mode === 'dizzy' ? { x: f.w.x, z: f.w.z } : null;
    const ctx: Ctx = {
      time: g.time,
      night: dark,
      hero: h,
      ex,
      speed: sp,
      senses: this.s.senses,
      light,
      odd: Math.min(1, odd),
      busy,
      men: this.men,
      decoy,
      safe,
      robbed: this.s.thing('loaf').at !== 'place',
      caught: (m) => this.caught(m),
      missing: (m) => {
        const l = this.s.loot.find(
          (q) => q.spot.camp && q.at !== 'place' && !q.noticed && Math.hypot(q.spot.x - m.w.x, q.spot.z - m.w.z) < 4.5,
        );
        if (l) l.noticed = true;
        return !!l;
      },
    };
    {
      const eater = this.eater;
      if (!eater.robbed && eater.calm && this.s.thing('lunch').at !== 'place' && (this.robT += dt) > 9) {
        eater.robbed = true;
        eater.set('puzzled');
      }
    }
    // far away they are looked after less often, by steps and never by pictures, and get all the time that has passed
    const active = far < 46 || p.z < -6;
    for (const m of this.men) {
      m.owed += dt;
      const still = Math.hypot(m.w.x - p.x, m.w.z - p.z) > 60 && m.mode === 'routine' && m.w.speed === 0 && m.p.id !== 'chief';
      if (this.s.n % (still ? 8 : active ? 1 : 2)) continue;
      m.update(m.owed, ctx);
      m.owed = 0;
    }
    const chief = this.chief,
      drums = chief.act === 'drum' && chief.mode === 'routine' && this.drum.at === 'place';
    if (this.drum.at !== 'place') {
      if (chief.act === 'drum') chief.act = 'scratch';
    }
    // steps and leaves carry; his drumming covers them
    if (this.noise > 0 && this.stepT - this.beatT > 0.42) {
      this.beatT = this.stepT;
      if (ctx.odd > 0.1 && !safe) for (const m of this.men) m.hear(p.x, p.z, this.noise * (drums ? 0.6 : 1), false);
      this.noise = 0;
    }
    this.dreams = chief.asleep && this.drum.at === 'place' && chief.w.dist(DRUM.x, DRUM.z) < 2;
    if (this.dreams && this.intro < 0 && this.nap < 0 && this.ringT - dt < 0) {
      this.ringT = far < 22 ? 2.42 : 6.5;
      this.boom();
    } // even asleep
    this.ringT -= dt;
    if (drums && this.intro < 0 && this.ringT < 0) {
      this.ringT = far < 22 ? 0.95 : 5.2;
      this.boom();
    }
    this.bake(dt);
    this.scenes(dt);
  }
  after(dt: number, it: Intent) {
    const h = this.s.g.hero,
      S = this.S;
    if (S.hat === 'rug')
      for (const l of this.s.loot)
        if (l.at === 'rug' && this.stepT > 0) {
          l.fall += dt;
          if (l.fall > 1.2) l.at = 'gone';
        }
    if (this.friend.visible && S.pal === 'met' && this.friend.mode === 'wait' && this.s.carry?.kind === 'stone')
      this.friend.set('follow');
    this.friendMoves(dt, it, Math.hypot(h.vel.x, h.vel.z));
    h.shut = damp(h.shut, this.trip.on && this.trip.t < 2.4 ? 0.75 : 0, 9, dt);
    this.pose(dt, h.pos);
  }
  private hearth!: Prop;
  private blaze!: Prop;
  /** ground under the kitchen */ private floor = (({ x, z }) => heightAt(x, z))(atWindow(2, -2.4));
  private beat = 0;
  private dreams = false;
  private napFrom = 0;
  private napTo = 0;
  private slip = 0;
  private slipWhy: Icon | null = null;
  private get drum() {
    return this.s.thing('drum');
  }
  private boom() {
    this.s.g.bus.emit('camp.drum', { x: DRUM.x, z: DRUM.z });
    this.s.page.ring(DRUM.x, heightAt(DRUM.x, DRUM.z) + 0.6, DRUM.z);
  }
  private robT = 0;
  morning() {
    this.robT = 0;
    for (const m of this.men) m.robbed = false;
  }
  private caught(m: Caveman) {
    if (this.trip.on) return;
    this.trip.start();
    this.catcher = m;
    this.s.counts.caught++;
    this.S.caught++;
    this.s.g.bus.emit('hero.caught', { by: m.p.id });
    this.s.grab = this.s.give = null;
    for (let i = 0; i < 3; i++)
      this.s.page.puff('star', this.tv.copy(this.s.g.hero.headPos).add(new THREE.Vector3(0, 0.2 * i, 0)), 1 + i * 0.3);
    if (this.S.hat === 'worn') this.s.g.bus.emit('hero.disguise', { on: false });
  }
  /** Carried out of the camp, and a sign put up behind him. */
  private tripOut() {
    const put = () => {
      const S = this.S,
        f = this.friend,
        /* faces away from the signs, so that they can be seen over his back */ to = { x: -12.6, z: -18.6, yaw: -1.15 };
      this.s.loseMouthful();
      this.grace = 12;
      if (S.hat === 'worn') {
        S.hat = 'ground';
        S.hatAt = [to.x + 1.7, to.z + 1.4];
      }
      for (const m of this.men) m.reset();
      this.s.chased = false;
      this.hammerIn(Math.min(S.caught, SIGNS.length) - 1);
      if (f.ready || f.mode === 'decoy' || f.mode === 'fetch') {
        f.w.x = to.x - 2.5;
        f.w.z = to.z - 1;
        if (S.pal === 'ally') {
          f.stoneDown = false;
          f.set('follow');
        } else f.set('lead');
      }
      return to;
    };
    const when = {
      blank: [1.1, 2.6] as [number, number],
      put: 1.9,
      up: 3.1,
      plate: { icons: ['sign'] as Icon[], from: 1.5, to: 2.6 },
    };
    return new ThrownOut(this.s.g, this.s.page, when, put, () => this.s.save());
  }
  /** out: 1 = only just stuck in the ground, 0 = all the way in */
  private plantSign(i: number, out = 0, shake = 0) {
    const s = this.signs[i]!,
      q = SIGNS[i]!;
    s.visible = true;
    s.place(q.x, heightAt(q.x, q.z) + 0.5 * out, q.z, q.yaw + shake * 0.6, q.lean + shake, 1);
  }
  private mallet!: Prop;
  private catcher: Caveman | null = null;
  private work: { i: number; m: Caveman; blows: number; isNew: boolean } | null = null;
  /** Whoever caught him puts up the next sign; once there are enough, the last one gets another beating. */
  private hammerIn(i: number) {
    const s = SIGNS[i]!,
      m = this.catcher;
    if (!m) return this.plantSign(i);
    m.w.x = s.x + s.side * 0.72;
    m.w.z = s.z + 0.12;
    m.w.y = heightAt(m.w.x, m.w.z);
    m.w.yaw = Math.atan2(s.x - m.w.x, s.z - m.w.z + 0.25);
    m.set('post');
    this.work = { i, m, blows: 0, isNew: this.S.caught <= SIGNS.length };
    this.plantSign(i, this.work.isNew ? 1 : 0);
  }
  private hammering() {
    const k = this.work;
    if (!k) return;
    const on = k.m.mode === 'post',
      t = k.m.t;
    if (!on) {
      this.plantSign(k.i);
      this.work = null;
      this.mallet.visible = false;
      return;
    }
    const n = clamp(Math.floor((t - BEAT * 0.72) / BEAT) + 1, 0, STRIKES);
    if (n > k.blows) {
      k.blows = n;
      const s = SIGNS[k.i]!;
      this.s.page.puff('star', this.tv.set(s.x, heightAt(s.x, s.z) + s.h + 0.3, s.z), 0.6);
      this.s.g.bus.emit('sign.hammer', { x: s.x, z: s.z });
    }
    const since = t - (k.blows - 1) * BEAT - BEAT * 0.72;
    this.plantSign(k.i, k.isNew ? 1 - k.blows / STRIKES : 0, k.blows ? 0.09 * Math.exp(-since * 9) * Math.sin(since * 55) : 0);
    const use = k.m.act === 'hammer';
    this.mallet.visible = use;
    if (use)
      this.mallet.follow(
        this.bodies[this.men.indexOf(k.m)]!.puppet.at(
          'hand_R',
          this.tm.makeRotationX(1.2).setPosition(0, -0.05, 0.05),
          new THREE.Matrix4(),
        ),
      );
  }
  /** The few moments that play by themselves: waking, being thrown out, napping, the end. */
  private scenes(dt: number) {
    const g = this.s.g,
      h = g.hero,
      S = this.S,
      pg = this.s.page,
      at = (T: number, t: number) => T - dt < t && T >= t;
    if (this.intro >= 0) {
      this.intro += dt;
      const t = this.intro;
      this.zz -= dt;
      if (t < 2.4 && this.zz < 0) {
        this.zz = 0.8;
        pg.puff('sleep', this.tv.copy(h.headPos).add(new THREE.Vector3(0, 0.4, 0)), 1.7);
      }
      if (at(t, 2.6) || at(t, 3.3) || at(t, 4.0) || at(t, 4.7)) this.boom();
      if (t > 2.65) h.wide = 1;
      if (t > 5.1) {
        h.lie = h.wide = 0;
        h.sighNow();
        this.intro = -1;
        this.ringT = 3;
        this.s.think(['drum', 'arrow', 'awake'], 5);
        this.s.step('awake');
      }
    }
    // while the camp drums there is no sleeping: he lies there, eyes wide open, and the hours go by. Without the drum he sleeps like a stone
    if (this.nap >= 0) {
      const c = g.clock,
        loud = this.drum.at === 'place',
        first = this.nap === 0;
      this.nap += dt;
      const t = this.nap;
      if (first) {
        const to = c > 19 || c < 5 ? 6.1 : c > 12.5 ? 20.4 : 17.6;
        this.napFrom = c;
        this.napTo = to < c ? to + 24 : to;
      }
      h.lie = 1;
      h.wide = loud ? 1 : 0;
      pg.blank = !loud && t > 1.5 && t < 4.4 ? 1 : 0;
      if (loud) {
        if (t > 1.2 && t < 5.2) {
          g.clock = (this.napFrom + (this.napTo - this.napFrom) * smooth(1.2, 5.2, t)) % 24;
          g.pipe.setTime(g.clock);
        }
        for (let k = 0; k < 7; k++)
          if (at(t, 0.7 + k * 0.72)) {
            this.boom();
            h.jolt();
            this.beat = 1;
          }
        this.beat = Math.max(0, this.beat - dt * 2.2);
        pg.loud = 1.9;
      }
      if (at(t, loud ? 5.2 : 3)) {
        g.clock = this.napTo % 24;
        if (g.clock < 7) this.s.morning();
        g.pipe.setTime(g.clock);
        for (const m of this.men) if (!m.hunting) m.reset();
      }
      if (t > 5.9) {
        pg.loud = 1;
        h.lie = h.wide = 0;
        this.nap = -1;
        if (!S.done) h.sighNow();
        this.s.save();
      }
    }
    this.trip.update(dt);
    if (this.fin >= 0) this.finale(dt, at);
    if (this.work) {
      this.s.idle = 0;
      this.s.thought = null;
    }
  }
  /** What he has on his mind, for a player who stands still and wonders. */
  plan(): Icon[] {
    const S = this.S,
      c = this.s.carry?.kind,
      home = this.s.S.swamp.tads.every((t) => t === 2),
      met = S.pal !== 'none',
      loose = this.egg.at === 'place' ? this.swamp.eggFree : this.egg.at === 'ground';
    if (c === 'drum') return ['drum', 'arrow', 'nest'];
    /* up there he thinks of other things */ if (
      upNorth(this.s.g.hero.pos) ||
      c === 'glowcap' ||
      (c === 'bread' && this.s.S.caves.met)
    )
      return [];
    if (c === 'stone' || (loose && !S.done)) return met ? ['stone', 'arrow', 'pal'] : ['stone', 'ask'];
    if (this.swamp.inside > 0.5 && !home && (this.s.S.swamp.asked || !met || this.s.S.swamp.tads.includes(1)))
      return this.s.S.swamp.tads.includes(1)
        ? ['tad', 'arrow', 'toad']
        : this.s.S.swamp.asked
          ? ['trap', 'arrow', 'tad']
          : ['toad', 'ask'];
    if (S.done) return home ? [] : ['toad', 'ask'];
    if (S.pal === 'met') return ['brood', 'arrow', 'stone', 'arrow', 'pal'];
    if (S.pal === 'ally') return S.rope ? ['drum', 'plus', 'bonk'] : ['drum', 'arrow', 'nest'];
    if (S.hat === 'stall' && S.given.length) return ['melon', 'arrow', 'hat'];
    return ['drum', 'arrow', 'awake'];
  }
  private finale(dt: number, at: (T: number, t: number) => boolean) {
    this.fin += dt;
    const t = this.fin,
      g = this.s.g,
      h = g.hero,
      pg = this.s.page,
      f = this.friend,
      y = g.rig.yaw,
      rx = Math.cos(y),
      rz = -Math.sin(y),
      dx = NEST.x + rx * 3.1 + Math.sin(y) * 0.3,
      dz = NEST.z + rz * 3.1 + Math.cos(y) * 0.3;
    // the page turns once, so that everybody can be seen: he in his nest, the drum in front beside him
    pg.blank = (t > 0.6 && t < 1.9) || (t > 18 && t < 21.4) ? 1 : 0;
    if (at(t, 1.5)) {
      h.teleport(NEST.x, NEST.z, y + 1.25);
      h.lieS = 1;
      g.rig.snap(h);
      this.drum.p.set(dx, heightAt(dx, dz), dz);
      if (f.visible) {
        f.w.x = dx + rx * 9;
        f.w.z = dz + rz * 9;
      }
    }
    if (t > 1.5 && t < 14.4) h.lie = 1;
    if (t > 2 && t < 7) {
      g.clock = damp(g.clock, 19.3, 0.9, dt);
    }
    this.zz -= dt;
    if (t > 3 && t < 12.6 && this.zz < 0) {
      this.zz = 1;
      pg.puff('sleep', this.tv.copy(h.headPos).add(new THREE.Vector3(0, 0.4, 0)), 1.7);
    }
    if (at(t, 5) && f.visible) {
      f.w.x = dx + rx * 7;
      f.w.z = dz + rz * 7;
      f.set('doze');
      f.act = 'run';
    }
    if (t > 5 && f.visible) {
      const there = t > 5.1 && f.w.go(dx + rx * 1.35, dz + rz * 1.35, 3.4, dt, 0.2);
      f.act = there ? (t > 12.4 ? 'hop' : 'peek') : 'run';
      if (there) f.w.face(dx, dz, dt);
    }
    const st = this.egg;
    if (at(t, 8.2)) {
      st.at = 'ground';
      st.rest = 0.98;
      f.stoneDown = true;
    }
    if (t > 8.2 && t < 11) {
      const j = t > 9.4 ? 0.12 * Math.sin(t * 38) * Math.max(0, Math.sin(t * 5)) : 0;
      st.p.set(dx + j * 0.3, heightAt(dx, dz) + 0.98, dz);
      st.yaw = j * 3;
    }
    if (at(t, 11)) {
      st.at = 'gone';
      this.shell.visible = this.chick.visible = true;
      pg.puff('star', this.tv.set(dx, heightAt(dx, dz) + 1.3, dz));
      pg.puff('ask', this.tv, 1.8);
      this.s.step('hatched');
    }
    if (at(t, 12.6) || at(t, 13.3) || at(t, 14.0)) pg.ring(dx, heightAt(dx, dz) + 0.7, dz);
    if (t > 14.4) h.lie = 0;
    if (at(t, 14.6)) h.sighNow();
    if (at(t, 15.5)) {
      this.s.think(['drum', 'arrow', 'awake'], 5);
      this.S.done = true;
      this.s.step('done');
    }
    if (t > 22) {
      this.fin = -1;
      if (f.visible) f.set('follow');
      f.stoneDown = true;
      this.s.save();
    }
  }
  private friendMoves(dt: number, it: Intent, sp: number) {
    const f = this.friend,
      h = this.s.g.hero,
      S = this.S;
    if (
      f.mode === 'away' &&
      !S.done &&
      !this.s.gray &&
      !this.s.chased &&
      !upNorth(h.pos) &&
      (this.swamp.inside < 0.05 ||
        /* he comes to the water for his egg */ (this.s.carry?.kind === 'stone' &&
          Math.hypot(h.pos.x - SHORE.x, h.pos.z - SHORE.z) < 6)) &&
      (S.given.length > 0 || this.swamp.eggFree || this.s.S.seconds > 110) &&
      Math.hypot(h.pos.x - CAMP.x, h.pos.z - CAMP.z) > 20
    ) {
      let x = h.pos.x + 13,
        z = h.pos.z + 5;
      for (const [a, b] of [
        [13, 5],
        [-13, 4],
        [6, 13],
        [-5, 13],
        [0, -13],
      ] as const)
        if (edgeAt(h.pos.x + a, h.pos.z + b) < -0.5 && waterAt(h.pos.x + a, h.pos.z + b) === -Infinity) {
          x = h.pos.x + a;
          z = h.pos.z + b;
          break;
        }
      if (edgeAt(x, z) < 0 && waterAt(x, z) === -Infinity) {
        f.w.x = x;
        f.w.z = z;
        f.set('arrive');
        S.pal = 'met';
        this.s.step('met friend');
      }
    }
    if (this.fin >= 0) return;
    const near = this.men.filter((m) => !m.aside && !m.asleep).sort((a, b) => a.w.dist(f.w.x, f.w.z) - b.w.dist(f.w.x, f.w.z))[0],
      danger = near && near.w.dist(f.w.x, f.w.z) < 16 ? { x: near.w.x, z: near.w.z } : null;
    const dry = this.swamp.inside > 0.4 ? SHORE : h.pos;
    /* he does not swim: he waits where the water begins */ f.update(dt, {
      hero: dry,
      speed: sp,
      sneaking: it.sneak,
      hasStone: this.s.carry?.kind === 'stone',
      danger,
      night: this.s.night() > 0.6,
    });
    if (f.visible) f.yield([h.spheres[0]!, h.spheres[1]!, h.spheres[2]!, h.spheres[6]!], dt);
  }
  // ---------------------------------------------------------------- bodies and things
  private pose(dt: number, p: THREE.Vector3) {
    this.men.forEach((m, i) => {
      const w = m.w,
        b = this.bodies[i]!,
        d = w.dist(p.x, p.z),
        on = d < 38;
      b.show(on && !(m.p.kind === 'girl' && this.s.night() > 0.6), d < 7);
      if (on)
        b.puppet.man(
          dt,
          w.x,
          m.p.lift ? this.floor + m.p.lift - 1.35 * m.duck : w.y,
          w.z,
          w.yaw,
          i === 0 && this.dreams ? 'sleepdrum' : m.act,
          w.speed,
          m.headYaw,
          m.sus,
        );
      if (m.asleep && on) {
        m.beat -= dt;
        if (m.beat < 0) {
          m.beat = 1.9;
          this.s.page.puff('sleep', this.tv.set(w.x, w.y + 0.8, w.z), 1.8);
        }
      }
    });
    {
      const near = Math.hypot(STOVE.x - p.x, STOVE.z - p.z) < 38,
        k = Math.floor(this.s.g.time * 9),
        q = 1 + 0.16 * Math.sin(k * 2.4) + 0.1 * Math.sin(k * 5.1 + 1);
      this.hearth.visible = this.blaze.visible = near;
      if (near) {
        this.hearth.place(STOVE.x, this.floor + 0.9, STOVE.z);
        this.blaze.place(STOVE.x, this.floor + 1.12, STOVE.z, k * 1.3, 0, 1.35 * q);
      }
    }
    this.hammering();
    const f = this.friend,
      on = f.visible && f.w.dist(p.x, p.z) < 38;
    this.pal.show(on, f.w.dist(p.x, p.z) < 7);
    if (on)
      this.pal.puppet.pal(
        dt,
        f.w.x,
        /* his head stays out, whatever he runs into */ Math.max(f.w.y, waterAt(f.w.x, f.w.z) - 0.65),
        f.w.z,
        f.w.yaw,
        f.act,
        f.w.speed,
        0,
      );
    const dark = this.s.night() > 0.5;
    for (const t of this.tools) {
      const m = this.men[t.man]!,
        b = this.bodies[t.man]!,
        guard = m.p.id === 'guard',
        use =
          (guard ? t.flame === dark : true) &&
          !m.asleep &&
          m.mode !== 'post' &&
          m.w.dist(p.x, p.z) < 38 &&
          !(m.p.kind === 'girl' && (this.s.night() > 0.6 || m.act !== 'stir')) &&
          !(m.p.id === 'cook' && !['stir', 'walk', 'run'].includes(m.act));
      t.p.visible = use;
      if (use)
        t.p.follow(
          b.puppet.at(
            'hand_R',
            this.tm.makeRotationX(guard ? 0.9 : m.p.kind === 'girl' ? 1.55 : 0.35).setPosition(0.0, -0.05, 0.05),
            new THREE.Matrix4(),
          ),
        );
    }
    const h = this.s.g.hero,
      st = this.egg;
    /* on his friend's head; or put down, before he runs into something */ if (st.at === 'dome') {
      st.prop.visible = on;
      if (f.stoneDown && this.S.pal === 'ally' && this.fin < 0 && !this.S.done)
        st.prop.place(f.stoneAt.x, heightAt(f.stoneAt.x, f.stoneAt.z) + 0.25, f.stoneAt.z);
      else if (on && !f.stoneDown)
        st.prop.follow(this.pal.puppet.at('head', new THREE.Matrix4().makeTranslation(0.0, 0.66, 0.06), this.tm));
    }
    const S = this.S;
    if (S.hat === 'worn') {
      this.hat.visible = true;
      this.hat.follow(
        this.tm
          .copy(h.crown)
          .multiply(
            new THREE.Matrix4()
              .makeRotationFromEuler(
                new THREE.Euler(-0.14 * this.slip, 0, this.slip * (0.72 + 0.07 * Math.sin(this.s.g.time * 16))),
              )
              .setPosition(-0.16 * this.slip, 0.02 + 0.02 * this.slip, 0.02),
          ),
      );
    } else {
      const [x, z] = this.hatPos();
      this.hat.visible = S.hat !== 'stall' && Math.hypot(x - p.x, z - p.z) < 36;
      if (this.hat.visible) this.hat.place(x, heightAt(x, z) + 0.62, z, 0.5);
      else if (S.hat === 'stall' && Math.hypot(STALL.x - p.x, STALL.z - p.z) < 36) {
        this.hat.visible = true;
        this.hat.place(STALL.x + 1.9, heightAt(STALL.x + 1.9, STALL.z - 0.2) + 1.32, STALL.z - 0.2, -0.4);
      }
    }
    this.ropeProp.visible = S.rope && this.drum.at === 'place' && Math.hypot(DRUM.x - p.x, DRUM.z - p.z) < 36;
    if (this.ropeProp.visible) this.ropeProp.place(DRUM.x + 0.1, heightAt(DRUM.x, DRUM.z), DRUM.z + 0.02, 0, 0);
    if (this.chick.visible) {
      const dr = this.drum.p,
        hop = 0.1 * Math.abs(Math.sin(this.s.g.time * 4.5));
      this.chick.place(dr.x, dr.y + 0.8 + hop, dr.z, 0.4 + 0.5 * Math.sin(this.s.g.time));
      this.shell.place(dr.x + 0.75, heightAt(dr.x + 0.75, dr.z + 0.4), dr.z + 0.4, 0.5);
    }
    this.s.brow = S.hat === 'worn' ? 0.35 : 0;
  }
  lamps(put: PutLamp, n: number) {
    const guard = this.guard;
    put(0, FIRE.x, heightAt(FIRE.x, FIRE.z) + 0.5, FIRE.z, 7.4, n);
    put(1, guard.w.x, guard.w.y + 1, guard.w.z, 3.6, guard.asleep ? 0 : n);
    put(2, STALL.x + 1.9, heightAt(STALL.x, STALL.z) + 0.8, STALL.z - 0.9, 4.0, n);
    PITS.forEach((q, i) => put(3 + i, q.x, heightAt(q.x, q.z) + 0.4, q.z, 4.4, n));
    put(5, STOVE.x, this.floor + 1.8, STOVE.z, 2.6, n);
  }
  // ---------------------------------------------------------------- the sheet on top
  marks(dt: number) {
    const g = this.s.g,
      h = g.hero,
      S = this.S,
      pg = this.s.page,
      above = this.s.above,
      sneaky = g.input.sneaking || (g.override?.sneak ?? false);
    this.men.forEach((m, i) => {
      const w = m.w,
        d = w.dist(h.pos.x, h.pos.z),
        granny = m.aside,
        id = 'm' + i,
        top = V(w.x, w.y + 1.78 * m.p.size + (m.act === 'alarm' ? 0.35 : 0), w.z);
      this.s.gaze.set(
        id,
        w.x,
        w.z,
        w.yaw + m.headYaw * 0.7,
        Math.max(1, m.range),
        granny || m.asleep || m.posting || m.p.kind === 'kid' || m.hunting || m.mode === 'charmed' || this.trip.on || S.done
          ? 0
          : d < 21 && (sneaky || m.sus > 0.1 || d < 15)
            ? fanStrength(m.sus)
            : 0,
        dt,
        this.s.senses,
      );
      if (d > 32 || granny) return;
      if (m.signal !== 'calm') drawSignal(pg, id, top, m, dt);
      else if (m.mode === 'puzzled') pg.mark(id, top, 'ask', dt, 1, 50);
      else if (m.mode === 'puff') pg.mark(id, top, 'sweat', dt, 1, 46);
      else if (m.mode === 'charmed') pg.bubble(id + 'glow', top, ['glowcap', 'heart'], dt, true, 44);
      else if (m.mode === 'adore') pg.mark(id, top, 'heart', dt, 1, 50);
      else if (m.mode === 'greet') {
        if (m.t < WONDER) pg.mark(id, top, 'ask', dt, 0.5, 54);
        else pg.bubble(id + 'ok', top, ['man', 'heart'], dt, false, 46);
      } else if (!m.asleep) drawSignal(pg, id, top, m, dt);
    });
    // how much of him sticks out, while anybody could look
    this.watch =
      !this.s.busy &&
      !this.work &&
      !this.s.chased &&
      this.men.some((m) => !m.aside && m.p.kind !== 'kid' && !m.asleep && m.w.dist(h.pos.x, h.pos.z) < 15);
    if (this.speaking) pg.bubble('slip' + this.slipWhy, above, ['hat', this.slipWhy!, 'bang'], dt, false, 44);
    else if (this.watch && !this.s.thought) {
      const e = this.s.senses.exposed(h, Math.hypot(h.vel.x, h.vel.z)),
        hidden = e.body < 0.05 && e.head < 0.05;
      if (S.hat === 'worn' && !hidden) pg.bubble('disguised', above, ['hat', 'tick'], dt, false, 38);
      else pg.mark('eye', above, hidden ? 'eyeShut' : e.body < 0.05 ? 'eyeHalf' : 'eyeOpen', dt, 1, 44);
    }
  }
  draw(dt: number) {
    const g = this.s.g,
      h = g.hero,
      S = this.S,
      pg = this.s.page,
      busy = this.s.busy;
    // the old woman: two things to eat, whatever they are, for a thing to wear
    const st = V(STALL.x + 0.7, heightAt(STALL.x, STALL.z) + 1.75, STALL.z - 0.7),
      sd = Math.hypot(h.pos.x - STALL.x, h.pos.z - STALL.z);
    if (sd < 8.5 && !busy && !this.work) {
      /* one thing at a time: first the sign */ const other = FOOD.filter((k) => k !== 'bread'),
        any = other[Math.floor(g.time * 1.4) % other.length]! as Icon;
      if (S.hat === 'stall')
        pg.bubble(
          'granny',
          st,
          [...Array.from({ length: PRICE }, (_, i): Icon => (i < this.anyGiven ? 'tick' : any)), 'arrow', 'hat'],
          dt,
          false,
          52,
        );
      else if (S.hat === 'rug') pg.bubble('granny2', st, ['hat', 'arrow', 'me'], dt, false, 56);
    }
    const f = this.friend,
      ft = V(f.w.x, f.w.y + 2.1, f.w.z),
      fd = f.w.dist(h.pos.x, h.pos.z);
    if (f.visible && fd < 16 && !busy) {
      if (f.mode === 'ask' || (f.mode === 'wait' && fd < 9)) {
        /* where it is; and why he does not go himself */ if (f.mode === 'ask' ? f.t > 5 : f.trying > 3)
          pg.bubble('palyou', ft, ['noswim', 'arrow', 'me'], dt, false, 60);
        else if (f.trying < 2) pg.bubble('pal', ft, ['brood', 'arrow', 'stone', 'arrow', 'pal'], dt, false, 60);
      } else if (f.mode === 'greet' || f.mode === 'joy') pg.mark('palm', ft, 'heart', dt, 1, 50);
      else if (S.pal === 'met' && this.s.carry?.kind === 'stone') pg.bubble('pal2', ft, ['stone', 'heart'], dt, false, 52);
    }
    // the girl at the window has baked, and it has come out well
    {
      const girl = this.men.find((m) => m.p.kind === 'girl')!,
        gd = girl.w.dist(h.pos.x, h.pos.z),
        top = V(girl.w.x, this.floor + 3.8, girl.w.z);
      if (gd < 12 && !busy && this.s.night() < 0.6) {
        if (girl.act === 'stir' || girl.act === 'sniff')
          pg.bubble('girl', top, ['bread', this.s.thing('loaf').at === 'place' ? 'heart' : 'ask'], dt, true, 48);
        else if (girl.duck > 0.02 || girl.act === 'alarm') pg.mark('girl!', top, 'bang', dt, 1, 54);
        else if (girl.act === 'scratch') pg.mark('girl?', top, 'ask', dt, 1, 54);
      }
    }
    // where to, at the margin, when it is out of the picture
    if (!busy && !this.s.chased) {
      const c = this.s.carry,
        egg = this.egg,
        bog = this.swamp.inside > 0.5 || (upNorth(h.pos) && !this.s.carry),
        loaf = this.s.thing('loaf');
      if (c?.kind === 'drum') pg.point(V(NEST.x, h.pos.y, NEST.z), 'nest', h.pos);
      else if (c?.kind === 'stone' && f.visible) pg.point(V(f.w.x, h.pos.y, f.w.z), 'pal', h.pos);
      else if (c && this.pays(c.kind) && !bog) pg.point(V(RUG.x, h.pos.y, RUG.z), 'hat', h.pos);
      else if (
        !c &&
        S.pal !== 'ally' &&
        !S.done &&
        !upNorth(h.pos) &&
        (egg.at === 'ground' || (egg.at === 'place' && (this.swamp.eggFree || (S.pal === 'met' && !bog)))) &&
        !['greet', 'ask', 'arrive'].includes(f.mode)
      )
        pg.point(V(egg.p.x, h.pos.y, egg.p.z), this.swamp.eggFree || egg.at === 'ground' ? 'stone' : 'brood', h.pos);
      else if (!c && !bog && this.s.S.caves.met && !this.s.S.caves.fed && loaf.at === 'place')
        pg.point(V(loaf.p.x, h.pos.y, loaf.p.z), 'bread', h.pos);
    }
  }
  hint(dt: number, about: HintFor, l: Loot | null) {
    const g = this.s.g,
      h = g.hero,
      S = this.S,
      pg = this.s.page,
      c = this.s.carry,
      f = this.friend,
      fd = f.w.dist(h.pos.x, h.pos.z),
      ft = V(f.w.x, f.w.y + 2.1, f.w.z),
      mid = V(h.pos.x, h.pos.y + 0.2, h.pos.z);
    if (about === 'near') {
      if (!this.hatNear() || c) return false;
      const [x, z] = this.hatPos();
      pg.hint('hat', V(x, heightAt(x, z) + 1.4, z), ['keyE'], dt, 0, 0, true);
      return true;
    }
    if (about === 'mouth') {
      if (!c) return false;
      if (Math.hypot(h.pos.x - RUG.x, h.pos.z - RUG.z) < 3.9 && this.pays(c.kind))
        pg.hint('rug', V(RUG.x, heightAt(RUG.x, RUG.z) + 0.8, RUG.z), ['keyE'], dt, 0, 0, true);
      else if (c.kind === 'stone' && f.visible && fd < 5)
        pg.hint('topal', ft.clone().add(V(0, -2.3, 0)), ['keyE'], dt, 30, 0, true);
      else if (c.kind === 'drum' && Math.hypot(h.pos.x - NEST.x, h.pos.z - NEST.z) < 6)
        pg.hint('home', V(NEST.x, heightAt(NEST.x, NEST.z) + 0.9, NEST.z), ['keyE'], dt, 0, 0, true);
      else return false;
      return true;
    }
    const lunch = this.eater,
      ld = lunch.w.dist(h.pos.x, h.pos.z);
    if (!this.s.knows('sneak') && this.s.knows('act') && (ld < 12 || this.watch) && !this.s.chased)
      pg.hint('sneak', mid, ['keySpace', 'eyeShut'], dt, 74);
    if (this.s.chased && !this.s.knows('run')) pg.hint('run', mid, ['keyShift'], dt, 74, 0, true);
    if (f.ready && S.pal === 'ally' && !this.s.carry && fd < 8 && !l && !this.hatNear()) {
      const t = this.bonkTarget();
      if (t && (!this.s.knows('bonk') || (S.rope && Math.hypot(t.x - POST.x, t.z - POST.z) < 0.1))) {
        pg.hint('bonk', ft.clone().add(V(0, 0.1, 0)), ['keyE', 'bonk'], dt);
        pg.mark('bonkat', V(t.x, heightAt(t.x, t.z) + 2, t.z), 'down', dt, 1, 44);
      }
    }
    if (
      S.naps === 0 &&
      (S.ate || this.s.S.seconds > 60) &&
      !this.s.carry &&
      !l &&
      Math.hypot(h.pos.x - NEST.x, h.pos.z - NEST.z) < 2.3 &&
      this.s.idle > 1
    )
      pg.hint('nap', mid, ['keyE', this.drum.at === 'place' ? 'clock' : 'sleep'], dt, 70);
    return false;
  }
  plate() {
    const pg = this.s.page;
    if (this.nap > 0.9 && this.drum.at === 'place') pg.wait(this.s.g.clock, this.beat);
    else if (this.nap > 2 && this.nap < 4.2) pg.plate(['moon', 'sleep']);
    this.trip.plate();
    if (this.fin > 18.6 && this.fin < 21.2) pg.plate(['me', 'heart', 'pal', 'drum', 'awake']);
  }
  mute() {
    this.intro = this.nap = this.fin = -1;
    this.trip.stop();
    this.ringT = 99;
    this.S.naps = 1;
  }
  trial() {
    this.trip.stop();
    for (const m of this.men) {
      m.stop = 0;
      m.reset();
      m.wary = 0;
    }
  }
  report() {
    const S = this.S;
    return {
      foods: S.given,
      hat: S.hat,
      pal: S.pal,
      palMode: this.friend.mode,
      rope: S.rope,
      done: S.done,
      men: this.men.map((m) => ({
        id: m.p.id,
        mode: m.mode,
        act: m.act,
        sus: +m.sus.toFixed(2),
        x: +m.w.x.toFixed(1),
        z: +m.w.z.toFixed(1),
        yaw: +m.w.yaw.toFixed(2),
        asleep: m.asleep,
      })),
    };
  }
}
