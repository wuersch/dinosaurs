import type { Sound } from '../audio/audio';
import type { Bus } from '../core/events';
/**
 * Hears in the running game a recording that is not part of it: ?chase=447213 when somebody starts after him, ?hey=572631 when somebody grows suspicious.
 * Only in the dev server. The file is Michael's download in sounds/ or the preview in captures/freesound, and git ignores both.
 */
export async function tryout(sound: Sound, bus: Bus) {
  const q = new URLSearchParams(location.search),
    steps = q.get('steps');
  /* 2: the same foot in every other stride. 4: both forefeet, the right one lighter */ if (steps === '2') sound.walk = { feet: [0], every: 2 };
  if (steps === '4') sound.walk = { feet: [0, 1], every: 1 };
  const entries = (await import('./candidates.json')).entries.flatMap((e) => e.sounds);
  for (const [what, event, rest] of [
    ['chase', 'caveman.alarm', 12],
    ['hey', 'caveman.suspicious', 10],
    ['cat', 'kitten.pounce', 7],
  ] as const) {
    const id = q.get(what),
      c = entries.find((s) => String(s.id) === id);
    if (!id || !c) continue;
    sound.trial = what;
    let buf: Promise<AudioBuffer> | null = null;
    /* fetched with the first touch, like the game's own */ const get = () =>
      (buf ??= fetch(`/captures/freesound/${id}.mp3`)
        .then((r) => r.arrayBuffer())
        .then((b) => sound.ctx!.decodeAudioData(b)));
    addEventListener('keydown', () => sound.ctx && void get(), { passive: true });
    bus.on(event, (e) => {
      if (!sound.may(what, rest, rest)) return;
      const d = Math.hypot(sound.ear.x - e.x, sound.ear.z - e.z) || 1,
        /* he runs after him while he shouts */ v = what === 'chase' ? { x: ((sound.ear.x - e.x) / d) * 3, z: ((sound.ear.z - e.z) / d) * 3 } : undefined;
      void get().then((b) => sound.sound(`try.${what}`, { buf: b, from: 0, secs: Math.min(b.duration, 5) - (what === 'cat' ? 0.09 : 0) }, e, { size: 10 ** ((-24 - c.lufs) / 20), near: 7, v, why: event, loud: -24 - 20 * Math.log10(Math.max(1, d / 7)) }));
    });
  }
}
