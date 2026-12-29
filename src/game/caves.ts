import { readFound, row, type Secret } from './secrets';
import * as THREE from 'three';
import type { Intent } from '../core/input';
import { flag, num, one, type Part } from '../core/read';
import { clamp, damp, smooth, wrapAngle } from '../core/rng';
import { PICTURES, U_SEEN } from '../render/materials';
import { U } from '../render/glsl';
import { MOUTH_KEY, type Icon } from '../ui/icons';
import {
  BED,
  BLOW,
  BATH,
  FIRE,
  FLAME,
  FLOOR,
  GEYSERS,
  HEARTH,
  SEAT,
  HERD,
  PRINTS,
  TOADSTOOLS,
  TOY,
  blowing,
  darkAt,
  tunnelAt,
} from '../world/stone';
import { edgeAt, heightAt } from '../world/terrain';
import { warmWater } from '../world/warmland';
import type { Body, Cast } from './cast';
import type { Jungle } from './jungle';
import type { Person } from './layout';
import { isFood, type Loot } from './loot';
import { Mural, TALE, TALE_X, type Shape } from './mural';
import poses from './poses.json';
import { Prop } from './props';
import type { HintFor, PutLamp, Region, Taker } from './region';
import type { Session } from './session';
import type { Swamp } from './swamp';
import { seg } from '../world/ground';
import { BOWL, HALL, INSIDE, PLUG, POOLSIDE, SHELF, STEPS, STUMP, VENT, VIEW, WALL, FALLS, INDOORS, NEAR_CAVES } from '../world/lines';
/** Every number that decides how the caves play. Nobody hunts him here. */
export const DEN = {
  /** from how near a fire throws his shadow: as far as the wall */ near: 16,
  /** so many times larger than he is it has to be to make a picture: close to the wall it is hardly larger */ grand: 1.5,
  /** how far off the outline he may be, m on the wall; how long he has to hold it */ fit: 1.3,
  hold: 1.0,
  /** the kitten: how far along the wall it hunts, how often it has to catch him to be his friend */ hunts: 13,
  catches: 4,
  /** nearer than this it sits on its toy */ mine: 2.3,
  /** a head this high on the wall is a monster */ monster: 7.6,
  /** how long a glowcap glows out in the world, from how far people see it */ glow: 45,
  lure: 17,
  /** seconds in the light of the fire without getting a picture right until he is told how */ lost: 20,
  /** their father has a word with whoever comes this near, m, or has him in the picture; and he has been seen at it for so many seconds before he goes to the wall */ scold: 10,
  no: 4.5,
  /** he comes at once if somebody has held a shadow in his outline for so long, s */ sees: 0.6,
  /** how fast the hall takes its colour when he steps in, m/s */ blooms: 7.5,
  /** seconds for each picture of the story */ page: 3.4,
  /** hours in the warm until the egg is done, if he does not lie down beside it */ warm: 20,
};
export interface CavesState {
  /** the hungry one at the mouth has been seen; has had his bread */ met: boolean;
  fed: boolean;
  entered: boolean;
  /** pictures finished, 0..3 */ poses: number;
  /** the children have had their story */ told: boolean;
  /** who lay in the way has made room */ open: boolean;
  /** the bowl of rock in the steam */ bowl: 'none' | 'egg' | 'hatched';
  /** hours the egg has lain there */ warm: number;
  /** the kitten likes him */ cat: boolean;
  seen: boolean;
  found: Secret<'caves'>[];
}
export const CAVES_PART: Part<CavesState> = {
  fresh: () => ({
    met: false,
    fed: false,
    entered: false,
    poses: 0,
    told: false,
    open: false,
    bowl: 'none',
    warm: 0,
    cat: false,
    seen: false,
    found: [],
  }),
  read: (s) => ({
    met: flag(s.met, false),
    fed: flag(s.fed, false),
    entered: flag(s.entered, false),
    poses: clamp(Math.floor(num(s.poses, 0)), 0, 3),
    told: flag(s.told, false),
    open: flag(s.open, false),
    bowl: one(s.bowl, ['none', 'egg', 'hatched'], 'none'),
    warm: num(s.warm, 0),
    cat: flag(s.cat, false),
    seen: flag(s.seen, false),
    found: readFound('caves', s.found),
  }),
};
const POSES = poses as Shape[],
  /** where one stands for each of them, and which way one looks */ SPOTS = [
    { x: 17.4, z: -101.4, way: -1 },
    { x: 20.0, z: -101.6, way: 1 },
    { x: 23.0, z: -101.8, way: 1 },
  ];
/** Not one of them wants to go to bed. */
const KIDS: Person[] = [0, 1, 2].map((i) => ({
  id: 'child' + i,
  kind: 'kid',
  size: [0.72, 0.64, 0.52][i]!,
  hair: ['HairKnot', 'HairMop', 'HairMop'][i]!,
  hairC: (
    [
      [0.42, 0.26, 0.18],
      [0.86, 0.5, 0.24],
      [0.9, 0.8, 0.5],
    ] as [number, number, number][]
  )[i]!,
  hideC: (
    [
      [0.5, 0.62, 0.56],
      [0.86, 0.7, 0.42],
      [0.78, 0.46, 0.34],
    ] as [number, number, number][]
  )[i]!,
  day: [],
  night: [],
}));
/** round the one who lies in the way, each with a finger in his ribs; and later on the mats, with their backs to the page and the wall before them */
const POKES = [
    { x: PLUG.x - 3.0, z: PLUG.z - 2.0 },
    { x: PLUG.x - 3.4, z: PLUG.z + 0.1 },
    { x: PLUG.x - 2.8, z: PLUG.z + 2.1 },
  ],
  /** each where he likes it, and turned as he likes it: not a row, and none before another. The smallest one is nearest to the fire */ MATS = [
    { x: 16.6, z: -98.0, yaw: Math.PI + 0.3 },
    { x: 15.7, z: -96.2, yaw: Math.PI - 0.12 },
    { x: 17.9, z: -95.8, yaw: Math.PI - 0.42 },
  ];
/** Their father. He paints what he sees, and he sees very little. */
const PAINTER: Person = {
  id: 'painter',
  kind: 'painter',
  size: 1.02,
  hair: 'HairMop',
  beard: 'BeardLong',
  hairC: [0.88, 0.86, 0.8],
  hideC: [0.72, 0.36, 0.24],
  day: [],
  night: [],
};
/** with the children, to one side of them, and not in front of the one they poke */ const FATHER = { x: PLUG.x - 5.9, z: PLUG.z + 1.4 };
/** He is not on guard. He is hungry, and he has sat down where the way is narrow. */
const HUNGRY: Person = {
  id: 'hungry',
  kind: 'hungry',
  size: 1.16,
  hair: 'HairMop',
  beard: 'BeardLong',
  hairC: [0.36, 0.25, 0.2],
  hideC: [0.86, 0.68, 0.34],
  day: [],
  night: [],
};
/** from the egg to the stump, and on */ const FELL = Math.atan2(STUMP.x - BOWL.x, STUMP.z - BOWL.z);
const POSTED = { x: 20.2, z: -86.0 },
  /** from there to his fire: clear of what has come down from the cliff, and round the flames */ HIS_WAY = [
    { x: 17.6, z: -82.2 },
    { x: 11.4, z: -79.4 },
    { x: 8.7, z: -80.4 },
    SEAT,
  ],
  /** where he lays the bread down, and how long he bends for it */ BREAD = { x: SEAT.x - 0.85, z: SEAT.z + 0.7, rest: 0.07 },
  BENDS = 0.9;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  /** where the kitten sits: behind its toy, not in it */ LAIR = {
    x: TOY.x + 0.15,
    z: TOY.z - 1.15,
  },
  /** where he stands before he lies back in the bath: his back comes to lie against its steep side */ SOAK = { x: BATH.x - 0.05, z: BATH.z };
