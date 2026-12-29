import { gzipSync } from 'node:zlib'; import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path';
/** The models and the rock are most of the download. The loading picture in index.html asks for them before the script has arrived, and is told here which files there are and how large, so that it knows how far it is. The build also packs them itself: whether the host packs .glb and .bin files is out of our hands. src/core/loading.ts unpacks them. */
const models = () => {
  let conf; const packed = new Map(), pack = (f) => { if (!packed.has(f)) packed.set(f, gzipSync(readFileSync(resolve(conf.publicDir, 'assets', f)), { level: 9 })); return packed.get(f); };
  return { name: 'models', configResolved(c) { conf = c; },
    transformIndexHtml: { order: 'pre', handler(html) {
      const build = conf.command === 'build', dir = resolve(conf.publicDir, 'assets'),
        files = Object.fromEntries(readdirSync(dir).filter((f) => /\.(glb|bin)$/.test(f)).map((f) => (build ? [f + '.gz', pack(f).length] : [f, readFileSync(resolve(dir, f)).length])));
      if (!html.includes('/*FILES*/ {} /*END*/')) return html; /* gray.html has no loading picture */
      /* he himself, painted by the game (tools/loader.mjs), stands in the page: no second request before he is seen */
      const own = resolve(conf.root, 'src/ui/loading'), all = ['body', 'head', 'bite', 'fruit'],
        /* without them the page still opens, or the tool that paints them could not run */ there = existsSync(resolve(own, 'at.json')) && all.every((n) => existsSync(resolve(own, n + '.webp')));
      if (!there && build) throw new Error('src/ui/loading is not complete: node tools/loader.mjs');
      const pictures = there ? { at: JSON.parse(readFileSync(resolve(own, 'at.json'), 'utf8')), ...Object.fromEntries(all.map((n) => [n, 'data:image/webp;base64,' + readFileSync(resolve(own, n + '.webp')).toString('base64')])) } : {};
      return html.replace('/*FILES*/ {} /*END*/', JSON.stringify(files)).replace('/*PICTURES*/ {} /*END*/', JSON.stringify(pictures));
    } },
    closeBundle() { if (conf.command !== 'build') return; const dir = resolve(conf.root, conf.build.outDir, 'assets'); for (const f of readdirSync(dir)) if (/\.(glb|bin)$/.test(f)) writeFileSync(resolve(dir, f + '.gz'), pack(f)); } };
};
export default { plugins: [models()] };
