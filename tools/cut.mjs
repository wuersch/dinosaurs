// Makes the game's sound files out of Michael's downloads in sounds/: matches each to its sound by the number, asks for its licence again, trims, levels, converts, and writes the ledger in docs/SOUND.md. What is not CC0 or has no match stays out. usage: cut
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { CC0, sound } from './freesound.mjs';
import { RATE, db, filter, loudness, wav } from './soundlib.mjs';
/* Michael, 2026-12-30: these two may ship although they are not CC0, with their authors named. The second one only as long as the game earns nothing */ const BY = {
    321971: { is: 'CC BY 4.0', at: /^https?:\/\/creativecommons\.org\/licenses\/by\/4\.0\/$/ },
    636955: { is: 'CC BY-NC 4.0', at: /^https?:\/\/creativecommons\.org\/licenses\/by-nc\/4\.0\/$/ },
  },
  may = (s) => CC0.test(s.license) || !!BY[s.id]?.at.test(s.license),
  root = new URL('..', import.meta.url).pathname,
  /** every take is brought to this, LUFS; how loud it is in the game says sounds.ts */ LEVEL = -23,
  from = (secs, before, ...at) => at.map((t) => [t - before, secs]),
  /* number, the game's file, seconds [from, how long] of each take; low: what is deeper goes; fade in and out */ CUTS = [
    { id: 521587, as: 'step-grass', takes: from(0.5, 0.02, 0.11, 0.81, 1.49, 2.28, 3.06, 3.8), low: 40, fade: [0.003, 0.15], strike: 0.004 },
    { id: 75263, as: 'step-forest', takes: from(0.5, 0.06, 2.54, 6.01, 7.48, 11.66, 17.37, 20.86, 25.82, 27.22), low: 70, fade: [0.008, 0.3], strike: 0.01 },
    { id: 521590, as: 'step-stone', takes: from(0.42, 0.02, 0.1, 0.69, 1.26, 1.81, 2.4, 3.01), low: 40, fade: [0.003, 0.15], strike: 0.004 },
    { id: 490951, as: 'step-shallow', takes: from(0.5, 0.03, 11.5, 12.74, 13.99, 15.35, 16.53), low: 60, fade: [0.008, 0.15], strike: 0.012, note: 'only its steps with bare feet in water' },
    { id: 342932, as: 'step-wade', takes: from(0.85, 0.05, 12.47, 13.5, 16.67, 18.88, 21.55, 24.28), low: 80, fade: [0.01, 0.4], strike: 0.015 },
    { id: 559082, as: 'rustle', takes: from(1, 0.1, 0.1, 2.03, 3.89, 5.63, 7.06, 8.66, 10.22, 11.61, 13.11), low: 100, fade: [0.08, 0.3] },
    { id: 517485, as: 'jungle-day', takes: [[104, 60], [11.5, 3], [39.5, 2.8], [45.3, 3]], low: 150, fade: [0.4, 0.6], air: true, note: 'a calm minute as the bed, and three calls of its bird by themselves' },
    { id: 450537, as: 'jungle-night', takes: [[99, 60]], low: 150, fade: [0.4, 0.6], air: true },
    { id: 479833, as: 'frog', takes: from(0.4, 0.04, 0.8, 1.99, 3.24, 5.35, 7.59, 9.91, 12.01), low: 150, fade: [0.02, 0.08] },
    { id: 870683, as: 'rumble', takes: [[4, 9], [34, 8], [83, 10]], low: 35, fade: [2.5, 4.5], rate: '24k' },
    { id: 321971, as: 'chase', takes: [[0, 2.84]], low: 100, fade: [0.01, 0.1] },
    { id: 729396, as: 'fire', takes: [[60, 45]], low: 200, fade: [0.4, 0.6], air: true, level: -36, note: 'only its very loudest cracks rounded' },
    { id: 877612, as: 'meow', takes: [[0.02, 0.76]], low: 250, fade: [0.01, 0.1] },
    { id: 316744, as: 'splash', takes: [[0, 1.7]], low: 60, fade: [0.002, 0.5], strike: 0.004 },
    { id: 636955, as: 'laugh', takes: [[0.3, 1.7], [2.1, 1.3], [3.65, 1.1], [7.4, 1.6]], low: 150, fade: [0.02, 0.12] },
    { id: 867699, as: 'crack', takes: [[2.35, 2.6], [2.35, 0.62]], low: 40, fade: [0.01, 0.12], note: 'the whole fall, and the cracking before it by itself' },
    { id: 342200, as: 'click', takes: [[0, 0.135]], low: 100, fade: [0.001, 0.03], strike: 0.003 },
    { id: 691906, as: 'plop', takes: [[0, 0.24]], low: 80, fade: [0.002, 0.04], strike: 0.004 },
    { id: 512982, as: 'snore', takes: from(2.3, 0.3, 8.34, 13.04, 17.44, 22.36), low: 60, fade: [0.15, 0.6] },
    { id: 659911, as: 'drum', takes: [[0, 1.05]], low: 35, fade: [0.001, 0.4] },
  ],
  files = readdirSync(root + 'sounds').filter((f) => !f.startsWith('.')),
  today = new Date().toLocaleDateString('sv'),
  out = root + 'public/sound/',
  rows = [],
  table = {};