/** the kitten sits beside whom it likes for so many seconds, then it sleeps */ const DOZES = 4;
type CatMode = 'sit' | 'stalk' | 'pounce' | 'back' | 'nap';
export class Caves implements Region {
  readonly name = 'caves';
  private body!: Body;
  private man!: Body;
  private ank!: Body;
  private kit!: Body;
  private specs!: Prop;
  private brush!: Prop;
  private wall!: Mural;
  /** 0..1, how much of him is in the hall */ dark = 0;
  /** his shadow, in numbers: where the head is on the wall, and how much larger than life */ shade = {
    on: false,
    x: 0,
    y: 0,
    v: 0,
    size: 1,
  };
  private fire = -1;
  private fireW = 0;
  /** he is behind the cliff */ private gone = 0;
  private isBehind() {
    const p = this.h.g.hero.pos;
    return p.z < (this.gone > 0.5 ? -86.2 : -87) && p.x < (this.gone > 0.5 ? 49 : 48);
  }
  /** 0..1, how much of the mountain is in the picture */ private awe = 0;
  private hold = 0;
  /** how well he fits the outline, 0..1 */ fit = 0;
  private fin = -1;
  private paintT = 9;
  private lost = 0;
  /** seconds since he stepped in and the hall began to take its colour, and from where; -1 before */ private bloom = { t: -1, x: 0, z: 0 };
  /** the father before he goes to the wall: seconds one has seen him shake his head, and how long a shadow has been in the outline */ private home = { on: false, no: 0, fits: 0 };
  /** where the parent stands at the wall, for which picture, and for how long the best place has been free again */ private stand = { x: NaN, n: -1, free: 0 };
  private artist = { x: 16.5, z: WALL + 1.3, yaw: Math.PI, act: 'pick', v: 0 };
  private kids: {
    b: Body;
    x: number;
    z: number;
    yaw: number;
    act: string;
    v: number;
    t: number;
    leg: number;
  }[] = [];
  /** seconds into the story, -1 before it */ private tale = -1;
  private panels = 0;
  private bowl!: Prop;
  private stump!: Prop;
  private stub!: Prop;
  /** the burnt stump: angle from upright and how fast it is falling, and where to. It lies as soon as the friend is his */ private fall =
    { a: 0, v: 0, yaw: 0 };
  private log = [1.1, 2.2].map(() => ({ x: -500, z: STUMP.z, r: 0.32, big: false, push: false }));
  private shell!: Prop;
  private lastClock = -1;
  private cat = {
    x: LAIR.x,
    z: LAIR.z,
    y: 0,
    yaw: 0.5,
    mode: 'sit' as CatMode,
    t: 0,
    n: 0,
    lost: 9,
  };
  private plug = { x: PLUG.x, z: PLUG.z, yaw: -1.15, k: 0, fear: 0 };
  private host = { ...POSTED, yaw: 0, act: 'stand', t: 0, belly: 5, leg: 0, /** seconds since he bent down with the bread */ put: 0 };
  /** only a picture of the bread: he has it, nobody can take it any more, and what he breaks off it */ private loaf!: Prop;
  private bite!: Prop;
  private door = { x: POSTED.x, z: POSTED.z, r: 2.6, big: true, push: false };
  private block = { x: PLUG.x, z: PLUG.z, r: 2.5, big: true, push: false };
  private side = [
    { x: PLUG.x + 0.3, z: PLUG.z + 2.9, r: 1.5, big: true, push: false },
    { x: PLUG.x + 0.3, z: PLUG.z - 2.9, r: 1.5, big: true, push: false },
  ];
  /** nobody walks over the geyser */ private hot = { x: VENT.x, z: VENT.z, r: VENT.keep.past, big: false, push: false };
  private soak = 0;
  /** seconds the bread has lain there */ private lay = 0;
  private runT = 0;
  private won = 0;
  private callT = 14;
  private look = 0;
  private heat = GEYSERS.map(() => false);
  private glowT = new Map<Loot, { t: number; away: number }>();
  private dab = -1;
  counts = { pounces: 0, poses: 0, secrets: 0, blows: 0, lures: 0 };
  constructor(
    private h: Session,
    private jungle: Jungle,
    private swamp: Swamp,
  ) {}
  private get S() {
    return this.h.S.caves;
  }
  load(cast: Cast) {
    const p = this.h.g.pipe;
    this.body = cast.person(PAINTER, p, 33);
    this.man = cast.person(HUNGRY, p, 34);
    this.ank = cast.anky(p);
    this.kit = cast.kitten(p);
    this.specs = new Prop(p, 'specs');
    this.brush = new Prop(p, 'brush');
    this.wall = new Mural();
    this.bowl = new Prop(p, 'bowl');
    this.stump = new Prop(p, 'stump');
    this.stub = new Prop(p, 'stub');
    this.shell = new Prop(p, 'shell');
    this.loaf = new Prop(p, 'bread');
    this.bite = new Prop(p, 'bread');
    KIDS.forEach((k, i) =>
      this.kids.push({
        b: cast.person(k, p, 35 + i),
        ...POKES[i]!,
        yaw: 1.5,
        act: 'poke',
        v: 0,
        t: 9,
        leg: 3,
      }),
    );
    this.h.g.hero.obstacles.push(this.block, this.door, this.hot, ...this.side, { ...STUMP, big: true, push: false }, ...this.log, {
      ...BOWL,
      r: 1.05,
      big: true,
      push: false,
    });
  }
  /** a game saved where rock is now, or where somebody lies: back to the mouth of the hall */ shelter(
    x: number,
    z: number,
  ): [number, number] {
    /* nobody wakes up on the geyser */ if (Math.hypot(x - VENT.x, z - VENT.z) < VENT.keep.at + 0.9) return [VENT.x - VENT.keep.at - 1.6, VENT.z];
    /* on the short way down there used to be: rock and forest now. To the pool under the fall, outside in any case */ if (
      z < SHELF.z &&
      z > INDOORS.z - 4 &&
      x > SHELF.x &&
      /* one may walk nearly everywhere there now, so ask whether he stands in something */ (edgeAt(x, z) > 0.2 || this.h.g.world.obstacles.some((o) => !o.push && Math.hypot(o.x - x, o.z - z) < o.r + 0.5))
    )
      return [POOLSIDE.x, POOLSIDE.z];
    const S = this.S,
      lies = S.open ? BED : PLUG;
    return z < INDOORS.z &&
      x > INDOORS.x0 &&
      x < INDOORS.x1 &&
      (edgeAt(x, z) > -0.4 || Math.hypot(x - lies.x, z - lies.z) < 3.3 || Math.hypot(x - FIRE.x, z - FIRE.z) < 2)
      ? [INSIDE.x, INSIDE.z]
      : [x, z];
  }
  settle() {
    this.redraw();
    Object.assign(this.host, this.S.fed ? { ...SEAT, t: 99, leg: HIS_WAY.length, put: 9 } : { ...POSTED, t: 0, leg: 0, put: 0 });
    this.door.x = this.S.fed ? -500 : POSTED.x;
    this.plug.k = this.S.open ? 1 : 0;
    this.movePlug();
    /* as if he had come straight from the egg */ const down = this.h.S.jungle.pal === 'ally';
    this.fall = { a: down ? this.lying(FELL) : 0, v: 0, yaw: FELL };
    this.layLog();
    this.lastClock = this.h.g.clock;
    this.tale = -1;
    this.fin = -1;
    this.kids.forEach((k, i) => Object.assign(k, i < this.S.poses ? MATS[i] : POKES[i], { t: 9, leg: 3 }));
    this.bloom.t = -1;
    this.home = { on: !this.S.poses && !this.S.told, no: 0, fits: 0 };
    Object.assign(this.artist, this.home.on ? FATHER : { x: 16.5, z: WALL + 1.3 });
    const h = this.h.g.hero.pos;
    this.dark = darkAt(h.x, h.z);
    U_SEEN.value = this.S.seen ? 1 : 0;
    this.gone = this.isBehind() ? 1 : 0;
    this.cat.mode = this.S.cat ? 'nap' : 'sit';
  }
  private redraw() {
    const n = this.S.poses;
    this.panels = this.S.told ? TALE.length : this.tale < 0 ? 0 : clamp(Math.ceil(this.tale / DEN.page), 0, TALE.length);
    this.wall.paint(POSES.slice(0, n), POSES[n] ?? null, this.S.found.includes('prints'), this.panels);
  }
  private movePlug() {
    const q = this.plug,
      k = smooth(0, 1, q.k);
    q.x = PLUG.x + (BED.x - PLUG.x) * k;
    q.z = PLUG.z + (BED.z - PLUG.z) * k;
    /* once round himself first, as they all do */ q.yaw = -1.15 + 0.75 * k + 6.2832 * smooth(0, 0.7, q.k);
    this.block.x = q.x;
    this.block.z = q.z;
    this.block.r = 2.5 - 0.3 * k;
    for (const s of this.side) s.x = k > 0.3 ? -500 : PLUG.x + 0.3;
  }
  readonly busy = false;
  readonly midway = false;
  get room() {
    return 3.2 * this.dark + 5 * this.look + 8 * this.awe;
  }
  get tilt() {
    return 7 * this.dark + 17 * this.look + 20.5 * this.awe;
  }
  get rise() {
    return 8.2 * this.awe;
  }
  get speaking() {
    /* and in the bath he has nothing on his mind */ return this.won > 0 || !!this.h.g.hero.bath;
  }
  steer(it: Intent) {
    return this.dab >= 0 ? { ...it, moveX: 0, moveY: 0 } : it;
  }
  /** the kitten's toy, as long as the kitten is on it */
  guards(l: Loot) {
    return l.spot.id === 'glow' && l.at === 'place' && this.catHas;
  }
  private get catHas() {
    return !this.S.cat && Math.hypot(this.cat.x - TOY.x, this.cat.z - TOY.z) < DEN.mine;
  }
  press() {
    const p = this.h.g.hero.pos;
    if (this.bathe()) return true;
    if (this.S.found.includes('prints') || Math.hypot(p.x - PRINTS.x - 1.2, p.z - PRINTS.z) > 4.2 || this.h.carry) return false;
    this.dab = 0;
    this.h.did('nose');
    return true;
  }
  /** In the warm water he lies down on his back, and gets up again. Nobody tells him, and it is good for nothing. */
  private bathe() {
    const h = this.h.g.hero;
    if (h.bath) {
      h.bath = null;
      return true;
    }
    if (h.bathS > 0) return true;
    /* whatever lies in the water comes first, or he could never get it out again */ if (Math.hypot(h.pos.x - BATH.x, h.pos.z - BATH.z) > BATH.r - 0.3 || h.pace > 0.6 || this.h.nearest()?.ok) return false;
    h.bath = { ...SOAK, yaw: -Math.PI / 2, level: warmWater(SOAK.x, SOAK.z) };
    h.sighNow();
    return true;
  }
  /** melon? he has had melon for three weeks */ refuse(l: Loot) {
    const p = this.h.g.hero.pos,
      q = this.host;
    if (!this.S.fed && isFood(l.kind) && l.kind !== 'bread' && Math.hypot(p.x - q.x, p.z - q.z) < 7)
      this.h.page.puff('bread', V(q.x, FLOOR + 2.6, q.z), 1.8);
  }
  wants(l: Loot): Taker | null {
    const p = this.h.g.hero.pos,
      q = this.host;
    if (!this.S.fed && Math.hypot(p.x - q.x, p.z - q.z) < 7 && isFood(l.kind)) {
      if (l.kind !== 'bread') return null;
      return {
        to: 'hungry',
        at: V(q.x, FLOOR + 1.35, q.z + 0.5),
        low: false,
        as: 'gone',
        done: () => {
          this.S.fed = true;
          this.S.met = true;
          q.t = 0;
          this.h.step('bread');
          for (let i = 0; i < 3; i++) this.h.page.puff('heart', V(q.x + (i - 1) * 0.5, FLOOR + 2.4, q.z), 1.4 + 0.3 * i);
        },
      };
    }
    if (l.kind !== 'stone' || this.S.bowl !== 'none' || Math.hypot(p.x - BOWL.x, p.z - BOWL.z) > 5.5) return null;
    return {
      to: 'bowl',
      at: V(BOWL.x, heightAt(BOWL.x, BOWL.z) + 0.55, BOWL.z),
      low: true,
      as: 'dome',
      done: () => {
        this.S.bowl = 'egg';
        this.S.warm = 0;
        this.h.step('egg in the warm');
        this.h.think(['stone', 'plus', 'moon'], 7, ['stone', 'heart']);
        for (let i = 0; i < 3; i++)
          this.h.page.puff('heart', V(BOWL.x + (i - 1) * 0.5, 1.2 + heightAt(BOWL.x, BOWL.z), BOWL.z), 1.4 + 0.3 * i);
      },
    };
  }
  private find(id: Secret<'caves'>) {
    if (this.S.found.includes(id)) return;
    this.S.found.push(id);
    this.counts.secrets++;
    this.won = 6;
    this.h.g.bus.emit('secret.found', { id });
    this.h.step('secret ' + id);
    const p = this.h.g.hero.headPos;
    for (let i = 0; i < 4; i++) this.h.page.puff('star', V(p.x + (i - 1.5) * 0.4, p.y + 0.3, p.z), 1 + i * 0.25);
    this.h.save();
  }
  private get near() {
    const p = this.h.g.hero.pos;
    return p.z < NEAR_CAVES.z && p.x > NEAR_CAVES.x;
  }
  // ---------------------------------------------------------------- every step
  update(dt: number) {
    const { g } = this.h,
      h = g.hero,
      p = h.pos,
      sp = Math.hypot(h.vel.x, h.vel.z),
      was = this.dark;
    this.dark = darkAt(p.x, p.z);
    const f = g.rig.focus;
    U.uCave.value = smooth(0.1, 0.9, Math.max(darkAt(f.x, f.z), tunnelAt(f.x, f.z)));
    this.gone = damp(this.gone, this.isBehind() ? 1 : 0, 6, dt);
    U.uGone.value = this.gone < 0.01 ? 0 : this.gone > 0.99 ? 1 : this.gone;
    PICTURES.uDone.value = this.hold > 0 && this.paintT > 0.2 ? clamp(this.hold / DEN.hold) : 0;
    if (this.dark > 0.5 !== was > 0.5)
      g.bus.emit('region.enter', {
        region: this.dark > 0.5 ? 'caves' : 'steps',
      });
    /* once he is in, the whole hall takes its colour, out from him: the old man's chalk is white, and on bare paper nobody sees it (user, 2026-12-29) */ const o = this.bloom;
    if (o.t < 0 && this.dark > 0.5) Object.assign(o, { t: 0, x: p.x, z: p.z });
    if (o.t >= 0 && o.t < 5) {
      o.t += dt;
      g.world.reveal.flood(o.x, o.z, 2 + DEN.blooms * o.t, [0, 43, -112, -85], (x, z) => (1 - smooth(11.5, 14.5, seg(x, z, HALL.a, HALL.b))) * smooth(-85.5, -88.5, z), dt);
    }
    if (this.dark > 0.5 && !this.S.entered) {
      this.S.entered = true;
      this.h.step('caves');
      this.h.save();
    }
    this.won = Math.max(0, this.won - dt);
    this.light(dt);
    this.glow(dt);
    if (!this.S.entered) this.call(dt);
    this.brood();
    if (!this.near) return this.hide();
    this.steam(dt);
    this.topple(dt);
    this.shadow(dt);
    this.pose(dt);
    this.children(dt);
    this.telling(dt);
    this.hungry(dt);
    this.kitten(dt);
    this.gate(dt);
    this.quiet(dt, sp);
    this.draw_(dt);
  }
  /** Without bread he stays where he is; with it he goes and sits by his fire, and everything is all right. */
  private hungry(dt: number) {
    const q = this.host,
      p = this.h.g.hero.pos,
      d = Math.hypot(p.x - q.x, p.z - q.z);
    q.t += dt;
    const turn = (to: number, k: number) => (q.yaw = wrapAngle(q.yaw + wrapAngle(to - q.yaw) * (1 - Math.exp(-k * dt))));
    if (!this.S.fed) {
      /* left lying anywhere near him it does not lie there for long */ const l = this.h.thing('loaf');
      this.lay = l.at === 'ground' && Math.hypot(l.p.x - q.x, l.p.z - q.z) < 7.5 ? this.lay + dt : 0;
      if (this.lay > 4) {
        l.vanish();
        this.S.fed = this.S.met = true;
        q.t = 0;
        this.h.step('bread');
        this.h.page.puff('heart', V(q.x, FLOOR + 2.4, q.z), 1.6);
        this.h.save();
        return;
      }
      if (d < 9 && !this.S.met) {
        this.S.met = true;
        this.h.step('hungry');
        this.h.save();
      }
      turn(d < 11 ? clamp(Math.atan2(p.x - q.x, p.z - q.z), -1.2, 1.2) : 0.15, 4);
      q.belly -= dt;
      if (q.belly < 0) {
        q.belly = 6.5;
        if (d < 14) this.h.g.bus.emit('belly.rumble', { x: q.x, z: q.z });
      }
      q.act =
        this.h.carry?.kind === 'bread' && d < 9
          ? 'hop'
          : q.belly > 5
            ? 'scratch'
            : d < 6
              ? 'shrug'
              : q.belly < 2
                ? 'sniff'
                : 'stand';
      return;
    }
    this.door.x = -500;
    if (q.t < 1.6) {
      q.act = 'hop';
      return;
    }
    const via = HIS_WAY[q.leg];
    if (!via) {
      q.put += dt;
      turn(q.put < BENDS ? Math.atan2(BREAD.x - q.x, BREAD.z - q.z) : 0.95, 5);
      q.act = q.put < BENDS ? 'pick' : q.t < 26 ? 'eat' : d < 6 ? 'sitwave' : 'sit';
      return;
    }
    const dx = via.x - q.x,
      dz = via.z - q.z,
      D = Math.hypot(dx, dz);
    if (D < 0.1) {
      q.leg++;
      return;
    }
    const v = Math.min(D, 2.1 * dt);
    q.x += (dx / D) * v;
    q.z += (dz / D) * v;
    turn(Math.atan2(dx, dz), 8);
    q.act = 'carry';
  }
  /** The egg counts the hours, wherever he is. What comes out of it is the camp's story. */
  private brood() {
    const S = this.S,
      c = this.h.g.clock,
      dh = (c - this.lastClock + 24) % 24,
      p = this.h.g.hero.pos;
    this.lastClock = c;
    if (S.bowl === 'hatched' && this.h.thing('stone').at !== 'gone') this.h.thing('stone').vanish();
    if (S.bowl !== 'egg') return;
    if (dh < 12) S.warm += dh;
    if (S.warm > DEN.warm && Math.hypot(p.x - BOWL.x, p.z - BOWL.z) > 30) S.bowl = 'hatched';
  }
  /** The children: one after the other they leave the poor fellow alone. */
  private children(dt: number) {
    const S = this.S,
      T = this.h.g.time,
      p = this.h.g.hero.pos;
    this.kids.forEach((k, i) => {
      const come = i < S.poses,
        /* not behind his back: along the wall, between him and his picture, one hop there, and round the fire to the mats */ x =
          clamp(p.x, 15, 22),
        way = [{ x: x + 4.6, z: -104.2 }, { x: x - 0.6, z: -104.9 }, { x: Math.min(x - 4.4, 14.4), z: -100.6 }, MATS[i]!];
      /* behind the two who sit there already */ if (i === 2) way[2] = { x: 14.0, z: -94.8 };
      if (!come) k.leg = 0;
      const to = come ? way[k.leg]! : POKES[i]!,
        dx = to.x - k.x,
        dz = to.z - k.z,
        d = Math.hypot(dx, dz),
        turn = (a: number) => (k.yaw = wrapAngle(k.yaw + wrapAngle(a - k.yaw) * (1 - Math.exp(-8 * dt))));
      k.t += dt;
      k.v = 0;
      if (d > 0.12) {
        if (come && k.t > 60) k.t = 0;
        if (k.t < 0.7) {
          k.act = 'hop';
          return;
        }
        k.v = Math.min(5.4, d / dt);
        k.x += (dx / d) * k.v * dt;
        k.z += (dz / d) * k.v * dt;
        k.act = 'run';
        turn(Math.atan2(dx, dz));
        return;
      }
      if (come && k.leg < 3) {
        if (k.leg === 1) {
          k.t = 0;
          turn(0);
          this.h.page.puff('heart', V(k.x, FLOOR + 1.7, k.z), 1.2);
        }
        k.leg++;
        return;
      }
      k.t = 99;
      if (!come) {
        turn(Math.atan2(PLUG.x - k.x, PLUG.z - k.z));
        k.act = (T * 0.35 + i * 0.37) % 1 < 0.72 ? 'poke' : 'hop';
        return;
      }
      const awake = !S.told || (i === 2 && !this.cosy);
      turn(S.told && awake && Math.hypot(p.x - k.x, p.z - k.z) < 7 ? Math.atan2(p.x - k.x, p.z - k.z) : MATS[i]!.yaw);
      k.act = awake ? 'sit' : 'sleep';
    });
  }
  /** the kitten lies beside the smallest */ private get cosy() {
    return this.S.cat && this.S.found.includes('cosy');
  }
  /** Five pictures and as many sighs, and nobody has to hold still for them. */
  private telling(dt: number) {
    const S = this.S;
    if (S.poses < 3 || S.told || this.fin >= 0 || this.dark < 0.3) return;
    this.tale = Math.max(0, this.tale) + dt;
    if (Math.ceil(this.tale / DEN.page) !== this.panels && this.panels < TALE.length) {
      this.redraw();
      this.h.page.puff('brush', V(this.artist.x, 2.4, this.artist.z), 1);
    }
    if (this.tale < DEN.page * TALE.length + 1) return;
    S.told = true;
    this.h.step('story');
    this.h.think(['croc', 'arrow', 'stone', 'arrow', 'volcano'], 8);
    this.h.save();
  }
  /** The water is heard at home. */
  private call(dt: number) {
    const p = this.h.g.hero.pos;
    this.callT -= dt;
    if (this.callT > 0 || this.h.chased || this.h.busy || this.h.gray) return;
    this.callT = 31;
    if (Math.hypot(p.x - STEPS.x, p.z - STEPS.z) < 62) {
      this.h.page.ring(FALLS.x, 3, FALLS.z, 'falls');
      this.h.g.bus.emit('water.falls', { x: FALLS.x, z: FALLS.z });
    }
  }
  /** the angle at which its top is on the ground, on whatever slope */
  private lying(yaw: number) {
    const y = heightAt(STUMP.x, STUMP.z) + 0.3,
      t = heightAt(STUMP.x + Math.sin(yaw) * 3, STUMP.z + Math.cos(yaw) * 3) + 0.26;
    return Math.PI / 2 + Math.atan2(y - t, 3);
  }
  private layLog() {
    const q = this.fall,
      down = q.a > 1.2;
    this.log.forEach((l, i) => {
      l.x = down ? STUMP.x + Math.sin(q.yaw) * 1.1 * (i + 1) : -500;
      l.z = STUMP.z + Math.cos(q.yaw) * 1.1 * (i + 1);
    });
  }
  /** Slowly at first, then all at once, and it bounces a little. */
  private topple(dt: number) {
    const q = this.fall,
      hit = this.jungle.felled;
    if (!hit) return;
    if (!q.a) Object.assign(q, { a: 0.06, v: 0.5, yaw: hit.yaw });
    const end = this.lying(q.yaw);
    q.v += 7.5 * Math.sin(Math.min(q.a, 1.57)) * dt;
    q.a += q.v * dt;
    if (q.a < end) return;
    q.a = end;
    if (q.v > 1) {
      this.h.loud(STUMP.x, STUMP.z, 14);
      for (let i = 1; i < 4; i++)
        this.h.page.puff(
          'star',
          V(STUMP.x + Math.sin(q.yaw) * i, 0.8 + heightAt(STUMP.x, STUMP.z), STUMP.z + Math.cos(q.yaw) * i),
          0.9,
        );
      this.layLog();
      q.v *= -0.22;
    } else this.jungle.felled = null;
  }
  private steam(dt: number) {
    {
      const { pos, yaw } = this.h.g.hero,
        dx = VENT.x - pos.x,
        dz = VENT.z - pos.z,
        d = Math.hypot(dx, dz) || 1,
        { at, past } = VENT.keep;
      this.hot.r = past + (at - past) * Math.abs((Math.sin(yaw) * dx + Math.cos(yaw) * dz) / d) ** 1.5 * smooth(8, 6, d);
    }
    /* the egg takes all the warmth of the stones: they steam no more */ const off = this.S.bowl === 'none' ? 0 : 1;
    U.uBrood.value = Math.abs(off - U.uBrood.value) < 0.02 ? off : damp(U.uBrood.value, off, 1.6, dt);
    const T = this.h.g.time,
      p = this.h.g.hero.pos;
    GEYSERS.forEach((q, i) => {
      const t = blowing(i, T),
        on =
          t < BLOW &&
          /* and none of it goes up in front of him */ (this.heat[i] ||
            p.z > q.z - 0.5 ||
            Math.hypot(q.x - p.x, q.z - p.z) > (Math.abs(q.x - p.x) < 3.5 ? 13 : 7.5));
      U.uBlow.value[i] = on ? t : 99;
      if (on && !this.heat[i]) {
        this.counts.blows++;
        this.h.g.bus.emit('geyser.blow', { x: q.x, z: q.z });
        const l = this.h.thing('stone');
        if (l.at === 'ground' && Math.hypot(q.x - l.p.x, q.z - l.p.z) < 2.9) {
          /* too much of a good thing: up it goes, and comes down beside the bowl */ l.p.set(BOWL.x - 3.4, 8, BOWL.z + 1.2);
          l.fall = 0;
          this.h.page.puff('ask', V(q.x, 2.4 + heightAt(q.x, q.z), q.z), 1.6);
        }
        if (Math.hypot(q.x - p.x, q.z - p.z) < 3) this.h.g.hero.sighNow();
      }
      this.heat[i] = on;
    });
  }
  /** The fire throws his shadow. */
  private light(dt: number) {
    const { g } = this.h,
      p = g.hero.pos,
      stay = this.dark > 0.4 && Math.hypot(FIRE.x - p.x, FIRE.z - p.z) < DEN.near;
    if (stay || this.fireW < 0.03) this.fire = stay ? 0 : -1;
    this.fireW = damp(this.fireW, stay ? 1 : 0, stay ? 14 : 26, dt);
    if (this.fire < 0) {
      U.uFire.value.w = 0;
      g.pipe.fire = null;
      return;
    }
    const q = FIRE,
      T = g.time;
    (g.pipe.fire ??= V()).set(
      q.x + 0.018 * Math.sin(T * 11) + 0.012 * Math.sin(T * 17.3),
      FLOOR + FLAME + 0.02 * Math.sin(T * 13.1),
      q.z,
    );
    U.uFire.value.set(g.pipe.fire.x, g.pipe.fire.y, g.pipe.fire.z, this.fireW);
  }
  /** where a point of him falls on the painted wall; null when it falls elsewhere */
  cast(x: number, y: number, z: number) {
    const q = FIRE;
    if (this.fire < 0 || z > q.z - 0.6) return null;
    const k = (WALL - q.z) / (z - q.z),
      Y = FLOOR + FLAME;
    return { x: q.x + (x - q.x) * k, y: Y + (y - Y) * k - FLOOR, k };
  }
  private shadow(dt: number) {
    const e = this.h.g.hero.headPos,
      c = this.fireW > 0.5 ? this.cast(e.x, e.y, e.z) : null,
      s = this.shade;
    if (!c || c.x < 2 || c.x > 42) {
      s.on = false;
      s.v = 0;
      return;
    }
    s.v = s.on ? damp(s.v, Math.hypot(c.x - s.x, c.y - s.y) / Math.max(dt, 1e-3), 6, dt) : 0;
    s.on = true;
    s.x = c.x;
    s.y = c.y;
    s.size = c.k;
  }
  /** his whole shadow as discs on the wall: for measuring outlines, and for comparing with them */
  outline(): Shape | null {
    const h = this.h.g.hero,
      s = h.spheres,
      out: Shape = [];
    for (const i of [11, 6, 0, 1, 2, 4, 5]) {
      const q = s[i]!,
        c = this.cast(q.x, q.y, q.z);
      if (!c) return null;
      out.push([
        c.x,
        c.y,
        (
          {
            11: 0.12,
            6: 0.3,
            0: 0.72,
            1: 0.8,
            2: 0.7,
            4: 0.33,
            5: 0.36,
          } as Record<number, number>
        )[i]! * c.k,
      ]);
    }
    const m = V().setFromMatrixPosition(h.mouth),
      n = this.cast(m.x, m.y + 0.08, m.z);
    if (!n) return null;
    out.push([n.x, n.y, 0.22 * n.k]);
    for (const i of [7, 8, 9, 10]) {
      const c = this.cast(s[i]!.x, s[i]!.y, s[i]!.z);
      if (!c) return null;
      out.push([c.x, c.y, 0.27 * c.k]);
    }
    return out;
  }
  /** He holds the pose, the old man paints. */
  private pose(dt: number) {
    const want = POSES[this.S.poses];
    this.paintT += dt;
    if (this.shade.on && want) this.lost += dt;
    if (this.fin >= 0) {
      this.fin += dt;
      PICTURES.uRun.value += dt * 8;
      if (this.fin > 5) this.fin = -1;
    }
    const a = this.artist,
      turn = (to: number) => (a.yaw = wrapAngle(a.yaw + wrapAngle(to - a.yaw) * (1 - Math.exp(-9 * dt)))),
      to = (x: number, z: number) => {
        const dx = x - a.x,
          dz = z - a.z,
          d = Math.hypot(dx, dz);
        /* whoever stands does not set out for a hand's breadth, and whoever walks gets there */ if (d < (a.v > 0 ? 0.05 : 0.3)) {
          a.v = 0;
          return true;
        }
        a.v = Math.min(d > (a.v > 3 ? 1.5 : 5) ? 5.2 : 1.3, d / dt);
        a.x += (dx / d) * a.v * dt;
        a.z += (dz / d) * a.v * dt;
        turn(Math.atan2(dx, dz));
        a.act = a.v > 2 ? 'run' : 'walk';
        return false;
      };
    if (!want) {
      this.fit = 0;
      const telling = !this.S.told && this.fin < 0;
      /* along the wall as the story goes on */ if (!to(telling ? TALE_X[Math.max(0, this.panels - 1)]! - 1.4 : 25.2, WALL + 1.3))
        return;
      a.act = this.fin >= 0 ? 'hop' : telling ? 'pick' : Math.sin(this.h.g.time * 0.3) > 0 ? 'look' : 'sit';
      turn(this.fin >= 0 ? 0 : telling ? Math.PI : -0.5);
      return;
    }
    const me = this.shade.on ? this.outline() : null;
    let k = 0;
    /* whoever stands at the wall has a small one, and the old man goes on waiting */ if (me && this.shade.size >= DEN.grand) {
      const off = (i: number) => Math.hypot(me[i]![0] - want[i]![0], me[i]![1] - want[i]![1]);
      k = clamp(1.6 - (0.45 * off(6) + 0.35 * off(3) + 0.2 * off(5)) / DEN.fit);
    }
    if (this.home.on && this.scolds(dt, k)) return;
    this.fit = damp(this.fit, k, 7, dt);
    this.hold = k >= 0.6 ? this.hold + dt : Math.max(0, this.hold - dt * 0.8);
    /* beside the outline, never in front of it */ const x0 = Math.max(...want.map((q) => q[0])) + 1.7,
      h = this.h.g.hero,
      nose = h.pos.x + Math.sin(h.yaw) * 1.4,
      tail = h.pos.x - Math.sin(h.yaw) * 1.8,
      lo = Math.min(nose, tail, h.headPos.x) - 1.2,
      hi = Math.max(nose, tail, h.headPos.x) + 1.2,
      st = this.stand,
      hidden = (x: number, by: number) => x > lo - by && x < hi + by;
    /* one place, and that is kept: following his every move the parent slid along the wall (user, 2026-12-29) */ if (st.n !== this.S.poses) Object.assign(st, { x: x0, n: this.S.poses, free: 0 });
    st.free = st.x !== x0 && !hidden(x0, 0.6) ? st.free + dt : 0;
    if (st.free > 1.5) st.x = x0;
    /* out from behind him, to whichever side is nearer, and a step further than need be */ if (hidden(st.x, -0.4))
      st.x = a.x - lo < hi - a.x && lo > 9.6 ? lo - 0.6 : hi + 0.6;
    if (to(st.x, WALL + 1.3)) {
      turn(Math.PI + (this.shade.on ? 0.55 : 0.25));
      a.act = this.hold > 0 ? 'pick' : this.paintT < 3 ? 'hop' : this.shade.on ? 'peer' : 'look';
    }
    if (this.hold < DEN.hold) return;
    this.hold = 0;
    this.paintT = this.lost = 0;
    this.S.poses++;
    this.counts.poses++;
    this.h.g.bus.emit('mural.pose', { n: this.S.poses });
    this.h.step(`pose ${this.S.poses}`);
    for (let i = 0; i < 3; i++) this.h.page.puff(i % 2 ? 'star' : 'heart', V(a.x + i * 0.4, 2.6, a.z), 1.5);
    this.redraw();
    if (this.S.poses === 3) {
      this.fin = 0;
      this.h.step('great picture');
    }
    this.h.save();
  }
  /** He shouts at the children, and they do not listen. Whoever comes near gets a no from him too; then he sees that neck on the wall, and it is like a brush. */
  private scolds(dt: number, fits: number) {
    const a = this.artist,
      q = this.home,
      p = this.h.g.hero.pos,
      v = V(a.x, FLOOR + 1, a.z).project(this.h.g.rig.cam),
      seen = this.dark > 0.5 && Math.abs(v.x) < 0.85 && Math.abs(v.y) < 0.85 && v.z < 1,
      no = seen || (this.dark > 0.5 && Math.hypot(p.x - a.x, p.z - a.z) < DEN.scold),
      turn = (to: number) => (a.yaw = wrapAngle(a.yaw + wrapAngle(to - a.yaw) * (1 - Math.exp(-8 * dt))));
    a.v = 0;
    /* only what the player can see counts: whoever walks the other way first finds him there all the same (user, 2026-12-29) */ if (seen) q.no += dt;
    q.fits = fits >= 0.6 ? q.fits + dt : 0;
    if (q.no > DEN.no || q.fits > DEN.sees) {
      q.on = false;
      return false;
    }
    if (no) {
      turn(Math.atan2(p.x - a.x, p.z - a.z));
      a.act = 'scold';
    } else {
      turn(Math.atan2(POKES[1]!.x - a.x, POKES[1]!.z - a.z));
      a.act = (this.h.g.time * 0.4) % 1 < 0.6 ? 'alarm' : 'shrug';
    }
    return true;
  }
  /** A shadow that moves is prey. */
  private kitten(dt: number) {
    const c = this.cat,
      s = this.shade,
      p = this.h.g.hero.pos;
    c.t += dt;
    const prey = s.on && s.y > 0 && Math.abs(s.x - TOY.x) < DEN.hunts;
    c.lost = prey && s.v > 0.35 ? 0 : c.lost + dt;
    const go = (x: number, z: number, v: number) => {
      const dx = x - c.x,
        dz = z - c.z,
        d = Math.hypot(dx, dz);
      if (d < 0.12) return true;
      let a = Math.atan2(dx, dz);
      const q = Math.min(d, v * dt),
        /* the fire: how far ahead, and how far to the side */ fx = FIRE.x - c.x,
        fz = FIRE.z - c.z,
        on = (fx * dx + fz * dz) / d,
        by = (fx * dz - fz * dx) / d,
        F = Math.hypot(fx, fz);
      /* round it, along the edge of its stones and a little more */ if (on > 0 && on < d && Math.abs(by) < 2.1)
        a = Math.atan2(fx, fz) - (Math.sign(by) || 1) * Math.asin(clamp(2.1 / Math.max(F, 2.1)));
      c.x += Math.sin(a) * q;
      c.z += Math.cos(a) * q;
      c.yaw = wrapAngle(c.yaw + wrapAngle(a - c.yaw) * (1 - Math.exp(-9 * dt)));
      return false;
    };
    const set = (m: CatMode) => {
        c.mode = m;
        c.t = 0;
      },
      foot = WALL + 1.0;
    c.y = 0;
    switch (c.mode) {
      case 'nap':
      case 'sit': {
        const bed = MATS[2]!;
        if (this.cosy) {
          if (Math.hypot(bed.x - c.x, bed.z - c.z) > 1.4) set('back');
        } else if (c.lost < 0.1 && c.t > (c.mode === 'nap' ? 3 : 0.8)) set('stalk');
        else if (this.S.cat && this.S.told && Math.hypot(p.x - bed.x, p.z - bed.z) < 7 && c.t > 1.5) set('back');
        else if (this.S.cat && this.dark > 0.5 && Math.hypot(p.x - c.x, p.z - c.z) > 5 && c.t > 6) set('back');
        else c.yaw = wrapAngle(c.yaw + wrapAngle(Math.atan2(p.x - c.x, p.z - c.z) - c.yaw) * (1 - Math.exp(-2 * dt)));
        break;
      }
      case 'stalk':
        if (c.lost > 3.2) return set('back');
        /* beside the shadow of his head, on the side away from him */ const tx = s.x + 0.9 * (Math.sign(s.x - p.x) || 1);
        if (
          go(tx, foot, 5.2 - 3.2 * smooth(2.4, 0.8, Math.abs(tx - c.x))) ||
          (Math.abs(tx - c.x) < 0.5 && Math.abs(c.z - foot) < 0.3)
        ) {
          c.yaw = wrapAngle(c.yaw + wrapAngle(Math.PI - c.yaw) * (1 - Math.exp(-8 * dt)));
          if (c.t > 1.1 && s.on) set('pounce');
        }
        break;
      case 'pounce': {
        const k = clamp((c.t - 0.35) / 0.75);
        c.yaw = Math.PI;
        c.y = Math.sin(k * Math.PI) * Math.min(2.5, 0.6 + 0.35 * s.y);
        c.z = foot - 0.45 * Math.sin(k * Math.PI);
        if (c.t > 1.5) {
          c.n++;
          this.counts.pounces++;
          this.h.g.bus.emit('kitten.pounce', { n: c.n });
          this.h.page.puff(c.n % 2 ? 'star' : 'ask', V(c.x, 1.5, c.z), 1);
          if (c.n >= DEN.catches && !this.S.cat) {
            this.S.cat = true;
            this.h.step('kitten');
            for (let i = 0; i < 3; i++) this.h.page.puff('heart', V(c.x + (i - 1) * 0.4, 1.4, c.z), 1.3 + 0.3 * i);
            this.h.save();
          }
          set('stalk');
        }
        break;
      }
      case 'back': {
        if (c.lost < 0.1 && !this.cosy && !(this.S.cat && this.S.told)) return set('stalk');
        /* home to its toy; later to him; and in the end to somebody small enough */ const bed = MATS[2]!,
          small = this.S.cat && this.S.told && (this.cosy || Math.hypot(p.x - bed.x, p.z - bed.z) < 7);
        const h = small
          ? /* behind him, seen from the fire's side: its head would hide him */ { x: bed.x + 0.55, z: bed.z - 1.15 }
          : this.S.cat
            ? {
                x: p.x - 1.9 * Math.cos(this.h.g.hero.yaw),
                z: p.z + 1.9 * Math.sin(this.h.g.hero.yaw) + 0.5,
              }
            : LAIR;
        const to = darkAt(h.x, h.z) > 0.5 ? h : LAIR;
        if (go(to.x, to.z, 2.9) || c.t > 14) {
          if (small && Math.hypot(c.x - h.x, c.z - h.z) < 0.5 && !this.cosy) {
            this.find('cosy');
            this.h.page.puff('heart', V(bed.x, 1.6, bed.z), 1.8);
          }
          set(this.S.cat ? 'nap' : 'sit');
        }
        break;
      }
    }
  }
  /** He lies in the way, wide awake, with three children in his ribs. Once they sleep he yawns, turns round once and lies down by the wall. */
  private gate(dt: number) {
    const q = this.plug,
      s = this.shade,
      me = this.h.g.hero.pos;
    if (this.S.told && !this.S.open && Math.hypot(me.x - PLUG.x, me.z - PLUG.z) < 8.5) {
      this.S.open = true;
      this.h.step('makes room');
      this.h.g.bus.emit('giant.yawn', { x: PLUG.x, z: PLUG.z });
      for (let i = 0; i < 3; i++) this.h.page.puff('heart', V(PLUG.x - 1 + i * 0.5, 2.6, PLUG.z + 0.5), 1.4 + 0.3 * i);
      this.h.save();
    }
    q.fear = damp(q.fear, !this.S.open && s.on && s.y > DEN.monster && s.x > 23 ? 1 : 0, 5, dt);
    if (this.S.open && q.k < 1) {
      q.k = Math.min(1, q.k + dt / 6);
      this.movePlug();
      const h = this.h.g.hero.pos,
        d = Math.hypot(h.x - q.x, h.z - q.z);
      /* gently, but he is coming through */ if (d < 3.6 && d > 0.01) {
        h.x += ((h.x - q.x) / d) * Math.min(3 * dt, 3.6 - d);
        h.z += ((h.z - q.z) / d) * Math.min(3 * dt, 3.6 - d);
      }
      if (q.k === 1) this.h.step('way on');
    }
  }
  /** Things nobody tells him about: his nose among the hands, a herd that runs by the light in his mouth, a bath that is just right, the mountain. */
  private quiet(dt: number, sp: number) {
    const h = this.h.g.hero,
      p = h.pos,
      bath = BATH;
    if (this.dab >= 0) {
      this.dab += dt;
      h.reach.set(PRINTS.x + 1.35, FLOOR + 1.6, WALL + 0.35);
      h.reachK = this.dab < 0.7 ? smooth(0, 0.5, this.dab) : 1 - smooth(0.9, 1.3, this.dab);
      if (this.dab > 0.65 && !this.S.found.includes('prints')) {
        this.find('prints');
        this.redraw();
      }
      if (this.dab > 1.3) {
        this.dab = -1;
        h.reachK = 0;
      }
    }
    const mid = (HERD.x0 + HERD.x1) / 2,
      by = this.h.carry?.kind === 'glowcap' && Math.hypot(p.x - mid, p.z - WALL) < 8.5;
    if (by || this.fin >= 0) {
      if (by) PICTURES.uRun.value += dt * 8;
      this.runT += dt;
      if (by && this.runT > 1.6) this.find('herd');
    } else this.runT = 0;
    if (Math.hypot(p.x - bath.x, p.z - bath.z) < bath.r && sp < 0.15) {
      this.soak += dt;
      /* found either way: standing still in it, or as soon as he lies in it */ if ((this.soak > 4 || h.bathS > 0.9) && !this.S.found.includes('bath')) {
        this.find('bath');
        h.sighNow();
        this.h.page.puff('heart', V(p.x, p.y + 3, p.z), 1.8);
      }
    } else this.soak = 0;
    /* before the cave he looks up at the mountain, until he goes in */ this.awe = damp(
      this.awe,
      smooth(11.5, 7, Math.hypot(p.x - STEPS.x, p.z - STEPS.z - 1)) * smooth(-81.5, -78.5, p.z),
      1.2,
      dt,
    );
    U.uAwe.value = this.awe < 0.01 ? 0 : this.awe;
    const o = Math.hypot(p.x - VIEW.x, p.z - VIEW.z);
    this.look = damp(
      this.look,
      !this.jungle.hatching && !(h.lie && Math.hypot(p.x - BOWL.x, p.z - BOWL.z) < 6) && p.x > 50 && p.x < 73
        ? smooth(9.5, 5, o)
        : 0,
      1.4,
      dt,
    );
    U_SEEN.value = clamp(U_SEEN.value + (this.look > 0.35 ? dt * 0.28 : 0));
    if (this.look > 0.8 && U_SEEN.value > 0.9 && !this.S.seen) {
      this.S.seen = true;
      this.h.step('volcano');
      this.h.think(['volcano', 'ask'], 6, ['volcano', 'eyeOpen']);
      h.sighNow();
      this.h.save();
    }
  }
  /** Out in the world a glowcap glows for a while. In the dark nobody can take his eyes off it: not the guard, not the fisherman. */
  private glow(dt: number) {
    let lamp: Loot | null = null;
    for (const l of this.h.loot) {
      if (l.kind !== 'glowcap') continue;
      const q = this.glowT.get(l) ?? { t: 0, away: 0 };
      this.glowT.set(l, q);
      if (l.at === 'gone') {
        if ((q.away += dt) > 20) {
          q.away = q.t = 0;
          l.home();
        }
        continue;
      }
      if (l.at !== 'ground') continue;
      if (darkAt(l.p.x, l.p.z) > 0.5) {
        /* the kitten fetches its toy back */ if (l.spot.id === 'glow' && (q.t += dt) > 25) l.vanish();
        continue;
      }
      if ((q.t += dt) > DEN.glow) {
        l.vanish();
        this.h.page.puff('star', V(l.p.x, l.p.y + 0.5, l.p.z), 0.9);
      } else if (this.h.night() > 0.5) lamp = l;
    }
    const at = lamp ? { x: lamp.p.x, z: lamp.p.z } : null;
    let n = 0;
    for (const m of this.jungle.men) {
      const here = at && !m.moved && m.w.dist(at.x, at.z) < DEN.lure ? at : null;
      if (m.charm(here ?? (m.gate ? this.jungle.draw_ : null)) && here) n++;
    }
    this.swamp.man.lured = at && this.swamp.man.dist(at.x, at.z) < DEN.lure + 5 ? at : null;
    if (n && this.counts.lures < 1) this.h.step('lure');
    this.counts.lures = Math.max(this.counts.lures, n);
  }
  // ---------------------------------------------------------------- bodies
  private shown = true;
  private hide() {
    if (!this.shown) return;
    this.shown = false;
    for (const b of [this.body, this.man, this.ank, this.kit, ...this.kids.map((q) => q.b)])
      b.show(false, false);
    this.bowl.visible = this.shell.visible = this.stump.visible = this.stub.visible = false;
    this.specs.visible = this.brush.visible = this.loaf.visible = this.bite.visible = false;
    this.shade.on = false;
  }
  private draw_(dt: number) {
    this.shown = true;
    const p = this.h.g.hero.pos,
      T = this.h.g.time,
      d = (q: { x: number; z: number }) => Math.hypot(q.x - p.x, q.z - p.z),
      a = this.artist,
      da = d(a),
      m4 = new THREE.Matrix4();
    /* from outside the hall is dark: nobody floats in it */ const lit = U.uCave.value > 0.04 || this.gone > 0.3;
    this.body.show(lit && da < 34, da < 14);
    this.specs.visible = this.brush.visible = lit && da < 34;
    if (da < 34) {
      this.body.puppet.man(dt, a.x, FLOOR + 0.02, a.z, a.yaw, a.act, a.v, 0.25 * Math.sin(T * 0.8), 0);
      this.specs.follow(this.body.puppet.at('head', m4.makeTranslation(0, 0.21, 0.27), new THREE.Matrix4()));
      this.brush.follow(this.body.puppet.at('hand_R', new THREE.Matrix4().makeRotationX(1.1), new THREE.Matrix4()));
    }
    this.kids.forEach((k, i) => {
      const dk = d(k),
        on = lit && dk < 34;
      k.b.show(on, dk < 12);
      if (!on) return;
      k.b.puppet.man(dt, k.x, FLOOR + 0.02, k.z, k.yaw, k.act, k.v, k.act === 'sit' ? 0.3 * Math.sin(T * 0.9 + i * 2) : 0, 0);
      if (k.act === 'sleep' && Math.floor((T + i) / 2.1) !== Math.floor((T + i - dt) / 2.1))
        this.h.page.puff('sleep', V(k.x, FLOOR + 0.8, k.z), 1.7);
    });
    {
      const S = this.S,
        by = d(BOWL) < 36,
        y = heightAt(BOWL.x, BOWL.z),
        egg = this.h.thing('stone');
      const st = d(STUMP) < 36;
      this.stump.visible = this.stub.visible = st;
      if (st) {
        const sy = heightAt(STUMP.x, STUMP.z);
        this.stub.place(STUMP.x, sy, STUMP.z, 0.4);
        this.stump.follow(
          m4
            .makeRotationAxis(V(Math.cos(this.fall.yaw), 0, -Math.sin(this.fall.yaw)), this.fall.a)
            .scale(V(0.88, 0.88, 0.88))
            .setPosition(STUMP.x, sy + 0.3 * smooth(0, 0.3, this.fall.a), STUMP.z),
        );
      }
      this.bowl.visible = by;
      if (by) this.bowl.place(BOWL.x, y, BOWL.z, 0.4);
      this.shell.visible = by && S.bowl === 'hatched';
      if (this.shell.visible) this.shell.place(BOWL.x, y + 0.62, BOWL.z, 0.5, 0.12, 1.75);
      if (egg.at === 'dome') {
        egg.prop.visible = by;
        /* it is not quite still */ const w = 0.1 * Math.sin(T * 26) * Math.max(0, Math.sin(T * 1.1) - 0.8) * 5;
        if (by) egg.prop.place(BOWL.x, y + 0.6, BOWL.z, 0.4 + w, w);
      }
    }
    const w = this.host,
      dw = d(w);
    this.man.show(dw < 36, dw < 14);
    if (dw < 36) {
      const sits = ['sit', 'eat', 'sitwave'].includes(w.act);
      this.man.puppet.man(
        dt,
        w.x,
        heightAt(w.x, w.z) + (sits ? 0.02 : 0.02),
        w.z,
        w.yaw,
        w.act,
        w.act === 'carry' ? 2.1 : 0,
        sits ? 0 : clamp(wrapAngle(Math.atan2(p.x - w.x, p.z - w.z) - w.yaw), -0.7, 0.7),
        0,
      );
    }
    this.loaf.visible = this.S.fed && dw < 36;
    this.bite.visible = this.loaf.visible && w.act === 'eat';
    if (this.loaf.visible) {
      const hand = this.man.puppet.at('hand_R', m4.makeTranslation(-0.1, -0.02, 0.16), new THREE.Matrix4()),
        k = smooth(0.35, BENDS - 0.1, w.put);
      if (this.bite.visible) this.bite.follow(hand.clone().multiply(new THREE.Matrix4().makeScale(0.36, 0.42, 0.42)));
      if (k < 1) {
        /* from his hand to the ground */ const at = V().setFromMatrixPosition(hand),
          to = V(BREAD.x, heightAt(BREAD.x, BREAD.z) + BREAD.rest, BREAD.z);
        this.loaf.follow(hand.setPosition(at.lerp(to, k)));
      } else this.loaf.place(BREAD.x, heightAt(BREAD.x, BREAD.z) + BREAD.rest, BREAD.z, 0.5);
    }
    const q = this.plug,
      dq = d(q);
    this.ank.show(dq < 36, dq < 12);
    if (dq < 36)
      this.ank.puppet.anky(
        dt,
        q.x,
        FLOOR - 0.02,
        q.z,
        q.yaw,
        this.S.open ? (q.k < 1 ? 'shuffle' : 'sleep') : 'awake',
        q.fear,
        clamp(wrapAngle(Math.atan2(p.x - q.x, p.z - q.z) - q.yaw), -1, 1),
      );
    const c = this.cat,
      dc = d(c);
    /* asleep beside the smallest it throws none: so near the fire it was a black wedge right over the children */ this.kit.show(lit && dc < 34, dc < 14 && !(this.cosy && c.mode === 'nap'));
    if (dc < 34)
      this.kit.puppet.cat(
        dt,
        c.x,
        heightAt(c.x, c.z) + c.y,
        c.z,
        c.yaw,
        c.mode === 'pounce'
          ? c.t < 0.35
            ? 'crouch'
            : c.t < 1.1
              ? 'leap'
              : 'sit'
          : c.mode === 'stalk'
            ? c.t > 0.25
              ? 'run'
              : 'crouch'
            : c.mode === 'back'
              ? 'run'
              : c.mode === 'nap' && c.t > DOZES
                ? 'nap'
                : 'sit',
        c.mode === 'stalk' ? 4 : c.mode === 'back' ? 2.6 : 0,
        clamp(wrapAngle(Math.atan2(this.h.g.hero.headPos.x - c.x, this.h.g.hero.headPos.z - c.z) - c.yaw), -0.9, 0.9),
      );
  }
  /** fires, and whatever glows */
  lamps(put: PutLamp, n: number) {
    const k = this.dark;
    if (k > 0.02) {
      const flare = this.fin >= 0 ? 1 + 0.25 * Math.sin(this.h.g.time * 9) : 1;
      put(10, FIRE.x, FLOOR + 2.6, FIRE.z - 2.4, 11.5 * flare, k);
      put(11, FIRE.x, FLOOR + 4.4, WALL + 1.2, 10 * flare, 0.7 * k);
      /* and as far as whoever lies in the way */ put(15, PLUG.x - 2.6, FLOOR + 2, PLUG.z - 0.6, 6.2, 0.75 * k);
    }
    /* what grows in the dark end gives it a little light of its own */ if (k > 0.02)
      put(15, TOADSTOOLS.x, FLOOR + 0.8, TOADSTOOLS.z, 3.7, 0.8 * k, true);
    /* some light falls on the three of them and on whom they will not leave alone */ if (k > 0.02 && this.S.poses < 3)
      put(16, PLUG.x - 2.4, FLOOR + 1.4, PLUG.z + 0.6, 6.4, 0.85 * k);
    /* the way back from the warm ground: the gate is lit from within, and the light falls out over the ground */ if (n > 0.02)
      for (const [x, y, z, r, w] of [
        [47.2, FLOOR + 1.7, -98, 6.4, 1],
        [52.0, FLOOR + 0.1, -97.4, 5.2, 0.85],
        [56.6, FLOOR - 0.4, -96.6, 3.8, 0.55],
      ] as const)
        put(13, x, y, z, r, w * n);
    if (n > 0.05) put(14, HEARTH.x, FLOOR + 1.2, HEARTH.z, 6.2, n);
    for (const l of this.h.loot) {
      if (l.kind !== 'glowcap' || !l.prop.visible) continue;
      const w = Math.max(k, n);
      /* in his mouth it goes where his head goes */ const q = l.at === 'mouth' ? this.h.g.hero.headPos : l.p;
      put(20, q.x, q.y + (l.at === 'mouth' ? -0.4 : 0.5), q.z, l.at === 'rug' ? 3.6 : l.at === 'mouth' ? 4.6 : 2.3, w, true);
    }
  }
  // ---------------------------------------------------------------- the sheet on top
  marks(dt: number) {
    const { page: pg, g } = this.h,
      p = g.hero.pos,
      S = this.S;
    if (this.won > 0)
      pg.bubble(
        'found-c',
        this.h.above,
        row('caves', S.found),
        dt,
        true,
        40,
      );
    if (this.h.paused) return;
    if (!this.near) return;
    const w = this.host,
      dw = Math.hypot(p.x - w.x, p.z - w.z),
      hw = V(w.x, FLOOR + (S.fed && w.act !== 'carry' ? 2.0 : 2.75), w.z);
    if (dw < 15 && this.dark < 0.5) {
      if (!S.fed) {
        pg.bubble('hun', hw, this.h.pick(['bread'], ['bread', 'arrow', 'cave']), dt, true, 56);
      } else if (w.act === 'eat') pg.mark('hune', hw, 'heart', dt, 1, 50);
    }
    // people under a spell
    const a = this.artist,
      at = V(a.x, FLOOR + 2.15, a.z),
      da = Math.hypot(p.x - a.x, p.z - a.z);
    if (this.dark > 0.5 && da < 16) {
      if (this.fin >= 0) pg.mark('art', at, 'heart', dt, 1, 66);
      else if (S.poses === 3 && !S.told && this.panels)
        pg.bubble(
          'tale' + this.panels,
          at,
          TALE[this.panels - 1]!.map((q) => q[0]),
          dt,
          false,
          56,
        );
      /* he has no eye for the wall yet */ else if (S.poses < 3 && !this.home.on) {
        const want = POSES[S.poses]!,
          spot = SPOTS[S.poses]!,
          me = this.shade.on && da < 14 && this.paintT > 3 ? this.outline() : null,
          off = Math.hypot(p.x - spot.x, p.z - spot.z),
          /* the outline on the wall says it all; more only for somebody who has been at it for a while */ help =
            this.h.hints || this.lost > DEN.lost;
        /* so far, and still to come */ if (this.paintT < 3.4 && S.poses)
          pg.bubble(
            'artn',
            at,
            [0, 1, 2].map((q): Icon => (q < S.poses ? 'tick' : 'slot')),
            dt,
            true,
            48,
          );
        else if (this.hold > 0.02) pg.mark('art', at, 'brush', dt, clamp(this.hold / DEN.hold), 74);
        else if (off > 3.5)
          pg.bubble('art0', at, help ? ['flame', 'arrow', 'me', 'arrow', 'shadow'] : ['shadow', 'heart'], dt, false, 50);
        else if (help && off > 1.3) pg.bubble('art1', at, ['shadow', 'arrow', 'brush'], dt, false, 52);
        /* a ring on the floor: from here it fits */ if (help && this.hold <= 0.02 && off > 0.7)
          pg.mark('spot', V(spot.x, FLOOR + 0.25, spot.z), 'slot', dt, 1, 74);
        /* on the spot he hears what is still wrong, one thing at a time */ if (
          help &&
          me &&
          this.hold <= 0.02 &&
          off < 1.6 &&
          this.won <= 0
        ) {
          const dy = want[6]![1] - me[6]![1] - (want[3]![1] - me[3]![1]),
            looks = Math.sign(me[6]![0] - me[3]![0]);
          if (looks !== spot.way)
            pg.bubble('turn', this.h.above, spot.way > 0 ? ['turn', 'arrow'] : ['left', 'turn'], dt, false, 56);
          else if (Math.abs(dy) > 0.6) pg.bubble('fit' + (dy > 0), this.h.above, ['me', dy > 0 ? 'up' : 'down'], dt, false, 46);
          else if (off > 0.4) pg.bubble('here', this.h.above, ['me', 'arrow', 'slot'], dt, false, 46);
        }
      }
    }
    const q = this.plug,
      dq = Math.hypot(p.x - q.x, p.z - q.z),
      top = V(q.x - 1.2, FLOOR + 2.7, q.z + 0.6);
    if (dq < 15) {
      if (!S.open)
        if (q.fear > 0.4) pg.mark('ank', top, 'sweat', dt, 1, 62);
        /* what he needs, and what they want */ else if (S.poses < 3)
          pg.bubble(
            'ank',
            top,
            !this.h.hints || this.h.g.time % 8 < 4 ? ['anky', 'nosleep'] : ['shadow', 'arrow', 'sleep'],
            dt,
            false,
            54,
          );
        else pg.mark('ank', top, 'heart', dt, 1, 50);
      else if (q.k >= 1) pg.mark('ankz', top, 'sleep', dt, 1, 50);
    }
    if (S.told && !this.cosy && this.dark > 0.5) {
      const k = this.kids[2]!;
      if (k.act === 'sit' && Math.hypot(p.x - k.x, p.z - k.z) < 9)
        pg.bubble('small', V(k.x, FLOOR + 1.6, k.z), this.h.pick(['nosleep'], ['nosleep', 'arrow', 'cat']), dt, false, 46);
    }
    const c = this.cat,
      dc = Math.hypot(p.x - c.x, p.z - c.z),
      tc = V(c.x, FLOOR + 1.35 + c.y, c.z);
    if (this.dark > 0.5 && dc < 8.5) {
      if (!S.cat && c.mode === 'sit' && this.h.thing('glow').at === 'place')
        pg.bubble('cat', tc, ['glowcap', 'heart'], dt, false, 46);
      else if (c.mode === 'stalk') pg.mark('catm', tc, 'eyeOpen', dt, 1, 42);
      else if (c.mode === 'nap') pg.mark('catz', tc, c.t > DOZES ? 'sleep' : 'heart', dt, 1, c.t > DOZES ? 44 : 34);
    }
  }
  plan(): Icon[] {
    const S = this.S,
      c = this.h.carry?.kind;
    if (!S.fed && S.met) return ['bread', 'arrow', 'cave'];
    if (c === 'glowcap') return this.dark > 0.5 ? [] : ['moon', 'plus', 'glowcap', 'arrow', 'eyeOpen'];
    if (this.dark < 0.5) return [];
    if (S.poses < 3) return ['shadow', 'arrow', 'brush'];
    if (S.told && S.bowl === 'none' && !this.h.carry) return ['croc', 'arrow', 'stone', 'arrow', 'volcano'];
    return [];
  }
  hint(dt: number, about: HintFor, l: Loot | null) {
    const { page: pg, g } = this.h,
      p = g.hero.pos;
    if (
      about === 'else' &&
      !this.S.found.includes('prints') &&
      !this.h.carry &&
      Math.hypot(p.x - PRINTS.x - 1.2, p.z - PRINTS.z) < 4.2 &&
      this.dab < 0
    )
      if (this.h.hints || !this.h.knows('act2')) pg.hint('nose', V(PRINTS.x + 1.35, FLOOR + 2.0, WALL + 0.3), [MOUTH_KEY], dt);
    return false;
  }
  /** for bookmarks: everybody where he would be once all is done, or not */ stage(o: Partial<CavesState>) {
    Object.assign(this.S, o);
    this.settle();
  }
  mute() {
    this.callT = 999;
    this.won = 0;
    this.fin = this.dab = -1;
    this.hold = 0;
    Object.assign(this.cat, {
      x: LAIR.x,
      z: LAIR.z,
      y: 0,
      yaw: 0.5,
      mode: 'sit',
      t: 0,
      lost: 9,
    });
  }
  report() {
    return {
      ...this.counts,
      ...this.S,
      dark: +this.dark.toFixed(2),
      shade: {
        on: this.shade.on,
        x: +this.shade.x.toFixed(2),
        y: +this.shade.y.toFixed(2),
        size: +this.shade.size.toFixed(2),
      },
      fit: +this.fit.toFixed(2),
      cat: this.S.cat,
      kitten: {
        mode: this.cat.mode,
        x: +this.cat.x.toFixed(1),
        z: +this.cat.z.toFixed(1),
        n: this.cat.n,
      },
      plug: +this.plug.k.toFixed(2),
      seen: this.S.seen,
      look: +this.look.toFixed(2),
    };
  }
}
