import * as THREE from 'three';
import { Spring, clamp, damp, lerp, smooth, wrapAngle, Rng } from '../core/rng';
import type { Bus } from '../core/events';
import type { Intent } from '../core/input';
import { GAITS, type Gait, type GaitName } from './gaits';
import { runPose, swing, HIND, FORE, type Pose } from './run';
import { pageEnd } from '../world/outer';
import { depthAt, heightAt, pondDist, walkEdge, edgeOut } from '../world/terrain';
import { PLAIN } from '../world/high';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Where the page ends he stops, looks out and turns his head back (user, 2026-12-28). Seconds: looks out until, has turned back at, is done at */
const LOOK = { out: 1.5, back: 2.0, done: 3.3 };
const LEGS = ['FL', 'FR', 'HL', 'HR'] as const;
const NECK = ['neck1', 'neck2', 'neck3', 'neck4', 'neck5', 'neck6', 'head'] as const;
const TAIL = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'] as const;
const deg = Math.PI / 180;
/** Elevation of every neck segment, degrees above the horizon. Rest comes from the drawing. */
const POSE_REST = [64, 74, 78, 72, 58, 41, -13],
  POSE_UP = [82, 90, 93, 91, 86, 66, -6],
  POSE_DOWN = [6, -26, -47, -50, -36, -14, -22];
/** On his back in warm water, leaning on the rim, his head up: laid back on the rim he looked dead (user, 2026-12-28). Degrees by which each part is turned back from standing, all round the same axis, so that he can lean into it and come up again the same way. The neck and the head: which way they point, 0 = ahead, 90 = up, 180 = behind him */
export const BATHE = {
  /** seconds to lie down and to get up */ down: 3.0,
  up: 2.4,
  body: 135,
  /** the belly turns a little to whoever looks at the page, and the face more */ roll: 0.32,
  face: 0.32,
  /** how deep his pelvis lies under the water, m */ deep: 0.29,
  neck: [150, 135, 116, 100, 86, 66],
  head: 12,
  tail: [165, 185, 215, 240, 250],
  /** thigh, shin, foot; and how far apart */ hind: [118, 122, 118],
  fore: [128, 112, 104],
};
interface Bone {
  bone: THREE.Bone;
  rest: THREE.Matrix4;
  p0: THREE.Vector3;
  p: THREE.Vector3;
  q: THREE.Quaternion;
  s: number;
}
interface Foot {
  home: THREE.Vector3;
  pos: THREE.Vector3;
  from: THREE.Vector3;
  yaw: number;
  fromYaw: number;
  swing: boolean;
  t: number;
  lift: number;
  press: Spring;
  hop: number;
}

/** big: he stops at it when he walks into its middle. push: he leans on it and it gives way. */
export interface Obstacle {
  x: number;
  z: number;
  r: number;
  big: boolean;
  push: boolean;
  tall?: boolean;
  /** height that blocks a view; 0 or missing = nothing to hide behind */ h?: number;
  /** in his way only: people pass */ his?: boolean;
  /** cave number, so its owner may walk in */ cave?: number;
  /** somebody who sits there: everybody goes round him, only he is not in his own way */ who?: object;
}
const REPLANT = 0.66,
  REACH = 1.1; // how far a planted foot may trail its hip, and how far a leg may stretch
const BODY = 0.88;
/** how near the middle of a large thing he must be heading for it to stop him, as a share of its width with his; anywhere further out he walks round it */
const HEAD_ON = 0.25;
/** Poses the skeleton in model space every frame: planted feet with IK, spring-chain neck and tail. */
/** uphill */ const TIRES = !PLAIN;
export class Hero {
  /** 0 on the flat, 1 on the steepest way */ private climb = 0;
  readonly root = new THREE.Group();
  readonly pos = V(0, 0, 0);
  readonly vel = V();
  yaw = 0;
  yawRate = 0;
  gait: GaitName = 'idle';
  phase = 0;
  private g: Gait = { ...GAITS.idle, off: [...GAITS.idle.off] };
  private b: Record<string, Bone> = {};
  private feet: Foot[] = [];
  private fk = new THREE.Matrix4();
  private bodyY = new Spring(0, 2.6, 0.42);
  private pitch = new Spring(0, 1.9, 0.5);
  private roll = new Spring(0, 1.8, 0.45);
  private lean = new Spring(0, 1.6, 0.6);
  private nE = NECK.map((_, i) => new Spring(POSE_REST[i], 3.4 - i * 0.24, 0.62));
  private nY = NECK.map((_, i) => new Spring(0, 3.0 - i * 0.2, 0.6));
  private nS = new Spring(1, 2.2, 0.55);
  private tY = TAIL.map((_, i) => new Spring(0, 1.9 - i * 0.2, 0.32));
  private tE = TAIL.map((_, i) => new Spring(0, 2.1 - i * 0.2, 0.35));
  /** what the neck was asked to do, -1..1, and where the head ended up (world) */
  neckY = 0;
  neckX = 0;
  private flip = 1;
  readonly headPos = V();
  /** where the viewer is */ readonly eyeTo = V(0, 6, 20);
  /** spheres (xyz + radius, world) that push foliage aside */
  readonly spheres: THREE.Vector4[] = Array.from({ length: 12 }, () => new THREE.Vector4(0, -99, 0, 0));
  private time = 0;
  private blink = 2;
  private blinkT = 9;
  private sigh = 6;
  private sighT = 3;
  private clear = 0;
  private sF = 0;
  private rF = 0;
  private sH = 0;
  private rH = 0;
  private lookV = 0;
  private nod = new Spring(0, 0.8, 0.9);
  private look = new Spring(0, 0.7, 0.9);
  private lookAt = 0;
  private lookNext = 3;
  private flick = 4;
  obstacles: Obstacle[] = [];
  blocked = 0;
  footSlide = 0;
  /** forward speed he really has, its smoothed size, and how deep he is in bushes he has to push over */
  private fwd = 0;
  pace = 0;
  /** 1 = the water has closed over his back */ sunk = 0;
  private wade = 0;
  halted = false;
  private haltAt = 0;
  private side = 1;
  private sideT = 0;
  private markT = 0;
  private runK = 0;
  private headE = -13;
  away = 0;
  private glance = 0;
  /** looking out over the end of the page: seconds since it began, -1 = not */ private peerT = -1;
  private peerFrom = 0;
  /** once each time he comes there */ private peerArmed = true;
  private peerK = 0;
  private peerYaw = 0;
  private peerSide = 1;
  private awayS = 1;
  private breath = 0;
  private ranFor = 0;
  private puff = 0;
  private stride = 0;
  private heave = 1;
  private rp = {} as Pose;
  private rn = {} as Pose;
  private mark = V();
  /** set by the game: load and mood change his speed; lie 1 = down on the ground, eyes shut; reach = a point his mouth goes to, as far as reachK says */
  speedK = 1;
  /** 1 = lies there with his eyes wide open */ wide = 0;
  private wideS = 0;
  lie = 0;
  /** he lies in warm water, on his back: where, and which way he faces when he gets up again */ bath: { x: number; z: number; yaw: number; level: number } | null = null;
  /** how far he is with that, 0..1 */ bathS = 0;
  /** height of the water he lies in */ private level = 0;
  /** how far down he is; set both to skip the lying down */ lieS = 0;
  shut = 0;
  readonly reach = V();
  reachK = 0;
  /** world transform of his mouth and of the top of his head */ readonly mouth = new THREE.Matrix4();
  readonly crown = new THREE.Matrix4();
  /** a point of his neck in the world: 0 its third joint .. 4 where the head begins */ nape(k: number, out: THREE.Vector3) {
    const i = Math.min(3, Math.floor(k)),
      at = (n: number) => this.b[n > 3 ? 'head' : `neck${n + 3}`]!.p;
    return out.copy(at(i)).lerp(at(i + 1), k - i).applyMatrix4(this.root.matrixWorld);
  }
  /** the wig: part of his own model, on a bone of its own */ readonly wig: THREE.Object3D[] = [];
  wigTilt = 0;
  set wearing(v: boolean) {
    for (const m of this.wig) m.visible = v;
  }
  chew = 0;
  onStep?: (x: number, z: number, yaw: number, weight: number, landing: boolean) => void;

