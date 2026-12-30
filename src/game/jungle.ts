import * as THREE from 'three';
import type { Obstacle } from '../world/ground';
import type { Intent } from '../core/input';
import { flag, num, nums, one, words, type Part } from '../core/read';
import { Rng, clamp, damp, smooth } from '../core/rng';
import { heightAt, edgeAt, waterAt } from '../world/terrain';
import { MOUTH_KEY, type Icon } from '../ui/icons';
import type { Body, Cast } from './cast';
import { BEAT, RULES, STRIKES, WONDER, Caveman, type Ctx } from './caveman';
import { Friend } from './friend';
import { Prop, type PropKind } from './props';
import { ThrownOut } from './thrownout';
import { drawSignal, fanStrength } from './watch';
import { CROC, TRAPS } from '../world/marsh';
import { homeward, lead, upNorth } from '../world/stone';
import {
  atWindow,
  STOVE,
  SIGNS,
  DRUM,
  FIRE,
  CORNER,
  GRAN,
  LOOT,
  NEST,
  PEOPLE,
  PITS,
  POST,
  PRICE,
  FROG_SEAT,
  RUG,
  type LootKind,
} from './layout';
import { FOOD, isFood, type Loot } from './loot';
import type { HintFor, PutLamp, Region, Taker } from './region';
import { U } from '../render/glsl';
import type { Session } from './session';
import type { Swamp } from './swamp';
import { highDist } from '../world/high';
import { CAMP, SET_DOWN, STALL, SHORE, BOWL, STUMP, MOUTH, GATE, ROUT, WESTWARD } from '../world/lines';
/** The totem: how high it is, by how much it leans once it is hit, and where to: away from the drum, or the loop would fall off by itself. How high his mouth has to go to lift the loop over the top */
const TOP = 3.4,
  LEAN = 0.42,
  LEANS = 1.95,
  LIFT = 4.75,
  UP = new THREE.Vector3(0, 1, 0);
