import { Rng, clamp, damp, smooth } from '../core/rng';
import type { Bus } from '../core/events';
import { onSetting, settings } from '../core/settings';
import type { P2 } from '../world/ground';
import { under, type Under } from './ground';
import { FIRES, PLACES, type Singer } from './places';
import { darkness } from '../core/clock';
import { darkAt, tunnelAt } from '../world/stone';
import { SOUNDS, type Name } from './sounds';
/** Where one listens from: beside him, with the camera's left and right. */
interface Ear {
  x: number;
  z: number;
  yaw: number;
  clock: number;
  /** the menu is open and the world waits */ still: boolean;
  /** how hard he pushes through large plants, 0..1, and where */ brush?: { k: number; x: number; z: number };
}
export interface Played {
  /** s on the sound card's own clock */ t: number;
  name: string;
  x: number;
  z: number;
  /** metres from him */ far: number;
  /** LUFS as it arrives: its own loudness, less the way */ level: number;
  pan: number;
  clock: number;
  why: string;
}
interface Voice {
  near: number;
  src: AudioBufferSourceNode;
  gain: GainNode;
  dull: BiquadFilterNode;
  pan: StereoPannerNode;
  at: P2;
  v: P2;
  size: number;
  bright: number;
  end: number;
}
interface Take {
  buf: AudioBuffer;
  from: number;
  secs: number;
}
/** something that goes on, piece after piece */ interface Side {
  pan: StereoPannerNode;
  next: number;
}
interface Bed {
  name: Name;
  when: (clock: number) => number;
  here: (x: number, z: number) => number;
  gain: GainNode;
  /** left and right have their own pieces, so that it is wide */ sides: Side[];
}
interface Turn {
  s: Singer;
  here: (x: number, z: number) => number;
  t: number;
  /** he has been near enough to hear it */ met: boolean;
}
const /** the volume's three steps */ VOLUME = [0.5, 1.4, 2.6] as const,
  /** behind the menu the world is further away */ BEHIND = 0.4,
  /** never more at once */ MOST = 12,
  /** two pieces of the air lie over each other for so long, seconds */ LAP = 4,
  FILES = [...new Set(Object.values(SOUNDS).map((q) => q.file))],
  /** what one hears in the first moments, behind the title and in the nest. With the air of that hour it is a third of all */ SOON: Name[] = ['click', 'drum', 'step.grass', 'step.forest', 'rustle'],
  /** a twentieth of a second of nothing, as a WAV */ HUSH = `data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACA${'gICA'.repeat(133)}`,
  dB = (v: number) => 20 * Math.log10(v + 1e-9),
  some = (r: Rng, a: number, b: number) => Math.floor(r.range(a, b + 0.999)),
  span = (r: Rng, [a, b]: readonly [number, number]) => r.range(a, b);
/**
 * Everything one hears. It only listens: to the bus and to where he is. It says nothing back, so the game is the same with it and without it.
 * Nothing exists before the player has touched something, or while the sound is off. If anything in here is not to be had, the game is silent, as it was before.
 */
