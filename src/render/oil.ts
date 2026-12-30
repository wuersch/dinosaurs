import * as THREE from 'three';
import { COMMON, FRAG, U } from './glsl';
import { SWAMP, POND } from '../world/lines';
import { Rng } from '../core/rng';
/** A second way of painting, on trial: broken colour, no lines. It takes the same picture layers as the ink look (wash, ink, depth) and never touches that look's own path.
 * 'pass' lays strokes over the finished picture; 'strokes' sows them on the things themselves, where they stay. */
export type Oil = 'pass' | 'strokes';
interface Light {
  /** what the sun lays on */ sun: string;
  /** what the shade is made of: blue, never mauve, that is his */ shade: string;
  /** overhead, and low down: the water is made of it */ sky: string;
  low: string;
  /** how much of the colour is the light's own */ veil: number;
}
const HOURS: [number, Light][] = [
  [0, { sun: '#6f93c4', shade: '#14264f', sky: '#223a70', low: '#4a78a8', veil: 0.62 }],
  [5, { sun: '#b9cbd0', shade: '#36598f', sky: '#7ba0c4', low: '#d8d2b8', veil: 0.35 }],
  [8, { sun: '#fff0c0', shade: '#4a78bd', sky: '#8fbfe0', low: '#fbe9c0', veil: 0.14 }],
  [12, { sun: '#fff8dc', shade: '#4577c4', sky: '#86bdea', low: '#f4f0d4', veil: 0.1 }],
  [16, { sun: '#ffe6a4', shade: '#4170ba', sky: '#8dbbe0', low: '#ffe2a6', veil: 0.18 }],
  [19, { sun: '#ffa552', shade: '#2a4f9f', sky: '#6f9ccb', low: '#ffbe70', veil: 0.4 }],
  [21, { sun: '#7f97b8', shade: '#1d3568', sky: '#31508a', low: '#8a9fae', veil: 0.55 }],
  [24, { sun: '#6f93c4', shade: '#14264f', sky: '#223a70', low: '#4a78a8', veil: 0.62 }],
];
const QUAD = 'out vec2 vUv; void main(){vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.);}';
/** colour as the eye sorts it: lightness, and two axes on which hue is an angle. All pictures here hold display values */
const LAB = /* glsl */ `
vec3 toLab(vec3 c){c=pow(max(c,0.),vec3(2.2)); vec3 l=pow(max(vec3(dot(c,vec3(.4122,.5363,.0515)),dot(c,vec3(.2119,.6807,.1074)),dot(c,vec3(.0883,.2817,.6300))),0.),vec3(1./3.)); return vec3(dot(l,vec3(.2105,.7936,-.0041)),dot(l,vec3(1.9780,-2.4286,.4506)),dot(l,vec3(.0259,.7828,-.8087)));}
vec3 toRgb(vec3 k){vec3 l=vec3(k.x+.3963*k.y+.2158*k.z,k.x-.1056*k.y-.0639*k.z,k.x-.0895*k.y-1.2915*k.z); l=l*l*l; return pow(clamp(vec3(dot(l,vec3(4.0767,-3.3077,.2310)),dot(l,vec3(-1.2685,2.6097,-.3413)),dot(l,vec3(-.0042,-.7034,1.7076))),0.,1.),vec3(1./2.2));}
/* mauve is his alone: whatever is not he and comes near it goes to blue */
vec3 notHis(vec3 k,float his){float near=smoothstep(.0,.03,k.y)*smoothstep(.22,.0,k.z/max(k.y,.001)); k.yz=mix(k.yz,vec2(k.y*.12,min(k.z,-.4*k.y)-.25*k.y),near*(1.-his)); return k;}
`;
/** eight pulls of a flat bristle brush. r covers, g how thick the paint lies, b streaks of lighter and darker paint */
function bristles() {
  const W = 128, H = 32, N = 8, d = new Uint8Array(W * H * N * 4), rng = new Rng(77);
  for (let n = 0; n < N; n++) {
    const hair = Array.from({ length: H }, () => [rng.next(), rng.next(), rng.next(), rng.next()] as const),
      soft = (i: number, k: 0 | 1 | 2 | 3) => (hair[Math.max(0, i - 1)]![k] + 2 * hair[i]![k] + hair[Math.min(H - 1, i + 1)]![k]) / 4,
      bow = (rng.next() - 0.5) * 0.5;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const u = (x + 0.5) / W, q = u * 2 - 1, v = ((y + 0.5) / H) * 2 - 1 - bow * (q * q - 0.4),
          /* it lands full, runs dry towards the end, and every hair stops where it likes */ from = 0.03 + 0.10 * soft(y, 0) + 0.10 * v * v, to = 0.97 - 0.32 * soft(y, 1) - 0.12 * v * v,
          inside = Math.min((u - from) * 26, (to - u) * 18, (0.86 - Math.abs(v) + 0.10 * Math.sin(u * 9 + n * 2)) * 9),
          gap = u > 0.55 && soft(y, 2) > 0.62 ? (u - 0.55) * 2.2 : 0,
          a = Math.max(0, Math.min(1, inside + 0.5 - gap)),
          ridge = 0.45 + 0.5 * (hair[y]![3] - 0.5) + 0.35 * Math.max(0, Math.abs(v) - 0.5) + 0.3 * Math.max(0, 0.2 - u),
          i = ((n * H + y) * W + x) * 4;
        d[i] = a * 255;
        d[i + 1] = Math.max(0, Math.min(1, ridge)) * a * 255;
        d[i + 2] = soft(y, 3) * 255;
        d[i + 3] = 255;
      }
  }
  const t = new THREE.DataArrayTexture(d, W, H, N);
  t.format = THREE.RGBAFormat;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
