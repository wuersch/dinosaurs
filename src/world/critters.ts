import * as THREE from 'three';
import { Rng, clamp, damp, wrapAngle } from '../core/rng';
import type { Bus } from '../core/events';
import { Pen } from './plants';
import { heightAt, openness, pondDist } from './terrain';
import { U, mat } from '../render/glsl';
/** Small birds that peck about, and butterflies. Birds judge him by speed: sneaking really works on them.
 * They belong to the day: at dusk one after the other flies off to the forest, and in the morning they come back the same way. */
interface C {
  x: number;
  y: number;
  z: number;
  yaw: number;
  t: number;
  mode: 0 | 1;
  hx: number;
  hz: number;
  ph: number;
  vy: number;
  hop: number;
  /** here, on its way out, or gone for the night */ day: 'here' | 'leaving' | 'gone';
  /** the hours at which it leaves and returns, and which way it flies */ out: number;
  back: number;
  way: number;
}
/** so far from him nobody sees one come or go; and from here the nest is out of sight altogether */
const UNSEEN = 30,
  FAR = 60;
/** the birds sleep in the forest west of the nest */ const ROOST = -1.9;
const VERT = /* glsl */ `in vec4 aLeaf,aInfo,iPos,iRot; out vec4 vL,vI; out vec3 vW,vN; void main(){ vL=aLeaf;vI=aInfo; vec3 p=position; float side=sign(p.x); if(aInfo.y>.5){ float a=iRot.y*side; float x=abs(p.x); p.x=side*x*cos(iRot.y); p.y+=x*sin(iRot.y); } if(aInfo.y<-.5){ float a=iRot.z; vec3 q=p-vec3(0.,.16,.05); p=vec3(q.x,q.y*cos(a)-q.z*sin(a),q.y*sin(a)+q.z*cos(a))+vec3(0.,.16,.05); }
 p*=iPos.w; float c=cos(iRot.x),s=sin(iRot.x); p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c); vW=p+iPos.xyz; vN=normal; vN.xz=vec2(normal.x*c+normal.z*s,-normal.x*s+normal.z*c); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const FR = /* glsl */ `in vec4 vL,vI; in vec3 vW,vN; void main(){ float K=uRes.y/1080.; vec4 m=nz(vW*.7); float hw=1./max(fwidth(vL.x),1e-4); float e=(1.-abs(vL.x))*hw; float w=min(1.25*K,.35*hw); float ink=1.-smoothstep(w-.5,w+.5,e); if(vI.w>.5) ink=1.-smoothstep(.22,.42,abs(dot(normalize(vN),normalize(uCam-vW)))); vec3 c=vI.z<.5?vec3(.95,.88,.66):vI.z<1.5?vec3(.62,.72,.74):vI.z<2.5?vec3(.36,.52,.60):vec3(.2); float rv=.35+.65*sat(washIn(revealAt(vW.xz),.5)); put(c,(.45+.4*step(vL.y,.45))*rv*washFade(vW,.5),(vI.z>2.5?1.:ink)*inkFade(vW,.5),m,0.); }`;
export class Critters {
  private birds: C[] = [];
  private flies: C[] = [];
  private bg: THREE.InstancedBufferGeometry;
  private fg: THREE.InstancedBufferGeometry;
  constructor(
    scene: THREE.Scene,
    private bus: Bus,
    private r: Rng,
    /** a die of its own, so that the evening changes nothing by day */ eve: Rng,
  ) {
    const b = new Pen(),
      sx: [number, number, number] = [1, 0, 0]; // bird: body, head, beak, legs, tail, wings

    b.tube(
      [
        [0, 0.13, -0.17],
        [0, 0.14, -0.13],
        [0, 0.155, -0.05],
        [0, 0.17, 0.03],
        [0, 0.2, 0.09],
        [0, 0.22, 0.12],
      ],
      [0.004, 0.05, 0.092, 0.092, 0.055, 0.004],
      16,
      1,
      1,
      0.2,
    );
    b.tube(
      [
        [0, 0.235, 0.04],
        [0, 0.245, 0.06],
        [0, 0.25, 0.1],
        [0, 0.245, 0.14],
        [0, 0.24, 0.155],
      ],
      [0.004, 0.045, 0.062, 0.04, 0.004],
      14,
      0,
      1,
      0.7,
    );
    b.tube(
      [
        [0, 0.243, 0.145],
        [0, 0.236, 0.23],
      ],
      [0.016, 0.001],
      5,
      3,
      1,
      0.1,
    );
    b.blade(
      [
        [0, 0.14, -0.13],
        [0, 0.17, -0.23],
        [0, 0.2, -0.32],
      ],
      [0.03, 0.036, 0.045],
      sx,
      0.1,
      { pal: 2, fold: 0, flutter: 0 },
    );
    for (const s of [-1, 1]) {
      b.blade(
        [
          [s * 0.035, 0.12, 0],
          [s * 0.04, 0, 0.01],
          [s * 0.04, 0.002, 0.06],
        ],
        [0.007, 0.007, 0.004],
        sx,
        0.1,
        { pal: 3, fold: 0, flutter: 0 },
      );
      const c: [number, number, number][] = [
        [s * 0.05, 0.19, 0],
        [s * 0.14, 0.19, 0.015],
        [s * 0.24, 0.19, 0],
        [s * 0.34, 0.19, -0.06],
      ];
      b.blade(c, [0.07, 0.085, 0.062, 0.008], [0, 0, 1], 0.5, { pal: 2, fold: 0, flutter: 0 });
    }
    const isWing = (P: Pen, minX: number) => {
      for (let i = 0; i < P.p.length / 3; i++)
        P.f[i * 4 + 1] =
          Math.abs(P.p[i * 3]!) > minX && Math.abs(P.n[i * 3 + 1]!) > 0.9 && P.l[i * 4 + 2] === 0.5
            ? 1
            : P.p[i * 3 + 2]! > 0.045 && P.p[i * 3 + 1]! > 0.2
              ? -1
              : 0;
    };
    isWing(b, 0.04);
    const f = new Pen();
    for (const s of [-1, 1]) {
      f.blade(
        [
          [s * 0.004, 0, 0.03],
          [s * 0.035, 0, 0.055],
          [s * 0.075, 0, 0.075],
          [s * 0.115, 0, 0.09],
          [s * 0.135, 0, 0.095],
        ],
        [0.012, 0.045, 0.062, 0.045, 0.006],
        [0, 0, 1],
        0.5,
        { pal: 0, fold: 0 },
      );
      f.blade(
        [
          [s * 0.004, 0, -0.01],
          [s * 0.03, 0, -0.03],
          [s * 0.06, 0, -0.055],
          [s * 0.088, 0, -0.075],
        ],
        [0.01, 0.04, 0.045, 0.006],
        [0, 0, 1],
        0.5,
        { pal: 1, fold: 0 },
      );
    }
    for (let i = 0; i < f.p.length / 3; i++) f.f[i * 4 + 1] = 1;
    const mk = (P: Pen, n: number) => {
      const g = P.build();
      g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('iRot', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
      g.instanceCount = n;
      const m = new THREE.Mesh(g, mat({ vert: VERT, frag: FR, side: THREE.DoubleSide }));
      m.frustumCulled = false;
      scene.add(m);
      return g;
    };
    for (let i = 0; i < 6; i++) {
      const [x, z] = this.spot(4, 13);
      this.birds.push({
        x,
        y: heightAt(x, z),
        z,
        yaw: r.range(0, 6),
        t: r.range(0, 2),
        mode: 0,
        hx: x,
        hz: z,
        ph: r.range(0, 9),
        vy: 0,
        hop: 0,
        day: 'here',
        /* in twos and threes */ out: 18.75 + Math.floor(i / 2) * 0.24 + eve.range(0, 0.07),
        back: 5.7 + Math.floor(i / 2) * 0.28 + eve.range(0, 0.07),
        way: ROOST + eve.range(-0.3, 0.3),
      });
    }
    for (let i = 0; i < 6; i++) {
      const [x, z] = this.spot(2, 16);
      this.flies.push({ x, y: 1, z, yaw: 0, t: 0, mode: 0, hx: x, hz: z, ph: r.range(0, 60), vy: 0, hop: 0, day: 'here', out: eve.range(18.5, 19.2), back: eve.range(6.1, 6.9), way: eve.range(0, 6.283) });
    }
    this.bg = mk(b, 6);
    this.fg = mk(f, 6);
  }
  private spot(a: number, b: number): [number, number] {
    for (let i = 0; i < 200; i++) {
      const t = this.r.range(0, 6.283),
        d = this.r.range(a, b),
        x = Math.cos(t) * d,
        z = Math.sin(t) * d;
      if (openness(x, z) > 0.75 && pondDist(x, z) > 0.4) return [x, z];
    }
    return [5, 0];
  }
  /** where each of them lives */ get homes() {
    return [...this.birds, ...this.flies].map(({ hx, hz }) => ({ hx, hz }));
  }
  private clock = -99;
  /** Who belongs here at this hour. After a jump of the clock, or when he is far away, nobody has to be seen flying */
  private evening(clock: number, hx: number, hz: number) {
    const jump = Math.min(Math.abs(clock - this.clock), 24 - Math.abs(clock - this.clock)) > 0.2,
      far = jump || Math.hypot(hx, hz) > FAR;
    this.clock = clock;
    for (const [all, high] of [[this.birds, 7], [this.flies, 2.5]] as const)
      for (const c of all) {
        const home = clock >= c.back && clock < c.out,
          sx = Math.sin(c.way),
          sz = Math.cos(c.way);
        if (home && c.day !== 'here') {
          if (c.day === 'gone' && !far) {
            /* from outside the picture */ let d = 18;
            while (Math.hypot(c.hx + sx * d - hx, c.hz + sz * d - hz) < UNSEEN) d += 1;
            c.x = c.hx + sx * d;
            c.z = c.hz + sz * d;
            c.y = heightAt(c.x, c.z) + high;
          } else if (far) {
            c.x = c.hx;
            c.z = c.hz;
            c.y = heightAt(c.x, c.z);
          }
          c.day = 'here';
          if (all === this.birds) {
            c.mode = far ? 0 : 1;
            c.t = far ? 1 : 0;
          }
        } else if (!home && c.day === 'here') {
          c.day = 'leaving';
          c.vy = all === this.birds ? 2.6 : 0.5;
        }
        if (c.day === 'leaving' && (far || Math.hypot(c.x - hx, c.z - hz) > UNSEEN)) c.day = 'gone';
      }
  }
  update(dt: number, time: number, hx: number, hz: number, sp: number, sneaking: boolean, clock: number) {
    this.evening(clock, hx, hz);
    const eye = U.uCam.value as THREE.Vector3,
      P = this.bg.attributes.iPos as THREE.InstancedBufferAttribute,
      R = this.bg.attributes.iRot as THREE.InstancedBufferAttribute;
    this.birds.forEach((c, i) => {
      const d = Math.hypot(c.x - hx, c.z - hz),
        fear = sneaking ? 1.7 : 2.3 + sp * 0.75;
      let flap = -1.25,
        head = 0;
      c.t -= dt;
      if (c.day === 'gone') {
        /* asleep in the forest */
      } else if (c.day === 'leaving') {
        c.yaw += wrapAngle(c.way - c.yaw) * Math.min(1, dt * 3);
        flap = Math.sin(time * 30 + c.ph * 6) * 0.9 + 0.15;
        c.x += Math.sin(c.yaw) * dt * 5;
        c.z += Math.cos(c.yaw) * dt * 5;
        c.vy = damp(c.vy, c.y - heightAt(c.x, c.z) > 6.5 ? 0 : 1.5, 1.5, dt);
        c.y += c.vy * dt;
      } else if (c.mode === 0) {
        if (d < fear) {
          c.mode = 1;
          c.t = 2.4;
          const a = Math.atan2(c.x - hx, c.z - hz) + this.r.range(-0.5, 0.5);
          c.yaw = a;
          [c.hx, c.hz] = this.spot(5, 15);
          c.vy = 3.6;
          this.bus.emit('critter.flee', { kind: 'bird', x: c.x, z: c.z });
        } else {
          if (c.t < 0) {
            c.t = this.r.range(0.5, 2.2);
            if (this.r.next() < 0.5) {
              c.yaw += this.r.range(-1.2, 1.2);
              c.hop = 0.26;
            }
            c.ph = this.r.next();
          }
          if (c.hop > 0) {
            c.hop -= dt;
            const nx = c.x + Math.sin(c.yaw) * dt * 1.1,
              nz = c.z + Math.cos(c.yaw) * dt * 1.1;
            if (openness(nx, nz) > 0.6 && pondDist(nx, nz) > 0.3) {
              c.x = nx;
              c.z = nz;
            }
          }
          for (const o of this.birds)
            if (o !== c && o.mode === 0) {
              const ox = c.x - o.x,
                oz = c.z - o.z,
                od = Math.hypot(ox, oz);
              if (od < 0.9) {
                c.x += (ox / (od + 0.01)) * dt;
                c.z += (oz / (od + 0.01)) * dt;
              }
            }
          c.y = heightAt(c.x, c.z) + Math.max(0, Math.sin((Math.max(0, c.hop) / 0.26) * Math.PI)) * 0.09;
          head = c.ph > 0.45 && c.hop <= 0 ? Math.max(0, Math.sin(time * 9)) * 0.9 : 0;
        }
      } else {
        flap = Math.sin(time * 34 + c.ph * 6) * 0.9 + 0.15;
        if (c.t > 0) {
          c.x += Math.sin(c.yaw) * dt * 4.6;
          c.z += Math.cos(c.yaw) * dt * 4.6;
          c.vy = damp(c.vy, 1.2, 1.5, dt);
          c.y += c.vy * dt;
        } else {
          const dx = c.hx - c.x,
            dz = c.hz - c.z,
            l = Math.hypot(dx, dz);
          c.yaw = Math.atan2(dx, dz);
          const st = Math.min(l, dt * 4);
          c.x += (dx / (l + 1e-4)) * st;
          c.z += (dz / (l + 1e-4)) * st;
          const gy = heightAt(c.x, c.z);
          c.y = damp(c.y, gy + Math.min(3, l * 0.7), 3, dt);
          if (l < 0.15 && c.y - gy < 0.25) {
            if (Math.hypot(c.x - hx, c.z - hz) < 3) [c.hx, c.hz] = this.spot(5, 15);
            else {
              c.mode = 0;
              c.t = 1;
            }
          }
        }
      }
      if (c.mode === 1 && Math.hypot(c.x - hx, c.z - hz) < 3.4) c.y = Math.max(c.y, damp(c.y, 5.2, 5, dt));
      P.setXYZW(
        i,
        c.x,
        c.y,
        c.z,
        (c.day === 'gone' ? 0 : 1.25) * clamp((Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z) - 3.5) / 2) /* never a giant in front of the lens */,
      );
      R.setXYZW(i, c.yaw, flap, head, 0);
    });
    P.needsUpdate = R.needsUpdate = true;
    const p = this.fg.attributes.iPos as THREE.InstancedBufferAttribute,
      q = this.fg.attributes.iRot as THREE.InstancedBufferAttribute;
    this.flies.forEach((c, i) => {
      if (c.day === 'gone') return void p.setW(i, 0);
      if (c.day === 'leaving') {
        /* a butterfly never flies straight */ c.yaw += wrapAngle(c.way + Math.sin(time * 1.3 + c.ph) * 0.9 - c.yaw) * Math.min(1, dt * 3);
        c.x += Math.sin(c.yaw) * dt * 2.1;
        c.z += Math.cos(c.yaw) * dt * 2.1;
        c.y = damp(c.y, heightAt(c.x, c.z) + 3.4 + 0.5 * Math.sin(time * 1.9 + c.ph), 0.35, dt);
        p.setXYZW(i, c.x, c.y, c.z, 1.5);
        q.setXYZW(i, c.yaw, Math.sin(time * 17 + c.ph) * 1.1, 0, 0);
        return;
      }
      const t = time * 0.35 + c.ph,
        tx = c.hx + Math.sin(t) * 2 + Math.sin(t * 2.7) * 0.8,
        tz = c.hz + Math.cos(t * 1.2) * 1.8,
        dx = c.x - hx,
        dz = c.z - hz,
        d = Math.hypot(dx, dz),
        push = Math.max(0, 1.9 - d) * (1 + sp);
      /* back from the forest it flutters, it does not dash */ const way = Math.hypot(tx - c.x, tz - c.z),
        k = Math.min(1, 3 / (way + 1e-4));
      const nx = damp(c.x, c.x + (tx - c.x) * k, 1.2, dt) + (dx / (d + 0.01)) * push * dt * 2,
        nz = damp(c.z, c.z + (tz - c.z) * k, 1.2, dt) + (dz / (d + 0.01)) * push * dt * 2;
      if (dt > 0) c.yaw = Math.atan2(nx - c.x, nz - c.z);
      c.x = nx;
      c.z = nz;
      c.y = damp(c.y, heightAt(nx, nz) + 0.9 + 0.35 * Math.sin(t * 5) + push * 0.8, 3, dt);
      p.setXYZW(i, c.x, c.y, c.z, 1.5);
      q.setXYZW(i, c.yaw, Math.sin(time * 17 + c.ph) * 1.1, 0, 0);
    });
    p.needsUpdate = q.needsUpdate = true;
  }
}
