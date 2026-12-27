import * as THREE from 'three';
import { clamp, lerp } from '../core/rng';
import type { Obstacle } from '../hero/hero';
import { CREST, GATES, MOUNTAIN, WARM_ROCKS } from './lines';
import { type P2 } from './ground';
import { heightAt } from './terrain';
import { FORMS, type Form } from './ridge';
import { rockMaterial, rockShade } from '../render/materials';
/** The mountain over the hall and the tunnel: the rock itself, made ahead by rock.ts, and the bodies that stop him. Where they are is in lines.ts. */
const STEP = 0.42;
interface Foot extends P2 {
  /** metres along the line */ s: number;
  /** towards the inside */ nx: number;
  nz: number;
  /** how much room there is before the crest */ room: number;
  /** where the rock begins, below the ground on both sides */ y: number;
}
const onCrest = (p: P2): P2 => {
  const [a, b] = CREST,
    t = clamp((p.x - a.x) / (b.x - a.x));
  return { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) };
};
/** a point every STEP metres round the mountain. Inside is towards the crest */
const feet = (): Foot[] => {
  const c = new THREE.CatmullRomCurve3(
    MOUNTAIN.map((p) => new THREE.Vector3(p.x, 0, p.z)),
    true,
    'centripetal',
  );
  c.arcLengthDivisions = 1200;
  const L = c.getLength(),
    n = Math.round(L / STEP);
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = c.getPointAt(i / n),
      q = onCrest(p),
      room = Math.hypot(q.x - p.x, q.z - p.z),
      nx = (q.x - p.x) / room,
      nz = (q.z - p.z) / room,
      y = Math.min(heightAt(p.x, p.z), heightAt(p.x - nx * 1.4, p.z - nz * 1.4)) - 0.5;
    return { x: p.x, z: p.z, s: (i / n) * L, nx, nz, room, y };
  });
};
const gap = (p: P2, g: (typeof GATES)[number]) => Math.hypot(p.x - g.x, p.z - g.z) / g.w;
/* ------------------------------------------------ the beds, made ahead by rock.ts: node tools/rock.mjs */
/** the tarn, and the water from the cleft down to just above the river. Each: height, z, half its width */
export interface Fall {
  tarn: [number, number, number][];
  fall: [number, number, number][];
}
interface Head {
  /** from corner, how many; from index, how many */ parts: [number, number, number, number][];
  corners: number;
  indices: number;
  low: [number, number, number];
  size: number;
  water: Fall;
}
interface Made {
  head: Head;
  data: ArrayBuffer;
  at: number;
}
let mountain: Made, warm: Made, ridge: Made;
/** ?ridge=ledges, slabs or blocks: which of the three is shown, until one is chosen */
export const RIDGE_FORM: Form = FORMS.find((f) => f === new URLSearchParams(location.search).get('ridge')) ?? 'ledges';
const load = async (name: string): Promise<Made> => {
  const r = await fetch(`/assets/${name}.bin`);
  if (!r.ok) throw new Error(`${name}.bin ${r.status}`);
  const data = await r.arrayBuffer(),
    n = new Uint32Array(data, 0, 1)[0]!;
  return { data, head: JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, n))), at: 4 + n };
};
export async function loadMountain() {
  [mountain, warm, ridge] = await Promise.all([load('rock'), load('warm'), load(`ridge_${RIDGE_FORM}`)]);
}
type Add = (g: THREE.BufferGeometry, m: THREE.Material) => THREE.Mesh;
/** Cut into parts from west to east, so that only what is in the picture is drawn. Each has its paint and its ink line. */
function build({ head, data, at }: Made, add: Add, lifts: boolean, dark?: THREE.Scene, blend = false) {
  const N = head.corners,
    pos = new Uint16Array(data, at, N * 4),
    nor = new Int8Array(data, at + N * 8, N * 4),
    inf = new Uint16Array(data, at + N * 12, N * 4),
    idx = new Uint16Array(data, at + N * 20, head.indices),
    uniforms = { uLow: { value: new THREE.Vector3(...head.low) }, uSize: { value: head.size } },
    paint = [rockMaterial(0, uniforms, lifts, blend), rockMaterial(1, uniforms, lifts, blend)],
    shade = dark && rockShade(uniforms);
  for (const [v, n, i, m] of head.parts) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(v * 4, (v + n) * 4), 4, true));
    g.setAttribute('normal', new THREE.BufferAttribute(nor.subarray(v * 4, (v + n) * 4), 4, true));
    g.setAttribute('aRock', new THREE.BufferAttribute(inf.subarray(v * 4, (v + n) * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(idx.subarray(i, i + m), 1));
    const b = new THREE.Box3();
    for (let k = v; k < v + n; k++)
      b.expandByPoint(new THREE.Vector3(pos[k * 4]!, pos[k * 4 + 1]!, pos[k * 4 + 2]!).multiplyScalar(head.size / 65535));
    b.translate(new THREE.Vector3(...head.low)).expandByScalar(0.3);
    g.boundingBox = b;
    g.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
    for (const p of paint) add(g, p).frustumCulled = true;
    if (dark && shade) dark.add(new THREE.Mesh(g, shade));
  }
}
/** dark: what throws a shadow. The mountain throws none yet, the rock of the warm ground does. */
export const buildMountain = (add: Add, dark: THREE.Scene) => {
  build(mountain, add, true);
  build(warm, add, false, dark);
  build(ridge, add, false, dark, true);
};
export const theFall = () => mountain.head.water;
/** Bodies along the foot: with these alone nobody gets in or out but by its two holes. */
export const rocks = (): Obstacle[] => {
  const o: Obstacle[] = [];
  let last = -9;
  for (const p of feet()) {
    if (p.s - last < 1.15 || Math.min(...GATES.map((q) => (gap(p, q) - 1) * q.w)) < 0.15) continue;
    last = p.s;
    o.push({ x: p.x + p.nx * 0.35, z: p.z + p.nz * 0.35, r: 0.95, big: true, push: false });
  }
  /* and those round the warm ground, a row of them along each */ for (const [x, z, a, b, w, top] of WARM_ROCKS) {
    const n = Math.max(1, Math.round((2 * (a - b)) / b) + 1);
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? (i / (n - 1) - 0.5) * 2 * (a - b) : 0;
      /* under a high one he stops before his head is in it */ o.push({ x: x + u * Math.cos(w), z: z + u * Math.sin(w), r: b + (top > 2 ? 0.7 : 0), big: true, push: false });
    }
  }
  return o;
};
