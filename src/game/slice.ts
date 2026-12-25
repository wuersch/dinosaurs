import * as THREE from 'three';
import type { Game } from '../main';
import type { Intent } from '../core/input';
import { DUSK, darkness, isNight } from '../core/clock';
import { Rng, clamp, damp, smooth } from '../core/rng';
import { U } from '../render/glsl';
import { CAMP, STALL, heightAt, edgeAt } from '../world/terrain';
import { Page } from '../ui/page';
import type { Icon } from '../ui/icons';
import { Cast, type Body } from './cast';
import { BEAT, STRIKES, WONDER, Caveman, type Ctx } from './caveman';
import { Friend } from './friend';
import { Gaze } from './gaze';
import { Prop, type PropKind } from './props';
import { Senses } from './senses';
import { KEY, fresh, readSave, setAside, type State, type Where } from './save';
import { Swamp, type Frog, type PutLamp } from './swamp';
import { ThrownOut } from './thrownout';
import { drawSignal, fanStrength } from './watch';
import { DIP, ROUND, SHORE, SWAMP, marshMask } from '../world/marsh';
import {
  atWindow,
  STOVE,
  SIGNS,
  COVERS,
  DRUM,
  FIRE,
  CAVES,
  LOOT,
  NEST,
  PEOPLE,
  PITS,
  POST,
  PRICE,
  RUG,
  type LootKind,
  type LootSpot,
} from './layout';
/** seconds N must be held on the pause page */
const START_OVER = 3;
const FOOD: LootKind[] = ['fruit', 'melon', 'corn', 'bread', 'berries', 'gourd', 'fish'],
  isFood = (k: LootKind) => FOOD.includes(k);