/** What the ink look hands over. */
export interface Layers {
  wash: THREE.Texture;
  ink: THREE.Texture;
  depth: THREE.Texture;
}
const PAINT = /* glsl */ `uniform sampler2D tWash,tInk,tDepth; uniform mat4 uInv,uVP; uniform vec3 uSunC,uShadeC,uSky,uLow; uniform float uVeil; in vec2 vUv; out vec4 o;
${LAB}
vec3 worldAt(vec2 u){vec4 p=uInv*vec4(vec3(u,texture(tDepth,u).r)*2.-1.,1.); return p.xyz/p.w;}
/* a wash is thin colour on white paper; here the same pigment is body colour, so that a thin one is a light colour and not a hole */
vec3 body(vec2 u){vec4 w=texture(tWash,u); return pow(max(w.rgb,.02),vec3(clamp(w.a*2.*1.05+.30,.45,1.75)));}
/* the canvas where nothing has been painted yet: a warm ground, unevenly rubbed on */
vec3 ground(vec3 w){vec4 n=nz(w*.21); return mix(vec3(.87,.80,.67),vec3(.93,.88,.78),smoothstep(.3,.7,n.r));}
void main(){ float z=texture(tDepth,vUv).r; vec4 I=texture(tInk,vUv); float his=smoothstep(.7,.95,I.a), ink=1.-I.r;
  if(z>.99999){ vec3 dir=normalize(worldAt(vUv)-uCam); float cl=smoothstep(.44,.62,nz(vec3(dir.x*1.1,dir.y*3.4+.2,dir.z*1.1)).b); o=vec4(mix(mix(uLow,uSky,smoothstep(-.25,.30,dir.y)),mix(uLow,vec3(1.),.3*(1.-uVeil)),cl*.55),0.); return; }
  vec3 w=worldAt(vUv), c=body(vUv); vec4 n=nz(w*.33);
  float bog=(abs(w.y-(${SWAMP.level.toFixed(4)}))<.007&&marsh(w.xz)>.02)?1.:0.; if(abs(w.y-(${POND.level.toFixed(4)}))<.007&&distance(w.xz,vec2(${POND.x.toFixed(2)},${POND.z.toFixed(2)}))<8.) bog=1.; bog*=1.-his;
  float far=farAt(w), sh=max(shadowAt(w,n.a)*(1.-.55*his),0.), rv=revealAt(w.xz);
  vec3 k=toLab(c);
  if(bog>.5){ /* water has no colour of its own: it is what stands behind it and the sky above, let through a little */
    vec3 V=normalize(w-uCam), wv=nz(vec3(w.x*.5,uTime*.05,w.z*1.9)).rag-.5; vec3 R=normalize(vec3(V.x+wv.x*.16,-V.y*(1.+wv.y*.5),V.z)); float t=.25, hit=0.; vec3 seen=vec3(0.); vec2 hu=vUv;
    for(int i=0;i<14;i++){ vec3 p=w+R*t; vec4 q=uVP*vec4(p,1.); vec2 u=q.xy/q.w*.5+.5; if(u.y>1.||u.x<0.||u.x>1.) break; vec3 s=worldAt(u); float ds=distance(s,uCam), dp=distance(p,uCam); if(dp>ds+.02&&dp<ds+1.6+t*.12&&s.y>w.y+.04){ hit=1.; hu=u; break; } t*=1.32; }
    float cloud=smoothstep(.36,.68,nz(vec3(w.x*.045+uTime*.003,.4,w.z*.13)).b+wv.z*.16); vec3 sky=mix(uSky,mix(uLow,uSky*.35+vec3(.65),.45-.3*uVeil),cloud*.85);
    vec3 deep=mix(vec3(.07,.27,.45),vec3(.10,.40,.36),smoothstep(.35,.65,n.b)); /* the wood round the pond stands in it upside down, in upright masses */ float wood=smoothstep(.47,.56,nz(vec3(w.x*.085+wv.x*.012,.3,w.z*.022)).b+wv.z*.05); sky=mix(sky,mix(vec3(.10,.30,.34),vec3(.20,.42,.30),n.a)*mix(vec3(1.),uSunC,.35),wood*.78); vec3 refl=mix(sky,body(hu)*mix(vec3(1.),uShadeC*1.5,.30),hit*.92);
    float weed=smoothstep(.02,.07,k.z)*smoothstep(.58,.72,k.x); /* duckweed lies on it and is no mirror */ float dark=smoothstep(.62,.30,k.x);
    vec3 wc=mix(refl,deep,(.12+.26*dark)*(1.-.6*cloud*(1.-wood)*(1.-hit))); wc=mix(wc,wc*mix(vec3(1.),uShadeC*1.25,.7),sh*.5); float mauve=smoothstep(.015,.04,k.y)*smoothstep(.02,-.01,k.z); c=mix(wc,mix(c,vec3(.70,.78,.30),.35)*mix(vec3(1.),uShadeC*1.5,sh*.6),weed); c=mix(c,vec3(.74,.45,.60),mauve*.8); k=toLab(c); k.yz*=1.18; k=mix(k,notHis(k,0.),1.-mauve); c=toRgb(k);
  } else {
    /* light is warm and shade is blue: not darker, but another colour */ float lum=k.x, deepK=smoothstep(.62,.30,lum); k.yz*=mix(1.40,1.02,his); k.yz+=vec2(.000,-.022)*his; k.x-=.015*his; k.x=.5+(k.x-.5)*mix(1.16,.98,his)+mix(.02,.01,his); k.x-=his*.6*max(0.,k.x-.74); vec3 lit=toRgb(k)*mix(vec3(1.),uSunC,(.34+.36*uVeil)*(1.-.62*his))*1.06; lit+=(uSunC-.5)*.05;
    vec3 q=toLab(uShadeC); vec3 sd=toRgb(vec3(k.x*mix(.76,.80,his)-.02,k.yz*mix(.74,.95,his)+q.yz*mix(.62,.22,his))); float dk=max(sh,deepK*mix(.42,.75,his)); c=mix(lit,sd,dk);
    /* eyes, mouth and what else must be read: a touch of the darkest blue */ float mark=ink*smoothstep(.15,.25,I.a)*mix(.75*smoothstep(.62,.40,lum),.92,his); c=mix(c,mix(vec3(.13,.15,.30),vec3(.24,.10,.25),his),mark);
    k=notHis(toLab(c),his); c=toRgb(k); }
  /* air: distance is light and blue, not empty */ vec3 air=mix(uLow,uSky,.45+.2*(n.b-.5)); c=mix(c,air,.62*smoothstep(9.,34.,far)*(1.-his)); c=mix(c,air,mist(w)*.45);
  /* the hour lies over everything */ c=mix(c,c*mix(uSunC,uShadeC*1.4,.35)*1.15,uVeil*(1.-.45*his));
  /* what he has not seen is canvas, with the first thin drawing on it */ float un=1.-washIn(rv,n.a*.6+n.r*.4)/1.3; un=clamp(un,0.,1.)*(1.-his)*(1.-smoothstep(.15,.25,I.a)*.5); c=mix(c,mix(ground(w),vec3(.45,.55,.66),ink*.55),un);
  o=vec4(c,his); }`;
