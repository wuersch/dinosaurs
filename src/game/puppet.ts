import * as THREE from 'three';
import { damp, clamp } from '../core/rng';
interface B {
  bone: THREE.Bone;
  rest: THREE.Matrix4;
  p0: THREE.Vector3;
  parent: string | null;
  d: THREE.Quaternion;
  p: THREE.Vector3;
  q: THREE.Quaternion;
  e: [number, number, number];
  s: [number, number, number];
}
type E3 = [number, number, number];
/** A rig posed by hand from code: every act is a set of joint angles (radians, model axes: x side, y up, z forward), eased towards. */
export class Puppet {
  readonly b: Record<string, B> = {};
  readonly root = new THREE.Matrix4();
  private order: string[] = [];
  private y = 0;
  private pitch = 0;
  private roll = 0;
  phase = 0;
  private clock: number;
  private last = '';
  private t = 0;
  private fk = new THREE.Matrix4();
  private sq = 1;
  constructor(
    bones: THREE.Bone[],
    rests: Map<string, THREE.Matrix4>,
    parents: Map<string, string | null>,
    readonly size: number,
    seed: number,
  ) {
    this.clock = seed * 3.1;
    for (const bone of bones) {
      const rest = rests.get(bone.name)!;
      this.b[bone.name] = {
        bone,
        rest,
        p0: new THREE.Vector3().setFromMatrixPosition(rest),
        parent: parents.get(bone.name) ?? null,
        d: new THREE.Quaternion(),
        p: new THREE.Vector3(),
        q: new THREE.Quaternion(),
        e: [0, 0, 0],
        s: [1, 1, 1],
      };
    }
    const add = (n: string) => {
      const b = this.b[n]!;
      if (this.order.includes(n)) return;
      if (b.parent && this.b[b.parent]) add(b.parent);
      this.order.push(n);
    };
    for (const n in this.b) add(n);
  }
  /** at: where it stands; pose: angles per joint; missing joints relax to zero */
  apply(
    dt: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    o: { y?: number; pitch?: number; roll?: number; squash?: number },
    pose: Record<string, E3>,
    scale: Record<string, E3>,
    rate = 12,
  ) {
    this.y = damp(this.y, o.y ?? 0, rate, dt);
    this.pitch = damp(this.pitch, o.pitch ?? 0, rate * 0.8, dt);
    this.roll = damp(this.roll, o.roll ?? 0, rate, dt);
    this.sq = damp(this.sq, o.squash ?? 1, rate, dt);
    const k = 1 - Math.exp(-rate * dt),
      e = new THREE.Euler();
    this.root.compose(
      new THREE.Vector3(x, y + this.y * this.size, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(this.pitch, yaw, this.roll, 'YXZ')),
      new THREE.Vector3(this.size / Math.sqrt(this.sq), this.size * this.sq, this.size / Math.sqrt(this.sq)),
    );
    const t = new THREE.Matrix4(),
      s = new THREE.Vector3();
    for (const n of this.order) {
      const b = this.b[n]!,
        w = pose[n] ?? [0, 0, 0],
        g = scale[n] ?? [1, 1, 1];
      for (let i = 0; i < 3; i++) {
        b.e[i]! += (w[i]! - b.e[i]!) * k;
        b.s[i]! += (g[i]! - b.s[i]!) * k;
      }
      b.d.setFromEuler(e.set(b.e[0], b.e[1], b.e[2], 'YXZ'));
      const p = b.parent ? this.b[b.parent]! : null;
      if (p) {
        b.p.copy(b.p0).sub(p.p0).applyQuaternion(p.q).add(p.p);
        b.q.copy(p.q).multiply(b.d);
      } else {
        b.p.copy(b.p0);
        b.q.copy(b.d);
      }
      t.compose(b.p, b.q, s.set(...b.s));
      this.fk.makeTranslation(-b.p0.x, -b.p0.y, -b.p0.z);
      b.bone.matrixWorld.multiplyMatrices(this.root, t).multiply(this.fk).multiply(b.rest);
    }
  }
  /** World transform at a joint, for things held or worn. */
  at(n: string, off: THREE.Matrix4, out: THREE.Matrix4) {
    const b = this.b[n]!;
    return out
      .compose(b.p, b.q, new THREE.Vector3(1, 1, 1))
      .premultiply(this.root)
      .multiply(off);
  }
  /** which foot came down in this picture: 0 left, 1 right, -1 none */ landed = -1;
  private timing(act: string, dt: number, speed: number, stride: number) {
    if (act !== this.last) {
      this.last = act;
      this.t = 0;
    }
    this.t += dt;
    this.clock += dt;
    this.phase += (speed / this.size / stride) * dt;
    return { t: this.t, c: this.clock, w: this.phase * Math.PI * 2 };
  }
  /** Cavemen: loud bodies. Every mood must read from the outline alone. */
  man(dt: number, x: number, y: number, z: number, yaw: number, act: string, speed: number, headYaw: number, sus: number) {
    const { t, c, w } = this.timing(act, dt, speed, act === 'run' || speed > 2.8 ? 1.7 : 1.05),
      S = Math.sin,
      P: Record<string, E3> = {},
      G: Record<string, E3> = {},
      o: { y?: number; pitch?: number; roll?: number; squash?: number } = {},
      both = (n: string, a: number, b = 0, cc = 0) => {
        P[n + '_L'] = [a, b, cc];
        P[n + '_R'] = [a, -b, -cc];
      };
    let rate = 13,
      brow = 0,
      frown = 0,
      mouth: E3 = [1, 0.35, 1],
      lids = 0,
      head: E3 = [0, headYaw, 0];
    const br = S(c * 2.1);
    P.chest = [0.02 * br, 0, 0];
    both('arm', 0.05, 0, 0.1 + 0.03 * br);
    both('fore', -0.18);
    if (speed > 0.12 && act !== 'dive') {
      const r = clamp((speed / this.size - 1.6) / 2.2),
        A = 0.62 + 0.5 * r,
        s = S(w);
      P.thigh_L = [-A * s - 0.12 * r, 0, 0];
      P.thigh_R = [A * s - 0.12 * r, 0, 0];
      P.shin_L = [Math.max(0, S(w + 1.9)) * (0.8 + 0.8 * r), 0, 0];
      P.shin_R = [Math.max(0, S(w + 1.9 + Math.PI)) * (0.8 + 0.8 * r), 0, 0];
      P.arm_L = [0.55 * s, 0, 0.14];
      P.arm_R = [-0.55 * s, 0, -0.14];
      P.hips = [0.05 + 0.1 * r, 0.1 * s, 0.05 * S(w)];
      P.chest = [0.05 + 0.12 * r, -0.2 * s, -0.05 * S(w)];
      o.y = 0.035 * (1 + r) * Math.abs(S(w + 0.4));
      o.roll = 0.05 * S(w) * (1 - r);
      rate = 20;
    }
    const heldUp = () => {
      P.arm_R = [-0.9, 0, -0.25];
      P.fore_R = [-1.1, 0, 0];
    };
    switch (act) {
      case 'drum': {
        const b = Math.max(0, S(c * 6.3)),
          d = Math.max(0, S(c * 6.3 + Math.PI));
        both('thigh', -1.5, 0.35);
        both('shin', 1.35);
        o.y = -0.2;
        P.arm_L = [-0.55 - 1.5 * b, 0, 0.1];
        P.arm_R = [-0.55 - 1.5 * d, 0, -0.1];
        both('fore', -0.75);
        P.chest = [0.18 + 0.1 * S(c * 12.6), 0.12 * S(c * 6.3), 0];
        head = [-0.15 + 0.16 * S(c * 12.6), headYaw, 0.12 * S(c * 3.15)];
        mouth = [1, 0.8 + 0.7 * S(c * 3.1), 0.8];
        lids = 0.6;
        rate = 26;
        break;
      }
      case 'stir':
        P.chest = [0.3, 0.18 * S(c * 2.4), 0];
        both('arm', -0.95 + 0.15 * S(c * 2.4));
        P.arm_R![1] = 0.25 * Math.cos(c * 2.4);
        both('fore', -0.55);
        head[0] = 0.25;
        break;
      case 'sweep': {
        const s = S(c * 3.2);
        P.chest = [0.24, 0.42 * s, 0];
        P.arm_L = [-0.95, 0.2 * s, -0.25];
        P.arm_R = [-0.7, 0.2 * s, 0.25];
        both('fore', -0.6);
        head = [0.3, headYaw - 0.2 * s, 0];
        break;
      }
      case 'sit':
      case 'sitwave':
      case 'eat':
        o.y = -0.3;
        both('thigh', -1.45, 0.3);
        both('shin', 0.5);
        both('arm', -0.35);
        both('fore', -0.7);
        if (act === 'sitwave') {
          P.arm_R = [-0.3, 0, -2.3 - 0.3 * S(c * 7)];
          P.fore_R = [0, 0, -0.35 * S(c * 7)];
          mouth = [1, 1, 1.1];
          brow = 0.02;
        } else {
          P.arm_R = [-0.8 - 0.4 * Math.max(0, S(c * 1.3)), 0, 0.2];
          P.fore_R = [-1.2 - 0.5 * Math.max(0, S(c * 1.3)), 0, 0];
          mouth = [1, 0.5 + 0.5 * Math.max(0, S(c * 9)), 1];
        }
        head[0] += 0.08 * S(c * 1.3);
        break;
      case 'pick':
        P.chest = [0.45, 0, 0];
        both('arm', -1.3 + 0.3 * S(c * 3));
        both('fore', -0.3);
        head[0] = 0.1;
        break;
      case 'nap':
      case 'sleep':
        o.pitch = -Math.PI / 2;
        o.y = 0.27;
        P.chest = [0, 0, 0];
        both('arm', 0.0, 0, 0.55);
        both('fore', -1.4);
        both('thigh', -0.1, 0, 0.16);
        P.thigh_R = [-0.7, 0, -0.2];
        P.shin_R = [1.2, 0, 0];
        o.squash = 1 + 0.04 * S(c * 1.4);
        mouth = [1, 0.6 + 0.7 * Math.max(0, S(c * 1.4)), 0.8];
        lids = 1;
        head = [-0.1, 0.35, 0];
        rate = 6;
        break;
      // his hand goes on without him
      case 'sleepdrum': {
        const b = Math.pow(Math.max(0, S(c * 2.6)), 3);
        o.pitch = -Math.PI / 2;
        o.y = 0.27;
        both('arm', 0, 0, 0.55);
        both('fore', -1.4);
        P.arm_L = [-1.5 * b, 0, 1.75];
        P.fore_L = [-0.9 * b, 0, 0];
        both('thigh', -0.1, 0, 0.16);
        P.thigh_R = [-0.7, 0, -0.2];
        P.shin_R = [1.2, 0, 0];
        o.squash = 1 + 0.04 * S(c * 1.4);
        mouth = [1, 0.6 + 0.7 * Math.max(0, S(c * 1.4)), 0.8];
        lids = 1;
        head = [-0.1, 0.35, 0];
        rate = 12;
        break;
      }
      case 'look':
      case 'stand':
        if (speed < 0.2) {
          P.arm_L = [0.1, 0, 0.55];
          P.fore_L = [-1.5, 0.6, 0];
          heldUp();
          P.chest = [0, headYaw * 0.35, 0];
        }
        break;
      case 'peer':
        P.chest = [0.26, headYaw * 0.3, 0];
        P.hips = [0.08, 0, 0];
        P.arm_L = [-1.7, 0, 0.75];
        P.fore_L = [-0.4, 0, -1.55];
        heldUp();
        head = [-0.22, headYaw, 0.22 * S(t * 1.6)];
        brow = 0.045 * S(t * 2.2) + 0.02;
        mouth = [1, 0.3, 0.6];
        break; // hand over his eyes, leaning in
      case 'stalk':
        P.chest = [0.34, headYaw * 0.3, 0];
        both('arm', -0.75);
        both('fore', -0.75);
        head[0] = -0.25;
        frown = 0.25;
        break;
      case 'poke':
        P.chest = [0.38 + 0.2 * S(t * 7), 0, 0];
        both('arm', -1.35 + 0.35 * S(t * 7));
        both('fore', -0.35 + 0.3 * S(t * 7));
        head[0] = -0.2;
        frown = 0.3;
        rate = 22;
        break;
      case 'scratch':
        P.arm_R = [-2.3, 0, -0.6];
        P.fore_R = [-0.9 + 0.22 * S(t * 13), 0, 0.9];
        P.arm_L = [0.1, 0, 0.5];
        P.fore_L = [-1.5, 0.6, 0];
        head = [0.12, 0.25, 0.28];
        brow = 0.03;
        mouth = [1, 0.2, 0.5];
        break;
      case 'alarm':
        o.y = Math.max(0, S(Math.min(1, t / 0.42) * Math.PI)) * 0.42;
        both('arm', -0.4, 0, 2.35 + 0.15 * S(t * 40));
        both('fore', 0, 0, 0.4);
        both('thigh', -0.35, 0, 0.35);
        both('shin', 0.5);
        mouth = [1.4, 2.6, 1.25];
        brow = 0.1;
        head[0] = -0.25;
        lids = -0.4;
        G.eyes = [1, 0.7, 0.7];
        rate = 26;
        break;
      case 'run':
        if (speed > 1.5) {
          P.arm_L = [-2.5 + 0.5 * S(w * 2), 0, 0.45];
          P.arm_R = [-2.4 - 0.5 * S(w * 2), 0, -0.4];
          both('fore', -0.5);
          mouth = [1.2, 1.9, 1.2];
          frown = 0.4;
          head[0] = -0.25;
        }
        break;
      case 'dive':
        o.pitch = 1.35;
        o.y = 0.34 + 0.35 * S(clamp(t / 0.5) * Math.PI);
        both('arm', -2.95, 0, 0.12);
        both('thigh', 0.25, 0, 0.12);
        both('shin', 0.35);
        head = [-1.0, 0, 0];
        mouth = [1.2, 2, 1.1];
        frown = 0.3;
        rate = 16;
        break;
      case 'down':
        o.pitch = 1.5;
        o.y = 0.24;
        both('arm', -2.7, 0, 0.5);
        both('thigh', 0.1, 0, 0.25);
        if (t > 0.9) {
          o.pitch = 0.6;
          o.y = 0;
          both('arm', -0.9);
        }
        head = [-0.5, 0.3 * S(t * 9), 0];
        lids = 0.7;
        rate = 14;
        break;
      case 'puff':
        P.chest = [0.85 + 0.09 * S(t * 7), 0, 0];
        P.hips = [0.15, 0, 0];
        both('arm', -0.95, 0, -0.05);
        both('fore', 0.1);
        both('thigh', -0.25, 0, 0.15);
        both('shin', 0.35);
        head = [-0.35 + 0.1 * S(t * 7), 0, 0];
        mouth = [1.1, 1.3 + 0.5 * S(t * 7), 0.9];
        lids = 0.5;
        brow = 0.03;
        break; // hands on his knees
      case 'shrug': {
        const k = S(clamp(t / 1.7) * Math.PI);
        both('arm', -0.35, 0, 0.25 + 0.45 * k);
        both('fore', -0.7, 0, 1.0 * k);
        P.chest = [-0.08 * k, 0, 0];
        head = [0.05, 0, 0.3 * k];
        brow = 0.05 * k;
        mouth = [1, 0.25, 1.1];
        break;
      }
      case 'hammer': {
        const q = (t / 0.7) % 1,
          up = q < 0.62;
        P.arm_R = [up ? -2.75 : -1.15, 0, -0.1];
        P.fore_R = [up ? -0.9 : -0.15, 0, 0];
        P.arm_L = [-1.2, 0, -0.2];
        P.fore_L = [-0.3, 0, 0];
        P.chest = [up ? -0.12 : 0.32, 0, 0];
        head[0] = up ? -0.1 : 0.1;
        frown = 0.4;
        mouth = [1, up ? 0.3 : 1.4, 0.9];
        rate = up ? 14 : 34;
        break;
      }
      case 'dust': {
        const k = S(t * 15);
        P.arm_L = [-0.95 + 0.14 * k, 0, -0.28];
        P.arm_R = [-0.95 - 0.14 * k, 0, 0.28];
        both('fore', -0.75);
        P.chest = [-0.08, 0, 0];
        head = [-0.12, 0, 0];
        lids = 0.5;
        mouth = [1, 0.25, 1.2];
        rate = 24;
        break;
      }
      case 'stomp': {
        const s = S(w);
        P.thigh_L = [-0.95 * Math.max(0, s), 0, 0.08];
        P.thigh_R = [-0.95 * Math.max(0, -s), 0, -0.08];
        P.shin_L = [0.9 * Math.max(0, s), 0, 0];
        P.shin_R = [0.9 * Math.max(0, -s), 0, 0];
        both('arm', 0.25, 0, 0.32);
        both('fore', -0.5);
        P.chest = [0.2, 0.12 * s, 0];
        o.y = 0.06 * Math.abs(s);
        head[0] = 0.1;
        frown = 0.45;
        rate = 26;
        break;
      }
      // nose over the loaf, hands behind her back, and up again, very pleased
      case 'sniff': {
        const k = 0.5 + 0.5 * S(t * 2.6);
        P.chest = [0.25 + 0.4 * k, 0, 0];
        both('arm', 0.75, 0, 0.2);
        both('fore', -0.5);
        head = [0.1 + 0.2 * k, 0, 0.14 * S(t * 1.3)];
        lids = 0.8;
        brow = 0.05;
        mouth = [1.1, 0.3 + 0.3 * (1 - k), 1.2];
        rate = 8;
        break;
      }
      case 'wave':
        P.arm_R = [-0.2, 0, -2.45 - 0.2 * S(t * 9)];
        P.fore_R = [0, 0, -0.45 * S(t * 9)];
        mouth = [1, 1.1, 1.2];
        brow = 0.04;
        head[2] = 0.12;
        break;
      // the fisherman: swings the net, lets it go, and pulls it in empty
      case 'wind':
        P.arm_R = [-2.6 + 0.3 * S(t * 9), 0, -0.35 * Math.cos(t * 9)];
        P.fore_R = [-0.3, 0, 0];
        P.arm_L = [-1.2, 0, 0.2];
        P.chest = [-0.12, 0.35 + 0.12 * S(t * 9), 0];
        frown = 0.4;
        mouth = [1.1, 0.5, 0.9];
        both('thigh', -0.15, 0, 0.18);
        rate = 24;
        break;
      case 'cast':
        P.arm_R = [-1.4, 0, -0.1];
        P.arm_L = [-1.3, 0, 0.1];
        both('fore', -0.05);
        P.chest = [0.45, -0.3, 0];
        P.hips = [0.1, 0, 0];
        mouth = [1.2, 1.9, 1.1];
        frown = 0.3;
        rate = 26;
        break;
      case 'tug': {
        const q = Math.max(0, S(t * 5.5));
        both('arm', -1.25 + 0.55 * q);
        both('fore', -0.2 - 0.9 * q);
        P.chest = [0.3 - 0.5 * q, 0, 0];
        both('thigh', -0.4, 0, 0.12);
        both('shin', 0.55);
        o.y = -0.08;
        frown = 0.35;
        mouth = [1, 0.4, 1.1];
        rate = 20;
        break;
      }
      /* no, and no again: his hands on his hips */ case 'scold':
        both('arm', 0.2, 0, 0.75);
        both('fore', -0.3, 0, -1.5);
        P.chest = [-0.05, 0, 0.03 * S(t * 5.2)];
        head = [0.06, 0.5 * S(t * 5.2) * clamp((t - 0.35) / 0.3), 0];
        /* the inner ends of the brows down */ frown = -0.65;
        mouth = [0.9, 0.25, 1];
        break;
      /* something in his right hand, before him */ case 'carry':
        P.arm_R = [-0.75, 0.35, -0.05];
        P.fore_R = [-0.95, 0.3, 0];
        mouth = [1.1, 1.2, 1.1];
        brow = 0.03;
        break;
      case 'play':
      case 'hop':
        o.y = 0.26 * Math.abs(S(t * 6));
        both('arm', -0.3, 0, act === 'hop' ? 2.5 + 0.2 * S(t * 12) : 1.0);
        mouth = [1, 1.6, 1.2];
        brow = 0.05;
        o.squash = 1 + 0.1 * S(t * 12);
        rate = 22;
        break;
    }
    if (sus > 0.12 && sus < 0.34) head[0] -= 0.1;
    P.head = head;
    G.mouth = mouth;
    both('brow', 0, 0, 0);
    P.brow_L = [0, 0, -frown + brow * 5];
    P.brow_R = [0, 0, frown - brow * 5];
    const lid = clamp(lids + (S(c * 0.7) > 0.985 ? 1 : 0));
    P.lids = [lid * 1.15 - 0.25, 0, 0];
    this.apply(dt, x, y, z, yaw, o, P, G, rate);
  }
  /** The croc mother: nearly nothing moves, and it is a great deal when it does. sing 0..1 opens her mouth as far as it goes. */
  croc(dt: number, x: number, y: number, z: number, yaw: number, act: string, sing: number, look: number, /** 0..1: her paw is out to the side */ push = 0) {
    const { t, c } = this.timing(act, dt, 0, 1),
      S = Math.sin,
      P: Record<string, E3> = {},
      G: Record<string, E3> = {},
      br = 0.5 + 0.5 * S(c * 1.5),
      joy = act === 'joy' ? Math.abs(S(t * 5)) : 0;
    /* the chin stays where it is, everything above it goes up */ P.head = [
      (act === 'sad' ? 0.03 * S(c * 0.7) : -0.04) - 0.52 * sing - 0.16 * joy,
      look * 0.16 - 0.34 * push,
      act === 'joy' ? 0.1 * S(t * 5) : 0,
    ];
    P.throat = [0.02 * br + 0.56 * sing + 0.2 * joy + 0.02 * sing * S(c * 40), 0, 0];
    P.arm_L = [-0.5 * joy, 0, 0.12 * joy];
    P.arm_R = [-0.5 * joy - 0.25 * push, -0.7 * push, -0.12 * joy];
    P.eyes_L = P.eyes_R = [0, look * 0.28, 0];
    const blink = S(c * 0.55) > 0.985 ? 1 : 0,
      lids = act === 'sad' ? 0.22 : act === 'joy' ? 0.8 : 0.42;
    P.lids = [Math.max(blink, lids, sing * 0.8) * 0.85, 0, 0];
    this.apply(
      dt,
      x,
      y,
      z,
      yaw,
      {
        squash: 1 + 0.018 * S(c * 1.5) + 0.04 * sing + 0.05 * joy,
        y: 0.06 * joy,
      },
      P,
      G,
      12,
    );
  }
  /** The heron. fold 1 = wings away, 0 = spread. */
  heron(dt: number, x: number, y: number, z: number, yaw: number, act: string, fold: number) {
    const { t, c } = this.timing(act, dt, 0, 1),
      S = Math.sin,
      P: Record<string, E3> = {},
      G: Record<string, E3> = {},
      fly = act === 'fly',
      w = fly ? 0.75 * S(c * 9) : 0;
    for (const [n, s] of [
      ['L', 1],
      ['R', -1],
    ] as const) {
      P['wing_' + n] = [0, s * 1.42 * fold, s * (w + 0.12) * (1 - fold)];
      G['wing_' + n] = [1 - 0.42 * fold, 1, 1 - 0.25 * fold];
      P['leg_' + n] = [fly ? 1.25 : 0, 0, 0];
      P['shin_' + n] = [fly ? 0.2 : 0, 0, 0];
    }
    if (act === 'stand' && c % 11 > 6) {
      P.leg_R = [-1.0, 0, 0];
      P.shin_R = [2.1, 0, 0];
    }
    const peck = act === 'stand' && c % 7 < 0.5 ? S((c % 7) * 6.28) : 0;
    P.neck = [fly ? 0.7 : 0.05 * S(c * 0.8) + 0.5 * Math.max(0, peck), 0, 0];
    P.head = [fly ? -0.6 : 0.12 * S(c * 0.8) - 0.1, act === 'stand' ? 0.7 * Math.round(S(c * 0.6) * 1.4) : 0, 0];
    void t;
    this.apply(dt, x, y, z, yaw, { pitch: fly ? 0.12 : 0 }, P, G, 14);
  }
  /** The island. up 0..1 = how far it has come out to see who is there; wink 1 = eyes shut. */
  turtle(dt: number, x: number, y: number, z: number, yaw: number, up: number, wink: number, look: number) {
    const { c } = this.timing('t', dt, 0, 1),
      S = Math.sin;
    this.apply(
      dt,
      x,
      y,
      z,
      yaw,
      { y: -1.5 * (1 - up) },
      {
        neck1: [0.25 * (1 - up) + 0.02 * S(c), look * 0.3, 0],
        neck2: [0.03 * S(c * 0.8), look * 0.4, 0],
        head: [0.1 + 0.04 * S(c * 0.7), look * 0.3, 0.05 * S(c * 0.5)],
        lids: [0.12 + 0.75 * wink, 0, 0],
      },
      {},
      7,
    );
  }
  /** Armour all round and frightened of the dark. fear 0..1 pulls the head in; asleep he snores with his whole back. */
  anky(dt: number, x: number, y: number, z: number, yaw: number, act: string, fear: number, look: number) {
    const { c, t } = this.timing(act, dt, 0, 1),
      S = Math.sin,
      sleep = act === 'sleep',
      go = act === 'shuffle',
      shiver = fear * 0.02 * S(c * 46),
      br = S(c * (sleep ? 1.1 : 2.3)),
      blink = !sleep && S(c * 0.7) > 0.98 ? 1 : 0;
    /* he sways from side to side, and at each turn he comes down */ this.landed = go && Math.floor((t * 6) / Math.PI) > Math.floor(((t - dt) * 6) / Math.PI) ? Math.floor((t * 6) / Math.PI) % 2 : -1;
    this.apply(
      dt,
      x + shiver,
      y,
      z,
      yaw,
      {
        y: go ? 0.24 * Math.abs(S(t * 6)) : 0,
        pitch: go ? 0.07 * S(t * 12) : 0,
        roll: go ? 0.13 * S(t * 6) : 0,
        squash: 1 + (sleep ? 0.045 : 0.012) * br - 0.12 * fear,
      },
      {
        head: [
          go ? -0.35 + 0.1 * S(t * 12) : sleep ? 0.34 : 0.06 + 0.3 * fear + 0.04 * S(c * 1.1),
          sleep ? 0.1 : look * 0.42 * (1 - fear),
          sleep ? 0.12 : 0.03 * S(c * 0.9),
        ],
        eyes_L: [0, sleep ? 0 : 0.22 * S(c * 1.9) + look * 0.2, 0],
        eyes_R: [0, sleep ? 0 : 0.22 * S(c * 1.9) + look * 0.2, 0],
        lids: [sleep || go ? 0.95 : Math.max(blink, 0.75 * fear, 0.3 + 0.2 * S(c * 0.35)) * 0.95 - 0.12, 0, 0],
        paw_L: [go ? 0.45 * S(t * 6) : -0.12 * fear, 0, 0],
        paw_R: [go ? -0.45 * S(t * 6) : -0.12 * fear, 0, 0],
        tail: [0, -0.1 * fear, 0],
      },
      { eyes_L: [1, 1 - 0.35 * fear, 1 - 0.35 * fear], eyes_R: [1, 1 - 0.35 * fear, 1 - 0.35 * fear] },
      fear > 0.2 ? 16 : 8,
    );
  }
  /** The kitten: all of it takes part in everything. */
  cat(dt: number, x: number, y: number, z: number, yaw: number, act: string, speed: number, look: number) {
    const { t, c, w } = this.timing(act, dt, speed, 0.62),
      S = Math.sin,
      P: Record<string, E3> = {},
      o: { y?: number; pitch?: number; roll?: number; squash?: number } = {};
    P.tail1 = [0.25 * S(c * 2.1), 0.4 * S(c * 1.6), 0];
    P.tail2 = [0.3 * S(c * 2.1 + 1), 0.4 * S(c * 1.6 + 1), 0];
    P.head = [0.04 * S(c * 1.5), look * 0.7, 0.08 * S(c * 0.8)];
    P.ear_L = [0, 0, S(c * 1.3) > 0.93 ? 0.5 : 0];
    P.ear_R = [0, 0, S(c * 1.1 + 2) > 0.93 ? -0.5 : 0];
    P.lids = [S(c * 0.8) > 0.97 ? 0.9 : 0, 0, 0];
    let rate = 14;
    const legs = (a: number, b: number) => {
      P.fore_L = [a, 0, 0];
      P.fore_R = [a, 0, 0];
      P.hind_L = [b, 0, 0];
      P.hind_R = [b, 0, 0];
    };
    if (act === 'run') {
      const s = S(w * 1.0);
      P.fore_L = [-0.9 * s, 0, 0];
      P.fore_R = [-0.9 * S(w + 0.5), 0, 0];
      P.hind_L = [0.9 * s, 0, 0];
      P.hind_R = [0.9 * S(w + 0.5), 0, 0];
      o.pitch = 0.12 * S(w + 0.8);
      o.y = 0.07 * Math.abs(s);
      P.head = [-0.1 * S(w + 0.8), 0, 0];
      rate = 26;
    } else if (act === 'crouch') {
      legs(-0.5, 0.55);
      o.y = -0.12;
      o.pitch = 0.14;
      o.roll = 0.09 * S(t * 22);
      P.head = [-0.2, 0, 0];
      P.tail1 = [0.2, 0.8 * S(t * 16), 0];
      rate = 20;
    } else if (act === 'leap') {
      legs(-1.7, 1.0);
      P.fore_L = [-1.7 + 0.5 * S(t * 24), 0, 0.2];
      P.fore_R = [-1.7 - 0.5 * S(t * 24), 0, -0.2];
      o.pitch = -0.95;
      P.head = [-0.35, 0, 0];
      P.ear_L = [-0.4, 0, 0];
      P.ear_R = [-0.4, 0, 0];
      rate = 24;
    } else if (act === 'sit') {
      o.pitch = -0.5;
      o.y = -0.09;
      legs(0.5, -0.95);
      P.head = [0.42 + 0.04 * S(c * 1.5), look * 0.7, 0.1 * S(c * 0.8)];
    } else if (act === 'nap') {
      o.y = -0.2;
      legs(-1.3, 1.3);
      o.squash = 1 + 0.035 * S(c * 1.7);
      P.head = [0.25, 0.4, 0.2];
      P.lids = [0.92, 0, 0];
      P.tail1 = [0.9, 0.9, 0];
      P.tail2 = [0, 0.9, 0];
      rate = 6;
    }
    this.apply(dt, x, y, z, yaw, o, P, {}, rate);
  }
  /** The friend: bounces, leads with his head, never stands still for long. */
  pal(dt: number, x: number, y: number, z: number, yaw: number, act: string, speed: number, look: number) {
    const was = this.phase % 1,
      { t, c, w } = this.timing(act, dt, speed, 1.15),
      S = Math.sin,
      P: Record<string, E3> = {},
      G: Record<string, E3> = {},
      o: { y?: number; pitch?: number; roll?: number; squash?: number } = {};
    let rate = 15,
      neck: E3 = [0, look * 0.4, 0],
      head: E3 = [0.05 * S(c * 3), look * 0.6, 0.12 * S(c * 1.3)],
      jaw = 0.1,
      lids = 0;
    const both = (n: string, a: number, cc = 0) => {
      P[n + '_L'] = [a, 0, cc];
      P[n + '_R'] = [a, 0, -cc];
    };
    /* a foot is flat on the ground again a little after the top of its swing */ const past = (at: number) => (this.phase % 1 >= at && was < at) || (this.phase % 1 < was && (was < at || this.phase % 1 >= at));
    this.landed = speed <= 0.12 || act === 'tumble' || act === 'hop' ? -1 : past(0.31) ? 0 : past(0.81) ? 1 : -1;
    both('arm', 0.2 * S(c * 4));
    P.tail1 = [0, 0.18 * S(c * 3.4), 0];
    P.tail2 = [0, 0.24 * S(c * 3.4 - 0.7), 0];
    P.tail3 = [0, 0.3 * S(c * 3.4 - 1.4), 0];
    P.hips = [0.02 * S(c * 2.4), 0, 0];
    if (speed > 0.12) {
      const r = clamp(speed / 5),
        A = 0.55 + 0.45 * r,
        s = S(w);
      P.thigh_L = [-A * s, 0, 0];
      P.thigh_R = [A * s, 0, 0];
      P.shin_L = [0.35 * Math.max(0, S(w + 1.7)) * 2, 0, 0];
      P.shin_R = [0.35 * Math.max(0, -S(w + 1.7)) * 2, 0, 0];
      P.foot_L = [0.5 * Math.max(0, S(w + 1.2)), 0, 0];
      P.foot_R = [0.5 * Math.max(0, -S(w + 1.2)), 0, 0];
      o.y = (0.04 + 0.1 * r) * Math.abs(S(w));
      o.roll = 0.09 * S(w);
      P.hips = [0.1 * r, 0.08 * s, 0];
      neck[0] = -0.06 + 0.1 * S(w * 2);
      jaw = 0.12 + 0.25 * r;
      rate = 22;
    }
    switch (act) {
      case 'hop':
      case 'point': {
        const j = Math.abs(S(t * 5.2));
        o.y = 0.34 * j * (act === 'hop' ? 1 : 0.4);
        o.squash = 1 + 0.16 * (j - 0.4);
        both('thigh', -0.3 * j);
        both('shin', 0.5 * j);
        both('arm', -0.9 + 0.7 * S(t * 21));
        jaw = 0.38;
        head[0] = act === 'point' ? 0.1 : -0.15;
        break;
      }
      case 'tumble':
        o.roll = 1.45;
        o.y = -0.28;
        both('thigh', -0.4 + 0.5 * S(t * 14));
        P.thigh_R = [-0.4 - 0.5 * S(t * 14), 0, 0];
        both('arm', 0.7 * S(t * 12));
        jaw = 0.4;
        break;
      case 'beg':
        P.hips = [-0.22, 0, 0];
        head = [-0.1, look, 0.35 * S(t * 2)];
        both('arm', -0.9 + 0.2 * S(t * 9));
        jaw = 0.06;
        break;
      case 'tiptoe':
        o.y = 0.1 + 0.05 * S(w * 2);
        P.hips = [0.24, 0, 0];
        neck = [-0.3, 0, 0];
        both('arm', -1.1);
        both('foot', 0.5);
        lids = 0.15;
        break; // the most visible sneaking anyone ever did
      case 'peek':
        o.y = -0.12;
        P.hips = [0.35, 0, 0];
        neck[0] = 0.12;
        head = [-0.35, 0.7 * S(c * 1.4), 0];
        both('thigh', -0.6);
        both('shin', 0.9);
        break;
      case 'spin':
        o.y = 0.2 * Math.abs(S(t * 8));
        both('arm', -1.4);
        jaw = 0.45;
        break;
      case 'bow':
        P.hips = [0.5, 0, 0];
        neck[0] = 0.5;
        head[0] = 0.5;
        jaw = 0;
        break;
      case 'ram':
        P.hips = [0.3, 0, 0];
        neck = [0.55, 0, 0];
        head = [0.75, 0, 0];
        both('arm', 0.9);
        jaw = 0;
        lids = 0.6;
        rate = 26;
        break;
      case 'dizzy':
        o.y = -0.22;
        P.hips = [-0.35, 0, 0.12 * S(t * 5)];
        both('thigh', -1.2, 0.3);
        both('shin', 0.8);
        head = [0.3 * S(t * 5), 0.3 * Math.cos(t * 5), 0.35 * S(t * 5)];
        jaw = 0.3;
        lids = 0.5;
        break;
      case 'yawn':
        head[0] = -0.3 * Math.max(0, S(t * 0.8));
        jaw = 0.6 * Math.max(0, S(t * 0.8));
        lids = 0.7;
        break;
      case 'doze':
        o.y = -0.42;
        both('thigh', -1.3, 0.25);
        both('shin', 1.6);
        neck[0] = 0.5;
        head[0] = 0.4 + 0.05 * S(c * 1.6);
        lids = 1;
        jaw = 0;
        o.squash = 1 + 0.03 * S(c * 1.6);
        rate = 5;
        break;
    }
    P.neck = neck;
    P.head = head;
    P.jaw = [jaw, 0, 0];
    const lid = clamp(lids + (S(c * 0.9) > 0.98 ? 1 : 0));
    P.lids = [lid * 1.2 - 0.35, 0, 0];
    this.apply(dt, x, y, z, yaw, o, P, G, rate);
  }
}
