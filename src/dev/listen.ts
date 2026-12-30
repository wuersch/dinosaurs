import { Sound, type Played } from '../audio/audio';
import type { Under } from '../audio/ground';
import { NAMES, SOUNDS, type Name } from '../audio/sounds';
import { Bus } from '../core/events';
import { Rng } from '../core/rng';
import { change, settings } from '../core/settings';
import { DRUM } from '../game/layout';
import { GAITS } from '../hero/gaits';
import { HOME } from '../world/lines';
/** The listening page: every sound by itself, and every place as it sounds in the game. The same code plays here and there; only that nobody walks about, and the drum beats by the clock. npm run listen */
const die = new Rng(4),
  bus = new Bus(),
  sound = new Sound(bus),
  main = document.querySelector('main')!,
  ear = { x: HOME.x, z: HOME.z, yaw: 0, clock: 10, still: false },
  add = <K extends keyof HTMLElementTagNameMap>(to: Element, tag: K, text = '', cls = '') => {
    const e = document.createElement(tag);
    e.textContent = text;
    if (cls) e.className = cls;
    to.append(e);
    return e;
  },
  button = (to: Element, text: string, small: string, f: (b: HTMLButtonElement) => void) => {
    const b = add(to, 'button', text);
    if (small) add(b, 'small', small);
    b.onclick = () => f(b);
    return b;
  },
  press = (all: HTMLButtonElement[], b?: HTMLButtonElement) => all.forEach((q) => q.setAttribute('aria-pressed', String(q === b)));
/** the ambience is off while single sounds are heard */ let place = false,
  gait: 'walk' | 'sneak' | 'run' = 'walk',
  walking = 0,
  drumT = 1;
add(main, 'h1', 'Listening page');
add(main, 'p', 'Every sound as loud as in the game. Each press makes a new take, so no two are the same. With headphones left and right are clearer; the drum has more below.');
{
  const row = add(main, 'div', '', 'row');
  add(row, 'span', 'Volume');
  const all = ['Low', 'Medium', 'High'].map((t, i) =>
    button(row, t, '', (b) => {
      change({ volume: i as 0 | 1 | 2, sound: true });
      press(all, b);
    }),
  );
  press(all, all[settings.volume]);
}
add(main, 'h2', 'Places');
add(main, 'p', 'You stand in the nest. The drum in the camp beats every five seconds, as in the game. Leave it on for two minutes: it is meant to be calm, with long rests.');
const times: [string, string, number][] = [
    ['Nest, morning', 'half past six: birds wake', 6.5],
    ['Nest, day', 'ten o’clock: two birds, leaves, a bee', 10],
    ['Nest, dusk', 'seven: the evening bird, first crickets', 19],
    ['Nest, night', 'ten: crickets, an owl, the drum', 22],
  ],
  rows = add(main, 'div', '', 'list'),
  places = times.map(([t, s, h]) =>
    button(rows, t, s, (b) => {
      const on = place && ear.clock === h;
      place = !on;
      ear.clock = h;
      press(places, on ? undefined : b);
    }),
  );
press(places);
let drums = true;
button(rows, 'Drum on / off', 'only in the places above', (b) => b.setAttribute('aria-pressed', String((drums = !drums)))).setAttribute('aria-pressed', 'true');
add(main, 'h2', 'His feet');
add(main, 'p', 'Four seconds on each ground.');
{
  const row = add(main, 'div', '', 'row'),
    all = (['sneak', 'walk', 'run'] as const).map((g) =>
      button(row, g, '', (b) => {
        gait = g;
        press(all, b);
      }),
    );
  press(all, all[1]);
}
const feet = add(main, 'div', '', 'list');
for (const n of NAMES.filter((n) => n.startsWith('step.')))
  button(feet, n.slice(5), SOUNDS[n].is, (b) => {
    const me = ++walking,
      g = GAITS[gait],
      cycle = g.stride / g.speed,
      w = Math.min(1, 0.35 + g.speed / 5) * (gait === 'sneak' ? 0.35 : 1);
    b.classList.add('lit');
    setTimeout(() => b.classList.remove('lit'), 4000);
    for (let t = 0; t < 4; t += cycle)
      for (const o of g.off) setTimeout(() => me === walking && sound.tread(n.slice(5) as Under, ear.x + die.range(-0.5, 0.5), ear.z, w), 80 + (t + o * cycle) * 1000);
  });
add(main, 'h2', 'Everything else');
add(main, 'p', 'From as near as one can get, but for the last.');
const rest = add(main, 'div', '', 'list'),
  hear = (n: Name, far: number, who: number, b: HTMLButtonElement, tries = 0) => {
    const v = sound.play(n, { x: ear.x + far, z: ear.z }, { who, why: 'page' });
    /* the first press has to wait until it is made */ if (!v && tries < 30) return void setTimeout(() => hear(n, far, who, b, tries + 1), 100);
    b.classList.add('lit');
    setTimeout(() => b.classList.remove('lit'), v ? (v.end - sound.ctx!.currentTime) * 1000 : 0);
  };
for (const n of NAMES.filter((n) => !n.startsWith('step.'))) {
  let who = 0;
  button(rest, n, SOUNDS[n].is + (SOUNDS[n].lap ? ' (one piece; in the game it goes on, coming and going)' : ''), (b) => hear(n, 0.3, (who++ % 4) + 1, b));
}
button(rest, 'drum, from the nest', 'as it arrives where he sleeps', (b) => hear('drum', Math.hypot(DRUM.x, DRUM.z), 1, b));
// ---------------------------------------------------------------- always
let last = 0,
  meter: AnalyserNode | null = null,
  shown: Played | undefined;
const bar = document.querySelector<HTMLElement>('#meter i')!,
  now = document.querySelector('#now')!,
  buf = new Float32Array(2048);
const loop = (t: number) => {
  requestAnimationFrame(loop);
  const dt = Math.min(0.5, (t - last) / 1000);
  last = t;
  /* out of the nest's reach nothing of it is heard, but he still has his own feet and all that is played beside him */ ear.x = place ? HOME.x : HOME.x + 500;
  sound.frame(dt, { ...ear });
  if (!sound.on) return;
  if (place && drums && (drumT -= dt) < 0) {
    drumT = 5.2;
    bus.emit('camp.drum', { x: DRUM.x, z: DRUM.z });
  }
  if (!meter) sound.out.connect((meter = sound.ctx!.createAnalyser()));
  meter.getFloatTimeDomainData(buf);
  const db = 20 * Math.log10(Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length) + 1e-6);
  bar.style.width = `${Math.max(0, Math.min(100, (db + 70) * 1.7))}%`;
  const p = sound.log.at(-1);
  if (p !== shown) {
    shown = p;
    now.textContent = p ? `${p.name}, ${p.far < 1 ? 'beside him' : p.far.toFixed(0) + ' m, ' + (p.pan < -0.15 ? 'left' : p.pan > 0.15 ? 'right' : 'ahead')}, ${p.level.toFixed(0)} LUFS` : '';
  }
};
requestAnimationFrame(loop);
Object.assign(window, { listen: { sound, ear, places: (i: number) => places[i]!.click() } });
