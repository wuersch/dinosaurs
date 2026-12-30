import { render, type Name } from './sounds';
/** The sounds are worked out beside the game, so that no picture ever waits for one. */
export interface Order {
  name: Name;
  seed: number;
  who: number;
}
const me = self as unknown as { onmessage: (e: MessageEvent<Order>) => void; postMessage(m: Order & { x: Float32Array }, t: Transferable[]): void };
me.onmessage = ({ data }) => {
  const x = render(data.name, data.seed, data.who).slice();
  me.postMessage({ ...data, x }, [x.buffer]);
};
