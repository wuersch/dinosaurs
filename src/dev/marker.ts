import * as THREE from 'three';
import type { Game } from '../main';
import { SMALL } from '../world/sow';
/** Dev only. M marks where he stands: the things round him get numbers, so that one can say which plant is meant, and the list goes to the clipboard and the console. Grass and the like come last; M again makes a new list, and the numbers go after a while. */
const NEAR = 6,
  MOST = 12,
  SHOWN = 20000;
export function installMarker(game: Game) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9;font:600 13px ui-monospace,monospace;color:#fff';
  document.body.append(box);
  const tag = (text: string) => {
      const d = document.createElement('div');
      d.textContent = text;
      d.style.cssText = 'position:absolute;background:#222c;padding:1px 6px;border-radius:9px;white-space:pre';
      box.append(d);
      return d;
    },
    v = new THREE.Vector3();
  let pins: { d: HTMLElement; x: number; y: number; z: number }[] = [],
    until = 0,
    count = 0;
  const follow = () => {
    if (performance.now() > until) {
      box.replaceChildren();
      pins = [];
      return;
    }
    for (const p of pins) {
      v.set(p.x, p.y, p.z).project(game.rig.cam);
      p.d.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * innerHeight}px) translate(-50%,-50%)`;
    }
    requestAnimationFrame(follow);
  };
  const mark = () => {
    const h = game.hero,
      r = (n: number) => +n.toFixed(1),
      near = game.world.items
        .map((i) => ({ i, d: Math.hypot(i.x - h.pos.x, i.z - h.pos.z) }))
        .filter((q) => q.d < NEAR)
        .sort((a, b) => +SMALL.includes(a.i.s) - +SMALL.includes(b.i.s) || a.d - b.d)
        .slice(0, MOST),
      text = [
        `mark ${++count}: ${r(h.pos.x)}, ${r(h.pos.z)}, looking ${r(h.yaw)}`,
        ...near.map(({ i, d }, n) => `  ${n + 1} ${i.s} ${i.x.toFixed(2)}, ${i.z.toFixed(2)} size ${i.k.toFixed(2)}, ${r(d)} m away`),
      ].join('\n');
    const idle = !pins.length;
    box.replaceChildren();
    pins = near.map(({ i }, n) => ({ d: tag(String(n + 1)), x: i.x, y: h.pos.y + 0.5, z: i.z }));
    const list = tag(text);
    list.style.cssText += ';left:12px;top:12px;padding:8px 10px;border-radius:6px';
    until = performance.now() + SHOWN;
    if (idle) requestAnimationFrame(follow);
    console.log(text);
    navigator.clipboard?.writeText(text).then(
      () => (list.textContent += '\ncopied'),
      () => (list.textContent += '\nnot copied, it is in the console'),
    );
    return text;
  };
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyM' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) mark();
  });
  return mark;
}
