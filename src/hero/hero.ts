import * as THREE from 'three';
import { Spring, clamp, damp, lerp, smooth, wrapAngle, Rng } from '../core/rng';
import type { Bus } from '../core/events';
import type { Intent } from '../core/input';
import { GAITS, type Gait, type GaitName } from './gaits';
import { heightAt, pondDist, WORLD } from '../world/terrain';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const LEGS = ['FL', 'FR', 'HL', 'HR'] as const;
const NECK = ['neck1', 'neck2', 'neck3', 'neck4', 'neck5', 'neck6', 'head'] as const;
const TAIL = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'] as const;
const deg = Math.PI / 180;
/** Elevation of every neck segment, degrees above the horizon. Rest comes from the drawing. */
const POSE_REST = [64, 74, 78, 72, 58, 41, -13], POSE_UP = [82, 90, 93, 91, 86, 66, -6], POSE_DOWN = [6, -26, -47, -50, -36, -14, -22];
interface Bone { bone: THREE.Bone; rest: THREE.Matrix4; p0: THREE.Vector3; p: THREE.Vector3; q: THREE.Quaternion; s: number }
interface Foot { home: THREE.Vector3; pos: THREE.Vector3; from: THREE.Vector3; yaw: number; fromYaw: number; swing: boolean; t: number; lift: number; press: Spring }

/** Poses the skeleton in model space every frame: planted feet with IK, spring-chain neck and tail. */
export class Hero {
  readonly root = new THREE.Group(); readonly pos = V(0, 0, 0); readonly vel = V(); yaw = 0; yawRate = 0;
  gait: GaitName = 'idle'; phase = 0; private g: Gait = { ...GAITS.idle, off: [...GAITS.idle.off] };
  private b: Record<string, Bone> = {}; private feet: Foot[] = []; private fk = new THREE.Matrix4();
  private bodyY = new Spring(0, 2.6, 0.42); private pitch = new Spring(0, 1.9, 0.5); private roll = new Spring(0, 1.8, 0.45); private lean = new Spring(0, 1.6, 0.6);
  private nE = NECK.map((_, i) => new Spring(POSE_REST[i], 3.4 - i * 0.24, 0.62)); private nY = NECK.map((_, i) => new Spring(0, 3.0 - i * 0.2, 0.6)); private nS = new Spring(1, 2.2, 0.55);
  private tY = TAIL.map((_, i) => new Spring(0, 1.9 - i * 0.2, 0.32)); private tE = TAIL.map((_, i) => new Spring(0, 2.1 - i * 0.2, 0.35));
  /** what the neck was asked to do, -1..1, and where the head ended up (world) */
  neckY = 0; neckX = 0; private flip = 1; readonly headPos = V();
  /** spheres (xyz + radius, world) that push foliage aside */
  readonly spheres: THREE.Vector4[] = Array.from({ length: 12 }, () => new THREE.Vector4(0, -99, 0, 0));
  private time = 0; private blink = 2; private blinkT = 9; private sigh = 6; private sighT = 3; private clear = 0; private sF = 0; private rF = 0; private sH = 0; private rH = 0; private lookV = 0; private nod = new Spring(0, 0.8, 0.9); private look = new Spring(0, 0.7, 0.9); private lookAt = 0; private lookNext = 3; private flick = 4;
  obstacles: { x: number; z: number; r: number }[] = []; blocked = 0; footSlide = 0;
  onStep?: (x: number, z: number, yaw: number, weight: number, landing: boolean) => void;

