import { Rng } from '../core/rng';
import { RATE, bubble, drift, echo, filter, grains, hiss, hit, loudness, path, puff, put, room, swell, tone, type Take } from './dsp';
/**
 * Every sound of the game. None is a recording: each is worked out here, from noise and tones, anew for every time it is heard. docs/SOUND.md lists them.
 * who: which animal it is. The same one always has the same voice.
 */
export interface Sound {
  /** for the listening page and docs/SOUND.md */ is: string;
  /** how loud its loudest 0.4 s are at `near` metres or closer, LUFS */ level: number;
  near: number;
  /** a piece of something that goes on: the next one begins `lap` seconds before it ends */ lap?: number;
  make(r: Rng, who: number): Take;
}
const R = (r: Rng, a: number, b: number) => r.range(a, b);
/** His weight comes down: broad, padded, no click, and never a note, or he would walk about drumming. The low part is for headphones, the part from 170 Hz up is what a laptop or a tablet can play of it. */
function sole(out: Take, r: Rng, soft: number, gain = 1) {
  const a = 0.004 + 0.008 * soft,
    f = R(r, 80, 100);
  puff(out, r, 0, 0.3, 'low', (t) => f + 60 * Math.exp(-t / 0.03), 0.9, hit(0.012 + a, 0.04 + 0.012 * soft), 2 * gain);
  puff(out, r, 0, 0.3, 'band', R(r, 230, 330), 0.6, hit(0.01 + a, 0.03), 1.1 * gain * (1 - 0.35 * soft));
  /* and rolls on over the toes */ const t = R(r, 0.08, 0.13);
  puff(out, r, t, 0.3, 'band', R(r, 190, 280), 0.6, swell(0.09 + 0.05 * soft, 1.2), 0.8 * gain);
  return t;
}
const step = (is: string, make: (out: Take, r: Rng) => Take | void, level = -25): Sound => ({
  is,
  level,
  near: 6,
  make(r) {
    const out = room(0.62);
    return make(out, r) ?? out;
  },
});
/** What lies on the ground gives way under him, not at once but in very many small pieces: most of them tiny, a few that stand out. d: how long one of them sounds */
const crunch = (out: Take, r: Rng, n: number, at: number, secs: number, lo: number, hi: number, d: number, gain: number) => {
  for (let i = 0; i < n; i++) {
    const k = (r.next() + r.next() + r.next() * 0.6) / 2.6,
      e = d * R(r, 0.5, 1.5);
    puff(out, r, at + secs * k, e * 7, 'band', lo * (hi / lo) ** r.next(), 1.5, hit(e * 0.3, e), gain * (0.06 + 0.94 * r.next() ** 5));
  }
};
/** a piece that goes on: its ends overlap with its neighbours' */
const piece = (secs: number, lap: number, x: Take) => {
  for (let i = 0; i < lap * RATE; i++) {
    const k = Math.sin((Math.PI / 2) * (i / (lap * RATE)));
    x[i]! *= k;
    x[Math.floor(secs * RATE) - 1 - i]! *= k;
  }
  return x.subarray(0, Math.floor(secs * RATE));
};
const make = {
  // ---------------------------------------------------------------- his feet
  'step.earth': step('his foot on trodden earth', (o, r) => {
    const t = sole(o, r, 0.3, 0.8);
    crunch(o, r, 70, 0, 0.12, 700, 3400, 0.003, 1.5);
    crunch(o, r, 45, t, 0.14, 1100, 4600, 0.002, 0.9);
  }),
  'step.grass': step('his foot on the grass of a clearing', (o, r) => {
    const t = sole(o, r, 0.8, 0.62);
    crunch(o, r, 90, 0, 0.2, 1500, 6500, 0.005, 0.75);
    puff(o, r, 0, 0.3, 'band', (q) => 2000 + 2600 * q, 0.6, swell(R(r, 0.16, 0.24), 1.6), 0.24);
    puff(o, r, t + 0.04, 0.3, 'band', R(r, 2600, 3600), 0.7, swell(R(r, 0.16, 0.22), 1.6), 0.18);
  }),
  'step.leaves': step('his foot in undergrowth and fallen leaves', (o, r) => {
    const t = sole(o, r, 0.7, 0.4);
    crunch(o, r, 130, 0, 0.22, 1400, 7000, 0.0035, 1.7);
    crunch(o, r, 24, 0, 0.18, 700, 1900, 0.005, 1.1);
    crunch(o, r, 80, t + 0.05, 0.3, 1900, 8000, 0.003, 1);
  }),
  'step.twigs': step('his foot in the nest', (o, r) => {
    const t = sole(o, r, 0.7, 0.35);
    /* twigs snap: one at once, a few more after it */ crunch(o, r, 40, 0, 0.16, 1200, 5000, 0.002, 0.9);
    for (let i = 0, n = 4 + Math.floor(r.next() * 3); i < n; i++) {
      const at = i ? R(r, 0.04, 0.32) : R(r, 0.012, 0.03),
        f = R(r, 900, 1900),
        g = i ? R(r, 0.25, 0.75) : 1;
      puff(o, r, at, 0.04, 'high', 1500, 0.7, hit(0.0004, 0.002), 0.8 * g);
      tone(o, at, 0.05, (q) => f * (1 - 4 * q), hit(0.0005, 0.0045), 0.5 * g, [0.5, 0.3]);
      puff(o, r, at, 0.05, 'band', f * 1.4, 2, hit(0.0005, 0.005), 0.9 * g);
    }
    crunch(o, r, 20, t + 0.05, 0.28, 900, 2600, 0.004, 0.5);
  }),
  'step.stone': step('his foot on bare rock', (o, r) => {
    const t = sole(o, r, 0, 0.5),
      f = R(r, 620, 760);
    /* hard under a thick skin: a dull knock, then sand under the sole */ puff(o, r, 0, 0.1, 'band', f, 0.9, hit(0.004, 0.014), 1.3);
    tone(o, 0.002, 0.1, f * 1.9, hit(0.002, 0.009), 0.3, [0.4]);
    crunch(o, r, 35, 0, 0.05, 1400, 5200, 0.0014, 1.3);
    crunch(o, r, 50, t * 0.5, 0.085, 2200, 6500, 0.0018, 0.4);
  }),
  'step.hall': step('his foot in the hall and the tunnel', (o, r) => {
    make['step.stone'].make(r, 0).forEach((v, i) => (o[i] = v));
    return echo(o, r, 1.25, 0.5, 0.016, 1900, 90);
  }),
  'step.crust': step('his foot on the warm ground: crumbly, and hollow underneath', (o, r) => {
    const t = sole(o, r, 0.2, 0.55);
    /* the crust gives, and there is a hollow under it */ puff(o, r, 0, 0.4, 'band', R(r, 165, 215), 3.6, hit(0.01, 0.08), 2.5);
    crunch(o, r, 40, 0, 0.07, 700, 2600, 0.006, 2.2);
    crunch(o, r, 50, 0.03, 0.16, 700, 2800, 0.006, 1.3);
    crunch(o, r, 50, t + 0.05, 0.28, 800, 3000, 0.005, 1);
  }),
  'step.mud': step('his foot in mud, and coming out of it', (o, r) => {
    sole(o, r, 1, 0.45);
    puff(o, r, 0, 0.3, 'band', (t) => 820 - 1500 * t, 1.4, hit(0.03, 0.055), 0.7);
    crunch(o, r, 50, 0.02, 0.24, 400, 2200, 0.007, 1);
    /* it lets go of him, smacking */ const at = R(r, 0.2, 0.27),
      d = R(r, 0.12, 0.18),
      w = drift(r, 0.6, 0.012);
    puff(o, r, at, 0.3, 'band', (t) => 420 + 6000 * t, 3.4, (t) => swell(d, 1.4)(t) * w(t) ** 2, 3);
    grains(r, 8, at, 0.46, 1, (t, k) => bubble(o, t, R(r, 380, 1100), R(r, 0.006, 0.013), 0.34 * k, 1.4));
  }),
  'step.water': step('his foot in shallow water', (o, r) => {
    const x = put(room(0.85), o);
    sole(x, r, 1, 0.2);
    /* he pushes it aside, it closes behind his foot, and what flew up comes down again */ puff(x, r, 0, 0.5, 'band', (t) => 1100 + 1500 * Math.exp(-t / 0.06), 0.5, swell(R(r, 0.17, 0.24), 1.3), 0.75);
    puff(x, r, R(r, 0.09, 0.13), 0.5, 'band', R(r, 900, 1300), 0.6, swell(R(r, 0.2, 0.28), 1.6), 0.5);
    puff(x, r, 0, 0.3, 'band', R(r, 1500, 2100), 0.5, hit(0.022, 0.035), 0.8);
    crunch(x, r, 40, 0, 0.07, 1200, 6500, 0.005, 1.3);
    crunch(x, r, 90, 0, 0.32, 1200, 6500, 0.005, 1.1);
    crunch(x, r, 50, 0.15, 0.55, 2200, 8000, 0.003, 0.6);
    grains(r, 26, 0.03, 0.66, 1.2, (t, k) => bubble(x, t, R(r, 700, 3000), R(r, 0.004, 0.011), 0.34 * k, 0.8));
    return x;
  }),
  'step.deep': step('his leg moving through deep water', (o, r) => {
    const x = put(room(1.0), o),
      w = drift(r, 1, 0.06);
    puff(x, r, 0, 0.9, 'band', (t) => 380 + 260 * w(t), 0.6, (t) => swell(0.75, 1.3)(t) * (0.3 + w(t)), 1.3);
    grains(r, 34, 0.08, 0.85, 0.9, (t, k) => bubble(x, t, R(r, 240, 1100), R(r, 0.008, 0.026), 0.5 * k, 0.9));
    grains(r, 30, 0.1, 0.8, 0.9, (t, k) => puff(x, r, t, 0.03, 'band', R(r, 1400, 4200), 1.4, hit(0.002, 0.008), 0.3 * k));
    return x;
  }, -27),
  'step.paper': step('his foot where the painted page ends: on bare paper', (o, r) => {
    sole(o, r, 0.9, 0.22);
    /* the sheet gives, crackles in small bursts, and lies down again */ for (let i = 0, t = 0; i < 6; i++, t += R(r, 0.05, 0.1)) crunch(o, r, 24, t, R(r, 0.02, 0.035), 1100, 8500, 0.0018, 1.7 / (1 + 0.22 * i));
    puff(o, r, 0.01, 0.55, 'band', 2600, 0.5, swell(R(r, 0.36, 0.46), 1), 0.2);
  }),
  // ---------------------------------------------------------------- the air
  'air.breeze': {
    is: 'a breath of wind, low and wide',
    level: -42,
    near: 1,
    lap: 3,
    make(r) {
      const s = 13,
        a = drift(r, s, 1.7);
      return piece(s, 3, put(room(s), filter(filter(hiss(r, s), 'low', (t) => 260 + 260 * a(t), 0.6), 'high', 110, 0.6), 0, (t) => 0.5 + a(t)));
    },
  },
  'air.leaves': {
    is: 'leaves moving in the trees round the nest',
    level: -40,
    near: 1,
    lap: 3,
    make(r) {
      const s = 11,
        a = drift(r, s, 1.3),
        /* every crown trembles in its own time */ out = room(s);
      for (const [f, k, e] of [
        [1500, 1, 0.21],
        [2700, 0.75, 0.13],
        [4600, 0.42, 0.09],
      ] as const) {
        const b = drift(r, s, e);
        put(out, filter(hiss(r, s), 'band', f * R(r, 0.9, 1.1), 0.7), 0, (t) => 0.6 * k * (0.35 + a(t)) * (0.25 + b(t) ** 2));
      }
      /* and single leaves that knock against each other */ for (let t = 0.05; t < s - 0.1; t += R(r, 0.002, 0.03) / (0.35 + a(t) ** 2)) puff(out, r, t, 0.05, 'band', R(r, 1800, 7000), 1.4, hit(0.002, R(r, 0.003, 0.009)), 0.9 * r.next() ** 3 * (0.4 + a(t)));
      return piece(s, 3, out);
    },
  },
  // ---------------------------------------------------------------- birds
  'bird.tit': {
    is: 'a small bird in the trees: two notes, over and over',
    level: -33,
    near: 8,
    make(r, who) {
      const me = new Rng(who * 77 + 5),
        hi = me.range(4700, 5500),
        lo = hi * me.range(0.7, 0.8),
        beat = me.range(0.25, 0.32),
        n = 3 + Math.floor(r.next() * 3),
        out = room(n * beat + 0.15);
      for (let i = 0; i < n; i++) {
        const g = 0.55 + 0.45 * Math.min(1, i / 2),
          k = R(r, 0.99, 1.01);
        tone(out, i * beat, 0.09, path([[0, hi * 0.94 * k], [0.02, hi * k], [0.085, hi * 0.97 * k]]), swell(0.085, 0.7), 0.5 * g, [0.04]);
        tone(out, i * beat + beat * 0.42, 0.13, path([[0, lo * 1.05 * k], [0.03, lo * k], [0.12, lo * 0.98 * k]]), swell(0.12, 0.7), 0.42 * g, [0.05]);
      }
      return echo(out, r, 0.5, 0.16, 0.03, 5200, 40);
    },
  },
  'bird.chirp': {
    is: 'one of the birds on the ground says something short',
    level: -34,
    near: 6,
    make(r, who) {
      const me = new Rng(who * 91 + 3),
        f = me.range(3000, 3700),
        n = 1 + Math.floor(r.next() * 3),
        out = room(n * 0.2 + 0.1);
      for (let i = 0, t = 0; i < n; i++, t += R(r, 0.13, 0.2)) {
        const k = R(r, 0.94, 1.08);
        tone(out, t, 0.075, path([[0, f * 0.9 * k], [0.022, f * 1.42 * k], [0.07, f * 0.98 * k]]), swell(0.07, 0.8), 0.5 * R(r, 0.7, 1), [0.16, 0.05]);
      }
      return echo(out, r, 0.3, 0.12, 0.02, 5000, 30);
    },
  },
  'bird.evening': {
    is: 'the evening bird: slow, round whistles and a small twitter at the end',
    level: -33,
    near: 9,
    make(r, who) {
      const me = new Rng(who * 53 + 9),
        base = me.range(1750, 2050),
        n = 4 + Math.floor(r.next() * 4),
        out = room(3.2);
      let t = 0,
        f = base * R(r, 1, 1.3);
      for (let i = 0; i < n; i++) {
        const d = R(r, 0.08, 0.22),
          g = Math.min(base * 1.55, Math.max(base * 0.85, f * r.pick([0.75, 0.84, 0.89, 1.12, 1.19, 1.33]))),
          v = r.next() < 0.45 ? R(r, 0.03, 0.07) : 0.006,
          p = path([[0, f], [d * 0.35, f * R(r, 0.98, 1.04)], [d, r.next() < 0.5 ? g : f * R(r, 0.9, 1.08)]]);
        tone(out, t, d, (q) => p(q) * (1 + v * Math.sin(q * 2 * Math.PI * 31)), swell(d, 0.6), 0.45 * R(r, 0.6, 1), [0.16, 0.07, 0.03]);
        t += d + R(r, 0.02, 0.09);
        f = g;
      }
      /* the twitter, half swallowed */ for (let i = 0; i < 8; i++, t += R(r, 0.035, 0.06)) {
        const h = R(r, 3600, 5600);
        tone(out, t, 0.05, path([[0, h], [0.02, h * R(r, 1.1, 1.3)], [0.04, h * R(r, 0.7, 0.9)]]), swell(0.04), 0.22, [0.15]);
      }
      return echo(out.subarray(0, Math.floor(Math.min(3.2, t + 0.05) * RATE)), r, 0.9, 0.22, 0.04, 3600, 60);
    },
  },
  'bird.wings': {
    is: 'a bird takes off',
    level: -31,
    near: 5,
    make(r) {
      const out = room(1.1);
      for (let t = 0, i = 0; t < 0.95; i++, t += 1 / (13 + 4 * t)) {
        const g = Math.exp(-t / 0.42) * R(r, 0.75, 1);
        puff(out, r, t, 0.09, 'band', R(r, 900, 1300), 0.8, swell(0.05, 1.4), 1.1 * g);
        puff(out, r, t + 0.008, 0.06, 'band', 3400, 0.8, swell(0.03, 1.2), 0.4 * g);
      }
      return out;
    },
  },
  owl: {
    is: 'an owl, a good way off',
    level: -33,
    near: 12,
    make(r, who) {
      const f = new Rng(who * 31 + 7).range(360, 410) * R(r, 0.99, 1.01),
        out = room(4.4),
        o = [0.2, 0.1, 0.03],
        /* air in its throat */ blow = (at: number, d: number, g: number) => puff(out, r, at, d, 'band', f * 1.05, 3, swell(d, 0.7), g);
      const long = r.next() < 0.6;
      if (long) {
        tone(out, 0, 0.5, path([[0, f * 0.86], [0.07, f * 1.02], [0.46, f * 0.95]]), swell(0.48, 0.6), 0.5, o);
        blow(0, 0.5, 0.5);
      }
      const t = long ? R(r, 1.5, 1.9) : 0;
      for (const q of [0, 0.19]) {
        tone(out, t + q, 0.12, path([[0, f * 0.88], [0.04, f], [0.11, f * 0.93]]), swell(0.11, 0.7), 0.36, o);
        blow(t + q, 0.12, 0.35);
      }
      /* the last one trembles and sinks */ const p = path([[0, f * 0.88], [0.08, f * 1.03], [0.85, f * 0.93]]);
      blow(t + 0.44, 0.85, 0.5);
      tone(out, t + 0.44, 0.9, (q) => p(q) * (1 + 0.012 * Math.sin(q * 2 * Math.PI * 11)), (q) => swell(0.88, 0.6)(q) * (0.8 + 0.2 * Math.cos(q * 2 * Math.PI * 11) * Math.exp(-q)), 0.5, o);
      return echo(out.subarray(0, Math.floor((t + 1.6) * RATE)), r, 1.1, 0.16, 0.05, 1500, 60);
    },
  },
  // ---------------------------------------------------------------- small things
  cricket: {
    is: 'one cricket in the grass; every one has its own pitch and its own pace',
    level: -40,
    near: 5,
    make(r, who) {
      const me = new Rng(who * 131 + 1),
        f = me.range(3900, 4900),
        pace = me.range(0.36, 0.52),
        pulses = 3 + (who % 2),
        n = 7 + Math.floor(r.next() * 9),
        out = room(n * pace * 1.12 + 0.3);
      for (let i = 0, t = 0; i < n; i++, t += pace * R(r, 0.95, 1.07))
        for (let k = 0; k < pulses; k++)
          tone(out, t + k * 0.034, 0.024, (q) => f * (1 - 1.1 * q + 0.012 * Math.sin(q * 2 * Math.PI * 430)), (q) => swell(0.023, 0.8)(q) * (0.55 + 0.45 * Math.cos(q * 2 * Math.PI * 215)), 0.4 * Math.min(1, 0.25 + i * 0.25) * (0.6 + 0.2 * k) * R(r, 0.85, 1.1), [0.2, 0.06]);
      return out;
    },
  },
  bee: {
    is: 'a fat bee goes by',
    level: -36,
    near: 4,
    make(r) {
      const s = R(r, 4, 6.5),
        w = drift(r, s, 0.35),
        f = R(r, 165, 205),
        out = room(s);
      tone(out, 0, s, (t) => f * (1 + 0.1 * w(t) - (0.05 * t) / s + 0.012 * Math.sin(t * 2 * Math.PI * 23)), (t) => swell(s, 1.3)(t) * (0.5 + 0.5 * w(t)), 0.25, [0.8, 0.7, 0.55, 0.45, 0.35, 0.25, 0.18, 0.12]);
      return filter(out, 'high', 170, 0.7);
    },
  },
  plip: {
    is: 'something small in the pond',
    level: -37,
    near: 5,
    make(r) {
      const out = room(0.5),
        f = R(r, 620, 1050);
      bubble(out, 0.004, f, 0.028, 0.5, 1.3);
      if (r.next() < 0.6) bubble(out, R(r, 0.07, 0.13), f * R(r, 1.2, 1.6), 0.016, 0.26, 1.2);
      puff(out, r, 0, 0.06, 'high', 2200, 0.7, hit(0.001, 0.008), 0.12);
      return out;
    },
  },
  // ---------------------------------------------------------------- what keeps him awake
  drum: {
    is: 'the drum in the camp: one beat, and the mountain gives it back',
    level: -18,
    near: 8,
    make(r) {
      const f = R(r, 84, 88),
        out = room(1.1),
        /* the hide, not quite in tune with itself */ M: [number, number, number][] = [
          [1, 0.17, 0.55],
          [1.59, 0.13, 0.6],
          [2.14, 0.11, 0.55],
          [2.3, 0.085, 0.3],
          [2.92, 0.06, 0.24],
          [3.6, 0.045, 0.14],
        ];
      for (const [k, d, g] of M) tone(out, 0, d * 6, (t) => f * k * (1 + 0.16 * Math.exp(-t / 0.03)), hit(0.003, d), g * R(r, 0.85, 1.1));
      puff(out, r, 0, 0.08, 'band', R(r, 700, 1000), 0.8, hit(0.0015, 0.012), 0.9);
      return echo(out, r, 1.1, 0.22, 0.14, 900, 24);
    },
  },
} satisfies Record<string, Sound>;
export type Name = keyof typeof make;
export const SOUNDS: Record<Name, Sound> = make;
export const NAMES = Object.keys(make) as Name[];
/** One take, as loud as it is meant to be. */
export function render(name: Name, seed: number, who = 0): Take {
  const s = SOUNDS[name],
    x = s.make(new Rng(seed), who),
    /* nothing begins or ends with a click */ e = Math.min(x.length, 0.004 * RATE);
  filter(x, 'high', 30, 0.7);
  if (!s.lap) for (let i = 0; i < e; i++) x[x.length - 1 - i]! *= i / e;
  let top = 0;
  const k = 10 ** ((s.level - loudness(x)) / 20);
  for (let i = 0; i < x.length; i++) top = Math.max(top, Math.abs((x[i]! *= k)));
  /* what hits the ground has single points far above the rest that nobody hears, but they would take the room from everything else */ if (name.startsWith('step.') || name === 'drum') {
    const cap = 10 ** ((s.level + 15) / 20);
    top = Math.min(top, cap);
    for (let i = 0; i < x.length; i++) x[i] = cap * Math.tanh(x[i]! / cap);
    /* what that took from the whole it gets back */ const back = 10 ** ((s.level - loudness(x)) / 20);
    for (let i = 0; i < x.length; i++) x[i]! *= back;
    top *= back;
  }
  if (top > 0.89) for (let i = 0; i < x.length; i++) x[i]! *= 0.89 / top;
  return x;
}
