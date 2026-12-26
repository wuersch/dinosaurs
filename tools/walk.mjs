// Walks every path of src/dev/atlas.ts from end to end with real keys and takes a picture from the game's own camera every few metres.
// usage: walk [--only=swamp,caves] [--every=4: metres] [--back: from the far end] [--rate=2: times real speed] [--par=2: windows at once; more can bring a laptop down]   writes captures/walk/<path>/*.jpg, one sheet per path and walk.json. Needs the dev server.
// The caves are opened first, people outside do not mind him, and the paper is washed with colour as he goes, as in the game. Stops and detours are reported, not hidden.
import { player } from './bot.mjs';
import { sheet, mkdirSync, writeFileSync } from './lib.mjs';
import { rmSync } from 'node:fs';
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d,
  every = +opt('every', 4),
  only = opt('only', '')?.split(',').filter(Boolean),
  back = process.argv.includes('--back'),
  tag = back ? '_back' : '',
  log = [],
  bad = [];
let queue = null;
async function walker() {
  const { browser, page, errors, see, goto, stop, neck, wait } = await player(`?skip&rate=${opt('rate', 2)}`, {
    w: 1280,
    h: 720,
  });
  await page.evaluate(() => {
    dbg.story.noSave();
    dbg.story.mute();
    dbg.setTime(10);
    dbg.story.caves.stage({ fed: true, open: true, told: true, slide: true });
    const g = dbg.game,
      step = g.step.bind(g);
    /* a walk is about the ground: nobody hunts him, and it stays day */ g.step = (dt) => {
      dbg.story.grace = 5;
      g.clock = 10;
      dbg.story.swamp.man.sus = 0;
      step(dt);
    };
  });
  const paths = await page.evaluate(async () => (await import('/src/dev/atlas.ts')).PATHS);
  /* longest first, so that both windows finish at about the same time */ queue ??= paths
    .filter((p) => !only.length || only.includes(p.id))
    .sort((a, b) => b.line.length - a.line.length);
  for (let p = queue.shift(); p; p = queue.shift()) {
    const line = back ? [...p.line].reverse() : p.line,
      dir = `captures/walk/${p.id}${tag}`,
      shots = [];
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    await page.evaluate(([a, b]) => dbg.teleport(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z)), [line[0], line[2]]);
    await neck(0, 0);
    await wait(900);
    let gone = 0,
      last = await see(),
      taken = -99;
    const snap = async (s) => {
        const file = `${dir}/${String(shots.length).padStart(2, '0')}.jpg`,
          png = await page.screenshot({ path: file, type: 'jpeg', quality: 85 });
        shots.push({ png, label: `${shots.length}: ${gone.toFixed(0)} m, at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}` });
        taken = gone;
      },
      each = async (s) => {
        gone += Math.min(3, Math.hypot(s.x - last.x, s.z - last.z));
        last = s;
        if (gone - taken >= every) await snap(s);
      },
      missed = [];
    await each(last);
    for (let i = 2; i < line.length; i += 2) {
      const q = line[Math.min(i, line.length - 1)],
        r = await goto(q.x, q.z, { near: 1.3, max: 7, flow: true, each });
      if (r !== 'there') {
        const s = await see();
        missed.push({ to: [+q.x.toFixed(1), +q.z.toFixed(1)], stoodAt: [+s.x.toFixed(1), +s.z.toFixed(1)] });
      }
    }
    await stop();
    await wait(700);
    await snap(await see());
    const end = line.at(-1),
      s = await see();
    log.push({
      path: p.id + tag,
      walked: +gone.toFixed(1),
      pictures: shots.length,
      endedAt: [+s.x.toFixed(1), +s.z.toFixed(1)],
      shortOfTheEnd: +Math.hypot(s.x - end.x, s.z - end.z).toFixed(1),
      missed,
    });
    console.log(JSON.stringify(log.at(-1)));
    await sheet(
      browser,
      shots.map((q) => ({ ...q })),
      4,
      `captures/walk/${p.id}${tag}.png`,
      1900,
    );
  }
  bad.push(...errors);
  await browser.close();
}
await Promise.all(Array.from({ length: +opt('par', 2) }, walker));
writeFileSync(`captures/walk/walk${tag}.json`, JSON.stringify(log, null, 1));
console.log('console errors', bad.length, bad.slice(0, 3).join('\n'));
