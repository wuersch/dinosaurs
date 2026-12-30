/* Part of the sound tools: records what a page really sends to the loudspeaker. */
import { RATE } from './soundlib.mjs';
export const tap = (page) =>
  page.addInitScript(() => {
    const join = AudioNode.prototype.connect,
      code = `registerProcessor('tap', class extends AudioWorkletProcessor { process([i]) { if (i[0]) this.port.postMessage([i[0].slice(), (i[1] ?? i[0]).slice()]); return true; } })`;
    window.taken = [];
    AudioNode.prototype.connect = function (to, ...a) {
      if (to instanceof AudioDestinationNode)
        this.context.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))).then(() => {
          const n = new AudioWorkletNode(this.context, 'tap', { numberOfOutputs: 0 });
          n.port.onmessage = (e) => window.rec && window.taken.push(e.data);
          join.call(this, n);
        });
      return join.call(this, to, ...a);
    };
  });
export const start = (page) => page.evaluate(() => ((window.taken = []), (window.rec = true)));
/** left and right, brought to the rate of the sounds */
export async function stop(page) {
  const [rate, l, r] = await page.evaluate(async () => {
    window.rec = false;
    const n = window.taken.length * 128,
      out = [new Float32Array(n), new Float32Array(n)];
    window.taken.forEach((b, i) => b.forEach((c, k) => out[k].set(c, i * 128)));
    const text = (f) =>
      new Promise((ok) => {
        const q = new FileReader();
        q.onload = () => ok(q.result.slice(q.result.indexOf(',') + 1));
        q.readAsDataURL(new Blob([f]));
      });
    const s = (window.listen?.sound ?? dbg.game.sound).ctx.sampleRate;
    return [s, await text(out[0]), await text(out[1])];
  });
  return [l, r].map((t) => {
    const b = Buffer.from(t, 'base64'),
      x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    return Float32Array.from({ length: Math.floor((x.length * RATE) / rate) }, (_, i) => {
      const p = (i * rate) / RATE,
        a = Math.floor(p);
      return x[a] + ((x[a + 1] ?? x[a]) - x[a]) * (p - a);
    });
  });
}
