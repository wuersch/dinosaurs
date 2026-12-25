import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
/** A model from public/assets. The build also stores each one packed (vite.config.js); the plain file is for development and for browsers that cannot unpack. */
export async function loadModel(name: string): Promise<GLTF> {
  const plain = `/assets/${name}.glb`,
    packs = import.meta.env.PROD && 'DecompressionStream' in window;
  let r = await fetch(packs ? plain + '.gz' : plain);
  if (!r.ok && packs) r = await fetch(plain);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  let data = await r.arrayBuffer();
  const head = new Uint8Array(data, 0, 2);
  if (head[0] === 0x1f && head[1] === 0x8b)
    /* some hosts have already unpacked it on the way */ data = await new Response(
      new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')),
    ).arrayBuffer();
  return new GLTFLoader().parseAsync(data, '/assets/');
}
