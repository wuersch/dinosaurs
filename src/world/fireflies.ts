import * as THREE from 'three';
import { Rng, smooth } from '../core/rng';
import { COMMON, U } from '../render/glsl';
import { CAMP, STEPS, SWAMP } from './lines';
import { pageEnd } from './outer';
import { heightAt, openness, pondDist } from './terrain';
/** Fireflies: loose handfuls along the edges of the green, never on the open ground where the butterflies are, and not in the swamp, whose wisps mean something.
 * They are light and not paint, so they are drawn over the finished picture; whatever stands before them hides them. */
interface Fly {
  x: number;
  y: number;
  z: number;
  /** how high it hangs */ up: number;
  size: number;
  ph: number;
  /** seconds from one glow to the next */ beat: number;
  /** the hours at which it comes and goes */ on: number;
  off: number;
}
const CELL = 8.5,
  SEEN = 34,
  MAX = 400;
const VERT = /* glsl */ `uniform sampler2D tDepth,tInk; uniform float uHalo; uniform vec4 uWords; uniform vec2 uKeep; in vec4 iA; in vec2 iB; out vec2 q; out float k; out vec3 at;
void main(){ q=position.xy; at=iA.xyz; k=0.; gl_Position=vec4(2.); vec4 c=projectionMatrix*viewMatrix*vec4(iA.xyz,1.); if(c.w<1.||iB.x<.01) return;
  vec2 uv=c.xy/c.w*.5+.5; float z=c.z/c.w*.5+.5, R=max(iA.w*uPx/c.w,1.5*uRes.y/1080.), seen=0., him=0.;
  for(int i=0;i<9;i++){ vec2 o=vec2(float(i%3),float(i/3))-1.; seen+=step(z,texture(tDepth,uv+o*R*.8/uRes).r); him=max(him,texture(tInk,uv+o*R*2./uRes).a); }
  k=iB.x*seen/9.*mix(.4,1.,revealAt(iA.xz))*smoothstep(1.5,4.,c.w)*(1.-uCave)*(1.-him); k*=mix(1.,smoothstep(.25,.9,k)*mix(.3,1.,smoothstep(5.,13.,c.w)),uHalo);
  /* none comes to rest on a word of the menu */ vec2 w=(abs(uv-uWords.xy)-uWords.zw)*vec2(uRes.x/uRes.y,1.)/uKeep.x; k*=mix(1.,smoothstep(.8,2.2,length(max(w,0.))),uKeep.y); if(k<.01) return;
  gl_Position=vec4((uv+position.xy*R*mix(3.2,iB.y,uHalo)/uRes)*2.-1.,0.,1.); }`;
