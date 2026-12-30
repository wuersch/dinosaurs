import { readFound, row, type Secret } from './secrets';
import * as THREE from 'three';
import type { Game } from '../main';
import type { Hero } from '../hero/hero';
import type { Intent } from '../core/input';
import { flag, num, type Part } from '../core/read';
import { DUSK, isNight } from '../core/clock';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/rng';
import { U } from '../render/glsl';
import { MOUTH_KEY, type Icon } from '../ui/icons';
import { depthAt, heightAt } from '../world/terrain';
import { RUSHES } from '../world/bog';
import { BONES, BROODED, EGG, GALLERY, GATE, PADS, PERCH_TOP, CROC, TRAPS, TURTLE, marshMask } from '../world/marsh';
import type { Body, Cast } from './cast';
import type { Person } from './layout';
import { Prop } from './props';
import type { Loot } from './loot';
import type { PutLamp, Region } from './region';
import type { Session } from './session';
import { ThrownOut } from './thrownout';
import { Watcher, drawSignal, fanStrength, type Signal } from './watch';
import { EMBERS, SWAMP } from '../world/lines';
/** Every number that decides how the swamp plays. */
export const BOG = {
  breath: 11,
  /** seconds of air that fill him up again */ gulp: 5,
  /** from how far he makes out bubbles, how long he waits over them, and how fast he then throws */ hears: 6.5,
  lurk: 13,
  quick: 0.65,
  gasp: 1.5,
  sight: 13,
  notice: 0.75,
  /** seconds he needs before he believes his eyes again */ rest: 7,
  forget: 0.12,
  curious: 0.34,
  pole: 1.0,
  chase: 1.9,
  reach: 7.5,
  aim: 1.4,
  /** how long he must have had him in view before he takes aim */ sure: 0.5,
  flight: 0.5,
  net: 1.55,
  tries: 3,
  still: 2.4,
  heronBears: 1.45,
};
/** The net over his head, m from the top of it (y up, z ahead): its hem at a point of his neck (`Hero.nape`), its end, how wide, and how wide from side to side. With the wig there is hair and a beard below him to take in: with his head up it comes down over them, with his head low, when the neck lies behind him, from before his nose. Fitted to his head and the wig, so that no rope runs through either. */
type Bag = [neck: number, hemY: number, hemZ: number, endY: number, endZ: number, wide: number, across: number];
const BARE: Bag = [3.54, 0.13, 0.06, -0.33, 0.8, 0.56, 0.54],
  HAIR: Bag = [3.08, -0.81, 0.12, 0.98, 0.18, 0.86, 0.89],
  HAIR_LOW: Bag = [3.01, -0.01, -0.24, -0.18, 0.67, 1.24, 0.98];
/** What is worth remembering between visits. pups: 0 in its trap, 1 swimming behind him, 2 home */
export interface SwampState {
  entered: boolean;
  pups: number[];
  asked: boolean;
  found: Secret<'swamp'>[];
  nets: number;
  dunks: number;
}
export const SWAMP_PART: Part<SwampState> = {
  fresh: () => ({
    entered: false,
    pups: [0, 0, 0],
    asked: false,
    found: [],
    nets: 0,
    dunks: 0,
  }),
  read(s) {
    const pups = Array.isArray(s.pups) ? s.pups : [];
    return {
      entered: flag(s.entered, false),
      pups: TRAPS.map((_, i) => (pups[i] === 1 || pups[i] === 2 ? pups[i] : 0)),
      asked: flag(s.asked, false),
      found: readFound('swamp', s.found),
      nets: num(s.nets, 0),
      dunks: num(s.dunks, 0),
    };
  },
};
/** What the swamp needs from the rest of the game. */
const MAN: Person = {
  id: 'fisher',
  kind: 'fisher',
  size: 1.2,
  hair: 'HairSides',
  beard: 'BeardLong',
  hairC: [0.62, 0.58, 0.5],
  hideC: [0.3, 0.45, 0.5],
  day: [],
  night: [],
};
type Mood =
  'pole' | 'fish' | 'curious' | 'alarm' | 'hunt' | 'lurk' | 'aim' | 'throw' | 'haul' | 'search' | 'shrug' | 'dunked' | 'wet';