for (const f of files)
  if (!CUTS.some((c) => f.startsWith(c.id + '__'))) {
    const n = f.match(/^(\d+)__/)?.[1],
      s = n && (await sound(n).catch((e) => (e.message.endsWith('404') ? null : Promise.reject(e))));
    console.log(`OUT  ${f}: ${s ? (CC0.test(s.license) ? 'CC0, but no place for it in the game yet' : 'NOT CC0: ' + s.license) : 'no such number at freesound'}`);
  }
/* everything is asked before anything is thrown away */ const said = new Map();
for (const c of CUTS) if (files.some((q) => q.startsWith(c.id + '__'))) said.set(c.id, await sound(c.id));
mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) rmSync(out + f);
for (const c of CUTS) {
  const f = files.find((q) => q.startsWith(c.id + '__')),
    s = said.get(c.id),
    fault = !f ? 'not in sounds/' : !may(s) ? 'NOT CC0: ' + s.license : f.split('__')[1] !== s.username.toLowerCase() ? 'by somebody else' : statSync(root + 'sounds/' + f).size !== s.filesize ? 'not the size freesound says' : '';
  if (fault) {
    console.log(`OUT  ${c.id}: ${fault}`);
    process.exitCode = 1;
    continue;
  }
  const b = execFileSync('ffmpeg', ['-v', 'error', '-i', root + 'sounds/' + f, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 29 }),
    x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)),
    gap = 0.12,
    whole = new Float32Array(Math.ceil((c.takes.reduce((n, t) => n + t[1] + gap, gap) + 0.1) * RATE)),
    at = [],
    told = [];
  let t = gap;
  for (const [a, secs] of c.takes) {
    let i = Math.max(0, Math.round(a * RATE));
    /* what strikes begins just before it does: nothing may come between his foot and its sound */ if (c.strike) {
      const run = Math.min(i, 0.05 * RATE),
        y = filter(Float32Array.from(x.subarray(i - run, i + secs * RATE)), 'high', c.low).subarray(run),
        top = y.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      i += Math.max(0, y.findIndex((v) => Math.abs(v) > 0.42 * top) - Math.round(c.strike * RATE));
    }
    const
y = filter(Float32Array.from(x.subarray(i, i + Math.round(secs * RATE))), 'high', c.low),
      [up, down] = c.fade.map((q) => q * RATE);
    for (let k = 0; k < y.length; k++) y[k] *= Math.sin((Math.PI / 2) * Math.min(1, k / up)) * Math.sin((Math.PI / 2) * Math.min(1, (y.length - 1 - k) / down));
    /* what goes on is levelled by its mean, what strikes by its loudest moment; the tops always stay whole */ const top = y.reduce((m, v) => Math.max(m, Math.abs(v)), 0),
      is = loudness(y, c.air && secs > 20),
      gain = c.level ? 10 ** ((c.level - is) / 20) : Math.min(10 ** ((LEVEL - is) / 20), 0.84 / top),
      /* a crack here and there is far above the rest: it is bent over, not cut */ round = (v) => (c.level && Math.abs(v) > 0.25 ? Math.sign(v) * (0.25 + 0.25 * Math.tanh((Math.abs(v) - 0.25) / 0.25)) : v);
    whole.set(y.map((v) => round(v * gain)), Math.round(t * RATE));
    at.push([+t.toFixed(3), +(y.length / RATE).toFixed(3)]);
    told.push(`${(is + db(gain)).toFixed(0)}/${db(round(top * gain)).toFixed(0)}`);
    t += secs + gap;
  }
  const tmp = `${tmpdir()}/${c.as}.wav`,
    file = c.as + '.m4a';
  writeFileSync(tmp, wav(whole));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-map_metadata', '-1', '-c:a', 'aac_at', '-b:a', c.rate ?? (c.air ? '32k' : '56k'), '-movflags', '+faststart', out + file]);
  rmSync(tmp);
  table[c.as] = { file, level: c.level ?? LEVEL, takes: at };
  const n = c.takes.length;
  rows.push(`| \`${file}\` | ${s.id} | [${s.name}](${s.url}) | ${s.username} | [${CC0.test(s.license) ? 'CC0 1.0' : BY[s.id].is}](${s.license}) | ${today} | \`${f}\` | trimmed to ${n === 1 ? 'one piece' : n + ' pieces'}${c.note ? ` (${c.note})` : ''}, below ${c.low} Hz taken away, faded, levelled, mono, AAC |`);
  console.log(`ok   ${file.padEnd(18)} ${String(statSync(out + file).size).padStart(7)} bytes  ${n} takes, LUFS/peak ${told.join(' ')}  <- ${f}`);
}
writeFileSync(root + 'src/audio/takes.json', JSON.stringify(table, null, 1).replace(/\[\s+([\d.]+),\s+([\d.]+)\s+\]/g, '[$1, $2]') + '\n');
const doc = root + 'docs/SOUND.md',
  text = readFileSync(doc, 'utf8'),
  [a, z] = ['<!-- ledger, written by tools/cut.mjs -->\n', '<!-- /ledger -->'];