/* the wide light warms what is painted there: the night wash is lifted off again, with a wandering edge. Bare paper has little to lift, and he keeps his own colour; a light before his body looked like a wound */
const POOL = /* glsl */ `uniform sampler2D tWash,tInk; in vec2 q; in float k; in vec3 at; out vec4 o; void main(){ vec4 n=texture(uNoise,vec3(q*.21+at.xz*.13,at.y*.1)); float r=length(q)+(n.b-.5)*.34+(n.a-.5)*.18; float a=.45*smoothstep(1.,.25,r)+.55*smoothstep(.62,.05,r); vec2 u=gl_FragCoord.xy/uRes; vec4 w=texture(tWash,u); float D=dot(-log(max(w.rgb,.02)),vec3(.667))*w.a; a*=mix(.32,1.,smoothstep(.05,.4,D))*(1.-.85*texture(tInk,u).a); o=vec4(vec3(1.25,.60,.04)*a*k*.62,1.); }`;
const SPARK = /* glsl */ `in vec2 q; in float k; in vec3 at; out vec4 o; void main(){ vec4 n=texture(uNoise,vec3(q*.16+at.xz*.31,at.z*.17)); float r=length(q)*3.2*(1.+(n.a-.5)*.55+(n.r-.5)*.35); float core=smoothstep(1.,.62,r), glow=exp(-r*r*.42)*smoothstep(3.2,2.,r); o=vec4((vec3(1.,.90,.50)*core+vec3(1.,.63,.13)*glow*.62)*k,1.); }`;
export class Fireflies {
  readonly scene = new THREE.Scene();
  readonly all: Fly[] = [];
  private g = new THREE.InstancedBufferGeometry();
  private a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage);
  /** the finished picture's layers */ readonly depth = { value: null as THREE.Texture | null };
  readonly wash = { value: null as THREE.Texture | null };
  readonly ink = { value: null as THREE.Texture | null };
  /** where the menu's words stand; how high a capital is, and how much of the menu is there */ readonly words = { value: new THREE.Vector4() };
  readonly keep = { value: new THREE.Vector2(0.05, 0) };
  /** @param taken where the butterflies and birds of the day live */ constructor(seed: number, taken: { hx: number; hz: number }[]) {
    this.scatter(new Rng(seed + 77), taken);
    this.g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.g.setIndex([0, 1, 2, 0, 2, 3]);
    this.g.setAttribute('iA', this.a);
    this.g.setAttribute('iB', this.b);
    this.g.instanceCount = 0;
    const add = (frag: string, halo: number, src: THREE.BlendingDstFactor, dst: THREE.BlendingDstFactor) => {
      const m = new THREE.Mesh(
        this.g,
        new THREE.ShaderMaterial({
          glslVersion: THREE.GLSL3,
          uniforms: { ...U, tDepth: this.depth, tWash: this.wash, tInk: this.ink, uHalo: { value: halo }, uWords: this.words, uKeep: this.keep },
          vertexShader: COMMON + VERT,
          fragmentShader: COMMON + frag,
          depthTest: false,
          depthWrite: false,
          transparent: true,
          blending: THREE.CustomBlending,
          blendSrc: src,
          blendDst: dst,
          blendSrcAlpha: THREE.ZeroFactor,
          blendDstAlpha: THREE.OneFactor,
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 1 - halo;
      this.scene.add(m);
    };
    add(POOL, 1, THREE.DstColorFactor, THREE.OneFactor);
    add(SPARK, 0, THREE.OneFactor, THREE.OneMinusSrcColorFactor);
  }
  private scatter(r: Rng, taken: { hx: number; hz: number }[]) {
    const good = (x: number, z: number, edge: number) =>
      pageEnd(x, z) > 5 &&
      z > STEPS.z + 14 &&
      pondDist(x, z) > -1 &&
      Math.hypot(x - CAMP.x, z - CAMP.z) > CAMP.r + 1 &&
      Math.hypot(x - SWAMP.x, z - SWAMP.z) > 25 &&
      openness(x, z) < edge &&
      taken.every((c) => Math.hypot(x - c.hx, z - c.hz) > 3);
    for (let i = -8; i < 10; i++)
      for (let j = -8; j < 6; j++) {
        const cx = (i + r.next()) * CELL,
          cz = (j + r.next()) * CELL,
          /* handfuls of very different size, some no more than one or two */ n = r.next() < 0.3 ? 1 + Math.floor(r.next() * 2) : 3 + Math.floor(r.next() * 6),
          wide = r.range(1.6, 4.2),
          hour = r.range(0, 0.7);
        for (let q = 0; q < n; q++) {
          const a = r.range(0, 6.283),
            d = wide * Math.pow(r.next(), 0.7) * (r.next() < 0.2 ? 1.7 : 1),
            x = cx + Math.cos(a) * d,
            z = cz + Math.sin(a) * d,
            big = r.next(),
            fly = {
              x,
              z,
              y: 0,
              up: 0.6 + 2.0 * Math.pow(r.next(), 1.5) + (r.next() < 0.18 ? r.range(0.8, 2.2) : 0),
              size: 0.034 + 0.06 * big * big * big + 0.014 * r.next(),
              ph: r.range(0, 99),
              beat: r.range(5, 9.5),
              on: 20 + hour + r.range(0, 0.7),
              off: 3.9 + r.range(0, 1.1),
            };
          if (!good(x, z, 0.6)) continue;
          fly.y = heightAt(x, z);
          this.all.push(fly);
        }
      }
  }
  update(time: number, clock: number, hx: number, hz: number) {
    let n = 0;
    if (clock > 19.9 || clock < 5.4)
      for (const f of this.all) {
        if (n >= MAX || Math.abs(f.x - hx) > SEEN || Math.abs(f.z - hz) > SEEN) continue;
        /* it climbs out of the grass, and sinks back into it */ const out =
          clock > 12 ? smooth(f.on, f.on + 0.35, clock) : 1 - smooth(f.off, f.off + 0.35, clock);
        if (out <= 0) continue;
        const t = time * 0.16 + f.ph,
          p = (time / f.beat + f.ph) % 1,
          x = f.x + Math.sin(t) * 0.9 + Math.sin(t * 2.3 + f.ph) * 0.35,
          z = f.z + Math.cos(t * 0.83) * 0.9 + Math.sin(t * 1.9) * 0.3,
          /* they drift round him, never through him */ d = Math.hypot(x - hx, z - hz) + 1e-3,
          k = Math.sqrt(d * d + 4.4 * (1 - smooth(3, 6, d))) / d,
          glow = smooth(0, 0.14, p) * (1 - smooth(0.62, 0.9, p));
        this.a.setXYZW(
          n,
          hx + (x - hx) * k,
          f.y + 0.12 + f.up * (0.15 + 0.85 * out) + 0.22 * Math.sin(t * 1.7 + f.ph * 2),
          hz + (z - hz) * k,
          f.size,
        );
        this.b.setXY(n, Math.min(1, out * 2) * glow, 6 + 70 * f.size);
        n++;
      }
    this.g.instanceCount = n;
    this.scene.visible = n > 0;
    this.a.needsUpdate = this.b.needsUpdate = true;
  }
}
