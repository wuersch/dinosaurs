import * as THREE from 'three';
import { settings } from '../core/settings';
import { U, COMMON } from './glsl';
import { OilPainter, type Oil } from './oil';
const QUAD = 'out vec2 vUv; void main(){vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.);}';
export interface Mood {
  paper: string;
  ink: string;
  glaze: string;
  glazeAmt: number;
  deep: string;
  deepAmt: number;
}
/** Colour script for the jungle. Times blend. Mauve belongs to the hero, so no glaze goes near it. */
export const MOODS: [number, Mood][] = [
  [0, { paper: '#dfe5ea', ink: '#1c2233', glaze: '#5f7f9e', glazeAmt: 0.62, deep: '#3f5f86', deepAmt: 0.55 }],
  [5, { paper: '#e6e9ea', ink: '#1d2230', glaze: '#7f9db0', glazeAmt: 0.45, deep: '#5f86a0', deepAmt: 0.35 }],
  [8, { paper: '#fdfbf6', ink: '#17151a', glaze: '#f2dfae', glazeAmt: 0.16, deep: '#a9cfc4', deepAmt: 0.12 }],
  [12, { paper: '#fdfcf9', ink: '#141217', glaze: '#ffffff', glazeAmt: 0.0, deep: '#ffffff', deepAmt: 0 }],
  [16, { paper: '#fcf8ee', ink: '#17141a', glaze: '#f5dca0', glazeAmt: 0.16, deep: '#9cc6bd', deepAmt: 0.2 }],
  [19, { paper: '#fcf3dd', ink: '#231a22', glaze: '#efd08c', glazeAmt: 0.3, deep: '#5d96a0', deepAmt: 0.55 }],
  [21, { paper: '#e2e6ec', ink: '#1d2134', glaze: '#6d86a6', glazeAmt: 0.55, deep: '#46688c', deepAmt: 0.5 }],
  [24, { paper: '#dfe5ea', ink: '#1c2233', glaze: '#5f7f9e', glazeAmt: 0.62, deep: '#3f5f86', deepAmt: 0.55 }],
];
/** The swamp's own light, laid over the hour: greener paper, a sulphur glaze by day, bottle green in the darks. */
const BOG = {
  paper: new THREE.Color('#f1f3dc').convertLinearToSRGB(),
  glaze: new THREE.Color('#d9dc9a').convertLinearToSRGB(),
  deep: new THREE.Color('#4a7f78').convertLinearToSRGB(),
  night: new THREE.Color('#40607c').convertLinearToSRGB(),
  dusk: new THREE.Color('#e8b45c').convertLinearToSRGB(),
  duskPaper: new THREE.Color('#ffe9b8').convertLinearToSRGB(),
};
/** Inside the rock there is no hour: umber paper, firelight, and a dark that is ink all over. */
const DEN = {
  paper: new THREE.Color('#f6ead2').convertLinearToSRGB(),
  ink: new THREE.Color('#16121a').convertLinearToSRGB(),
  glaze: new THREE.Color('#f3cd8f').convertLinearToSRGB(),
  deep: new THREE.Color('#7b5444').convertLinearToSRGB(),
};
export class Pipeline {
  /** the second way of painting, on trial; it does not exist until somebody asks for it */ oil: OilPainter | null = null;
  private hour = 12;
  /** a flame that throws his shadow, or null */ fire: THREE.Vector3 | null = null;
  private shF: THREE.WebGLRenderTarget;
  private fireCam = new THREE.PerspectiveCamera(128, 1, 0.35, 60);
  /** which of the lamps are cold, 0 or 1 */ readonly cold = [0, 0, 0, 0, 0, 0];
  /** 0 anywhere else .. 1 in the swamp */ bog = 0;
  /** anti-aliasing; resize() after a change */ samples: number = settings.aa;
  readonly scene = new THREE.Scene();
  readonly shadowScene = new THREE.Scene();
  readonly sunCam = new THREE.OrthographicCamera(-23, 23, 23, -23, 1, 90);
  private g!: THREE.WebGLRenderTarget;
  private h1!: THREE.WebGLRenderTarget;
  private h2!: THREE.WebGLRenderTarget;
  private sh: THREE.WebGLRenderTarget;
  private shH: THREE.WebGLRenderTarget;
  readonly heroShadow = new THREE.Scene();
  private heroSun = new THREE.OrthographicCamera(-7.5, 7.5, 7.5, -7.5, 1, 50);
  private shAge = 99;
  private shAt = new THREE.Vector3(1e6, 0, 0);
  private shSun = new THREE.Vector3();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private qs = new THREE.Scene();
  private down: THREE.ShaderMaterial;
  private blur: THREE.ShaderMaterial;
  private comp: THREE.ShaderMaterial;
  private paperOff = new THREE.Vector2();
  private paperScale = 1;
  private lastFocus: THREE.Vector3 | null = null;
  private lastDist = 0;
  /** fires in the dark: x, y in pixels, radius in pixels, strength */
  readonly lamps = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 1, 0));
  /** light that lies over the finished picture, hidden by what stands before it */ lights: { scene: THREE.Scene; depth: THREE.IUniform; wash: THREE.IUniform; ink: THREE.IUniform; words: THREE.IUniform<THREE.Vector4>; keep: THREE.IUniform<THREE.Vector2> } | null = null;
  scale = 1;
  /** the menu's paper: where it begins, in parts of the width from the left, and how much of it there is. 9: none */ readonly margin = new THREE.Vector2(9, 0);
  /** where its words stand: middle and half size, in parts of the picture. The drawing keeps clear of them */ readonly words = new THREE.Vector4(0, 0, 1, 1);
  /** how high a capital is, in parts of the height; how dark it is beside the paper, 0..1; and above which height nothing has colour (9: nowhere) */ readonly sheet = new THREE.Vector3(0.05, 0, 9);
  stats = { calls: 0, tris: 0 };
  constructor(readonly r: THREE.WebGLRenderer) {
    r.autoClear = false;
    r.info.autoReset = false;
    this.scene.matrixWorldAutoUpdate = true;
    this.q.frustumCulled = false;
    this.qs.add(this.q);
    this.sh = new THREE.WebGLRenderTarget(2048, 2048, {
      depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType),
    });
    U.uShadow.value = this.sh.depthTexture;
    this.shH = new THREE.WebGLRenderTarget(1024, 1024, {
      depthTexture: new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType),
    });
    U.uShadowH.value = this.shH.depthTexture;
    this.shF = new THREE.WebGLRenderTarget(1536, 1536, {
      depthTexture: new THREE.DepthTexture(1536, 1536, THREE.UnsignedIntType),
    });
    U.uShadowF.value = this.shF.depthTexture;
    const m = (f: string, u: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: QUAD,
        fragmentShader: COMMON + 'in vec2 vUv; out vec4 o;\n' + f,
        uniforms: { ...U, ...u },
        depthTest: false,
        depthWrite: false,
      });
    const t = () => ({ value: null as THREE.Texture | null });
    // washes live in optical density: overlaps multiply like pigment and never like light
    this.down = m(
      /* glsl */ `uniform sampler2D tWash,tInk; void main(){vec2 p=.5/uRes; vec3 a=vec3(0.); float h=0.; for(int i=0;i<4;i++){vec2 u=vUv+vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*p; vec4 w=texture(tWash,u); a+=-log(max(w.rgb,.02))*w.a*2.; h+=texture(tInk,u).a;} o=vec4(a,h)*.25;}`,
      { tWash: t(), tInk: t() },
    );
    this.blur = m(
      /* glsl */ `uniform sampler2D tA; uniform vec2 uD; void main(){vec4 s=texture(tA,vUv)*.2; s+=(texture(tA,vUv+uD*1.4)+texture(tA,vUv-uD*1.4))*.17; s+=(texture(tA,vUv+uD*3.3)+texture(tA,vUv-uD*3.3))*.13; s+=(texture(tA,vUv+uD*5.2)+texture(tA,vUv-uD*5.2))*.07; s+=(texture(tA,vUv+uD*7.2)+texture(tA,vUv-uD*7.2))*.03; o=s;}`,
      { tA: t(), uD: { value: new THREE.Vector2() } },
    );
    const cu = {
      tWash: t(),
      tInk: t(),
      tBlur: t(),
      uPaperT: { value: new THREE.Vector4(0, 0, 1, 0) },
      uPaper: { value: new THREE.Color() },
      uInkC: { value: new THREE.Color() },
      uGlaze: { value: new THREE.Color() },
      uGlazeAmt: { value: 0 },
      uDeep: { value: new THREE.Color() },
      uDeepAmt: { value: 0 },
      uLamp: { value: this.lamps },
      uCold: { value: this.cold },
      uView: { value: 0 },
      uGrain: { value: 1 },
      uMargin: { value: this.margin },
      uWords: { value: this.words },
      uSheet: { value: this.sheet },
    };
    const paper = /* glsl */ `uniform sampler2D tWash,tInk,tBlur; uniform vec4 uPaperT; uniform vec3 uPaper,uInkC,uGlaze,uDeep; uniform float uGlazeAmt,uDeepAmt,uView,uGrain; uniform vec4 uLamp[6]; uniform float uCold[6]; uniform vec2 uMargin; uniform vec4 uWords; uniform vec3 uSheet; float bare=0.;
      /* the sheet travels with the ground under the focus point; zoom crossfades octaves of the same grain */
      float grain(vec2 px){float a=0.; float lz=log2(uPaperT.z), f=fract(lz); for(int i=0;i<2;i++){float s=exp2(-lz+floor(lz)+float(i)); vec2 u=(px*s+uPaperT.xy*exp2(floor(lz)+float(i))); vec4 q=texture(uNoise,vec3(u/ 210.,.37)); vec4 q2=texture(uNoise,vec3(u.yx/ 97.,.81)); a+=(q.g*.62+q2.g*.38+(q.a-.5)*.35)*(i==0?1.-f:f);} return a;}
      vec3 finish(vec3 od,float ink,vec2 px,float hero){float k=1080./uRes.y; float g=mix(.5,grain(px*k),uGrain), gx=mix(.5,grain((px+vec2(1.2,1.2)/k)*k),uGrain); float rel=(gx-g);
        float D=dot(od,vec3(.333)); od*=1.+(.5-g)*1.05*smoothstep(.02,.35,D)*(1.-.35*smoothstep(.8,1.6,D)); /* granulation: pigment settles in the valleys */
        /* firelight is where the night wash was lifted off again, in three hard-edged steps: ember orange at the flame, then ochre, then barely warm */
        float lamp=0., hot=0., cold=0., lit=0.; vec4 bl=texture(uNoise,vec3(px*k/900.,.6)); for(int i=0;i<6;i++) if(uLamp[i].w>0.){ float q=length((px-uLamp[i].xy)*vec2(1.,1.5))/uLamp[i].z+(bl.b-.5)*.5+(g-.5)*.16; lamp=max(lamp,uLamp[i].w*(.55*smoothstep(1.04,.92,q)+.45*smoothstep(.62,.50,q))); hot=max(hot,uLamp[i].w*smoothstep(.25,.17,q)); cold=max(cold,uCold[i]*uLamp[i].w*smoothstep(1.15,.10,q+(bl.r-.5)*.9+(bl.a-.5)*.5)*1.1); lit=max(lit,uLamp[i].w*(.34*smoothstep(1.30,1.16,q)+.34*smoothstep(1.02,.90,q)+.32*smoothstep(.76,.64,q))); }
        float night=uCave*(1.-lit)*(1.-.42*hero)*(1.-bare); hot*=1.-cold; lamp*=1.-.8*cold; /* no light falls on the menu's paper */ hot*=1.-bare; lamp*=1.-bare; cold*=1.-bare;
        float dk=smoothstep(.18,.75,D); od+=(-log(max(uGlaze,.02))*uGlazeAmt*(1.-.55*dk)*(1.-.92*lamp)-log(max(uDeep,.02))*uDeepAmt*dk*(1.-.75*hero)*(1.-.7*lamp))*(.8+.4*g)-log(vec3(1.,.86,.58))*lamp*mix(.30,.75,smoothstep(.6,1.,lamp))*(1.-.6*hero)-log(vec3(1.,.74,.42))*hot*.55*(1.-.8*hero);
        od+=-log(vec3(.115,.140,.200))*night*(.82+.36*g)-log(vec3(.52,.90,.84))*cold*.62*(1.-.5*hero); /* the page turned over: ink all over, and lines scratched out of it */ vec3 inkc=mix(uInkC,vec3(.44,.50,.58),smoothstep(.45,.85,night)*(1.-hero));
        vec3 c=mix(mix(uPaper,vec3(.50,.57,.68),uSheet.y*bare),vec3(1.,.97,.90),lamp*.8)*exp(-od)*(1.+rel*.27); float dry=smoothstep(.30,.46,g+ink*.62); return mix(c,inkc,ink*mix(.80,1.,dry)*.97);}`;
    this.comp = m(
      paper +
        /* glsl */ `
      vec3 odAt(vec2 u){vec4 w=texture(tWash,u); return -log(max(w.rgb,.02))*w.a*2.;}
      void main(){ vec2 px=vUv*uRes, one=1./uRes; float k=uRes.y/1080.; vec4 I=texture(tInk,vUv); I.r=1.-I.r;
        vec2 wob=(I.gb-.5)*vec2(11.,9.)*k*mix(.55,1.,I.a); vec2 u2=vUv+wob*one; vec4 I2=texture(tInk,u2); if(abs(I2.a-I.a)>.5&&I.a>.5) u2=vUv+wob*one*.35; /* the brush misses the line a little */
        vec3 od=odAt(u2); vec4 B=texture(tBlur,vUv+wob*one*.5); float L=dot(od,vec3(.333)), Lb=dot(B.rgb,vec3(.333)); float hero=I.a;
        float rim=clamp((L-Lb)*2.6,-.35,1.); od*=1.+rim*.85;                                /* pigment pools where a wash ends */
        od+=max(B.rgb-od,0.)*(mix(.13,.05,hero)+.30*smoothstep(.10,.5,B.a)*(1.-hero)*smoothstep(.42,.6,I.b))*(.4+1.2*I.g);                                  /* and bleeds a little past it */
        float halo=smoothstep(.02,.42,B.a)*(1.-smoothstep(.2,.6,hero)); od*=1.-.62*halo;      /* the hero is always given some bare paper */
        if(uMargin.x<2.){ /* the menu's paper: the colour draws back from it in three washes, the drawing stays. He keeps his colour, and nobody else (they have less than 1 there) */
          float his=smoothstep(.70,.94,I.a);
          vec4 n1=texture(uNoise,vec3(vUv.y*1.15*vec2(.31,1.),.23+uMargin.x*.12)), n2=texture(uNoise,vec3(px/k/520.,.61)), n3=texture(uNoise,vec3(px/k/90.,.17));
          /* narrow windows have no room for a wide wander */ float e=(vUv.x-uMargin.x)*uRes.x/uRes.y+((n1.b-.5)*.16+(n2.b-.5)*.10)*clamp(uRes.x/uRes.y*.7,.3,1.)+(n3.a-.5)*.012;
          bare=(.30*smoothstep(-.050,-.045,e)+.32*smoothstep(-.026,-.022,e)+.38*smoothstep(-.003,.002,e))*(1.-his);
          od*=(1.+.30*smoothstep(-.11,-.052,e)*(1.-smoothstep(-.052,-.046,e))*(1.-his))*(1.-bare);
          if(uSheet.z<2.){ float up=smoothstep(-.01,.01,vUv.y-uSheet.z+(n2.b-.5)*.05)*(1.-his); od*=1.-up; }
          /* no line comes nearer to the words than most of a capital */ vec2 w=(abs(vUv-uWords.xy)-uWords.zw)*vec2(uRes.x/uRes.y,1.)/uSheet.x; float q=length(max(w,0.))+(n2.b-.5)*.5;
          I.r*=mix(1.,.82*smoothstep(.75,1.7,q),bare); }
        o=vec4(finish(od,I.r,px,hero),1.); if(uView>.5&&uView<1.5)o=texture(tWash,vUv); if(uView>1.5)o=vec4(vec3(I.r),1.);}`,
      cu,
    );
    this.resize();
  }
  /** null: ink and watercolour */ set look(k: Oil | null) {
    if (k && !this.oil) {
      this.oil = new OilPainter(this.r);
      this.oil.resize(this.g.width, this.g.height, this.samples);
    }
    if (this.oil) {
      if (!k && this.oil.kind) this.oil.stop();
      this.oil.kind = k;
      this.oil.setTime(this.hour);
    }
  }
  resize() {
    const w = Math.round(innerWidth * this.r.getPixelRatio() * this.scale),
      h = Math.round(innerHeight * this.r.getPixelRatio() * this.scale);
    this.g?.depthTexture?.dispose();
    for (const x of [this.g, this.h1, this.h2]) x?.dispose();
    this.g = new THREE.WebGLRenderTarget(w, h, {
      count: 2,
      samples: this.samples,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType),
    });
    const half = () => new THREE.WebGLRenderTarget(w >> 1, h >> 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.h1 = half();
    this.h2 = half();
    U.uRes.value.set(w, h);
    this.oil?.resize(w, h, this.samples);
  }
  setTime(h: number) {
    this.hour = h;
    this.oil?.setTime(h);
    h = ((h % 24) + 24) % 24;
    let i = 0;
    while (i < MOODS.length - 2 && MOODS[i + 1]![0] <= h) i++;
    const [a, A] = MOODS[i]!,
      [b, Bm] = MOODS[i + 1]!,
      t = (h - a) / (b - a),
      u = this.comp.uniforms;
    const c = (x: string, y: string) => {
      const p = new THREE.Color(x),
        q = new THREE.Color(y);
      const s = (v: THREE.Color) => v.convertLinearToSRGB();
      return s(p).lerp(s(q), t);
    };
    (u.uPaper!.value as THREE.Color).copy(c(A.paper, Bm.paper));
    (u.uInkC!.value as THREE.Color).copy(c(A.ink, Bm.ink));
    (u.uGlaze!.value as THREE.Color).copy(c(A.glaze, Bm.glaze));
    (u.uDeep!.value as THREE.Color).copy(c(A.deep, Bm.deep));
    u.uDeepAmt!.value = A.deepAmt + (Bm.deepAmt - A.deepAmt) * t;
    u.uGlazeAmt!.value = A.glazeAmt + (Bm.glazeAmt - A.glazeAmt) * t;
    if (this.bog > 0) {
      const day = Math.max(0, 1 - Math.max(0, Math.abs(h - 12.5) - 5) / 1.9),
        k = this.bog * (0.08 + 0.92 * day),
        dark = this.bog * Math.max(0, 1 - Math.min(Math.abs(h), Math.abs(24 - h)) / 4.5),
        rose = this.bog * Math.max(0, 1 - Math.abs(h - 19.1) / 1.5);
      (u.uPaper!.value as THREE.Color).lerp(BOG.paper, 0.8 * k);
      (u.uGlaze!.value as THREE.Color).lerp(BOG.glaze, 0.75 * k);
      (u.uDeep!.value as THREE.Color).lerp(BOG.deep, 0.7 * k);
      u.uGlazeAmt!.value = Math.max(u.uGlazeAmt!.value, 0.24 * k);
      u.uDeepAmt!.value = Math.max(u.uDeepAmt!.value, 0.34 * k);
      (u.uGlaze!.value as THREE.Color).lerp(BOG.night, 0.5 * dark).lerp(BOG.dusk, 0.7 * rose);
      (u.uPaper!.value as THREE.Color).lerp(BOG.duskPaper, 0.6 * rose);
      u.uGlazeAmt!.value += 0.16 * dark + 0.14 * rose;
      u.uDeepAmt!.value += 0.15 * dark + 0.12 * rose;
    }
    if (U.uCave.value > 0) {
      const k = U.uCave.value;
      (u.uPaper!.value as THREE.Color).lerp(DEN.paper, k);
      (u.uInkC!.value as THREE.Color).lerp(DEN.ink, k);
      (u.uGlaze!.value as THREE.Color).lerp(DEN.glaze, k);
      (u.uDeep!.value as THREE.Color).lerp(DEN.deep, k);
      u.uGlazeAmt!.value += (0.2 - u.uGlazeAmt!.value) * k;
      u.uDeepAmt!.value += (0.3 - u.uDeepAmt!.value) * k;
    }
    const az = ((h - 12) / 12) * 1.7;
    const low = Math.min(1, Math.max(0, Math.abs(h - 12) - 3) / 4);
    U.uSun.value.set(-0.42 + az * 0.5, 0.8 - 0.34 * low, 0.36).normalize();
  }
  set grain(v: number) {
    this.comp.uniforms.uGrain!.value = v;
  }
  set view(v: number) {
    this.comp.uniforms.uView!.value = v;
  }
  render(cam: THREE.PerspectiveCamera, focus: THREE.Vector3) {
    const r = this.r;
    r.info.reset();
    cam.updateMatrixWorld();
    const H = U.uRes.value.y;
    U.uPx.value = H / (2 * Math.tan((cam.fov * Math.PI) / 360));
    U.uCam.value.copy(cam.position);
    U.uFocus.value.copy(focus);
    // paper: accumulate the focus point's motion in the picture plane
    const dist = cam.position.distanceTo(focus),
      k = 1080 / (2 * Math.tan((cam.fov * Math.PI) / 360)) / dist,
      e = cam.matrixWorld.elements;
    if (this.lastFocus) {
      const d = focus.clone().sub(this.lastFocus);
      this.paperScale *= k / this.lastDist;
      if (d.length() < 5) {
        this.paperOff.x += ((d.x * e[0]! + d.y * e[1]! + d.z * e[2]!) * k) / this.paperScale;
        this.paperOff.y += ((d.x * e[4]! + d.y * e[5]! + d.z * e[6]!) * k) / this.paperScale;
      }
    }
    this.lastFocus = focus.clone();
    this.lastDist = k;
    while (this.paperScale > 2) this.paperScale /= 2;
    while (this.paperScale < 0.5) this.paperScale *= 2;
    const M = this.sunCam,
      S = U.uSun.value,
      tx = 46 / 2048,
      f = focus;
    if (this.shAt.distanceTo(f) > 2 || !this.shSun.equals(S)) this.shAge = 99;
    /* plants only sway, so their shadow map is redrawn every few frames; his own is redrawn always */ const due = this.shAge >= 4;
    this.shAge++;
    if (due) {
      this.shAge = 0;
      this.shAt.copy(f);
      this.shSun.copy(S);
      M.position.set(Math.round(f.x / tx / 8) * tx * 8, 0, Math.round(f.z / tx / 8) * tx * 8).addScaledVector(S, 40);
      M.lookAt(M.position.x - S.x, M.position.y - S.y, M.position.z - S.z);
      M.updateMatrixWorld();
      M.updateProjectionMatrix();
      U.uShadowM.value.multiplyMatrices(M.projectionMatrix, M.matrixWorldInverse);
      r.setRenderTarget(this.sh);
      r.clear();
      r.render(this.shadowScene, M);
    }
    const A = this.heroSun,
      hp = U.uSph.value[1]!;
    A.position.set(hp.x, hp.y, hp.z).addScaledVector(S, 25);
    A.lookAt(hp.x, hp.y, hp.z);
    A.updateMatrixWorld();
    A.updateProjectionMatrix();
    U.uShadowHM.value.multiplyMatrices(A.projectionMatrix, A.matrixWorldInverse);
    r.setRenderTarget(this.shH);
    r.clear();
    r.render(this.heroShadow, A);
    if (this.fire && U.uFire.value.w > 0.02) {
      const F = this.fireCam;
      F.position.copy(this.fire);
      F.lookAt(hp.x, Math.max(hp.y + 1.6, this.fire.y + 0.35 * Math.hypot(hp.x - this.fire.x, hp.z - this.fire.z)), hp.z);
      F.updateMatrixWorld();
      U.uShadowFM.value.multiplyMatrices(F.projectionMatrix, F.matrixWorldInverse);
      r.setRenderTarget(this.shF);
      r.clear();
      r.render(this.heroShadow, F);
    }
    this.paint(this.scene, cam);
    if (this.lights?.scene.visible) {
      const [wash, ink] = this.g.textures;
      this.lights.depth.value = this.g.depthTexture;
      this.lights.wash.value = wash;
      this.lights.ink.value = ink;
      this.lights.words.value.copy(this.words);
      this.lights.keep.value.set(this.sheet.x, this.margin.y);
      r.render(this.lights.scene, cam);
    }
  }
  /** One scene on plain paper by the light of that hour, whatever the world looks like just now. Nothing of it stays behind: the world's next picture is as if this had not been. */
  portrait(scene: THREE.Scene, cam: THREE.PerspectiveCamera, hour: number) {
    const u = this.comp.uniforms,
      colours = ['uPaper', 'uInkC', 'uGlaze', 'uDeep'].map((n) => u[n]!.value as THREE.Color),
      was = colours.map((c) => c.clone()),
      amounts = [u.uGlazeAmt!, u.uDeepAmt!, U.uCave, U.uShadow, U.uPx] as THREE.IUniform[],
      had = amounts.map((a) => a.value),
      sun = U.uSun.value.clone(),
      eye = U.uCam.value.clone(),
      { bog } = this,
      margin = this.margin.clone(),
      crown = this.sheet.z,
      lit = this.lamps.map((l) => l.w),
      /* the grain lies still, as he does */ paper = [this.paperOff.clone(), this.paperScale] as const;
    if (!this.noShade) {
      this.noShade = new THREE.WebGLRenderTarget(4, 4, { depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
      this.r.setRenderTarget(this.noShade);
      this.r.clear();
    }
    this.bog = U.uCave.value = 0;
    this.margin.set(9, 0);
    this.sheet.z = 9;
    for (const l of this.lamps) l.w = 0;
    U.uShadow.value = this.noShade.depthTexture;
    this.setTime(hour);
    {
      /* on the paper of the morning: that is the bare page's (--paper in index.html), and one is turned into the other */ const light = U.uSun.value.clone();
      this.setTime(8);
      U.uSun.value.copy(light);
    }
    U.uPx.value = U.uRes.value.y / (2 * Math.tan((cam.fov * Math.PI) / 360));
    U.uCam.value.copy(cam.position);
    this.paperOff.set(0, 0);
    this.paperScale = 1;
    this.r.info.reset();
    this.paint(scene, cam);
    colours.forEach((c, i) => c.copy(was[i]!));
    amounts.forEach((a, i) => (a.value = had[i]));
    U.uSun.value.copy(sun);
    U.uCam.value.copy(eye);
    this.bog = bog;
    this.margin.copy(margin);
    this.sheet.z = crown;
    this.lamps.forEach((l, i) => (l.w = lit[i]!));
    this.paperOff.copy(paper[0]);
    this.paperScale = paper[1];
  }
  private noShade: THREE.WebGLRenderTarget | null = null;
  /** from the scene to the finished sheet */ private paint(scene: THREE.Scene, cam: THREE.PerspectiveCamera) {
    const { r } = this,
      oil = this.oil?.kind ? this.oil : null;
    oil?.before(scene);
    r.setRenderTarget(this.g);
    r.setClearColor(0x000000, 0);
    r.clear();
    (r.getContext() as WebGL2RenderingContext).clearBufferfv(0x1800, 1, [1, 0.5, 0.5, 0]);
    /* no ink, no wobble: bare sheet */ r.render(scene, cam);
    const [wash, ink] = this.g.textures;
    if (oil) {
      oil.after();
      oil.render(scene, cam, { wash: wash!, ink: ink!, depth: this.g.depthTexture! }, new THREE.Vector4(this.paperOff.x, this.paperOff.y, this.paperScale, 0));
      this.stats.calls = r.info.render.calls;
      this.stats.tris = r.info.render.triangles;
      return;
    }
    const pass = (m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget | null) => {
      this.q.material = m;
      r.setRenderTarget(t);
      r.render(this.qs, this.cam);
    };
    this.stats.calls = r.info.render.calls;
    this.stats.tris = r.info.render.triangles;
    this.down.uniforms.tWash!.value = wash;
    this.down.uniforms.tInk!.value = ink;
    pass(this.down, this.h1);
    const b = this.blur.uniforms;
    for (let i = 0; i < 1; i++) {
      b.tA!.value = this.h1.texture;
      b.uD!.value.set(1.25 / this.h1.width, 0);
      pass(this.blur, this.h2);
      b.tA!.value = this.h2.texture;
      b.uD!.value.set(0, 1.25 / this.h1.height);
      pass(this.blur, this.h1);
    }
    const c = this.comp.uniforms;
    c.tWash!.value = wash;
    c.tInk!.value = ink;
    c.tBlur!.value = this.h1.texture;
    c.uPaperT!.value.set(this.paperOff.x, this.paperOff.y, this.paperScale, 0);
    pass(this.comp, null);
  }
}
