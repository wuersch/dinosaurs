import { Sound, type Played } from '../audio/audio';
import { SOUNDS, type Name } from '../audio/sounds';
import { Bus } from '../core/events';
import { change, settings } from '../core/settings';
import { CAMP, HOME, SWAMP, VIEW } from '../world/lines';
import { DRUM } from '../game/layout';
import { checked, entries as all } from './candidates.json';
import type { Entry } from './tryout';
/** The listening page: the candidates side by side, and every sound of the game by itself, played by the game's own code. npm run listen */
const NAMES = Object.keys(SOUNDS) as Name[],
  bus = new Bus(),
  sound = new Sound(bus),
  main = document.querySelector('main')!,
  /* out of reach of every place, so only what is pressed is heard */ ear = { x: HOME.x + 500, z: HOME.z, yaw: 0, clock: 10, still: false },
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
let last = 0,
  meter: AnalyserNode | null = null,
  shown: Played | undefined;
const bar = document.querySelector<HTMLElement>('#meter i')!,
  now = document.querySelector('#now')!,
  buf = new Float32Array(2048);
add(main, 'h1', 'Listening page');
add(main, 'p', 'Every sound of the game, every place by day and by night, and what is still to be chosen. Once with headphones, once with the speaker the game is played on: that is where the deep ones differ most.');
// ---------------------------------------------------------------- what is in the game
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
  add(main, 'h2', 'In the game');
  add(main, 'p', 'As loud as he hears them beside him, and each time another take. In the game they are heard seldom, and most of them from further away.');
  const list = add(main, 'div', '', 'list');
  for (const n of NAMES)
    button(list, n, SOUNDS[n].is, (b) => {
      const v = sound.play(n, { x: ear.x + 0.3, z: ear.z }, { why: 'page' });
      b.classList.add('lit');
      setTimeout(() => b.classList.remove('lit'), v ? (v.end - sound.ctx!.currentTime) * 1000 : 0);
    });
  add(main, 'h2', 'Places');
  add(main, 'p', 'What he hears there when he stands still. Mostly the bed alone: give it two minutes. The first press only wakes the sound, so it may take a second.');
  const places = add(main, 'div', '', 'list'),
    out = { ...ear },
    here: HTMLButtonElement[] = [];
  for (const [n, at] of [
    ['Nest', HOME],
    ['Camp', { x: CAMP.x + 6, z: CAMP.z + 8 }],
    ['Swamp', SWAMP],
    ['Warm ground', VIEW],
  ] as const)
    for (const [when, clock] of [['day', 10], ['night', 23]] as const)
      here.push(
        button(places, `${n}, ${when}`, '', (b) => {
          const go = b.getAttribute('aria-pressed') !== 'true';
          Object.assign(ear, go ? { x: at.x, z: at.z, clock } : out);
          press(here, go ? b : undefined);
        }),
      );
  /* the chief drums on, as in the game: jungle.ts */ let next = 0;
  setInterval(() => {
    const t = performance.now(),
      far = Math.hypot(ear.x - DRUM.x, ear.z - DRUM.z);
    if (t < next || far > 200) return;
    next = t + 950 * (far < 22 ? 1 : far < 40 ? 2 : 4);
    bus.emit('camp.drum', { x: DRUM.x, z: DRUM.z });
  }, 50);
}
// ---------------------------------------------------------------- straight into the game
{
  add(main, 'h2', 'In the running game');
  add(main, 'p', 'Each opens the game there, by day unless it says otherwise. Nothing is saved, and a game that was begun stays as it is.');
  const go = (title: string, all: [string, string][]) => {
    const row = add(main, 'div', '', 'row');
    add(row, 'span', title);
    for (const [text, q] of all) Object.assign(add(row, 'a', text), { href: `/?new&skip&${q}`, target: '_blank' });
  };
  go('Places', [['Ferns', 'try=ferns'], ['Camp gate, for the chase', 'try'], ['By the camp fire, evening', 'try=fire'], ["The old woman's fire", 'try=tent'], ['Hall and its fire', 'try=hall'], ['The kitten: move the neck', 'kitten'], ['Warm ground and volcano', 'try=volcano'], ['Dusk falls', 'try=dusk'], ['Dawn breaks', 'try=dawn']]);
  go('New', [['The armoured one makes room', 'try=giant'], ['The fisherman: G to dive, then T under his raft', 'try=fisher'], ['The end, with his snoring', 'try=end'], ['The laughing children', 'try=kids'], ['The burnt trunk falls', 'try=stump'], ['Picking up and putting down: F', 'try=pick'], ['The menu and its click: press Esc', 'try=friend']]);
  go('His steps', [['One foot in every stride (as it is)', 'try=ferns'], ['In every other stride', 'try=ferns&steps=2'], ['Both forefeet', 'try=ferns&steps=4']]);
}
// ---------------------------------------------------------------- the candidates
const entries = all as Entry[];
if (entries.length) {
  add(main, 'p', `Previews from freesound.org, all brought to the same loudness, checked ${checked}. "Try it in the game" opens the game with it, at the right place. To choose one, download it from its page into the folder sounds/ under the name it comes with.`);
  let heard: HTMLAudioElement | null = null,
    c: AudioContext | null = null;
  for (const e of entries) {
    add(main, 'h2', e.entry);
    add(main, 'p', `Wanted: ${e.wants}.`);
    const row = add(main, 'div', '', 'three');
    for (const s of e.sounds) {
      const card = add(row, 'section'),
        link = (text: string, href: string) => Object.assign(add(card, 'a', text), { href, target: '_blank', rel: 'noreferrer' }),
        a = new Audio(`/captures/freesound/${s.id}.mp3`);
      link(s.name, s.url).className = 'name';
      add(card, 'small', `by ${s.author}, number ${s.id}, ${s.secs < 60 ? `${s.secs} s` : `${Math.floor(s.secs / 60)} min ${Math.round(s.secs % 60)} s`}, `);
      link(s.license.includes('/zero/') ? 'CC0 1.0' : s.license.includes('/by-nc/') ? 'NOT FREE: CC BY-NC 4.0, non-commercial only' : 'NOT CC0: CC BY 4.0', s.license);
      const img = Object.assign(add(card, 'img'), { src: `/captures/freesound/${s.id}.png`, alt: '' });
      /* on a computer that has never judged them there is no picture */ img.onerror = () => img.remove();
      add(card, 'p', s.why);
      a.controls = true;
      a.preload = 'metadata';
      a.onerror = () => add(card, 'small', 'The preview is missing: npm run listen fetches it.');
      let ready = false;
      a.onplay = () => {
        if (heard !== a) heard?.pause();
        heard = a;
        c ??= new AudioContext();
        void c.resume();
        if (ready) return;
        ready = true;
        const g = c.createGain(),
          limit = c.createDynamicsCompressor();
        g.gain.value = 10 ** ((-24 - s.lufs) / 20);
        limit.threshold.value = -4;
        limit.ratio.value = 20;
        c.createMediaElementSource(a).connect(g).connect(limit).connect(c.destination);
        if (!meter) meter = c.createAnalyser();
        g.connect(meter);
        now.textContent = '';
      };
      a.addEventListener('playing', () => (now.textContent = `${s.name}, ${s.author}`));
      card.append(a);
      link('Try it in the game', `/?new&skip&try=${e.at ?? ''}&${e.try}=${s.id}`).className = 'try';
    }
  }
}
// ---------------------------------------------------------------- always
const loop = (t: number) => {
  requestAnimationFrame(loop);
  const dt = Math.min(0.5, (t - last) / 1000);
  last = t;
  sound.frame(dt, { ...ear });
  if (!meter) return;
  meter.getFloatTimeDomainData(buf);
  const db = 20 * Math.log10(Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length) + 1e-6);
  bar.style.width = `${Math.max(0, Math.min(100, (db + 70) * 1.7))}%`;
  const p = sound.log.at(-1);
  if (p && p !== shown) {
    shown = p;
    now.textContent = `${p.name}, ${p.far < 1 ? 'beside him' : p.far.toFixed(0) + ' m, ' + (p.pan < -0.15 ? 'left' : p.pan > 0.15 ? 'right' : 'ahead')}, ${p.level.toFixed(0)} LUFS`;
  }
};
requestAnimationFrame(loop);
Object.assign(window, { listen: { sound, ear, level: () => parseFloat(bar.style.width) || 0 } });