  constructor(gltf: THREE.Group, private bus: Bus, private rng: Rng) {
    gltf.updateMatrixWorld(true);
    gltf.traverse((o) => { const b = o as THREE.Bone; if (b.isBone) this.b[b.name] = { bone: b, rest: b.matrixWorld.clone(), p0: V().setFromMatrixPosition(b.matrixWorld), p: V(), q: new THREE.Quaternion(), s: 1 }; });
    this.root.add(gltf); this.root.matrixAutoUpdate = false; this.root.matrixWorldAutoUpdate = false;
    for (const l of LEGS) { const h = this.b['foot_' + l]!.p0.clone(); h.y = 0; this.feet.push({ home: h, pos: h.clone(), from: h.clone(), yaw: 0, fromYaw: 0, swing: false, t: 1, lift: 0, press: new Spring(0, 3, 0.5) }); }
    this.teleport(0, 0, 0);
  }
  teleport(x: number, z: number, yaw = this.yaw) {
    this.pos.set(x, heightAt(x, z), z); this.vel.set(0, 0, 0); this.yaw = yaw; this.yawRate = 0;
    for (const f of this.feet) { f.pos.copy(this.homeWorld(f)); f.yaw = yaw; f.swing = false; f.lift = 0; } this.bodyY.v = 0;
  }
  private homeWorld(f: Foot, yaw = this.yaw) { const c = Math.cos(yaw), s = Math.sin(yaw), w = V(this.pos.x + f.home.x * c + f.home.z * s, 0, this.pos.z - f.home.x * s + f.home.z * c); w.y = heightAt(w.x, w.z); return w; }

