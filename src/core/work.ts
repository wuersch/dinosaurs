/** Long work in pieces: it hands over how far it is, 0..1, wherever it can be interrupted. */
export type Work<T> = Generator<number, T>;
/** Not a timer: those are slowed down to one a second in a tab nobody looks at. */
const breathe = () =>
  new Promise<void>((ok) => {
    const c = new MessageChannel();
    c.port1.onmessage = () => {
      c.port1.close();
      ok();
    };
    c.port2.postMessage(0);
  });
/** Does the work a slice at a time and lets the page draw in between. */
export async function inSlices<T>(w: Work<T>, at: (share: number) => void, slice = 40): Promise<T> {
  for (;;) {
    const t = performance.now();
    let r = w.next();
    while (!r.done && performance.now() - t < slice) r = w.next();
    if (r.done) return r.value;
    at(r.value);
    await breathe();
  }
}
/** The same in one go. */
export function atOnce<T>(w: Work<T>): T {
  let r = w.next();
  while (!r.done) r = w.next();
  return r.value;
}
/** A part of a larger work, as its share from a to b. */
export function* part<T>(w: Work<T>, a: number, b: number): Work<T> {
  let r = w.next();
  while (!r.done) {
    yield a + (b - a) * r.value;
    r = w.next();
  }
  return r.value;
}
