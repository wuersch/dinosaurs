import type { Sound } from '../audio/audio';
import type { Bus, GameEvents } from '../core/events';
/**
 * Hears in the running game a recording that is not part of it, at the moment it is meant for: ?chase=447213 when somebody starts after him. One more sound to try is one more line in MOMENTS and an entry in candidates.json.
 * Only in the dev server. The file is the preview in captures/freesound, and git ignores it.
 */
const MOMENTS = {
  chase: { on: ['caveman.alarm'], rest: 12, level: -24, near: 7 },
} satisfies Record<string, { on: (keyof GameEvents)[]; rest: number; level: number; near: number }>;
/** A recording that could be chosen, as candidates.json has it. */
export interface Candidate {
  id: number;
  name: string;
  author: string;
  url: string;
  license: string;
  secs: number;
  lufs: number;
  why: string;
  /** pieces of it, [from, how long], seconds */ takes?: number[][];
  /** heard in the dev server without being asked for, until Michael has chosen */ guess?: boolean;
}
export interface Entry {
  entry: string;
  wants: string;
  /** which of MOMENTS */ try: string;
  /** where the game opens for it: debug.ts */ at?: string;
  sounds: Candidate[];
}
export async function tryout(sound: Sound, bus: Bus) {
  const q = new URLSearchParams(location.search),
    steps = q.get('steps');
  /* 2: the same foot in every other stride. 4: both forefeet, the right one lighter */ if (steps === '2') sound.walk = { feet: [0], every: 2 };
  if (steps === '4') sound.walk = { feet: [0, 1], every: 1 };
  const all = (await import('./candidates.json')).entries as Entry[],
    entries = all.flatMap((e) => e.sounds);
  for (const [what, m] of Object.entries(MOMENTS)) {
    const id = q.get(what) ?? String(all.find((e) => e.try === what)?.sounds.find((s) => s.guess)?.id ?? ''),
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
    for (const event of m.on)
      bus.on(event, (e) => {
        if (!sound.on || (m.rest && !sound.may(what, m.rest, m.rest * 2))) return;
        /* what he does with his mouth has no place of its own: it is where he is */ const at = 'x' in e ? { x: e.x, z: e.z } : { x: sound.ear.x, z: sound.ear.z },
          d = Math.hypot(sound.ear.x - at.x, sound.ear.z - at.z) || 1,
          /* he runs after him while he shouts */ v = what === 'chase' ? { x: ((sound.ear.x - at.x) / d) * 3, z: ((sound.ear.z - at.z) / d) * 3 } : undefined;
        void get().then((b) => {
          const [from, secs] = c.takes?.[n++ % c.takes.length] ?? [0, Math.min(b.duration, 5)];
          sound.sound(`try.${what}`, { buf: b, from: from!, secs: secs! }, at, { size: 10 ** ((m.level - c.lufs) / 20), near: m.near, v, why: event, loud: m.level - 20 * Math.log10(Math.max(1, d / m.near)) });
        });
      });
  }
}