  update(dt: number, it: Intent, camYaw: number) {
    this.time += dt; const speedNow = Math.hypot(this.vel.x, this.vel.z);
    // ---- intent -> velocity. He is heavy: turning and stopping take a moment, but input answers at once.
    const m = Math.min(1, Math.hypot(it.moveX, it.moveY)), want: GaitName = m < 0.05 ? (it.sneak ? 'sneak' : 'idle') : it.sneak ? 'sneak' : it.run ? 'run' : 'walk';
    if (want !== this.gait) { this.gait = want; this.bus.emit('hero.gait', { gait: want }); }
    const G = GAITS[want], top = m < 0.05 ? 0 : G.speed * m, inWater = pondDist(this.pos.x, this.pos.z) < 0;
    let target = this.yaw;
    if (m > 0.05) target = Math.atan2(it.moveX, -it.moveY) + camYaw; // screen-relative
    const dy = wrapAngle(target - this.yaw), wantRate = clamp(dy * 5, -G.turn, G.turn);
    this.yawRate = damp(this.yawRate, m > 0.05 ? wantRate : 0, 9, dt); this.yaw = wrapAngle(this.yaw + this.yawRate * dt);
    const facing = clamp(Math.cos(dy) * 1.25, 0.12, 1), sp = top * facing * (inWater ? 0.62 : 1);
    const ns = damp(speedNow, sp, sp > speedNow ? 4.2 : 6.0, dt); this.vel.set(Math.sin(this.yaw) * ns, 0, Math.cos(this.yaw) * ns);
    const ox = this.pos.x, oz = this.pos.z; this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; this.collide();
    const real = Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-5); this.blocked = ns > 0.4 && real < ns * 0.35 ? this.blocked + dt : 0;
    const accel = (ns - speedNow) / Math.max(dt, 1e-4);
    // ---- blend gait numbers
    const k = 1 - Math.exp(-6 * dt), g = this.g;
    for (const key of ['stride', 'duty', 'lift', 'bob', 'sway', 'pitch', 'crouch', 'neck', 'lid'] as const) g[key] += (G[key] - g[key]) * k;
    for (let i = 0; i < 4; i++) { let d = G.off[i]! - g.off[i]!; d -= Math.round(d); g.off[i]! += d * k; }
    // ---- feet: phase follows distance covered (and turning), so contact never slides
    let err = 0; for (const f of this.feet) if (!f.swing) { const h = this.homeWorld(f); err = Math.max(err, Math.hypot(h.x - f.pos.x, h.z - f.pos.z)); }
    const moving = real > 0.12 || Math.abs(this.yawRate) > 0.25, settle = !moving && err > 0.09;
    this.phase += dt * (moving ? Math.max(real / g.stride, Math.abs(this.yawRate) * 0.55, 0.5) : settle || this.feet.some((f) => f.swing) ? 1.1 : 0);
    const cyc = moving ? Math.max(real / g.stride, 0.5) : 1.1;
    this.feet.forEach((f, i) => {
      const ph = (((this.phase + g.off[i]!) % 1) + 1) % 1, sw = 1 - g.duty, inSwing = ph < sw && (moving || settle || f.swing);
      if (inSwing && !f.swing) { this.onStep?.(f.pos.x, f.pos.z, f.yaw, clamp(0.35 + ns / 5), false); f.swing = true; f.from.copy(f.pos); f.fromYaw = f.yaw; }
      if (f.swing) {
        f.t = inSwing ? ph / sw : 1; const e = smooth(0, 1, f.t), rem = ((1 - f.t) * sw + g.duty * 0.5) / cyc;
        const ty = this.yaw + this.yawRate * rem * (moving ? 1 : 0), h = this.homeWorld(f, ty); h.x += this.vel.x * rem; h.z += this.vel.z * rem; h.y = heightAt(h.x, h.z);
        f.pos.lerpVectors(f.from, h, e); f.yaw = f.fromYaw + wrapAngle(ty - f.fromYaw) * e;
        f.lift = Math.sin(Math.PI * Math.pow(f.t, 0.8)) * g.lift; f.pos.y += f.lift;
        if (!inSwing) {
          f.swing = false; f.lift = 0; f.pos.y = heightAt(f.pos.x, f.pos.z); const w = clamp(0.35 + ns / 5, 0, 1) * (want === 'sneak' ? 0.35 : 1);
          this.bodyY.v -= (want === 'run' ? 0.30 : 0.36) * w; this.pitch.v += (i < 2 ? 0.16 : -0.12) * w; f.press.v += 2 * w;
          this.bus.emit('footstep', { surface: pondDist(f.pos.x, f.pos.z) < 0.1 ? 'water' : 'earth', weight: w, x: f.pos.x, z: f.pos.z }); this.onStep?.(f.pos.x, f.pos.z, f.yaw, w, true);
        }
      }
      f.press.step(0, dt);
    });
    // ---- body rides on the feet
    const avg = this.feet.reduce((a, f) => a + f.pos.y - f.lift, 0) / 4; this.pos.y = damp(this.pos.y, avg, 10, dt);
    const fy = (this.feet[0]!.pos.y - this.feet[0]!.lift + this.feet[1]!.pos.y - this.feet[1]!.lift) / 2, hy = (this.feet[2]!.pos.y - this.feet[2]!.lift + this.feet[3]!.pos.y - this.feet[3]!.lift) / 2;
    const mv = smooth(0.1, 1, real), w2 = this.phase * Math.PI * 2, breathe = Math.sin(this.time * 1.5), idle = 1 - mv;
    // the stride's own rhythm is added after the springs: at a run it is ~5 Hz and they would swallow it. Highest while no foot is down.
    const beat = mv * Math.sin(w2 * 2 + 1.1), runny = smooth(0.09, 0.15, g.bob);
    const by = g.bob * lerp(0.8, 0.62, runny) * beat + this.bodyY.step(-g.crouch + idle * 0.008 * breathe, dt);
    const pit = 0.085 * runny * mv * Math.sin(w2 * 2 + 2.6) + this.pitch.step(g.pitch * mv - clamp(accel * 0.012, -0.12, 0.12) - Math.atan2(fy - hy, 1.09) * 0.8 + 0.10 * Math.max(0, -this.neckY) - 0.09 * Math.max(0, this.neckY), dt);
    const shift = idle * Math.sin(this.time * 0.7 + 0.6 * Math.sin(this.time * 0.31)) * 0.075, rol = this.roll.step(g.sway * mv * Math.sin(w2 + 0.4) + shift * 0.6, dt), lea = this.lean.step(-this.yawRate * 0.05 * (0.4 + ns * 0.3), dt);
    const side = g.sway * mv * 0.8 * Math.sin(w2 + 0.4) + shift;
    // ---- write bones, model space (x right-hand side, y up, z forward)
    const qBody = new THREE.Quaternion().setFromEuler(new THREE.Euler(pit, 0, rol + lea, 'YXZ')), piv = V(0, 0.9, -0.1), off = V(side, by, 0);
    // shoulders and hips sink onto whichever foot is carrying them, a beat apart: that is where the weight comes from
    const sink = (a: number, b: number) => { const load = (f: Foot, i: number) => (f.swing ? 0 : Math.sin(Math.PI * clamp(((((this.phase + g.off[i]!) % 1) + 1) % 1 - (1 - g.duty)) / g.duty))); const l = load(this.feet[a]!, a), r = load(this.feet[b]!, b); return { y: -0.075 * mv * Math.max(l, r) * (want === 'run' ? 1.9 : 1.2), roll: 0.11 * mv * (r - l) }; }, sf = sink(0, 1), sh = sink(2, 3); this.sF = damp(this.sF, sf.y, 16, dt); this.rF = damp(this.rF, sf.roll, 14, dt); this.sH = damp(this.sH, sh.y, 16, dt); this.rH = damp(this.rH, sh.roll, 14, dt);
    const Rz = (a: number) => new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), a);
    const carry = (n: string, q: THREE.Quaternion, dy = 0) => { const b = this.b[n]!; b.q.copy(q); b.p.copy(b.p0).sub(piv).applyQuaternion(qBody).add(piv).add(off); b.p.y += dy; return b; };
    this.b.root!.q.identity(); this.b.root!.p.copy(this.b.root!.p0);
    const bend = clamp(this.yawRate * 0.10, -0.25, 0.25), sigh = Math.max(0, Math.sin(clamp((this.time - this.sigh) / 2.6) * Math.PI));
    const Y = (a: number) => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a);
    const pel = carry('pelvis', qBody.clone().multiply(Y(-bend * 0.5 + 0.09 * mv * Math.sin(w2))).multiply(Rz(this.rH)), this.sH); pel.s = 1;
    const spi = carry('spine', qBody.clone().multiply(Rz((this.rF + this.rH) / 2)), (this.sF + this.sH) / 2 + (want === 'run' ? 0.03 * mv * Math.sin(w2 * 2 + 0.6) : 0)); spi.s = 1 + 0.012 * breathe + 0.05 * sigh;
    const che = carry('chest', qBody.clone().multiply(Y(bend * 0.6 - 0.09 * mv * Math.sin(w2))).multiply(Rz(this.rF)), this.sF); che.s = 1 + 0.010 * breathe + 0.035 * sigh;
    // ---- neck: one spring per joint, softer towards the head, so motion travels up it like a whip
    this.neckY = damp(this.neckY, clamp(it.neckY + (it.neckY > 0.3 ? 0 : g.neck), -1, 1), 9, dt); this.neckX = damp(this.neckX, it.neckX, 9, dt);
    if (this.time > this.lookNext) { this.lookNext = this.time + this.rng.range(1.6, 3.8); this.lookAt = this.rng.next() < 0.3 ? 0 : this.rng.range(-0.85, 0.85); this.lookV = this.rng.range(-9, 5); }
    const cs = Math.cos(this.yaw - camYaw); if (cs > 0.25) this.flip = 1; else if (cs < -0.25) this.flip = -1; // neck goes where the mouse goes, whichever way he faces
    const look = this.look.step(this.lookAt * idle * (1 - Math.min(1, Math.abs(it.neckX) * 3)), dt), up = Math.max(0, this.neckY), dn = Math.max(0, -this.neckY);
    const nodV = this.nod.step(this.lookV * idle, dt); const stretch = this.nS.step(1 + 0.80 * up * up + 0.10 * dn + (it.sneak ? 0.04 : 0), dt), qN = new THREE.Quaternion(); let cur = this.b.neck1!; cur.p.copy(cur.p0).sub(this.b.chest!.p0).applyQuaternion(che.q).add(che.p);
    NECK.forEach((n, i) => {
      const lag = w2 * 2 - i * 0.55, walkNod = mv * (want === 'run' ? 12 * Math.sin(lag + 0.7) : want === 'sneak' ? 4.5 * Math.sin(lag) : 7.0 * Math.sin(lag));
      let e = lerp(lerp(POSE_REST[i]!, POSE_UP[i]!, smooth(0, 1, up)), POSE_DOWN[i]!, smooth(0, 1, dn));
      e += (i < 6 ? walkNod - clamp(accel * 0.5, -5, 5) : -walkNod * 0.8) - sigh * 8 * (i / 6 + 0.2) + nodV * (i / 6) + idle * 0.8 * Math.sin(this.time * 0.9 - i * 0.5) - pit * 25 * (i / 6) + this.clear;
      const E = this.nE[i]!.step(e, dt) + runny * mv * (i < 6 ? 5.5 : -9) * Math.sin(w2 * 2 - 0.4 - i * 0.45), y = this.nY[i]!.step((this.neckX * this.flip * 1.75 + look * 0.9) * smooth(-0.6, 6, i + 1) + this.yawRate * 0.10 * (i / 6), dt), rest = POSE_REST[i]! * deg;
      qN.setFromEuler(new THREE.Euler(-(E * deg - rest), y, (rol + lea) * (1 - i / 6) * 0.7, 'YXZ'));
      const b = this.b[n]!; if (i > 0) { const pr = this.b[NECK[i - 1]!]!; b.p.copy(b.p0).sub(pr.p0).multiplyScalar(stretch).applyQuaternion(pr.q).add(pr.p); }
      b.q.copy(qN); b.s = i < 6 ? 1 / Math.sqrt(lerp(1, stretch, 0.55)) : 1; cur = b;
    });
    { // never plough the ground with his chin
      const h = this.b.head!.p, c0 = Math.cos(this.yaw), s0 = Math.sin(this.yaw), hx = this.pos.x + h.x * c0 + (h.z + 0.4) * s0, hz = this.pos.z - h.x * s0 + (h.z + 0.4) * c0, room = this.pos.y + h.y - Math.max(heightAt(hx, hz), pondDist(hx, hz) < 0 ? -0.16 : -9);
      this.clear = clamp(this.clear + (0.66 - room) * 55 * dt, 0, 34);
    }
    // ---- tail: heavy pendulum, reacts to turns, flicks when bored
    if (this.time > this.flick) { this.flick = this.time + this.rng.range(3, 8); this.tY[2]!.v += this.rng.range(-1, 1) > 0 ? 4 : -4; this.tY[4]!.v += 5; }
    let pt = this.b.pelvis!; TAIL.forEach((n, i) => {
      const y = this.tY[i]!.step(this.yawRate * 0.16 * (i + 1) * 0.8 + mv * 0.13 * (i + 1) * 0.5 * Math.sin(w2 - i * 0.6) + idle * 0.03 * i * Math.sin(this.time * 0.8 - i * 0.7), dt);
      const e = 0.10 * runny * mv * Math.sin(w2 * 2 - 0.6 - i * 0.8) + this.tE[i]!.step(-by * 0.5 - (want === 'run' ? -0.16 : want === 'sneak' ? -0.05 : 0) * (i > 0 ? 1 : 0.5) + mv * (want === 'run' ? 0.13 : 0.06) * Math.sin(w2 * 2 - i * 0.8), dt);
      const b = this.b[n]!; b.p.copy(b.p0).sub(pt.p0).applyQuaternion(pt.q).add(pt.p); b.q.copy(this.b.pelvis!.q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(e, y, 0, 'YXZ'))); pt = b;
    });
    // ---- legs: two-bone IK from body to planted foot, with a little cartoon stretch
    const c = Math.cos(-this.yaw), s = Math.sin(-this.yaw);
    LEGS.forEach((l, i) => {
      const f = this.feet[i]!, th = this.b['thigh_' + l]!, sh = this.b['shin_' + l]!, fo = this.b['foot_' + l]!, par = i < 2 ? this.b.chest! : this.b.pelvis!;
      const wx = f.pos.x - this.pos.x, wz = f.pos.z - this.pos.z, lx = wx * c + wz * s, lz = -wx * s + wz * c;
      const heel = f.swing ? Math.sin(Math.PI * f.t) * (want === 'sneak' ? 0.34 : 0.32) * (f.t < 0.5 ? 1 : 0.3) : 0;
      const ank = V(lx, f.pos.y - this.pos.y + fo.p0.y, lz), hip = V().copy(th.p0).sub(par.p0).applyQuaternion(par.q).add(par.p);
      const L1 = th.p0.distanceTo(sh.p0), L2 = sh.p0.distanceTo(fo.p0), d = V().subVectors(ank, hip), len = d.length(), ext = clamp(len / ((L1 + L2) * 0.93), 0.72, 9) < 1 ? clamp(len / ((L1 + L2) * 0.93), 0.72, 1) : Math.max(1, len / ((L1 + L2) * 0.995)) /* pillar legs squash and stretch; the knee only ever bends a little */, a = L1 * ext, b2 = L2 * ext;
      const dir = d.clone().normalize(), ca = clamp((a * a + len * len - b2 * b2) / (2 * a * len), -1, 1), sa = Math.sqrt(1 - ca * ca), pole = V(0, 0, i < 2 ? -1 : 1).addScaledVector(dir, -dir.z * (i < 2 ? -1 : 1)).normalize();
      const knee = hip.clone().addScaledVector(dir, a * ca).addScaledVector(pole, a * sa), aim = (from: THREE.Vector3, to: THREE.Vector3, r0: THREE.Vector3, r1: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(V().subVectors(r1, r0).normalize(), V().subVectors(to, from).normalize());
      const fy2 = Y(wrapAngle(f.yaw - this.yaw));
      th.p.copy(hip); th.q.copy(aim(hip, knee, th.p0, sh.p0)); sh.p.copy(knee); sh.q.copy(aim(knee, ank, sh.p0, fo.p0));
      fo.p.copy(ank); fo.q.copy(fy2).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), heel)); fo.s = 1 + f.press.x * 0.35; th.s = 1; sh.s = clamp(1 / Math.sqrt(ext), 0.94, 1.12);
    });
    // ---- face: slow, reluctant blinks. Nothing else moves; that is the joke.
    if (this.time > this.blink + 0.42) { if (this.time > this.blinkT) { this.blink = this.time; this.blinkT = this.time + this.rng.range(2.2, 5.5); this.bus.emit('hero.blink', {}); } }
    if (this.time > this.sighT) { this.sigh = this.time; this.sighT = this.time + this.rng.range(6, 11); if (idle > 0.5) this.bus.emit('hero.sigh', {}); }
    const bt = clamp((this.time - this.blink) / 0.42), shut = Math.sin(Math.PI * Math.pow(bt, 0.7)), lid = clamp(shut * 0.72 - g.lid * (1 - shut) + sigh * 0.10, -0.2, 0.74);
    const hd = this.b.head!; for (const [n, r] of [['lid_L', lid], ['lid_R', lid], ['bag_L', -shut * 0.16], ['bag_R', -shut * 0.16]] as const) {
      const b = this.b[n]!; b.p.copy(b.p0).sub(hd.p0).applyQuaternion(hd.q).add(hd.p); const sd = n.endsWith('L') ? Math.sign(b.p0.x) : Math.sign(b.p0.x);
      b.q.copy(hd.q).multiply(new THREE.Quaternion().setFromAxisAngle(V(Math.cos(50 * deg), 0, -sd * Math.sin(50 * deg)).normalize(), r));
    }
    this.flush();
  }
  private flush() {
    this.root.matrixWorld.compose(this.pos, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.yaw), V(1, 1, 1)); this.root.matrix.copy(this.root.matrixWorld);
    const t = new THREE.Matrix4(), sc = V();
    for (const n in this.b) { const b = this.b[n]!; t.compose(b.p, b.q, sc.setScalar(b.s)); this.fk.makeTranslation(-b.p0.x, -b.p0.y, -b.p0.z); b.bone.matrixWorld.multiplyMatrices(this.root.matrixWorld, t).multiply(this.fk).multiply(b.rest); }
    const put = (i: number, n: string, r: number, up = 0) => { const v = this.b[n]!.p.clone(); v.y += up; v.applyMatrix4(this.root.matrixWorld); this.spheres[i]!.set(v.x, v.y, v.z, r); return v; };
    put(0, 'pelvis', 0.85, -0.15); put(1, 'spine', 0.95, -0.1); put(2, 'chest', 0.85, 0); put(3, 'neck3', 0.42); put(4, 'neck5', 0.40); this.headPos.copy(put(5, 'head', 0.55, -0.05)); put(6, 'tail2', 0.42);
    LEGS.forEach((l, i) => put(7 + i, 'foot_' + l, 0.42)); put(11, 'tail4', 0.25);
  }
  private collide() {
    for (let n = 0; n < 2; n++) for (const [o, r] of [[0.45, 0.72], [-0.55, 0.72]] as const) {
      const px = this.pos.x + Math.sin(this.yaw) * o, pz = this.pos.z + Math.cos(this.yaw) * o;
      for (const c of this.obstacles) { const dx = px - c.x, dz = pz - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m && d > 1e-4) { this.pos.x += (dx / d) * (m - d); this.pos.z += (dz / d) * (m - d); } }
    }
    const r = Math.hypot(this.pos.x, this.pos.z), lim = WORLD - 3.5; if (r > lim) { this.pos.x *= lim / r; this.pos.z *= lim / r; }
  }
}
