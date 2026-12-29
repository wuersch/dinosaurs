import * as THREE from 'three';
import type { Game } from '../main';
import type { Intent } from '../core/input';
import { DUSK, darkness, isNight } from '../core/clock';
import { clamp, smooth } from '../core/rng';
import { onSetting, settings } from '../core/settings';
import { U } from '../render/glsl';
import { reachable } from '../world/terrain';
import { names } from '../ui/pad';
import { MOUTH_KEY, type Icon } from '../ui/icons';
import { Page } from '../ui/page';
import { Cast } from './cast';
import { Front } from './front';
import { Gaze } from './gaze';
import { CAVES, COVERS, LOOT } from './layout';
import { Loot, floorAt, isFood } from './loot';
import { Prop } from './props';
import type { PutLamp, Region, Taker } from './region';
import { regions } from './regions';
import { KEY, fresh, readSave, setAside, stored, type State } from './save';
import { Senses } from './senses';
/** What is true wherever he is: the day, the save, his mouth and what is in it, his thoughts, the sheet on top. Whatever belongs to one place is in its region. */
export class Session {
  /** Everything is said and shown. Without it people only show what they want, and he only what he feels. */ get hints() {
    return settings.hints;
  }
  S = fresh();
  regions: Region[] = [];
  loot: Loot[] = [];
  senses!: Senses;
  gaze!: Gaze;
  readonly page = new Page();
  readonly front: Front;
  /** the title scene: he sleeps until the player starts, and it stays morning */ get waiting() {
    return this.front.title;
  }
  carry: Loot | null = null;
  paused = false;
  /** by: whoever has a hold on the thing moves it instead, as long as it says true */ grab: {
    l: Loot;
    t: number;
    got: boolean;
    by?: (t: number) => boolean;
    /** the key again, and he lets go of it */ drop?: () => void;
  } | null = null;
  give: { t: number; at: THREE.Vector3; by: Taker | null } | null = null;
  thought: { icons: Icon[]; t: number } | null = null;
  /** somebody is after him, or was until just now */ chased = false;
  /** right now */ hunted = false;
  /** nobody else needs to look at him: he is hunted already, or safe */ taken = false;
  /** the camp keeps its night */ dark = false;
  /** steps since the start */ n = 0;
  walked = 0;
  idle = 0;
  /** where a thought hangs, over his head and whatever is on it */ readonly above = new THREE.Vector3();
  brow = 0;
  counts = { detections: 0, chases: 0, escapes: 0, caught: 0, stolen: 0, given: 0, eaten: 0, bonks: 0, naps: 0, suspicions: 0 };
  readonly steps: string[] = [];
  private down = 0;
  private wasAct = false;
  private justGot = false;
  private pep = 0;
  private chewT = 0;
  private saveT = 0;
  private shown = false;
  private tm = new THREE.Matrix4();
  private tv = new THREE.Vector3();
  constructor(
    readonly g: Game,
    readonly gray: boolean,
  ) {
    this.front = new Front(this, g);
    let was = settings.hints;
    onSetting(() => {
      /* what he is just thinking was meant for the other way */ if (settings.hints !== was) this.thought = null;
      was = settings.hints;
    });
  }
  async load() {
    const { pipe, world } = this.g,
      cast = new Cast();
    await cast.load();
    this.senses = new Senses(
      COVERS,
      world.obstacles.filter((o) => o.h),
    );
    this.gaze = new Gaze(pipe.scene);
    this.loot = LOOT.map((s) => new Loot(s, new Prop(pipe, s.kind)));
    this.g.input.onPause = () => this.front.toggle();
    this.regions = regions(this);
    for (const r of this.regions) r.load(cast);
    const q = new URLSearchParams(location.search),
      old = stored(),
      raw = q.has('new') ? null : old,
      s = readSave(raw),
      /* the tools go straight into the game: ?skip without the waking either, ?new with a new game, ?play with whatever there is. ?new=title is a new game from the title on */ direct =
        this.gray || q.has('skip') || q.has('play') || (q.has('new') && q.get('new') !== 'title'),
      begin = () => {
        this.begin(!this.gray && !q.has('skip'));
        this.entry = direct ? 'game' : 'title';
      };
    if (!s) {
      setAside(old);
      begin();
    } else
      try {
        this.restore(s.state, s.map);
        this.entry = direct ? 'game' : 'menu';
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
    addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.save();
    });
  }
  /** what the player sees first */ entry: 'game' | 'title' | 'menu' = 'game';
  /** the first thing of a kind, or the one with that id */ thing(k: string) {
    const l = this.loot.find((q) => q.spot.id === k || q.kind === k);
    if (!l) throw new Error(`there is no "${k}" in LOOT`);
    return l;
  }
  get busy() {
    return this.regions.some((r) => r.busy);
  }
  // ---------------------------------------------------------------- beginning, saving
  private begin(sleep: boolean) {
    this.S = fresh();
    this.g.clock = this.S.clock;
    this.g.hero.teleport(...this.S.hero);
    this.g.rig.snap(this.g.hero);
    for (const r of this.regions) {
      r.settle();
      r.begin?.(sleep);
    }
  }
  save() {
    if (this.gray || !this.shown || this.waiting || this.regions.some((r) => r.midway)) return;
    const h = this.g.hero;
    this.S.hero = [h.pos.x, h.pos.z, h.yaw];
    this.S.clock = this.g.clock;
    this.S.loot = this.loot.map((l) => [
      l.spot.id,
      l.at === 'mouth'
        ? isFood(l.kind) || l.kind === 'stone' || l.kind === 'drum' || l.kind === 'frog' || l.kind === 'glowcap'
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
    for (const r of this.regions) [x, z] = r.shelter?.(x, z) ?? [x, z];
    [x, z] = reachable(x, z, g.world.obstacles);
    g.hero.teleport(x, z, s.hero[2]);
    g.rig.snap(g.hero);
    for (const [id, at, lx, lz] of s.loot) {
      const l = this.loot.find((q) => q.spot.id === id);
      if (!l) continue;
      l.at = at;
      /* an older save may hold one that a morning had put out */ if (l.spot.late && at === 'place') l.home();
      if (at === 'ground') {
        const [X, Z] = reachable(lx, lz, g.world.obstacles);
        l.p.set(X, floorAt(X, Z) + 0.25, Z);
      }
    }
    for (const r of this.regions) r.settle();
  }
  /** The save is put aside, and the page begins again with a new game. How he is steered and the settings have keys of their own and stay. */ startOver() {
    this.save();
    setAside(stored());
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* nothing was stored either */
    }
    this.shown = false;
    const u = new URL(location.href);
    u.searchParams.set('new', 'title');
    location.href = u.href;
  }
  step(name: string) {
    this.g.bus.emit('quest.step', { step: name });
    if (!this.steps.includes(name)) this.steps.push(name);
  }
  /** A secret is found: written down, four stars over his head, and saved. False if he had it already. */
  secret<T extends string>(found: T[], id: T) {
    if (found.includes(id)) return false;
    found.push(id);
    this.g.bus.emit('secret.found', { id });
    this.step('secret ' + id);
    const p = this.g.hero.headPos;
    for (let i = 0; i < 4; i++) this.page.puff('star', new THREE.Vector3(p.x + (i - 1.5) * 0.4, p.y + 0.3, p.z), 1 + i * 0.25);
    this.save();
    return true;
  }
  /** what the player has already done once */ knows(k: string) {
    return this.S.learn.includes(k);
  }
  learn(k: string) {
    if (!this.knows(k)) this.S.learn.push(k);
  }
  /** One place decides how much is said: plain is for everybody, full with the hints shown. */ pick<A, B>(plain: A, full: B) {
    return this.hints ? full : plain;
  }
  /** full: with what to do next, only with the hints shown. plain: what he feels or what has just happened */
  think(full: Icon[], t = 5, plain: Icon[] | null = null) {
    const icons = this.pick(plain, full);
    if (icons) this.thought = { icons, t };
  }
  /** he has done this with the key for the mouth */ did(what: string) {
    this.learn(this.knows('act') ? 'act2' : 'act');
    this.learn('=' + what);
  }
  /** whether that key is still shown for it: until it has been used twice, and after that for what is new */ teaches(
    what: string,
  ) {
    return this.hints || !this.knows('act2') || !this.knows('=' + what);
  }
  private moodT = 20;
  /** Everybody hears this. */
  loud(x: number, z: number, r: number) {
    for (const q of this.regions) q.hear?.(x, z, r);
  }
  night() {
    return darkness(this.g.clock);
  }
  // ---------------------------------------------------------------- what the player may do right now
  control(it: Intent, dt: number): Intent {
    if (this.paused) return { ...it, moveX: 0, moveY: 0, run: false, sneak: false };
    if (this.waiting) return { ...it, moveX: 0, moveY: 0, neckX: 0, neckY: 0, camX: 0, camD: 0, run: false, sneak: false, act: false };
    const press = it.act && !this.wasAct,
      lift = !it.act && this.wasAct;
    this.wasAct = it.act;
    if (it.act) this.down += dt;
    for (const r of this.regions) it = r.steer(it, dt);
    if (this.busy) {
      this.down = 0;
      return it;
    }
    if (press && this.grab?.drop && this.grab.t > 0.5) this.grab.drop();
    if (this.grab || this.give) return { ...it, moveX: it.moveX * 0.35, moveY: it.moveY * 0.35 };
    const c = this.carry;
    if (press) this.down = 0;
    if (press && c && this.regions.some((r) => r.pressFull?.())) {
      /* that was all this press was for: it neither eats what he holds nor puts it down */ this.down = -9;
      return it;
    }
    if (press && !c) {
      if (this.regions.some((r) => r.press())) return it;
      this.mouthDo();
    }
    if (c && isFood(c.kind) && it.act && this.down > 0.6 && !press) {
      if (c.kind === 'bread') this.longFor();
      else this.eat(c);
      this.down = -9;
    } else if (c && lift && this.down >= 0 && this.down < 0.6 && !this.justGot) this.letGo(c);
    if (lift) {
      this.justGot = false;
      this.down = 0;
    }
    return it;
  }
  private reachable(l: Loot) {
    if (l.at !== 'place' && l.at !== 'ground') return 0;
    if (l === this.carry || this.regions.some((r) => r.guards?.(l) || r.hides?.(l))) return 0;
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
    if (y < 1.1 && this.high) return 1;
    /* food that lies about he takes from anywhere round him, also from under his feet: in his nest and at the bowl the same key would lay him down on it */ if ((l.kind === 'frog' || this.lies(l)) && flat < 3.3) return 2;
    /* it meets him halfway */ return Math.hypot(l.p.x - h.x, l.p.y - h.y, l.p.z - h.z) < (y < 1.1 ? 3.6 : 3.1)
      ? 2
      : flat < 3.4
        ? 1
        : 0;
  }
  /** food that was put down somewhere */ private lies(l: Loot) {
    return l.at === 'ground' && isFood(l.kind) && l.p.y - floorAt(l.p.x, l.p.z) < 1.1;
  }
  /** what his mouth would take, or could if his head were elsewhere */ nearest() {
    let best: { l: Loot; ok: boolean } | null = null,
      d = 99;
    const h = this.g.hero.spheres[5]!,
      e = this.thing('stone'),
      /* she has just given it to him: no frog comes in between */ egg =
        (e.at === 'place' || e.at === 'ground') &&
        this.S.swamp.pups.every((q) => q === 2) &&
        Math.hypot(e.p.x - h.x, e.p.z - h.z) < 7;
    for (const l of this.loot) {
      const r = this.reachable(l);
      if (!r || (l.kind === 'frog' && egg)) continue;
      const q =
        Math.hypot(l.p.x - h.x, l.p.z - h.z) +
        (r === 1 ? 5 : 0) -
        /* what the story needs is never hidden by a fish beside it; a drum that is still tied is not needed yet, and hides no bread */ (l.kind ===
          'stone' ||
        l.kind === 'bread' ||
        (l.kind === 'drum' && !this.S.jungle.rope)
          ? 3
          : 0);
      if (q < d) {
        d = q;
        best = { l, ok: r === 2 };
      }
    }
    return best;
  }
  private mouthDo() {
    const n = this.nearest();
    if (n?.ok) {
      if (!this.regions.some((r) => r.takes?.(n.l))) this.grab = { l: n.l, t: 0, got: false };
      return;
    }
    /* bending down to a frog is not a word to the friend */ if (n?.l.kind === 'frog') return;
    /* nor does he lie down on his food: he is told to lower his neck */ if (n && this.high && this.lies(n.l)) {
      this.lowerT = 2.5;
      return;
    }
    if (!this.regions.some((r) => r.pressIdle?.()) && !n) this.g.hero.sighNow();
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
    for (const r of this.regions) r.ate?.();
    this.save();
  }
  /** The bread is for somebody else, and he knows it. He sniffs at it, and that is all. */
  private longFor() {
    const h = this.g.hero;
    h.sighNow();
    this.page.puff('bread', h.headPos, 1.6);
    this.g.bus.emit('belly.rumble', { x: h.pos.x, z: h.pos.z });
  }
  /** his neck is up: from there he neither takes nor gives what is down here */ private get high() {
    return this.g.hero.neckY > 0.35;
  }
  /** Who would take it here, and whether it can change hands: his neck is not up, and it is no further than he reaches when he takes something. */
  private taker(l: Loot) {
    for (const r of this.regions) {
      const by = r.wants?.(l);
      if (!by) continue;
      const h = this.g.hero.spheres[5]!,
        flat = Math.hypot(h.x - by.at.x, h.z - by.at.z);
      return { by, ok: !this.high && flat < 3.6 };
    }
    return null;
  }
  /** seconds for which he is told to lower his neck first */ private lowerT = 0;
  private letGo(l: Loot) {
    const t = this.taker(l);
    if (t?.ok) {
      this.give = { t: 0, at: t.by.at, by: t.by };
      return;
    }
    for (const r of this.regions) r.refuse?.(l);
    const h = this.g.hero,
      m = this.tv.setFromMatrixPosition(h.mouth);
    /* neck up: he keeps it */ if (this.high) {
      this.lowerT = 2.5;
      return;
    }
    const at = new THREE.Vector3(m.x + Math.sin(h.yaw) * 0.3, floorAt(m.x, m.z) + l.rest, m.z + Math.cos(h.yaw) * 0.3);
    this.give = { t: 0, at, by: null };
  }
  private laid(l: Loot) {
    this.g.bus.emit('item.place', { kind: l.kind });
    for (const r of this.regions) r.dropped?.(l);
  }
  /** Caught, by whomever: what belongs to the camp goes back there, the egg to the croc mother, his own fruit grows again, anything else is gone. */
  loseMouthful() {
    const l = this.carry;
    if (!l) return;
    if (l.spot.camp || l.kind === 'fruit' || l.kind === 'stone') l.home();
    else l.at = 'gone';
    this.carry = null;
  }
  /** a new day: whatever was eaten or carried off has grown, been cooked or been put out again */ morning() {
    for (const l of this.loot)
      if (isFood(l.kind) && l !== this.carry && l.at !== 'rug' && !(l.kind === 'bread' && l.at === 'ground')) l.home();
  }
  // ---------------------------------------------------------------- every step
  update(dt: number, it: Intent) {
    if (this.paused) return;
    const g = this.g,
      h = g.hero,
      sp = Math.hypot(h.vel.x, h.vel.z);
    /* the time before Start is not playing */ if (!this.waiting) this.S.seconds += dt;
    this.walked += sp * dt;
    this.idle = sp > 0.3 ? 0 : this.idle + dt;
    this.pep = Math.max(0, this.pep - dt);
    this.shown = true;
    // the day goes round in about nine minutes, the night faster
    this.dark = isNight(g.clock, DUSK.camp);
    const timeless = this.regions.some((r) => r.timeless);
    if (!timeless) {
      const was = g.clock;
      g.clock = (g.clock + dt * (this.dark ? 0.062 : 0.038)) % 24;
      if (was < 6 && g.clock >= 6) this.morning();
    }
    if (++this.n % 5 === 0) g.pipe.setTime(g.clock);
    if (sp > 0.5) this.learn('move');
    if (Math.abs(it.neckY) > 0.5) this.learn('neck');
    if (it.sneak && sp > 0.4) this.learn('sneak');
    if (it.run && sp > 3) this.learn('run');
    for (const r of this.regions) r.update(dt, it);
    if (this.thought && (this.thought.t -= dt) < 0) this.thought = null;
    this.moodT -= dt;
    if (!this.thought && this.idle > 9 && !this.chased && !timeless)
      if (this.hints) {
        this.idle = 2;
        const w = this.regions.map((r) => r.plan?.() ?? []).find((q) => q.length);
        if (w) this.think(w, 5);
      } else if (this.moodT < 0) {
        this.moodT = 45;
        const w = this.regions.map((r) => r.mood?.() ?? []).find((q) => q.length);
        if (w) this.think(w, 4, w);
      }
    this.mouthMoves(dt);
    for (const r of this.regions) r.after?.(dt, it);
    this.saveT += dt;
    if (this.saveT > 6 && !this.hunted) {
      this.saveT = 0;
      this.save();
    }
    h.speedK = (this.carry?.kind === 'drum' ? 0.86 : 1) * (this.pep > 0 ? 1.12 : 1);
    h.chew += this.chewT > 0 ? dt * 12 : 0;
    this.chewT = Math.max(0, this.chewT - dt);
    g.rig.room = Math.max(0, ...this.regions.map((r) => r.room ?? 0));
    g.rig.tilt = Math.max(0, ...this.regions.map((r) => r.tilt ?? 0));
    g.rig.rise = Math.max(0, ...this.regions.map((r) => r.rise ?? 0));
    this.placeLoot(dt);
  }
  /** The neck darts out, takes hold, and comes back; or sets something down. */
  private mouthMoves(dt: number) {
    const h = this.g.hero,
      q = this.grab,
      v = this.give;
    if (q && (q.t += dt) && !q.by?.(q.t)) {
      h.reach.copy(q.l.p);
      if (q.l.kind === 'drum') h.reach.y += 0.6;
      h.reachK = q.got ? 1 - smooth(0.24, 0.62, q.t) : smooth(0, 0.22, q.t);
      if (!q.got && q.t > 0.24) {
        q.got = true;
        q.l.at = 'mouth';
        this.carry = q.l;
        this.justGot = true;
        this.did(q.l.kind);
        if (this.aimed === q.l) this.learn('aim');
        if (q.l.spot.camp) this.counts.stolen++;
        this.g.bus.emit('item.grab', { kind: q.l.kind });
        this.step(q.l.kind === 'drum' || q.l.kind === 'stone' ? 'took ' + q.l.kind : 'took food');
      }
      if (q.t > 0.64) {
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
        l.at = v.by?.as ?? 'ground';
        if (v.by) {
          this.counts.given++;
          this.did(v.by.to);
          this.learn('put');
          this.g.bus.emit('item.give', { kind: l.kind, to: v.by.to });
          v.by.done();
        } else {
          this.laid(l);
        }
        this.save();
      }
      if (v.t > 0.8) {
        this.give = null;
        h.reachK = 0;
      }
    }
  }
  /** In his mouth, or where it lies. What somebody else carries is placed by whoever that is. */
  private placeLoot(dt: number) {
    const h = this.g.hero,
      p = h.pos;
    for (const l of this.loot) {
      if (l.at === 'mouth') {
        l.prop.visible = true;
        const drum = l.kind === 'drum';
        l.prop.follow(
          this.tm.copy(h.mouth).multiply(new THREE.Matrix4().makeTranslation(0, drum ? -0.66 : -0.08, drum ? 0.05 : 0.12)),
        );
        continue;
      }
      if (l.at === 'dome') continue;
      l.prop.visible = l.at !== 'gone' && Math.hypot(l.p.x - p.x, l.p.z - p.z) < 36 && !this.regions.some((r) => r.hides?.(l));
      if (!l.prop.visible) continue;
      if (l.at === 'ground') {
        const y = floorAt(l.p.x, l.p.z) + l.rest;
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
  }
  /** Fires in the dark lift the night off the paper around them. The page has room for a few: the nearest get them. Once for each picture, when the camera stands where it is taken from: between two steps it doesn't. */
  lamps() {
    const n = this.night(),
      cam = this.g.rig.cam,
      R = U.uRes.value,
      me = this.g.hero.pos,
      lit: { d: number; x: number; y: number; r: number; w: number; cold: boolean }[] = [];
    cam.updateMatrixWorld();
    const put: PutLamp = (seed, x, y, z, r, w, cold = false) => {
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
        cold,
      });
    };
    for (const r of this.regions) r.lamps?.(put, n);
    lit.sort((a, b) => a.d - b.d);
    this.g.pipe.lamps.forEach((l, i) => {
      const q = lit[i];
      this.g.pipe.cold[i] = q?.cold ? 1 : 0;
      if (q) l.set(q.x, q.y, q.r, q.w);
      else l.w = 0;
    });
  }
  // ---------------------------------------------------------------- the sheet on top
  draw(dt: number) {
    const g = this.g,
      h = g.hero,
      pg = this.page;
    if (this.paused) dt = 1 / 60;
    pg.pad = g.input.onPad;
    names.xbox = g.input.xbox;
    pg.begin(g.rig.cam, dt);
    pg.pointers = this.hints;
    this.above.copy(h.headPos);
    this.above.y += 0.62 + this.brow;
    for (const r of this.regions) r.marks?.(dt);
    this.gaze.flush();
    const busy = this.busy;
    if (this.thought && !busy && !this.chased && !this.regions.some((r) => r.speaking))
      pg.bubble('think' + this.thought.icons.join(), this.above, this.thought.icons, dt);
    for (const r of this.regions) r.draw?.(dt);
    if (!busy && !this.paused) this.teach(dt);
    pg.end(dt, h.pos);
    for (const r of this.regions) r.plate?.();
    this.front.draw();
  }
  /** the last thing for which he had to be told where to put his head */ private aimed: Loot | null = null;
  /** A key cap next to the thing it works on, as long as it is new. */
  private teach(dt: number) {
    const g = this.g,
      h = g.hero,
      pg = this.page,
      c = this.carry,
      aim: Icon = g.input.touch ? 'hand' : 'mouse',
      n = c || this.grab || this.give ? null : this.nearest(),
      l = n?.l ?? null;
    if (!this.knows('move') || this.walked < 3) pg.wasd(h.pos.clone(), dt);
    if (!this.regions.some((r) => r.hint?.(dt, 'near', l)) && n && (!this.chased || n.l.kind === 'drum')) {
      const p = n.l.p.clone();
      p.y += n.l.kind === 'drum' ? 1.2 : 0.62;
      pg.shun(h.spheres.slice(0, 7), g.rig.cam);
      if (!n.ok) this.aimed = n.l;
      if (n.ok && this.teaches(n.l.kind)) pg.hint('grab' + n.l.spot.id, p, [MOUTH_KEY], dt, 0, 0, true, true);
      else if (!n.ok && (this.hints || !this.knows('aim') || this.lowerT > 0))
        pg.hint('aim' + n.l.spot.id, p, [aim, n.l.p.y > h.headPos.y ? 'up' : 'down'], dt, 0, 0, false, true);
    }
    this.lowerT = (c || n) && this.high ? Math.max(0, this.lowerT - dt) : 0;
    if (c && !this.give && !this.grab) {
      const t = this.taker(c);
      /* he was asked to put it down with his neck up */ if (this.lowerT > 0 && !(t && (this.hints || !this.knows('put')))) {
        pg.shun(h.spheres.slice(0, 7), g.rig.cam);
        pg.hint('lower', h.headPos.clone(), [aim, 'down'], dt, 0, 0, false, true);
      }
      if (t) {
        const p = t.by.at.clone();
        p.y += 0.75;
        pg.shun(h.spheres.slice(0, 7), g.rig.cam);
        /* the key only when it will work; before that, where his head has to go, until he has done it once */ if (t.ok) {
          if (this.teaches(t.by.to)) pg.hint('put' + t.by.to, p, [MOUTH_KEY], dt, 0, 0, true, true);
        } else if (this.high && (this.hints || !this.knows('put'))) pg.hint('putaim', p, [aim, 'down'], dt, 0, 0, false, true);
      } else if (isFood(c.kind) && c.kind !== 'bread' && (this.down > 0.12 || !this.knows('eat')))
        pg.hint(
          'eat',
          new THREE.Vector3(h.pos.x, h.pos.y + 0.2, h.pos.z),
          [MOUTH_KEY, 'chew'],
          dt,
          70,
          this.down > 0.05 && !this.justGot ? clamp(this.down / 0.6) : !this.knows('eat') ? (g.time * 0.7) % 1 : 0,
        );
    }
    for (const r of this.regions) r.hint?.(dt, 'else', l);
  }
  /** Captures of the first clearing: no scene running, nobody thinking, nothing learnt or waiting to be taught. */
  mute() {
    for (const r of this.regions) r.mute();
    const h = this.g.hero;
    h.lie = h.lieS = h.shut = h.reachK = h.wide = 0;
    this.thought = null;
    this.idle = -60;
    this.shown = false;
    this.walked = 9;
    this.S.learn = ['move', 'neck', 'aim', 'act', 'sneak', 'run', 'eat', 'bonk'];
    this.page.blank = 0;
  }
  /** Gray room: everybody back to his place, counts to zero, him at a spot. */
  trial(x: number, z: number, yaw: number) {
    this.S = { ...fresh(), learn: ['move'] };
    this.chased = false;
    this.page.blank = 0;
    for (const l of this.loot) l.home();
    this.carry = null;
    this.grab = this.give = null;
    for (const r of this.regions) r.trial?.();
    for (const k in this.counts) this.counts[k as keyof typeof this.counts] = 0;
    this.g.clock = 9;
    const h = this.g.hero;
    h.lie = h.lieS = h.reachK = 0;
    h.teleport(x, z, yaw);
    this.g.rig.snap(h);
  }
  report() {
    return {
      ...Object.fromEntries(this.regions.map((r) => [r.name, r.report()])),
      steps: this.steps,
      seconds: Math.round(this.S.seconds),
      clock: +this.g.clock.toFixed(1),
      carry: this.carry?.spot.id ?? null,
      ...this.counts,
    };
  }
}