const FLOW = /* glsl */ `uniform sampler2D tCol,tDepth; uniform mat4 uInv; in vec2 vUv; out vec4 o; void main(){ vec2 e=5./uRes; vec3 L=vec3(.3,.6,.1); float a=dot(textureLod(tCol,vUv+vec2(e.x,0.),2.5).rgb,L)-dot(textureLod(tCol,vUv-vec2(e.x,0.),2.5).rgb,L), b=dot(textureLod(tCol,vUv+vec2(0.,e.y),2.5).rgb,L)-dot(textureLod(tCol,vUv-vec2(0.,e.y),2.5).rgb,L);
  /* along what one sees there; an angle twice as large, so that there and back are the same way */ vec2 t=vec2(b*b-a*a,-2.*a*b)*40.; vec4 p=uInv*vec4(vec3(vUv,texture(tDepth,vUv).r)*2.-1.,1.); float y=p.y/p.w; float wet=(abs(y-(${SWAMP.level.toFixed(4)}))<.02||abs(y-(${POND.level.toFixed(4)}))<.02)?1.:0.; t=mix(t,vec2(1.,0.),wet); t+=vec2(.05,0.); o=vec4(normalize(t)*min(1.,length(t))*.5+.5,wet,1.); }`;
/** broken colour: what one stroke makes of the colour it found. r: four random numbers of its own */
const BREAK = /* glsl */ `vec3 broken(vec3 c,vec4 r,float his,float wet){ vec3 k=toLab(c); float a=(r.x-.5)*mix(.72,.30,his), s=sin(a),q=cos(a); k.yz=mat2(q,s,-s,q)*k.yz; k.x+=(r.y-.5)*mix(.13,.09,his); k.yz*=1.+(r.z-.35)*.5;
  /* now and then a colour that is not there at all: cobalt and emerald in the dark, lemon and peach in the light */ float odd=step(.90,r.w)*(1.-his), lg=smoothstep(.45,.75,k.x); vec2 warm=r.z>.5?vec2(.02,.13):vec2(.05,.08), cool=r.z>.4?vec2(-.01,-.13):vec2(-.11,.03); k.yz=mix(k.yz,mix(cool,warm,lg*step(wet,.5)),odd*.5); k.x+=odd*mix(.07,.02,lg);
  float ho=step(.76,r.w)*his; k.yz+=ho*(r.z>.6?vec2(-.01,-.06):r.z>.3?vec2(.015,.065):vec2(-.07,.03))*mix(1.,.5,lg); /* the grass and the sky shine back at him */ { float C=length(k.yz), m=mix(.155,.17,his); k.yz*=C>.10?(.10+(m-.10)*(1.-exp(-(C-.10)/(m-.10))))/C:1.; } k=notHis(k,his); return toRgb(k); }
/* no line goes round him, so what stands next to him steps back: lighter, and towards the yellow green that makes his mauve glow */ vec3 beside(vec3 c,float near,float his){ return mix(c,c*vec3(.93,1.05,.86)+vec3(.10,.115,.05),.75*smoothstep(.02,.45,near)*(1.-his)); }`;
const PASS = /* glsl */ `precision highp sampler2DArray; uniform sampler2D tCol,tDepth,tFlow; uniform sampler2DArray tHair; uniform mat4 uInv; uniform vec3 uRight,uUp; in vec2 vUv; out vec4 o; ${LAB} ${BREAK}
vec4 h4(vec2 p){vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)); q+=dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx);}
void main(){ float K=uRes.y/1080.; vec4 p=uInv*vec4(vec3(vUv,texture(tDepth,vUv).r)*2.-1.,1.); vec3 w=p.xyz/p.w; float px=pxAt(w); vec2 at=vec2(dot(w,uRight),dot(w,uUp)), pix=vUv*uRes; vec4 base=textureLod(tCol,vUv,3.); vec3 c=base.rgb; float thick=.25;
  for(int l=0;l<3;l++){ float want=(l==0?46.:l==1?27.:15.)*mix(1.,.5,step(.5,base.a))*K, s=exp2(floor(log2(want/px)+.5)); vec2 g=at/s+float(l)*17.3, id=floor(g); float best=-1.; vec4 bh=vec4(0.); vec2 bc=vec2(0.); vec3 bt=vec3(0.);
    for(int i=0;i<9;i++){ vec2 q=id+vec2(float(i%3),float(i/3))-1.; vec4 r=h4(q+float(l)*61.); vec2 ce=q+.5+(r.xy-.5)*.7, d=g-ce, u=(pix-d*s*px)/uRes; vec3 f=textureLod(tFlow,u,1.).rgb; float a=.5*atan(f.y*2.-1.,f.x*2.-1.)+(r.z-.5)*mix(.75,.12,f.z); vec2 e=vec2(cos(a),sin(a)); vec2 b=vec2(dot(d,e),dot(d,vec2(-e.y,e.x)))/vec2(1.02,mix(.36,.22,f.z)); if(max(abs(b.x),abs(b.y))>1.||r.w<best) continue;
      vec4 t=textureGrad(tHair,vec3(b*.5+.5,floor(r.x*7.99)),vec2(1./(s*px*2.),0.),vec2(0.,1./(s*px*.7))); if(t.r<.5) continue; best=r.w; bh=vec4(r.yzx,fract(r.w*7.7)); bc=u; bt=t.rgb; }
    if(best<0.) continue; vec4 k=textureLod(tCol,bc,float(2-l)*1.1*(1.-.5*base.a)); /* a small brush only where there is something small to paint */ if(l==2){ float d=distance(textureLod(tCol,bc,1.).rgb,textureLod(tCol,bc,4.).rgb)+k.a*.1; if(d<.055+.05*bh.x) continue; }
    if(l<2&&max(k.a,base.a)>.05&&abs(k.a-textureLod(tCol,vUv,0.).a)>.4) continue; /* a large one never crosses his outline */
    c=broken(beside(k.rgb,textureLod(tCol,bc,5.2).a,k.a),bh,k.a,textureLod(tFlow,bc,0.).b)*(.90+.2*bt.b); thick=.35+.65*bt.g; }
  o=vec4(c,thick); }`;
