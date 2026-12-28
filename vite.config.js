import { gzipSync } from 'node:zlib'; import { readdirSync, readFileSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path';
/** The models are most of the download. The loading picture in index.html asks for them before the script has arrived, and is told here which files there are and how large, so that it knows how far it is. The build also packs the models itself: whether the host packs .glb files is out of our hands. src/core/model.ts unpacks them. */
const models = () => {
  let conf; const packed = new Map(), pack = (f) => { if (!packed.has(f)) packed.set(f, gzipSync(readFileSync(resolve(conf.publicDir, 'assets', f)), { level: 9 })); return packed.get(f); };
  return { name: 'models', configResolved(c) { conf = c; },
    transformIndexHtml: { order: 'pre', handler(html) {
      const build = conf.command === 'build', dir = resolve(conf.publicDir, 'assets'),
        files = Object.fromEntries(readdirSync(dir).filter((f) => /\.(glb|bin)$/.test(f)).map((f) => (build && f.endsWith('.glb') ? [f + '.gz', pack(f).length] : [f, readFileSync(resolve(dir, f)).length])));
      if (!html.includes('/*FILES*/ {} /*END*/')) return html; /* gray.html has no loading picture */
      return html.replace('/*FILES*/ {} /*END*/', JSON.stringify(files));
    } },
    closeBundle() { if (conf.command !== 'build') return; const dir = resolve(conf.root, conf.build.outDir, 'assets'); for (const f of readdirSync(dir)) if (f.endsWith('.glb')) writeFileSync(resolve(dir, f + '.gz'), pack(f)); } };
};
export default { plugins: [models()] };