  constructor(
    gltf: THREE.Group,
    private bus: Bus,
    private rng: Rng,
  ) {
    gltf.updateMatrixWorld(true);
    gltf.traverse((o) => {
      const b = o as THREE.Bone;
      if (b.isBone)
        this.b[b.name] = {
          bone: b,
          rest: b.matrixWorld.clone(),
          p0: V().setFromMatrixPosition(b.matrixWorld),
          p: V(),
          q: new THREE.Quaternion(),
          s: 1,
        };
    });
    this.root.add(gltf);
    this.root.matrixAutoUpdate = false;
    this.root.matrixWorldAutoUpdate = false;
    for (const l of LEGS) {
      const h = this.b['foot_' + l]!.p0.clone();
      h.y = 0;
      this.feet.push({
        home: h,
        pos: h.clone(),
        from: h.clone(),
        yaw: 0,
        fromYaw: 0,
        swing: false,
        t: 1,
        lift: 0,
        press: new Spring(0, 3, 0.5),
        hop: 0,
      });
    }
    this.teleport(0, 0, 0);
  }
  private turned = 9;
  /** where the player meant him to go. What he goes round must not turn him for good. */ private aim = 0;
  teleport(x: number, z: number, yaw = this.yaw) {
    this.aim = yaw;
    this.bath = null;
    this.bathS = 0;
    this.pos.set(x, heightAt(x, z), z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.yawRate = 0;
    this.fwd = this.pace = 0;
    this.halted = false;
    this.markT = 0;
    this.mark.set(x, 0, z);
    for (const f of this.feet) {
      f.pos.copy(this.homeWorld(f));
      f.yaw = yaw;
      f.swing = false;
      f.lift = 0;
      f.hop = 0;
    }
    this.bodyY.v = 0;
  }
  private homeWorld(f: Foot, yaw = this.yaw) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      w = V(this.pos.x + f.home.x * c + f.home.z * s, 0, this.pos.z - f.home.x * s + f.home.z * c);
    w.y = heightAt(w.x, w.z);
    return w;
  }

