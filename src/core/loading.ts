/** The loading picture in index.html. It is there before this code is, fetches the files itself and draws how far everything is. */
interface Loading {
  /** the browser can run the game */ ok: boolean;
  files: Record<string, Promise<ArrayBuffer>>;
  /** how far the world is built, 0..1 */ built(share: number): void;
  /** the first picture is there. now: without waiting for him to eat */ done(now: boolean): void;
  /** in one plain sentence; also later, over the game */ fail(why: string): void;
}
export const loading = (window as unknown as { loading?: Loading }).loading;
/** A file from public/assets: the loading picture has it already, or it is fetched now (the tools open pages of their own). */
export async function asset(name: string): Promise<ArrayBuffer> {
  const there = loading?.files[name];
  if (there) return there;
  const r = await fetch(`/assets/${name}`);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return r.arrayBuffer();
}
/** The same for models and rock, which the build also stores packed (vite.config.js); the plain file is for development, for browsers that cannot unpack, and when the packed one does not arrive. */
export async function packed(name: string): Promise<ArrayBuffer> {
  const packs = import.meta.env.PROD && 'DecompressionStream' in window,
    data = packs ? await asset(name + '.gz').catch(() => asset(name)) : await asset(name),
    head = new Uint8Array(data, 0, 2);
  /* some hosts have already unpacked it on the way */ if (head[0] !== 0x1f || head[1] !== 0x8b) return data;
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
