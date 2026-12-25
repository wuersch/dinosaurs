import { gzipSync } from 'node:zlib'; import { readdirSync, readFileSync, writeFileSync } from 'node:fs'; import { resolve } from 'node:path';
/** The models are most of the download. The page asks for them before the script has arrived, and the build packs them itself: whether the host packs .glb files is out of our hands. src/core/model.ts unpacks them. */
const models = () => {
  let conf; return { name: 'models', configResolved(c) { conf = c; },
    transformIndexHtml: () => readdirSync(resolve(conf.publicDir, 'assets')).filter((f) => f.endsWith('.glb')).map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'fetch', crossorigin: true, href: `/assets/${f}${conf.command === 'build' ? '.gz' : ''}` }, injectTo: 'head' })),
    closeBundle() { if (conf.command !== 'build') return; const dir = resolve(conf.root, conf.build.outDir, 'assets'); for (const f of readdirSync(dir)) if (f.endsWith('.glb')) writeFileSync(resolve(dir, f + '.gz'), gzipSync(readFileSync(resolve(dir, f)), { level: 9 })); } };
};
export default { plugins: [models()] };