  /** Somebody else decides from now on where he looks while he stands: how far to the side, -1..1, and by how much the head goes up, degrees. */
  lookTo(side: number, up: number) {
    this.lookAt = side;
    this.lookV = up;
    this.lookNext = Infinity;
  }
  update(dt: number, it: Intent, camYaw: number) {
    this.wideS = damp(this.wideS, this.wide, 10, dt);
    this.time += dt;
    const fwd0 = this.fwd;
    this.lieS = damp(this.lieS, this.lie, 2.6, dt);
    if (this.lie)
      it = {
        ...it,
        neckX: this.lie * lerp(0.75, -0.15, this.wideS),
        neckY: lerp(-0.92, -0.45, this.wideS) * this.lie,
        moveX: 0,
        moveY: 0,
      };
    if (this.bath) {
      /* he turns his back to the rim first */ const q = this.bath,
        left = wrapAngle(q.yaw - this.yaw);
      this.level = q.level;
      this.yaw = wrapAngle(this.yaw + clamp(left * 3, -1.5, 1.5) * dt);
      this.pos.x = damp(this.pos.x, q.x, 1.8, dt);
      this.pos.z = damp(this.pos.z, q.z, 1.8, dt);
      if (Math.abs(left) < 0.25 && Math.hypot(q.x - this.pos.x, q.z - this.pos.z) < 0.3) this.bathS = Math.min(1, this.bathS + dt / BATHE.down);
    } else this.bathS = Math.max(0, this.bathS - dt / BATHE.up);
    if (this.bath || this.bathS > 0) it = { ...it, moveX: 0, moveY: 0, run: false, sneak: false, neckX: 0, neckY: -0.6 * smooth(0, 0.5, this.bathS) };
    // ---- intent -> velocity. He is heavy: turning and stopping take a moment, but input answers at once.
    // own: ahead is where he faces, the side keys turn him, back is a few careful steps backwards. Otherwise the keys are directions on the screen.
    const own = it.own,
      spin = own ? -it.moveX : 0,
      rear = own && it.moveY < -0.05,
      m = own ? Math.max(0, it.moveY) : Math.min(1, Math.hypot(it.moveX, it.moveY)),
      deep = depthAt(this.pos.x, this.pos.z),
      inWater = pondDist(this.pos.x, this.pos.z) < 0 || deep > 0.2;
    this.sunk = smooth(0.8, 1.5, deep);
    /* the turn runs out a little after the key: that still counts */ this.turned = Math.abs(spin) > 0.05 ? 0 : this.turned + dt;
    if (!own || m < 0.05 || this.turned < 0.35) this.aim = this.yaw;
    const wish = m > 0.05 && !own ? wrapAngle(Math.atan2(it.moveX, -it.moveY) + camYaw) : wrapAngle(this.aim + spin * 0.5),
      way = this.steer(wish, m > 0.05, dt);
    const pace = GAITS[it.sneak ? 'sneak' : it.run ? 'run' : 'walk'],
      target = way.a,
      dy = wrapAngle(target - this.yaw),
      turn = GAITS[this.gait].turn;
    const veer =
      own && Math.abs(spin) > 0.05 && (m < 0.05 || way.stop || Math.sign(dy) === Math.sign(spin))
        ? spin * turn * 0.8
        : m > 0.05
          ? clamp(dy * 5, -turn, turn)
          : 0;
    this.yawRate = damp(this.yawRate, veer, 9, dt);
    this.yaw = wrapAngle(this.yaw + this.yawRate * dt);
    let sp = rear
      ? 0.9 * it.moveY * (1 - this.lieS)
      : m < 0.05
        ? 0
        : pace.speed *
          m *
          clamp(Math.cos(dy) * 1.25, 0.12, 1) *
          this.speedK *
          (1 - this.lieS) *
          (inWater ? lerp(0.62, 0.86, this.sunk) /* deep water carries him */ : 1) *
          (1 - 0.45 * this.wade);
    if (way.stop) sp = this.halted ? 0 : Math.min(sp, 0.9 + way.room * 3.2);
    /* where the page ends he may only come nearer as slowly as he is near it: he never gets quite there, and along it he is as quick as ever */ if (sp) {
      const e = pageEnd(this.pos.x, this.pos.z);
      if (e < 7) {
        const c = Math.cos(this.yaw - edgeOut(this.pos.x, this.pos.z)) * Math.sign(sp);
        if (c > 0.05) sp = Math.sign(sp) * Math.min(Math.abs(sp), Math.max(0, e - 0.15) / 1.1 / c);
      }
    }
    sp = this.peer(it, sp, m > 0.05 ? wish : null, camYaw, dt);
    if (TIRES) {
      /* uphill he gets slow: at 25 degrees a little more than half as fast */ const sx = Math.sin(this.yaw),
        sz = Math.cos(this.yaw),
        grade = (heightAt(this.pos.x + sx * 0.8, this.pos.z + sz * 0.8) - heightAt(this.pos.x - sx * 0.5, this.pos.z - sz * 0.5)) / 1.3;
      this.climb = damp(this.climb, smooth(0.1, 0.5, grade), 5, dt);
      if (sp > 0) sp *= 1 - 0.45 * this.climb;
    }
    let ns = damp(this.fwd, sp, Math.abs(sp) > Math.abs(this.fwd) ? 4.2 : 6.0, dt);
    const ox = this.pos.x,
      oz = this.pos.z,
      sy = Math.sin(this.yaw),
      cy = Math.cos(this.yaw);
    this.pos.x += sy * ns * dt;
    this.pos.z += cy * ns * dt;
    this.collide();
    // what he really covered is the only speed anything below may know about
    const mx = (this.pos.x - ox) / Math.max(dt, 1e-5),
      mz = (this.pos.z - oz) / Math.max(dt, 1e-5),
      real = Math.hypot(mx, mz),
      ahead = mx * sy + mz * cy;
    if (way.stop && !this.halted && way.room < 0.06) {
      this.halted = true;
      this.haltAt = wish;
      if (ns > 0.7) {
        this.bump(ns);
        ns = -0.9;
      } else ns = 0;
    } else if (ns > 0 && ahead < ns - 0.05) ns = Math.max(0, ahead);
    this.fwd = ns;
    this.vel.set(mx, 0, mz);
    this.pace = damp(this.pace, real, 12, dt);
    this.blocked = this.halted ? this.blocked + dt : 0;
    const want: GaitName = it.sneak
        ? 'sneak'
        : this.pace < 0.15
          ? 'idle'
          : it.run && this.pace > (this.gait === 'run' ? 2.3 : 2.8)
            ? 'run'
            : 'walk',
      G = GAITS[want];
    if (want !== this.gait) {
      this.gait = want;
      this.bus.emit('hero.gait', { gait: want });
    }
    const accel = clamp((ns - fwd0) / Math.max(dt, 1e-4), -14, 14);
    // ---- blend gait numbers
    const k = 1 - Math.exp(-6 * dt),
      g = this.g;
    for (const key of ['stride', 'duty', 'lift', 'bob', 'sway', 'pitch', 'crouch', 'neck', 'lid'] as const)
      g[key] += (G[key] - g[key]) * k;
    for (let i = 0; i < 4; i++) {
      let d = G.off[i]! - g.off[i]!;
      d -= Math.round(d);
      g.off[i]! += d * k;
    }
    // ---- the run is a set of drawn poses; rK fades them in as he really gets up to speed. No two strides cost him the same.
    this.runK = damp(this.runK, want === 'run' ? 1 : 0, want === 'run' ? 7 : 9, dt);
    const rK = this.runK;
    if (want === 'run') this.ranFor += dt;
    else if (this.ranFor) {
      if (this.ranFor > 1.2) {
        this.puff = Math.min(1, this.ranFor / 4);
        this.sigh = this.time + 0.5;
        this.sighT = this.time + 8;
      }
      this.ranFor = 0;
    }
    this.puff = Math.max(0, this.puff - dt / 5);
    if (Math.floor(this.phase) !== this.stride) {
      this.stride = Math.floor(this.phase);
      this.heave = this.stride % 5 === 4 ? 1.22 : this.rng.range(0.86, 1.06);
    }
    // ---- feet: phase follows distance covered (and turning), so contact never slides
    let err = 0;
    for (const f of this.feet)
      if (!f.swing) {
        const h = this.homeWorld(f);
        err = Math.max(err, Math.hypot(h.x - f.pos.x, h.z - f.pos.z));
      }
    const moving = this.pace > 0.15 || Math.abs(this.yawRate) > 0.25,
      settle = !moving && err > 0.09;
    this.phase +=
      dt *
      Math.max(
        moving ? Math.max(this.pace / g.stride, Math.abs(this.yawRate) * 0.55) : 0,
        settle || this.feet.some((f) => f.swing) ? 2.3 : 0,
      ); /* a lifted foot always finishes its step */
    const cyc = moving ? Math.max(this.pace / g.stride, 0.9) : 0.9;
    this.feet.forEach((f, i) => {
      // a planted foot left too far from its hip is picked up and put back under him at once, whatever the gait says
      if (!f.swing && !f.hop) {
        const h = this.homeWorld(f);
        if (Math.hypot(h.x - f.pos.x, h.z - f.pos.z) > REPLANT) {
          f.hop = 1e-4;
          f.from.copy(f.pos);
          f.fromYaw = f.yaw;
        }
      }
      if (f.hop) {
        f.hop = Math.min(1, f.hop + dt / 0.2);
        const h = this.homeWorld(f),
          e = smooth(0, 1, f.hop);
        f.pos.lerpVectors(f.from, h, e);
        f.yaw = f.fromYaw + wrapAngle(this.yaw - f.fromYaw) * e;
        f.lift = Math.sin(Math.PI * f.hop) * 0.12;
        f.pos.y += f.lift;
        if (f.hop >= 1) {
          f.hop = 0;
          f.lift = 0;
          f.swing = false;
          f.press.v += 1;
        }
        f.press.step(0, dt);
        return;
      }
      const ph = (((this.phase + g.off[i]!) % 1) + 1) % 1,
        sw = 1 - g.duty,
        inSwing = ph < sw && (moving || settle || f.swing);
      if (inSwing && !f.swing) {
        this.onStep?.(f.pos.x, f.pos.z, f.yaw, clamp(0.35 + ns / 5), false);
        f.swing = true;
        f.from.copy(f.pos);
        f.fromYaw = f.yaw;
      }
      if (f.swing) {
        f.t = inSwing ? ph / sw : 1;
        const e = smooth(0, 1, f.t),
          rem = ((1 - f.t) * sw + g.duty * 0.5) / cyc;
        const ty = this.yaw + this.yawRate * rem * (moving ? 1 : 0),
          h = this.homeWorld(f, ty);
        const lead = Math.min(1, 0.5 / Math.max(1e-3, (Math.hypot(this.vel.x, this.vel.z) * g.duty * 0.5) / cyc)),
          aim = ((1 - f.t) * sw + g.duty * 0.5 * lead) / cyc;
        h.x += this.vel.x * aim;
        h.z += this.vel.z * aim;
        h.y = heightAt(h.x, h.z);
        const arc = i < 2 ? FORE : HIND,
          eR = lerp(e, swing(arc, f.t, 1), rK);
        f.pos.lerpVectors(f.from, h, eR);
        f.yaw = f.fromYaw + wrapAngle(ty - f.fromYaw) * e;
        f.lift = Math.max(0, lerp(Math.sin(Math.PI * Math.pow(f.t, 0.8)) * g.lift, swing(arc, f.t, 2) * this.heave, rK));
        f.pos.y += f.lift;
        if (!inSwing) {
          f.swing = false;
          f.lift = 0;
          f.pos.y = heightAt(f.pos.x, f.pos.z);
          const w = clamp(0.35 + ns / 5, 0, 1) * (want === 'sneak' ? 0.35 : 1);
          this.bodyY.v -= 0.36 * w * (1 - rK);
          this.pitch.v += (i < 2 ? 0.16 : -0.12) * w * (1 - rK);
          f.press.v += 2 * w;
          this.bus.emit('footstep', {
            surface: pondDist(f.pos.x, f.pos.z) < 0.1 || depthAt(f.pos.x, f.pos.z) > 0.05 ? 'water' : 'earth',
            weight: w,
            x: f.pos.x,
            z: f.pos.z,
          });
          this.onStep?.(f.pos.x, f.pos.z, f.yaw, w, true);
        }
      }
      f.press.step(0, dt);
    });
    // ---- body rides on the feet
    const avg = this.feet.reduce((a, f) => a + f.pos.y - f.lift, 0) / 4;
    this.pos.y = damp(this.pos.y, avg, 10, dt);
    const fy = (this.feet[0]!.pos.y - this.feet[0]!.lift + this.feet[1]!.pos.y - this.feet[1]!.lift) / 2,
      hy = (this.feet[2]!.pos.y - this.feet[2]!.lift + this.feet[3]!.pos.y - this.feet[3]!.lift) / 2;
    const mv = smooth(0.1, 1, this.pace),
      w2 = this.phase * Math.PI * 2,
      breathe = Math.sin((this.breath += dt * (1.5 + 4.5 * this.puff))),
      idle = 1 - mv;
    const wk = mv * (1 - rK),
      R = runPose(this.phase, this.rp),
      rk = rK * this.heave;
    const by =
      -0.52 * this.lieS +
      g.bob * 0.8 * wk * Math.sin(w2 * 2 + 1.1) +
      rk * R.y +
      this.bodyY.step(-g.crouch + idle * (0.008 + 0.022 * this.puff) * breathe, dt);
    const pit =
      rk * R.pitch +
      this.pitch.step(
        g.pitch * mv -
          clamp(accel * 0.012, -0.12, 0.12) * (1 - rK) -
          Math.atan2(fy - hy, 1.09) * 0.8 +
          0.1 * Math.max(0, -this.neckY) * (1 - rK) -
          0.09 * Math.max(0, this.neckY),
        dt,
      );
    const shift = idle * Math.sin(this.time * 0.7 + 0.6 * Math.sin(this.time * 0.31)) * 0.075,
      rol = this.roll.step(g.sway * mv * Math.sin(w2 + 0.4) + shift * 0.6, dt),
      lea = this.lean.step(-this.yawRate * 0.05 * (0.4 + ns * 0.3), dt);
    const side = g.sway * mv * 0.8 * Math.sin(w2 + 0.4) + shift;
    // ---- write bones, model space (x right-hand side, y up, z forward)
    const qBody = new THREE.Quaternion().setFromEuler(new THREE.Euler(pit, 0, rol + lea, 'YXZ')),
      piv = V(0, 0.9, -0.1),
      off = V(side, by, rk * R.z);
    // shoulders and hips sink onto whichever foot is carrying them, a beat apart: that is where the weight comes from
    const sink = (a: number, b: number) => {
        const load = (f: Foot, i: number) =>
          f.swing ? 0 : Math.sin(Math.PI * clamp((((((this.phase + g.off[i]!) % 1) + 1) % 1) - (1 - g.duty)) / g.duty));
        const l = load(this.feet[a]!, a),
          r = load(this.feet[b]!, b);
        return { y: -0.09 * wk * Math.max(l, r), roll: 0.11 * mv * (1 - 0.45 * rK) * (r - l) };
      },
      sf = sink(0, 1),
      sh = sink(2, 3);
    this.sF = damp(this.sF, sf.y, 16, dt);
    this.rF = damp(this.rF, sf.roll, 14, dt);
    this.sH = damp(this.sH, sh.y, 16, dt);
    this.rH = damp(this.rH, sh.roll, 14, dt);
    const Rz = (a: number) => new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a);
    const Rx = (a: number) => new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), a);
    const carry = (n: string, q: THREE.Quaternion, dy = 0) => {
      const b = this.b[n]!;
      b.q.copy(q);
      b.p.copy(b.p0).sub(piv).applyQuaternion(qBody).add(piv).add(off);
      b.p.y += dy;
      return b;
    };
    this.b.root!.q.identity();
    this.b.root!.p.copy(this.b.root!.p0);
    const bend = clamp(this.yawRate * 0.1, -0.25, 0.25),
      sigh = this.time < this.sigh ? 0 : Math.max(0, Math.sin(clamp((this.time - this.sigh) / 2.6) * Math.PI));
    const Y = (a: number) => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a);
    const pel = carry(
      'pelvis',
      qBody
        .clone()
        .multiply(Y(-bend * 0.5 + 0.09 * wk * Math.sin(w2)))
        .multiply(Rz(this.rH))
        .multiply(Rx(rk * R.hips)),
      this.sH,
    );
    pel.s = 1;
    const spi = carry('spine', qBody.clone().multiply(Rz((this.rF + this.rH) / 2)), (this.sF + this.sH) / 2);
    spi.s = 1 + 0.012 * breathe + 0.05 * sigh;
    const che = carry(
      'chest',
      qBody
        .clone()
        .multiply(Y(bend * 0.6 - 0.09 * wk * Math.sin(w2)))
        .multiply(Rz(this.rF))
        .multiply(Rx(rk * R.chest)),
      this.sF,
    );
    che.s = 1 + 0.01 * breathe + 0.035 * sigh;
    // ---- neck: one spring per joint, softer towards the head, so motion travels up it like a whip
    this.neckY = damp(this.neckY, clamp(it.neckY + (it.neckY > 0.3 ? 0 : g.neck) + this.peerK * (this.peerT >= 0 && this.peerT < LOOK.out ? 0.42 : 0.12), -1, 1), 9, dt);
    this.neckX = damp(this.neckX, it.neckX, 9, dt);
    if (this.time > this.lookNext) {
      this.lookNext = this.time + this.rng.range(1.6, 3.8);
      this.lookAt = this.rng.next() < 0.3 ? 0 : this.rng.range(-0.85, 0.85);
      this.lookV = this.rng.range(-9, 5);
    }
    const cs = Math.cos(this.yaw - camYaw);
    if (cs > 0.25) this.flip = 1;
    else if (cs < -0.25) this.flip = -1; // neck goes where the mouse goes, whichever way he faces
    // from behind he would be a lump: he keeps an eye on the page over one shoulder, and carries his tail to the other side
    const back = wrapAngle(this.yaw - camYaw - Math.PI);
    this.away = damp(this.away, smooth(1.25, 0.55, Math.abs(back)), 2.5, dt);
    if (Math.abs(back) > 0.12) this.awayS = Math.sign(back);
    this.glance = damp(
      this.glance,
      this.awayS *
        this.away *
        (1 - Math.min(1, Math.abs(it.neckX) * 2.5)) *
        lerp(1.15, 0.75, rK) *
        (1 - 0.6 * Math.max(0, this.neckY)),
      3,
      dt,
    );
    const look = this.look.step(this.lookAt * idle * (1 - Math.min(1, Math.abs(it.neckX) * 3)), dt),
      up = Math.max(0, this.neckY),
      dn = Math.max(0, -this.neckY);
    const nodV = this.nod.step(this.lookV * idle, dt);
    const stretch = this.nS.step(1 + 0.8 * up * up + 0.1 * dn + (it.sneak ? 0.04 : 0), dt),
      qN = new THREE.Quaternion();
    let cur = this.b.neck1!;
    cur.p.copy(cur.p0).sub(this.b.chest!.p0).applyQuaternion(che.q).add(che.p);
    NECK.forEach((n, i) => {
      const lag = w2 * 2 - i * 0.55,
        walkNod = wk * (want === 'sneak' ? 4.5 * Math.sin(lag) : 7.0 * Math.sin(lag));
      let e = lerp(lerp(POSE_REST[i]!, POSE_UP[i]!, smooth(0, 1, up)), POSE_DOWN[i]!, smooth(0, 1, dn));
      e +=
        (i < 6 ? walkNod - clamp(accel * 0.5, -5, 5) : -walkNod * 0.8) -
        sigh * 8 * (i / 6 + 0.2) +
        nodV * (i / 6) +
        idle * 0.8 * Math.sin(this.time * 0.9 - i * 0.5) -
        pit * 25 * (i / 6) +
        this.clear;
      const E = (this.headE =
          this.nE[i]!.step(e, dt) +
          rk *
            (runPose(this.phase - 0.012 * i, this.rn),
            i < 6 ? this.rn.neck * (1 - i * 0.05) + this.rn.curl * (i / 5) : this.rn.head + this.rn.neck * 0.4)),
        y = this.nY[i]!.step(
          (this.neckX * this.flip * 1.75 + (look * 0.9 * (1 - 0.6 * this.away) + this.glance) * (1 - this.peerK) + this.peerYaw) * smooth(-0.6, 6, i + 1) +
            this.yawRate * 0.1 * (i / 6),
          dt,
        ),
        rest = POSE_REST[i]! * deg;
      qN.setFromEuler(new THREE.Euler(-(E * deg - rest), y, (rol + lea) * (1 - i / 6) * 0.7, 'YXZ'));
      const b = this.b[n]!;
      if (i > 0) {
        const pr = this.b[NECK[i - 1]!]!;
        b.p.copy(b.p0).sub(pr.p0).multiplyScalar(stretch).applyQuaternion(pr.q).add(pr.p);
      }
      b.q.copy(qN);
      b.s = i < 6 ? 1 / Math.sqrt(lerp(1, stretch, 0.55)) : 1;
      cur = b;
    });
    if (this.reachK > 0.001) this.snatch();
    {
      // never plough the ground with his chin
      const h = this.b.head!.p,
        c0 = Math.cos(this.yaw),
        s0 = Math.sin(this.yaw),
        hx = this.pos.x + h.x * c0 + (h.z + 0.4) * s0,
        hz = this.pos.z - h.x * s0 + (h.z + 0.4) * c0,
        room =
          this.pos.y +
          h.y -
          Math.max(heightAt(hx, hz), pondDist(hx, hz) < 0 ? -0.16 : this.sunk < 0.5 && depthAt(hx, hz) > 0 ? 0 : -9);
      this.clear = clamp(this.clear + (0.66 - room) * 55 * dt, 0, 34);
    }
    // ---- tail: heavy pendulum, reacts to turns, flicks when bored
    if (this.time > this.flick) {
      this.flick = this.time + this.rng.range(3, 8);
      this.tY[2]!.v += this.rng.range(-1, 1) > 0 ? 4 : -4;
      this.tY[4]!.v += 5;
    }
    let pt = this.b.pelvis!;
    TAIL.forEach((n, i) => {
      const y = this.tY[i]!.step(
        this.glance * 0.09 * (i + 1) +
          this.yawRate * 0.16 * (i + 1) * 0.8 +
          mv * 0.13 * (i + 1) * 0.5 * Math.sin(w2 - i * 0.6) +
          idle * 0.03 * i * Math.sin(this.time * 0.8 - i * 0.7),
        dt,
      );
      const e =
        rk * runPose(this.phase - 0.05 * i, this.rn).tail * (0.55 + 0.25 * i) +
        this.tE[i]!.step(
          -by * 0.5 + (0.1 * rK + (want === 'sneak' ? 0.05 : 0)) * (i > 0 ? 1 : 0.5) + wk * 0.06 * Math.sin(w2 * 2 - i * 0.8),
          dt,
        );
      const b = this.b[n]!;
      b.p.copy(b.p0).sub(pt.p0).applyQuaternion(pt.q).add(pt.p);
      b.q.copy(this.b.pelvis!.q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(e, y, 0, 'YXZ')));
      pt = b;
    });
    // ---- legs: two-bone IK from body to planted foot, with a little cartoon stretch
    const c = Math.cos(-this.yaw),
      s = Math.sin(-this.yaw);
    LEGS.forEach((l, i) => {
      const f = this.feet[i]!,
        th = this.b['thigh_' + l]!,
        sh = this.b['shin_' + l]!,
        fo = this.b['foot_' + l]!,
        par = i < 2 ? this.b.chest! : this.b.pelvis!;
      const wx = f.pos.x - this.pos.x,
        wz = f.pos.z - this.pos.z,
        lx = wx * c + wz * s,
        lz = -wx * s + wz * c;
      const heel =
        f.swing && rK > 0.5
          ? swing(i < 2 ? FORE : HIND, f.t, 3)
          : f.swing
            ? Math.sin(Math.PI * f.t) * (want === 'sneak' ? 0.34 : 0.32) * (f.t < 0.5 ? 1 : 0.3)
            : 0;
      const ank = V(lx, f.pos.y - this.pos.y + fo.p0.y, lz),
        hip = V().copy(th.p0).sub(par.p0).applyQuaternion(par.q).add(par.p);
      const L1 = th.p0.distanceTo(sh.p0),
        L2 = sh.p0.distanceTo(fo.p0);
      {
        const lim = (L1 + L2) * REACH,
          dx = ank.x - hip.x,
          dz = ank.z - hip.z,
          h = Math.hypot(dx, dz),
          v = ank.y - hip.y,
          m = Math.sqrt(Math.max(0.0025, lim * lim - v * v));
        if (h > m) {
          ank.x = hip.x + (dx * m) / h;
          ank.z = hip.z + (dz * m) / h;
        }
        if (v < -lim) ank.y = hip.y - lim;
      }
      const d = V().subVectors(ank, hip),
        len = d.length(),
        ext =
          clamp(len / ((L1 + L2) * 0.93), 0.72, 9) < 1
            ? clamp(len / ((L1 + L2) * 0.93), 0.72, 1)
            : Math.max(1, len / ((L1 + L2) * 0.995)) /* pillar legs squash and stretch; the knee only ever bends a little */,
        a = L1 * ext,
        b2 = L2 * ext;
      const dir = d.clone().normalize(),
        ca = clamp((a * a + len * len - b2 * b2) / (2 * a * len), -1, 1),
        sa = Math.sqrt(1 - ca * ca),
        pole = V(0, 0, i < 2 ? -1 : 1)
          .addScaledVector(dir, -dir.z * (i < 2 ? -1 : 1))
          .normalize();
      const knee = hip
          .clone()
          .addScaledVector(dir, a * ca)
          .addScaledVector(pole, a * sa),
        aim = (from: THREE.Vector3, to: THREE.Vector3, r0: THREE.Vector3, r1: THREE.Vector3) =>
          new THREE.Quaternion().setFromUnitVectors(V().subVectors(r1, r0).normalize(), V().subVectors(to, from).normalize());
      const fy2 = Y(wrapAngle(f.yaw - this.yaw));
      th.p.copy(hip);
      th.q.copy(aim(hip, knee, th.p0, sh.p0));
      sh.p.copy(knee);
      sh.q.copy(aim(knee, ank, sh.p0, fo.p0));
      fo.p.copy(ank);
      fo.q.copy(fy2).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), heel));
      fo.s = 1 + f.press.x * 0.35;
      th.s = 1;
      sh.s = clamp(1 / Math.sqrt(ext), 0.94, 1.12);
    });
    if (this.bathS > 0) this.recline();
    // ---- face: slow, reluctant blinks. Nothing else moves; that is the joke.
    if (this.time > this.blink + 0.42) {
      if (this.time > this.blinkT) {
        this.blink = this.time;
        this.blinkT = this.time + this.rng.range(2.2, 5.5);
        this.bus.emit('hero.blink', {});
      }
    }
    if (this.time > this.sighT) {
      this.sigh = this.time;
      this.sighT = this.time + this.rng.range(6, 11);
      if (idle > 0.5) this.bus.emit('hero.sigh', {});
    }
    const bathed = smooth(0.5, 0.95, this.bathS),
      bt = clamp((this.time - this.blink) / 0.36),
      shut = Math.sin(Math.PI * Math.pow(bt, 0.7)),
      lid = clamp(
        0.03 * (1 - shut) +
          shut * 0.8 -
          g.lid * (1 - shut) +
          sigh * 0.05 * (1 - shut) +
          this.shut +
          0.9 * smooth(0.55, 0.95, this.lieS) * (this.lie ? 1 : 0) * (1 - this.wideS) -
          0.55 * this.wideS * (1 - shut) +
          0.9 * bathed,
        -0.2 - 0.35 * this.wideS,
        0.82,
      );
    // lids and pupils stay level when the head tips forward. Tipping with it is what made a tired eye look angry.
    const hd = this.b.head!,
      tip = clamp((POSE_REST[6]! - this.headE) * deg, -0.12, 0.6) * (1 - bathed);
    // cheated towards the page like a drawn face: eyes turn a little to the viewer, and in profile the inner corner of the lid is lifted, or the raised camera would make it a frown
    const view = V().copy(this.eyeTo).sub(this.headPos).applyQuaternion(Y(-this.yaw)).applyQuaternion(hd.q.clone().invert());
    for (const sd of [1, -1])
      for (const kind of ['lid', 'bag', 'eye'] as const) {
        const b = this.b[`${kind}_${Math.sign(this.b.lid_L!.p0.x) === sd ? 'L' : 'R'}`]!,
          hinge = V(Math.cos(50 * deg), 0, -sd * Math.sin(50 * deg)).normalize(),
          gaze = V(sd * Math.sin(55 * deg), 0, Math.cos(55 * deg));
        b.p.copy(b.p0).sub(hd.p0).applyQuaternion(hd.q).add(hd.p);
        // v: how far round the viewer is from where this eye looks; high: how far above it. The iris follows both, and a lid seen from above slides back so it cannot cover the iris.
        const v = clamp(wrapAngle(Math.atan2(view.x * sd, view.z) - 55 * deg), -1.2, 1.35),
          high = clamp(Math.atan2(view.y, Math.hypot(view.x, view.z)) - 0.12, 0, 1.1),
          droop = 0.17 + 0.36 * Math.max(0, v + 0.15);
        if (kind === 'eye') b.s = 1 + 0.16 * this.wideS;
        const tilt = (a: number) => new THREE.Quaternion().setFromAxisAngle(gaze, -sd * a),
          nod = (a: number) => new THREE.Quaternion().setFromAxisAngle(hinge, a);
        b.q
          .copy(hd.q)
          .multiply(Y(sd * v * (kind === 'eye' ? 0.66 : 0.3)))
          .multiply(Rx(-tip * (kind === 'lid' ? 0.85 : kind === 'eye' ? 0.5 : 0.3)));
        if (kind === 'lid') b.q.multiply(tilt(droop)).multiply(nod(lid - 0.34 * high * (1 - shut) * (1 - bathed)));
        else if (kind === 'bag') b.q.multiply(tilt(droop * 0.6)).multiply(nod(-shut * 0.16));
        else b.q.multiply(Y(clamp(look * 0.22 + this.yawRate * 0.08, -0.2, 0.2))).multiply(nod(-0.5 * high));
      }
    this.flush();
  }
  /** He leans back into the water until he lies on his back: everything is turned back from however he stands just now, so he breathes on. */
  private recline() {
    const t = this.bathS,
      /* the belly first, the neck after it, the feet come up last */ k = smooth(0, 0.8, t),
      kN = smooth(0.12, 0.95, t),
      kF = smooth(0.3, 1, t),
      T = this.time,
      b = (n: string) => this.b[n]!,
      back = (a: number) => new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -a * deg),
      about = (x: number, y: number, z: number, a: number) => new THREE.Quaternion().setFromAxisAngle(V(x, y, z), a),
      was: Record<string, THREE.Vector3> = {};
    for (const n in this.b) was[n] = b(n).p.clone();
    /** hangs on another bone as it did, at its new place */ const on = (n: string, par: string, q0: THREE.Quaternion) => {
        const d = was[n]!.clone().sub(was[par]!).applyQuaternion(q0.clone().invert()).applyQuaternion(b(par).q);
        b(n).p.copy(d.add(b(par).p));
      },
      q0: Record<string, THREE.Quaternion> = {};
    for (const n in this.b) q0[n] = b(n).q.clone();
    /* afloat: he rises and sinks a little with every breath */ const float = 0.025 * Math.sin(T * 0.9) * k,
      turn = back(BATHE.body * k).multiply(about(0, 0, 1, BATHE.roll * k)),
      hip = was.pelvis!,
      to = V(0, this.level - this.pos.y - BATHE.deep + float, b('pelvis').p0.z + 0.1),
      /* down before back, or he would tip over */ at = V(lerp(hip.x, to.x, k), lerp(hip.y, to.y, smooth(0, 0.6, t)), lerp(hip.z, to.z, k));
    for (const n of ['pelvis', 'spine', 'chest']) {
      b(n).p.copy(was[n]!).sub(hip).applyQuaternion(turn).add(at);
      b(n).q.premultiply(turn);
    }
    NECK.forEach((n, i) => {
      const par = i ? NECK[i - 1]! : 'chest';
      on(n, par, q0[par]!);
      const head = i === 6,
        E = head ? BATHE.head + 4 * Math.sin(T * 0.45) : BATHE.neck[i]!,
        q = back(E - POSE_REST[i]!);
      /* the face turns to the page, and the last of the neck with it */ q.premultiply(about(0, 1, 0, BATHE.face * smooth(3, 6, i)));
      b(n).q.slerp(q, kN);
    });
    TAIL.forEach((n, i) => {
      const par = i ? TAIL[i - 1]! : 'pelvis';
      on(n, par, q0[par]!);
      b(n).q.premultiply(back((BATHE.tail[i]! + 5 * Math.sin(T * 0.8 - i * 0.7)) * k));
    });
    LEGS.forEach((l, i) => {
      const fore = i < 2,
        s = i % 2 ? -1 : 1,
        A = fore ? BATHE.fore : BATHE.hind,
        par = fore ? 'chest' : 'pelvis',
        q = (a: number, out: number) => about(0, 0, 1, s * out).multiply(back(a));
      on('thigh_' + l, par, q0[par]!);
      /* one foot, then the other, to a tune of his own */ const beat = fore ? 0 : 9 * Math.sin(T * 1.5 + (i % 2) * 2.6) * Math.max(0, Math.sin(T * 0.37 + 1));
      ['thigh_', 'shin_', 'foot_'].forEach((n, j) => {
        const c = b(n + l);
        if (j) {
          const up = b(['thigh_', 'shin_'][j - 1]! + l);
          /* lifted off the ground the leg has its own length again */ c.p.copy(c.p0).sub(up.p0).applyQuaternion(up.q).add(up.p).lerp(was[n + l]!, 1 - smooth(0, 0.35, t));
        }
        c.q.slerp(q(A[j]! + (i % 2 ? 7 : 0) + (j === 2 ? beat : 0), fore ? 0.3 : 0.16), fore ? k : kF);
      });
    });
  }
  /** The neck bends towards a point, joint by joint from the head back, and stretches if it has to. */
  private snatch() {
    const J = NECK.map((n) => this.b[n]!),
      T = this.reach.clone().applyMatrix4(this.root.matrixWorld.clone().invert()),
      tip = () => V(0, -0.1, 0.7).applyQuaternion(J[6]!.q).add(J[6]!.p),
      base = J[0]!.p,
      need = T.distanceTo(base),
      have = J.reduce((a, j, i) => (i ? a + j.p.distanceTo(J[i - 1]!.p) : 0), 0) + 0.7,
      k = this.reachK;
    const st = lerp(1, clamp(need / (have * 0.96), 0.8, 1.7), k),
      old = J.map((j) => j.p.clone());
    for (let i = 1; i < 7; i++)
      J[i]!.p.copy(old[i]!)
        .sub(old[i - 1]!)
        .multiplyScalar(st)
        .add(J[i - 1]!.p);
    for (let n = 0; n < 5; n++)
      for (let i = 5; i >= 0; i--) {
        const p = J[i]!.p,
          a = tip().sub(p).normalize(),
          b = T.clone().sub(p).normalize(),
          q = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(a, b), 0.42 * k);
        for (let j = i; j < 7; j++) {
          J[j]!.q.premultiply(q);
          if (j > i) J[j]!.p.sub(p).applyQuaternion(q).add(p);
        }
      }
  }
  private flush() {
    this.root.matrixWorld.compose(this.pos, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.yaw), V(1, 1, 1));
    this.root.matrix.copy(this.root.matrixWorld);
    {
      const w = this.b.wig,
        hd = this.b.head!;
      if (w) {
        w.p.copy(w.p0).sub(hd.p0).applyQuaternion(hd.q).add(hd.p);
        w.q.copy(hd.q).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), this.wigTilt));
      }
    }
    const t = new THREE.Matrix4(),
      sc = V();
    for (const n in this.b) {
      const b = this.b[n]!;
      t.compose(b.p, b.q, sc.setScalar(b.s));
      this.fk.makeTranslation(-b.p0.x, -b.p0.y, -b.p0.z);
      b.bone.matrixWorld.multiplyMatrices(this.root.matrixWorld, t).multiply(this.fk).multiply(b.rest);
    }
    const put = (i: number, n: string, r: number, up = 0) => {
      const v = this.b[n]!.p.clone();
      v.y += up;
      v.applyMatrix4(this.root.matrixWorld);
      this.spheres[i]!.set(v.x, v.y, v.z, r);
      return v;
    };
    put(0, 'pelvis', 0.85, -0.15);
    put(1, 'spine', 0.95, -0.1);
    put(2, 'chest', 0.85, 0);
    put(3, 'neck3', 0.42);
    put(4, 'neck5', 0.4);
    this.headPos.copy(put(5, 'head', 0.55, -0.05));
    put(6, 'tail2', 0.42);
    {
      const h = this.b.head!,
        at = (m: THREE.Matrix4, x: number, y: number, z: number) =>
          m.compose(V(x, y, z).applyQuaternion(h.q).add(h.p), h.q, V(1, 1, 1)).premultiply(this.root.matrixWorld);
      at(this.mouth, 0, -0.16 - 0.03 * Math.abs(Math.sin(this.chew)), 0.74);
      at(this.crown, 0, 0.3, 0.2);
    }
    LEGS.forEach((l, i) => put(7 + i, 'foot_' + l, 0.42));
    put(11, 'tail4', 0.25);
  }
  /** Room along a heading before he touches something solid, and what it is. */
  private ray(a: number, max: number) {
    const dx = Math.sin(a),
      dz = Math.cos(a);
    let room = max,
      big = false,
      off = 9;
    for (const c of this.obstacles) {
      if (c.push) continue;
      const rx = c.x - this.pos.x,
        rz = c.z - this.pos.z,
        t = rx * dx + rz * dz,
        R = c.r + BODY;
      if (t <= 0 || t > max + R) continue;
      const b = rx * dz - rz * dx;
      if (Math.abs(b) >= R) continue;
      const d = Math.max(0, t - Math.sqrt(R * R - b * b) - (c.tall && Math.abs(b) < R * 0.5 ? 1.0 : 0) /* room for the head */);
      if (d < room) {
        room = d;
        big = c.big;
        off = Math.abs(b) / R;
      }
    }
    return { room, big, off };
  }
  /** Where the page ends: he stops, looks out, turns his head back, and that is all. Whatever else the player does breaks it off at once. */
  private peer(it: Intent, sp: number, wish: number | null, camYaw: number, dt: number) {
    const e = pageEnd(this.pos.x, this.pos.z);
    if (e > 4.5) this.peerArmed = true;
    const out = e < 3 ? edgeOut(this.pos.x, this.pos.z) : 0,
      at = wish !== null && Math.cos(wish - out) > 0.6;
    if (this.peerT < 0) {
      /* only when he pushes nearly straight outward: at a slant he slides along */ if (this.peerArmed && e < 1.1 && at && Math.cos(wish! - out) > 0.92 && Math.cos(this.yaw - out) > 0.6 && this.lieS < 0.1 && !it.act) {
        this.peerArmed = false;
        this.peerT = 0;
        this.peerFrom = it.neckX;
        /* over the shoulder on the side of whoever looks at the page */ const c = wrapAngle(camYaw - this.yaw);
        this.peerSide = Math.abs(c) > 0.2 && Math.abs(c) < 2.9 ? Math.sign(c) : this.awayS || 1;
      }
    } else {
      this.peerT += dt;
      if (this.peerT > LOOK.done || (wish !== null && !at) || (it.own && Math.abs(it.moveX) > 0.05) || it.act || Math.abs(it.neckX - this.peerFrom) > 0.15) this.peerT = -1;
    }
    const on = this.peerT >= 0;
    this.peerK = damp(this.peerK, on ? 1 : 0, on ? 6 : 5, dt);
    if (on) {
      const back = this.peerT > LOOK.out;
      if (back && this.peerT - dt <= LOOK.out) this.blink = this.time;
      this.peerYaw = damp(this.peerYaw, back ? this.peerSide * 2.05 : clamp(wrapAngle(out - this.yaw), -0.9, 0.9), 7, dt);
    } else this.peerYaw = damp(this.peerYaw, 0, 5, dt);
    return on && sp > 0 ? 0 : sp;
  }
  /** Finds the way: small things are walked around, a large thing met head-on stops him, and he never presses on without getting anywhere. */
  private steer(wish: number, on: boolean, dt: number) {
    if (!on || (this.halted && Math.abs(wrapAngle(wish - this.haltAt)) > 0.45)) {
      this.halted = false;
      this.markT = 0;
      this.mark.copy(this.pos);
    }
    if (!on) return { a: wish, stop: false, room: 9 };
    if (this.halted) return { a: this.haltAt, stop: true, room: 0 };
    this.markT += dt;
    if (this.markT > 2.4) {
      const gain = (this.pos.x - this.mark.x) * Math.sin(wish) + (this.pos.z - this.mark.z) * Math.cos(wish),
        far = Math.hypot(this.pos.x - this.mark.x, this.pos.z - this.mark.z);
      this.markT = 0;
      this.mark.copy(this.pos);
      if (gain < 0.3 && far < 2) {
        this.halted = true;
        this.haltAt = wish;
        this.sigh = this.time;
        return { a: wish, stop: true, room: 0 };
      }
    }
    let base = wish;
    const R = walkEdge(this.pos.x, this.pos.z),
      look = 1.0 + Math.max(0, this.fwd) * 0.3;
    const page = pageEnd(this.pos.x, this.pos.z);
    if (page < 4) {
      /* no wall: whoever comes at a slant is turned along it, more and more */ const out = edgeOut(this.pos.x, this.pos.z),
        o = wrapAngle(wish - out),
        a = Math.abs(o);
      if (a > 0.2 && a < 1.6) base = wrapAngle(out + Math.sign(o) * lerp(a, 1.6, smooth(4, 0.4, page)));
    } else if (R > -1.4) {
      const out = edgeOut(this.pos.x, this.pos.z),
        o = wrapAngle(wish - out);
      if (Math.abs(o) < 0.75) return { a: wish, stop: true, room: Math.max(0, -R - 0.03) };
      if (Math.abs(o) < 1.75) base = wrapAngle(out + Math.sign(o) * (1.35 + 0.4 * smooth(-1.4, -0.2, R)));
    }
    const r0 = this.ray(base, look);
    this.sideT -= dt;
    if (r0.room >= look) return { a: base, stop: false, room: look };
    if (!(r0.big && r0.off < HEAD_ON) || this.sideT > 0 /* already on his way round one: the next does not stop him */) {
      if (this.sideT < 0) {
        const l = this.ray(base - 0.5, look).room,
          r = this.ray(base + 0.5, look).room;
        if (l !== r) this.side = r > l ? 1 : -1;
      }
      /* a long way free if there is one, else a short one: a gap between two rocks shows no more than that */ for (const far of [
        look,
        look * 0.45,
      ])
        for (let k = 1; k <= 11; k++)
          for (const s of [this.side, -this.side]) {
            const a = base + s * k * 0.16;
            if (this.ray(a, far).room >= far) {
              this.side = s;
              this.sideT = 0.7;
              return { a: wrapAngle(a), stop: false, room: look };
            }
          }
    }
    return { a: base, stop: true, room: r0.room };
  }
  /** a drum beat goes right through him */
  jolt() {
    this.bodyY.v += 0.55;
  }
  /** He walked into it. The body stops, the neck does not; then a long blink. */
  sighNow() {
    this.sigh = this.time;
    this.sighT = this.time + 7;
    this.bus.emit('hero.sigh', {});
  }
  private bump(v: number) {
    const k = clamp(v / 3, 0.35, 1.2);
    this.pitch.v += 1.5 * k;
    this.bodyY.v -= 0.9 * k;
    NECK.forEach((_, i) => {
      this.nE[i]!.v -= (150 + 45 * i) * k;
    });
    TAIL.forEach((_, i) => {
      this.tE[i]!.v -= 1.6 * k;
    });
    this.sigh = this.time + 0.9;
    this.sighT = this.time + 7;
    this.blink = this.time + 0.12;
    this.blinkT = this.time + 2.6;
    this.bus.emit('hero.bump', { speed: v, x: this.pos.x, z: this.pos.z });
  }
  private collide() {
    let w = 0;
    for (const c of this.obstacles)
      if (c.push) w = Math.max(w, 1 - Math.hypot(this.pos.x - c.x, this.pos.z - c.z) / (c.r + BODY));
    this.wade = clamp(w * 2);
    // one round body: two circles used to push each other back and forth in narrow gaps
    for (let n = 0; n < 4; n++)
      for (const c of this.obstacles) {
        if (c.push) continue;
        const dx = this.pos.x - c.x,
          dz = this.pos.z - c.z,
          d = Math.hypot(dx, dz),
          m = c.r + BODY;
        if (d < m && d > 1e-4) {
          this.pos.x += (dx / d) * (m - d);
          this.pos.z += (dz / d) * (m - d);
        }
      }
    for (let n = 0; n < 2; n++) {
      const r = walkEdge(this.pos.x, this.pos.z);
      if (r > 0) {
        const a = edgeOut(this.pos.x, this.pos.z);
        this.pos.x -= Math.sin(a) * r;
        this.pos.z -= Math.cos(a) * r;
      }
    }
  }
}