if (!text.includes(a) || !text.includes(z)) throw new Error('no ledger in docs/SOUND.md');
writeFileSync(doc, text.slice(0, text.indexOf(a) + a.length) + `| File in the game | Number | Title, page | Author | Licence, as freesound reports it | Checked | Original file | Changed |\n|---|---|---|---|---|---|---|---|\n${rows.join('\n')}\n` + text.slice(text.indexOf(z)));
/* who plays the game finds everybody in the file that is published with it */ const pub = root + 'public/licenses.txt',
  told = readFileSync(pub, 'utf8'),
  head = 'The others, all under CC0 1.0, with thanks to those who recorded them:\n';
if (!told.includes(head)) throw new Error('no place for the CC0 sounds in public/licenses.txt');
writeFileSync(
  pub,
  told.slice(0, told.indexOf(head) + head.length) +
    CUTS.filter((c) => table[c.as] && CC0.test(said.get(c.id).license))
      .map((c) => ({ c, s: said.get(c.id) }))
      .map(({ c, s }) => `\nsound/${c.as}.m4a is\n"${s.name}" by ${s.username}\nhttps://freesound.org/people/${s.username}/sounds/${s.id}/\n`)
      .join(''),
);
console.log(`${readdirSync(out).reduce((n, f) => n + statSync(out + f).size, 0)} bytes in public/sound`);
