import { Rng, clamp, damp } from '../core/rng';
import type { Bus } from '../core/events';
import { onSetting, settings } from '../core/settings';
import type { P2 } from '../world/ground';
import { RATE } from './dsp';
import { under, type Under } from './ground';
import { PLACES, type Singer } from './places';
import { NAMES, SOUNDS, type Name } from './sounds';
import type { Order } from './worker';
/** Where one listens from: beside him, with the camera's left and right. */
export interface Ear {
  x: number;
  z: number;
  yaw: number;
  clock: number;
  /** the menu is open and the world waits */ still: boolean;
}
export interface Played {
  /** s on the sound card's own clock */ t: number;
  name: string;
  x: number;
  z: number;
  /** metres from him */ far: number;
  /** this very take has been heard before */ again: boolean;
  /** LUFS as it arrives: its own loudness, less the way */ level: number;
  pan: number;
  clock: number;
  why: string;
}
interface Voice {
  name: Name;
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
interface Bed {
  name: Name;
  when: (clock: number) => number;
  here: (x: number, z: number) => number;
  gain: GainNode;
  /** left and right have their own pieces, so that it is wide */ sides: { pan: StereoPannerNode; next: number }[];
}
interface Turn {
  s: Singer;
  here: (x: number, z: number) => number;
  t: number;
  left: number;
  at: P2;
  voice: Voice | null;
}
const /** the volume's three steps */ VOLUME = [0.5, 1.4, 2.6] as const,
  /** behind the menu the world is further away */ BEHIND = 0.4,
  /** never more at once */ MOST = 26,
  dB = (v: number) => 20 * Math.log10(v + 1e-9),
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
  private worker: Worker | null = null;
  private dead = false;
  private readonly r = new Rng((performance.timeOrigin + performance.now()) >>> 0);
  /** takes that nobody has heard yet, and the last one that somebody has */ private fresh = new Map<string, AudioBuffer[]>();
  private spare = new Map<string, AudioBuffer>();
  private ordered = new Map<string, number>();
  private voices: Voice[] = [];
  private beds: Bed[] = [];
  private turns: Turn[] = [];
  private again = false;
  private wind = 0.4;
  private windTo = 0.4;
  private windT = 0;
  private tick = 0;
  private strong = -9;
  private middling = -9;
  private had = { on: settings.sound, volume: settings.volume };
  private began = false;
  ear: Ear = { x: 0, z: 0, yaw: 0, clock: 9, still: false };
  constructor(bus: Bus) {
    /* browsers want to see a hand first. A key or a click may come at any time again after the sound was taken away, as when an iPad was locked */ for (const e of ['pointerup', 'touchend', 'keydown', 'click'])
      addEventListener(e, () => this.wake(), { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.ctx?.suspend().catch(() => {});
      else if (this.ctx && settings.sound) void this.ctx.resume().catch(() => {});
    });
    onSetting(() => this.set());
    bus.on('footstep', (e) => this.step(e.x, e.z, e.weight));
    bus.on('camp.drum', (e) => this.play('drum', e, { why: 'camp.drum' }));
    bus.on('critter.flee', (e) => {
      if (e.kind === 'bird') this.play('bird.wings', e, { v: this.away(e, 3), why: 'critter.flee' });
    });
  }
  get on() {
    return this.ctx?.state === 'running';
  }
  // ---------------------------------------------------------------- coming and going
  private wake() {
    if (this.dead || !settings.sound || document.hidden || this.on) return;
    /* Escape and the like do not count as a hand, and asking too early makes the browser complain */ if (navigator.userActivation?.hasBeenActive === false) return;
    try {
      if (!this.ctx) this.build();
      void this.ctx!.resume().catch(() => {});
    } catch {
      this.dead = true;
    }
  }
  private build() {
    const c = new AudioContext({ latencyHint: 'interactive' });
    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    this.worker.onerror = (e) => {
      e.preventDefault();
      this.dead = true;
      void c.close().catch(() => {});
      this.ctx = null;
    };
    this.worker.onmessage = ({ data }: MessageEvent<Order & { x: Float32Array<ArrayBuffer> }>) => {
      const key = data.name + data.who,
        b = c.createBuffer(1, data.x.length, RATE);
      b.copyToChannel(data.x, 0);
      this.ordered.set(key, this.ordered.get(key)! - 1);
      const l = this.fresh.get(key);
      if (l) l.push(b);
      else this.fresh.set(key, [b]);
    };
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
      for (const s of p.singers) this.turns.push({ s, here: p.here, t: this.r.range(2, span(this.r, s.rest)), left: 0, at: s.spots[0]!, voice: null });
    }
    this.ctx = c;
    /* what may be needed at once: the ground he stands on first */ const now = `step.${under(this.ear.x, this.ear.z)}`;
    for (const n of [now, ...NAMES.filter((n) => n.startsWith('step.') && n !== now), 'drum', 'bird.chirp', 'bird.wings'] as Name[]) this.stock(n, 1);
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
    /* so that one hears how loud it is now */ setTimeout(() => this.play('bird.chirp', this.ear, { who: 1, why: 'setting' }), on ? 60 : 500);
  }
  private level(soon: number) {
    if (!this.ctx) return;
    this.out.gain.setTargetAtTime(settings.sound ? VOLUME[settings.volume]! * (this.ear.still ? BEHIND : 1) : 0, this.ctx.currentTime, soon);
  }
  // ---------------------------------------------------------------- takes
  private stock(name: Name, who: number) {
    const key = name + who,
      want = name.startsWith('step.') ? 4 : 2;
    for (let n = (this.fresh.get(key)?.length ?? 0) + (this.ordered.get(key) ?? 0); n < want; n++) {
      this.ordered.set(key, (this.ordered.get(key) ?? 0) + 1);
      this.worker?.postMessage({ name, who, seed: (this.r.next() * 2 ** 32) >>> 0 } satisfies Order);
    }
  }
  /** Every take is heard once; as soon as it is, the next one is made. Only a step cannot wait: when he runs faster than that the last one comes again. Whatever else is not ready yet comes a moment later. */
  private take(name: Name, who: number) {
    const key = name + who,
      b = this.fresh.get(key)?.shift();
    this.stock(name, who);
    if (b) this.spare.set(key, b);
    this.again = !b;
    return b ?? (name.startsWith('step.') ? this.spare.get(key) : undefined);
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
  private away(at: P2, speed: number): P2 {
    const dx = at.x - this.ear.x,
      dz = at.z - this.ear.z,
      d = Math.hypot(dx, dz) || 1;
    return { x: (dx / d) * speed, z: (dz / d) * speed };
  }
  play(name: Name, at: P2, { who = 1, size = 1, bright = 1, v = { x: 0, z: 0 }, why = '' } = {}): Voice | null {
    const c = this.ctx;
    if (!c || !this.on || !settings.sound) return null;
    const s = SOUNDS[name],
      f = this.from(at, s.near),
      g = f.gain * size;
    /* nobody would hear it */ if (s.level + dB(g) < -62 || this.voices.length >= MOST) return null;
    const b = this.take(name, who);
    if (!b) return null;
    const src = c.createBufferSource(),
      gain = c.createGain(),
      dull = c.createBiquadFilter(),
      pan = c.createStereoPanner();
    src.buffer = b;
    src.playbackRate.value = this.r.range(0.965, 1.035);
    gain.gain.value = g;
    dull.type = 'lowpass';
    dull.Q.value = 0.4;
    dull.frequency.value = f.dull * bright;
    pan.pan.value = f.pan;
    src.connect(dull).connect(gain).connect(pan).connect(this.world);
    src.start();
    const voice: Voice = { name, src, gain, dull, pan, at: { x: at.x, z: at.z }, v, size, bright, end: c.currentTime + b.duration / src.playbackRate.value };
    this.voices.push(voice);
    src.onended = () => {
      pan.disconnect();
      this.voices = this.voices.filter((q) => q !== voice);
    };
    this.note(name, at, f.far, s.level + dB(g), f.pan, why);
    return voice;
  }
  private note(name: string, at: P2, far: number, level: number, pan: number, why: string) {
    this.log.push({ t: this.ctx!.currentTime, again: this.again, name, x: at.x, z: at.z, far, level, pan, clock: this.ear.clock, why });
    if (this.log.length > 6000) this.log.splice(0, 1000);
  }
  /** He walks on four feet, that is seven steps a second. If all were alike he would patter like a small animal: one foot in every round carries his weight, one a part of it, the others are only just heard. */
  private step(x: number, z: number, weight: number) {
    if (this.on) this.tread(under(x, z), x, z, weight);
  }
  /** the same on a ground of one's own choice, for the listening page */ tread(ground: Under, x: number, z: number, weight: number) {
    const t = this.ctx?.currentTime ?? 0;
    let foot = 0.36;
    if (t - this.strong > 0.42) {
      foot = 1;
      this.strong = this.middling = t;
    } else if (t - this.middling > 0.2) {
      foot = 0.62;
      this.middling = t;
    }
    const w = clamp(weight);
    this.play(`step.${ground}`, { x, z }, { size: foot * 10 ** ((-14 * (1 - w)) / 20) * this.r.range(0.82, 1.12), bright: clamp(0.12 + 0.9 * w * (0.55 + 0.45 * foot)), why: `footstep ${w.toFixed(2)}` });
    /* who sits close by holds his breath */ if (w > 0.3)
      for (const q of this.turns)
        if (q.s.shy && Math.hypot(q.at.x - x, q.at.z - z) < q.s.shy) {
          q.t = Math.max(q.t, this.r.range(5, 10));
          if (!q.voice || !this.ctx || q.voice.end < t) continue;
          q.voice.gain.gain.setTargetAtTime(0, t, 0.04);
          q.voice.size = 0;
          q.voice = null;
        }
  }
  // ---------------------------------------------------------------- all the time
  /** Once for every picture, whether the world moves or not. */
  frame(dt: number, ear: Ear) {
    const was = this.ear.still;
    this.ear = ear;
    if (!this.on) {
      this.began = false;
      return;
    }
    /* it comes up slowly, also after a pause */ if (!this.began) {
      this.began = true;
      this.out.gain.cancelScheduledValues(0);
      this.out.gain.value = 0;
      this.level(0.9);
    } else if (was !== ear.still) this.level(0.35);
    if ((this.tick += dt) < 0.1) return;
    const d = Math.min(this.tick, 0.5),
      c = this.ctx!,
      now = c.currentTime;
    this.tick = 0;
    for (const v of this.voices) {
      v.at.x += v.v.x * d;
      v.at.z += v.v.z * d;
      if (v.end - now < 0.1) continue;
      const f = this.from(v.at, SOUNDS[v.name].near);
      v.gain.gain.setTargetAtTime(f.gain * v.size, now, 0.06);
      v.dull.frequency.setTargetAtTime(f.dull * v.bright, now, 0.06);
      v.pan.pan.setTargetAtTime(f.pan, now, 0.06);
    }
    this.breathe(d, now);
    if (!ear.still) this.sing(d);
  }
  /** the air: one wind for all of it, that comes and goes */
  private breathe(d: number, now: number) {
    if ((this.windT -= d) < 0) {
      this.windT = this.r.range(4, 11);
      this.windTo = this.r.next() ** 1.4;
    }
    this.wind = damp(this.wind, this.windTo, 0.35, d);
    for (const b of this.beds) {
      const k = b.here(this.ear.x, this.ear.z) * b.when(this.ear.clock) * (0.35 + 0.95 * this.wind);
      b.gain.gain.setTargetAtTime(k, now, 0.25);
      if (k < 0.004) continue;
      for (const s of b.sides) {
        if (s.next > now + 0.6) continue;
        const buf = this.take(b.name, 1);
        if (!buf) continue;
        const src = this.ctx!.createBufferSource(),
          at = Math.max(now, s.next);
        src.buffer = buf;
        src.connect(s.pan);
        src.start(at);
        src.onended = () => src.disconnect();
        /* the two sides never begin together */ s.next = at + buf.duration - SOUNDS[b.name].lap!;
        this.note(b.name, this.ear, 0, SOUNDS[b.name].level + dB(k), s.pan.pan.value, 'air');
      }
    }
  }
  private sing(d: number) {
    for (const q of this.turns) {
      if ((q.t -= d) > 0) continue;
      const { s } = q,
        mood = clamp(s.when(this.ear.clock)),
        k = q.here(this.ear.x, this.ear.z);
      if (q.left < 1) {
        /* not in the mood: he asks himself again later */ if (k < 0.02 || this.r.next() > mood) {
          q.t = mood > 0.02 && k > 0.02 ? 0.5 * span(this.r, s.rest) : 3;
          continue;
        }
        q.left = Math.round(span(this.r, s.bout));
        q.at = this.r.pick(s.spots);
      }
      const way = this.r.range(-0.6, 0.6) + (q.at.x > this.ear.x ? Math.PI : 0),
        v = s.flies ? { x: Math.cos(way) * s.flies, z: Math.sin(way) * s.flies } : undefined;
      q.voice = this.play(s.name, q.at, { who: s.who, size: k * this.r.range(0.75, 1.1), v, why: 'nest' });
      if (!q.voice) {
        /* it is not made yet */ q.t = 0.4;
        continue;
      }
      q.t = q.voice.end - this.ctx!.currentTime + span(this.r, --q.left > 0 ? s.gap : s.rest);
    }
  }
}
