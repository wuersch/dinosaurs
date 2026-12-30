import * as THREE from 'three';
import { ARM, MOUTH, RIM, SHEET, SWAMP } from '../world/lines';
import { ARM_RIM } from '../world/marsh';
import { pageMap } from '../world/outer';
/** Tiling 3D noise, sampled in world or rest space so nothing is ever stuck to the screen. r fbm, g grain, b blotches, a mid */
export function makeNoise() {
  const N = 64,
    d = new Uint8Array(N * N * N * 4),
    lat = (p: number, seed: number) => {
      const a = new Float32Array(p * p * p);
      let s = seed;
      for (let i = 0; i < a.length; i++) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        a[i] = s / 4294967296;
      }
      return a;
    };
  const oct = [4, 8, 16, 32, 64].map((p, i) => ({ p, a: lat(p, 77 + i * 991), b: lat(p, 5 + i * 773) }));
  const S = (a: Float32Array, p: number, x: number, y: number, z: number) => {
    const f = p / N,
      X = x * f,
      Y = y * f,
      Z = z * f,
      i = X | 0,
      j = Y | 0,
      k = Z | 0;
    let u = X - i,
      v = Y - j,
      w = Z - k;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    w = w * w * (3 - 2 * w);
    const i1 = (i + 1) % p,
      j1 = (j + 1) % p,
      k1 = (k + 1) % p,
      g = (q: number, r: number, t: number) => a[(t * p + r) * p + q]!;
    const c0 = (g(i, j, k) * (1 - u) + g(i1, j, k) * u) * (1 - v) + (g(i, j1, k) * (1 - u) + g(i1, j1, k) * u) * v,
      c1 = (g(i, j, k1) * (1 - u) + g(i1, j, k1) * u) * (1 - v) + (g(i, j1, k1) * (1 - u) + g(i1, j1, k1) * u) * v;
    return c0 * (1 - w) + c1 * w;
  };
  let q = 0;
  for (let z = 0; z < N; z++)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const o = oct.map((c) => S(c.a, c.p, x, y, z)),
          e0 = S(oct[0]!.b, 4, x, y, z),
          e1 = S(oct[1]!.b, 8, x, y, z),
          st = (v: number) => Math.max(0, Math.min(255, v * 255));
        d[q++] = st((o[0]! * 0.5 + o[1]! * 0.28 + o[2]! * 0.15 + o[3]! * 0.07 - 0.5) * 1.5 + 0.5);
        d[q++] = st(o[4]! * 0.6 + o[3]! * 0.4);
        d[q++] = st((e0 * 0.65 + e1 * 0.35 - 0.5) * 1.7 + 0.5);
        d[q++] = st((o[1]! * 0.55 + o[2]! * 0.45 - 0.5) * 1.6 + 0.5);
      }
  const t = new THREE.Data3DTexture(d, N, N, N);
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
/** One set of uniform objects shared by every material. */
export const U = {
  uTime: { value: 0 },
  uNoise: { value: null as THREE.Data3DTexture | null },
  uReveal: { value: null as THREE.Texture | null },
  uRevealSize: { value: SHEET.size },
  uRevealMid: { value: new THREE.Vector2(SHEET.x, SHEET.z) },
  uRevealAll: { value: 0 },
  /** how far it is to where the page ends */ uPage: { value: pageMap({ x: SHEET.x, y: SHEET.z }, SHEET.size) as THREE.Texture },
  uSun: { value: new THREE.Vector3(-0.5, 0.78, 0.38).normalize() },
  uShadow: { value: null as THREE.Texture | null },
  uShadowM: { value: new THREE.Matrix4() },
  uShadowH: { value: null as THREE.Texture | null },
  uShadowHM: { value: new THREE.Matrix4() },
  uFocus: { value: new THREE.Vector3() },
  uCam: { value: new THREE.Vector3() },
  uPx: { value: 1 },
  uRes: { value: new THREE.Vector2(1920, 1080) },
  uSph: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, -99, 0, 0)) },
  uWind: { value: 1 },
  /** middle of the swamp, how thick its mist is */ uSwamp: { value: new THREE.Vector3(SWAMP.x, SWAMP.z, 1) },
  /** where the water is wiped away: x, z, radius */ uLens: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** the fisherman's look: x, z, direction, strength; range, how sure he is */ uBeam: { value: new THREE.Vector4(0, 0, 0, 0) },
  uBeamR: { value: new THREE.Vector2(13, 0) },
  /** where his neck breaks the surface: x, z, how much, speed */ uNeck: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** how dark it is where the camera looks: 1 in the hall */ uCave: { value: 0 },
  /** the stove in the kitchen: 1 it burns, 0 out for the night */ uStove: { value: 1 },
  /** 1 while the camera stands far back before the mountain: nothing may stand near the lens */ uAwe: { value: 0 },
  /** the small one's middle, and 1 while he is there: rock in front of him gives way too */ uPal: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** 1 once he is behind the cliff: whatever stands in front of him there lifts off the page */ uGone: { value: 0 },
  /** the flame that throws his shadow: x, y, z, how strongly; what it sees of him */ uFire: {
    value: new THREE.Vector4(0, 0, 0, 0),
  },
  uShadowF: { value: null as THREE.Texture | null },
  uShadowFM: { value: new THREE.Matrix4() },
  /** 1 = no more steam from the warm stones: the egg lies in them */ uBrood: { value: 0 },
  /** seconds since each geyser began */ uBlow: { value: [99, 99, 99, 99] },
  uRip: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, -99, 0)) },
};
export const COMMON = /* glsl */ `
precision highp float; precision highp sampler3D;
uniform vec2 uRevealMid; uniform float uStove,uTime,uRevealSize,uRevealAll,uPx,uWind; uniform sampler3D uNoise; uniform sampler2D uPage,uReveal,uShadow,uShadowH; uniform mat4 uShadowM,uShadowHM; uniform vec3 uSun,uFocus,uCam; uniform vec2 uRes; uniform vec4 uSph[12]; uniform vec4 uRip[10]; uniform vec3 uSwamp; uniform float uCave,uGone,uAwe; uniform vec4 uFire,uPal; uniform sampler2D uShadowF; uniform mat4 uShadowFM; uniform vec4 uLens,uNeck,uBeam; uniform vec2 uBeamR;
/* rotated, so the noise lattice never lines up with the world and blots stay blot-shaped */
const mat3 NR=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6); vec4 nz(vec3 p){return texture(uNoise,NR*p);}
float sat(float x){return clamp(x,0.,1.);}
/* metres to where the page ends, negative beyond */ float pageAt(vec2 xz){return (texture(uPage,(xz-uRevealMid)/uRevealSize+.5).r-.5)*32.;}
/* the edge of the paint wanders, in large bays and small ones; far from the end of the page it is out of the way */ float paintAt(vec2 xz){float d=pageAt(xz); return d>15.?d:d+(texture(uNoise,vec3(xz*.017,.31)).r-.5)*13.+(texture(uNoise,vec3(xz*.075,.62)).a-.5)*3.;}
/* the last few metres before that take no colour */ float revealAt(vec2 xz){return max(uRevealAll,texture(uReveal,(xz-uRevealMid)/uRevealSize+.5).r)*smoothstep(-1.,6.,paintAt(xz));}
/* how far the colour has come at the mouth of the cave */
float mouthAt(){return revealAt(vec2(${MOUTH.x.toFixed(1)},${(MOUTH.z + 3).toFixed(1)}));}
/* px per world unit at a point: uPx is px per unit at distance 1 */
float pxAt(vec3 w){return uPx/max(1.,distance(w,uCam));}
`;
export const FRAG =
  COMMON +
  /* glsl */ `
layout(location=0) out highp vec4 oWash; layout(location=1) out highp vec4 oInk;
/* the picture is spent on the hero's surroundings; far away only outline and a breath of wash remain */
float farAt(vec3 w){vec2 d=w.xz-uFocus.xz; d.y*=d.y<0.?.82:1.15; return length(d);}
float marsh(vec2 p){float k=1.-smoothstep(${RIM[0].toFixed(1)},${RIM[1].toFixed(1)},distance(p,uSwamp.xy)); if(p.x>${(ARM[0]!.x - 7).toFixed(1)}&&p.y<${(ARM[0]!.z + 7).toFixed(1)}){ /* the arm by which its water leaves */ float d=99.; ${ARM.slice(
    1,
  )
    .map((b, i) => {
      const a = ARM[i]!,
        v = (n: number) => n.toFixed(2);
      return `{vec2 a=vec2(${v(a.x)},${v(a.z)}),b=vec2(${v(b.x)},${v(b.z)})-a;d=min(d,distance(p-a,b*clamp(dot(p-a,b)/dot(b,b),0.,1.)));}`;
    })
    .join('')} k=max(k,1.-smoothstep(${ARM_RIM[0].toFixed(1)},${ARM_RIM[1].toFixed(1)},d)); } return k;}
/* mist over the swamp is bare paper: banks that lie low, drift, and leave him alone */
float mist(vec3 w){float k=marsh(w.xz)*uSwamp.z; if(k<=0.)return 0.; float b=texture(uNoise,vec3(w.x*.021+uTime*.0035,.37+uTime*.002,w.z*.062)).b, e=texture(uNoise,vec3(w.x*.09-uTime*.004,.6,w.y*.16+w.z*.12)).a; return min(k,1.)*smoothstep(.44,.60,b+(e-.5)*.24+(k-1.)*.2)*smoothstep(7.,13.,farAt(w))*(1.-smoothstep(1.4,3.6,w.y+(e-.5)*2.));}
/* uRevealAll: ?coloured, to look at a place with all its paint */
/* before it ends the paint gets thin */ float washFade(vec3 w,float n){return (.30+.70*smoothstep(3.,9.,paintAt(w.xz)))*max(uRevealAll,1.-smoothstep(9.2,22.,farAt(w)*(1.-.16*marsh(w.xz))+(n-.5)*10.))*(1.-.80*mist(w));}
/* the cone from the camera to him: not even a faint outline crosses it */
bool thru(vec3 w,vec3 b,float r,float n){vec3 a=uCam,d=b-a; float t=dot(w-a,d)/dot(d,d); if(t>.90||t<0.)return false; return length(w-a-d*t)<(r+(n-.5)*.7)*smoothstep(.95,.8,t);}
bool peek(vec3 w,float n){return thru(w,uSph[1].xyz+vec3(0.,.6,0.),1.75,n)||(uPal.w>.5&&thru(w,uPal.xyz,1.45,n));}
/* and what stands right behind him is kept pale, so his outline always has rest around it */
float behind1(vec3 w,float n,vec3 b,float r){vec3 a=uCam,d=b-a; float t=dot(w-a,d)/dot(d,d); if(t<1.02)return 0.; return (1.-smoothstep(r*.38,r,length(w-a-d*t)/t+(n-.5)*1.4))*smoothstep(1.02,1.12,t);}
float behind(vec3 w,float n){return max(behind1(w,n,uSph[1].xyz+vec3(0.,.9,0.),3.4),behind1(w,n,uSph[5].xyz,2.6));}
/* the middle distance is one quiet mass: contrast there closes up */
float calm(vec3 w){return smoothstep(5.,12.,farAt(w));}
/* and the ink runs dry a little later */ float dry(vec3 w,float n){return smoothstep(-12.,1.,pageAt(w.xz)+(n-.5)*8.);}
float inkFade(vec3 w,float n){return dry(w,n)*max(uRevealAll,1.-.93*smoothstep(12.,33.,farAt(w)+(n-.5)*6.))*(1.-.86*mist(w));}
float shadowTap(sampler2D m,mat4 M,vec4 p,float ts,float bias){
  vec3 c=(M*p).xyz*.5+.5; if(any(lessThan(c,vec3(0.)))||any(greaterThan(c,vec3(1.))))return 0.;
  float r=0.; vec2 t=vec2(ts); for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*t*1.1; r+=step(texture(m,c.xy+o).r+bias,c.z);} return r*.25;
}
float shadowAt(vec3 w,float n){
  vec4 p=vec4(w+vec3(n-.5,0.,.5-n)*.22,1.); return max(shadowTap(uShadow,uShadowM,p,1./2048.,.0012),shadowTap(uShadowH,uShadowHM,p,1./1024.,.0022))*(1.-uCave);
}
/* how deep inside the rock a place lies */ float inRock(vec3 w){ float x=clamp(w.x,14.,27.5); float k=1.-smoothstep(7.8,10.6,length(vec2(w.x-x,(w.z+98.)*(w.z<-98.?.7:1.)))); /* a pool of light round each fire */ float d=distance(w.xz,vec2(20.5,-94.5))*.82; d+=(nz(w*.3).r-.5)*1.6; /* and in the tunnel, less and less towards its end */ k=max(k,(1.-smoothstep(3.,4.6,abs(w.z+98.)))*smoothstep(27.,30.,w.x)*(1.-smoothstep(39.,47.,w.x+(nz(w*.2).a-.5)*4.))); return k*(1.-.55*smoothstep(4.6,4.1,d)-.40*smoothstep(2.6,2.2,d)); }
/* by firelight: his true outline, thrown from the flame over the floor and up the wall. The edge is a brush's, not a lamp's */
float fireShade(vec3 w,float n,float g){ if(uFire.w<.02) return 0.; vec4 c=uShadowFM*vec4(w,1.); if(c.w<.2) return 0.; vec2 u=c.xy/c.w*.5+.5+(vec2(n,g)-.5)*.0055; if(any(lessThan(u,vec2(.01)))||any(greaterThan(u,vec2(.99)))) return 0.; float z=c.z/c.w*.5+.5, r=0.; for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*.0007; r+=step(texture(uShadowF,u+o).r+.0008,z);} return smoothstep(.35,.65,r*.25)*uFire.w; }
/* hatching anchored to the surface. Spacing doubles with distance in blended steps, so lines never crawl or turn to noise */
float hatch(vec3 p,vec3 dir,float px,float dens,float n){
  float want=11.*uRes.y/1080./px, lv=log2(want/.05), f=fract(lv), o=0., nzl=texture(uNoise,p*.13+.7).a;
  for(int i=0;i<2;i++){float sp=.05*exp2(floor(lv)+float(i)); float c=dot(p,dir)/sp+(nzl-.5)*1.1; float fw=fwidth(c); float d=abs(fract(c)-.5);
    float gap=smoothstep(.30,.42,texture(uNoise,p*.9+floor(c)*.137).a+dens*.25); float w=(.040+.085*dens); float l=(1.-smoothstep(w-fw,w+fw,.5-d))*gap*(1.-smoothstep(.35,.7,fw)); o+=l*(i==0?1.-f:f);}
  return sat(o*1.25);
}
/* colour arriving: r is the reveal field, returns density multiplier; wet front is darker */
float soak(float dens,float rv){return min(dens*rv,dens*min(rv,1.)+.22);}
float washIn(float r,float n){float e=r*1.5-.25+(n-.5)*.62; float w=smoothstep(.36,.46,e); return w*(1.+1.1*(1.-smoothstep(.40,.80,e)));}
void put(vec3 col,float dens,float ink,vec4 n,float hero){
  oWash=vec4(col,sat(dens*.5)); oInk=vec4(1.-sat(ink),n.a,n.r,hero);}
`;
type Opt = {
  vert: string;
  frag: string;
  defines?: Record<string, unknown>;
  side?: THREE.Side;
  uniforms?: Record<string, THREE.IUniform>;
  offset?: number;
  stroke?: boolean;
};
export const mat = (o: Opt) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: COMMON + o.vert,
    fragmentShader: FRAG + o.frag,
    defines: o.defines ?? {},
    side: o.side ?? THREE.FrontSide,
    uniforms: { ...U, ...o.uniforms },
    ...(o.stroke
      ? {
          transparent: true,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendEquation: THREE.MinEquation,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
        }
      : {}),
    polygonOffset: !!o.offset,
    polygonOffsetFactor: o.offset ?? 0,
    polygonOffsetUnits: o.offset ?? 0,
  });
export const depthMat = (vert: string, defines: Record<string, unknown> = {}, uniforms: Record<string, THREE.IUniform> = {}) =>
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: COMMON + vert,
    fragmentShader: 'precision highp float; out vec4 c; void main(){c=vec4(1.);}',
    defines,
    uniforms: { ...U, ...uniforms },
    side: THREE.DoubleSide,
    colorWrite: false,
  });
