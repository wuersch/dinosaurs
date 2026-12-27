import * as THREE from 'three';
import { Spring, damp, clamp, lerp } from './core/rng';
import type { Hero } from './hero/hero';
import { openness } from './world/terrain';
import { seesHim } from './world/stone';
import { beside } from './world/face';
/** how far the picture can be turned */ const TURN = 0.65;
/** Composes like an illustrator: hero low in frame, room where he is heading, back and up when he scouts. */
export class Rig {
  readonly cam = new THREE.PerspectiveCamera(27, 16 / 9, 0.4, 120);
  readonly focus = new THREE.Vector3();
  yaw = 0;
  private yawT = 0;
  private lx = new Spring(0, 0.55, 1);
  private lz = new Spring(0, 0.55, 1);
  private fx = new Spring(0, 1.5, 1);
  private fz = new Spring(0, 1.5, 1);
  private zoom = new Spring(0, 0.8, 1);
  private y = 0;
  private side = 0;
  private wood = 0;
  /** how far it can be turned here to one side and to the other before it would be taken from within a rock */ private free = [TURN, TURN];
  /** beside the camp's rock face: how far to the open side it has to stand at least, so that no rock comes between it and him */ private least = -2;
  locked = false;
  /** metres further back, for places with a lot going on */ room = 0;
  private roomS = 0;
  /** degrees by which it looks up from its usual height, for a wall or a view */ tilt = 0;
  private tiltS = 0;
  /** degrees by which it then looks up past him, so that he stands low in the picture: for something high */ rise = 0;
  private riseS = 0;
  snap(h: Hero) {
    this.fx.x = h.pos.x;
    this.fz.x = h.pos.z;
    this.fx.v = this.fz.v = this.lx.v = this.lz.v = 0;
    this.lx.x = this.lz.x = 0;
    this.y = h.pos.y;
    this.side = 0;
    this.wood = 1 - openness(h.pos.x, h.pos.z);
    this.free = [TURN, TURN];
    this.least = -2;
    this.tiltS = this.tilt;
    this.riseS = this.rise;
    this.update(0.0001, h, 0, 0, true);
  }
  update(dt: number, h: Hero, turn: number, drag = 0, snapped = false) {
    if (this.locked) return;
    this.yawT = clamp(this.yawT + turn * dt * 1.1 + drag, -this.free[0]!, this.free[1]!);
    if (!turn && !drag && Math.hypot(h.vel.x, h.vel.z) > 0.5) this.yawT = damp(this.yawT, 0, 0.12, dt);
    this.yaw = damp(this.yaw, this.yawT, drag ? 14 : 5, dt);
    const lx = this.lx.step(h.vel.x * 0.48 + Math.sin(h.yaw) * 0.5, dt),
      lz = this.lz.step(h.vel.z * 0.42 + Math.cos(h.yaw) * 0.3, dt),
      up = Math.max(0, h.neckY),
      dn = Math.max(0, -h.neckY),
      sp = Math.hypot(h.vel.x, h.vel.z);
    const z = this.zoom.step(up * 3.6 - dn * 1.6 + sp * 0.45 - (h.gait === 'sneak' ? 1.2 : 0), dt);
    this.y = damp(this.y, h.pos.y, 3, dt);
    this.focus.set(this.fx.step(h.pos.x, dt) + lx, this.y + 1.95 + up * 1.15 - dn * 0.25, this.fz.step(h.pos.z, dt) + lz);
    // seen from behind the camera drifts to one side of him; between trees it comes closer and looks down over the leaves. Steering stays on this.yaw, so the drift never bends his path.
    const back = Math.sin(h.yaw - this.yaw);
    this.side = damp(this.side, h.away * (Math.abs(back) > 0.05 ? Math.sign(back) : Math.sign(this.side) || 1) * 0.34, 0.9, dt);
    this.wood = damp(this.wood, 1 - openness(h.pos.x, h.pos.z), 0.8, dt);
    const w = this.wood * (1 - up * 0.7);
    this.roomS = damp(this.roomS, this.room, 1.2, dt);
    this.tiltS = damp(this.tiltS, this.tilt, 1.1, dt);
    this.riseS = damp(this.riseS, this.rise, 1.1, dt);
    const d = 17 + z + this.roomS - 2.4 * w,
      p = (22 + up * 6 - dn * 1 + 5 * w + 2 * h.away - this.tiltS) * (Math.PI / 180);
    const from = (a: number) =>
      [this.focus.x + Math.sin(a) * Math.cos(p) * d, this.focus.y + Math.sin(p) * d, this.focus.z + Math.cos(a) * Math.cos(p) * d] as const;
    [-1, 1].forEach((s, i) => {
      let k = TURN;
      if (this.focus.x > 49 && this.focus.z < -79) {
        k = 0;
        while (k < TURN && seesHim(...from(s * (k + 0.05)), this.focus.x, this.focus.y, this.focus.z)) k += 0.05;
      }
      this.free[i] = damp(this.free[i]!, Math.min(k, TURN), k < this.free[i]! ? 7 : 1.5, dt);
    });
    /* the rock is always to the left of him. What is looked at is the line to his feet: over the first seven metres it is lower than the rim */ let least = -2;
    const { x, y, z: z0 } = h.pos;
    if (x > -11 && x < 14 && z0 < -26 && z0 > -90 && beside(x, z0) < 11) {
      const clear = (a: number) => {
        const c = from(a);
        for (const t of [0.1, 0.18, 0.26, 0.34, 0.42, 0.5])
          if (lerp(y, c[1], t) < y + 4.2 && beside(lerp(x, c[0], t), lerp(z0, c[2], t)) < Math.min(0.5 + t, beside(x, z0) - 0.15)) return false;
        return true;
      };
      least = 0.6;
      while (least > -1 && clear(least - 0.1)) least -= 0.1;
    }
    this.least = snapped ? least : damp(this.least, least, least > this.least ? 4 : 1.2, dt);
    this.free[0] = Math.min(this.free[0]!, Math.max(0, -this.least));
    const a = Math.max(this.least, this.yaw + this.side),
      /* elsewhere it may drift past that a little, as ever */ held = this.focus.x > 49 && this.focus.z < -79 ? clamp(a, -this.free[0]!, this.free[1]!) : a;
    this.cam.position.set(...from(held));
    this.cam.lookAt(this.focus);
    if (this.riseS > 0.01) this.cam.rotateX(this.riseS * (Math.PI / 180));
  }
}