/** where a thing dropped here comes to rest: on the ground, or on the swamp's water */
const floorAt = (x: number, z: number) => (marshMask(x, z) > 0.5 ? Math.max(SWAMP.level - 0.16, heightAt(x, z)) : heightAt(x, z));
class Loot {
  hop = 0;
  vanish() {
    this.at = 'gone';
  }
  at: Where = 'place';
  readonly p = new THREE.Vector3();
  noticed = false;
  fall = 0;
  readonly prop: Prop;
  yaw = 0;
  constructor(
    readonly spot: LootSpot,
    prop: Prop,
  ) {
    this.prop = prop;
    this.home();
  }
  get kind() {
    return this.spot.kind;
  }
  home() {
    this.at = 'place';
    const q = this.spot.cave ? atWindow(this.spot.cave, -2.4) : this.spot;
    /* a sill is level, whatever the ground does */ this.p.set(this.spot.x, floorAt(q.x, q.z) + this.spot.y, this.spot.z);
    this.noticed = false;
  }
}
/** Twenty minutes in the jungle: the people, the friend, what can be taken and what it is good for. */
export class Slice {
  S = fresh();
  men: Caveman[] = [];
  private bodies: Body[] = [];
  friend!: Friend;
  private pal!: Body;
  loot: Loot[] = [];
  senses!: Senses;
  readonly page = new Page();
  private gaze!: Gaze;
  marsh!: Swamp;
  private hat!: Prop;
  private ropeProp!: Prop;
  private signs: Prop[] = [];
  private chick!: Prop;
  private shell!: Prop;
  private tools: { p: Prop; man: number; flame: boolean }[] = [];
  carry: Loot | null = null;
  paused = false;
  private grab: { l: Loot; t: number; got: boolean } | null = null;
  private give: { t: number; to: 'rug' | 'pal' | 'nest' | 'ground'; at: THREE.Vector3 } | null = null;
  private down = 0;
  private wasAct = false;
  private pep = 0;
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
  private saveT = 0;
  private walked = 0;
  private thought: { icons: Icon[]; t: number } | null = null;
  private idle = 0;
  private restart = 0;
  private chased = false;
  private dayN = 0;
  private noise = 0;
  private zz = 0;
  private bonks = 0;
  private shakeT = 0;
  private chewT = 0;
  /** seconds after being thrown out in which nobody bothers */ private grace = 0;
  private shown = false;
  private tm = new THREE.Matrix4();
  private tv = new THREE.Vector3();
  counts = { detections: 0, chases: 0, escapes: 0, caught: 0, stolen: 0, given: 0, eaten: 0, bonks: 0, naps: 0, suspicions: 0 };
  constructor(
    private g: Game,
    private gray: boolean,
  ) {}
  async load() {
    const { pipe, bus, world } = this.g,
      cast = new Cast();
    await cast.load();
    this.senses = new Senses(
      COVERS,
      world.obstacles.filter((o) => o.h),
    );
    this.gaze = new Gaze(pipe.scene);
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
    this.loot = LOOT.map((s) => new Loot(s, new Prop(pipe, s.kind)));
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
        this.page.puff(
          i % 2 ? 'bubble' : 'sweat',
          this.tv.set(DIP.x + 0.6 * Math.sin(i * 2.3), SWAMP.level + 0.5 + 0.12 * i, DIP.z + 0.4 * Math.cos(i * 2.3)),
          1.1,
        );
    };
    this.friend.onHit = (t) => {
      this.bonks++;
      this.counts.bonks++;
      this.shakeT = 0.5;
      this.loud(t.x, t.z, 24);
      this.page.puff('star', this.tv.set(t.x, heightAt(t.x, t.z) + 1.6, t.z), 1.2);
      this.page.puff('boom', this.tv, 0.7);
      if (this.S.rope && Math.hypot(t.x - POST.x, t.z - POST.z) < 1) {
        this.S.rope = false;
        this.step('rope');
        this.save();
      }
      const fruit = this.loot.find((l) => l.kind === 'fruit' && l.at === 'place' && Math.hypot(l.p.x - t.x, l.p.z - t.z) < 3);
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
      this.counts.detections++;
    });
    bus.on('caveman.suspicious', () => {
      this.counts.suspicions++;
    });
    this.g.input.onPause = () => {
      this.paused = !this.paused;
    };
    this.loot.find((l) => l.spot.id === 'fish2')!.at = 'gone';
    this.marsh = new Swamp(
      {
        g: this.g,
        page: this.page,
        gaze: this.gaze,
        senses: this.senses,
        state: () => this.S.swamp,
        think: (i, t) => this.think(i, t),
        step: (s) => this.step(s),
        loud: (x, z, r) => this.loud(x, z, r),
        save: () => this.save(),
        frogs: () => this.loot.filter((l) => l.kind === 'frog') as Frog[],
        mouthFull: () => !!this.carry,
        loseMouthful: () => this.loseMouthful(),
        carries: () => this.carry?.kind ?? null,
        fishNear: (x, z) => {
          const l = this.loot.find(
            (q) => q.kind === 'fish' && q.at === 'ground' && q.spot.id === 'fish' && Math.hypot(q.p.x - x, q.p.z - z) < 4.2,
          );
          if (l) l.at = 'gone';
          return !!l;
        },
        quiet: () => !this.chased && !this.busy && !this.gray,
        eggHere: () => this.egg.at === 'place',
        known: () => this.S.pal !== 'none',
        knows: (k) => this.knows(k),
        learn: (k) => this.learn(k),
        dropFish: (x, z) => {
          const l = this.loot.find((q) => q.spot.id === 'fish2')!;
          if (l.at === 'gone') {
            l.at = 'ground';
            l.p.set(x, 1.4, z);
            l.fall = 0;
          }
        },
      },
      ROUND,
    );
    this.marsh.load(cast);
    const q = new URLSearchParams(location.search),
      old = localStorage.getItem(KEY),
      raw = q.has('new') ? null : old,
      s = readSave(raw),
      begin = () => this.begin(!this.gray && !q.has('skip'));
    if (!s) {
      setAside(old);
      begin();
    } else
      try {
        this.restore(s.state, s.map);
      } catch (e) {
        console.warn('save not usable', e);
        setAside(raw);
        for (const l of this.loot) l.home();
        begin();
      }
    if (q.has('new')) {
      q.delete('new');
      history.replaceState(null, '', `${location.pathname}${q.size ? '?' + q : ''}`);
    }
    for (const p of [FIRE, ...PITS, { x: STALL.x + 1.9, z: STALL.z - 1.5 }]) world.reveal.splash(p.x, p.z, 2.6, 1.4, 1); // a fire can be seen for what it is from anywhere
    addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.save();
    });
  }
  // ---------------------------------------------------------------- beginning, saving
  private begin(sleep: boolean) {
    this.S = fresh();
    this.g.clock = this.S.clock;
    this.g.hero.teleport(...this.S.hero);
    this.g.rig.snap(this.g.hero);
    if (sleep) {
      this.intro = 0;
      this.g.hero.lie = this.g.hero.lieS = 1;
    }
  }
  save() {
    if (this.gray || this.marsh?.busy || this.intro >= 0 || this.trip.on || this.fin >= 0 || !this.shown) return;
    const h = this.g.hero;
    this.S.hero = [h.pos.x, h.pos.z, h.yaw];
    this.S.clock = this.g.clock;
    this.S.loot = this.loot.map((l) => [
      l.spot.id,
      l.at === 'mouth'
        ? isFood(l.kind) || l.kind === 'stone' || l.kind === 'drum' || l.kind === 'frog'
          ? 'ground'
          : l.at
        : l.at,
      l.at === 'mouth' ? h.pos.x : l.p.x,
      l.at === 'mouth' ? h.pos.z : l.p.z,
    ]);
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...this.S, map: this.g.world.reveal.pack() }));
    } catch {
      /* private window: play on without saving */
    }
  }
  private restore(s: State, map: string | null) {
    this.S = s;
    const g = this.g;
    g.clock = s.clock;
    if (map)
      try {
        g.world.reveal.unpack(map);
      } catch {
        /* the colours are lost, the game is not */
      }
    let [x, z] = s.hero;
    if (!s.done && Math.hypot(x - CAMP.x, z - CAMP.z) < 14) [x, z] = [STALL.x - 3.4, STALL.z + 2.4];
    g.hero.teleport(x, z, s.hero[2]);
    g.rig.snap(g.hero);
    let laid = 0;
    for (const [id, at, lx, lz] of s.loot) {
      const l = this.loot.find((q) => q.spot.id === id);
      if (!l) continue;
      l.at = at;
      if (at === 'ground') l.p.set(lx, floorAt(lx, lz) + 0.25, lz);
      if (at === 'rug') this.onRug(l, laid++);
    }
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
    this.marsh.settle();
  }
  private wipeSave() {
    this.save();
    setAside(localStorage.getItem(KEY));
    localStorage.removeItem(KEY);
    this.shown = false;
    const u = new URL(location.href);
    u.searchParams.set('new', '1');
    location.href = u.href;
  }
  private step(name: string) {
    this.g.bus.emit('quest.step', { step: name });
    if (!this.steps.includes(name)) this.steps.push(name);
  }
  readonly steps: string[] = [];
  private knows(k: string) {
    return this.S.learn.includes(k);
  }
  private learn(k: string) {
    if (!this.knows(k)) this.S.learn.push(k);
  }
  private think(icons: Icon[], t = 5) {
    this.thought = { icons, t };
  }
  // ---------------------------------------------------------------- what the player may do right now
  control(it: Intent, dt: number): Intent {
    const h = this.g.hero,
      still = { ...it, moveX: 0, moveY: 0, run: false, sneak: false };
    if (this.paused) {
      const n = this.g.input.down('KeyN');
      this.restart = n ? this.restart + dt : 0;
      if (this.restart > START_OVER) this.wipeSave();
      return still;
    }
    const press = it.act && !this.wasAct,
      lift = !it.act && this.wasAct;
    this.wasAct = it.act;
    if (it.act) this.down += dt;
    it = this.marsh.steer(it, dt);
    if (this.marsh.busy) {
      this.down = 0;
      return it;
    }
    if (this.intro >= 0 || this.trip.on || this.nap >= 0 || this.fin >= 0) {
      this.down = 0;
      return { ...still, neckX: it.neckX * 0.3, neckY: 0 };
    }
    if (this.grab || this.give) return { ...it, moveX: it.moveX * 0.35, moveY: it.moveY * 0.35 };
    const c = this.carry;
    if (press) this.down = 0;
    if (press && !c && this.marsh.press()) return it;
    if (press && !c) this.mouthDo();
    if (c && isFood(c.kind) && it.act && this.down > 0.6 && !press) {
      this.eat(c);
      this.down = -9;
    } else if (c && lift && this.down >= 0 && this.down < 0.6 && !this.justGot) this.letGo(c);
    if (lift) {
      this.justGot = false;
      this.down = 0;
    }
    void h;
    return it;
  }
  private justGot = false;
  private reachable(l: Loot) {
    if (l.at !== 'place' && l.at !== 'ground') return 0;
    if (l === this.carry || (l.kind === 'stone' && l.at === 'place' && !this.marsh.eggFree)) return 0;
    const s = this.g.hero.spheres,
      b = s[2]!,
      h = s[5]!,
      flat = Math.hypot(l.p.x - b.x, l.p.z - b.z);
    if (l.kind === 'drum' && l.at === 'place') return flat < 4.7 ? 2 : 0;
    if (flat > 3.9) return 0;
    if (l.spot.cave && l.at === 'place') {
      const u = CAVES.find((q) => q.id === l.spot.cave)!,
        a = Math.atan2(b.x - u.x, b.z - u.z) - u.hole;
      if (Math.cos(a) < 0.72) return 0;
      return Math.abs(h.y - l.p.y) < 1.75 ? 2 : 1;
    }
    const y = l.p.y - floorAt(l.p.x, l.p.z);
    if (y > 4 && this.g.hero.neckY < 0.45) return 1;
    if (y < 1.1 && this.g.hero.neckY > 0.35) return 1;
    if (l.kind === 'frog' && flat < 3.3) return 2;
    /* it meets him halfway */ return Math.hypot(l.p.x - h.x, l.p.y - h.y, l.p.z - h.z) < (y < 1.1 ? 3.6 : 3.1)
      ? 2
      : flat < 3.4
        ? 1
        : 0;
  }
  private nearest() {
    let best: { l: Loot; ok: boolean } | null = null,
      d = 99;
    const h = this.g.hero.spheres[5]!;
    for (const l of this.loot) {
      const r = this.reachable(l);
      if (!r) continue;
      const q = Math.hypot(l.p.x - h.x, l.p.z - h.z) + (r === 1 ? 5 : 0);
      if (q < d) {
        d = q;
        best = { l, ok: r === 2 };
      }
    }
    return best;
  }
  private mouthDo() {
    const h = this.g.hero,
      S = this.S,
      n = this.nearest();
    if (this.hatNear()) {
      S.hat = 'worn';
      this.learn('hat');
      this.g.bus.emit('hero.disguise', { on: true });
      this.step('disguise');
      this.page.puff('star', h.headPos);
      this.think(['me', 'plus', 'hat', 'arrow', 'man'], 6);
      this.save();
      return;
    }
    if (n?.ok) {
      if (n.l.kind === 'drum') {
        const chief = this.chief;
        if (S.rope) {
          S.tugged = true;
          this.grab = { l: n.l, t: 0, got: false };
          this.think(['post', 'arrow', 'bonk'], 7);
          this.loud(DRUM.x, DRUM.z, 4);
          return;
        }
        if (chief.act === 'drum' && chief.w.dist(DRUM.x, DRUM.z) < 1.8 && chief.mode === 'routine') {
          chief.sus = 1;
        }
      }
      this.grab = { l: n.l, t: 0, got: false };
      return;
    }
    if (Math.hypot(h.pos.x - NEST.x, h.pos.z - NEST.z) < 2.3 && !this.chased) {
      this.nap = 0;
      this.dreams = false;
      this.counts.naps++;
      S.naps++;
      this.g.bus.emit('hero.sleep', {});
      return;
    } // his bed comes before his friend's head
    const f = this.friend;
    if (f.ready && f.w.dist(h.pos.x, h.pos.z) < 8) {
      const t = this.bonkTarget();
      if (t) {
        f.bonk(t);
        this.learn('bonk');
        return;
      }
    }
    if (!n) h.sighNow();
  }
  /** What the friend would run into: the post if the drum hangs on it, else whatever solid stands ahead. */
  bonkTarget() {
    const h = this.g.hero,
      P = { x: POST.x, z: POST.z, r: 0.25 };
    if (this.S.rope && Math.hypot(h.pos.x - P.x, h.pos.z - P.z) < 13) return P;
    let best = null as null | { x: number; z: number; r: number },
      d = 13;
    for (const o of this.g.world.obstacles) {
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
      h = this.g.hero;
    return Math.hypot(p[0] - h.spheres[2]!.x, p[1] - h.spheres[2]!.z) < (S.hat === 'ground' ? 5 : 3.8);
  }
  private hatPos(): [number, number] {
    return this.S.hat === 'ground' ? this.S.hatAt : [RUG.x + 0.1, RUG.z + 0.2];
  }
  private eat(l: Loot) {
    l.at = 'gone';
    this.carry = null;
    this.chewT = 1.7;
    this.pep = 22;
    this.S.eaten++;
    this.counts.eaten++;
    this.learn('eat');
    this.g.bus.emit('item.eat', { kind: l.kind });
    if (!this.S.ate) {
      this.S.ate = true;
      this.stepT = 0;
      this.step('ate');
      this.think(['drum', 'arrow', 'awake'], 7);
    }
    this.save();
  }
  private letGo(l: Loot) {
    const h = this.g.hero,
      fr = this.friend;
    if (l.kind === 'stone' && fr.visible && fr.w.dist(h.pos.x, h.pos.z) < 5) {
      this.give = { t: 0, to: 'pal', at: new THREE.Vector3(fr.w.x, fr.w.y + 1.75, fr.w.z) };
      return;
    }
    if (isFood(l.kind) && Math.hypot(h.pos.x - RUG.x, h.pos.z - RUG.z) < 3.9 && this.S.hat === 'stall')
      if (!this.takes(l.kind))
        this.page.puff(
          this.breadGiven ? 'melon' : 'bread',
          this.tv.set(STALL.x + 0.7, heightAt(STALL.x, STALL.z) + 1.5, STALL.z - 0.7),
          1.8,
        );
      else {
        this.give = { t: 0, to: 'rug', at: this.rugSpot(this.S.given.length) };
        return;
      }
    if (l.kind === 'drum' && Math.hypot(h.pos.x - NEST.x, h.pos.z - NEST.z) < 6) {
      const q = this.tv.setFromMatrixPosition(h.mouth);
      this.give = { t: 0, to: 'nest', at: new THREE.Vector3(q.x, heightAt(q.x, q.z), q.z) };
      return;
    }
    const m = this.tv.setFromMatrixPosition(h.mouth);
    this.give = {
      t: 0,
      to: 'ground',
      at: new THREE.Vector3(
        m.x + Math.sin(h.yaw) * 0.3,
        floorAt(m.x, m.z) + (l.kind === 'drum' ? 0 : l.kind === 'frog' ? 0.02 : 0.26),
        m.z + Math.cos(h.yaw) * 0.3,
      ),
    };
  }
  private get egg() {
    return this.loot.find((l) => l.kind === 'stone')!;
  }
  private get breadGiven() {
    return this.S.given.includes('bread');
  }
  /** of the foods that may be anything */ private get anyGiven() {
    return this.S.given.length - (this.breadGiven ? 1 : 0);
  }
  /** Two foods of any kind, and the bread from the kitchen window. */
  private takes(k: LootKind) {
    return this.S.hat === 'stall' && isFood(k) && ((k === 'bread' && !this.breadGiven) || this.anyGiven < PRICE - 1);
  }
  private bakeT = 0; /** Bread that was eaten or fed to the child would end the story: she bakes another, while he is not looking. */
  private bake(dt: number) {
    const l = this.loot.find((q) => q.spot.id === 'loaf')!,
      h = this.g.hero.pos;
    if (l.at !== 'gone' || this.S.hat !== 'stall' || this.breadGiven) {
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
  /** Everybody hears this. */
  private loud(x: number, z: number, r: number) {
    for (const m of this.men) m.hear(x, z, r, true);
  }
  night() {
    return darkness(this.g.clock);
  }
  // ---------------------------------------------------------------- every frame
  update(dt: number, it: Intent) {
    if (this.paused) return;
    const g = this.g,
      h = g.hero,
      S = this.S,
      p = h.pos,
      sp = Math.hypot(h.vel.x, h.vel.z);
    this.stepT += dt;
    S.seconds += dt;
    this.walked += sp * dt;
    this.idle = sp > 0.3 ? 0 : this.idle + dt;
    this.pep = Math.max(0, this.pep - dt);
    this.grace = Math.max(0, this.grace - dt);
    this.shakeT = Math.max(0, this.shakeT - dt);
    this.shown = true;
    // the day goes round in about nine minutes, the night faster
    const dark = isNight(g.clock, DUSK.camp);
    if (this.intro < 0 && this.fin < 0) {
      const was = g.clock;
      g.clock = (g.clock + dt * (dark ? 0.062 : 0.038)) % 24;
      if (was < 6 && g.clock >= 6) this.morning();
    }
    if (++this.dayN % 5 === 0) g.pipe.setTime(g.clock);
    if (sp > 0.5) this.learn('move');
    if (Math.abs(it.neckY) > 0.5) this.learn('neck');
    if (it.sneak && sp > 0.4) this.learn('sneak');
    if (it.run && sp > 3) this.learn('run');
    const hunted = this.men.some((m) => m.hunting && m.prey === 'hero');
    if (hunted && !this.chased) this.counts.chases++;
    if (this.chased && !hunted && !this.trip.on && this.men.every((m) => m.mode !== 'search')) {
      this.counts.escapes++;
      g.bus.emit('hero.escaped', {});
      this.chased = false;
    }
    if (hunted) this.chased = true;
    this.g.world.lair = this.senses.cover(h.spheres[1]!, 0.25) ?? null;
    const ex = this.senses.exposed(h, sp),
      c = this.carry,
      busy = !!c && c.spot.camp,
      odd =
        S.hat === 'worn'
          ? (it.run && sp > 2.6 ? 0.7 : 0) + (h.neckY > 0.55 ? 0.6 : 0) + (busy ? 0.55 : 0) + (this.grab ? 0.4 : 0)
          : 1,
      far = Math.hypot(p.x - CAMP.x, p.z - CAMP.z),
      safe =
        this.trip.on ||
        (this.grace > 0 && far > 17 && !busy && !this.grab) ||
        /* a guest at granny's fire is nobody's business */ Math.hypot(p.x - RUG.x, p.z - RUG.z) < 4.6 ||
        this.fin >= 0 ||
        this.nap >= 0 ||
        this.intro >= 0,
      f = this.friend;
    // what gives the wig away right now; it sits the more crooked for it
    const near = this.men.some((m) => !m.aside && m.p.kind !== 'kid' && !m.asleep && !m.posting && m.w.dist(p.x, p.z) < m.close);
    this.slipWhy =
      S.hat !== 'worn' || this.trip.on
        ? null
        : busy
          ? (c!.kind as Icon)
          : this.grab
            ? 'chew'
            : it.run && sp > 2.6
              ? 'gallop'
              : h.neckY > 0.55
                ? 'up'
                : near
                  ? 'eyeOpen'
                  : null;
    this.slip = damp(this.slip, S.hat === 'worn' && (this.slipWhy || hunted) ? 1 : 0, 7, dt);
    const nightK = this.night(),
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
      senses: this.senses,
      light,
      odd: Math.min(1, odd),
      busy,
      men: this.men,
      decoy,
      safe,
      robbed: this.loot.find((l) => l.spot.id === 'loaf')!.at !== 'place',
      caught: (m) => this.caught(m),
      missing: (m) => {
        const l = this.loot.find(
          (q) => q.spot.camp && q.at !== 'place' && !q.noticed && Math.hypot(q.spot.x - m.w.x, q.spot.z - m.w.z) < 4.5,
        );
        if (l) l.noticed = true;
        return !!l;
      },
    };
    {
      const eater = this.eater;
      if (!eater.robbed && eater.calm && this.loot.find((l) => l.spot.id === 'lunch')!.at !== 'place' && (this.robT += dt) > 9) {
        eater.robbed = true;
        eater.set('puzzled');
      }
    }
    // far away they are looked after less often, by steps and never by pictures, and get all the time that has passed
    const active = far < 46 || p.z < -6;
    for (const m of this.men) {
      m.owed += dt;
      const still = Math.hypot(m.w.x - p.x, m.w.z - p.z) > 60 && m.mode === 'routine' && m.w.speed === 0 && m.p.id !== 'chief';
      if (this.dayN % (still ? 8 : active ? 1 : 2)) continue;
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
    if (this.egg.at === 'place') this.egg.yaw = this.marsh.layEgg(this.egg.p);
    this.scenes(dt);
    this.marsh.update(dt, it, safe || hunted);
    this.marsh.frogs(dt, (l) => (l as unknown as Loot) === this.carry);
    this.mouthMoves(dt);
    this.friendMoves(dt, it, sp);
    this.saveT += dt;
    if (this.saveT > 6 && !hunted) {
      this.saveT = 0;
      this.save();
    }
    h.speedK = (c?.kind === 'drum' ? 0.86 : 1) * (this.pep > 0 ? 1.12 : 1);
    h.chew += this.chewT > 0 ? dt * 12 : 0;
    this.chewT = Math.max(0, this.chewT - dt);
    h.shut = damp(h.shut, this.trip.on && this.trip.t < 2.4 ? 0.75 : 0, 9, dt);
    g.rig.room = hunted ? 4 : far < 19 ? 2.6 : 3.5 * this.marsh.inside;
    this.pose(dt, p);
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
    return this.loot.find((l) => l.kind === 'drum')!;
  }
  private boom() {
    this.g.bus.emit('camp.drum', { x: DRUM.x, z: DRUM.z });
    this.page.ring(DRUM.x, heightAt(DRUM.x, DRUM.z) + 0.6, DRUM.z);
  }
  /** Caught, by whomever: what belongs to the camp goes back there, the egg to the toad mother, his own fruit grows again, anything else is gone. */
  private loseMouthful() {
    const l = this.carry;
    if (!l) return;
    if (l.spot.camp || l.kind === 'fruit' || l.kind === 'stone') l.home();
    else l.at = 'gone';
    this.carry = null;
  }
  private robT = 0;
  private morning() {
    this.robT = 0;
    for (const m of this.men) m.robbed = false;
    for (const l of this.loot) if (isFood(l.kind) && l !== this.carry && l.at !== 'rug') l.home();
  }
  private caught(m: Caveman) {
    if (this.trip.on) return;
    this.trip.start();
    this.catcher = m;
    this.counts.caught++;
    this.S.caught++;
    this.g.bus.emit('hero.caught', { by: m.p.id });
    this.grab = this.give = null;
    for (let i = 0; i < 3; i++)
      this.page.puff('star', this.tv.copy(this.g.hero.headPos).add(new THREE.Vector3(0, 0.2 * i, 0)), 1 + i * 0.3);
    if (this.S.hat === 'worn') this.g.bus.emit('hero.disguise', { on: false });
  }
  /** Carried out of the camp, and a sign put up behind him. */
  private tripOut() {
    const put = () => {
      const S = this.S,
        f = this.friend,
        /* faces away from the signs, so that they can be seen over his back */ to = { x: -12.6, z: -18.6, yaw: -1.15 };
      this.loseMouthful();
      this.grace = 12;
      if (S.hat === 'worn') {
        S.hat = 'ground';
        S.hatAt = [to.x + 1.7, to.z + 1.4];
      }
      for (const m of this.men) m.reset();
      this.chased = false;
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
    return new ThrownOut(this.g, this.page, when, put, () => this.save());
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
      this.page.puff('star', this.tv.set(s.x, heightAt(s.x, s.z) + s.h + 0.3, s.z), 0.6);
      this.g.bus.emit('sign.hammer', { x: s.x, z: s.z });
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
    const g = this.g,
      h = g.hero,
      S = this.S,
      pg = this.page,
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
        this.think(['drum', 'arrow', 'awake'], 5);
        this.step('awake');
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
        if (g.clock < 7) this.morning();
        g.pipe.setTime(g.clock);
        for (const m of this.men) if (!m.hunting) m.reset();
      }
      if (t > 5.9) {
        pg.loud = 1;
        h.lie = h.wide = 0;
        this.nap = -1;
        if (!S.done) h.sighNow();
        this.save();
      }
    }
    this.trip.update(dt);
    if (this.fin >= 0) this.finale(dt, at);
    if (this.thought && (this.thought.t -= dt) < 0) this.thought = null;
    if (this.work) {
      this.idle = 0;
      this.thought = null;
    }
    if (!this.thought && this.idle > 9 && !this.chased && this.intro < 0) {
      this.idle = 2;
      const w = this.plan();
      if (w.length) this.think(w, 5);
    }
  }
  /** What he has on his mind, for a player who stands still and wonders. */
  private plan(): Icon[] {
    const S = this.S,
      c = this.carry?.kind,
      home = S.swamp.tads.every((t) => t === 2),
      met = S.pal !== 'none',
      loose = this.egg.at === 'place' ? this.marsh.eggFree : this.egg.at === 'ground';
    if (c === 'drum') return ['drum', 'arrow', 'nest'];
    if (c === 'stone' || (loose && !S.done)) return met ? ['stone', 'arrow', 'pal'] : ['stone', 'ask'];
    if (this.marsh.inside > 0.5 && !home && (S.swamp.asked || !met || S.swamp.tads.includes(1)))
      return S.swamp.tads.includes(1) ? ['tad', 'arrow', 'toad'] : S.swamp.asked ? ['trap', 'arrow', 'tad'] : ['toad', 'ask'];
    if (S.done) return home ? [] : ['toad', 'ask'];
    if (S.pal === 'met') return ['brood', 'arrow', 'stone', 'arrow', 'pal'];
    if (S.pal === 'ally') return S.rope ? ['drum', 'plus', 'bonk'] : ['drum', 'arrow', 'nest'];
    if (S.hat === 'stall' && S.given.length) return [this.anyGiven < PRICE - 1 ? 'melon' : 'bread', 'arrow', 'hat'];
    return ['drum', 'arrow', 'awake'];
  }
  private finale(dt: number, at: (T: number, t: number) => boolean) {
    this.fin += dt;
    const t = this.fin,
      g = this.g,
      h = g.hero,
      pg = this.page,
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
    const st = this.loot.find((l) => l.kind === 'stone')!;
    if (at(t, 8.2)) {
      st.at = 'ground';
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
      this.step('hatched');
    }
    if (at(t, 12.6) || at(t, 13.3) || at(t, 14.0)) pg.ring(dx, heightAt(dx, dz) + 0.7, dz);
    if (t > 14.4) h.lie = 0;
    if (at(t, 14.6)) h.sighNow();
    if (at(t, 15.5)) {
      this.think(['drum', 'arrow', 'awake'], 5);
      this.S.done = true;
      this.step('done');
    }
    if (t > 22) {
      this.fin = -1;
      if (f.visible) f.set('follow');
      f.stoneDown = true;
      this.save();
    }
  }
  /** The neck darts out, takes hold, and comes back; or sets something down. */
  private mouthMoves(dt: number) {
    const h = this.g.hero,
      S = this.S,
      q = this.grab,
      v = this.give;
    if (q) {
      q.t += dt;
      h.reach.copy(q.l.p);
      if (q.l.kind === 'drum') h.reach.y += 0.6;
      const tied = q.l.kind === 'drum' && S.rope;
      h.reachK = tied
        ? Math.min(1, smooth(0, 0.2, q.t)) * (1 - smooth(0.9, 1.3, q.t))
        : q.got
          ? 1 - smooth(0.24, 0.62, q.t)
          : smooth(0, 0.22, q.t);
      if (tied && q.t > 0.25 && q.t < 0.95) {
        h.reach.y += 0.5 + 0.12 * Math.sin(q.t * 40);
        q.l.p.y = heightAt(DRUM.x, DRUM.z) + 0.14 * Math.abs(Math.sin(q.t * 16));
      }
      if (tied && q.t > 1.3) {
        q.l.home();
        this.grab = null;
        h.reachK = 0;
        h.sighNow();
      }
      if (!tied && !q.got && q.t > 0.24) {
        q.got = true;
        q.l.at = 'mouth';
        this.carry = q.l;
        this.justGot = true;
        this.learn('act');
        if (q.l.spot.camp || q.l.spot.id === 'lunch') this.counts.stolen++;
        this.g.bus.emit('item.grab', { kind: q.l.kind });
        this.step(q.l.kind === 'drum' || q.l.kind === 'stone' ? 'took ' + q.l.kind : 'took food');
      }
      if (!tied && q.t > 0.64) {
        this.grab = null;
        h.reachK = 0;
        if (!this.wasAct) this.justGot = false;
      }
    }
    if (v) {
      v.t += dt;
      h.reach.copy(v.at);
      h.reachK = v.t < 0.4 ? smooth(0, 0.32, v.t) : 1 - smooth(0.42, 0.8, v.t);
      const l = this.carry;
      if (l && v.t > 0.36) {
        this.carry = null;
        l.p.copy(v.at);
        l.at = v.to === 'rug' ? 'rug' : v.to === 'pal' ? 'dome' : 'ground';
        if (v.to !== 'ground') {
          this.counts.given++;
          this.g.bus.emit('item.give', { kind: l.kind, to: v.to });
        } else {
          this.g.bus.emit('item.place', { kind: l.kind });
          const kid = this.men.find((m) => m.p.kind === 'kid')!;
          if (isFood(l.kind) && kid.w.dist(l.p.x, l.p.z) < 4.5) {
            l.at = 'gone';
            kid.treat();
            this.page.puff('heart', this.tv.set(kid.w.x, kid.w.y + 1.6, kid.w.z));
          }
        }
        if (v.to === 'rug') {
          S.given.push(l.kind);
          this.learn('give');
          this.page.puff('heart', this.tv.set(STALL.x + 0.7, heightAt(STALL.x, STALL.z) + 1.5, STALL.z - 0.7));
          this.step(`food ${S.given.length}`);
          if (S.given.length >= PRICE) S.hat = 'rug';
        }
        if (v.to === 'pal') {
          S.pal = 'ally';
          this.friend.stoneDown = false;
          this.friend.set('joy');
          this.step('favor');
          for (let i = 0; i < 3; i++)
            this.page.puff('heart', this.tv.set(this.friend.w.x, this.friend.w.y + 1.7, this.friend.w.z), 1.2 + i * 0.4);
        }
        if (v.to === 'nest') {
          this.fin = 0;
          this.step('drum home');
        }
        this.save();
      }
      if (v.t > 0.8) {
        this.give = null;
        h.reachK = 0;
      }
    }
    if (S.hat === 'rug')
      for (const l of this.loot)
        if (l.at === 'rug' && this.stepT > 0) {
          l.fall += dt;
          if (l.fall > 1.2) l.at = 'gone';
        }
    if (this.friend.visible && S.pal === 'met' && this.friend.mode === 'wait' && this.carry?.kind === 'stone')
      this.friend.set('follow');
  }
  private friendMoves(dt: number, it: Intent, sp: number) {
    const f = this.friend,
      h = this.g.hero,
      S = this.S;
    if (
      f.mode === 'away' &&
      !S.done &&
      !this.gray &&
      !this.chased &&
      (this.marsh.inside < 0.05 ||
        /* he comes to the water for his egg */ (this.carry?.kind === 'stone' &&
          Math.hypot(h.pos.x - SHORE.x, h.pos.z - SHORE.z) < 6)) &&
      (S.given.length > 0 || this.marsh.eggFree || S.seconds > 110) &&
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
        if (edgeAt(h.pos.x + a, h.pos.z + b) < -0.5 && marshMask(h.pos.x + a, h.pos.z + b) < 0.5) {
          x = h.pos.x + a;
          z = h.pos.z + b;
          break;
        }
      if (edgeAt(x, z) < 0 && marshMask(x, z) < 0.5) {
        f.w.x = x;
        f.w.z = z;
        f.set('arrive');
        S.pal = 'met';
        this.step('met friend');
      }
    }
    if (this.fin >= 0) return;
    const near = this.men.filter((m) => !m.aside && !m.asleep).sort((a, b) => a.w.dist(f.w.x, f.w.z) - b.w.dist(f.w.x, f.w.z))[0],
      danger = near && near.w.dist(f.w.x, f.w.z) < 16 ? { x: near.w.x, z: near.w.z } : null;
    const dry = this.marsh.inside > 0.4 ? SHORE : h.pos;
    /* he does not swim: he waits where the water begins */ f.update(dt, {
      hero: dry,
      speed: sp,
      sneaking: it.sneak,
      hasStone: this.carry?.kind === 'stone',
      danger,
      night: this.night() > 0.6,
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
      b.show(on && !(m.p.kind === 'girl' && this.night() > 0.6), d < 7);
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
          this.page.puff('sleep', this.tv.set(w.x, w.y + 0.8, w.z), 1.8);
        }
      }
    });
    {
      const near = Math.hypot(STOVE.x - p.x, STOVE.z - p.z) < 38,
        k = Math.floor(this.g.time * 9),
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
        /* his head stays out, whatever he runs into */ marshMask(f.w.x, f.w.z) > 0.5
          ? Math.max(f.w.y, SWAMP.level - 0.65)
          : f.w.y,
        f.w.z,
        f.w.yaw,
        f.act,
        f.w.speed,
        0,
      );
    const dark = this.night() > 0.5;
    for (const t of this.tools) {
      const m = this.men[t.man]!,
        b = this.bodies[t.man]!,
        guard = m.p.id === 'guard',
        use =
          (guard ? t.flame === dark : true) &&
          !m.asleep &&
          m.mode !== 'post' &&
          m.w.dist(p.x, p.z) < 38 &&
          !(m.p.kind === 'girl' && (this.night() > 0.6 || m.act !== 'stir')) &&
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
    const h = this.g.hero,
      st = this.loot.find((l) => l.kind === 'stone')!;
    if (this.S.pal === 'ally' && this.fin < 0 && !this.S.done && st.at === 'dome' && f.stoneDown) {
      /* he put it down before running into something */ st.prop.visible = on;
      st.prop.place(f.stoneAt.x, heightAt(f.stoneAt.x, f.stoneAt.z) + 0.25, f.stoneAt.z);
    }
    for (const l of this.loot) {
      const near = Math.hypot(l.p.x - p.x, l.p.z - p.z) < 36;
      if (l.at === 'mouth') {
        l.prop.visible = true;
        const drum = l.kind === 'drum';
        l.prop.follow(
          this.tm.copy(h.mouth).multiply(new THREE.Matrix4().makeTranslation(0, drum ? -0.66 : -0.08, drum ? 0.05 : 0.12)),
        );
        continue;
      }
      if (l.at === 'dome') {
        if (!f.stoneDown && on) {
          l.prop.visible = true;
          l.prop.follow(this.pal.puppet.at('head', new THREE.Matrix4().makeTranslation(0.0, 0.66, 0.06), this.tm));
        } else if (!on) l.prop.visible = false;
        continue;
      }
      l.prop.visible = l.at !== 'gone' && near;
      if (!l.prop.visible) continue;
      if (l.at === 'ground') {
        const y =
          floorAt(l.p.x, l.p.z) +
          (l.kind === 'drum' ? 0 : l.kind === 'frog' ? 0.02 : l.kind === 'stone' && this.fin > 0 ? 0.98 : 0.26);
        if (l.p.y > y + 0.01) {
          l.fall += 14 * dt;
          l.p.y = Math.max(y, l.p.y - l.fall * dt);
        } else l.fall = 0;
      }
      const hang = l.kind === 'fruit' && l.at === 'place',
        sw = hang ? 0.1 * Math.sin(this.g.time * 1.3 + l.p.x) : 0;
      l.prop.place(
        l.p.x + sw * 0.6,
        l.p.y + 0.5 * Math.sin(l.hop * Math.PI),
        l.p.z,
        l.yaw + (l.kind === 'drum' ? 0 : l.kind === 'frog' ? 0.5 : l.p.x),
        sw,
        l.kind === 'drum' ? 1.12 : l.kind === 'frog' ? 1.35 : 1,
      );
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
                new THREE.Euler(-0.14 * this.slip, 0, this.slip * (0.72 + 0.07 * Math.sin(this.g.time * 16))),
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
        hop = 0.1 * Math.abs(Math.sin(this.g.time * 4.5));
      this.chick.place(dr.x, dr.y + 0.8 + hop, dr.z, 0.4 + 0.5 * Math.sin(this.g.time));
      this.shell.place(dr.x + 0.75, heightAt(dr.x + 0.75, dr.z + 0.4), dr.z + 0.4, 0.5);
    }
    this.lamps();
  }
  /** Fires in the dark lift the night off the paper around them. The page has room for a few: the nearest get them. */
  private lamps() {
    const n = this.night(),
      cam = this.g.rig.cam,
      R = U.uRes.value,
      me = this.g.hero.pos,
      guard = this.guard,
      lit: { d: number; x: number; y: number; r: number; w: number }[] = [];
    const put: PutLamp = (seed, x, y, z, r, w) => {
      if (w < 0.02) return;
      const far = cam.position.distanceTo(this.tv.set(x, y, z)),
        v = this.tv.project(cam);
      if (v.z > 1) return;
      const flicker = 1 + 0.03 * Math.sin(this.g.time * 9 + seed) + 0.02 * Math.sin(this.g.time * 23 + seed * 2);
      lit.push({
        d: Math.hypot(x - me.x, z - me.z),
        x: (v.x * 0.5 + 0.5) * R.x,
        y: (v.y * 0.5 + 0.5) * R.y,
        r: (r * U.uPx.value * flicker) / far,
        w,
      });
    };
    put(0, FIRE.x, heightAt(FIRE.x, FIRE.z) + 0.5, FIRE.z, 7.4, n);
    put(1, guard.w.x, guard.w.y + 1, guard.w.z, 3.6, guard.asleep ? 0 : n);
    put(2, STALL.x + 1.9, heightAt(STALL.x, STALL.z) + 0.8, STALL.z - 0.9, 4.0, n);
    PITS.forEach((q, i) => put(3 + i, q.x, heightAt(q.x, q.z) + 0.4, q.z, 4.4, n));
    put(5, STOVE.x, this.floor + 1.8, STOVE.z, 2.6, n);
    this.marsh.lamps(put, n);
    lit.sort((a, b) => a.d - b.d);
    this.g.pipe.lamps.forEach((l, i) => {
      const q = lit[i];
      if (q) l.set(q.x, q.y, q.r, q.w);
      else l.w = 0;
    });
  }
  // ---------------------------------------------------------------- the sheet on top
  draw(dt: number) {
    const g = this.g,
      h = g.hero,
      S = this.S,
      pg = this.page,
      head = this.tv,
      cam = g.rig.cam,
      V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    if (this.paused) dt = 1 / 60;
    pg.begin(cam, dt);
    const sneaky = g.input.sneaking || (g.override?.sneak ?? false);
    this.men.forEach((m, i) => {
      const w = m.w,
        d = w.dist(h.pos.x, h.pos.z),
        granny = m.aside,
        id = 'm' + i,
        top = V(w.x, w.y + 1.78 * m.p.size + (m.act === 'alarm' ? 0.35 : 0), w.z);
      this.gaze.set(
        id,
        w.x,
        w.z,
        w.yaw + m.headYaw * 0.7,
        Math.max(1, m.range),
        granny || m.asleep || m.posting || m.p.kind === 'kid' || m.hunting || this.trip.on || S.done
          ? 0
          : d < 21 && (sneaky || m.sus > 0.1 || d < 15)
            ? fanStrength(m.sus)
            : 0,
        dt,
        this.senses,
      );
      if (d > 32 || granny) return;
      if (m.signal !== 'calm') drawSignal(pg, id, top, m, dt);
      else if (m.mode === 'puzzled') pg.mark(id, top, 'ask', dt, 1, 50);
      else if (m.mode === 'puff') pg.mark(id, top, 'sweat', dt, 1, 46);
      else if (m.mode === 'adore') pg.mark(id, top, 'heart', dt, 1, 50);
      else if (m.mode === 'greet') {
        if (m.t < WONDER) pg.mark(id, top, 'ask', dt, 0.5, 54);
        else pg.bubble(id + 'ok', top, ['man', 'heart'], dt, false, 46);
      } else if (!m.asleep) drawSignal(pg, id, top, m, dt);
    });
    const busy = this.marsh.busy || this.intro >= 0 || this.trip.on || this.nap >= 0 || this.fin >= 0,
      above = head
        .copy(h.headPos)
        .add(V(0, 0.62 + (S.hat === 'worn' ? 0.35 : 0), 0))
        .clone();
    this.marsh.draw(dt, above, !busy && !this.chased && !this.paused, !!this.thought);
    this.gaze.flush();
    // how much of him sticks out, while anybody could look
    const watch =
      !busy &&
      !this.work &&
      !this.chased &&
      this.men.some((m) => !m.aside && m.p.kind !== 'kid' && !m.asleep && m.w.dist(h.pos.x, h.pos.z) < 15);
    const slips = watch && !!this.slipWhy;
    if (slips) pg.bubble('slip' + this.slipWhy, above, ['hat', this.slipWhy!, 'bang'], dt, false, 44);
    else if (watch && !this.thought) {
      const e = this.senses.exposed(h, Math.hypot(h.vel.x, h.vel.z)),
        hidden = e.body < 0.05 && e.head < 0.05;
      if (S.hat === 'worn' && !hidden) pg.bubble('disguised', above, ['hat', 'tick'], dt, false, 38);
      else pg.mark('eye', above, hidden ? 'eyeShut' : e.body < 0.05 ? 'eyeHalf' : 'eyeOpen', dt, 1, 44);
    }
    if (this.thought && !busy && !this.chased && !slips && !this.marsh.speaking)
      pg.bubble('think' + this.thought.icons.join(), above, this.thought.icons, dt);
    // the old woman: two things to eat, whatever they are, and the bread, for a thing to wear
    const st = V(STALL.x + 0.7, heightAt(STALL.x, STALL.z) + 1.75, STALL.z - 0.7),
      sd = Math.hypot(h.pos.x - STALL.x, h.pos.z - STALL.z);
    if (sd < 8.5 && !busy && !this.work) {
      /* one thing at a time: first the sign */ const other = FOOD.filter((k) => k !== 'bread'),
        any = other[Math.floor(g.time * 1.4) % other.length]! as Icon;
      if (S.hat === 'stall')
        pg.bubble(
          'granny',
          st,
          [
            ...Array.from({ length: PRICE - 1 }, (_, i): Icon => (i < this.anyGiven ? 'tick' : any)),
            this.breadGiven ? 'tick' : 'bread',
            'arrow',
            'hat',
          ],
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
      else if (S.pal === 'met' && this.carry?.kind === 'stone') pg.bubble('pal2', ft, ['stone', 'heart'], dt, false, 52);
    }
    // the girl at the window has baked, and it has come out well
    {
      const girl = this.men.find((m) => m.p.kind === 'girl')!,
        gd = girl.w.dist(h.pos.x, h.pos.z),
        top = V(girl.w.x, this.floor + 3.8, girl.w.z);
      if (gd < 12 && !busy && this.night() < 0.6) {
        if (girl.act === 'stir' || girl.act === 'sniff')
          pg.bubble(
            'girl',
            top,
            ['bread', this.loot.find((l) => l.spot.id === 'loaf')!.at === 'place' ? 'heart' : 'ask'],
            dt,
            true,
            48,
          );
        else if (girl.duck > 0.02 || girl.act === 'alarm') pg.mark('girl!', top, 'bang', dt, 1, 54);
        else if (girl.act === 'scratch') pg.mark('girl?', top, 'ask', dt, 1, 54);
      }
    }
    // where to, at the margin, when it is out of the picture
    if (!busy && !this.chased) {
      const c = this.carry,
        egg = this.egg,
        bog = this.marsh.inside > 0.5,
        loaf = this.loot.find((l) => l.spot.id === 'loaf')!;
      if (c?.kind === 'drum') pg.point(V(NEST.x, h.pos.y, NEST.z), 'nest', h.pos);
      else if (c?.kind === 'stone' && f.visible) pg.point(V(f.w.x, h.pos.y, f.w.z), 'pal', h.pos);
      else if (c && this.takes(c.kind) && !bog) pg.point(V(RUG.x, h.pos.y, RUG.z), 'hat', h.pos);
      else if (
        !c &&
        S.pal !== 'ally' &&
        !S.done &&
        (egg.at === 'ground' || (egg.at === 'place' && (this.marsh.eggFree || (S.pal === 'met' && !bog)))) &&
        !['greet', 'ask', 'arrive'].includes(f.mode)
      )
        pg.point(V(egg.p.x, h.pos.y, egg.p.z), this.marsh.eggFree || egg.at === 'ground' ? 'stone' : 'brood', h.pos);
      else if (!c && !bog && S.hat === 'stall' && !this.breadGiven && this.anyGiven >= PRICE - 1 && loaf.at === 'place')
        pg.point(V(loaf.p.x, h.pos.y, loaf.p.z), 'bread', h.pos);
    }
    // ---- teaching: a key cap next to the thing it works on, until it has been used
    if (!busy && !this.paused) {
      const feet = V(h.pos.x, h.pos.y, h.pos.z),
        mid = V(h.pos.x, h.pos.y + 0.2, h.pos.z),
        aim: Icon = g.input.touch ? 'hand' : 'mouse';
      if (!this.knows('move') || this.walked < 3) pg.wasd(feet, dt);
      const n = this.carry || this.grab || this.give ? null : this.nearest();
      if (this.hatNear() && !this.carry) {
        const [x, z] = this.hatPos();
        pg.hint('hat', V(x, heightAt(x, z) + 1.4, z), ['keyE'], dt, 0, 0, true);
      } else if (n && !this.chased) {
        const p = n.l.p.clone().add(V(0, n.l.kind === 'drum' ? 1.2 : 0.62, 0));
        pg.shun(h.spheres.slice(0, 7), g.rig.cam);
        if (n.ok) pg.hint('grab' + n.l.spot.id, p, ['keyE'], dt, 0, 0, true, true);
        else pg.hint('aim' + n.l.spot.id, p, [aim, n.l.p.y > h.headPos.y ? 'up' : 'down'], dt, 0, 0, false, true);
      }
      const c = this.carry;
      if (c && !this.give && !this.grab) {
        const rug = Math.hypot(h.pos.x - RUG.x, h.pos.z - RUG.z) < 3.9 && this.takes(c.kind),
          pal = c.kind === 'stone' && f.visible && fd < 5,
          home = c.kind === 'drum' && Math.hypot(h.pos.x - NEST.x, h.pos.z - NEST.z) < 6;
        if (rug) pg.hint('rug', V(RUG.x, heightAt(RUG.x, RUG.z) + 0.8, RUG.z), ['keyE'], dt, 0, 0, true);
        else if (pal) pg.hint('topal', ft.clone().add(V(0, -2.3, 0)), ['keyE'], dt, 30, 0, true);
        else if (home) pg.hint('home', V(NEST.x, heightAt(NEST.x, NEST.z) + 0.9, NEST.z), ['keyE'], dt, 0, 0, true);
        else if (isFood(c.kind) && (this.down > 0.12 || !this.knows('eat')))
          pg.hint(
            'eat',
            mid,
            ['keyE', 'chew'],
            dt,
            70,
            this.down > 0.05 && !this.justGot ? clamp(this.down / 0.6) : !this.knows('eat') ? (g.time * 0.7) % 1 : 0,
          );
      }
      const lunch = this.eater,
        ld = lunch.w.dist(h.pos.x, h.pos.z);
      if (!this.knows('sneak') && this.knows('act') && (ld < 12 || watch) && !this.chased)
        pg.hint('sneak', mid, ['keySpace', 'eyeShut'], dt, 74);
      if (this.chased && !this.knows('run')) pg.hint('run', mid, ['keyShift'], dt, 74, 0, true);
      if (f.ready && S.pal === 'ally' && !this.carry && fd < 8 && !n && !this.hatNear()) {
        const t = this.bonkTarget();
        if (t && (!this.knows('bonk') || (S.rope && Math.hypot(t.x - POST.x, t.z - POST.z) < 0.1))) {
          pg.hint('bonk', ft.clone().add(V(0, 0.1, 0)), ['keyE', 'bonk'], dt);
          pg.mark('bonkat', V(t.x, heightAt(t.x, t.z) + 2, t.z), 'down', dt, 1, 44);
        }
      }
      if (
        S.naps === 0 &&
        (S.ate || S.seconds > 60) &&
        !this.carry &&
        !n &&
        Math.hypot(h.pos.x - NEST.x, h.pos.z - NEST.z) < 2.3 &&
        this.idle > 1
      )
        pg.hint('nap', mid, ['keyE', this.drum.at === 'place' ? 'clock' : 'sleep'], dt, 70);
    }
    pg.end(dt, h.pos);
    if (this.nap > 0.9 && this.drum.at === 'place') pg.wait(g.clock, this.beat);
    else if (this.nap > 2 && this.nap < 4.2) pg.plate(['moon', 'sleep']);
    this.marsh.plate();
    this.trip.plate();
    if (this.fin > 18.6 && this.fin < 21.2) pg.plate(['me', 'heart', 'pal', 'drum', 'awake']);
    if (this.paused) pg.help(g.input.touch, this.restart / START_OVER, g.input.own);
  }
  /** Captures of the first clearing: no scene running, nobody thinking, nothing learnt or waiting to be taught. */
  mute() {
    this.marsh.mute();
    this.intro = this.nap = this.fin = -1;
    this.trip.stop();
    const h = this.g.hero;
    h.lie = h.lieS = h.shut = h.reachK = h.wide = 0;
    this.thought = null;
    this.idle = -60;
    this.shown = false;
    this.walked = 9;
    this.S.learn = ['move', 'neck', 'act', 'sneak', 'run', 'eat', 'bonk'];
    this.S.naps = 1;
    this.page.blank = 0;
    this.ringT = 99;
  }
  get busy() {
    return (this.marsh?.busy ?? false) || this.intro >= 0 || this.trip.on || this.nap >= 0 || this.fin >= 0;
  }
  /** Gray room: everybody back to his place, counts to zero, him at a spot. */
  trial(x: number, z: number) {
    this.S = { ...fresh(), learn: ['move'] };
    this.trip.stop();
    this.chased = false;
    this.page.blank = 0;
    for (const l of this.loot) l.home();
    this.carry = null;
    this.grab = this.give = null;
    for (const m of this.men) {
      m.stop = 0;
      m.reset();
      m.wary = 0;
    }
    for (const k in this.counts) this.counts[k as keyof typeof this.counts] = 0;
    this.g.clock = 9;
    const h = this.g.hero;
    h.lie = h.lieS = h.reachK = 0;
    h.teleport(x, z, Math.atan2(CAMP.x - x, CAMP.z - z));
    this.g.rig.snap(h);
  }
  report() {
    const S = this.S;
    return {
      swamp: this.marsh.report(),
      steps: this.steps,
      seconds: Math.round(S.seconds),
      clock: +this.g.clock.toFixed(1),
      foods: S.given,
      hat: S.hat,
      pal: S.pal,
      palMode: this.friend.mode,
      rope: S.rope,
      done: S.done,
      carry: this.carry?.spot.id ?? null,
      ...this.counts,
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