export class Sound {
  ctx: AudioContext | null = null;
  /** for the tools and the listening page: the last things that were played */ readonly log: Played[] = [];
  /** everything goes through here */ out!: GainNode;
  private world!: GainNode;
  /** the paper of the menu: no part of the world, so neither the open menu nor the slow beginning softens it */ private paper!: GainNode;
  private dead = false;
  private readonly r = new Rng((performance.timeOrigin + performance.now()) >>> 0);
  private bank = new Map<string, AudioBuffer>();
  /** done when what is heard first is here, or will not come */ private first: Promise<unknown> | null = null;
  /** on their way, or here and not yet unpacked */ private files = new Map<string, Promise<ArrayBuffer | null>>();
  private met = false;
  private last = new Map<string, number>();
  /** when what may not nag may be heard again, on the sound card's clock */ private rest = new Map<string, number>();
  private voices: Voice[] = [];
  private beds: Bed[] = [];
  private turns: Turn[] = [];
  /** the fire that is nearest */ private fire: (Side & { gain: GainNode; dull: BiquadFilterNode }) | null = null;
  /** it blows when the game begins, so that one hears at once that there is sound */ private wind = 0.8;
  private windTo = 0.8;
  private windT = 8;
  /** when the sound last woke, on its own clock */ private woke = 0;
  private tick = 0;
  private rustled = 0;
  private had = { on: settings.sound, volume: settings.volume };
  private began = false;
  ear: Ear = { x: 0, z: 0, yaw: 0, clock: 9, still: false };
  constructor(bus: Bus) {
    /* browsers want to see a hand first. A key or a click may come at any time again after the sound was taken away, as when an iPad was locked */ for (const e of ['pointerup', 'touchend', 'keydown', 'click'])
      addEventListener(e, () => this.wake(), { capture: true, passive: true });
    /* a gamepad too: Safari takes its first button for a hand, and only in this event; Chrome takes every button, see frame() */ addEventListener('gamepadconnected', () => this.wake());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.ctx?.suspend().catch(() => {});
      else if (this.ctx && settings.sound) void this.ctx.resume().catch(() => {});
    });
    onSetting(() => this.set());
    bus.on('footstep', (e) => this.step(e.x, e.z, e.weight, e.foot));
    /* every ring one sees is heard */ bus.on('frog.croak', (e) => this.play('frog', e, { why: 'frog.croak' }));
    /* one outburst for each chase, and he runs after him while he shouts */ bus.on('caveman.alarm', (e) => {
      const { x, z } = this.ear,
        d = Math.hypot(x - e.x, z - e.z) || 1;
      if (this.may('chase', 12, 12)) this.play('chase', e, { v: { x: ((x - e.x) / d) * 3, z: ((z - e.z) / d) * 3 }, why: 'caveman.alarm' });
    });
    bus.on('kitten.pounce', (e) => {
      if (this.may('meow', 7, 12)) this.play('meow', e, { why: 'kitten.pounce' });
    });
    /* as heavy as he is himself, and on the same rock */ bus.on('giant.step', (e) => this.play('step.stone', e, { size: this.r.range(1, 1.3), rate: 0.9, why: 'giant.step' }));
    bus.on('fisher.dunked', (e) => this.play('splash', e, { why: 'fisher.dunked' }));
    bus.on('hero.snore', (e) => this.play('snore', e, { size: this.r.range(0.8, 1.1), why: 'hero.snore' }));
    /* poking they hop every second or two: only now and then one laughs over it. Who runs past him always does */ bus.on('kid.laugh', (e) => {
      if (e.glad || this.may('laugh', 14, 28)) this.play('laugh', e, { why: 'kid.laugh' });
    });
    bus.on('trunk.break', (e) => this.play(e.falls ? 'fall' : 'crack', e, { why: 'trunk.break' }));
    /* what he does with his mouth is where he is */ bus.on('item.grab', () => this.play('grab', this.ear, { why: 'item.grab' }));
    bus.on('item.place', () => this.play('place', this.ear, { why: 'item.place' }));
    bus.on('item.give', () => this.play('place', this.ear, { why: 'item.give' }));
    bus.on('camp.drum', (e) => this.drum(e));
  }
  get on() {
    return this.ctx?.state === 'running';
  }
  // ---------------------------------------------------------------- coming and going
  private wake(allowed = false) {
    if (this.dead || !settings.sound || document.hidden || this.on) return;
    /* Escape and the like do not count as a hand, and asking too early makes the browser complain */ if (!allowed && navigator.userActivation?.hasBeenActive === false) return;
    try {
      if (!this.ctx) this.build();
      void this.ctx!.resume().catch(() => {});
    } catch {
      this.dead = true;
    }
  }
  /** The world is there and nobody has touched anything yet. The files come now, so that the first touch is heard at once. And a browser that lets this page play anyway, because one plays here often or has allowed it, begins behind the title: whether it does tells a tiny file of silence, without a complaint. */
  private early() {
    if (!settings.sound || this.dead) return;
    for (const f of FILES) void this.get(f);
    if (this.ctx) return;
    try {
      new Audio(HUSH).play().then(
        () => this.wake(true),
        () => {},
      );
    } catch {
      /* then with the first touch */
    }
  }
  private build() {
    const c = new AudioContext({ latencyHint: 'interactive' });
    /* whatever happens, it gets round at the top and is never cut off: straight up to 0.6, then a bend that ends below 1 */ const soft = c.createWaveShaper(),
      curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / 1024 - 1) * 4,
        a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.36 * Math.tanh((a - 0.6) / 0.36));
    }
    soft.curve = curve;
    const quarter = c.createGain();
    quarter.gain.value = 0.25;
    this.out = c.createGain();
    this.out.gain.value = 0;
    this.world = c.createGain();
    this.paper = c.createGain();
    this.paper.gain.value = VOLUME[settings.volume]!;
    this.paper.connect(quarter);
    this.world.connect(this.out).connect(quarter).connect(soft).connect(c.destination);
    for (const p of PLACES) {
      for (const a of p.air) {
        const gain = c.createGain();
        gain.gain.value = 0;
        gain.connect(this.world);
        this.beds.push({
          ...a,
          here: p.here,
          gain,
          sides: [-0.75, 0.75].map((to) => {
            const pan = c.createStereoPanner();
            pan.pan.value = to;
            pan.connect(gain);
            return { pan, next: 0 };
          }),
        });
      }
      for (const s of p.singers) this.turns.push({ s, here: p.here, t: 0, met: false });
    }
    const pan = c.createStereoPanner(),
      gain = c.createGain(),
      dull = c.createBiquadFilter();
    gain.gain.value = 0;
    dull.type = 'lowpass';
    dull.Q.value = 0.4;
    pan.connect(dull).connect(gain).connect(this.world);
    this.fire = { pan, gain, dull, next: 0 };
    this.ctx = c;
    for (const f of FILES) void this.fetch(f);
  }
  private set() {
    const { on, volume } = this.had;
    this.had = { on: settings.sound, volume: settings.volume };
    if (on === settings.sound && volume === settings.volume) return;
    if (!settings.sound) {
      this.level(0.05);
      setTimeout(() => settings.sound || void this.ctx?.suspend().catch(() => {}), 250);
      return;
    }
    this.wake();
    this.level(0.05);
    if (this.ctx) this.paper.gain.value = VOLUME[settings.volume]!;
    /* so that one hears how loud it is now */ setTimeout(() => this.play('frog', this.ear, { why: 'setting' }), on ? 60 : 500);
  }
  private loud() {
    return settings.sound ? VOLUME[settings.volume]! * (this.ear.still ? BEHIND : 1) : 0;
  }
  private level(soon: number) {
    if (!this.ctx) return;
    this.out.gain.cancelScheduledValues(this.ctx.currentTime);
    this.out.gain.setTargetAtTime(this.loud(), this.ctx.currentTime, soon);
  }
  // ---------------------------------------------------------------- takes
  /** Fetched when the world is there, never before: the start of the game does not wait for it. What does not arrive is asked for again when the sound wakes, and else it is silent. */
  private get(file: string): Promise<ArrayBuffer | null> {
    let q = this.files.get(file);
    if (!q) {
      const soon = [...SOON, darkness(this.ear.clock) > 0.5 ? 'jungle.night' : 'jungle.day'].map((n) => SOUNDS[n as Name].file),
        ask = () =>
          fetch(`/sound/${file}`).then(
            (r) => (r.ok ? r.arrayBuffer() : null),
            () => null,
          );
      /* on a slow line all at once would share it, and the drum come among the last */ q = soon.includes(file) ? ask() : (this.first ??= Promise.all(soon.map((f) => this.get(f)))).then(ask);
      this.files.set(file, q);
      void q.then((b) => b || this.files.delete(file));
    }
    return q;
  }
  private async fetch(file: string) {
    try {
      const b = await this.get(file);
      this.files.delete(file);
      if (b) this.bank.set(file, await this.ctx!.decodeAudioData(b));
    } catch {
      /* silent, then */
    }
  }
  /** one of its takes, and not the one that was heard last */ private take(name: Name): Take | undefined {
    const { file, takes } = SOUNDS[name],
      buf = this.bank.get(file);
    if (!buf) return undefined;
    let i = some(this.r, 0, takes.length - 1);
    if (takes.length > 1 && i === this.last.get(name)) i = (i + 1) % takes.length;
    this.last.set(name, i);
    return { buf, from: takes[i]![0]!, secs: takes[i]![1]! };
  }
  /** not again before a while has passed */ private may(what: string, least: number, most: number) {
    const t = this.ctx?.currentTime ?? 0;
    if (!this.on || t < (this.rest.get(what) ?? 0)) return false;
    this.rest.set(what, t + this.r.range(least, most));
    return true;
  }
  // ---------------------------------------------------------------- playing
  /** how it arrives from there: quieter with the way, and duller, for air swallows what is high */
  private from(at: P2, near: number) {
    const dx = at.x - this.ear.x,
      dz = at.z - this.ear.z,
      far = Math.hypot(dx, dz);
    return {
      far,
      gain: near / Math.max(near, far),
      dull: clamp(18000 * Math.exp(-far / 26), 700, 15000),
      pan: (0.85 * (dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw))) / (far + 3),
    };
  }
  play(name: Name, at: P2, { size = 1, bright = 1, rate = 1, v = { x: 0, z: 0 }, paper = false, why = '' } = {}): Voice | null {
    const c = this.ctx;
    if (!c || !this.on || !settings.sound) return null;
    const s = SOUNDS[name],
      loud = s.level + dB(this.from(at, s.near).gain * size);
    /* nobody would hear it */ if (loud < -62) return null;
    const b = this.take(name);
    return b ? this.sound(name, b, at, { size: size * 10 ** ((s.level - s.cut) / 20), near: s.near, bright, rate, v, paper, why, loud }) : null;
  }
  private clicked = 0;
  private ticked = 0;
  /** From one line of the menu to the next: the click again, far softer, a little higher and duller. */
  async move() {
    /* a finger or a mouse that chooses a line at once moves to it first: then only the click is heard */ await Promise.resolve();
    const t = performance.now();
    if (t - this.clicked < 60 || t - this.ticked < 45) return;
    this.ticked = t;
    this.play('tick', this.ear, { rate: 1.25, bright: 0.5, paper: true, why: 'menu' });
  }
  /** Something was chosen in the menu. The very first click also wakes the sound, and is heard as soon as that is awake, or not at all. */
  async click() {
    if (!settings.sound || !this.ctx) return;
    const t = (this.clicked = performance.now());
    await this.ctx.resume().catch(() => {});
    while (!this.bank.has(SOUNDS.click.file) && performance.now() - t < 400) await new Promise((r) => setTimeout(r, 20));
    if (performance.now() - t < 400) this.play('click', this.ear, { paper: true, why: 'menu' });
  }
  private sound(name: Name, b: Take, at: P2, { size, near, bright = 1, rate = 1, v = { x: 0, z: 0 }, paper = false, why, loud }: { size: number; near: number; bright?: number; rate?: number; v?: P2; /** heard on the menu's paper, not in the world */ paper?: boolean; why: string; loud: number }): Voice | null {
    const c = this.ctx;
    if (!c || !this.on || !settings.sound || this.voices.length >= MOST) return null;
    const f = this.from(at, near),
      src = c.createBufferSource(),
      gain = c.createGain(),
      dull = c.createBiquadFilter(),
      pan = c.createStereoPanner();
    src.buffer = b.buf;
    src.playbackRate.value = rate * this.r.range(0.965, 1.035);
    gain.gain.value = f.gain * size;
    dull.type = 'lowpass';
    dull.Q.value = 0.4;
    dull.frequency.value = f.dull * bright;
    pan.pan.value = f.pan;
    src.connect(dull).connect(gain).connect(pan).connect(paper ? this.paper : this.world);
    src.start(0, b.from, b.secs);
    const voice: Voice = { near, src, gain, dull, pan, at: { x: at.x, z: at.z }, v, size, bright, end: c.currentTime + b.secs / src.playbackRate.value };
    this.voices.push(voice);
    src.onended = () => {
      pan.disconnect();
      this.voices = this.voices.filter((q) => q !== voice);
    };
    this.note(name, at, f.far, loud, f.pan, why);
    return voice;
  }
  private note(name: string, at: P2, far: number, level: number, pan: number, why: string) {
    this.log.push({ t: this.ctx!.currentTime, name, x: at.x, z: at.z, far, level, pan, clock: this.ear.clock, why });
    if (this.log.length > 6000) this.log.splice(0, 1000);
  }
  /** Always the same foot, at the moment it comes down: that fits what one sees, and is slow enough for a big animal. All four would patter: they come down nine times a second. */
  private step(x: number, z: number, weight: number, foot: number) {
    if (this.on && !foot) this.tread(under(x, z), x, z, weight);
  }
  private tread(ground: Under, x: number, z: number, weight: number) {
    const w = clamp(weight);
    return this.play(`step.${ground}`, { x, z }, { size: 10 ** ((-14 * (1 - w)) / 20) * this.r.range(0.8, 1.1), bright: clamp(0.25 + 0.75 * w), why: `footstep ${w.toFixed(2)}` });
  }
  /** What keeps him awake: every beat that draws a ring, from the camp over the whole jungle and the swamp, louder the nearer he is and a little louder by night. Inside the mountain it is quiet, and on the warm ground it is gone. */
  private drum(at: P2) {
    const { x, z, clock } = this.ear,
      size = (0.75 + 0.25 * darkness(clock)) * (1 - Math.max(darkAt(x, z), tunnelAt(x, z))) * (1 - smooth(82, 100, this.from(at, 1).far));
    if (size > 0.03) this.play('drum', at, { size: size * this.r.range(0.8, 1), bright: 1.6, why: 'camp.drum' });
  }
  // ---------------------------------------------------------------- all the time
  /** Once for every picture, whether the world moves or not. */
  frame(dt: number, ear: Ear) {
    const was = this.ear.still;
    this.ear = ear;
    if (!this.met) {
      this.met = true;
      this.early();
    }
    if (!this.on) {
      this.began = false;
      if (settings.sound && !this.dead && navigator.getGamepads?.().some((g) => g?.buttons.some((b) => b.pressed))) this.wake();
      return;
    }
    /* it comes up slowly, also after a pause */ if (!this.began) {
      this.began = true;
      this.woke = this.ctx!.currentTime;
      this.out.gain.cancelScheduledValues(0);
      this.out.gain.value = 0;
      /* half a second so softly that nothing can startle, then up quickly */ const t = this.woke,
        to = this.loud();
      this.out.gain.setValueAtTime(0, t);
      this.out.gain.linearRampToValueAtTime(0.025 * to, t + 0.5);
      this.out.gain.setTargetAtTime(to, t + 0.5, 0.35);
    } else if (was !== ear.still) this.level(0.35);
    this.push(ear);
    if ((this.tick += dt) < 0.1) return;
    const d = Math.min(this.tick, 0.5),
      c = this.ctx!,
      now = c.currentTime;
    this.tick = 0;
    for (const v of this.voices) {
      v.at.x += v.v.x * d;
      v.at.z += v.v.z * d;
      if (v.end - now < 0.1) continue;
      const f = this.from(v.at, v.near);
      v.gain.gain.setTargetAtTime(f.gain * v.size, now, 0.06);
      v.dull.frequency.setTargetAtTime(f.dull * v.bright, now, 0.06);
      v.pan.pan.setTargetAtTime(f.pan, now, 0.06);
    }
    this.breathe(d, now);
    this.burn(now);
    if (!ear.still) this.sing(d);
  }
  /** Ferns and what is larger rustle as long as he pushes through them: one stroke over the other, never the same twice running. */
  private push({ brush, still }: Ear) {
    const t = this.ctx!.currentTime;
    if (!brush || still || brush.k < 0.12 || t < this.rustled) return;
    this.rustled = t + this.r.range(0.32, 0.55);
    this.play('rustle', brush, { size: (0.3 + 0.7 * brush.k) * this.r.range(0.7, 1.1), why: `plants ${brush.k.toFixed(2)}` });
  }
  /** the air: one wind for all of it, that comes and goes */
  private breathe(d: number, now: number) {
    if ((this.windT -= d) < 0) {
      this.windT = this.r.range(4, 11);
      this.windTo = this.r.next() ** 1.4;
    }
    this.wind = damp(this.wind, this.windTo, 0.35, d);
    for (const b of this.beds) {
      const k = b.here(this.ear.x, this.ear.z) * b.when(this.ear.clock) * (0.25 + 0.9 * this.wind);
      b.gain.gain.setTargetAtTime(k * 10 ** ((SOUNDS[b.name].level - SOUNDS[b.name].cut) / 20), now, now - this.woke < 1 ? 0.05 : 1);
      if (k < 0.004) continue;
      for (const s of b.sides) if (this.more(b.name, s, now)) this.note(b.name, this.ear, 0, SOUNDS[b.name].level + dB(k), s.pan.pan.value, 'air');
    }
  }
  /** The next piece of what goes on, when it is time for it: any piece of the recording, so long as chance will have it, and faded into the last. No turn is like another. */
  private more(name: Name, s: Side, now: number) {
    if (s.next > now + 0.6) return false;
    const all = this.take(name);
    if (!all) return false;
    const c = this.ctx!,
      src = c.createBufferSource(),
      fade = c.createGain(),
      at = Math.max(now, s.next),
      /* only what follows on something is faded into it for so long: the first piece is there at once, and the whole comes up slowly anyway */ up = s.next < now ? 0.3 : LAP,
      secs = this.r.range(0.3, 0.6) * all.secs;
    src.buffer = all.buf;
    fade.gain.setValueAtTime(0, at);
    fade.gain.linearRampToValueAtTime(1, at + up);
    fade.gain.setValueAtTime(1, at + secs - LAP);
    fade.gain.linearRampToValueAtTime(0, at + secs);
    src.connect(fade).connect(s.pan);
    src.start(at, all.from + this.r.range(0, all.secs - secs), secs);
    src.onended = () => fade.disconnect();
    s.next = at + secs - LAP;
    return true;
  }
  /** The nearest fire crackles, from where it is: softly from some way off, and up close it is all there. */
  private burn(now: number) {
    const f = this.fire!,
      { level, cut, near } = SOUNDS.fire;
    let at = FIRES[0]!;
    for (const q of FIRES) if (this.from(q, 1).far < this.from(at, 1).far) at = q;
    const way = this.from(at, near),
      k = way.gain * (1 - smooth(8, 14, way.far)) * at.k;
    f.gain.gain.setTargetAtTime(k * 10 ** ((level - cut) / 20), now, 0.25);
    if (k < 0.004) return;
    /* from one fire to the next it glides */ f.pan.pan.setTargetAtTime(way.pan, now, 0.25);
    f.dull.frequency.setTargetAtTime(way.dull, now, 0.25);
    if (this.more('fire', f, now)) this.note('fire', at, way.far, level + dB(k), way.pan, 'fire');
  }
  private sing(d: number) {
    for (const q of this.turns) {
      const { s } = q,
        k = q.here(this.ear.x, this.ear.z);
      if (k < 0.05) {
        q.met = false;
        continue;
      }
      if (!q.met) {
        q.met = true;
        /* who only goes out and comes in again hears nothing new for it */ q.t = Math.max(q.t, span(this.r, s.first));
      }
      if ((q.t -= d) > 0) continue;
      q.t = span(this.r, s.rest);
      if (this.r.next() > s.when(this.ear.clock)) continue;
      /* the nearer ones are heard, not somebody at the other end of the world */ const spots = [...s.spots].sort((a, b) => this.from(a, 1).far - this.from(b, 1).far).slice(0, 3);
      if (!this.play(s.name, this.r.pick(spots), { size: k * this.r.range(0.75, 1.1), why: 'place' })) q.t = 3;
    }
  }
}
