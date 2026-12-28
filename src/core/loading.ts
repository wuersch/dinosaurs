/** The loading picture in index.html. It is there before this code is, fetches the files itself and draws how far everything is. */
interface Loading {
  /** the browser can run the game */ ok: boolean;
  files: Record<string, Promise<ArrayBuffer>>;
  /** how far the world is built, 0..1 */ built(share: number): void;
  /** the first picture is there. now: without waiting for him to eat */ done(now: boolean): void;
  /** in one plain sentence */ fail(why: string): void;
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