/** dry places he is thrown back to, whichever is nearest */
const BACK = [
  { x: GATE.x + 0.4, z: GATE.z + 0.6 },
  { x: SWAMP.x - 1.5, z: SWAMP.z + 15.4 },
  { x: CROC.x + 3.6, z: CROC.z - 0.2 },
];
/** notes in the frogs' song */
const SONG = 5;
const ROUND_STOPS = [1, 3, 4, 6]; // legs after which he drops his line for a while
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** The man on the raft. He is after the monster. He has drawn it. */
class Fisher extends Watcher {
  x: number;
  z: number;
  yaw = 0;
  /** where he looks, apart from the raft */ look = 0;
  speed = 0;
  mood: Mood = 'pole';
  t = 0;
  leg = 0;
  tries = 0;
  roll = 0;
  head = 0;
  readonly goal = V();
  act = 'sweep';
  private bob = 0;
  private rest = 0;
  private had = 0;
  private home0 = { x: 0, z: 0 };
  constructor(
    private round: { x: number; z: number }[],
    private bus: Game['bus'],
  ) {
    super();
    this.x = round[0]!.x;
    this.z = round[0]!.z;
    this.look = this.yaw = 1;
    this.home0 = { x: this.x, z: this.z };
  }
  reset() {
    Object.assign(this, {
      ...this.home0,
      yaw: 1,
      look: 1,
      speed: 0,
      t: 0,
      sus: 0,
      leg: 0,
      tries: 0,
      unseen: 9,
      roll: 0,
      bob: 0,
      rest: 0,
      mood: 'pole',
    });
  }
  calm(s: number) {
    this.rest = s;
  }
  shove(x: number, z: number) {
    if (depthAt(this.x + x * 3, this.z + z * 3) > 0.7) {
      this.x += x;
      this.z += z;
    }
  }
  set(m: Mood) {
    this.mood = m;
    this.t = 0;
    this.bus.emit('fisher.mood', { mode: m });
  }
  get y() {
    return SWAMP.level + 0.04 + 0.03 * Math.sin(this.bob * 1.4);
  }
  get signal(): Signal {
    if (this.mood === 'alarm' || this.mood === 'hunt') return this.mood;
    return this.mood === 'curious' || this.mood === 'search' ? 'doubt' : this.mood === 'shrug' ? 'giveup' : 'calm';
  }
  get blind() {
    return this.mood === 'dunked' || this.mood === 'wet';
  }
  get hunting() {
    return ['alarm', 'hunt', 'lurk', 'aim', 'throw', 'haul'].includes(this.mood);
  }
  /** seconds from raising the net to throwing it */ windup = BOG.aim;
  private quiet = 0;
  /** a light on the shore: he sails there and has eyes for nothing else */ lured: {
    x: number;
    z: number;
  } | null = null;
  /** he has missed once: the next net has stones in its hem and sinks. Ducking is not enough, the ring has to be left */ get heavy() {
    return this.tries > 0;
  }
  dist(x: number, z: number) {
    return Math.hypot(this.x - x, this.z - z);
  }
  private face(x: number, z: number, dt: number, rate = 5) {
    this.look = wrapAngle(this.look + wrapAngle(Math.atan2(x - this.x, z - this.z) - this.look) * (1 - Math.exp(-rate * dt)));
  }
  /** The raft goes where the water is deep enough. True on arrival, or when there is no getting nearer. */
  private sail(x: number, z: number, v: number, near: number, dt: number) {
    const d = this.dist(x, z),
      a = Math.atan2(x - this.x, z - this.z);
    this.speed = damp(this.speed, d < near ? 0 : v, 1.6, dt);
    this.yaw = wrapAngle(this.yaw + wrapAngle(a - this.yaw) * (1 - Math.exp(-1.4 * dt)));
    if (d < near) return true;
    const nx = this.x + Math.sin(a) * this.speed * dt,
      nz = this.z + Math.cos(a) * this.speed * dt;
    if (depthAt(nx + Math.sin(a) * 1.1, nz + Math.cos(a) * 1.1) < 0.7) {
      this.speed = 0;
      return true;
    }
    this.x = nx;
    this.z = nz;
    return false;
  }
  update(
    dt: number,
    prey: { x: number; z: number; vx: number; vz: number },
    seen: number,
    safe: boolean,
    /** he is under water: his bubbles */ bubbles: boolean,
  ) {
    if (this.lured && !this.hunting && !this.blind && this.mood !== 'shrug') {
      this.sus = 0;
      this.unseen = 9;
      this.act = 'peer';
      this.head = 0;
      this.bob += dt;
      if (this.mood !== 'pole') this.set('pole');
      this.sail(this.lured.x, this.lured.z, BOG.pole * 1.3, 2.2, dt);
      this.face(this.lured.x, this.lured.z, dt, 4);
      return;
    }
    const near = bubbles && !this.blind && this.dist(prey.x, prey.z) < BOG.hears;
    this.quiet = near ? 0 : this.quiet + dt;
    if (near && (this.hunting || this.mood === 'curious')) this.noted(prey);
    this.t += dt;
    this.bob += dt;
    this.unseen = seen > 0.04 ? 0 : this.unseen + dt;
    this.had = seen > 0.04 ? this.had + dt : 0;
    if (!this.blind) {
      if (seen > 0.04) this.noted(prey);
      if (!this.hunting) {
        this.rest = Math.max(0, this.rest - dt);
        const resting = this.rest > 0; // he does not believe his eyes for a while
        this.weigh(!resting && seen > 0.02 ? seen * BOG.notice : 0, BOG.forget, resting ? -1 : 1.5, dt);
        if (this.sus >= 1 && !safe) {
          this.tries = 0;
          this.set('alarm');
        } else if (this.sus > BOG.curious && (this.mood === 'pole' || this.mood === 'fish')) this.set('curious');
      }
    }
    const t = this.t; // read only now: a mood that has just begun starts at nought
    this.roll = damp(this.roll, this.mood === 'dunked' && t < 3.6 ? Math.PI : 0, 7, dt);
    this.head = 0;
    switch (this.mood) {
      case 'pole': {
        this.act = 'sweep';
        const p = this.round[this.leg]!;
        this.face(p.x, p.z, dt, 2.5);
        this.head = 0.5 * Math.sin(t * 0.9);
        if (this.sail(p.x, p.z, BOG.pole, 0.5, dt)) {
          const stop = ROUND_STOPS.includes(this.leg);
          this.leg = (this.leg + 1) % this.round.length;
          if (stop) this.set('fish');
        }
        return;
      }
      case 'fish':
        this.act = 'stand';
        this.sail(this.x, this.z, 0, 1, dt);
        this.head = 0.9 * Math.sin(t * 0.7);
        if (t > 7) this.set('pole');
        return;
      case 'curious':
        this.act = 'peer';
        this.sail(this.last.x, this.last.z, 0.8, 4.5, dt);
        this.face(this.last.x, this.last.z, dt, 3);
        if (this.unseen > 2.6 && this.quiet > 2.6) this.set('pole');
        return;
      case 'alarm':
        this.act = 'alarm';
        this.sail(this.x, this.z, 0, 1, dt);
        this.face(prey.x, prey.z, dt, 10);
        if (t > 1.0) this.set('hunt');
        return;
      case 'hunt':
        this.act = 'sweep';
        this.face(this.last.x, this.last.z, dt, 6);
        if (safe) return this.set('shrug');
        if (this.had > BOG.sure && t > 0.5 && this.dist(prey.x, prey.z) < BOG.reach) {
          this.windup = BOG.aim;
          this.set('aim');
          return;
        }
        if (near && t > 0.5 && this.dist(prey.x, prey.z) < 4) {
          this.set('lurk');
          return;
        }
        if ((this.sail(this.last.x, this.last.z, BOG.chase, 3.2, dt) && this.unseen > 0.8) || t > 10) this.set('search');
        return;
      // over the bubbles, net up. Whoever comes up in front of him has little time; whoever swims off, or comes up among the rushes, has him looking at empty water
      case 'lurk':
        this.act = 'wind';
        this.face(this.last.x, this.last.z, dt, 7);
        this.sail(this.last.x, this.last.z, 0.9, 2.5, dt);
        if (safe) return this.set('shrug');
        if (this.had > 0.1 && this.dist(prey.x, prey.z) < BOG.reach) {
          this.windup = BOG.quick;
          this.set('aim');
        } else if ((this.quiet > 1.6 && this.unseen > 1.6) || t > BOG.lurk) this.set('search');
        return;
      case 'aim':
        this.act = 'wind';
        this.sail(this.x, this.z, 0, 1, dt);
        if (t < this.windup * 0.75 && this.unseen < 0.5)
          this.goal.set(prey.x + prey.vx * 0.35, SWAMP.level, prey.z + prey.vz * 0.35);
        this.face(this.goal.x, this.goal.z, dt, 8);
        if (t > this.windup) this.set('throw');
        return;
      case 'throw':
        this.act = 'cast';
        this.sail(this.x, this.z, 0, 1, dt);
        return; // the net decides what comes next
      case 'haul':
        this.act = 'tug';
        this.sail(this.x, this.z, 0, 1, dt);
        if (t > 2.3) {
          this.tries++;
          if (safe) this.set('shrug');
          else this.set(this.tries >= BOG.tries ? 'search' : near || this.unseen < 0.6 ? 'lurk' : 'search');
        }
        return;
      case 'search':
        this.act = 'peer';
        this.sail(this.last.x, this.last.z, 0.8, 1.6, dt);
        this.look = wrapAngle(this.look + 0.9 * Math.sin(t * 1.2) * dt);
        this.head = 0.8 * Math.sin(t * 1.7);
        this.sus = Math.min(this.sus, 0.8);
        if (this.unseen < 0.05 && seen > 0.25 && !safe) {
          this.sus = 1;
          this.set('alarm');
        } else if (t > 6.5) this.set('shrug');
        return;
      case 'shrug':
        this.act = 'shrug';
        this.sus = Math.min(this.sus, 0.1);
        this.rest = Math.max(this.rest, BOG.rest);
        if (t > 2) this.set('pole');
        return;
      case 'dunked':
        this.act = 'play';
        this.sus = 0;
        if (t > 4.4) this.set('wet');
        return;
      case 'wet':
        this.act = 'puff';
        this.sus = 0;
        if (t > 15) this.set('pole');
        return;
    }
  }
}
/** Deep water hides everything but the neck. Whoever lives here is in this file; what stands here is in world/bog.ts, where it is in world/marsh.ts. */
export class Swamp implements Region {
  readonly name = 'swamp';
  readonly man: Fisher;
  private body!: Body;
  private croc!: Body;
  private bird!: Body;
  private old!: Body;
  private raft!: Prop;
  private hat!: Prop;
  private pole!: Prop;
  private net!: Prop;
  private sack!: Prop;
  private floats: Prop[] = [];
  private traps: Prop[] = [];
  private pups: {
    p: Prop;
    tail: Prop;
    x: number;
    z: number;
    y: number;
    yaw: number;
    ph: number;
  }[] = [];
  private choir: Prop[] = [];
  private wisps: Prop[] = [];
  get crowned() {
    return this.heron.mode === 'sit';
  }
  private glance = 0;
  /** the fisherman is near and takes him for a post */ private get fooled() {
    const f = this.man,
      p = this.s.g.hero.pos;
    return this.crowned && !this.out.on && (f.mood === 'pole' || f.mood === 'fish') && f.dist(p.x, p.z) < 13;
  }
  /** 0..1, how much of him is in the swamp */ inside = 0;
  under = false;
  breath = 1;
  private gasp = 0;
  private lens = 0;
  private stillT = 0;
  /** on the move with the heron on his head */ private bore = 0;
  private bubbleT = 0;
  private callT = 9;
  private sing = 0;
  private singT = -1;
  private joy = 0;
  private bite: { i: number; t: number } | null = null;
  /** pulled out, looked at, thrown back */ private out: ThrownOut;
  /** seconds since the last child came home: the egg rolls out */ private eggT = 0;
  /** one after the other: until the next may be handed over */ private handT = 0;
  private cheer = 0;
  private heron: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    mode: 'perch' | 'come' | 'sit' | 'go';
    t: number;
  } = {
    ...PERCH_TOP,
    yaw: 1,
    mode: 'perch',
    t: 0,
  };
  private tune = { zone: 0, n: 0, t: 0, hop: 0, k: 0 };
  private gift = 0;
  private choirOn = false;
  private stare = 0;
  private won = 0;
  private oldUp = 0;
  private bonesT = 0;
  private galT = 0;
  private won4 = 0;
  private wasUnder = 9;
  private m4 = new THREE.Matrix4();
  private exposed = { body: 0, head: 0 };
  private frogT = 0;
  /** he is far away and everything here is hidden. Not so at the start: until it is hidden once, it all stands at 0, 0, in his nest */ private dry = false;
  counts = {
    heavy: 0,
    nets: 0,
    dodged: 0,
    netted: 0,
    dunks: 0,
    pups: 0,
    secrets: 0,
    gasps: 0,
    landings: 0,
  };
  constructor(
    private s: Session,
    round: { x: number; z: number }[],
  ) {
    this.man = new Fisher(round, s.g.bus);
    const put = () => {
        const p = s.g.hero.pos,
          far = (q: { x: number; z: number }) => Math.hypot(q.x - p.x, q.z - p.z),
          b = BACK.reduce((a, q) => (far(q) < far(a) ? q : a));
        s.loseMouthful();
        this.man.set('shrug');
        this.man.sus = 0;
        this.pups.forEach((q, i) => {
          if (s.S.swamp.pups[i] !== 1) return;
          q.x = b.x + 3 + i;
          q.z = b.z + 1;
        });
        return { ...b, yaw: -1.0 };
      },
      up = () => {
        this.breath = 1;
        s.save();
      };
    /* he is no fish */ const plate = {
      icons: ['net', 'me', 'arrow', 'nofish'] as Icon[],
      from: 1.7,
      to: 2.9,
    };
    this.out = new ThrownOut(s.g, s.page, { blank: [1.2, 3.0], put: 2.2, up: 3.6, plate }, put, up);
  }
  load(cast: Cast) {
    const p = this.s.g.pipe,
      one = (k: ConstructorParameters<typeof Prop>[1]) => new Prop(p, k);
    this.body = cast.person(MAN, p, 21);
    this.croc = cast.croc(p);
    this.bird = cast.heron(p);
    this.old = cast.turtle(p);
    this.raft = one('raft');
    this.hat = one('strawhat');
    this.pole = one('pole');
    this.net = one('net');
    this.sack = one('sack');
    TRAPS.forEach((q, i) => {
      this.floats.push(one('float'));
      this.traps.push(one('trap'));
      this.pups.push({
        p: one('pup'),
        tail: one('puptail'),
        x: q.x,
        z: q.z,
        y: 0,
        yaw: i * 2,
        ph: i * 2.1,
      });
    });
    for (const _ of PADS) this.choir.push(one('frog'));
    for (let i = 0; i < 7; i++) {
      const w = one('wisp');
      w.shadow = false;
      this.wisps.push(w);
    }
  }
  /** after loading a save: everybody where the state says */
  settle() {
    const S = this.s.S.swamp,
      h = this.s.g.hero.pos;
    this.eggT = this.all ? 9 : 0;
    this.pups.forEach((t, i) => {
      if (S.pups[i] === 1) {
        t.x = h.x - 1 - i;
        t.z = h.z + 1;
      }
      if (S.pups[i] === 2) {
        t.x = CROC.x - 1.5 + i * 1.5;
        t.z = CROC.z + 4.4;
      }
    });
  }
  get busy() {
    return this.out.on;
  }
  get midway() {
    return this.out.on;
  }
  get room() {
    return 3.5 * this.inside;
  }
  /** nothing else going on that he should attend to */ private get quiet() {
    return !this.s.chased && !this.s.busy && !this.s.gray;
  }
  /** seconds into her pushing the egg towards him; from 2.8 on it lies still */ private pushT = 9;
  /** how far her paw and the egg are out, 0..1: the paw first, and the egg rocks back by itself */ private get push() {
    const t = this.pushT;
    return {
      paw: smooth(0, 0.45, t) * (1 - smooth(1.0, 1.7, t)),
      egg: smooth(0.2, 0.75, t) * (1 - smooth(1.2, 2.2, t)) - 0.12 * Math.sin((t - 2.2) * 10) * smooth(2.1, 2.2, t) * (1 - smooth(2.2, 2.8, t)),
    };
  }
  /** Nobody has to be told what to do with it: now and then she pushes it towards him, until his mouth is there (user, 2026-12-30) */
  private nudge(dt: number) {
    const h = this.s.g.hero,
      l = this.s.thing('stone').p;
    this.pushT += dt;
    if (
      this.pushT > 5.5 &&
      this.eggT > 3.5 &&
      this.eggFree &&
      this.eggHere &&
      Math.hypot(h.pos.x - CROC.x, h.pos.z - CROC.z) < 14 &&
      Math.hypot(h.headPos.x - l.x, h.headPos.z - l.z) > 1.8
    )
      this.pushT = 0;
  }
  /** the egg is still with the croc mother */ private get eggHere() {
    return this.s.thing('stone').at === 'place';
  }
  /** he has seen on the wall where it wants to go */ private get known() {
    return this.s.S.caves.told;
  }
  guards(l: Loot) {
    return l.kind === 'stone' && l.at === 'place' && !this.eggFree;
  }
  /** a fish put down within his reach is taken */ private fishNear(x: number, z: number) {
    const l = this.s.loot.find(
      (q) => q.kind === 'fish' && q.at === 'ground' && q.spot.id === 'fish' && Math.hypot(q.p.x - x, q.p.z - z) < 4.2,
    );
    l?.vanish();
    return !!l;
  }
  private dropFish(x: number, z: number) {
    const l = this.s.thing('fish2');
    if (l.at !== 'gone') return;
    l.at = 'ground';
    l.p.set(x, 1.4, z);
    l.fall = 0;
  }
  private get all() {
    return this.s.S.swamp.pups.every((t) => t === 2);
  }
  /** she has given it up: it lies in front of her */ get eggFree() {
    return this.all && this.eggT > 2;
  }
  /** Where the egg is while it is hers: peeping out from under her, then rolling to him. Returns how far it has turned. */
  private layEgg(p: THREE.Vector3) {
    const k = smooth(0.8, 2, this.eggT),
      { x, z } = BROODED;
    const out = this.push.egg;
    p.set(x + (EGG.x - x) * k - 0.7 * out, 0, z + (EGG.z - z) * k + 0.4 * out);
    p.y = Math.max(heightAt(p.x, p.z), SWAMP.level - 0.16) + 0.26 + 0.12 * Math.abs(Math.sin(k * 9)) * (1 - k);
    return k * 7 + 1.6 * out;
  }
  get watched() {
    return this.inside > 0.5 && !this.man.blind && this.man.dist(this.s.g.hero.pos.x, this.s.g.hero.pos.z) < 17;
  }
  private find(id: Secret<'swamp'>) {
    if (!this.s.secret(this.s.S.swamp.found, id)) return;
    this.counts.secrets++;
    this.won4 = 6;
  }
  // ---------------------------------------------------------------- his hands on the keys
  steer(it: Intent, dt: number): Intent {
    if (this.out.on)
      return {
        ...it,
        moveX: 0,
        moveY: 0,
        run: false,
        sneak: false,
        neckX: 0,
        neckY: 0,
      };
    if (this.gasp > 0) {
      this.gasp -= dt;
      return { ...it, neckY: 0.55 };
    }
    if (this.bite) return { ...it, moveX: 0, moveY: 0, neckY: -1 };
    return it;
  }
  /** The mouth, under water. True when it had something to do here. What he holds is no hindrance: down there he could not put it anywhere. */
  press() {
    const i = this.near();
    if (i < 0 || !this.under || this.bite) return false;
    this.bite = { i, t: 0 };
    this.s.did('trap');
    return true;
  }
  /** pressed again while he bites, he does not let go of what he holds */ pressFull() {
    return !!this.bite || this.press();
  }
  private near() {
    const S = this.s.S.swamp,
      q = this.s.g.hero.spheres[5]!,
      b = this.s.g.hero.pos;
    let best = -1,
      d = 3.1;
    TRAPS.forEach((p, i) => {
      if (S.pups[i]) return;
      const l = Math.min(Math.hypot(p.x - q.x, p.z - q.z), Math.hypot(p.x - b.x, p.z - b.z) + 0.6);
      if (l < d) {
        d = l;
        best = i;
      }
    });
    return best;
  }
  // ---------------------------------------------------------------- every frame
  update(dt: number, it: Intent) {
    const egg = this.s.thing('stone');
    this.nudge(dt);
    if (egg.at === 'place') egg.yaw = this.layEgg(egg.p);
    this.live(dt, it, this.s.taken);
    this.frogs(dt);
  }
  private live(dt: number, it: Intent, safe: boolean) {
    const { g, page } = this.s,
      S = this.s.S.swamp,
      h = g.hero,
      p = h.pos,
      sp = Math.hypot(h.vel.x, h.vel.z),
      was = this.inside,
      k = marshMask(p.x, p.z);
    this.inside = k;
    const eye = h.headPos,
      deep = h.sunk > 0.6;
    g.pipe.bog = marshMask(g.rig.focus.x, g.rig.focus.z);
    const hour = g.clock;
    U.uSwamp.value.z =
      0.62 + 0.75 * Math.max(0, 1 - Math.abs(hour - 6.8) / 3.2) + 0.25 * Math.max(0, 1 - Math.abs(hour - 20) / 3);
    if (k > 0.5 && was <= 0.5) {
      g.bus.emit('region.enter', { region: 'swamp' });
      if (!S.entered) {
        S.entered = true;
        this.s.step('swamp');
        this.callT = 2;
      }
    }
    if (k < 0.5 && was >= 0.5) g.bus.emit('region.enter', { region: 'jungle' });
    const near = Math.hypot(p.x - SWAMP.x, p.z - SWAMP.z) < 52;
    this.call(dt, near);
    if (!near) {
      if (this.dry) return;
      this.dry = true;
      this.hide();
      return;
    }
    this.dry = false;
    // ---- under water, on one breath
    const wet = deep && eye.y + 0.2 < SWAMP.level,
      w0 = this.under;
    if (wet !== w0) {
      this.under = wet;
      g.bus.emit('hero.under', { on: wet });
      if (!wet) this.wasUnder = 0;
      this.splash(eye.x, eye.z, 0.9);
    }
    this.wasUnder += dt;
    if (wet) {
      this.breath -= dt / BOG.breath;
      this.bubbleT -= dt;
      if (this.bubbleT < 0) {
        this.bubbleT = this.breath < 0.35 ? 0.35 : 0.9;
        page.puff('bubble', V(eye.x, 0.05, eye.z), 0.8);
      }
      if (this.breath <= 0 && this.gasp <= 0) {
        this.gasp = BOG.gasp;
        for (let i = 0; i < 3; i++) this.splash(eye.x + Math.sin(i * 2) * 0.4, eye.z + Math.cos(i * 2) * 0.4, 1);
        page.puff('bang', V(eye.x, 1.6, eye.z), 1.2);
        this.counts.gasps++;
        g.bus.emit('hero.gasp', {});
        h.sighNow();
        page.puff('sweat', V(eye.x, 0.8, eye.z), 1.2);
      }
    } else this.breath = Math.min(1, Math.max(0, this.breath) + dt / BOG.gulp);
    this.lens = damp(this.lens, wet ? 7.6 : 0, wet ? 4.5 : 7, dt);
    U.uLens.value.set(
      damp(U.uLens.value.x, p.x + Math.sin(h.yaw) * 0.6, w0 ? 6 : 99, dt),
      damp(U.uLens.value.y, p.z + 1.3, w0 ? 6 : 99, dt),
      this.lens < 0.06 ? 0 : this.lens,
      0,
    );
    {
      // where the neck goes through the water
      let n = 0;
      for (let i = 2; i < 5; i++) {
        const a = h.spheres[i]!,
          b = h.spheres[i + 1]!;
        if (a.y < 0 && b.y >= 0) {
          const t = a.y / (a.y - b.y);
          U.uNeck.value.set(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, 0, sp);
          n = 1;
        }
      }
      U.uNeck.value.z = damp(U.uNeck.value.z, n && deep ? 0.75 + 0.25 * clamp(sp / 2) : 0, 8, dt);
      if (n && deep && sp > 0.8 && (this.frogT -= dt) < 0) {
        this.frogT = 0.42 / sp;
        this.splash(U.uNeck.value.x, U.uNeck.value.y, 0.35 + sp * 0.12);
      }
    }
    this.stillT = sp < 0.18 && Math.abs(h.yawRate) < 0.3 ? this.stillT + dt : 0;
    this.fowl(dt, sp, deep, wet);
    // ---- what there is to see of him
    const rush = RUSHES.some((c) => Math.hypot(eye.x - c.x, eye.z - c.z) < c.r + 0.3 && eye.y < c.h - 1.9),
      sat = this.heron.mode === 'sit';
    const low = smooth(0.2, 0.75, eye.y);
    this.exposed = {
      body: 1 - h.sunk,
      head: wet || sat || (rush && sp < 1.4) ? 0 : (0.25 + 0.75 * low) * (this.stillT > 1.2 ? 0.4 : 1) * (sp > 2.6 ? 1.5 : 1),
    };
    {
      /* nobody throws a net at a mother's feet */ if (Math.hypot(p.x - CROC.x, p.z - CROC.z) < 7.8 || this.joy > 0) safe = true;
    }
    const f = this.man,
      seen =
        f.blind || f.lured || this.out.on || safe
          ? { body: 0, head: 0 }
          : this.s.senses.see(
              { x: f.x, y: 1.6, z: f.z },
              f.look + f.head * 0.7,
              h,
              this.exposed,
              BOG.sight * (this.night() ? 0.62 : 1),
            );
    f.update(
      dt,
      { x: eye.x, z: eye.z, vx: h.vel.x, vz: h.vel.z },
      seen.body * 0.7 + seen.head * 0.9,
      safe || this.out.on || k < 0.4,
      wet,
    );
    /* a post with a heron on it is worth a look, and no more */ this.glance = damp(this.glance, this.fooled ? 1 : 0, 4, dt);
    f.head = lerp(f.head, clamp(wrapAngle(Math.atan2(eye.x - f.x, eye.z - f.z) - f.look) / 0.7, -1.6, 1.6), this.glance);
    this.raftwork(dt, it, wet);
    this.family(dt, sp);
    this.oldOnes(dt, sp, wet);
    this.out.update(dt);
    this.pose(dt);
    this.won4 = Math.max(0, this.won4 - dt);
  }
  night() {
    return isNight(this.s.g.clock, DUSK.swamp);
  }
  private rip = 0;
  /** ring on the water */ private splash(x: number, z: number, w: number) {
    const u = U.uRip.value[(this.rip = (this.rip + 3) % 10)]!;
    u.set(x, z, U.uTime.value, clamp(w));
  }
  /** She sings now and then. From the clearing it is a picture at the margin, on the side the swamp is on. */
  private call(dt: number, near: boolean) {
    const { g, page } = this.s,
      S = this.s.S.swamp,
      p = g.hero.pos,
      d = Math.hypot(p.x - CROC.x, p.z - CROC.z);
    this.callT -= dt;
    if (this.callT < 0 && this.quiet) {
      this.callT = d < 20 ? 9 : S.entered ? 45 : 24;
      if (d < 66 || near) {
        this.singT = 0;
        g.bus.emit('croc.sing', { x: CROC.x, z: CROC.z });
        page.ring(CROC.x, 1.6, CROC.z, 'croc');
      }
    }
    if (this.singT >= 0) {
      this.singT += dt;
      const t = this.singT;
      this.sing = Math.max(0, Math.sin(clamp(t / 1.5) * Math.PI));
      if (t > 1.5) {
        this.singT = -1;
        this.sing = 0;
      }
    }
  }
  /** Hold still long enough and the heron takes him for a post. Nobody looks twice at a heron. */
  private fowl(dt: number, sp: number, deep: boolean, wet: boolean) {
    const b = this.heron,
      { g } = this.s,
      h = g.hero,
      top = V().setFromMatrixPosition(h.crown);
    b.t += dt;
    const to = (x: number, y: number, z: number, v: number) => {
      const dx = x - b.x,
        dy = y - b.y,
        dz = z - b.z,
        d = Math.hypot(dx, dy, dz),
        s = Math.min(d, v * dt);
      if (d > 0.01) {
        b.x += (dx / d) * s;
        b.y += (dy / d) * s + (d > 3 ? 0.4 * dt : 0);
        b.z += (dz / d) * s;
        if (Math.hypot(dx, dz) > 0.3) b.yaw = wrapAngle(b.yaw + wrapAngle(Math.atan2(dx, dz) - b.yaw) * (1 - Math.exp(-6 * dt)));
      }
      return d < 0.16;
    };
    const ok = deep && !wet && !this.out.on && eyeUp(h) && !this.man.hunting && this.gasp <= 0;
    if (b.mode === 'perch') {
      if (ok && this.stillT > BOG.still && b.t > 4) {
        b.mode = 'come';
        b.t = 0;
      }
    } else if (b.mode === 'come') {
      if (!ok || sp > 0.5) {
        b.mode = 'go';
        b.t = 0;
      } else if (to(top.x, top.y + 0.02, top.z, 5.4)) {
        b.mode = 'sit';
        b.t = 0;
        this.counts.landings++;
        g.bus.emit('heron.land', {});
        this.s.step('heron');
      }
    } else if (b.mode === 'sit') {
      if (sp > 0.4 && (this.bore += dt) > 1.5) this.s.learn('heron');
      b.x = top.x;
      b.y = top.y - 0.02;
      b.z = top.z;
      b.yaw = wrapAngle(b.yaw + wrapAngle(h.yaw + 0.5 - b.yaw) * (1 - Math.exp(-3 * dt)));
      if (!deep || wet || sp > BOG.heronBears || this.out.on) {
        b.mode = 'go';
        b.t = 0;
        g.bus.emit('heron.leave', {});
        g.bus.emit('critter.flee', { kind: 'heron', x: b.x, z: b.z });
      }
    } else if (to(PERCH_TOP.x, PERCH_TOP.y, PERCH_TOP.z, 5)) {
      b.mode = 'perch';
      b.t = 0;
    }
  }
  /** The net over his head, down to his neck, like a sack. Its hem lies round the neck, its end beyond his nose; with the wig on it is a bigger one, because of the hair and the beard. */
  private bag(h: Hero, T: number) {
    const into = this.m4.copy(h.crown).invert(),
      at = (k: number) => h.nape(k, V()).applyMatrix4(into),
      /* 1: his neck lies behind his head */ low = smooth(0.55, 0.92, at(4).sub(at(1)).normalize().z),
      q = this.s.S.jungle.hat === 'worn' ? HAIR.map((v, i) => lerp(v, HAIR_LOW[i]!, low)) : BARE,
      [neck, hemY, hemZ, endY, endZ, wide, across] = q as Bag,
      hem = at(neck).add(V(0, hemY, hemZ)),
      y = V(0, endY, endZ).sub(hem),
      L = y.length();
    y.divideScalar(L);
    const x = V(1).addScaledVector(y, -y.x).normalize(),
      z = x.clone().cross(y),
      /* it comes down over him from beyond his nose, wide open, and draws in */ k = smooth(0, 0.28, this.out.t),
      w = 1.35 - 0.35 * k + 0.03 * Math.abs(Math.sin(T * 20));
    hem.addScaledVector(y, L * 1.05 * (1 - k));
    this.sack.follow(
      new THREE.Matrix4()
        .makeBasis(x.multiplyScalar(w * across), y.multiplyScalar(L), z.multiplyScalar(w * wide))
        .setPosition(hem)
        .premultiply(h.crown)
        .multiply(new THREE.Matrix4().makeRotationY(T * 0.3)),
    );
  }
  /** Net, hook and the wrong end of a raft. */
  private raftwork(dt: number, it: Intent, wet: boolean) {
    const f = this.man,
      { g, page } = this.s,
      h = g.hero,
      e = h.headPos,
      S = this.s.S.swamp;
    if (f.mood === 'throw') {
      const t = f.t / BOG.flight;
      if (t >= 1) {
        const hit =
          (f.heavy || (!this.under && e.y > -0.1)) && Math.hypot(e.x - f.goal.x, e.z - f.goal.z) < BOG.net && !this.out.on;
        this.counts.nets++;
        g.bus.emit('fisher.net', { hit });
        this.splash(f.goal.x, f.goal.z, 1);
        this.splash(f.goal.x + 0.4, f.goal.z, 0.8);
        if (hit) {
          this.out.start();
          this.counts.netted++;
          S.nets++;
          f.set('haul');
          this.bite = null;
          page.puff('star', e, 1.2);
        } else {
          this.counts.dodged++;
          if (f.heavy) this.counts.heavy++;
          f.set('haul');
        }
      }
    }
    // a fish of his own, given back: for a while the monster can be anything it likes
    if (!f.blind && this.fishNear(f.x, f.z)) {
      f.sus = 0;
      f.calm(50);
      f.set('shrug');
      this.gift = 5;
      page.puff('heart', V(f.x, 2.6, f.z), 1.8);
      this.s.step('gift');
    }
    this.gift = Math.max(0, this.gift - dt);
    if (f.mood === 'dunked' && f.t < 3.6 && Math.floor(f.t / 0.42) !== Math.floor((f.t - dt) / 0.42)) {
      const a = f.look + 1.2;
      this.splash(f.x + Math.sin(a) * 1.9, f.z + Math.cos(a) * 1.9, 0.8);
      page.puff('sweat', V(f.x + Math.sin(a) * 1.9 + 0.3 * Math.sin(f.t * 9), 0.7, f.z + Math.cos(a) * 1.9), 0.7);
    }
    {
      /* the raft gives way to his neck */ const dx = f.x - U.uNeck.value.x,
        dz = f.z - U.uNeck.value.y,
        l = Math.hypot(dx, dz);
      if (!f.blind && !wet && U.uNeck.value.z > 0.3 && l < 1.9 && l > 0.05)
        f.shove((dx / l) * (1.9 - l) * 4 * dt, (dz / l) * (1.9 - l) * 4 * dt);
    }
    // he comes up under it
    if (!f.blind && !this.out.on && f.dist(e.x, e.z) < 1.55 && (wet || this.wasUnder < 0.7) && it.neckY > 0.15) {
      f.set('dunked');
      this.counts.dunks++;
      S.dunks++;
      g.bus.emit('fisher.dunked', { x: f.x, z: f.z });
      this.s.step('dunk');
      for (let i = 0; i < 4; i++) {
        page.puff(i % 2 ? 'sweat' : 'star', V(f.x + (i - 1.5) * 0.6, 1.2, f.z), 1.1);
        this.splash(f.x + Math.sin(i * 1.6), f.z + Math.cos(i * 1.6), 1);
      }
      page.puff('boom', V(f.x, 1, f.z), 0.7);
      const a = Math.atan2(h.pos.x - f.x, h.pos.z - f.z);
      this.dropFish(f.x + Math.sin(a) * 2, f.z + Math.cos(a) * 2);
      this.s.save();
    }
  }
  /** A mother, three children, and what she sat on for want of them. */
  private family(dt: number, sp: number) {
    const S = this.s.S.swamp,
      { g, page } = this.s,
      h = g.hero,
      p = h.pos;
    if (this.bite) {
      const b = this.bite,
        q = TRAPS[b.i]!,
        y = heightAt(q.x, q.z);
      b.t += dt;
      h.reach.set(q.x, y + 0.75, q.z);
      h.reachK = b.t < 0.55 ? smooth(0, 0.4, b.t) : 1 - smooth(0.6, 0.95, b.t);
      if (b.t > 0.5 && !S.pups[b.i]) {
        S.pups[b.i] = 1;
        this.counts.pups++;
        const t = this.pups[b.i]!;
        t.x = q.x;
        t.z = q.z;
        t.y = y + 0.5;
        g.bus.emit('pup.free', { n: b.i });
        this.s.step(`pup ${S.pups.filter(Boolean).length}`);
        page.puff('heart', V(q.x, 0.6, q.z), 1.4);
        page.puff('star', V(q.x, 0.4, q.z), 1);
        this.breath = Math.max(this.breath, 0.35);
        if (!S.asked) this.s.think(['pup', 'arrow', 'croc'], 6);
        this.s.save();
      }
      if (b.t > 0.95) {
        this.bite = null;
        h.reachK = 0;
      }
    }
    const d = Math.hypot(p.x - CROC.x, p.z - CROC.z);
    if (d < 9 && !S.asked) {
      S.asked = true;
      this.s.step('met croc');
      this.callT = Math.min(this.callT, 0.5);
      this.s.save();
    }
    // they swim behind him in a row, and hop where there is no water
    let lead = {
      x: p.x - Math.sin(h.yaw) * 1.5,
      z: p.z - Math.cos(h.yaw) * 1.5,
    };
    this.pups.forEach((t, i) => {
      const s = S.pups[i];
      t.ph += dt * 7;
      if (s === 0) {
        const q = TRAPS[i]!;
        t.x = q.x;
        t.z = q.z;
        t.y = heightAt(q.x, q.z) + 0.45 + 0.05 * Math.sin(t.ph * 0.4);
        t.yaw += dt * 0.7;
        return;
      }
      // close to her, one after the other: each has its moment, and its tick
      if (s === 1 && d < 6.4 && this.handT <= 0) {
        S.pups[i] = 2;
        const n = S.pups.filter((q) => q === 2).length;
        this.handT = 1.7;
        this.cheer = 1.3;
        this.singT = 0;
        g.bus.emit('pup.home', { n: i });
        this.s.step(`home ${n}`);
        for (let j = 0; j < 2; j++) page.puff(j ? 'star' : 'heart', V(t.x + 0.4 * j, 0.7, t.z), 1.5);
        if (this.all) {
          this.joy = 6;
          this.eggT = 0;
          page.ring(CROC.x, 1.6, CROC.z, 'croc');
          for (let j = 0; j < 3; j++) page.puff('heart', V(CROC.x + (j - 1) * 0.9, 1.6, CROC.z + 1), 1.4 + j * 0.3);
        } else if (!S.pups.includes(1)) this.s.think(['trap', 'arrow', 'pup'], 6);
        this.s.save();
      }
      const a = g.time * 0.5 + i * 2.1,
        want =
          s === 2
            ? {
                x: CROC.x + Math.sin(a) * 2.4,
                z: CROC.z + 4.5 + Math.cos(a) * 0.9,
              }
            : lead,
        dx = want.x - t.x,
        dz = want.z - t.z,
        l = Math.hypot(dx, dz),
        v = Math.min(5.6, Math.max(0, l - (s === 2 ? 0 : 0.75)) * 3);
      if (l > 24) {
        t.x = p.x - 4 - i;
        t.z = p.z + 3;
      }
      if (l > 0.01) {
        t.x += (dx / l) * v * dt;
        t.z += (dz / l) * v * dt;
        if (v > 0.15) t.yaw = wrapAngle(t.yaw + wrapAngle(Math.atan2(dx, dz) - t.yaw) * (1 - Math.exp(-7 * dt)));
      }
      const dep = depthAt(t.x, t.z),
        y =
          dep > 0.25
            ? this.under && s === 1
              ? -Math.min(dep - 0.3, 1.0)
              : -0.05 + 0.03 * Math.sin(t.ph * 0.5)
            : heightAt(t.x, t.z) + 0.16 + (v > 0.3 ? 0.35 * Math.abs(Math.sin(t.ph * 0.8)) : 0);
      t.y = damp(t.y, y, 8, dt);
      if (s === 1)
        lead = {
          x: t.x - Math.sin(t.yaw) * 0.35,
          z: t.z - Math.cos(t.yaw) * 0.35,
        };
    });
    void sp;
    this.joy = Math.max(0, this.joy - dt);
    this.handT = Math.max(0, this.handT - dt);
    this.cheer = Math.max(0, this.cheer - dt);
    if (this.all) {
      const was = this.eggFree;
      this.eggT += dt;
      if (!was && this.eggFree && this.eggHere) {
        this.s.step('egg free');
        page.puff('star', V(EGG.x, 0.9, EGG.z), 1.4);
        this.s.think(this.known ? ['stone', 'arrow', 'volcano'] : ['stone', 'ask'], 7);
        this.s.save();
      }
    }
  }
  /** Three things nobody tells him about, and a fourth on the wall. */
  private oldOnes(dt: number, sp: number, wet: boolean) {
    const { g, page } = this.s,
      S = this.s.S.swamp,
      h = g.hero,
      e = h.headPos,
      p = h.pos;
    // 1. somebody who looked like him
    if (wet && Math.hypot(e.x - BONES.x, e.z - BONES.z) < 4.6) {
      this.bonesT += dt;
      if (this.bonesT > 1.3 && !S.found.includes('relative')) {
        this.find('relative');
        this.s.think(['me', 'ask'], 5, ['me', 'ask']);
      }
    } else this.bonesT = 0;
    // 2. the island looks back: a staring match, and he has never lost one
    const d = Math.hypot(p.x - TURTLE.x, p.z - TURTLE.z),
      close = d < 5.4,
      done = S.found.includes('stare');
    this.oldUp = damp(this.oldUp, (close && (sp < 1.2 || this.oldUp > 0.5)) || (done && d < 8) ? 1 : 0, 2.2, dt);
    if (close && !done && this.oldUp > 0.85 && !wet && sp < 0.2) {
      this.stare += dt;
      if (this.stare > 4.2) {
        this.won = 3;
        this.find('stare');
        page.puff('heart', V(TURTLE.x, 2.6, TURTLE.z + 2), 1.6);
      }
    } else if (sp > 0.4 || wet) this.stare = 0;
    this.won = Math.max(0, this.won - dt);
    // 3. the choir sings to the neck: up is high, down is low
    const c = PADS[1]!,
      on = Math.hypot(p.x - c.x - 1, p.z - c.z - 2) < 7.5,
      u = this.tune;
    u.t += dt;
    u.hop = Math.max(0, u.hop - dt * 1.6);
    if (on) {
      const z = h.neckY > 0.45 ? 1 : h.neckY < -0.25 ? -1 : 0;
      if (!this.choirOn) u.zone = z;
      /* how he happens to hold it as he comes is not an answer yet */ if (z && z !== u.zone) {
        u.n++;
        u.zone = z;
        u.t = 0;
        u.k = (z > 0 ? 2 : 0) + (u.n % 2);
        u.hop = 1;
        const q = PADS[u.k % 4]!;
        page.puff('note', V(q.x, 0.7, q.z), 1.2);
        page.ring(q.x, 0.3, q.z, 'frog');
        g.bus.emit('frog.croak', { x: q.x, z: q.z });
        if (u.n >= SONG && !S.found.includes('choir')) {
          this.find('choir');
          u.hop = 3;
          for (const w of PADS) page.puff('note', V(w.x, 0.9, w.z), 1.8);
        }
      }
      if (u.t > 6) {
        u.n = Math.max(0, u.n - 1);
        u.t = 3;
      } /* they are patient: whoever stops loses one note at a time */
    } else {
      u.n = 0;
      u.zone = 0;
    }
    this.choirOn = on;
    // 4. his portraits
    if (Math.hypot(p.x - GALLERY.x, p.z - GALLERY.z) < 4.2 && sp < 1) {
      this.galT += dt;
      if (this.galT > 1.2 && !S.found.includes('gallery')) {
        this.find('gallery');
        this.s.think(['me', 'ask'], 5, ['me', 'ask']);
      }
    } else this.galT = 0;
  }
  /** Frogs out of the swamp: in the mouth they complain, on the ground they sing until somebody comes to look, then they go home. */
  private frogs(dt: number) {
    if (this.song && (this.song.t -= dt) < 0) this.song = null;
    const { g, page } = this.s;
    for (const l of this.s.loot) {
      if (l.kind !== 'frog' || l === this.moved) continue;
      const st = this.frogState.get(l) ?? { t: 3, n: 0, away: 0, calm: 1.5 };
      this.frogState.set(l, st);
      l.hop = Math.max(0, l.hop - dt * 2.4);
      if (l.at === 'gone') {
        st.away += dt;
        if (st.away > 25) {
          st.away = 0;
          st.n = 0;
          l.home();
        }
        continue;
      }
      if (l.at === 'place') {
        st.n = 0;
        /* so that one sees that it sings before one has picked it up: the guard at the gate longs for music. Nobody else hears it there, and once he has his frog they are quiet */
        if (this.s.S.jungle.frog || this.s.busy || Math.hypot(g.hero.pos.x - l.p.x, g.hero.pos.z - l.p.z) > 9) continue;
        st.calm -= dt;
        if (st.calm > 0) continue;
        st.calm = 6;
        l.hop = 1;
        page.puff('note', V(l.p.x, l.p.y + 0.4, l.p.z), 1);
        page.ring(l.p.x, l.p.y + 0.4, l.p.z, 'frog');
        g.bus.emit('frog.croak', { x: l.p.x, z: l.p.z });
        continue;
      }
      const held = l === this.s.carry;
      /* put down he sings at once */ if (!held && st.t > 2.4) st.t = 0.5;
      st.t -= dt;
      if (st.t > 0) continue;
      const x = held ? g.hero.headPos.x : l.p.x,
        z = held ? g.hero.headPos.z : l.p.z,
        y = held ? g.hero.headPos.y + 0.4 : l.p.y + 0.4;
      st.t = held ? 9 : 2.4;
      l.hop = 1;
      page.puff('note', V(x, y, z), 1);
      page.ring(x, y, z, 'frog');
      g.bus.emit('frog.croak', { x, z });
      this.s.loud(x, z, held ? 5 : 13);
      if (!held) this.song = { x, z, t: 3.2 };
      /* and home again, but not while anybody looks */ if (
        !held &&
        ++st.n > 9 &&
        Math.hypot(g.hero.pos.x - x, g.hero.pos.z - z) > 24
      ) {
        l.vanish();
        page.puff('star', V(x, y, z), 0.8);
      }
    }
  }
  /** a frog on the ground, singing */ song: {
    x: number;
    z: number;
    t: number;
  } | null = null;
  /** the one who has moved in with the guard; the camp looks after him */ moved: Loot | null = null;
  private frogState = new Map<Loot, { t: number; n: number; away: number; /** until it sings again where it sits */ calm: number }>();
  // ---------------------------------------------------------------- bodies
  private hide() {
    for (const b of [this.body, this.croc, this.bird, this.old]) b.show(false, false);
    for (const q of [
      this.raft,
      this.hat,
      this.pole,
      this.net,
      this.sack,
      ...this.floats,
      ...this.traps,
      ...this.pups.flatMap((t) => [t.p, t.tail]),
      ...this.choir,
      ...this.wisps,
    ])
      q.visible = false;
    U.uLens.value.z = 0;
    U.uNeck.value.z = 0;
  }
  private pose(dt: number) {
    const { g } = this.s,
      S = this.s.S.swamp,
      h = g.hero,
      p = h.pos,
      f = this.man,
      d = f.dist(p.x, p.z),
      T = g.time,
      seen = (x: number, z: number) => Math.hypot(x - p.x, z - p.z) < 34,
      on = d < 36;
    this.body.show(on, d < 7);
    this.raft.visible = this.hat.visible = on;
    const flung = f.mood === 'dunked',
      back = smooth(3.4, 4.4, f.t);
    if (on) {
      const rock = 0.04 * Math.sin(T * 1.3);
      this.raft.place(f.x, f.y + 0.24 * clamp(f.roll), f.z, f.yaw, rock + f.roll, 1.14);
      const a = f.look + 1.2,
        bx = f.x + (flung ? Math.sin(a) * 1.9 * (1 - back) : 0),
        bz = f.z + (flung ? Math.cos(a) * 1.9 * (1 - back) : 0),
        by = flung
          ? -0.75 + 0.16 * Math.sin(T * 7) * (1 - back) + (f.y + 0.95) * back + 0.5 * Math.sin(back * Math.PI)
          : f.y + 0.24;
      this.body.puppet.man(dt, bx, by, bz, f.look, f.act, 0, f.head, f.sus);
      if (flung && f.t > 0.25) this.hat.place(f.x + Math.sin(a + 2) * 1.6, 0.02, f.z + Math.cos(a + 2) * 1.6, T * 0.6);
      else
        this.hat.follow(
          this.body.puppet.at(
            'head',
            this.m4
              .makeRotationX(-0.38)
              .scale(new THREE.Vector3(0.8, 0.95, 0.8))
              .setPosition(0, 0.42, -0.15),
            new THREE.Matrix4(),
          ),
        );
    }
    this.pole.visible = on && ['pole', 'hunt', 'fish', 'curious', 'search'].includes(f.mood);
    if (this.pole.visible)
      this.pole.follow(
        this.body.puppet.at('hand_R', this.m4.makeRotationX(0.45).setPosition(0, -0.05, 0.05), new THREE.Matrix4()),
      );
    const thrown = f.mood === 'throw' || (f.mood === 'haul' && f.t < 1.6);
    this.net.visible = on && (thrown || f.mood === 'aim' || f.mood === 'lurk') && !this.out.on;
    this.sack.visible = on && this.out.on && this.out.t < 2.1;
    if (this.sack.visible) this.bag(h, T);
    if (this.net.visible) {
      if (f.mood === 'aim' || f.mood === 'lurk') {
        const m = this.body.puppet.at('hand_R', this.m4.identity(), new THREE.Matrix4()),
          q = V().setFromMatrixPosition(m);
        this.net.place(q.x, q.y + 0.35, q.z, T * 9, 0.25, 0.5 + 0.1 * Math.sin(T * 9));
      } else if (f.mood === 'throw') {
        const k = clamp(f.t / BOG.flight);
        this.net.place(
          f.x + (f.goal.x - f.x) * k,
          2.1 * (1 - k) + 2.0 * Math.sin(k * Math.PI) + 0.05,
          f.z + (f.goal.z - f.z) * k,
          T * 5,
          0,
          0.5 + (BOG.net - 0.5) * k,
        );
      } else {
        const k = f.t / 1.6;
        this.net.place(
          f.goal.x + (f.x - f.goal.x) * k * 0.8,
          -0.1,
          f.goal.z + (f.z - f.goal.z) * k * 0.8,
          0,
          0,
          BOG.net * (1 - 0.5 * k),
        );
      }
    }
    // the lady of the house
    const td = Math.hypot(p.x - CROC.x, p.z - CROC.z);
    this.croc.show(td < 36, td < 7);
    if (td < 36)
      this.croc.puppet.croc(
        dt,
        CROC.x,
        heightAt(CROC.x, CROC.z) - 0.04,
        CROC.z,
        /* a little to the side, so that one sees how long her nose is */ 0.62,
        this.joy > 0 || this.cheer > 0 ? 'joy' : S.pups.every((t) => t === 2) ? 'calm' : 'sad',
        this.sing,
        clamp(Math.atan2(p.x - CROC.x, p.z - CROC.z + 0.01) - 0.62, -1, 1) * (td < 14 ? 1 : 0.2),
        this.eggHere ? this.push.paw : 0,
      );
    TRAPS.forEach((q, i) => {
      const s = seen(q.x, q.z),
        y = heightAt(q.x, q.z),
        t = this.pups[i]!,
        st = S.pups[i]!,
        sn = seen(t.x, t.z);
      this.floats[i]!.visible = s;
      if (s)
        this.floats[i]!.place(
          q.x + 0.5,
          0.02 + 0.04 * Math.sin(T * 1.7 + i * 2),
          q.z + 0.2,
          i,
          0.12 * Math.sin(T * 1.3 + i) + (st ? 0.9 : 0),
        );
      this.traps[i]!.visible = s && this.lens > 0.3;
      if (s) this.traps[i]!.place(q.x, y + (st ? 0.42 : 0), q.z, i, st ? 1.35 : 0, 1.1);
      const show = sn && (st > 0 || this.lens > 0.3),
        k = st === 2 ? 1 : 0.95,
        wig = 0.35 * Math.sin(t.ph);
      t.p.visible = t.tail.visible = show;
      if (show) {
        t.p.place(t.x, t.y, t.z, t.yaw - wig * 0.25, 0, k);
        t.tail.place(t.x - Math.sin(t.yaw) * 0.12, t.y, t.z - Math.cos(t.yaw) * 0.12, t.yaw + wig, 0, k);
      }
    });
    const b = this.heron,
      bd = seen(b.x, b.z);
    this.bird.show(bd, false);
    if (bd)
      this.bird.puppet.heron(
        dt,
        b.x,
        b.y,
        b.z,
        b.yaw,
        b.mode === 'perch' || b.mode === 'sit' ? 'stand' : 'fly',
        b.mode === 'perch' || b.mode === 'sit' ? 1 : 0,
      );
    const od = seen(TURTLE.x, TURTLE.z);
    this.old.show(od && this.oldUp > 0.03, false);
    if (od && this.oldUp > 0.03) {
      const q = Math.atan2(p.x - TURTLE.x, p.z - TURTLE.z),
        a = [q - 0.95, q + 0.95].sort((x, y) => Math.cos(y) - Math.cos(x))[0]!,
        X = TURTLE.x + Math.sin(a) * 1.9,
        Z = TURTLE.z + Math.cos(a) * 1.9;
      this.old.puppet.turtle(
        dt,
        X,
        0.15,
        Z,
        a,
        this.oldUp,
        this.won > 1.6 ? 1 : 0,
        clamp(wrapAngle(Math.atan2(h.headPos.x - X, h.headPos.z - Z) - a), -1.2, 1.2),
      );
    }
    this.choir.forEach((q, i) => {
      const w = PADS[i]!,
        s = seen(w.x, w.z),
        u = this.tune,
        j = u.hop > 1 ? Math.abs(Math.sin(T * 7 + i)) : u.k % 4 === i ? Math.sin(u.hop * Math.PI) : 0;
      q.visible = s;
      if (s)
        q.place(
          w.x,
          0.07 + 0.42 * Math.max(0, j),
          w.z,
          0.4 + Math.sin(i * 2) * 0.5 + (Math.hypot(p.x - w.x, p.z - w.z) < 8 ? 0.4 * Math.sin(h.headPos.x - w.x) : 0),
          -0.25 * Math.max(0, j),
          1.25 + 0.1 * i,
        );
    });
    const dark = this.night();
    this.wisps.forEach((w, i) => {
      w.visible = dark;
      if (dark) {
        const c = this.wisp(i, T);
        w.place(c.x, c.y, c.z);
      }
    });
  }
  private wisp(i: number, T: number) {
    const a = T * (0.13 + 0.02 * i) + i * 2.4,
      c = i < 4 ? PADS[i]! : i === 4 ? CROC : i === 5 ? TURTLE : GATE;
    return V(c.x + Math.sin(a * 2) * 1.6, 0.9 + 0.5 * Math.sin(a * 3 + i), c.z + 1 + Math.cos(a * 1.7) * 1.3);
  }
  /** Lights on the water at night: his lantern, his fire, and what dances over the pads. */
  lamps(put: PutLamp, n: number) {
    if (this.inside < 0.3) return;
    const f = this.man,
      T = this.s.g.time;
    put(0, f.x, 1.9, f.z, 3.8, f.mood === 'dunked' ? 0 : n);
    put(1, EMBERS.x, 0.8, EMBERS.z, 3.4, n);
    for (let i = 2; i < 6; i++) {
      const c = this.wisp([0, 2, 4, 5][i - 2]!, T);
      put(i, c.x, c.y, c.z, 0.9, n * 0.85);
    }
  }
  // ---------------------------------------------------------------- the sheet on top
  marks(dt: number) {
    const { g, page: pg } = this.s,
      S = this.s.S.swamp,
      h = g.hero,
      p = h.pos,
      f = this.man,
      d = f.dist(p.x, p.z),
      aim: Icon = g.input.touch ? 'hand' : 'mouse',
      above = this.s.above,
      free = !this.s.busy && !this.s.chased && !this.s.paused,
      thinking = !!this.s.thought;
    this.s.gaze.set(
      'fisher',
      f.x,
      f.z,
      f.look + f.head * 0.7,
      BOG.sight * (this.night() ? 0.62 : 1),
      this.inside > 0.4 && d < 21 && !f.blind && !f.lured && !f.hunting && !this.out.on ? fanStrength(f.sus) : 0,
      dt,
      this.s.senses,
    );
    {
      const on =
          this.inside > 0.4 && d < 24 && !f.blind && !f.lured && !this.out.on && !['throw', 'haul', 'shrug'].includes(f.mood)
            ? f.hunting
              ? 1
              : 0.62 + 0.38 * f.sus
            : 0,
        b = U.uBeam.value;
      b.set(f.x, f.z, wrapAngle(f.look + f.head * 0.7), damp(b.w, on, 7, dt));
      U.uBeamR.value.set(f.hunting ? BOG.reach : BOG.sight * (this.night() ? 0.62 : 1), f.hunting ? 1 : smooth(0.3, 1, f.sus));
    }
    if (this.inside < 0.05) return;
    if (this.out.on) return;
    const top = V(f.x, f.y + 2.25, f.z);
    if (d < 32) {
      if (f.lured && f.sus === 0) pg.bubble('figlow', top, ['glowcap', 'heart'], dt, true, 46);
      else if (f.mood === 'aim') {
        pg.mark('fi', top, 'net', dt, 1, 66);
        pg.target(f.goal, BOG.net, clamp(f.t / f.windup));
      } else if (f.mood === 'lurk')
        pg.bubble('lurk', top, this.s.pick(['bubble', 'eyeOpen'], ['bubble', 'eyeOpen', 'net']), dt, false, 60);
      else if (f.mood === 'throw') pg.target(f.goal, BOG.net, 1);
      else if (f.mood === 'haul') pg.mark('fi', top, 'ask', dt, 1, 58);
      else if (f.signal !== 'calm') drawSignal(pg, 'fi', top, f, dt);
      else if (f.mood === 'wet') pg.mark('fi', top, 'sweat', dt, 1, 50);
      else if (
        this.fooled &&
        /* the page pushes bubbles in from the margin, and there it would be nobody's */ Math.abs(
          top.clone().project(g.rig.cam).x,
        ) < 0.96
      )
        pg.bubble('fipost', top, ['perched', 'tick'], dt, true, 60);
      else if (f.sus > 0.1) drawSignal(pg, 'fi', top, f, dt);
      else if (this.gift > 0) pg.mark('fi', top, 'heart', dt, 1, 66);
      else if (this.s.carry?.kind === 'fish' && d < 15) pg.bubble('fiwant', top, ['fish', 'ask'], dt, true, 48);
      else if (f.mood === 'fish' && d < 15) pg.bubble('fimon', top, ['me', 'ask'], dt, true, 44);
    }
    /* in the plain game he is only heard */ if (['alarm', 'hunt', 'lurk'].includes(f.mood) && !this.s.hints && !this.s.paused) {
      this.shoutT -= dt;
      if (this.shoutT < 0 && d > 9) {
        this.shoutT = 2.6;
        pg.ring(f.x, 1.5, f.z, f.mood === 'lurk' ? 'net' : 'bang');
      }
    }
    if (['alarm', 'hunt', 'lurk', 'aim', 'throw'].includes(f.mood))
      pg.point(V(f.x, 1, f.z), f.mood === 'lurk' || f.mood === 'aim' || f.mood === 'throw' ? 'net' : 'bang', p);
    if (!free) return;
    const i = this.near(),
      known = S.pups.some(Boolean);
    if (this.under || this.breath < 0.4) pg.breath(V(h.headPos.x, 0.35, h.headPos.z), this.breath);
    if (this.won4 > 0)
      pg.bubble(
        'found',
        this.crowned ? above.clone().add(V(0, 1.75, 0)) : above,
        row('swamp', S.found),
        dt,
        true,
        40,
      );
    else if (this.heron.mode === 'sit') {
      if (this.watched) pg.bubble('bird', above.clone().add(V(0, 1.75, 0)), ['heron', 'tick'], dt, false, 40);
    } else if (this.watched && !this.under && !thinking && f.mood !== 'aim') {
      const x = this.exposed;
      pg.mark(
        'eye',
        above,
        x.head < 0.05 && x.body < 0.1 ? 'eyeShut' : x.body < 0.3 && x.head < 0.6 ? 'eyeHalf' : 'eyeOpen',
        dt,
        1,
        68,
      );
    }
    // teaching: the neck is the only new word here, and that the bird bears tiptoe and nothing faster
    if (this.crowned && !this.under && !this.s.knows('heron'))
      pg.hint('heron', V(p.x, p.y + 0.2, p.z), ['keyC', 'arrow', 'heron'], dt, 74);
    if (
      f.mood === 'aim' &&
      h.sunk > 0.5 &&
      (f.heavy ? this.s.hints && this.counts.heavy < 3 : !this.under && this.counts.dodged < 2)
    )
      pg.bubble(
        f.heavy ? 'flee' : 'duck',
        V(h.headPos.x, Math.max(0.3, h.headPos.y) + 0.7, h.headPos.z),
        f.heavy ? ['net', 'down', 'me', 'arrow'] : [aim, 'down'],
        dt,
        false,
        72,
      );
    else if (i >= 0 && h.sunk > 0.5 && !this.bite) {
      /* at every one of them: they are far apart, and from above there is only a float to be seen */ const q = TRAPS[i]!;
      pg.shun(h.spheres.slice(0, 7), g.rig.cam);
      if (this.under) pg.hint('trap' + i, V(q.x, heightAt(q.x, q.z) + 1.5, q.z), [MOUTH_KEY], dt, 0, 0, true, true);
      else if (!known || this.breath > 0.95) pg.hint('dive', V(q.x + 0.5, 1.1, q.z), [aim, 'down'], dt, 0, 0, false, true);
    }
    if (this.choirOn && !S.found.includes('choir') && !this.watchedClose) {
      const m = V(PADS[0]!.x + 0.3, 1.0, PADS[0]!.z - 0.4),
        n = this.tune.n,
        next: Icon = this.tune.zone > 0 ? 'down' : 'up';
      /* what they have heard, what they want next, what is still to come; and over his head how it is done */ pg.bubble(
        'choir',
        m,
        Array.from({ length: SONG }, (_, q) => (q < n ? 'note' : q === n ? next : 'slot') as Icon),
        dt,
        false,
        56,
      );
      if (!this.speaking && f.mood !== 'aim' && (this.s.hints || n < 2))
        pg.bubble('sing' + next, above, [aim, next], dt, false, 58);
    }
    const td = Math.hypot(p.x - CROC.x, p.z - CROC.z),
      tt = V(CROC.x, 2.75, CROC.z);
    if (td < 11) {
      const n = S.pups.filter((t) => t === 2).length,
        egg = this.eggHere;
      /* what she wants, a tick for each that is back, and what it is worth */ if (n < 3)
        pg.bubble(
          'croc' + n,
          tt,
          [
            ...S.pups.map((_, q) => (q < n ? 'tick' : 'pup') as Icon),
            ...this.s.pick([], ['arrow', egg ? 'stone' : 'heart'] as Icon[]),
          ],
          dt,
          false,
          52,
        );
      /* and then that it is for him: with the hints shown in a picture, else only by her paw */ else if (this.s.hints && egg && this.eggFree)
        pg.bubble('crocegg', tt, ['stone', 'arrow', 'me'], dt, false, 52);
      else if (this.joy > 0) pg.mark('crocj', tt, 'heart', dt, 1, 66);
    }
    // where to, at the margin
    if (!f.hunting && !this.all && this.inside > 0.5) {
      if (S.pups.some((t) => t === 1)) pg.point(V(CROC.x, 0, CROC.z), 'croc', p);
      if (S.asked || known) {
        let q = -1,
          l = 1e9;
        TRAPS.forEach((w, n) => {
          const m = Math.hypot(w.x - p.x, w.z - p.z);
          if (!S.pups[n] && m < l) {
            l = m;
            q = n;
          }
        });
        if (q >= 0) pg.point(V(TRAPS[q]!.x, 0, TRAPS[q]!.z), 'pup', p);
      }
    }
  }
  private shoutT = 0;
  private get watchedClose() {
    return this.man.hunting;
  }
  /** has something to say that nothing else may cover */ get speaking() {
    return this.won4 > 0 || this.crowned;
  }
  /** on the bare page, after everything else: he is no fish */
  plate() {
    this.out.plate();
  }
  /** Captures and trials: nothing running, nothing to say. */
  mute() {
    this.out.stop();
    this.handT = this.cheer = 0;
    this.callT = 999;
    this.bite = null;
    this.gasp = this.joy = this.won4 = 0;
    this.breath = 1;
    this.man.reset();
    this.heron = {
      ...PERCH_TOP,
      yaw: 1,
      mode: 'perch',
      t: 0,
    };
    this.stillT = this.lens = this.stare = this.oldUp = 0;
    this.under = false;
  }
  report() {
    const f = this.man,
      S = this.s.S.swamp;
    return {
      ...this.counts,
      ...S,
      inside: +this.inside.toFixed(2),
      under: this.under,
      breath: +this.breath.toFixed(2),
      heron: this.heron.mode,
      still: +this.stillT.toFixed(1),
      out: this.out.t,
      fisher: {
        mood: f.mood,
        sus: +f.sus.toFixed(2),
        x: +f.x.toFixed(1),
        z: +f.z.toFixed(1),
        look: +f.look.toFixed(2),
        gx: +f.goal.x.toFixed(1),
        gz: +f.goal.z.toFixed(1),
        t: +f.t.toFixed(2),
      },
      exposed: this.exposed,
    };
  }
}
const eyeUp = (h: { neckY: number }) => h.neckY > -0.35;