const FINISH = /* glsl */ `uniform sampler2D tPaint; uniform vec4 uCloth; uniform float uThick; in vec2 vUv; out vec4 o; void main(){ vec2 e=1./uRes; float K=uRes.y/1080.; vec4 c=texture(tPaint,vUv); float hx=texture(tPaint,vUv+vec2(e.x,0.)*K).a-texture(tPaint,vUv-vec2(e.x,0.)*K).a, hy=texture(tPaint,vUv+vec2(0.,e.y)*K).a-texture(tPaint,vUv-vec2(0.,e.y)*K).a;
  /* light from the upper left rakes over the thick paint */ float re=clamp((hx-hy)*uThick,-.5,.5); vec3 q=c.rgb*(1.+re*.30)+max(re,0.)*.05;
  /* the cloth goes with the ground, as the paper does, and shows where the paint is thin */ vec2 t=(vUv*uRes/K/uCloth.z+uCloth.xy); vec2 th=sin(t*1.9); float weave=(th.x*step(0.,th.y*th.x)+th.y*step(th.y*th.x,0.))*.5; q*=1.+weave*.035*(1.-smoothstep(.2,.7,c.a)); o=vec4(q,1.); }`;
/** The strokes' own end of a thing's vertex shader. base() is the thing's: where this place of it is just now. */
const LAY = /* glsl */ `
in vec2 aAt; in vec4 aLot; in vec3 aWay; uniform sampler2D tCol,tDepth; uniform vec4 oSize; uniform float oKind; uniform mat4 uInv; out vec3 oC; out vec3 oB; ${LAB} ${BREAK}
float fine=1.; float metres(float z){return projectionMatrix[3][2]/(z*2.-1.+projectionMatrix[2][2]);}
void lay(vec4 c,vec4 d,vec4 lot,float full){ float K=uRes.y/1080.; gl_Position=vec4(2.,2.,2.,1.); oC=vec3(0.); oB=vec3(0.); if(c.w<.5||full<=0.) return; vec2 u=c.xy/c.w*.5+.5; if(any(lessThan(u,vec2(-.04)))||any(greaterThan(u,vec2(1.04)))) return; vec2 uc=clamp(u,.002,.998);
  /* only what is seen gets paint, and it comes and goes by growing, never at a blow */ vec2 e=2.5/uRes; float m=c.w-oSize.w, v=0.; for(int i=0;i<4;i++){ vec2 q=uc+vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*e; v+=smoothstep(.30,.10,m-metres(texture(tDepth,q).r)); } v=v*.25*full; if(v<.06) return;
  float px=uPx/c.w, big=.62+1.55*lot.y*lot.y*lot.y*lot.y+.25*lot.w, fine_=fine; vec2 half_=oSize.xy*px*vec2(big,mix(1.,big,.8))*fine_; float top=oSize.z*K*(.7+.6*big); half_*=min(1.,top/half_.x); /* far off there are fewer and no smaller ones */ float least=oSize.z*.24*K, grow=max(1.,least/half_.x); float keep=1./(grow*grow); v*=smoothstep(0.,.18,keep*1.18-lot.x); if(v<.06) return; half_*=grow; half_*=sqrt(v);
  vec2 way=(d.xy/d.w-c.xy/c.w)*uRes; if(dot(way,way)<1e-6) way=vec2(1.,0.); way=normalize(way); float a=(lot.z-.5)*(oKind>1.5&&oKind<2.5?.16:.8), s=sin(a), q=cos(a); way=mat2(q,s,-s,q)*way; if(way.x<0.) way=-way;
  vec2 off=way*aAt.x*half_.x+vec2(-way.y,way.x)*aAt.y*half_.y; gl_Position=c; gl_Position.xy+=off*2./uRes*c.w; gl_Position.z-=(.010+.05*lot.w+.05*(1.6-big))*(oKind<.5?.4:1.)*c.w*.012;
  vec4 k=textureLod(tCol,uc,clamp(log2(half_.y)*.8,0.,3.5)); oC=broken(beside(k.rgb,textureLod(tCol,uc,5.2).a,k.a),fract(lot*vec4(7.,11.,13.,17.)),k.a,oKind>1.5&&oKind<2.5?1.:0.); oB=vec3(aAt*.5+.5,floor(fract(lot.x*31.)*7.99)); }
`;
const LAID = /* glsl */ `precision highp float; precision highp sampler2DArray; uniform sampler2DArray tHair; in vec3 oC,oB; out vec4 o; void main(){ vec4 t=texture(tHair,oB); if(t.r<.5) discard; o=vec4(oC*(.89+.22*t.b),.35+.65*t.g); }`;
/** Places on a thing's skin, evenly by area, four corners each; everything the thing's own shader wants is carried along. */
function sow(g: THREE.BufferGeometry, dens: number, least: number, most: number, rng: Rng, along: (n: THREE.Vector3, p: THREE.Vector3) => THREE.Vector3): { geo: THREE.BufferGeometry; n: number; area: number } {
  const P = g.attributes.position as THREE.BufferAttribute, ix = g.index, T = (ix ? ix.count : P.count) / 3, sum = new Float32Array(T), v = (i: number) => (ix ? ix.getX(i) : i),
    a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nrm = new THREE.Vector3();
  /* trunks stand close and are looked at; a crown is mostly out of the picture */ const solid = most > 2000 ? (g.attributes.aInfo as THREE.BufferAttribute | undefined) : undefined;
  let area = 0;
  for (let t = 0; t < T; t++) {
    a.fromBufferAttribute(P, v(t * 3)); b.fromBufferAttribute(P, v(t * 3 + 1)); c.fromBufferAttribute(P, v(t * 3 + 2));
    area += (b.sub(a).cross(c.sub(a)).length() / 2) * (solid && solid.getW(v(t * 3)) > 1.5 ? 3.5 : 1);
    sum[t] = area;
  }
  const n = Math.max(least, Math.min(most, Math.round(area * dens))),
    names = Object.entries(g.attributes).filter(([, q]) => !(q as THREE.InstancedBufferAttribute).isInstancedBufferAttribute),
    out = names.map(([, q]) => new Float32Array(n * 4 * q.itemSize)),
    at = new Float32Array(n * 8), lot = new Float32Array(n * 16), way = new Float32Array(n * 12), idx = new Uint32Array(n * 6),
    leaf = g.attributes.aLeaf as THREE.BufferAttribute | undefined, him = along === alongHim;
  for (let i = 0; i < n; i++) {
    const want = ((i + rng.next()) / n) * area;
    let lo = 0, hi = T - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m]! < want) lo = m + 1; else hi = m; }
    let r = rng.next(), s = rng.next();
    if (r + s > 1) { r = 1 - r; s = 1 - s; }
    const q = [v(lo * 3), v(lo * 3 + 1), v(lo * 3 + 2)] as const, w = [1 - r - s, r, s] as const, big = w[0] >= w[1] && w[0] >= w[2] ? 0 : w[1] >= w[2] ? 1 : 2;
    names.forEach(([name, A], k) => {
      const z = A.itemSize, whole = /skin|aInfo/i.test(name);
      for (let e = 0; e < z; e++) {
        const x = whole ? A.getComponent(q[big]!, e) : A.getComponent(q[0], e) * w[0] + A.getComponent(q[1], e) * w[1] + A.getComponent(q[2], e) * w[2];
        for (let j = 0; j < 4; j++) out[k]![(i * 4 + j) * z + e] = x;
      }
    });
    a.fromBufferAttribute(P, q[0]); b.fromBufferAttribute(P, q[1]); c.fromBufferAttribute(P, q[2]);
    const p0 = a.clone().multiplyScalar(w[0]).addScaledVector(b, w[1]).addScaledVector(c, w[2]);
    nrm.copy(b).sub(a).cross(c.clone().sub(a)).normalize();
    let d = along(nrm, p0);
    /* what was made in long pieces, a log or a pole, is painted along them */ { const e = [b.clone().sub(a), c.clone().sub(b), a.clone().sub(c)].sort((x, y) => y.lengthSq() - x.lengthSq()); if (!him && e[0]!.lengthSq() > 5 * e[2]!.lengthSq()) d = e[0]!.normalize(); }
    if (leaf && (leaf.getX(q[0]) !== leaf.getX(q[1]) || leaf.getY(q[0]) !== leaf.getY(q[1]) || leaf.getY(q[0]) !== leaf.getY(q[2]))) {
      /* a blade is painted from its foot to its tip */ const l0 = leaf.getY(q[0]), d1 = leaf.getY(q[1]) - l0, d2 = leaf.getY(q[2]) - l0, e1 = b.clone().sub(a), e2 = c.clone().sub(a), g11 = e1.dot(e1), g12 = e1.dot(e2), g22 = e2.dot(e2), det = g11 * g22 - g12 * g12;
      if (det > 1e-12) { const m = e1.multiplyScalar((d1 * g22 - d2 * g12) / det).addScaledVector(e2, (d2 * g11 - d1 * g12) / det); if (m.lengthSq() > 1e-9) d = m.normalize(); }
    }
    const L = [rng.next(), rng.next(), rng.next(), rng.next()];
    for (let j = 0; j < 4; j++) {
      at.set([j & 1 ? 1 : -1, j >> 1 ? 1 : -1], (i * 4 + j) * 2);
      lot.set(L, (i * 4 + j) * 4);
      way.set([d.x, d.y, d.z], (i * 4 + j) * 3);
    }
    idx.set([0, 1, 3, 0, 3, 2].map((j) => i * 4 + j), i * 6);
  }
  const inst = (g as THREE.InstancedBufferGeometry).isInstancedBufferGeometry, geo = inst ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
  names.forEach(([name, q], k) => geo.setAttribute(name, new THREE.BufferAttribute(out[k]!, q.itemSize)));
  for (const [name, q] of Object.entries(g.attributes)) if ((q as THREE.InstancedBufferAttribute).isInstancedBufferAttribute) geo.setAttribute(name, q);
  geo.setAttribute('aAt', new THREE.BufferAttribute(at, 2));
  geo.setAttribute('aLot', new THREE.BufferAttribute(lot, 4));
  geo.setAttribute('aWay', new THREE.BufferAttribute(way, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return { geo, n, area };
}
const upright = (n: THREE.Vector3) => { const d = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y); return d.lengthSq() < 0.05 ? new THREE.Vector3(1, 0, 0.3).normalize() : d.normalize(); };
/** along his long wash: up the neck, along the back, down the legs */
const alongHim = (n: THREE.Vector3, p: THREE.Vector3) => { const f = p.y > 3.02 ? new THREE.Vector3(0, -0.25, 1) : p.y > 1.7 && p.z > 0.4 ? new THREE.Vector3(0, 1, 0.35) : p.z > -1.3 && p.y < 0.75 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0.25, 1); f.addScaledVector(n, -n.dot(f)); return f.lengthSq() < 0.02 ? upright(n) : f.normalize(); };
interface Laid { from: THREE.Mesh; mesh: THREE.Mesh; n: number }
const GRID = 288, STEP = 0.15,
  /** the same again, coarser, for what lies further off */ WIDE = 0.5;