const far2 = (a: { x: number; z: number }, b: { x: number; z: number }) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** What the camp's story remembers between visits. */
export interface JungleState {
  ate: boolean;
  given: LootKind[];
  hat: 'stall' | 'rug' | 'worn' | 'ground';
  /** the frog has moved to the gate */ frog: boolean;
  hatAt: [number, number];
  /** the small one has hatched and goes with him */ pal: 'none' | 'ally';
  /** the post holds */ rope: boolean;
  /** the guard has said no */ turned: boolean;
  /** all of them have run after the small one */ empty: boolean;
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
    frog: false,
    hatAt: [0, 0],
    pal: 'none',
    rope: true,
    turned: false,
    empty: false,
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
      frog: flag(s.frog, d.frog),
      hatAt: nums(s.hatAt, d.hatAt),
      pal: one(s.pal, ['none', 'ally'], d.pal),
      rope: flag(s.rope, d.rope),
      turned: flag(s.turned, d.turned),
      empty: flag(s.empty, d.empty),
      tugged: flag(s.tugged, d.tugged),
      done: flag(s.done, d.done),
      caught: num(s.caught, 0),
      naps: num(s.naps, 0),
    };
  },
};
/** everybody he has met on the way, in the order of the story */
const CREDITS: Icon[][] = [
  ['hat', 'man', 'fruit'],
  ['frog', 'heart', 'man'],
  ['bread', 'heart', 'man'],
  ['anky', 'brush', 'cat'],
  ['pup', 'croc', 'pup'],
  ['volcano', 'stone', 'pal'],
  ['drum', 'nest'],
  ['me', 'sleep', 'pal'],
];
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
  private loop!: Prop;
  private totem!: Prop;
  /** 0..1, how far the loop has been lifted up the leaning totem */ private raised = 0;
  /** the burnt stump has been hit: caves.ts lets it fall. yaw: away from him */ felled: { yaw: number } | null = null;
  /** seconds for which the key is shown after that */ private keyT = 0;
  /** seconds the player has been near enough to see him in his egg */ private seenT = 0;
  /** wool over the ears of whoever sleeps beside a drum */ private wool: { p: Prop; man: number }[] = [];
  /** the guard, as he sits beside his frog */ private sitter: Obstacle = { x: -500, z: GATE.z, r: 0.45, big: false, push: false };
  /** the guard, as he stands in the way */ private bar = { x: -500, z: GATE.z, r: GATE.r, big: true, push: false, his: true };
  private knock: { x: number; z: number; t: number } | null = null;
  private callT = 20;
  private tools: { p: Prop; man: number; flame: boolean }[] = [];
  private trip!: ThrownOut;
  private chief!: Caveman;
  private guard!: Caveman;
  private nap = -1;
  private intro = -1;
  private fin = -1;
  private stepT = 0;
  private beatT = 0;
  private ringT = 0;
  private noise = 0;
  private zz = 0;
  private shakeT = 0;
  /** until his next snore, s */ private snore = 0;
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
      /* number 4 has left; the others keep their faces and their dice */ const n = i < 4 ? i : i + 1;
      this.men.push(new Caveman(p, world.obstacles, bus, new Rng(40 + n)));
      this.bodies.push(cast.person(p, pipe, n));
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
    this.trip = this.tripOut();
    this.tools.push({ p: new Prop(pipe, 'torch'), man: this.men.indexOf(this.guard), flame: true });
    this.friend = new Friend(world.obstacles, bus);
    this.pal = cast.friend(pipe);
    this.hat = new Prop(pipe, 'hat');
    this.ropeProp = new Prop(pipe, 'rope');
    this.loop = new Prop(pipe, 'loop');
    this.totem = new Prop(pipe, 'totem');
    this.men.forEach((m, i) => {
      if (m.p.night.some((q) => q.act === 'sleep')) this.wool.push({ p: new Prop(pipe, 'wool'), man: i });
    });
    this.sitter.who = this.guard.w;
    world.obstacles.push(this.bar, this.sitter);
    for (let i = 1; i <= SIGNS.length; i++) {
      const s = new Prop(pipe, `sign${i}` as PropKind);
      s.visible = false;
      this.signs.push(s);
    }
    this.mallet = new Prop(pipe, 'club');
    this.mallet.visible = false;
    this.friend.onHit = (t) => {
      this.s.counts.bonks++;
      this.shakeT = 0.5;
      this.s.loud(t.x, t.z, 24);
      this.s.page.puff('star', this.tv.set(t.x, heightAt(t.x, t.z) + 1.6, t.z), 1.2);
      this.s.page.puff('boom', this.tv, 0.7);
      this.knock = { x: t.x, z: t.z, t: 7 };
      if (this.S.rope && Math.hypot(t.x - POST.x, t.z - POST.z) < 1) {
        bus.emit('trunk.break', { x: t.x, z: t.z, falls: false });
        this.S.rope = false;
        this.friend.rouse = true;
        this.rout();
        this.s.step('rope');
        this.s.save();
      }
      if (t === STUMP) {
        bus.emit('trunk.break', { x: t.x, z: t.z, falls: true });
        this.felled = { yaw: Math.atan2(t.x - this.friend.w.x, t.z - this.friend.w.z) };
        this.keyT = 16;
        this.s.step('stump');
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
    this.swamp.moved = null;
    this.felled = null;
    this.keyT = this.seenT = this.raised = 0;
    this.friend.first = false;
    this.friend.next = null;
    if (s.frog) this.seat();
    let laid = 0;
    for (const l of this.s.loot) if (l.at === 'rug') this.onRug(l, laid++);
    if (s.pal === 'ally') {
      const near = edgeAt(x - 2, z + 2) < 0 && waterAt(x - 2, z + 2) === -Infinity;
      this.friend.w.x = near ? x - 2 : x;
      this.friend.w.z = near ? z + 2 : z;
      this.friend.set('follow');
    } else if (this.friend.mode !== 'away') this.friend.set('away');
    this.breadBack();
    if (s.empty) this.rout(true);
    for (let i = 0; i < Math.min(SIGNS.length, s.caught); i++) this.plantSign(i);
    /* a fire can be seen for what it is from anywhere */ for (const p of [FIRE, ...PITS, CORNER.fire])
      this.s.g.world.reveal.splash(p.x, p.z, 2.6, 1.4, 1);
  }
  // ---------------------------------------------------------------- what the player may do right now
  /** on the road under the face of the camp's high ground the camera looks up past him, to the camp */ get rise() {
    const { x, z } = this.s.g.hero.pos;
    return x > -8 && x < 9 && z < -26 && z > -50 && highDist(x, z) > 0 ? 6 : 0;
  }
  get busy() {
    return this.timeless || this.trip.on || this.nap >= 0;
  }
  /** the ending counts from the moment he sleeps: whoever closes the page during the credits has finished */
  get midway() {
    return this.intro >= 0 || (this.fin >= 0 && !this.S.done) || this.trip.on;
  }
  get timeless() {
    return this.intro >= 0 || this.fin >= 0;
  }
  get speaking() {
    return this.watch && !!this.slipWhy;
  }
  get room() {
    /* they stand at the line and wave: all of them belong in the picture */ return this.s.hunted || this.men.some((m) => m.mode === 'shoo') ? 4 : this.far < 19 ? 2.6 : this.hatching ? 8 : 0;
  }
  steer(it: Intent): Intent {
    if (this.busy) return { ...it, moveX: 0, moveY: 0, run: false, sneak: false, neckX: it.neckX * 0.3, neckY: 0 };
    /* the drum hangs on the totem and he holds on to it: he stands where he is until it is off, or he lets go */ return this.lifting ? { ...it, moveX: 0, moveY: 0 } : it;
  }
  /** from the first look into the egg until he has seen stars: the picture has to hold the egg and the stump */ get hatching() {
    const f = this.friend;
    return f.mode === 'nest' || f.first;
  }
  /** the wig, before anything else */
  press() {
    if (!this.hatNear()) return false;
    this.S.hat = 'worn';
    this.s.did('hat');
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
    if (this.S.rope) {
      this.S.tugged = true;
      this.s.grab = { l, t: 0, got: false, by: (t) => this.tug(l, t) };
      this.pulled = true;
      this.ropeHolds();
      this.s.loud(DRUM.x, DRUM.z, 4);
      return true;
    }
    if (l.at !== 'place') return false;
    this.upT = 0;
    this.sinks = false;
    this.s.grab = { l, t: 0, got: false, by: (t) => this.lift(l, t), drop: () => (this.sinks = true) };
    return true;
  }
  /** he has pulled at the rope since he was last carried out */ private pulled = false;
  /** most pulls end in somebody's arms: he thinks of it again outside, when the hammering is over */ private remind = false;
  /** not him: something has to run into that post */
  private ropeHolds() {
    this.s.think(this.friend.visible ? ['pal', 'arrow', 'bonk', 'arrow', 'post'] : ['post', 'arrow', 'bonk', 'ask'], 7, [
      'post',
      'bonk',
      'ask',
    ]);
  }
  private upT = 0;
  /** he has let go of it: it goes back to the ground */ private sinks = false;
  private get lifting() {
    return !!this.s.grab?.drop;
  }
  /** The loop hangs round the totem, and it leans. He holds on to the drum, and up with the neck: only right at the top does the loop come free. */
  private lift(l: Loot, t: number) {
    const q = this.s.grab!,
      h = this.s.g.hero,
      y = heightAt(DRUM.x, DRUM.z);
    const dt = Math.max(0, t - this.upT),
      m = this.tv.setFromMatrixPosition(h.mouth);
    this.upT = t;
    this.raised = damp(this.raised, t < 0.4 || this.sinks ? 0 : smooth(0.1, 0.8, h.neckY), 5, dt);
    /* as he lifts, the drum comes away from the ground and hangs from his mouth, and the neck goes where it goes by itself */ const k =
      smooth(0, 0.45, this.raised);
    h.reach.set(DRUM.x, y + 0.6, DRUM.z);
    h.reachK = this.sinks ? damp(h.reachK, 0, 9, dt) : smooth(0, 0.3, t) * (1 - k);
    l.p.set(DRUM.x + (m.x - DRUM.x) * k, y + (m.y - 0.6 - y) * k, DRUM.z + (m.z - DRUM.z) * k);
    if (!this.sinks && this.raised > 0.97 && m.y - y > LIFT) {
      q.by = q.drop = undefined;
      q.t = 0.24;
      this.raised = 0;
      this.s.learn('lift');
      const o = this.onTotem(TOP + 0.1);
      for (let i = 0; i < 3; i++) this.s.page.puff('star', this.tv.set(o.x + (i - 1) * 0.3, o.y, o.z), 1.2);
      return false;
    }
    if (!this.sinks || this.raised > 0.02 || h.reachK > 0.02) return true;
    this.raised = 0;
    l.home();
    this.s.grab = null;
    h.reachK = 0;
    return true;
  }
  /** a point of the totem, so far along it, as it stands or leans */
  private onTotem(s: number) {
    const a = this.S.rope ? 0 : LEAN,
      r = s * Math.sin(a);
    return V(POST.x + r * Math.sin(LEANS), heightAt(POST.x, POST.z) - 0.05 + s * Math.cos(a), POST.z + r * Math.cos(LEANS));
  }
  private tug(l: Loot, t: number) {
    const h = this.s.g.hero;
    /* it broke while he was pulling: he lets go, or he would have the drum without lifting it off the totem */ if (!this.S.rope) {
      l.home();
      this.s.grab = null;
      h.reachK = 0;
      return true;
    }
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
    const bowl = this.s.S.caves.bowl === 'egg' && Math.hypot(h.pos.x - BOWL.x, h.pos.z - BOWL.z) < 4.4;
    if ((bowl || Math.hypot(h.pos.x - NEST.x, h.pos.z - NEST.z) < 2.3) && !this.s.chased) {
      this.nap = 0;
      this.brood = bowl;
      this.lull = this.still && !bowl;
      this.s.did(bowl ? 'brood' : 'nap');
      this.s.counts.naps++;
      this.S.naps++;
      this.s.g.bus.emit('hero.sleep', {});
      return true;
    }
    if ((f.ready || this.keyT > 0) && f.w.dist(h.pos.x, h.pos.z) < 8) {
      const t = this.bonkTarget();
      if (t) {
        /* he has not got over his first one yet: then the next follows straight away */ if (f.mode === 'dizzy') f.next = t;
        else f.bonk(t, h.pos);
        this.keyT = 0;
        this.s.learn('bonk');
        this.s.did(this.target(t));
        return true;
      }
    }
    return false;
  }
  ate() {
    if (this.S.ate) return;
    this.S.ate = true;
    this.s.step('ate');
    this.s.think(['drum', 'arrow', 'me', 'awake'], 7, ['drum', 'awake']);
  }
  hear(x: number, z: number, r: number) {
    for (const m of this.men) m.hear(x, z, r, true);
  }
  /** no, thank you */
  refuse(l: Loot) {
    const h = this.s.g.hero.pos;
    if (l.kind === 'bread' && this.S.hat === 'stall' && Math.hypot(h.x - RUG.x, h.z - RUG.z) < 5.2)
      this.s.page.puff('melon', this.tv.set(GRAN.x + 0.7, heightAt(GRAN.x, GRAN.z) + 1.5, GRAN.z - 0.7), 1.8);
    /* not one of hers, however green */ if (l.kind === 'frog' && Math.hypot(h.x - CROC.x, h.z - CROC.z) < 8)
      this.s.page.puff('pup', this.tv.set(CROC.x, heightAt(CROC.x, CROC.z) + 3.2, CROC.z), 2.2);
  }
  /** Granny gets what she still wants, the nest the drum. */
  wants(l: Loot): Taker | null {
    const h = this.s.g.hero,
      S = this.S;
    if (isFood(l.kind) && Math.hypot(h.pos.x - RUG.x, h.pos.z - RUG.z) < 5.2 && S.hat === 'stall') {
      if (this.pays(l.kind))
        return {
          to: 'rug',
          as: 'rug',
          at: this.rugSpot(S.given.length),
          done: () => {
            S.given.push(l.kind);
            this.s.learn('give');
            this.s.page.puff('heart', this.tv.set(GRAN.x + 0.7, heightAt(GRAN.x, GRAN.z) + 1.5, GRAN.z - 0.7));
            this.s.step(`food ${S.given.length}`);
            if (S.given.length >= PRICE) S.hat = 'rug';
          },
        };
    }
    if (l.kind === 'drum' && Math.hypot(h.headPos.x - NEST.x, h.headPos.z - NEST.z) < 3.6) {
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
    /* his own nest is a good idea, but a cold one */ if (
      l.kind === 'stone' &&
      Math.hypot(l.p.x - NEST.x, l.p.z - NEST.z) < 3.2
    ) {
      this.s.g.hero.sighNow();
      this.s.think(this.s.S.caves.told ? ['stone', 'arrow', 'volcano'] : ['stone', 'flame', 'ask'], 7, ['stone', 'flame', 'ask']);
      return;
    }
    const kid = this.men.find((m) => m.p.kind === 'kid')!;
    if (!isFood(l.kind) || l.kind === 'bread' || kid.w.dist(l.p.x, l.p.z) >= 4.5) return;
    l.vanish();
    kid.treat();
    this.s.page.puff('heart', this.tv.set(kid.w.x, kid.w.y + 1.6, kid.w.z));
  }
  private target(t: { x: number; z: number }) {
    return Math.hypot(t.x - POST.x, t.z - POST.z) < 0.1 ? 'post' : 'bonk';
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
  /** Left lying in the camp, it is back in the window when he is carried out, or when the game is opened again. */
  private breadBack() {
    const l = this.s.thing('loaf');
    if (l.at === 'ground' && this.isIn(l.p.x, l.p.z)) l.home();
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
      /* food is what people carry about: in the wig it is no giveaway */ busy = !!c && c.spot.camp && !(S.hat === 'worn' && isFood(c.kind)),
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
        this.intro >= 0 ||
        /* they are at the water, or they have given it up */ S.empty ||
        S.done,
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
    /* it only sits badly where somebody could look at it */ const seen = this.men.some(
      (m) => !m.aside && m.p.kind !== 'kid' && m.p.kind !== 'granny' && !m.asleep && !m.posting && m.w.dist(p.x, p.z) < 15,
    );
    this.slip = damp(this.slip, S.hat === 'worn' && seen && (this.slipWhy || hunted) ? 1 : 0, 7, dt);
    h.wigTilt = this.slip * (0.17 + 0.025 * Math.sin(this.s.g.time * 16));
    h.wearing = S.hat === 'worn';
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
      out: this.beyond(p.x, p.z),
      inside: this.inCamp,
      away: Math.hypot(p.x - GATE.x, p.z - GATE.z),
      beyond: (x, z) => this.beyond(x, z),
      robbed: this.s.thing('loaf').at !== 'place',
      shut: this.shut,
      caught: (m) => this.caught(m),
      missing: (m) => {
        const l = this.s.loot.find(
          (q) => q.spot.camp && q.at !== 'place' && !q.noticed && Math.hypot(q.spot.x - m.w.x, q.spot.z - m.w.z) < 4.5,
        );
        if (l) l.noticed = true;
        return !!l;
      },
    };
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
      drums = chief.act === 'drum' && chief.mode === 'routine' && this.drum.at === 'place' && S.rope;
    if (!S.rope && chief.act === 'drum') chief.act = 'scratch';
    this.gatekeep(dt);
    // steps and leaves carry; his drumming covers them
    if (this.noise > 0 && this.stepT - this.beatT > 0.42) {
      this.beatT = this.stepT;
      if (ctx.odd > 0.1 && !safe) for (const m of this.men) m.hear(p.x, p.z, this.noise * (drums ? 0.6 : 1), false);
      this.noise = 0;
    }
    this.ringT -= dt;
    if (drums && this.intro < 0 && this.ringT < 0) {
      /* the same beat everywhere: beside him each one arrives, further off every second, and at last every fourth */ this.ringT = 0.95 * (far < 22 ? 1 : far < 40 ? 2 : 4);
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
    this.friendMoves(dt, it, Math.hypot(h.vel.x, h.vel.z));
    h.shut = damp(h.shut, this.trip.on && this.trip.t < 2.4 ? 0.75 : 0, 9, dt);
    this.pose(dt, h.pos);
  }
  /** The one man in the only way in. A light in the dark or a loud knock gets him out of it for a while; for a frog he leaves it for good. */
  private gatekeep(dt: number) {
    const g = this.guard,
      h = this.s.g.hero.pos,
      S = this.S,
      b = this.bar,
      d = Math.hypot(h.x - GATE.x, h.z - GATE.z),
      song = this.swamp.song,
      inside = this.inCamp;
    if (this.knock && (this.knock.t -= dt) < 0) this.knock = null;
    if (
      !S.frog &&
      song &&
      g.mode !== 'after' &&
      Math.min(g.w.dist(song.x, song.z), Math.hypot(GATE.x - song.x, GATE.z - song.z)) < 14
    ) {
      const l = this.s.loot
        .filter((q) => q.kind === 'frog' && q.at === 'ground')
        .sort((p, q) => far2(p.p, song) - far2(q.p, song))[0];
      if (l) {
        S.frog = true;
        this.swamp.moved = l;
        this.hopT = 1.1;
        this.s.step('frog');
      }
    }
    this.aside = false;
    {
      const c = this.sitter,
        sits = S.frog && g.act === 'sit' && g.w.dist(FROG_SEAT.x, FROG_SEAT.z) < 2.5;
      if (!sits) c.x = -500;
      /* he does not turn solid with somebody standing in him */ else if (c.x < -400 && g.w.dist(h.x, h.z) > 1.6) {
        c.x = g.w.x;
        c.z = g.w.z;
      }
    }
    if (S.frog) {
      this.lodge(dt);
      g.moved = true;
      b.x = -500;
      const f = this.swamp.moved;
      this.draw_ = g.mode === 'after' || !f ? null : f.p;
    } else {
      const home = g.mode !== 'after' && g.w.dist(GATE.x, GATE.z) < 0.7 && g.mode !== 'charmed';
      this.draw_ = g.mode !== 'after' && this.knock && g.w.dist(this.knock.x, this.knock.z) < 26 ? this.knock : null;
      /* whoever is in, he lets out */ if (inside && d < 6 && !this.draw_) {
        this.aside = true;
        this.draw_ = { x: GATE.x + 4.6, z: GATE.z + 0.4 };
      }
      if (!home || inside) b.x = -500;
      else if (d > 4) b.x = GATE.x;
      if (!S.turned && home && !inside && d < 5.5) {
        S.turned = true;
        this.s.step('turned away');
        this.s.think(S.hat === 'stall' ? ['nome', 'ask'] : ['frog', 'arrow', 'man'], 5, ['nome']);
        this.s.save();
      }
    }
    /* the old woman is out of sight in the west: she is heard, once somebody has a use for her */ this.callT -= dt;
    if (S.hat === 'stall' && this.callT < 0 && !this.s.busy && !this.s.chased && !this.s.gray && !upNorth(h)) {
      this.callT = 26;
      if (S.turned || S.ate) this.s.page.ring(GRAN.x, 1.6, GRAN.z, 'hat');
    }
  }
  private gateSong(m: Caveman) {
    return m.gate && (this.S.frog || !!this.swamp.song || !this.s.loot.some((l) => l.kind === 'glowcap' && l.at === 'ground'));
  }
  /** he only steps aside for somebody who wants out */ private aside = false;
  private hopT = 0;
  /** The frog has sung once; now he hops to his place on the grass, and there he lives. */
  private lodge(dt: number) {
    const l = this.swamp.moved;
    if (!l || l.at === 'mouth') return;
    const dx = FROG_SEAT.x - l.p.x,
      dz = FROG_SEAT.z - l.p.z,
      D = Math.hypot(dx, dz);
    this.hopT -= dt;
    if (D < 0.15) {
      l.hop = Math.max(0, l.hop - dt * 2.4);
      if (this.hopT < 0) {
        this.hopT = 5 + 3 * Math.abs(Math.sin(this.s.g.time));
        l.hop = 0.6;
        if (this.guard.w.dist(l.p.x, l.p.z) < 3) this.s.page.puff('note', this.tv.set(l.p.x, l.p.y + 0.5, l.p.z), 1);
        this.s.g.bus.emit('frog.croak', { x: l.p.x, z: l.p.z });
      }
      return;
    }
    if (l.hop > 0) {
      l.hop = Math.max(0, l.hop - dt * 1.9);
      const v = Math.min(D, 3.0 * dt);
      l.p.x += (dx / D) * v;
      l.p.z += (dz / D) * v;
      l.p.y = heightAt(l.p.x, l.p.z) + l.rest;
      l.yaw = Math.atan2(dx, dz) - 0.5;
    } else if (this.hopT < 0) {
      this.hopT = 0.62;
      l.hop = 1;
    }
  }
  /** as it is once the two of them have settled down */
  private seat() {
    const l =
      this.s.loot
        .filter((q) => q.kind === 'frog' && q.at === 'ground')
        .sort((p, q) => far2(p.p, FROG_SEAT) - far2(q.p, FROG_SEAT))[0] ?? this.s.thing('frog3');
    this.swamp.moved = l;
    l.at = 'ground';
    l.p.set(FROG_SEAT.x, heightAt(FROG_SEAT.x, FROG_SEAT.z) + l.rest, FROG_SEAT.z);
    this.seatGuard();
  }
  private seatGuard() {
    const g = this.guard;
    g.moved = true;
    g.w.x = FROG_SEAT.x - 1.1;
    g.w.z = FROG_SEAT.z + 0.5;
    g.charm(FROG_SEAT);
  }
  private sendHome(who: (m: Caveman) => boolean = () => true) {
    for (const m of this.men)
      if (who(m)) {
        m.reset();
        if (m === this.guard && this.S.frog) this.seatGuard();
      }
  }
  /** From dusk till dawn there is no bread in the window, and no light in it: the wig is for the day */ private get shut() {
    return this.s.night() > 0.6;
  }
  hides(l: Loot) {
    return this.shut && l.kind === 'bread' && l.at === 'place';
  }
  /** nobody carries him off again */ guards(l: Loot) {
    return l === this.swamp.moved;
  }
  /** what draws the guard right now, apart from a light */ draw_: { x: number; z: number } | null = null;
  /** The post cracks, and whoever is awake is after the small one: out through the gate, east, to the water. */
  private rout(at = false) {
    this.S.empty = true;
    let n = 0;
    for (const m of this.men) {
      if (['granny', 'girl'].includes(m.p.kind) || (m === this.guard && this.S.frog) || (m.asleep && !at)) continue;
      const i = n++;
      m.rush([...ROUT, { x: SHORE.x - 1.2 + 0.5 * (i % 2), z: SHORE.z - 3.4 + 1.5 * i }], i * 0.22);
      if (at) m.reset();
    }
    this.s.chased = this.s.hunted = false;
  }
  /** nobody is at the drum, and it still hangs there */ private get still() {
    return this.S.empty && this.drum.at === 'place';
  }
  /** While he slept they gave it up and came home, set the totem upright and tied the drum to it again. */
  private mended() {
    this.S.empty = false;
    this.S.rope = true;
    this.raised = 0;
    /* the first beat is the one that wakes him */ this.ringT = 9;
    for (const m of this.men) m.settleDown();
    this.friend.rouse = false;
    if (this.friend.visible) this.friend.set('follow');
  }
  private hearth!: Prop;
  private blaze!: Prop;
  /** ground under the kitchen */ private floor = (({ x, z }) => heightAt(x, z))(atWindow(2, -2.4));
  private beat = 0;
  /** he has lain down beside the egg, not in his own bed */ private brood = false;
  /** they have all run off and left the drum: he really sleeps, until they are back at it */ private lull = false;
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
  private caught(m: Caveman) {
    if (this.trip.on) return;
    this.trip.start();
    this.catcher = m;
    this.s.counts.caught++;
    this.S.caught++;
    this.s.g.bus.emit('hero.caught', { by: m.p.id });
    this.s.grab = this.s.give = null;
    /* or his neck goes on reaching for the drum from wherever he is */ this.s.g.hero.reachK = 0;
    for (let i = 0; i < 3; i++)
      this.s.page.puff('star', this.tv.copy(this.s.g.hero.headPos).add(new THREE.Vector3(0, 0.2 * i, 0)), 1 + i * 0.3);
    if (this.S.hat === 'worn') this.s.g.bus.emit('hero.disguise', { on: false });
  }
  /** Carried out of the camp, and a sign put up behind him. */
  private tripOut() {
    const put = () => {
      const S = this.S,
        f = this.friend,
        to = SET_DOWN;
      this.s.loseMouthful();
      this.breadBack();
      this.grace = 20;
      if (S.hat === 'worn') {
        S.hat = 'ground';
        S.hatAt = [to.x + 1.7, to.z + 1.4];
      }
      this.sendHome();
      this.s.chased = false;
      this.hammerIn(Math.min(S.caught, SIGNS.length) - 1);
      if (f.ready || f.mode === 'decoy') {
        f.w.x = to.x - 2.5;
        f.w.z = to.z - 1;
        f.set('follow');
      }
      return to;
    };
    const when = {
      blank: [1.1, 2.6] as [number, number],
      put: 1.9,
      up: 3.1,
      plate: { icons: ['sign'] as Icon[], from: 1.5, to: 2.6 },
    };
    return new ThrownOut(this.s.g, this.s.page, when, put, () => {
      this.s.save();
      this.remind = this.pulled && this.S.rope;
      this.pulled = false;
    });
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
      /* behind the title he sleeps for as long as nobody calls him */ if (!this.s.waiting) this.intro += dt;
      const t = this.intro;
      this.zz -= dt;
      if (t < 2.4 && this.zz < 0) {
        this.zz = 0.8;
        pg.puff('sleep', this.tv.copy(h.headPos).add(new THREE.Vector3(0, 0.4, 0)), 1.7);
      }
      if (at(t, 2.6) || at(t, 3.3) || at(t, 4.0) || at(t, 4.7)) this.boom();
      if (at(t, 2.5)) pg.hush('sleep');
      if (t > 2.65) h.wide = 1;
      if (t > 5.1) {
        h.lie = h.wide = 0;
        h.sighNow();
        this.intro = -1;
        this.ringT = 3;
        this.s.think(['drum', 'arrow', 'me', 'awake'], 5, ['drum', 'awake']);
        this.s.step('awake');
      }
    }
    // while the camp drums there is no sleeping: he lies there, eyes wide open, and the hours go by. Without the drum he sleeps like a stone
    if (this.nap >= 0) {
      const c = g.clock,
        loud = this.drum.at === 'place' && !this.lull,
        first = this.nap === 0;
      this.nap += dt;
      const t = this.nap;
      if (first) {
        /* beside the egg it takes a day and a night */ const to = this.brood
          ? c < 3
            ? 14.5
            : 38.5
          : c > 19 || c < 5
            ? 6.1
            : c > 12.5
              ? 20.4
              : 17.6;
        this.napFrom = c;
        this.napTo = to < c ? to + 24 : to;
      }
      h.lie = 1;
      h.wide = loud ? 1 : 0;
      /* he did not see it happen: he had closed his eyes for once */ pg.blank =
        (!loud && t > 1.5 && t < 4.4) || (this.brood && t > 4.3 && t < 5.5) ? 1 : 0;
      if (this.brood && t > 4) h.wide = 0;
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
        if (g.clock < 7 || this.brood) this.s.morning();
        if (this.brood) this.s.S.caves.bowl = 'hatched';
        g.pipe.setTime(g.clock);
        if (this.lull) this.mended();
        this.sendHome((m) => !m.hunting);
      }
      if (this.lull) {
        this.zz -= dt;
        if (t > 0.7 && t < 4.9 && !pg.blank && this.zz < 0) {
          this.zz = 0.8;
          pg.puff('sleep', this.tv.copy(h.headPos).add(new THREE.Vector3(0, 0.4, 0)), 1.7);
        }
        /* and there it is again: the first beat wakes him */ if (at(t, 5.3)) pg.hush('sleep');
        if (t > 5.4) {
          h.wide = 1;
          pg.loud = 1.9;
        }
        if (at(t, 5.4) || at(t, 6.12) || at(t, 6.84)) {
          this.boom();
          h.jolt();
        }
      }
      if (t > (this.lull ? 7.7 : 5.9)) {
        if (this.lull) {
          this.ringT = 3;
          this.s.think(['drum', 'arrow', 'me', 'awake'], 5, ['drum', 'awake']);
        }
        this.lull = false;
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
    } else if (this.remind && !this.trip.on) {
      this.remind = false;
      this.ropeHolds();
    }
  }
  /** the drum is all he ever hears */ mood(): Icon[] {
    return this.S.done || this.drum.at !== 'place' || !this.S.rope ? [] : ['drum', 'awake'];
  }
  /** What he has on his mind, for a player who stands still and wonders. */
  plan(): Icon[] {
    const S = this.S,
      c = this.s.carry?.kind,
      den = this.s.S.caves,
      bog = this.s.S.swamp,
      home = bog.pups.every((t) => t === 2);
    if (c === 'drum') return ['drum', 'arrow', 'nest'];
    if (S.done) return [];
    if (S.empty) return ['drum', 'plus', 'up'];
    if (S.pal === 'ally') return ['bonk', 'arrow', 'post', 'arrow', 'drum'];
    if (c === 'stone') return den.told ? ['stone', 'arrow', 'volcano'] : ['stone', 'ask'];
    if (den.bowl === 'hatched') return ['volcano', 'arrow', 'pal'];
    if (den.bowl === 'egg') return ['stone', 'plus', 'moon'];
    if (this.swamp.inside > 0.5 && !home)
      return bog.pups.includes(1) ? ['pup', 'arrow', 'croc'] : bog.asked ? ['trap', 'arrow', 'pup'] : ['croc', 'ask'];
    /* up there he thinks of other things */ if (upNorth(this.s.g.hero.pos) || c === 'glowcap') return [];
    if (den.told) return this.loose ? ['stone', 'arrow', 'volcano'] : ['croc', 'arrow', 'stone'];
    if (den.fed) return ['print', 'ask'];
    if (c === 'bread') return ['bread', 'arrow', 'print'];
    if (S.hat === 'stall')
      return S.given.length ? ['melon', 'arrow', 'hat'] : S.turned ? ['fruit', 'arrow', 'hat'] : ['drum', 'arrow', 'me', 'awake'];
    if (S.hat === 'rug') return ['hat', 'arrow', 'me'];
    return this.inCamp ? ['bread', 'arrow', 'print'] : ['frog', 'arrow', 'man'];
  }
  /** the egg is there for the taking */ private get loose() {
    const l = this.s.thing('stone');
    return l.at === 'ground' || (l.at === 'place' && this.swamp.eggFree);
  }
  /** past the guard */ private get inCamp() {
    const p = this.s.g.hero.pos;
    return this.isIn(p.x, p.z);
  }
  /** outside, and further from the gate than anybody follows him */ private beyond(x: number, z: number) {
    return !this.isIn(x, z) && Math.hypot(x - GATE.x, z - GATE.z) > RULES.line;
  }
  isIn(x: number, z: number) {
    return (
      Math.hypot(x - CAMP.x, z - CAMP.z) < 17.5 &&
      (x - GATE.x) * Math.sin(GATE.yaw) + (z - GATE.z) * Math.cos(GATE.yaw) < 0
    );
  }
  /** seconds since the player said go on, and what time it was then */ private dawn = 0;
  private nightfall = 0;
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
    const roll = 15,
      over = roll + CREDITS.length * 2.4;
    pg.blank = (t > 0.6 && t < 1.9) || (t > roll - 1 && t < over + 0.6) ? 1 : 0;
    if (at(t, 1.5)) {
      h.teleport(NEST.x, NEST.z, y + 1.25);
      h.lieS = 1;
      g.rig.snap(h);
      this.drum.p.set(dx, heightAt(dx, dz), dz);
      if (f.visible) {
        f.w.x = NEST.x + rx * 4.5 + Math.sin(y) * 6.5;
        f.w.z = NEST.z + rz * 4.5 + Math.cos(y) * 6.5;
        f.set('doze');
      }
    }
    if (t > 1.5) h.lie = 1;
    if (t > 2 && t < 13) g.clock += dt * Math.min(1.2, Math.max(0, (g.clock < 6 ? 0 : 22.4) - g.clock));
    /* he snores from the first Z on, and on through the pictures of everybody he met */ if (t < 3.4) this.snore = 0;
    else if (!this.dawn && t < over - 1.5 && (this.snore -= dt) <= 0) {
      this.snore = 4.4;
      g.bus.emit('hero.snore', { x: h.pos.x, z: h.pos.z });
    }
    this.zz -= dt;
    if (t > 3.4 && this.zz < 0 && pg.blank === 0 && !this.dawn) {
      this.zz = 1.1;
      pg.puff('sleep', this.tv.copy(h.headPos).add(new THREE.Vector3(0, 0.4, 0)), 1.8);
      if (t > 9 && f.visible) pg.puff('sleep', this.tv.set(f.w.x, f.w.y + 1.4, f.w.z), 1.6);
    }
    if (t > 2.6 && f.visible) {
      /* past the drum on its near side, and in with him */ const there = f.w.go(NEST.x + rx * 1.75 + Math.sin(y) * 1.1, NEST.z + rz * 1.75 + Math.cos(y) * 1.1, 3.2, dt, 0.25);
      f.act = !there ? 'run' : t < 8.4 ? 'yawn' : 'doze';
    }
    if (at(t, 6)) {
      this.S.done = true;
      this.s.step('asleep');
      this.s.save();
    }
    if (at(t, over)) {
      this.s.step('done');
      /* and there he is again as in the beginning, only not alone */ this.s.front.rest();
    }
    /* he sleeps for as long as he is let. Then the rest of the night goes by while the camera comes down */ if (t > over && !this.s.front.resting) {
      if (!this.dawn) this.nightfall = g.clock;
      this.dawn += dt;
      const from = this.nightfall;
      g.clock = (from + ((from > 7.5 ? 31.5 : 7.5) - from) * smooth(0, 3.2, this.dawn)) % 24;
    }
    if (this.dawn > 3.4) {
      pg.hush('sleep');
      this.fin = -1;
      this.dawn = 0;
      h.lie = 0;
      g.clock = 7.5;
      this.s.morning();
      if (f.visible) f.set('follow');
      this.s.save();
    }
  }
  /** whether a point so far above the ground is on the page, and not right at its edge */
  private inPicture(p: { x: number; z: number }, up: number) {
    const v = this.tv.set(p.x, heightAt(p.x, p.z) + up, p.z).project(this.s.g.rig.cam);
    return v.z < 1 && Math.abs(v.x) < 0.9 && Math.abs(v.y) < 0.9;
  }
  private friendMoves(dt: number, it: Intent, sp: number) {
    const f = this.friend,
      h = this.s.g.hero,
      S = this.S;
    if (f.mode === 'away' && S.pal === 'none' && this.s.S.caves.bowl === 'hatched') {
      f.w.x = BOWL.x;
      f.w.z = BOWL.z;
      f.set('nest');
      this.s.step('hatched');
    }
    this.keyT = Math.max(0, this.keyT - dt);
    if (f.mode === 'nest') {
      this.seenT = !this.s.busy && f.w.dist(h.pos.x, h.pos.z) < 6.5 ? this.seenT + dt : 0;
      /* he looks out of the egg, sees a stump, and off he goes; but not before the player can see it too, and not through him */ if (
        this.seenT > 1.4 &&
        (this.seenT > 7 || (this.inPicture(STUMP, 0.2) && this.inPicture(STUMP, TOP - 0.4))) &&
        f.dash(STUMP, h.pos)
      ) {
        S.pal = 'ally';
        this.s.step('met friend');
        this.s.save();
      }
    }
    if (f.mode === 'greet' && f.t < dt * 1.5) this.s.think(['pal', 'heart', 'me'], 5, ['pal', 'heart']);
    if (this.fin >= 0) return;
    const near = this.men
        .filter((m) => !m.aside && !m.asleep && m.mode !== 'after')
        .sort((a, b) => a.w.dist(f.w.x, f.w.z) - b.w.dist(f.w.x, f.w.z))[0],
      danger = near && near.w.dist(f.w.x, f.w.z) < 16 ? { x: near.w.x, z: near.w.z } : null;
    const dry = this.swamp.inside > 0.4 ? SHORE : h.pos;
    /* he does not swim: he waits where the water begins */ f.update(dt, {
      hero: dry,
      speed: sp,
      sneaking: it.sneak,
      danger,
      night: this.s.night() > 0.6,
      land: (x, z) => edgeAt(x, z) < -0.5 && waterAt(x, z) === -Infinity,
    });
    if (f.visible && f.mode !== 'nest') f.yield([h.spheres[0]!, h.spheres[1]!, h.spheres[2]!, h.spheres[6]!], dt);
  }
  // ---------------------------------------------------------------- bodies and things
  private pose(dt: number, p: THREE.Vector3) {
    this.men.forEach((m, i) => {
      const w = m.w,
        b = this.bodies[i]!,
        d = w.dist(p.x, p.z),
        on = d < 38;
      b.show(on && !(m.p.kind === 'girl' && this.shut && m.duck > 0.95), d < 7);
      if (on)
        b.puppet.man(
          dt,
          w.x,
          m.p.lift ? this.floor + m.p.lift - 1.35 * m.duck : w.y,
          w.z,
          w.yaw,
          m.act,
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
      U.uStove.value = this.shut ? 0 : 1;
      this.hearth.visible = near;
      this.blaze.visible = near && !this.shut;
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
    U.uPal.value.set(f.w.x, f.w.y + 0.9, f.w.z, on ? 1 : 0);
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
          !(m.p.kind === 'girl' && (this.shut || m.act !== 'stir')) &&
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
    for (const q of this.wool) {
      const m = this.men[q.man]!;
      q.p.visible = m.act === 'sleep' && m.asleep && m.w.dist(p.x, p.z) < 38;
      if (q.p.visible)
        q.p.follow(
          this.bodies[q.man]!.puppet.at(
            'head',
            this.tm.makeScale(0.62, 0.72, 0.72).setPosition(0, 0.3, 0.26),
            new THREE.Matrix4(),
          ),
        );
    }
    const S = this.S;
    if (S.hat === 'worn') {
      this.hat.visible = false;
    } else {
      const [x, z] = this.hatPos();
      this.hat.visible = S.hat !== 'stall' && Math.hypot(x - p.x, z - p.z) < 36;
      if (this.hat.visible) this.hat.place(x, heightAt(x, z) + 0.62, z, 0.5);
      else if (S.hat === 'stall' && Math.hypot(GRAN.x - p.x, GRAN.z - p.z) < 36) {
        this.hat.visible = true;
        const q = CORNER.stand;
        this.hat.place(q.x, heightAt(q.x, q.z) + 1.32, q.z, 0.35);
      }
    }
    const by = Math.hypot(POST.x - p.x, POST.z - p.z) < 36,
      drum = this.drum;
    this.totem.visible = by;
    if (by) {
      const tug = S.rope && this.s.grab?.by && this.s.grab.l.kind === 'drum',
        a = S.rope ? (tug ? 0.03 * Math.sin(this.s.g.time * 40) : 0) : LEAN;
      this.totem.follow(
        this.tm
          .makeRotationAxis(new THREE.Vector3(Math.cos(LEANS), 0, -Math.sin(LEANS)), a)
          .multiply(new THREE.Matrix4().makeRotationY(0.12))
          .setPosition(POST.x, heightAt(POST.x, POST.z) - 0.05, POST.z),
      );
    }
    /* the loop: round the totem, or, once it is off, on its cord under the drum */ const held = drum.at === 'mouth',
      tied = by && drum.at === 'place';
    this.loop.visible = this.ropeProp.visible = tied || held;
    if (tied) {
      const s = 0.5 + (TOP - 0.45) * smooth(0.05, 1, this.raised),
        o = this.onTotem(s),
        tilt = S.rope ? 0 : LEAN * (1 - 0.6 * this.raised);
      this.loop.follow(
        this.tm.makeRotationAxis(new THREE.Vector3(Math.cos(LEANS), 0, -Math.sin(LEANS)), tilt).setPosition(o.x, o.y, o.z),
      );
      const from = V(drum.p.x, drum.p.y + 0.5, drum.p.z),
        to = o.clone();
      from.lerp(to, 0.42 / Math.max(0.5, from.distanceTo(to)));
      to.lerp(from, 0.4 / Math.max(0.5, from.distanceTo(to)));
      this.cord(from, to, 0.28 * (1 - smooth(0, 0.3, this.raised)));
    } else if (held) {
      const m = this.tv.setFromMatrixPosition(this.s.g.hero.mouth),
        o = V(m.x + 0.06 * Math.sin(this.s.g.time * 3), m.y - 1.5, m.z);
      this.cord(V(m.x, m.y - 0.6, m.z), o, 0);
      this.loop.place(o.x, o.y - 0.42, o.z, this.s.g.hero.yaw, 1.5, 0.95);
    }
    this.s.brow = S.hat === 'worn' ? 0.35 : 0;
  }
  /** the cord, from here to there, hanging through by so much */
  private cord(a: THREE.Vector3, b: THREE.Vector3, sag: number) {
    const d = b.clone().sub(a),
      x = new THREE.Vector3().crossVectors(UP, d);
    if (x.lengthSq() < 1e-4) x.set(1, 0, 0);
    x.normalize();
    const y = new THREE.Vector3().crossVectors(d, x).normalize();
    this.ropeProp.follow(new THREE.Matrix4().makeBasis(x, y.multiplyScalar(Math.max(0.01, sag)), d).setPosition(a));
  }
  lamps(put: PutLamp, n: number) {
    const guard = this.guard;
    put(0, FIRE.x, heightAt(FIRE.x, FIRE.z) + 0.5, FIRE.z, 7.4, n);
    put(1, guard.w.x, guard.w.y + 1, guard.w.z, 3.6, guard.asleep ? 0 : n);
    put(2, CORNER.fire.x, heightAt(GRAN.x, GRAN.z) + 0.9, CORNER.fire.z + 0.3, 5.2, n);
    PITS.forEach((q, i) => put(3 + i, q.x, heightAt(q.x, q.z) + 0.4, q.z, 4.4, n));
    put(5, STOVE.x, this.floor + 1.8, STOVE.z, 2.6, this.shut ? 0 : n);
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
      if (m.gate && d < 11 && !this.s.busy && m.mode !== 'after') {
        /* what he does not let in, and what he cannot resist */ if (this.aside) return;
        else if (m.mode === 'charmed' && (!S.frog || g.time % 9 < 3))
          pg.bubble(id + 'f', top, [S.frog ? 'frog' : this.s.night() > 0.5 ? 'glowcap' : 'boom', 'heart'], dt, true, 44);
        else if (m.mode === 'routine' && this.s.hints && g.time % 7 < 2.6) pg.bubble(id + 'no', top, ['nome'], dt, false, 52);
        /* he longs for music. That it was a friend he had been missing, he finds out when he has one */ else if (m.mode === 'routine')
          pg.bubble(id + 'fr', top, this.s.pick(['note', 'heart'], ['frog', 'heart']), dt, true, 46);
      }
      if (m.mode === 'after' && d < 30 && m.t > 0.4) pg.mark(id, top, m.trail!.length > 1 ? 'bang' : 'ask', dt, 1, 46);
      if (d > 32 || granny || m.mode === 'after') return;
      if (m.signal !== 'calm') drawSignal(pg, id, top, m, dt);
      else if (m.mode === 'puzzled') pg.mark(id, top, 'ask', dt, 1, 50);
      else if (m.mode === 'puff') pg.mark(id, top, 'sweat', dt, 1, 46);
      else if (m.mode === 'charmed' && m.gate) return;
      else if (m.mode === 'charmed')
        pg.bubble(id + 'glow', top, this.gateSong(m) ? ['frog', 'heart', 'heart'] : ['glowcap', 'heart'], dt, true, 44);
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
      this.men.some((m) => !m.aside && m.p.kind !== 'kid' && !m.asleep && m.w.dist(h.pos.x, h.pos.z) < 11);
    if (this.speaking)
      pg.bubble(
        'slip' + this.slipWhy,
        above,
        this.s.pick([this.slipWhy!, 'bang'], ['hat', this.slipWhy!, 'bang']),
        dt,
        false,
        44,
      );
    else if (this.watch && !this.s.thought) {
      const e = this.s.senses.exposed(h, Math.hypot(h.vel.x, h.vel.z)),
        hidden = e.body < 0.05 && e.head < 0.05;
      if (S.hat === 'worn' && !hidden)
        if (this.s.hints) pg.bubble('disguised', above, ['hat', 'tick'], dt, false, 38);
        else pg.mark('eye', above, 'man', dt, 1, 40);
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
    const st = V(GRAN.x + 0.7, heightAt(GRAN.x, GRAN.z) + 1.75, GRAN.z - 0.7),
      sd = Math.hypot(h.pos.x - GRAN.x, h.pos.z - GRAN.z);
    if (sd < 8.5 && !busy && !this.work) {
      /* one thing at a time: first the sign */ const other = FOOD.filter((k) => k !== 'bread'),
        any = other[Math.floor(g.time * 1.4) % other.length]! as Icon;
      if (S.hat === 'stall')
        pg.bubble(
          'granny',
          st,
          [
            ...Array.from({ length: PRICE }, (_, i): Icon => (i < this.anyGiven ? 'tick' : any)),
            ...this.s.pick([], ['arrow', 'hat'] as Icon[]),
          ],
          dt,
          false,
          52,
        );
      else if (S.hat === 'rug') pg.bubble('granny2', st, this.s.pick(['hat', 'heart'], ['hat', 'arrow', 'me']), dt, false, 56);
      /* what it is good for, and who is waiting for that */ else if (this.s.hints && !this.s.S.caves.fed)
        pg.bubble('granny3', st, ['hat', 'arrow', 'bread', 'arrow', 'print'], dt, false, 52);
    }
    const f = this.friend,
      ft = V(f.w.x, f.w.y + 2.1, f.w.z),
      fd = f.w.dist(h.pos.x, h.pos.z);
    if (f.visible && fd < 16 && !busy && f.mode === 'greet') pg.mark('palm', ft, 'heart', dt, 1, 50);
    // the girl at the window has baked, and it has come out well
    {
      const girl = this.men.find((m) => m.p.kind === 'girl')!,
        gd = girl.w.dist(h.pos.x, h.pos.z),
        top = V(girl.w.x, this.floor + 3.8, girl.w.z);
      if (gd < 12 && !busy && !this.shut) {
        if (girl.act === 'stir' || girl.act === 'sniff')
          pg.bubble('girl', top, ['bread', this.s.thing('loaf').at === 'place' ? 'heart' : 'ask'], dt, true, 48);
        else if (girl.duck > 0.02 || girl.act === 'alarm') pg.mark('girl!', top, 'bang', dt, 1, 54);
        else if (girl.act === 'scratch') pg.mark('girl?', top, 'ask', dt, 1, 54);
      }
    }
    // where to, at the margin, when it is out of the picture
    if (!busy && !this.s.chased) {
      const w = this.where();
      if (w) pg.point(V(w[0].x, h.pos.y, w[0].z), w[1], h.pos);
    }
  }
  private offTrail = false;
  /** There is one way in, and the pointer knows it: from the west round by the clearing. */
  private toGate(i: Icon): [{ x: number; z: number }, Icon] | null {
    const p = this.s.g.hero.pos,
      front = { x: GATE.x + 2.6, z: GATE.z + 4.4 };
    /* from the road to the cave there is only the trail back to the nest. Once he has come out of it, it is behind him, although he still walks close beside it */ const back = homeward(p, GATE);
    if (!back) this.offTrail = true;
    else if (p.z < -26 && p.x > -4) this.offTrail = false;
    if (back && !this.offTrail) return [back, i];
    if (p.x < WESTWARD.x) return [WESTWARD.by, i];
    return Math.hypot(p.x - front.x, p.z - front.z) > 5 ? [front, i] : [GATE, i];
  }
  /** The next thing in the chain, and where it is. One at a time, and only what he has been shown. */
  private where(): [{ x: number; z: number }, Icon] | null {
    const S = this.S,
      den = this.s.S.caves,
      c = this.s.carry,
      p = this.s.g.hero.pos,
      north = upNorth(p),
      /* along the way, not straight through the rocks */ up = (
        q: { x: number; z: number },
        i: Icon,
      ): [{ x: number; z: number }, Icon] => [lead(p, q) ?? q, i];
    if (c?.kind === 'drum') return [NEST, 'nest'];
    if (S.done) return null;
    if (this.inCamp && c && !S.empty) return [GATE, c.kind === 'bread' ? 'print' : 'nest'];
    if (S.pal === 'ally') {
      return this.friend.visible && this.friend.mode !== 'chased'
        ? north || this.inCamp
          ? up(DRUM, 'drum')
          : this.toGate('drum')
        : null;
    }
    if (c && this.pays(c.kind)) return [RUG, 'hat'];
    if (c?.kind === 'stone') return den.told ? up(BOWL, 'volcano') : null;
    if (den.bowl !== 'none') return den.bowl === 'hatched' || !north ? up(BOWL, 'stone') : null;
    if (c?.kind === 'bread') return up(MOUTH, 'print');
    /* as far as where he sees the mouth */ if (den.fed && !den.told) return p.z < MOUTH.z + 9 && north ? null : up(MOUTH, 'print');
    if (den.told) {
      /* in the swamp: the next one that is missing, or home with those behind him */ if (
        this.swamp.inside > 0.5 &&
        !this.loose
      ) {
        const s = this.s.S.swamp,
          near = TRAPS.filter((_, i) => s.pups[i] === 0).sort(
            (a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
          )[0];
        return s.asked && near ? [near, 'trap'] : [CROC, 'croc'];
      }
      const l = this.s.thing('stone');
      return this.loose ? up(l.p, 'stone') : up({ x: CROC.x, z: CROC.z + 3 }, 'croc');
    }
    if (c?.kind === 'frog' && S.turned) return this.far < 12 ? null : [GATE, 'man'];
    if (c || north) return null;
    /* turned away: she is the one to see */ if (S.hat === 'stall' && S.turned && this.swamp.inside < 0.5) return [RUG, 'hat'];
    if (S.hat === 'rug') return [RUG, 'hat'];
    if (S.hat === 'ground') return [{ x: S.hatAt[0], z: S.hatAt[1] }, 'hat'];
    if (S.hat === 'worn' && this.swamp.inside < 0.5) {
      const l = this.s.thing('loaf');
      /* at night there is none, and nowhere to go */ if (this.hides(l)) return null;
      if (this.inCamp) return [l.p, 'bread'];
      if (S.turned && !S.frog && this.bar.x > -400) return [this.s.thing('frog3').p, 'frog'];
      return this.toGate('bread');
    }
    return null;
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
      if (!this.s.teaches('hat')) return true;
      pg.hint('hat', V(x, heightAt(x, z) + 1.4, z), [MOUTH_KEY], dt, 0, 0, true);
      return true;
    }
    /* the way is free: now */ if (
      this.s.hints &&
      this.bar.x < -400 &&
      S.hat !== 'stall' &&
      !S.empty &&
      !this.inCamp &&
      !c &&
      this.far < 24 &&
      !this.s.chased
    )
      pg.hint(
        'gate',
        V(GATE.x, heightAt(GATE.x, GATE.z) + 0.9, GATE.z),
        ['arrow', S.pal === 'ally' ? 'drum' : 'bread'],
        dt,
        0,
        0,
        true,
      );
    if (!this.s.knows('sneak') && this.s.knows('act') && this.watch && !this.s.chased)
      /* below his feet, not across them */ pg.hint('sneak', mid, ['upright', 'keyC', 'sneak'], dt, 122);
    if (this.s.grab?.by && !S.rope && this.s.grab.l.kind === 'drum')
      pg.hint(
        'lift',
        V(DRUM.x, heightAt(DRUM.x, DRUM.z) + 2.6, DRUM.z),
        [g.input.touch ? 'hand' : 'mouse', 'up'],
        dt,
        0,
        0,
        true,
      );
    if (this.s.S.caves.bowl === 'egg' && !this.s.carry && Math.hypot(h.pos.x - BOWL.x, h.pos.z - BOWL.z) < 4.4)
      pg.hint('brood', V(BOWL.x, heightAt(BOWL.x, BOWL.z) + 1.5, BOWL.z), [MOUTH_KEY, 'clock'], dt, 0, 0, true);
    if (this.s.chased && !this.s.knows('run')) pg.hint('run', mid, ['keyShift'], dt, 74, 0, true);
    /* he has just shown what his head is for: that is the moment for the key */ if (this.keyT > 0) {
      if (f.mode !== 'charge' && !this.s.carry && fd < 8 && this.bonkTarget())
        pg.hint('bonk', ft.clone().add(V(0, 0.1, 0)), [MOUTH_KEY, 'bonk'], dt, 0, 0, true);
    } else if (f.ready && S.pal === 'ally' && !this.s.carry && !this.s.grab && fd < 8 && !l && !this.hatNear()) {
      const t = this.bonkTarget();
      if (t && this.s.teaches(this.target(t)) && (!this.s.knows('bonk') || this.target(t) !== 'bonk')) {
        pg.hint('bonk', ft.clone().add(V(0, 0.1, 0)), [MOUTH_KEY, 'bonk'], dt);
        if (this.s.hints) pg.mark('bonkat', V(t.x, heightAt(t.x, t.z) + 2, t.z), 'down', dt, 1, 44);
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
      pg.hint('nap', mid, [MOUTH_KEY, this.drum.at === 'place' && !this.still ? 'clock' : 'sleep'], dt, 70);
    return false;
  }
  plate() {
    const pg = this.s.page;
    if (this.nap > 0.9 && this.drum.at === 'place' && !this.lull) pg.wait(this.s.g.clock, this.beat);
    else if (this.nap > 2 && this.nap < 4.2 && !this.brood) pg.plate(['moon', 'sleep']);
    this.trip.plate();
    const k = Math.floor((this.fin - 15) / 2.4);
    if (this.fin > 15 && k < CREDITS.length) pg.plate(CREDITS[k]!);
  }
  mute() {
    this.intro = this.nap = this.fin = -1;
    this.dawn = 0;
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
    this.swamp.moved = null;
    this.guard.moved = false;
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
