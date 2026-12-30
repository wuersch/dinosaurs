import type { Sound } from '../audio/audio';
import type { Bus, GameEvents } from '../core/events';
import { settings } from '../core/settings';
/**
 * Hears in the running game a recording that is not part of it, at the moment it is meant for: ?chase=447213 when somebody starts after him, ?grab=, ?place=, ?crack=, ?click= likewise.
 * Only in the dev server. The file is the preview in captures/freesound, and git ignores it.
 */
const MOMENTS = {
  chase: { on: ['caveman.alarm'], rest: 12, level: -24, near: 7 },
  grab: { on: ['item.grab'], rest: 0, level: -32, near: 6 },
  place: { on: ['item.place', 'item.give'], rest: 0, level: -32, near: 6 },
  crack: { on: ['trunk.break'], rest: 0, level: -26, near: 9 },
  click: { on: [], rest: 0, level: -36, near: 6 },
} satisfies Record<string, { on: (keyof GameEvents)[]; rest: number; level: number; near: number }>;
interface Entry {
  id: number;
  lufs: number;
  /** pieces of it, [from, how long], seconds */ takes?: number[][];
  /** the piece for a trunk that only cracks and does not fall, and how loud that is, LUFS */ cracks?: number[];
  /** heard in the dev server without being asked for, until Michael has chosen */ guess?: boolean;
}
export async function tryout(sound: Sound, bus: Bus) {
  const q = new URLSearchParams(location.search),
    steps = q.get('steps');
  /* 2: the same foot in every other stride. 4: both forefeet, the right one lighter */ if (steps === '2') sound.walk = { feet: [0], every: 2 };
  if (steps === '4') sound.walk = { feet: [0, 1], every: 1 };
  const { entries: all } = await import('./candidates.json'),
    entries = all.flatMap((e) => e.sounds as Entry[]);
  for (const [what, m] of Object.entries(MOMENTS)) {
    const id = q.get(what) ?? String((all.find((e) => e.try === what)?.sounds as Entry[] | undefined)?.find((s) => s.guess)?.id ?? ''),
      c = entries.find((s) => String(s.id) === id);
    if (!id || !c) continue;
    if (q.has(what)) sound.trial = what;
    let buf: Promise<AudioBuffer> | null = null,
      n = 0;
    /* fetched with the first touch, like the game's own */ const get = () =>
      (buf ??= fetch(`/captures/freesound/${id}.mp3`)
        .then((r) => r.arrayBuffer())
        .then((b) => sound.ctx!.decodeAudioData(b)));
    const wait = setInterval(() => {
      if (!sound.ctx) return;
      clearInterval(wait);
      void get();
    }, 300);
    const hear = (event: string, e: object) => {
        const paper = what === 'click',
          t = performance.now();
        if (!settings.sound || (!sound.on && !paper) || (m.rest && !sound.may(what, m.rest, m.rest * 2))) return;
        /* what he does with his mouth has no place of its own: it is where he is */ const at = 'x' in e && 'z' in e ? { x: e.x as number, z: e.z as number } : { x: sound.ear.x, z: sound.ear.z },
          d = Math.hypot(sound.ear.x - at.x, sound.ear.z - at.z) || 1,
          /* he runs after him while he shouts */ v = what === 'chase' ? { x: ((sound.ear.x - at.x) / d) * 3, z: ((sound.ear.z - at.z) / d) * 3 } : undefined;
        /* the first click of all also wakes the sound, and is heard as soon as that is awake, or not at all */ void sound.ctx?.resume().then(get).then((b) => {
          if (paper && performance.now() - t > 400) return;
          const [from, secs, lufs = c.lufs] = ('falls' in e && !e.falls && c.cracks) || (c.takes?.[n++ % c.takes.length] ?? [0, Math.min(b.duration, 5)]);
          sound.sound(`try.${what}`, { buf: b, from: from!, secs: secs! }, at, { size: 10 ** ((m.level - lufs) / 20), near: m.near, v, paper, why: event, loud: m.level - 20 * Math.log10(Math.max(1, d / m.near)) });
        });
      };
    for (const event of m.on as (keyof GameEvents)[]) bus.on(event, (e) => hear(event, e));
    if (what === 'click') sound.clicked = () => hear('menu', {});
  }
}