export class OilPainter {
  kind: Oil | null = null;
  /** strokes sown, for the tools */ count = 0;
  private col!: THREE.WebGLRenderTarget;
  private flow!: THREE.WebGLRenderTarget;
  private out!: THREE.WebGLRenderTarget;
  private hair = bristles();
  private q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private qs = new THREE.Scene();
  private qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private lit = { uSunC: { value: new THREE.Color() }, uShadeC: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uVeil: { value: 0 } };
  private t = { tWash: { value: null as THREE.Texture | null }, tInk: { value: null as THREE.Texture | null }, tDepth: { value: null as THREE.Texture | null }, tCol: { value: null as THREE.Texture | null }, tFlow: { value: null as THREE.Texture | null }, tPaint: { value: null as THREE.Texture | null }, tHair: { value: this.hair }, uInv: { value: new THREE.Matrix4() }, uVP: { value: new THREE.Matrix4() }, uRight: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() }, uCloth: { value: new THREE.Vector4(0, 0, 1, 0) }, uThick: { value: 1.0 } };
  private paint; private flowM; private pass; private finish; private under;
  private strokes = new THREE.Scene();
  private laid: Laid[] = [];
  private hulls: THREE.Material[] = [];
  private known = -1;
  /** the ink look's materials: while this one paints they are compiled with OIL, and without it again when it stops, so that the ink look's shaders stay what they were */ private shared = new Set<THREE.ShaderMaterial>();
  private sown = -1;
  private fields: { mesh: THREE.Mesh; step: number }[] = [];
  private dome: THREE.Mesh | null = null;
  private land: THREE.WebGLRenderTarget | null = null;
  constructor(private r: THREE.WebGLRenderer) {
    this.q.frustumCulled = false;
    this.qs.add(this.q);
    this.strokes.matrixWorldAutoUpdate = false;
    const m = (f: string) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD, fragmentShader: f, uniforms: { ...U, ...this.t, ...this.lit }, depthTest: false, depthWrite: false });
    this.paint = m(FRAG.replace(/layout\(location=0\)[^\n]*\n/, '').replace(/void put\([\s\S]*?hero\);}\n/, '') + PAINT);
    this.flowM = m(COMMON + FLOW);
    this.pass = m(COMMON + PASS);
    this.finish = m(COMMON + FINISH);
    this.under = m(COMMON + 'uniform sampler2D tCol; in vec2 vUv; out vec4 o; void main(){ vec4 k=textureLod(tCol,vUv,mix(3.2,0.,texture(tCol,vUv).a)); o=vec4(k.rgb*.96,.2); }');
  }
  resize(w: number, h: number, samples: number) {
    for (const x of [this.col, this.flow, this.out]) x?.dispose();
    this.col = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.flow = new THREE.WebGLRenderTarget(w >> 2, h >> 2, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.out = new THREE.WebGLRenderTarget(w, h, { samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  }
  setTime(h: number) {
    h = ((h % 24) + 24) % 24;
    let i = 0;
    while (i < HOURS.length - 2 && HOURS[i + 1]![0] <= h) i++;
    const [a, A] = HOURS[i]!, [b, B] = HOURS[i + 1]!, t = (h - a) / (b - a), c = (x: string, y: string, to: THREE.Color) => to.set(x).convertLinearToSRGB().lerp(new THREE.Color(y).convertLinearToSRGB(), t);
    c(A.sun, B.sun, this.lit.uSunC.value);
    c(A.shade, B.shade, this.lit.uShadeC.value);
    c(A.sky, B.sky, this.lit.uSky.value);
    c(A.low, B.low, this.lit.uLow.value);
    this.lit.uVeil.value = A.veil + (B.veil - A.veil) * t;
  }
  /** the lines round things are not drawn at all; undone right after, so the ink look never notices */ before(scene: THREE.Scene) {
    if (this.known !== scene.children.length) this.learn(scene);
    for (const m of this.hulls) m.visible = false;
  }
  stop() {
    for (const m of this.shared) { delete m.defines.OIL; m.needsUpdate = true; }
    this.shared.clear();
    this.known = -1;
  }
  after() {
    for (const m of this.hulls) m.visible = true;
  }
  private learn(scene: THREE.Scene) {
    this.known = scene.children.length;
    this.hulls = [];
    scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined; if (m?.fragmentShader?.includes('washFade')) { this.shared.add(m); if (!('OIL' in m.defines)) { m.defines.OIL = 1; m.needsUpdate = true; } } if (m?.uniforms?.uHull && m.uniforms.uHull.value > 0) this.hulls.push(m); });
  }
  private material(v: string, u: Record<string, THREE.IUniform>, size: THREE.Vector4, kind: number, defines: Record<string, unknown> = {}) {
    return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: LAID, defines, uniforms: { ...U, ...u, ...this.t, oSize: { value: size }, oKind: { value: kind } }, side: THREE.DoubleSide });
  }
  /** Every thing in the scene gets its strokes. The lie of the land comes from looking straight down on it, once. */
  private sow(scene: THREE.Scene) {
    this.sown = scene.children.length;
    const have = new Set(this.laid.map((l) => l.from)), rng = new Rng(4711), flat: THREE.Mesh[] = [];
    scene.traverse((o) => {
      const s = o as THREE.SkinnedMesh, m = s.material as THREE.ShaderMaterial | undefined;
      if (!m?.vertexShader || have.has(s)) return;
      const f = m.fragmentShader, A = s.geometry.attributes;
      if (A.aGround || f.includes('uPond') || A.aDepth) { flat.push(s); return; }
      /* lines, hulls, smoke, footprints: what the strokes beneath them pick up is enough */ if (m.transparent || (m.uniforms.uHull?.value ?? 0) > 0 || m.polygonOffset || f.includes('vThin') || !A.position || !/void main\(\)/.test(m.vertexShader)) return;
      const him = !!m.uniforms.uPart, part = him ? (m.uniforms.uPart!.value as number) : 0, cast = !him && !!A._tint, plant = !!A.aLeaf, tall = (m.uniforms.uTall?.value as number) ?? 1,
        [len, wid, top, lift, dens, least, most, kind] = him ? (part === 0 ? [0.185, 0.050, 32, 0.05, 330, 60, 9000, 0] : [0.03, 0.012, 7, 0.09, 9000, 80, 900, 0]) : cast ? [0.10, 0.030, 18, 0.05, 420, 60, 3000, 1] : plant ? (tall > 4 ? [0.27, 0.08, 34, 0.12, 34, 60, 3600, 1] : (m.uniforms.uVeins?.value ?? 0) > 0 ? [0.17, 0.05, 27, 0.08, 210, 20, 900, 1] : [0.15, 0.044, 24, 0.08, 95, 14, 420, 1]) : [0.2, 0.06, 28, 0.08, 45, 10, 60000, 1],
      /* rock is stored in parts of its own size */ k = (m.uniforms.uSize?.value as number) ?? 1,
        { geo, n } = sow(s.geometry, dens! * k * k, least!, most!, rng, him ? alongHim : upright),
        src = m.vertexShader.replace(/\bposition\b/g, 'POS_').replace(/void main\(\)\s*\{/, 'vec3 POS_; void base(){') + LAY + `void main(){ POS_=position; base(); vec4 c=gl_Position; ${him && part === 0 ? 'fine=mix(1.,.44,smoothstep(2.75,3.05,POS_.y));' : ''} POS_=position+aWay*${(0.06 / k).toFixed(5)}; base(); vec4 d=gl_Position; lay(c,d,aLot,1.); }`,
        mat = this.material(src, m.uniforms, new THREE.Vector4(len, wid, top, lift), kind!, m.defines ?? {}),
        mesh = s.isSkinnedMesh ? new THREE.SkinnedMesh(geo, mat) : new THREE.Mesh(geo, mat);
      if (s.isSkinnedMesh) { (mesh as unknown as THREE.SkinnedMesh).skeleton = s.skeleton; (mesh as unknown as THREE.SkinnedMesh).bindMatrix.copy(s.bindMatrix); (mesh as unknown as THREE.SkinnedMesh).bindMatrixInverse.copy(s.bindMatrixInverse); }
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      this.strokes.add(mesh);
      this.laid.push({ from: s, mesh, n });
    });
    this.count = this.laid.reduce((n, l) => n + l.n, 0);
    if (!this.land) this.survey(flat);
  }
  private survey(flat: THREE.Mesh[]) {
    const S = U.uRevealSize.value, { x, y } = U.uRevealMid.value, N = 2048;
    this.land = new THREE.WebGLRenderTarget(N, N, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const cam = new THREE.OrthographicCamera(-S / 2, S / 2, S / 2, -S / 2, 1, 200), sc = new THREE.Scene(), mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'in float aDepth; uniform float uWet; out float h; out float d; void main(){ vec4 w=modelMatrix*vec4(position,1.); h=w.y; d=uWet>.5?1.:0.; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'precision highp float; in float h,d; out vec4 o; void main(){ o=vec4(h,d,0.,1.); }', uniforms: { uWet: { value: 0 } } });
    cam.position.set(x, 100, y); cam.up.set(0, 0, -1); cam.lookAt(x, 0, y); cam.updateMatrixWorld();
    for (const f of flat) { const w = mat.clone(); w.uniforms.uWet!.value = f.geometry.attributes.aGround ? 0 : 1; const m = new THREE.Mesh(f.geometry, w); m.matrixAutoUpdate = false; m.matrix.copy(f.matrixWorld); m.frustumCulled = false; sc.add(m); }
    this.r.setRenderTarget(this.land); this.r.setClearColor(0, 0); this.r.clear(); this.r.render(sc, cam);
    const g = new THREE.InstancedBufferGeometry(), cell = new Float32Array(GRID * GRID * 2);
    for (let i = 0; i < GRID * GRID; i++) cell.set([(i % GRID) - GRID / 2, Math.floor(i / GRID) - GRID / 2], i * 2);
    g.setAttribute('aAt', new THREE.Float32BufferAttribute([-1, -1, 1, -1, -1, 1, 1, 1], 2)); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); g.setIndex([0, 1, 3, 0, 3, 2]); g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 2)); g.instanceCount = GRID * GRID;
    const v = COMMON + 'in vec2 aCell; uniform sampler2D tLand; uniform vec2 uSnap,uGrid;' + LAY.replace('in vec4 aLot; in vec3 aWay;', '').replaceAll('oKind', 'kind_').replaceAll('uniform float kind_;', 'float kind_;').replaceAll('oSize', 'size_').replace('uniform vec4 size_;', 'vec4 size_;') + /* glsl */ `vec4 h4(vec2 p){vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)); q+=dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx);}
      void main(){ vec2 id=uSnap+aCell; vec4 l=h4(id+.5), l2=h4(id.yx+77.7); vec2 g=(id+l.xy)*uGrid.x; vec2 u=(g-uRevealMid)/uRevealSize; vec4 q=texture(tLand,vec2(u.x,-u.y)+.5); float wet=q.g; kind_=wet>.5?2.:1.; size_=wet>.5?vec4(.34,.043,60.,.05):vec4(.24,.068,42.,.05); /* the fine ones end where the coarse ones begin, over some metres */ vec2 fo=uSnap*uGrid.x; float rim=max(abs(g.x-fo.x),abs(g.y-fo.y))+(l2.w-.5)*5.; float in_=uGrid.y>0.?smoothstep(uGrid.y,uGrid.y+.5,rim):smoothstep(-uGrid.y,-uGrid.y-.5,rim); if(uGrid.y>0.) size_*=vec4(2.6,2.6,1.,3.);
        vec3 w=vec3(g.x,q.r+.01,g.y); if(wet>.5) w.x+=sin(uTime*.5+l2.x*6.3)*.05; vec4 c=projectionMatrix*viewMatrix*vec4(w,1.); float a=(nz(w*.11).b-.5)*5.; vec3 way=wet>.5?vec3(viewMatrix[0][0],0.,viewMatrix[2][0]):vec3(cos(a),0.,sin(a)*.6); vec4 d=projectionMatrix*viewMatrix*vec4(w+way*.1,1.); lay(c,d,l2,in_); }`;
    const rim = (GRID / 2) * STEP - 3;
    for (const [step, from] of [[STEP, -rim], [WIDE, rim]] as const) {
      const mesh = new THREE.Mesh(g, this.material(v, { tLand: { value: this.land.texture }, uSnap: { value: new THREE.Vector2() }, uGrid: { value: new THREE.Vector2(step, from) } }, new THREE.Vector4(), 1));
      mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; this.strokes.add(mesh); this.fields.push({ mesh, step });
      this.count += GRID * GRID;
    }
    /* the sky's strokes hang so far off that they turn with the view and never move with a step */ const N2 = 9000, dir = new Float32Array(N2 * 3), rng = new Rng(12), dg = new THREE.InstancedBufferGeometry();
    for (let i = 0; i < N2; i++) { const y = -0.35 + 0.95 * rng.next(), q = rng.next() * Math.PI * 2, c = Math.sqrt(1 - y * y); dir.set([Math.cos(q) * c, y, Math.sin(q) * c], i * 3); }
    for (const n of ['position', 'aAt']) dg.setAttribute(n, g.attributes[n]!);
    dg.setIndex(g.index); dg.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 3)); dg.instanceCount = N2;
    const dv = COMMON + 'in vec3 aDir;' + LAY.replace('in vec4 aLot; in vec3 aWay;', '') + 'void main(){ vec4 l=fract(aDir.xyzx*vec4(913.7,717.3,511.9,331.1)); vec3 w=uCam+aDir*112.; vec4 c=projectionMatrix*viewMatrix*vec4(w,1.); vec4 d=projectionMatrix*viewMatrix*vec4(w+vec3(-aDir.z,.12*(l.y-.5),aDir.x)*3.,1.); lay(c,d,l,texture(tDepth,clamp(c.xy/max(c.w,.1)*.5+.5,0.,1.)).r>.9999?1.:0.); gl_Position.z=min(gl_Position.z,gl_Position.w*.9999); }';
    this.dome = new THREE.Mesh(dg, this.material(dv, {}, new THREE.Vector4(2.2, 0.55, 60, 0.05), 1));
    this.dome.frustumCulled = false; this.dome.matrixAutoUpdate = false; this.strokes.add(this.dome);
  }
  private go(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc); }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, l: Layers, cloth: THREE.Vector4) {
    const { t, r } = this, e = cam.matrixWorld.elements;
    t.tWash.value = l.wash; t.tInk.value = l.ink; t.tDepth.value = l.depth;
    t.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); t.uInv.value.copy(t.uVP.value).invert();
    t.uRight.value.set(e[0]!, e[1]!, e[2]!); t.uUp.value.set(e[4]!, e[5]!, e[6]!); t.uCloth.value.copy(cloth);
    t.tCol.value = null; t.tFlow.value = null; t.tPaint.value = null;
    this.go(this.paint, this.col);
    t.tCol.value = this.col.texture;
    if (this.kind === 'pass') {
      this.go(this.flowM, this.flow);
      t.tFlow.value = this.flow.texture;
      this.go(this.pass, this.out);
    } else {
      if (!this.laid.length || this.sown !== scene.children.length) this.sow(scene);
      for (const { from, mesh } of this.laid) {
        const a = from.geometry as THREE.InstancedBufferGeometry;
        mesh.visible = from.visible && (!a.isInstancedBufferGeometry || a.instanceCount > 0);
        if (a.isInstancedBufferGeometry) (mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = a.instanceCount;
        mesh.matrixWorld.copy(from.matrixWorld);
      }
      const f = U.uFocus.value;
      /* whole cells only, so no stroke ever moves */ for (const { mesh, step } of this.fields) ((mesh.material as THREE.ShaderMaterial).uniforms.uSnap!.value as THREE.Vector2).set(Math.round(f.x / step), Math.round((f.z - 6) / step));
      r.setRenderTarget(this.out); r.setClearColor(0, 0); r.clear();
      this.go(this.under, this.out);
      r.render(this.strokes, cam);
    }
    t.tPaint.value = this.out.texture;
    this.go(this.finish, null);
  }
}
