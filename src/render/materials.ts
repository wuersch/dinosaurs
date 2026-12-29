import * as THREE from 'three';
import { U, mat, depthMat } from './glsl';
import { HERD, MURAL, FLOOR } from '../world/stone';
import { CLIFFS, FALLS, LIFTS, SPRINGS, VENT, WALL, WARM_ROCKS, WARM_SIDE } from '../world/lines';
import { LAKE } from '../world/warmland';
/** the hall's wall where it runs through the tunnel */ const FOOT = CLIFFS.hall.slice(10, 14);
const fl = (x: number) => x.toFixed(3);
/** the rocks that stand in the lake or behind it */ const STEAMY = WARM_ROCKS.filter(([x, z]) => x > 60 && z < -108);
/* ------------------------------------------------ hero */
const SK = /* glsl */ `#include <skinning_pars_vertex>
#ifdef USE_INKSIDE
in vec3 _side,_nrm;
#endif
#ifdef USE_TINT
in vec3 _tint; out vec3 vTint;
#endif
uniform float uHull; out vec3 vRest,vW,vN; out float vInkW;
void main(){ vRest=position;
#ifdef USE_TINT
 vTint=_tint;
#endif
 vec3 transformed=position; vec3 objectNormal=normal; vInkW=1.;
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
 vec4 w=modelMatrix*vec4(transformed,1.); vec3 n=normalize(mat3(modelMatrix)*objectNormal); vN=n; float px=pxAt(w.xyz);
#ifdef USE_INKSIDE
 vN=normalize(mat3(modelMatrix)*(bindMatrixInverse*vec4((skinMatrix*vec4(_nrm.x,_nrm.z,-_nrm.y,0.)).xyz,0.)).xyz);
 vec3 s=(skinMatrix*vec4(_side.x,_side.z,-_side.y,0.)).xyz; s=mat3(modelMatrix)*(bindMatrixInverse*vec4(s,0.)).xyz; float hw=length(_side); float want=max(hw,.55*uRes.y/1080./px); vInkW=clamp(hw*px/(.55*uRes.y/1080.),.25,1.); w.xyz+=normalize(s)*want; w.xyz+=normalize(uCam-w.xyz)*.012;
#endif
 if(uHull>0.&&vRest.y<.10){ n=normalize(vec3(n.x,max(n.y,0.)*.3,n.z)+1e-4); w.y+=.018; } /* soles keep their line above the ground */
 if(uHull>0.){ /* line swells on the underside and on the shadow side, thins on top, like a loaded nib */
  float v=texture(uNoise,position*.55+.2).r; float wpx=(1.35+2.1*smoothstep(.25,.75,v)+1.25*smoothstep(.3,-.8,n.y))*uHull*uRes.y/1080.; float dw=clamp(px/62.,.55,1.6); w.xyz+=n*wpx*dw/px; }
 vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}`;
const HERO_F = /* glsl */ `uniform float uHull; uniform int uPart; in vec3 vRest,vW,vN; in float vInkW;
void main(){ vec4 n3=nz(vRest*1.9), n=nz(vRest*.23+.13+(n3.rga-.5)*.022), n2=nz(vRest*.50+.4+(n3.gar-.5)*.03); vec3 N=normalize(gl_FrontFacing?vN:-vN); float px=pxAt(vW);
 vec3 light=vec3(.84,.63,.68), mid=vec3(.74,.48,.55), deep=vec3(.60,.33,.41);
 float R=.78+.22*washIn(1.,.5);
 if(uHull>0.){ put(mid,.45,1.,n,1.); return; }
 if(uPart==1){ if(dot(normalize(vN),normalize(uCam-vW))<.12) discard; /* a stroke seen edge-on would stick out as a spur */ oWash=vec4(1.); oInk=vec4(1.-vInkW,1.,1.,1.); return; }             // authored strokes
 if(uPart==2){ float s=smoothstep(.2,-.6,N.y); put(vec3(.86,.80,.78),.18+.4*s,0.,vec4(.5),1.); return; }
 if(uPart==3){ put(deep,1.,1.,vec4(.5),1.); return; }
 if(uPart==4){ put(vec3(.92,.84,.82),.14,0.,vec4(.5),1.); return; }
 float sh=shadowTap(uShadow,uShadowM,vec4(vW+N*.05,1.),1./2048.,.0012), ndl=dot(N,normalize(uSun+vec3(0.,.1,0.)));
 float shade=smoothstep(.12,-.02,ndl+(n2.r-.5)*.5), core=max(shade,sh*smoothstep(-.1,.3,ndl)*.85);
 /* three transparent washes, each with its own hard, wandering edge */
 /* placed like the drawing: pale throat and chest, one long wash down nape and back, a pool on the flank, another behind the thigh */
 float y=vRest.y, cz=y<2.36?mix(.62,.95,sat((y-1.55)/.81)):mix(.95,1.30,pow(sat((y-2.36)/.92),1.7)), rad=mix(.60,.23,sat((y-1.45)/.9));
 float wob=(n2.b-.5)*.55+(n3.a-.5)*.10, fr=(vRest.z-cz)/rad+wob; float head=smoothstep(3.02,3.22,y);
 float nape=(1.-smoothstep(.16,.24,fr))*(1.-head), pale=smoothstep(.34,.44,fr)*(1.-head)*smoothstep(.72,1.0,y);
 float fl=length((vec2(vRest.z,y)-vec2(-.16,1.16))/vec2(.66,.52))+(n2.b-.5)*1.5+(n.b-.5)*.9+(n3.a-.5)*.22; float flank=(1.-smoothstep(.90,1.0,fl))*.62+(1.-smoothstep(.50,.62,fl))*.25; core*=1.-.72*pale;
 float hz=vRest.z+wob*.35; float thigh=(1.-smoothstep(-.80,-.74,hz))*smoothstep(-1.55,-1.0,hz)*smoothstep(1.45,1.25,y+wob*.3); float shoulder=smoothstep(.10,.14,hz)*(1.-smoothstep(.44,.50,hz))*smoothstep(1.5,1.38,y+wob*.4)*.45;
 float broad=smoothstep(.50,.55,n.b+(n3.a-.5)*.05);
 float topl=smoothstep(.80,.96,ndl+(n2.b-.5)*.34)*smoothstep(1.35,1.62,y);
 float dens=.36+.18*n.b+.17*broad+.27*nape*(1.-.3*broad)+.30*flank+.27*thigh+.12*shoulder+.10*head+core*mix(.36,.20,head); vec3 c=mix(light,mid,sat(.20+.35*nape+.3*broad+.35*core)); c=mix(c,deep,sat(.50*flank+.50*thigh+.35*core));
 float spine=(1.-smoothstep(.05,.10,abs(vRest.x)+(n3.a-.5)*.07))*smoothstep(.2,.6,vN.y+.25)*(1.-head); dens+=.30*spine; c=mix(c,deep,.5*spine); /* a darker wash down the backbone, for the view from behind */
 dens*=1.-.70*topl*(1.-.7*spine); dens*=1.-.66*pale*(1.-.5*core); float under=smoothstep(.95,.5,y)*smoothstep(.1,-.5,N.y); dens+=.24*under;
 float ink=0.; float hs=max(under,core*smoothstep(-.15,-.62,ndl+(n.a-.5)*.3)); float inner=smoothstep(.80,.40,vRest.y)*smoothstep(.36,.16,abs(vRest.x))*.8; hs=max(hs,inner); if(uPart==0&&hs>.05) ink=hatch(vRest,normalize(vec3(.35,.75,.62)),px,hs,n2.a)*smoothstep(.12,.45,hs)*.9;
 put(c,dens,ink,vec4(n2.b,n.g,n2.b,n2.a),1.); }`;
export function heroMaterials(name: string): {
  main: THREE.ShaderMaterial;
  hull: THREE.ShaderMaterial | null;
  depth: THREE.ShaderMaterial;
} {
  const part = { Ink: 1, Eyes: 2, Pupils: 3, Nails: 4, Lids: 5 }[name] ?? 0,
    def: Record<string, unknown> = part === 1 ? { USE_INKSIDE: 1 } : {};
  const mk = (hull: number, side: THREE.Side) =>
    mat({
      vert: SK,
      frag: HERO_F,
      defines: def,
      side,
      uniforms: { uHull: { value: hull }, uPart: { value: part } },
      offset: part === 1 ? -2 : 0,
      stroke: part === 1,
    });
  const hullW = { Lids: 0.55, Nails: 0.62, Eyes: 0.5, Pupils: 0, Ink: 0 }[name] ?? 1;
  return {
    main: mk(0, part === 0 || part === 5 ? THREE.FrontSide : THREE.DoubleSide),
    hull: hullW ? mk(hullW, THREE.BackSide) : null,
    depth: depthMat(SK, def, { uHull: { value: 0 } }),
  };
}
/* ------------------------------------------------ everybody else, and what they carry: the hero's line, their own colours */
const CAST_F = /* glsl */ `uniform float uHull,uAlpha; uniform vec3 uHair,uHide; in vec3 vRest,vW,vN,vTint; in float vInkW;
void main(){ vec4 n=nz(vRest*.9+uHair*3.), n2=nz(vRest*2.3+.4), n3=nz(vRest*6.); vec3 N=normalize(gl_FrontFacing?vN:-vN); float px=pxAt(vW); vec3 c=vTint.x<-1.5?uHide:vTint.x<-.5?uHair:vTint; float hairy=step(vTint.x,-.5)*step(-1.5,vTint.x), hide=step(vTint.x,-1.5);
 float rv=washIn(revealAt(vW.xz),n.a), wf=mix(washFade(vW,n.r),1.,.5), inf=max(inkFade(vW,n.a),.55); if(uAlpha<1.&&n2.r*.6+n3.g*.4>uAlpha) discard;
 if(uHull>0.){ put(c,.4*wf*rv,inf,n,.25); return; } float lum=dot(c,vec3(.333)); if(lum<.16){ put(c,1.,1.,vec4(.5),.6); return; }
 float white=smoothstep(.90,.95,min(c.r,min(c.g,c.b))); float ndl=dot(N,normalize(uSun+vec3(0.,.1,0.))), sh=shadowTap(uShadow,uShadowM,vec4(vW+N*.08,1.),1./2048.,.0018); float shade=smoothstep(.16,-.04,ndl+(n2.r-.5)*.55), core=max(shade,sh*.8*smoothstep(-.1,.3,ndl));
 float plain=(1.-hairy)*(1.-hide)*(1.-smoothstep(130.,240.,px*1080./uRes.y)); /* skin seen from afar is one clean wash, so that eyes and nose can be read */ float broad=smoothstep(.50,.55,n2.b+(n3.a-.5)*.08)*(1.-.85*plain), top=smoothstep(.72,.90,ndl+(n2.b-.5)*.4); vec3 deep=c*c*mix(vec3(.80,.78,.86),vec3(.9),hairy); float dens=.52+.16*broad+.34*core-.26*top*(1.-hairy*.5)+.16*hide; dens=mix(dens,.10+.3*core,white); c=mix(c,deep,sat(.75*core+.18*broad)*(1.-white));
 float ink=hatch(vRest,normalize(vec3(.35,.75,.62)),px,core,n2.a)*smoothstep(.45,.9,core)*.75*(1.-white)*(1.-.9*plain); if(hairy>.5) ink=max(ink,hatch(vRest*vec3(1.,.35,1.),normalize(vec3(.9,.1,.45)),px,.35+.4*core,n2.a)*.8); if(hide>.5) ink=max(ink,step(.70,n3.a)*step(.52,n2.a)*.55*smoothstep(30.,60.,px));
 dens=soak(dens,rv)*wf; put(c,dens,ink*inf,vec4(n2.b,n.g,n2.b,n2.a),.25); }`;
export function castMaterials(hull: number, u: { hair?: [number, number, number]; hide?: [number, number, number] } = {}) {
  const shared = {
      uHair: { value: new THREE.Vector3(...(u.hair ?? [0.4, 0.3, 0.25])) },
      uHide: { value: new THREE.Vector3(...(u.hide ?? [0.8, 0.6, 0.4])) },
      uAlpha: { value: 1 },
    },
    mk = (h: number, side: THREE.Side) =>
      mat({ vert: SK, frag: CAST_F, defines: { USE_TINT: 1 }, side, uniforms: { ...shared, uHull: { value: h } } });
  return {
    main: mk(0, THREE.DoubleSide),
    hull: hull ? mk(hull, THREE.BackSide) : null,
    depth: depthMat(SK, { USE_TINT: 1 }, { uHull: { value: 0 } }),
  };
}
/** Where somebody is looking: pencil lines on the ground, fading outwards, warmer the more he suspects. */
export const gazeMaterial = () =>
  mat({
    offset: -3,
    stroke: true,
    vert: /* glsl */ `in vec3 aFan; out vec3 vW,vF; void main(){ vW=position; vF=aFan; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    frag: /* glsl */ `in vec3 vW,vF; void main(){ vec4 m=nz(vW*.5); float K=uRes.y/1080., far=vF.y+(m.r-.5)*.07, a=vF.z*step(far,.95)*(1.-.35*smoothstep(.3,.95,far)); if(a<.02) discard; /* one flat wash with a firm rim, as if laid with a single brush */ float side=1.-abs(vF.x), px=1./max(fwidth(vF.x),1e-4); float edge=(1.-smoothstep(1.*K,2.6*K,side*px))*step(.30,m.a); edge=max(edge,(1.-smoothstep(1.*K,2.8*K,(.95-far)/max(fwidth(far),1e-4)))*step(.42,m.g)); float c=vF.x*14.+(m.r-.5)*.5, fw=fwidth(c); float ray=(1.-smoothstep(.05,.05+fw*1.4,abs(fract(c)-.5)))*smoothstep(.34,.44,nz(vec3(floor(c)*.37,vF.y*1.6,.3)).a)*.16; vec3 col=mix(vec3(.95,.72,.30),vec3(.93,.45,.20),smoothstep(.55,1.,vF.z)); /* only ever adds: a stain and pencil on whatever is painted there */ oWash=vec4(mix(vec3(1.),col,a*(.62+.16*step(.5,m.b))),1.); oInk=vec4(1.-sat(max(edge*.9,ray)*a),1.,1.,1.); }`,
    side: THREE.DoubleSide,
  });
/** Smoke: puffs that rise, swell and are eaten away, each a pale wash with a curl of ink on its shadow side. */
export const smokeMaterial = () =>
  mat({
    uniforms: { uBrood: U.uBrood },
    vert: /* glsl */ `in vec4 iPos; in vec4 iRot; uniform float uBrood; out vec2 vU; out vec3 vW; out float vT,vR,vThin,vOff; void main(){ vThin=max(0.,iRot.w); vOff=iRot.w<0.?uBrood:0.; float t=fract(uTime*iRot.y+iRot.x); vT=t; vR=iRot.x; float s=mix(.22,1.25,pow(t,.7))*iPos.w; vec3 c=iPos.xyz+vec3(sin(t*5.+iRot.x*9.+uTime*.25)*.35*t+1.5*t*t,.35+iRot.z*pow(t,.85),.25*t); vec3 f=normalize(uCam-c), r=normalize(cross(vec3(0.,1.,0.),f)), u=cross(f,r); vU=position.xy; vW=c+(r*position.x*(1.+1.4*vThin)+u*position.y*(1.-.45*vThin))*s; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    frag: /* glsl */ `in vec2 vU; in vec3 vW; in float vT,vR,vThin,vOff;
 /* a slab in the lake stands before its steam: does one look at rock here? */ bool slab(vec3 d,vec2 at,vec3 s,float w,float g){ vec2 e=vec2(cos(w),sin(w)); for(int i=0;i<4;i++){ float t=(mix(${fl(LAKE)},s.z,float(i)/3.)-uCam.y)/d.y; if(t<0.) continue; vec2 q=uCam.xz+d.xz*t-at; if(length(vec2(max(0.,abs(dot(q,e))-s.x+s.y),dot(q,vec2(-e.y,e.x))))<s.y*1.45+.1+g) return true; } return false; }
 void main(){ if(vOff>.98) discard; float K=uRes.y/1080.; vec4 n=nz(vec3(vU*.42,vR*7.+vT*.35)), m=nz(vec3(vU*1.3,vR*3.+vT*.2)); float d=length(vU)+(n.r-.5)*.62+(m.r-.5)*.16; if(vThin>0.){ vec3 dir=vW-uCam; float g=(m.r-.5)*.3; if(${STEAMY.map(([x, z, a, b, w, top]) => `slab(dir,vec2(${fl(x)},${fl(z)}),vec3(${fl(a)},${fl(b)},${fl(top)}),${fl(w)},g)`).join('||')}) discard; } float gone=max(max(smoothstep(.45,1.,vT),vOff),vThin*(.555+.30*smoothstep(.25,0.,vT))); if(d>.80||m.a*.6+n.b*.4<gone*.95||peek(vW,m.a)) discard; float px=1./max(fwidth(d),1e-4), side=smoothstep(-.3,.7,dot(normalize(vU+1e-3),vec2(.55,-.8))); float e=(.80-d)*px; float ink=(1.-smoothstep(1.*K,2.4*K,e))*smoothstep(.2,.7,side+m.g*.4)*(1.-gone)*.26; float c2=abs(d-.42-.12*n.a)*px; ink=max(ink,(1.-smoothstep(.6*K,1.7*K,c2))*step(.7,side*m.a*2.)*.16*(1.-gone)); float rv=washIn(revealAt(vW.xz),m.a); put(mix(vec3(.80,.80,.76),vec3(.60,.66,.68),side),(.10+.16*side)*(1.-smoothstep(.30,.80,d)*.85)*(1.-.6*gone)*max(rv,.3),ink*inkFade(vW,n.a),vec4(.5),0.); }`,
    side: THREE.DoubleSide,
  });
/* ------------------------------------------------ plants: every blade carries its own coordinates, so its ink is drawn, not detected */
const PV = /* glsl */ `in vec4 aLeaf; in vec4 aInfo; in vec4 iPos; in vec4 iRot; in vec4 iBend; uniform float uHull,uStiff,uTall,uLean;
out vec4 vLeaf,vInfo,vInst; out vec3 vW,vN,vO; out float vRev,vAo,vGhost;
void main(){ vec4 P0=iPos; /* what floats drifts aside from where he has wiped the water away */ if(uTall<.9&&abs(iPos.y-.015)<.0005&&uLens.z>.05){ vec2 o=iPos.xz-uLens.xy; float d=max(length(o),.05), R=uLens.z*1.02; if(d<R+1.5) P0.xz=uLens.xy+o/d*max(d,R+.35*d-.1*R); }  vGhost=iBend.w; vLeaf=aLeaf; vInfo=aInfo; vInst=iRot; vO=position; float s=P0.w, c=cos(iRot.x), sn=sin(iRot.x); vec3 p=position*s; p.xz=vec2(p.x*c+p.z*sn,-p.x*sn+p.z*c); vec3 n=normal; n.xz=vec2(n.x*c+n.z*sn,-n.x*sn+n.z*c);
 vRev=revealAt(P0.xz); float grow=smoothstep(.25,.8,vRev); p*=1.+.07*sin(grow*3.1416)*(1.-uStiff);     /* plants plump up as colour reaches them */
 float lb=length(iBend.xy); if(uLean>0.&&lb>.001){ /* a sapling he walks into goes over in one piece and swings back up */ vec2 d=iBend.xy/lb; float A=uLean*min(lb*1.25,1.), ca=cos(A), sa=sin(A), q=dot(p.xz,d); p.xz+=d*(q*ca+p.y*sa-q); p.y=p.y*ca-q*sa; float nq=dot(n.xz,d); n.xz+=d*(nq*ca+n.y*sa-nq); n.y=n.y*ca-nq*sa; }
 float h=max(0.,p.y), hh=h/max(.3,uTall*s), flex=(1.-uStiff)*hh*hh; vAo=hh;
 float ph=P0.x*.35+P0.z*.27; vec2 wind=vec2(sin(uTime*1.1+ph)+.5*sin(uTime*2.3+ph*2.+aInfo.x*5.),.6*cos(uTime*.9+ph*1.3+aInfo.x*3.))*.045*uWind*uTall*s;
 vec2 b=uLean>0.?vec2(0.):iBend.xy*uTall*s; p.xz+=(b+wind)*flex; p.y-=dot(b,b)/(uTall*s)*.42*flex; float fl=aInfo.y*uWind; p.y+=fl*.035*sin(uTime*3.1+aInfo.x*40.+ph*3.)*(1.+4.*iBend.z);
 vec3 w=p+P0.xyz; { float nc=length(P0.xz-uCam.xz); if(uTall<7.&&uLean>=0.) w=mix(P0.xyz-vec3(0.,.2,0.),w,smoothstep(6.,9.5,nc)); }
 if(uStiff<.9){ for(int i=0;i<12;i++){vec3 d=w-uSph[i].xyz; float r=uSph[i].w*1.18, l=length(d); if(l<r){vec3 dir=normalize(d+vec3(0.,-.25*r,0.)); w+=dir*min((r-l)*.6,.22)*smoothstep(0.,.25,h);} } }
 float px=pxAt(w); if(uHull>0.){ float v=nz(position*.35+iRot.y).r; w+=n*(1.1+2.*smoothstep(.3,.7,v))*uHull*clamp(px/62.,.45,1.5)*uRes.y/1080./px; }
 vN=n; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); if(uHull>0.&&aInfo.w<.5) gl_Position=vec4(2.,2.,2.,1.);}`;
const PAL = /* glsl */ `vec3 pal(float i){ /* the jungle's whole palette */
 if(i<.5)return vec3(.38,.63,.47); if(i<1.5)return vec3(.54,.69,.36); if(i<2.5)return vec3(.76,.74,.38); if(i<3.5)return vec3(.38,.58,.60); if(i<4.5)return vec3(.70,.56,.38); if(i<5.5)return vec3(.85,.46,.22); if(i<6.5)return vec3(.62,.64,.64); if(i<7.5)return vec3(.93,.76,.36); if(i<8.5)return vec3(.42,.60,.48); if(i<9.5)return vec3(.93,.89,.78); if(i<10.5)return vec3(.86,.68,.47); if(i<11.5)return vec3(.76,.38,.27); if(i<12.5)return vec3(.92,.80,.50); if(i<13.5)return vec3(.30,.29,.28);
 /* the swamp's: sulphur, beard moss, peat, wool, bottle, rust */ if(i<14.5)return vec3(.74,.75,.33); if(i<15.5)return vec3(.60,.69,.56); if(i<16.5)return vec3(.55,.47,.38); if(i<17.5)return vec3(.97,.95,.89); if(i<18.5)return vec3(.27,.46,.40); if(i<19.5)return vec3(.78,.52,.26); /* the caves': granite, basalt, glow, sinter, red ochre */ if(i<20.5)return vec3(.80,.76,.69); if(i<21.5)return vec3(.47,.46,.47); if(i<22.5)return vec3(.52,.86,.78); if(i<23.5)return vec3(.93,.86,.68); return vec3(.72,.30,.20);} `;
const PF =
  PAL +
  /* glsl */ `in vec4 vLeaf,vInfo,vInst; in vec3 vW,vN,vO; in float vRev,vAo,vGhost; uniform float uHull,uStiff,uVeins,uTall,uLean;
void main(){ vec4 n=nz(vW*.10+.3), m=nz(vO*.6+vInst.y*3.); vec3 N=normalize(gl_FrontFacing?vN:-vN); float px=pxAt(vW), K=uRes.y/1080.; float wf=washFade(vW,n.r), inf=inkFade(vW,n.a); float rv=washIn(mix(vRev,revealAt(vW.xz),.7),n.a); if(uTall<1.1) inf*=.80; inf*=1.-.45*smoothstep(6.,13.,farAt(vW))*step(uStiff,.79); /* the thicket behind him goes quiet */
 
 /* a tree in his way lifts off the page in blots, from the crown down, and nothing of it is left but its shadow: that is how one sees that something stands there (user, 2026-12-27) */
 if(uLean<-.5&&uGone>0.&&vW.z>${fl(LIFTS.z)}&&vW.x<${fl(LIFTS.x)}&&uTall>1.&&(m.r*.5+n.a*.5)<uGone*1.15-.12) discard; bool stays=uLean<0.; /* has a body he can bump into and no other way to show it: always painted */ { float dl=distance(uSph[1].xyz,uCam); if(distance(vW,uCam)<(stays?0.:min(9.5,.62*dl))*(1.-uAwe)+uAwe*.72*dl+(m.r-.5)*2.5*(stays?uAwe:1.)) discard; } /* nothing hangs in front of the lens */
 /* where the ink has run dry there is no plant left to hide him */ if(pageAt(vW.xz)<8.&&dry(vW,m.r)<.22) discard;
 bool gone=!stays&&vGhost>.01&&(vInfo.w<.5?fract(vLeaf.z*3.7)*.9+.05:1.-clamp(vO.y/max(uTall,1.),0.,1.)*.7-m.r*.35)<vGhost*1.25-.1; if(gone) discard;
 vec3 c=pal(vInfo.z<0.?vInst.z:vInfo.z);
 if(uHull>0.){ put(c,.5*wf*rv,inf,m,0.); return; }
 if(vInfo.w>3.5&&uStove>.5){ /* a kitchen by firelight, and once the stove is out as dark as any cave: three washes round the stove whose edges jump with the flames */ float k=floor(uTime*9.), f=.5+.3*sin(k*2.4)+.2*sin(k*5.1+1.); float d=distance(vO,vec3(-.55,1.95,2.95))+(m.r-.5)*.55-.28*f; float a1=1.-smoothstep(1.50,1.60,d), a2=1.-smoothstep(.86,.94,d); vec3 q=mix(mix(vec3(.40,.25,.20),vec3(.86,.50,.24),a1),vec3(.99,.78,.38),a2); put(q,soak(mix(1.05,.62,a1),rv)*max(wf,.5),hatch(vO,normalize(vec3(.5,.8,.2)),px,.7,m.a)*(1.-a1)*.7*inf,m,0.); return; }
 if(vInfo.w>2.5){ /* the dark inside of a cave: one deep wash, scratched over */ float h=hatch(vO,normalize(vec3(.5,.8,.2)),px,.85,m.a); put(mix(c,vec3(.36,.40,.40),.5*m.b),soak(1.15+.3*m.b,rv)*max(wf,.35),max(h*.8,.18+.3*step(.55,m.r))*inf,m,0.); return; }
 float sh=shadowAt(vW+vec3(0.,.05,0.),n.a); float lit=dot(N,uSun); float ink=0., dens;
 float near=smoothstep(26.,64.,px/K);
 if(abs(uTall-1.21)<.004){ /* fire: bare paper at the heart, then yellow, orange, and red only at the tips. Three wet washes, hardly a line */ float q=vO.y*.95+abs(vLeaf.x)*.16+(m.r-.5)*.5+length(vO.xz)*.55; vec3 fc=mix(vec3(1.,.95,.70),vec3(1.,.78,.26),smoothstep(.30,.36,q)); fc=mix(fc,vec3(.97,.52,.15),smoothstep(.56,.62,q)); fc=mix(fc,vec3(.82,.25,.12),smoothstep(.88,.95,q)); float e=(1.-abs(vLeaf.x))/max(fwidth(vLeaf.x),1e-4); put(fc,(.34+.40*smoothstep(.3,1.,q))*max(wf,.4)*max(rv,.3),(1.-smoothstep(.6*K,1.7*K,e))*smoothstep(.62,.95,q)*.5*inf,m,0.); return; }
 if(vInfo.w<.5){ /* leaf blade: a across, l along, z rand, w half width */
  float a=vLeaf.x,l=vLeaf.y; float hw=1./max(fwidth(a),1e-4); float lim=.30*hw; float w=min((1.15+1.5*m.r)*clamp(px/K/55.,.55,1.5)*K,lim); w=max(w,min(.62*K,lim*1.4)); float e=(1.-abs(a))*hw; ink=1.-smoothstep(w-.6,w+.6,e);
  float gap=smoothstep(.30,.40,m.a+.25*(1.-near)+step(abs(a),.5)); ink*=mix(.55,1.,gap); ink*=.35+.65*smoothstep(1.2,5.,hw); ink*=smoothstep(.3,1.4,hw);
  float big=smoothstep(7.,16.,hw); float mid=(1.-smoothstep(.35*K,1.35*K,abs(a)*hw))*big*smoothstep(1.,.75,l); ink=max(ink,mid*.85);
  if(uVeins>0.){ float v=l*uVeins-abs(a)*.55; float fv=fwidth(v); float vv=(1.-smoothstep(.035,.035+fv*1.4,abs(fract(v)-.5)))*step(fract(floor(v)*.37+vLeaf.z),.72)*smoothstep(.95,.55,abs(a))*smoothstep(.16,.07,fv); ink=max(ink,vv*.6*big); }
  if(uVeins<.5){ float acc=smoothstep(.80,.82,vLeaf.z)*smoothstep(3.,6.,hw+2.*near); float mass=smoothstep(.44,.56,nz(vW*.045+.7).b); /* line lives in the light masses, the dark ones stay wash */ ink*=mix(mix(.13*smoothstep(4.,9.,hw),.85,smoothstep(11.,20.,hw)),1.,acc)*mix(mix(.25,1.,smoothstep(8.,18.,hw)),1.,mass); }
  if(uTall>4.&&uTall<20.){ /* before the colour comes a crown must already stand there as a drawing: ribs first, then the leaflets */ float bare0=1.-sat(rv), rib=step(.1,vInfo.w); ink=max(ink,rib*mix(.0,.7,bare0)*smoothstep(.5,1.4,hw*2.)); ink=max(ink,(1.-rib)*bare0*mix(.34,.62,near)*(1.-smoothstep(w,w+1.2,e))*smoothstep(1.2,2.6,hw)); }
  if(uTall>.95&&uTall<1.05&&uVeins<.5){ /* ferns: the rib is one unbroken tapering line, leaflets carry ink only on a few fronds and along the outer tips */ float rib=step(.1,vInfo.w); ink=rib>.5?.8*smoothstep(.4,1.2,hw*2.)*(1.-.5*l):ink*mix(mix(.18,.75,1.-sat(rv)),1.,max(smoothstep(.84,.86,vLeaf.z),.55*smoothstep(.75,.95,l))); }
  float half_=smoothstep(-.06,.06,a*(vLeaf.z>.5?1.:-1.)); half_=mix(.4,half_,uVeins<.5?.25:.45); dens=.30+.24*half_+.22*smoothstep(.5,.56,m.b)+.22*(1.-l); dens*=1.-.8*smoothstep(.62,.78,m.r+.35*(l-.5)+.25*lit)*(1.-half_*.6);
  if(uVeins<.5){ /* clumps are painted as two or three masses, not leaf by leaf */ float t=vAo+(n.b-.5)*.35+(m.b-.5)*.22+(vLeaf.z-.5)*.22+(nz(vW*.045+.7).b-.5)*.7; float hi=smoothstep(.62,.68,t), lo=1.-smoothstep(.34,.40,t); dens=.44+.10*half_-.24*hi+.30*lo; c=mix(c,c*vec3(1.14,1.10,.80),hi*.6); c=mix(c,c*vec3(.72,.90,.92),lo*.7);} /* sparkles of unpainted paper */
 } else { /* solids: bark, rock, stems, caps */
  float shade=smoothstep(.35,-.15,lit+(m.r-.5)*.6); dens=.26+.25*m.r+.55*shade+.2*smoothstep(.55,.6,m.b); float bark=vInfo.w; if(bark<1.5&&uStiff>.9){ /* rock: moss on top, a few cracks */ float mo=step(.95,uTall)*step(uLean,.5)*(vInfo.z>19.5?0.:1.)*smoothstep(.66,.80,N.y*.80+(m.r-.5)*.34+(m.a-.5)*.22)*.75; c=mix(mix(c,vec3(.72,.66,.56),smoothstep(.45,.6,m.b)),vec3(.60,.68,.44),mo); dens+=mo*.14; }  sh=max(sh*.7,shade*.6);
  if(uLean<0.&&uStiff>.9&&bark<1.5&&vInfo.z>19.5&&vInfo.z<20.5){ float md=smoothstep(.60,.55,lit+(m.a-.5)*.3), sd=smoothstep(.24,.18,lit+(m.a-.5)*.3); c=mix(mix(vec3(.94,.87,.73),vec3(.87,.72,.52),md*.8),vec3(.55,.60,.65),sd*.88); dens=mix(.20+.26*md,.66,sd)/(.55+.9*n.r); shade*=.6; }
  if(bark>1.5){ float u=vLeaf.x*6.2832; float scar=step(3.,uTall)*step(uTall,8.5); float c1=mix(vLeaf.x*floor(9.+7.*fract(vInst.y*5.3))+(m.a-.5)*(.2+.35*fract(vInst.y*3.1))+sin(vO.y*1.7+vInst.y*9.)*.25, vO.y*4.6+.35*sin(u*2.+floor(vO.y*4.6)*2.1)+(m.a-.5)*.5, scar); /* tree ferns carry leaf scars, others furrows */ float fw=fwidth(c1); if(fw>.5)fw=.5; float ln=(1.-smoothstep(.04,.04+fw*1.3,abs(fract(c1)-.5)))*smoothstep(.45,.55,nz(mix(vec3(floor(c1)*.31,vO.y*.22,vInst.y),vec3(cos(u)*.3,floor(c1)*.31,sin(u)*.3),scar)).a+.18*shade); ink=max(ink,ln*.8*smoothstep(.5,.2,fw)); float ring=vO.y*2.2+(m.a-.5); dens*=.85+.3*smoothstep(.4,.6,fract(ring)); }
  if(shade>.1&&near>.05&&uStiff>.02) ink=max(ink,hatch(vW,normalize(vec3(.6,.7,-.4)),px,shade,m.a)*shade*.75*near);
 }
 float depthDark=(1.-smoothstep(0.,.55,vAo))*(1.-uStiff); dens+=.42*depthDark; dens+=.30*sh; c=mix(c,c*c*vec3(.80,.95,1.),sat(.62*depthDark+.30*sh)); c=mix(c,c*vec3(1.12,1.10,.86),.5*smoothstep(.6,1.,vAo)*(1.-uStiff)); 
 dens*=.55+.9*n.r; c=mix(c,vec3(.55,.68,.70),smoothstep(9.,20.,farAt(vW))*.6);
 { float q=calm(vW); if(uStiff<.79||vInfo.w<.5) dens=mix(dens,.46,q*.5); ink*=1.-.25*q; } float bh=behind(vW,m.r); dens*=1.-.42*bh; ink*=1.-.65*bh;
 if(uLean<0.){ float o=(1.-uCave)*max(inRock(vW),/* the dripstones at the foot of the tunnel's wall stand in its dark */ .8*smoothstep(-101.4,-102.4,vW.z)*smoothstep(33.,34.,vW.x)*smoothstep(39.5,38.5,vW.x)); c=mix(c,vec3(.32,.29,.34),o*.8); dens+=o*.8; wf=max(wf,o); }
 dens=soak(dens,rv)*wf; float bare=1.-sat(rv); ink*=inf*(1.-.22*bare); 
 if(vInfo.w<.5&&rv<.02&&ink<.10&&pageAt(vW.xz)<6.) discard; /* of a leaf only its lines are there: he shows through */ put(c,dens,ink,m,0.); }`;
export interface PlantLook {
  stiff: number;
  tall: number;
  veins: number;
  hull: number;
  lean?: number;
}
export function plantMaterials(l: PlantLook) {
  const u = (h: number) => ({
    uHull: { value: h },
    uStiff: { value: l.stiff },
    uTall: { value: l.tall },
    uVeins: { value: l.veins },
    uLean: { value: l.lean ?? 0 },
  });
  return {
    main: mat({ vert: PV, frag: PF, side: THREE.DoubleSide, uniforms: u(0) }),
    hull: l.hull ? mat({ vert: PV, frag: PF, side: THREE.BackSide, uniforms: u(l.hull) }) : null,
    depth: depthMat(PV, {}, u(0)),
  };
}
/* ------------------------------------------------ ground, water, footprints */
export const groundMaterial = () =>
  mat({
    vert: /* glsl */ `in vec4 aGround; in vec2 aTrod,aWarm; out vec3 vW,vN; out vec4 vG; out vec2 vT,vH; void main(){vW=position;vN=normal;vG=aGround;vT=aTrod;vH=aWarm;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    uniforms: { uSpring: { value: new THREE.Vector3(VENT.x, VENT.z, VENT.r) } },
    frag: /* glsl */ `uniform vec3 uSpring; in vec3 vW,vN; in vec4 vG; in vec2 vT,vH;
 void main(){ vec3 p=vec3(vW.x,0.,vW.z); vec4 n=nz(p*.045+.21), m=nz(p*.17+.6), f=nz(p*.55); float px=pxAt(vW), K=uRes.y/1080.; float wf=washFade(vW,n.a), inf=inkFade(vW,n.a); float r=revealAt(vW.xz); /* the floor of the hall, seen from outside, comes with the mouth */ r=max(r,mouthAt()*max(smoothstep(.02,.2,vG.w),smoothstep(-100.,-101.,vW.z)*step(vW.x,40.)*step(0.,vW.x))*(1.-uCave)); float rv=washIn(r,m.a*.6+n.a*.4);
  float open=smoothstep(.35,.65,vG.x+(m.r-.5)*.5); vec3 ochre=vec3(.90,.77,.54), moss=vec3(.60,.68,.40), deep=vec3(.32,.47,.40);
  float pools=smoothstep(.50,.53,n.b+(m.a-.5)*.22), pools2=smoothstep(.57,.60,m.b+(f.a-.5)*.2);
  float dO=.10+.26*pools+.16*pools2; dO*=1.-.85*smoothstep(.56,.64,n.r); float dM=.36+.34*pools+.26*pools2;
  vec3 c=mix(moss,ochre,open); float dens=mix(dM,dO,open); float sh=shadowAt(vW+vec3(0.,.02,0.),m.a)*(1.-.38*calm(vW));
  if(uCave<1.&&vW.x>34.&&vW.x<48.&&vW.z<-99.&&vW.z>-107.){ /* in the tunnel the wall stands in the dark: it throws a shadow on the floor at its foot, narrower and narrower towards the end */ float d=9.; vec2 q0=vec2(35.4,-106.4); ${FOOT.map(([x, z]) => `{ vec2 b=vec2(${fl(x)},${fl(z)})-q0, a=vW.xz-q0; d=min(d,length(a-b*clamp(dot(a,b)/dot(b,b),0.,1.))); q0+=b; }`).join(' ')} float e=2.1*(1.-smoothstep(38.,46.5,vW.x))-d-(m.a-.5)*.35; sh=max(sh,smoothstep(0.,.10,e)*(1.-uCave)); }
  float mk=marsh(vW.xz), wetn=0.; if(mk>0.){ vec3 peat=vec3(.63,.54,.42), scum=vec3(.66,.67,.38); vec3 q=mix(scum,peat,open); float dq=mix(.42+.30*pools+.28*pools2,.26+.34*pools+.22*pools2,open)*(1.-.5*smoothstep(.58,.66,n.r));
   float dp=-vW.y; wetn=smoothstep(-.10,.04,dp+(m.a-.5)*.12); q=mix(q,vec3(.40,.40,.31),wetn*.75); dq+=.30*wetn; /* the bottom: darker and greener the deeper, with a net of light on it */ float dd=smoothstep(.45,1.9,dp); float net=1.-smoothstep(.0,.10,abs(nz(p*.34+vec3(uTime*.012,uTime*.02,0.)).a-.5)); q=mix(q,mix(vec3(.42,.60,.50),vec3(.22,.45,.46),dd),smoothstep(.2,.9,dp)); dq=mix(dq,.55+.5*dd+.25*pools2-.42*net*smoothstep(.5,1.2,dp),smoothstep(.2,.9,dp)); c=mix(c,q,mk); dens=mix(dens,dq,mk)+sh*.2*(1.-wetn)*mk; }
  /* from outside the floor is dark as far as the wall behind it, also where no dust lies */ float back=(1.-uCave)*smoothstep(-101.,-104.,vW.z+(m.r-.5)*1.5)*step(vW.x,36.)*step(0.,vW.x);
  float stone=smoothstep(.30,.62,vG.z+(m.a-.5)*.55+(f.a-.5)*.12), jo=0.; if(stone>0.){ /* bare granite: sheets, joints that run on for metres, hot water ringed by what grows in it */
   vec3 q=mix(vec3(.86,.73,.56),vec3(.60,.67,.72),smoothstep(.50,.56,m.b+(f.a-.5)*.10-/* its blue patches close before the warm ground begins */ .5*smoothstep(43.,48.,vW.x+(n.r-.5)*3.)*smoothstep(56.,51.,vW.x)*smoothstep(-78.,-84.,vW.z))); float dq=.30+.30*pools+.16*smoothstep(.55,.60,m.r); dq*=1.-.7*smoothstep(.56,.63,n.r); float slope=smoothstep(.985,.90,normalize(vN).y); q=mix(q,vec3(.50,.50,.52),slope*.7); dq+=.55*slope;
   vec2 j=mat2(.92,.39,-.39,.92)*vW.xz; float jx=j.x*.21+(m.r-.5)*.8, jz=j.y*.34+(n.a-.5)*1.3, wz=max(fwidth(jz),1e-4); /* its width is taken before the step from sheet to sheet, or every seam became a row of single dots that crawled */ jz+=floor(jx)*.37; vec2 e2=vec2(abs(fract(jx)-.5)/max(fwidth(jx),1e-4),abs(fract(jz)-.5)/wz); jo=max((1.-smoothstep(.7*K,2.1*K,e2.x))*step(.47,m.a),(1.-smoothstep(.6*K,1.8*K,e2.y))*step(.55,f.r))*.55;
   if(vH.x>0.){ /* warm ground: no blue in it, ochre and rose; and round hot water straw, orange, rust and pale lime, one after the other */ float w=smoothstep(.25,.75,vH.x+(m.r-.5)*.5), ro=smoothstep(.50,.56,m.b+(f.a-.5)*.10-/* and the rose ones open behind it */ .5*smoothstep(52.5,48.5,vW.x+(n.r-.5)*3.)*smoothstep(-78.,-84.,vW.z)); q=mix(q,mix(mix(vec3(.93,.79,.56),vec3(.88,.64,.48),ro),vec3(.62,.47,.40),slope*.5),w*.92); dq=mix(dq,.30+.26*pools+.12*ro,w*.6);
    if(vH.y>0.){ float e=(1.-vH.y)*1.6+(m.a-.5)*.34+(f.a-.5)*.16; vec3 r=e<.16?mix(vec3(.95,.84,.50),vec3(.95,.90,.74),smoothstep(.50,.58,m.b+(f.a-.5)*.2)):e<.46?vec3(.92,.61,.29):e<.80?vec3(.76,.44,.27):/* a last breath of straw, no bare paper */ vec3(.94,.82,.58); float in_=smoothstep(1.24,1.16,e+(n.r-.5)*.5)*w; q=mix(q,r,in_); dq=mix(dq,e<.80?.58+.12*pools2:.40,in_); jo*=1.-in_*.8; float ew=max(fwidth(e),1e-4); jo=max(jo,(1.-smoothstep(.6*K,1.9*K,min(abs(e-.46),abs(e-.80))/ew))*step(.44,f.r)*.45*in_); } }
   for(int i=0;i<1;i++){ vec3 s=uSpring; vec2 d=vW.xz-s.xy; float a=atan(d.y,d.x), e=length(d)/s.z+(m.a-.5)*.16+.05*sin(a*5.+s.x); if(e>1.9) continue; /* sinter, rust, orange, straw, and a blue that cannot be true */ float w=smoothstep(1.85,1.35,e+(f.a-.5)*.4); q=mix(q,vec3(.95,.90,.78),w); dq=mix(dq,.14,w);
     vec3 r=e>1.12?vec3(.72,.40,.24):e>.98?vec3(.91,.58,.26):e>.86?vec3(.95,.82,.40):e>.70?vec3(.50,.76,.62):vec3(.24,.62,.66); float in_=smoothstep(1.27,1.22,e); q=mix(q,r,in_); dq=mix(dq,e>.86?.62:mix(.95,.55,smoothstep(.25,.7,e)),in_); jo*=1.-w; for(int k=0;k<4;k++){ float R=k==0?1.24:k==1?.98:k==2?.86:.70; jo=max(jo,(1.-smoothstep(.6*K,2.*K,abs(e-R)*s.z*px))*step(.36,f.r)*(k==2?.9:.45)); }
     if(e<.86){ float g=abs(fract(e*3.2-uTime*.22+m.r)-.5); jo=max(jo,(1.-smoothstep(.5*K,1.6*K,g*s.z/3.2*px))*step(.56,f.a)*.6); dq*=1.-.7*smoothstep(.60,.66,nz(vec3(p.x*.2,uTime*.02,p.z*.6)).b); } }
   if(vG.w>0.||back>0.){ /* the floor of the hall: trodden dust */ float h=vG.w; q=mix(q,mix(vec3(.83,.68,.48),vec3(.66,.54,.44),pools2),h); dq=mix(dq,.34+.22*pools+.2*pools2,h); jo*=1.-.6*h; float fs=fireShade(vW+vec3(0.,.03,0.),m.a,f.a)*mix(1.,.0,smoothstep(2.5,8.,distance(vW.xz,uFire.xz)+(m.r-.5)*4.)*step(uFire.z,vW.z)); { float in_=max((1.-uCave)*h,back), o=max(min(in_,inRock(vW)),back); q=mix(q,vec3(.95,.62,.28),(in_-o)*.9); q=mix(q,vec3(.32,.29,.34),o*.85); dq+=o*1.0; jo*=1.-.6*o; } q=mix(q,vec3(.30,.26,.30),fs*.85); dq+=fs*.75; }
   c=mix(c,q,stone); dens=mix(dens,dq,stone)+sh*.12*stone; }
  if(vT.x>0.){ /* the people's road: brown earth, trodden hard, over grass and rock alike */ float ea=smoothstep(.34,.62,vT.x+(m.r-.5)*.5+(f.a-.5)*.2); vec3 q=mix(vec3(.72,.56,.40),vec3(.58,.43,.31),pools2); float dq=(.44+.20*pools+.18*pools2)*(1.-.45*smoothstep(.56,.64,n.r)); c=mix(c,q,ea*.92); dens=mix(dens,dq,ea); jo*=1.-ea; }
  if(vT.y>0.){ /* wetter and wetter towards the swamp: first dark patches, then nearly all of it, with a shine on the wettest */ float w=smoothstep(.62,.40,m.a*.55+f.a*.2+n.b*.25+.42-.62*vT.y)*min(1.,vT.y*3.); c=mix(c,vec3(.52,.45,.35),w*.75); dens+=.24*w; dens*=1.-.55*w*smoothstep(.57,.63,nz(vec3(p.x*.16,.4,p.z*.6)).b)*smoothstep(.45,.8,vT.y); }
  float hc=0.; for(int i=0;i<3;i++){vec2 d=vW.xz-uSph[i].xz-vec2(.25,-.1); hc=max(hc,smoothstep(1.15,.25,length(d)));} 
  c=mix(c,mix(deep,vec3(.55,.60,.60),open*.8),sh*.72); dens+=sh*mix(.40,.42,open);
  float pd=vG.y+(m.a-.5)*.5; { float bank=smoothstep(1.2,.1,pd); c=mix(c,vec3(.55,.60,.42),bank*.7); dens+=bank*.25; }
  float ink=0.; { ink=hatch(p,normalize(vec3(.55,0.,.85)),px,.35+.6*hc,m.a)*max(hc*sh,.0)*.9; ink=max(ink,hatch(p,normalize(vec3(.8,0.,.6)),px,.25,m.a)*sh*.30*smoothstep(.45,.6,m.r)); }
  ink=max(ink,jo*stone); dens=soak(dens,rv)*mix(wf,1.,max(vG.w*(1.-uCave),back)*smoothstep(48.,24.,farAt(vW))); ink*=inf*(1.-.3*(1.-sat(rv))); if(vW.x>44.&&vW.z<-66.){ /* behind the warm ground the land runs out into the paper, as mist */ float q=max(smoothstep(-116.4,-121.8,vW.z+(m.r-.5)*4.+(f.a-.5)),smoothstep(77.,81.2,vW.x+(m.r-.5)*4.)); dens*=1.-q; ink*=1.-q; } put(c,dens,ink,m,0.); }`,
  });
export const waterMaterial = () =>
  mat({
    vert: `out vec3 vW; void main(){vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}`,
    uniforms: { uPond: { value: new THREE.Vector3() } },
    frag: /* glsl */ `in vec3 vW; uniform vec3 uPond;
 float toRay(vec3 c,vec3 o,vec3 d){vec3 q=c-o; return dot(q,d)<0.?99.:length(cross(q,d));}
 float pd(vec2 q){vec2 d=q-uPond.xy; d.y*=1.3; float a=atan(d.y,d.x); return length(d)-uPond.z*(1.+.13*sin(a*3.+1.)+.07*sin(a*5.));}
 void main(){ vec3 p=vec3(vW.x,0.,vW.z); vec4 n=nz(p*.07+vec3(uTime*.004,0.,0.)), m=nz(p*.3+vec3(0.,uTime*.02,0.)); float px=pxAt(vW),K=uRes.y/1080.; float e=pd(vW.xz)+(m.a-.5)*.16; if(e>.30)discard; float r=revealAt(vW.xz), rv=washIn(r,m.a), wf=washFade(vW,n.r), inf=inkFade(vW,n.a);
  float ink=1.-smoothstep(1.*K,2.3*K,abs(e-.16)*px); ink*=smoothstep(.3,.42,m.r); float e2=abs(fract((e+.05*sin(uTime*.7+m.r*6.))*1.7)-.5)/1.7; ink=max(ink,(1.-smoothstep(.4*K,1.4*K,e2*px))*smoothstep(-1.6,-.1,e)*smoothstep(.56,.64,m.a)*.7);
  float wet=0.; for(int i=0;i<10;i++){float t=uTime-uRip[i].z; if(t<0.||t>3.)continue; float d=length((vW.xz-uRip[i].xy)*vec2(1.,1.15)); float R=.3+t*1.25; for(int j=0;j<2;j++){float q=abs(d-R+float(j)*.38+(m.a-.5)*.12)*px; float g=step(.38,nz(vec3(atan(vW.z-uRip[i].y,vW.x-uRip[i].x)*.35,float(i)*.2,float(j)*.3)).a); ink=max(ink,(1.-smoothstep(.6*K,1.7*K,q))*g*(1.-t/3.)*uRip[i].w*step(float(j)*.38,R)); wet+=smoothstep(.3,.0,abs(d-R+.12))*(1.-t/3.)*.3;} }
  float glint=smoothstep(.57,.64,nz(vec3(p.x*.12+(m.a-.5)*.03,uTime*.012,p.z*.40)).b+(m.r-.5)*.10); float sh=shadowAt(vW,m.a); float dens=.42+.45*smoothstep(0.,-2.4,e)+.25*smoothstep(.5,.54,n.b)+.35*sh; /* what stands behind it hangs in it upside down, in slow upright strokes */ vec4 f=nz(p*.9+vec3(0.,uTime*.03,0.)); float up=nz(vec3(p.x*.45+(f.a-.5)*.05,.3,p.z*.05)).a; dens+=.17*smoothstep(.56,.61,up)*smoothstep(-.4,-1.6,e); dens*=1.-.88*glint; dens=max(0.,dens-wet); vec3 c=mix(vec3(.45,.68,.72),vec3(.30,.50,.52),max(sh*.8,smoothstep(-.5,-3.,e))); c=mix(c,vec3(.36,.60,.52),.55*smoothstep(.56,.61,up)*(1.-glint));
  { /* and so does he */ vec3 V=normalize(vW-uCam), R=normalize(vec3(V.x+(f.a-.5)*.10+.05*sin(p.z*9.+uTime*1.7+f.r*4.),-V.y,V.z)); float mir=9.; vec3 a0=uSph[2].xyz; for(int i=3;i<6;i++){ vec3 b0=uSph[i].xyz; for(int j=0;j<3;j++) mir=min(mir,toRay(mix(a0,b0,float(j+1)/3.),vW,R)-(i==5?.36:.28)); a0=b0; } float mi=smoothstep(.05,-.02,mir)*step(.40,m.g*.5+f.r*.6); c=mix(c,vec3(.72,.46,.55),mi*.8); dens=mix(dens,.72,mi*.75); }
  put(c,dens*wf*rv,ink*inf,m,0.); }`,
  });
/** The stream. vR = metres down, metres across, depth, how steep. A flat pale wash; white strokes go with it, and where it falls it is mostly bare paper. */
export const streamMaterial = () =>
  mat({
    side: THREE.DoubleSide,
    vert: /* glsl */ `in vec4 aRun; in float aFoam; out vec3 vW; out vec4 vR; out float vF; void main(){ vW=position; vR=aRun; vF=aFoam; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    frag: /* glsl */ `in vec3 vW; in vec4 vR; in float vF; void main(){ if(vW.y>.9&&uGone>.35) discard; vec3 p=vec3(vW.x,0.,vW.z); vec4 m=nz(p*.3), f=nz(p*.95), n=nz(p*.07); float px=pxAt(vW),K=uRes.y/1080., st=max(0.,vR.w), rest=max(0.,-vR.w); /* in the swamp it goes under the swamp's own water, with a crumbling edge */ if(rest+(m.r-.5)*.5+(f.a-.5)*.2>.62) discard; /* as it falls it is one sheet, its edges wander slowly */ float e=vR.z+mix((m.a-.5)*.09+(f.a-.5)*.05,(nz(vec3(vR.x*.045-uTime*.10,sign(vR.y)*.3,.4)).a-.5)*.22,smoothstep(.1,.6,st)); if(e<0.) discard;
  float rv=max(washIn(revealAt(vW.xz),m.a),.3), wf=washFade(vW,n.r), inf=inkFade(vW,n.a); float shore=e/max(fwidth(vR.z),1e-5); float ink=(1.-smoothstep(1.*K,2.6*K,abs(shore-1.6*K)))*smoothstep(.30,.42,m.r)*.95*(1.-.45*smoothstep(.1,.6,st));
  /* what drifts: long strokes, two speeds */ float a=nz(vec3(vR.x*.115-uTime*.10,vR.y*.95,.2)).b, b=nz(vec3(vR.x*.21-uTime*.17,vR.y*1.7,.7)).a; float g=max(smoothstep(.565,.625,a+(f.r-.5)*.07),.8*smoothstep(.60,.655,b+(m.g-.5)*.06))*smoothstep(.02,.10,e)*(1.-smoothstep(.05,.6,rest));
  float l=abs(fract(vR.y*1.6+.5*nz(vec3(vR.x*.13-uTime*.09,vR.y*.4,.5)).r*2.)-.5)/1.6; ink=max(ink,(1.-smoothstep(.4*K,1.5*K,l*px))*smoothstep(.55,.63,nz(vec3(vR.x*.17-uTime*.13,vR.y*.7,.9)).a)*.6*(1.-st));
  vec3 c=mix(vec3(.55,.76,.78),vec3(.30,.55,.60),smoothstep(.08,.24,e)); c=mix(c,vec3(.45,.60,.44),.5*smoothstep(-62.,-34.,vW.z)); float dens=.34+.34*smoothstep(.05,.24,e)+.16*smoothstep(.5,.54,n.b); float sh=shadowAt(vW,m.a); dens+=.3*sh; c=mix(c,vec3(.20,.38,.44),sh*.4); dens*=1.-.9*g;
  if(st>.01){ /* falling: the river's own strokes, upright and faster, mostly bare paper */ float q=nz(vec3(vR.x*.055-uTime*.30,vR.y*.85,.3)).b, w=nz(vec3(vR.x*.09-uTime*.42,vR.y*1.6,.8)).a; float blue=max(smoothstep(.50,.55,q+(f.r-.5)*.04),.6*smoothstep(.57,.61,w)); c=mix(c,mix(vec3(.62,.82,.86),vec3(.34,.60,.68),blue),st); dens=mix(dens,.13+.40*blue,st); }
  /* where it lands: broken white that runs out into the river, no line round it */ { float fo=smoothstep(.42,.62,vF*.95+(nz(vec3(vR.x*.16-uTime*.22,vR.y*.8,.6)).a-.5)*1.3+(m.g-.5)*.2)*step(.01,vF); dens*=1.-.8*fo; ink*=1.-.7*fo; }
  float wet=0.; for(int i=0;i<10;i++){float t=uTime-uRip[i].z; if(t<0.||t>2.4)continue; float d=length((vW.xz-uRip[i].xy)*vec2(1.,1.15)); float R=.25+t*1.0; for(int j=0;j<2;j++){float q=abs(d-R+float(j)*.34+(m.a-.5)*.12)*px; ink=max(ink,(1.-smoothstep(.6*K,1.9*K,q))*step(.36,f.g)*(1.-t/2.4)*uRip[i].w*step(float(j)*.34,R)); wet+=smoothstep(.3,.0,abs(d-R+.12))*(1.-t/2.4)*.4;} }
  dens=max(.02,dens-wet); float bh=behind(vW,m.r); dens*=1.-.34*bh; put(c,soak(dens,rv)*wf,ink*inf,m,0.); }`,
  });
/** The swamp's water. vD = metres of it. Peat-dark, streaked with bare sky; he is a stain below it, his neck is mirrored in it, and where he goes under it is wiped away. */
export const bogMaterial = () =>
  mat({
    vert: `in float aDepth; out vec3 vW; out float vD; void main(){ vW=position; vD=aDepth; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    frag: /* glsl */ `in vec3 vW; in float vD;
 float toRay(vec3 c,vec3 o,vec3 d){vec3 q=c-o; return dot(q,d)<0.?99.:length(cross(q,d));}
 void main(){ if(vD<-.12||marsh(vW.xz)<.02) discard; vec3 p=vec3(vW.x,0.,vW.z); vec4 n=nz(p*.07+vec3(uTime*.003,0.,0.)), m=nz(p*.3+vec3(0.,uTime*.015,0.)), f=nz(p*.9+vec3(0.,uTime*.03,0.)); float px=pxAt(vW),K=uRes.y/1080.; float e=vD+(m.a-.5)*.07; if(e<0.) discard;
  float rv=max(washIn(revealAt(vW.xz),m.a),.45), wf=washFade(vW,n.r), inf=inkFade(vW,n.a); vec3 V=normalize(vW-uCam); float ink=0.; float open_=1.-smoothstep(3.5,7.5,distance(vW.xz,uSph[1].xz)+(m.r-.5)*2.); /* quiet water round him */
  /* wiped away with a wet brush where he is under */
  float L=(uLens.z-length((vW.xz-uLens.xy)*vec2(.92,1.12)))+(m.r-.5)*1.5+(f.a-.5)*.35; /* along the bank the surface stays: it is water he is under, not a pit */ L=min(L,(vD-.42)*3.+(m.a-.5)*.5); if(uLens.z>.05){ if(L>0.) discard; ink=max(ink,(1.-smoothstep(1.2*K,2.8*K,-L*px))*smoothstep(.30,.42,f.r)*.9); }
  float deep=smoothstep(.25,1.5,vD+(m.b-.5)*.35), mid=smoothstep(.10,.16,vD+(m.r-.5)*.12);
  float shore=vD/max(fwidth(vD),1e-5); ink=max(ink,(1.-smoothstep(1.*K,2.4*K,abs(shore-1.5*K)))*smoothstep(.36,.46,m.r)*.9); { float g=fract(vD*3.2+.10*sin(uTime*.6+m.r*7.)), gw=max(fwidth(vD*3.2),1e-5); ink=max(ink,(1.-smoothstep(.5*K,1.5*K,abs(g-.5)/gw))*(1.-smoothstep(.15,.75,vD))*smoothstep(.55,.63,m.a)*.55); }
  vec3 c=mix(vec3(.60,.66,.44),vec3(.33,.50,.42),mid); c=mix(c,vec3(.23,.43,.41),deep); float dens=mix(.30,.60,mid)+.34*deep+.20*smoothstep(.5,.54,n.b);
  /* long strokes of bare paper: the sky */ float glint=smoothstep(.605,.70,nz(vec3(p.x*.060+(m.a-.5)*.03,uTime*.008,p.z*.34)).b+(m.r-.5)*.10)*mid*(1.-.55*open_); dens*=1.-.66*glint;
  /* trunks and leaves are mirrored as slow upright strokes */ float up=nz(vec3(p.x*.5+(f.a-.5)*.05,.3,p.z*.05)).a; dens+=.11*smoothstep(.60,.68,up)*deep*(1.-glint);
  /* duckweed in rafts with crisp, crumbling edges. He pushes it apart */
  float away=1.; for(int i=0;i<7;i++) if(uSph[i].y+uSph[i].w>-.25) away=min(away,smoothstep(uSph[i].w*1.1,uSph[i].w*2.4,distance(vW.xz,uSph[i].xz))); float weed=smoothstep(.590,.625,n.a*.6+n.r*.4+(m.g-.5)*.14+(f.a-.5)*.09-.12*(1.-away)-.05*open_+.045*(1.-smoothstep(.6,1.6,vD))); weed*=smoothstep(.04,.12,vD); { c=mix(c,vec3(.62,.69,.36),weed); dens=mix(dens,.60+.12*smoothstep(.45,.6,m.a),weed); }
  /* him, down there: a stain that moves */ float body=0.; vec3 q=V; q.y*=1.25; q=normalize(q); for(int i=0;i<7;i++){ if(uSph[i].y>-.1||i==5) continue; float d=toRay(uSph[i].xyz,vW,q)-uSph[i].w*.95+(m.a-.5)*.45; body=max(body,smoothstep(.12,-.02,d)*smoothstep(3.4,.4,-uSph[i].y)); } c=mix(c,vec3(.36,.27,.36),body*.55*(1.-weed)); dens+=.42*body*(1.-weed)*(1.-.5*glint);
  /* and his neck, upside down, in strokes that never hold still */ vec3 R=vec3(V.x+(f.a-.5)*.10+.05*sin(p.z*9.+uTime*1.7+f.r*4.),-V.y,V.z); R=normalize(R); float mir=9.; vec3 a0=uSph[2].xyz; for(int i=3;i<6;i++){ vec3 b0=uSph[i].xyz; for(int j=0;j<3;j++){ vec3 c0=mix(a0,b0,float(j+1)/3.); if(c0.y>.05) mir=min(mir,toRay(c0,vW,R)-(i==5?.36:.27)); } a0=b0; } float mi=smoothstep(.05,-.02,mir)*step(.40,m.g*.5+f.r*.6)*(1.-weed); c=mix(c,vec3(.66,.42,.50),mi*.85); dens=mix(dens,.85,mi*.8);
  /* rings, and the wake he draws */ float wet=0.; for(int i=0;i<10;i++){float t=uTime-uRip[i].z; if(t<0.||t>3.)continue; float d=length((vW.xz-uRip[i].xy)*vec2(1.,1.15)); float Rr=.3+t*1.25; for(int j=0;j<2;j++){float s=abs(d-Rr+float(j)*.38+(m.a-.5)*.12)*px; float g=step(.38,nz(vec3(atan(vW.z-uRip[i].y,vW.x-uRip[i].x)*.35,float(i)*.2,float(j)*.3)).a); ink=max(ink,(1.-smoothstep(.6*K,1.7*K,s))*g*(1.-t/3.)*uRip[i].w*step(float(j)*.38,Rr)); wet+=smoothstep(.3,.0,abs(d-Rr+.12))*(1.-t/3.)*.3;} }
  if(uNeck.z>.02){ float d=length((vW.xz-uNeck.xy)*vec2(1.,1.1)); for(int j=0;j<3;j++){ float r0=.40+float(j)*.30+.05*sin(uTime*2.+float(j)*2.); float s=abs(d-r0+(f.a-.5)*.10)*px; ink=max(ink,(1.-smoothstep(.7*K,2.*K,s))*step(.30+.13*float(j),f.r)*uNeck.z*(1.-.28*float(j))); } wet+=uNeck.z*smoothstep(.75,.35,d)*.55; }
  if(uBeam.w>.02){ /* where the man on the raft is looking: a warm wash with one firm edge, paler than the water */ vec2 q=vW.xz-uBeam.xy; float d=length(q)+(m.a-.5)*.35, a=abs(atan(q.x,q.y)-uBeam.z); a=min(a,6.2832-a); float w=.60-a+(m.r-.5)*.05, in_=smoothstep(-.01,.07,w)*smoothstep(uBeamR.x+.1,uBeamR.x-.1,d)*smoothstep(.9,1.3,d); vec3 warm=mix(vec3(.90,.80,.44),vec3(.93,.55,.30),uBeamR.y); float k=in_*uBeam.w; k*=.86+.28*(n.r-.5); c=mix(c,warm,.66*k); dens=mix(dens,.52,.60*k); float edge=min(w*d,uBeamR.x-d); ink=max(ink,(1.-smoothstep(1.2*K,3.*K,abs(edge)*px))*step(.9,d)*step(-.05,w)*step(d,uBeamR.x+.1)*step(.36,m.g)*.75*uBeam.w); }
  float sh=shadowAt(vW,m.a); dens+=.30*sh*(1.-weed*.4); c=mix(c,vec3(.16,.30,.30),sh*.35); dens=max(.02,dens-wet); dens=soak(dens,rv)*wf*(1.+.0*n.g); float bh=behind(vW,m.r); dens*=1.-.34*bh; put(c,dens,ink*inf,m,0.); }`,
  });
export const printMaterial = () =>
  mat({
    offset: -4,
    vert: /* glsl */ `in vec4 iPos; in vec4 iRot; out vec2 vU; out vec3 vW; out float vA,vOpen; void main(){ vU=position.xz; float c=cos(iPos.w),s=sin(iPos.w); vec2 q=position.xz*.275; q=vec2(q.x*c+q.y*s,-q.x*s+q.y*c); vW=iPos.xyz+vec3(q.x,.018+dot(q,iRot.zw),q.y); vA=iRot.x; ${SPRINGS.map((s) => `if(distance(vW.xz,vec2(${s.x.toFixed(2)},${s.z.toFixed(2)}))<${(s.r * 1.1).toFixed(2)}) vA=0.;`).join('')} vOpen=iRot.y; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    frag: /* glsl */ `in vec2 vU; in vec3 vW; in float vA,vOpen;
 void main(){ vec4 m=nz(vW*.5); float px=pxAt(vW)*.36,K=uRes.y/1080.; vec2 u=vU; float r=length(u*vec2(1.1,1.))-.72-(m.a-.5)*.2; float t=9.; for(int i=0;i<3;i++){float a=(float(i)-1.)*.75; t=min(t,length((u-vec2(sin(a),cos(a))*.74)*vec2(1.,.9))-.19);} float d=min(r,t); if(d>.12)discard;
  float back=smoothstep(.3,-.5,u.y+.2*u.x); float ink=(1.-smoothstep(.6*K,1.7*K,abs(d)*px))*smoothstep(.35,.5,m.r+.35*back)*.55; float rv=washIn(revealAt(vW.xz),m.a); float in_=smoothstep(.05,-.05,d);
  if(in_*vA<.02&&ink*vA<.02)discard; float gr=smoothstep(.35,.65,vOpen), sh=shadowAt(vW,m.a); put(mix(mix(vec3(.46,.55,.32),vec3(.82,.68,.47),gr),vec3(.42,.50,.46),sh*.7),(mix(.62,.24,gr)+.42*sh+.34*back*smoothstep(.0,-.35,d))*in_*vA*rv*washFade(vW,m.r),ink*vA*inkFade(vW,m.r),m,0.); }`,
  });

/* ------------------------------------------------ the caves */
/** how much of the mountain has been painted in */ export const U_SEEN = { value: 0 };
/** Pictures on the wall: what is painted there, and a herd in four frames. */
export const PICTURES = {
  uMural: { value: null as THREE.Texture | null },
  uHerd: { value: null as THREE.Texture | null },
  uRun: { value: 0 },
  /** how much of the waiting picture is painted, 0..1 */ uDone: { value: 0 },
};
/** The wall of the hall. vK: height of the wall, how far up it, which bed, metres along */
export const cliffMaterial = () =>
  mat({
    side: THREE.DoubleSide,
    uniforms: PICTURES,
    vert: /* glsl */ `in vec4 aRock; out vec3 vW,vN; out vec4 vK; void main(){ vW=position; vN=normal; vK=aRock; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    frag: /* glsl */ `in vec3 vW,vN; in vec4 vK; uniform sampler2D uMural,uHerd; uniform float uRun,uDone;
 void main(){ vec4 n=nz(vW*vec3(.05,.03,.05)+.2), m=nz(vW*.19+.6), f=nz(vW*.6); float px=pxAt(vW), K=uRes.y/1080.;
  vec3 N=normalize(gl_FrontFacing?vN:-vN); float wf=mix(washFade(vW,n.r),1.,max((1.-uCave)*smoothstep(48.,24.,farAt(vW)),.55)), inf=max(inkFade(vW,n.a),.5); float rv=washIn(max(revealAt(vW.xz),revealAt(vW.xz+N.xz*2.5)),n.a); /* from outside it is only the dark in the hole, and comes with the mouth */ rv=max(rv,(1.-uCave)*washIn(mouthAt(),n.a));
  vec3 L=normalize(vec3(0.,1.4,0.)+vec3(uSph[1].x,0.,-94.)-vW); float lit=dot(N,L)+(m.r-.5)*.5, shade=smoothstep(.30,-.10,lit), top=smoothstep(.55,.85,lit);
  vec3 warm=vec3(.80,.66,.49), cool=vec3(.55,.47,.44); float blot=smoothstep(.50,.55,n.b+(m.a-.5)*.16); vec3 c=mix(warm,cool,blot*.55+shade*.45); float chalk=0.; float dens=.16+.18*blot+.42*shade-.10*top+.14*smoothstep(.55,.59,m.b)+.10;
  float tu=smoothstep(37.,41.,vW.x+(m.r-.5)*3.); /* 1 in the tunnel: there it is the mountain's beds */
  /* water has run down it for ten thousand years */ float st=nz(vec3(vW.x*.23+vW.z*.11,vW.y*.018,vW.z*.23)).a, s2=nz(vec3(vW.x*.7,vW.y*.03,vW.z*.7)).a; float run=smoothstep(.56,.62,st+(f.a-.5)*.05)*smoothstep(.05,.45,vK.y)+.55*smoothstep(.62,.66,s2); run*=1.-.85*tu; c=mix(c,vec3(.46,.36,.32),run*.7); dens+=.34*run;
  /* joints: long upright ones, and shells that have split off */ float a1=nz(vec3(vW.x*.13+vW.z*.07,vW.y*.022,vW.z*.13)+.31).a, a2=nz(vec3(vW.x*.06,vW.y*.10,vW.z*.06)+.7).a; float ink=(1.-smoothstep(.7*K,2.3*K,abs(a1-.5)/max(fwidth(a1),1e-5)))*step(.40,m.a)*.85; ink=max(ink,(1.-smoothstep(.6*K,1.9*K,abs(a2-.52)/max(fwidth(a2),1e-5)))*step(.46,m.g+.0)*.7); ink*=1.-tu; if(tu>0.){ float bi=floor(vK.z), bu=fract(vK.z), bh=fract(sin(bi*127.1+11.7)*43758.5453); vec3 bt=bh<.34?vec3(.93,.84,.68):bh<.62?vec3(.82,.76,.67):bh<.84?vec3(.90,.73,.50):vec3(.80,.52,.34); c=mix(c,mix(bt,vec3(.55,.60,.65),shade*.7),tu*.85); dens+=.16*bh*tu; float bl=1.-smoothstep(1.*K,2.6*K,min(bu,1.-bu)/max(fwidth(vK.z),1e-5)); ink=max(ink,bl*step(.34,m.a)*tu); dens+=.22*tu*smoothstep(.30,.0,bu+(f.a-.5)*.2); } ink=max(ink,hatch(vW,abs(N.x)>abs(N.z)?normalize(vec3(.15,.7,.7)):normalize(vec3(.6,.75,.2)),px,shade,m.a)*shade*(abs(N.x)>abs(N.z)?.36:.6));
  if(vK.y>=0.){ float e=(1.-vK.y)*vK.x*px; ink=max(ink,1.-smoothstep(1.6*K,3.4*K,e)); }
  if(vW.z<${fl(WALL + 0.9)}){ vec2 u=vec2((vW.x-${fl(MURAL.x0)})/${fl(MURAL.x1 - MURAL.x0)},(vW.y-${fl(FLOOR)})/${fl(MURAL.h)}); float calm_=smoothstep(-.02,.03,u.x)*smoothstep(1.02,.97,u.x)*smoothstep(1.05,.85,u.y); ink*=1.-.75*calm_; dens*=1.-.35*calm_; c=mix(c,vec3(.90,.76,.55),calm_*.6);
   if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ u+=(f.ra-.5)*vec2(.0011,.0045); vec4 q=texture(uMural,u); { vec2 h=vec2((vW.x-${fl(HERD.x0)})/${fl(HERD.x1 - HERD.x0)},(vW.y-${fl(HERD.y0)})/${fl(HERD.y1 - HERD.y0)}); if(h.x>0.&&h.x<1.&&h.y>0.&&h.y<1.){ vec4 g=texture(uHerd,vec2(h.x,(h.y+3.-mod(floor(uRun),4.))*.25)); /* it runs behind what the old man paints */ q=vec4(mix(g.rgb,q.rgb,q.a),max(q.a,g.a)); } }
    float a=q.a*(.72+.5*f.g)*smoothstep(.12,.34,q.a+f.g*.3)*mix(.22,1.,uCave); float white=smoothstep(.80,.92,min(q.r,min(q.g,q.b))); chalk=white*sat(a*1.6); ink=max(ink,white*smoothstep(.10,.35,q.a)*(1.-smoothstep(.45,.80,q.a))*step(.36,m.a)*.75); c=mix(c,q.rgb,sat(a*1.25)); dens=mix(dens,mix(.86,.03,white),sat(a)); if(uDone>0.&&chalk>.1){ /* he lays the colour on from the feet up while the shadow sits */ float on=smoothstep(.02,-.02,u.y+(m.r-.5)*.25-uDone*1.15); c=mix(c,vec3(.66,.29,.18),on); dens=mix(dens,.8,on); chalk*=1.-on; } ink=max(ink*(1.-a),(1.-white)*smoothstep(.20,.10,dot(q.rgb,vec3(.333)))*a); } }
  { float s=fireShade(vW,m.a,f.a)*(1.-.93*chalk); c=mix(c,mix(vec3(.30,.22,.24),c*vec3(.45,.34,.36),.35),s*.84); dens+=s*.62; { /* the tunnel gets lighter towards its end */ float o=(1.-uCave)*(1.-smoothstep(38.,46.,vW.x+(m.r-.5)*3.)); c=mix(c,vec3(.30,.27,.32),o*.85); dens+=o*1.35*smoothstep(-.2,.25,.9-vK.y*.4); ink*=1.-.88*o; } ink=max(ink,hatch(vW,normalize(vec3(.7,.7,.1)),px,.55,m.a)*s*.5); }
  dens=soak(dens,rv)*wf; put(c,dens,ink*inf,m,0.); }`,
  });
/** The rock of the mountain. It is laid down in beds. hull: its ink line, which stands behind every edge that lies before something else. */
/** the same rock, for the sun's picture of what stands in its way */
export const rockShade = (uniforms: Record<string, THREE.IUniform>) =>
  depthMat(`uniform vec3 uLow; uniform float uSize; void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position*uSize+uLow,1.); }`, {}, uniforms);
export const rockMaterial = (hull: number, uniforms: Record<string, THREE.IUniform>, /** goes from the page while he is in the hall */ lifts = true, /** the face of the camp's high ground: its second number says where rock hangs right over it, and only there it is dark */ face = false) =>
  mat({
    uniforms,
    side: hull ? THREE.BackSide : THREE.FrontSide,
    vert: /* glsl */ `in vec4 aRock; uniform vec3 uLow; uniform float uSize; out vec3 vW,vN; out float vB; out vec4 vK; ${face ? 'out vec2 vO;' : ''} void main(){ vec3 w=position*uSize+uLow; ${
      hull
        ? `float px=pxAt(w), v=nz(w*.21).r; w+=normal*(1.2+2.4*smoothstep(.3,.7,v)+1.1*smoothstep(.2,-.7,normal.y))*clamp(px/40.,.5,1.3)*uRes.y/1080./px;`
        : ''
    } vW=w; vN=normal; vK=aRock; ${face ? 'vO=aRock.yw; vK.yw=vec2(0.);' : ''} vB=aRock.z*18.; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    frag: /* glsl */ `in vec3 vW,vN; in float vB; in vec4 vK; ${face ? 'in vec2 vO;' : ''}
 float line(float c,float w,float K){ return 1.-smoothstep(w*.4*K,w*K,min(fract(c),1.-fract(c))/max(fwidth(c),1e-5)); }
 float hs(float n){ return fract(sin(n*127.1+11.7)*43758.5453); }
 void main(){ vec4 n=nz(vW*vec3(.05,.03,.05)+.2), m=nz(vW*.19+.6), f=nz(vW*.6); float px=pxAt(vW), K=uRes.y/1080.;
  /* the far side of the gate goes with it, or slivers of it would hang there */ if(${lifts ? 1 : 0}==1&&(vW.x<${fl(LIFTS.x + 2.4)}||vW.z>${fl(LIFTS.gate)})&&n.r*.35+m.r*.4+f.a*.25<uGone*1.15-.12) discard; if(peek(vW,m.a)) discard;
  ${lifts ? '' : '/* a thorn on the rim of the topmost basin, left over from making the rock */ if(vW.y>2.06&&distance(vW.xz,vec2(54.03,-106.64))<.42) discard;'}
  /* the colour climbs up the rock with an edge that wanders from height to height, so that it leaves no white holes; a cleft in the lip of the mouth comes with the rock round it */ vec2 wo=vW.xz+(vec2(nz(vW*vec3(.012,.05,.012)+.4).a,nz(vW*vec3(.012,.05,.012)+.9).a)-.5)*6.+(vec2(m.a,m.r)-.5)*1.2; float rv=max(washIn(max(revealAt(wo),revealAt(wo+vec2(0.,3.+${lifts ? '1.1*smoothstep(17.3,16.8,vW.x)*smoothstep(.22,.42,vK.y)*smoothstep(.85,.65,vK.y)*smoothstep(6.2,6.6,vW.y)' : '0.'}))),n.a),(1.-uCave)*smoothstep(.10,.16,vK.y+(m.r-.5)*.2)*washIn(mouthAt(),n.a)), wf=mix(washFade(vW,n.r),1.,.6), inf=max(inkFade(vW,n.a),.55);
  ${hull && !lifts ? '/* an outline lies where the rock turns away. Slivers left over from thinning the rock tip back though the rock there faces him: they stood before it as rows of dots */ if(dot(normalize(vN),normalize(uCam-vW))>.45) discard;' : ''}
  ${hull && face ? '/* no line where turf meets turf */ if(vO.y>.05&&vN.y>.45) discard; /* where the picture is taken close to the rock or through it, ink that faces away is no outline */ { vec3 a=uCam,d=uSph[1].xyz-a; float t=dot(vW-a,d)/dot(d,d); if(distance(vW,a)<7.||(t>0.&&t<1.02&&length(vW-a-d*t)<(dot(normalize(vW-a),normalize(vN))>.15?4.5:3.2))) discard; }' : ''}${hull ? `/* where the rock before him is gone one would look at the back of its ink */ if(uGone>.2&&vW.x>40.) discard; /* and on the warm ground, wherever the picture is taken through a rock: ink that faces away is no outline */ if(uSph[1].x>${fl(WARM_SIDE.inks)}&&uSph[1].z<${fl(WARM_SIDE.z)}){ vec3 a=uCam,d=uSph[1].xyz-a; float t=dot(vW-a,d)/dot(d,d); if(t>0.&&t<1.02&&length(vW-a-d*t)<8.&&dot(normalize(vW-a),normalize(vN))>.15) discard; } ${face ? '' : `/* of the mountain only while he is outside */ ${lifts ? 'if(uGone<.2)' : ''}{ vec3 a=uCam,d=uSph[1].xyz+vec3(0.,.6,0.)-a; float t=dot(vW-a,d)/dot(d,d); if(t>.5&&t<(dot(normalize(vW-a),normalize(vN))>.35?1.5:1.02)&&length(vW-a-d*t)<2.5) discard; }`} put(vec3(.42,.40,.40),.4*wf*rv,inf,m,0.); return;` : ''}
  vec3 N=normalize(vN); float occ=vK.x+(m.r-.5)*.22+(f.a-.5)*.10, lit=dot(N,uSun)+(m.a-.5)*.34+(f.a-.5)*.12;
  /* three washes with edges: bare paper in the light, sand, then cool granite on the far side; and umber where rock hangs over rock */
  float mid=smoothstep(.60,.55,lit), shade=smoothstep(.24,.18,lit), under=smoothstep(.56,.62,occ+.16*smoothstep(.1,-.6,N.y)), flat_=smoothstep(.62,.76,N.y+(m.a-.5)*.25);
  ${face ? '/* calm: one side is lit, the other is not, and umber lies only under an edge */ lit=dot(N,uSun)+(m.a-.5)*.10; mid=smoothstep(.60,.55,lit); shade=smoothstep(.24,.18,lit); under=smoothstep(.40,.50,vO.x+(f.a-.5)*.06); float turf=smoothstep(.13,.17,vO.y+(n.a-.5)*.36+(m.a-.5)*.22+(f.a-.5)*.05)*step(.02,vO.y)*smoothstep(.55,.7,N.y);' : ''}
  vec3 c=mix(vec3(.94,.87,.73),vec3(.87,.72,.52),mid*.8); float dens=.13+.20*mid+.10*smoothstep(.52,.57,m.b)*mid; float ink=0.;
  c=mix(c,vec3(.55,.60,.65),shade*.88); dens=mix(dens,.52+.12*smoothstep(.50,.55,n.b),shade);
  /* each bed has its own colour; the thin ones are rust */ float id=floor(vB), h=hs(id); vec3 t=h<.34?vec3(.93,.84,.68):h<.62?vec3(.82,.76,.67):h<.84?vec3(.90,.73,.50):vec3(.80,.52,.34); c=mix(c,t,.55*(1.-.6*shade)); dens+=.12*h*(1.-flat_); ink=line(vB,2.6,1.*K)*step(.36,m.a+.3*under)*(1.-flat_); { float q=vB*3.+(n.a-.5)*2.; ink=max(ink,line(q,1.3,K)*step(.56,m.g*.5+f.a*.5)*.5*(1.-flat_)); }
  ${
    lifts
      ? ''
      : `/* the warm ground's own: every bed a wash of its own, sand, ochre, rose; the thin ones rust */ float warmth=0.; { float b=mod(id,18.); bool thin=b==1.||b==4.||b==6.||b==8.||b==11.||b==15.; vec3 w=thin?vec3(.74,.44,.29):h<.36?vec3(.91,.73,.48):h<.66?vec3(.87,.63,.45):vec3(.93,.80,.56); w=mix(w,w*vec3(.92,.84,.80),smoothstep(.52,.57,n.b+(m.a-.5)*.2)); w=mix(w,w*vec3(.68,.66,.76),shade); warmth=.84*(1.-.30*flat_); c=mix(c,w,warmth); dens=mix(dens,.36+.13*smoothstep(.50,.55,m.b)+.20*shade+(thin?.10:0.),warmth); }`
  }
  /* what lies flat is dusty and pale, with a little lichen */ c=mix(c,mix(vec3(.93,.86,.70),vec3(.78,.76,.50),smoothstep(.57,.61,m.b+(f.a-.5)*.1)*.7),flat_*.8); dens=mix(dens,.16+.14*smoothstep(.57,.61,m.b),flat_*.85);
  { /* round the fall it is wet, dark and cool, and moss grows where the spray lies */ float fx=abs(vW.x-${fl(FALLS.x)}), k=smoothstep(-91.,-88.,vW.z), wet=smoothstep(2.5,2.2,fx-.10*max(0.,8.-vW.y)+(m.r-.5)*2.2+(f.a-.5)*.4)*k, mo=smoothstep(5.4,2.6,fx+(m.a-.5)*2.)*k*smoothstep(13.,8.,vW.y)*smoothstep(.56,.64,N.y*.62+(n.a-.5)*.55+(m.b-.5)*.45+.04); c=mix(c,vec3(.47,.53,.56),wet*.62); dens+=.26*wet; c=mix(c,mix(vec3(.60,.70,.40),vec3(.42,.56,.36),smoothstep(.5,.56,m.b)),mo*.85); dens+=.16*mo; ink*=1.-.5*mo; }
  { /* the hollow behind the water lies in the shade of the slab */ float al=smoothstep(-83.2,-83.6,vW.z)*smoothstep(-89.5,-89.,vW.z)*smoothstep(11.1,10.8,vW.y), h=vW.y-.34*pow(abs(vW.x-${fl(FALLS.x)}),1.6)+(n.a-.5)*5.+(m.a-.5)*1.6; under=max(under,al*(.62*smoothstep(3.1,3.5,h)+.38*smoothstep(6.2,6.6,h))); }
  ${face ? '/* in the shade under an edge no lines of the beds: bent as they are there they look like the grain of wood */ ink*=1.-under;' : ''}
  c=mix(c,vec3(.44,.38,.36),under*.78); dens+=.34*under;
  if(vK.w>0.){ /* a basin of hot water: straw at its rim, then orange and rust down the wall */ float e=(1.-vK.w)*1.6+(m.a-.5)*.26+(f.a-.5)*.16; vec3 r=e<.16?mix(vec3(.95,.84,.50),vec3(.95,.90,.74),smoothstep(.50,.58,m.b+(f.a-.5)*.2)):e<.46?vec3(.92,.61,.29):e<.80?vec3(.76,.44,.27):vec3(.95,.88,.74); ${lifts ? '' : '/* where two walls meet there it is straw too, not bare */ float nk=step(.80,e)*smoothstep(1.7,1.2,distance(vW.xz,vec2(54.2,-106.3))); r=mix(r,vec3(.94,.80,.54),nk);'} float in_=smoothstep(1.45,1.38,e); c=mix(c,mix(r,r*vec3(.80,.74,.78),shade*.8),in_*.94); dens=mix(dens,(e<.16?.46:e<.80?.58:.22${lifts ? '' : '+.24*nk'})+.16*shade,in_); ink*=1.-.75*in_; ink=max(ink,(1.-smoothstep(.6*K,1.9*K,min(abs(e-.46),abs(e-.80))/max(fwidth(e),1e-4)))*step(.46,f.r)*.4*in_); }
  { /* hatching only where rock hangs over rock, and here and there in the shade */ float o=hatch(vW,normalize(vec3(.42,.80,.42)),px,.35+.5*under,m.a); ink=max(ink,o*max(shade*.40*smoothstep(.54,.60,n.g*.0+m.b)${face ? '*(1.-under),under*.12' : ',under*.62'})*(1.-.5*flat_)); }
  /* from outside it gets dark on the way in */ { float o=smoothstep(.10,.16,vK.y+(m.r-.5)*.20)*.34+smoothstep(.34,.41,vK.y+(m.a-.5)*.22)*.33+smoothstep(.66,.74,vK.y+(m.r-.5)*.2)*.33; o*=1.-uCave; c=mix(c,mix(vec3(.46,.38,.34),vec3(.27,.24,.28),o),o*.92); dens+=1.05*o; }
  { /* the steps behind are paler: one stands before the other */ float b=${lifts ? 'smoothstep(-90.,-103.,vW.z+(m.r-.5)*4.)*step(vK.y,.02)' : '0.'}; dens*=1.-.45*b; ink*=1.-.45*b; c=mix(c,vec3(.72,.77,.80),.35*b*shade); }
  ${face ? '/* a little sand in the light, and on top the turf of the ground behind, with an edge that wanders */ dens+=.10*(1.-shade)*(1.-turf); c=mix(c,mix(vec3(.60,.68,.40),vec3(.52,.62,.36),smoothstep(.50,.53,n.b+(m.a-.5)*.22)),turf); dens=mix(dens,.40+.34*smoothstep(.50,.53,n.b+(m.a-.5)*.22),turf); ink*=1.-turf; ' : ''}float bh=behind(vW,m.r); dens*=1.-.35*bh; ink*=1.-.6*bh; dens=soak(dens,rv)*wf; put(c,dens,ink*inf,m,0.); }`,
  });
/** The warm ground's water: pools, run-offs, the lake. vD = metres of it. */
export const poolMaterial = () =>
  mat({
    side: THREE.DoubleSide,
    vert: /* glsl */ `in float aDepth; out vec3 vW; out float vD; void main(){ vW=position; vD=aDepth; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    frag: /* glsl */ `in vec3 vW; in float vD; void main(){ vec3 p=vec3(vW.x,0.,vW.z); vec4 n=nz(p*.07), m=nz(p*.3), f=nz(p*.9); float px=pxAt(vW),K=uRes.y/1080.; float e=vD+(m.a-.5)*.03; if(e<0.) discard;
  float rv=washIn(revealAt(vW.xz),m.a), wf=washFade(vW,n.r), inf=inkFade(vW,n.a); float shore=vD/max(fwidth(vD),1e-5); float ink=(1.-smoothstep(1.*K,2.6*K,abs(shore-1.6*K)))*smoothstep(.30,.42,m.r)*.9;
  float g=smoothstep(.60,.68,nz(vec3(p.x*.10+(m.a-.5)*.03,uTime*.012,p.z*.42)).b+(m.r-.5)*.1); vec3 c=mix(vec3(.55,.78,.76),vec3(.26,.58,.64),smoothstep(.12,.42,e)); { /* where it is shallow the colour of what lives in it shows: straw, then green */ float s=e+(m.r-.5)*.05; c=mix(c,vec3(.56,.76,.56),smoothstep(.24,.20,s)); c=mix(c,vec3(.93,.80,.42),smoothstep(.11,.08,s)); } float dens=(.34+.34*smoothstep(.08,.5,e)+.14*smoothstep(.5,.54,n.b))*(1.-.85*g); float sh=shadowAt(vW,m.a); dens+=.25*sh; if(vW.y<${fl(LAKE + 0.1)}){ /* the lake runs out into the same mist as the land behind it */ float q=max(smoothstep(-115.8,-121.6,vW.z+(m.r-.5)*4.+(f.a-.5)),smoothstep(77.,81.2,vW.x+(m.r-.5)*4.)); dens*=1.-q; ink*=1.-q; } put(c,soak(dens,rv)*wf,ink*inf,m,0.); }`,
  });
/** A geyser: puffs of boiling water thrown up and falling back, blue in the shade, bare paper in the light. */
export const geyserMaterial = () =>
  mat({
    side: THREE.DoubleSide,
    vert: /* glsl */ `in vec4 iPos; in vec4 iRot; uniform float uBlow[4]; out vec2 vU; out vec3 vW; out float vT,vR; void main(){ float t=uBlow[int(iRot.w)]-iRot.x*3.0; float life=1.5; vT=t/life; vR=iRot.y; vec3 c=iPos.xyz; float up=iPos.w; float k=1.-(1.-vT)*(1.-vT); c.y+=up*(vT<.62?1.-pow(1.-vT/.62,2.):1.-1.1*pow((vT-.62)/.38,2.))*(.72+.4*iRot.z); c.xz+=vec2(sin(iRot.y*40.),cos(iRot.y*40.))*(.07+up*.15*vT*vT*vT); float s=mix(.26,.80,vT)*(.7+.5*iRot.z)*step(0.,vT)*step(vT,1.); vec3 f=normalize(uCam-c), r=normalize(cross(vec3(0.,1.,0.),f)), u=cross(f,r); vU=position.xy; vW=c+(r*position.x+u*position.y*mix(1.9,1.,sat(vT*2.)))*s; gl_Position=s<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    uniforms: { uBlow: U.uBlow },
    frag: /* glsl */ `in vec2 vU; in vec3 vW; in float vT,vR; void main(){ float K=uRes.y/1080.; vec4 n=nz(vec3(vU*.5,vR*7.)), m=nz(vec3(vU*1.5,vR*3.+vT*.3)); float d=length(vU)+(n.r-.5)*.6+(m.r-.5)*.22; if(d>.82||m.a<smoothstep(.70,1.,vT)*.7) discard; float px=1./max(fwidth(d),1e-4), side=smoothstep(-.1,1.1,dot(normalize(vU+1e-3),vec2(.6,-.75))+(m.a-.5)*.5); float ink=(1.-smoothstep(1.*K,2.6*K,(.82-d)*px))*smoothstep(.55,.85,side+m.g*.3)*.30*smoothstep(.15,.5,vT); if(d>.5&&m.b>1.5-d*1.2) discard; put(mix(vec3(.96,.98,.98),vec3(.56,.74,.80),side),.05+.30*side*(1.-.6*vT),ink*inkFade(vW,n.a),vec4(.5),0.); }`,
  });
/** The mountain, from the outlook: one sheet at the end of the world, painted in as he looks. */
export const volcanoMaterial = () =>
  mat({
    side: THREE.DoubleSide,
    uniforms: { uSeen: U_SEEN },
    vert: /* glsl */ `out vec3 vW; out vec2 vU; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vU=position.xy; gl_Position=projectionMatrix*viewMatrix*w; }`,
    frag: /* glsl */ `in vec3 vW; in vec2 vU; uniform float uSeen;
 float peak(float x,float c,float w,float h){ float t=abs(x-c)/w; return h*pow(max(0.,1.-t),1.55); }
 void main(){ float K=uRes.y/1080.; vec4 n=nz(vec3(vU*.030,.2)), m=nz(vec3(vU*.11,.6)), f=nz(vec3(vU*.45,.3)); float x=vU.x+(m.a-.5)*1.4, y=vU.y;
  float cone=min(peak(x,0.,38.,31.),19.+.5*sin(x*1.9)+(f.a-.5)*1.2-.9*exp(-x*x*.10)), h2=max(peak(x,-34.,30.,12.),peak(x,33.,26.,10.))+(m.r-.5)*2.; float dC=cone-y, dF=h2-y; float px=1./max(fwidth(y),1e-4); vec3 c=vec3(1.); float dens=0., ink=0.;
  /* smoke first, it stands behind */ { float t=max(0.,y-18.); vec2 q=vec2(x-1.5-.42*t-1.2*sin(t*.35+uTime*.10),0.); float w=1.6+t*.34+(m.b-.5)*3.; float in_=smoothstep(w,w-.9,abs(q.x)+(f.r-.5)*1.6)*smoothstep(17.8,19.,y)*smoothstep(46.,30.,y); float sd=smoothstep(-.3,.5,q.x/w+(m.a-.5)); c=mix(vec3(.80,.79,.76),vec3(.55,.58,.62),sd); dens=in_*(.16+.40*sd+.15*step(.55,m.b)); float e=abs(abs(q.x)+(f.r-.5)*1.6-w)*px; ink=(1.-smoothstep(1.*K,2.6*K,e))*step(.42,m.g)*smoothstep(18.5,20.,y)*smoothstep(36.,24.,y)*.7; float glow=smoothstep(5.,0.,length(vec2(x*.8,y-19.5))+(f.r-.5)*3.); c=mix(c,vec3(.96,.56,.24),glow); dens=max(dens,glow*.75); }
  if(dC>0.){ float gul=nz(vec3((x)/(1.+max(0.,(24.-y)*.075))*.16,y*.012,.4)).a; float side=smoothstep(-.5,.9,x*.06+(gul-.5)*5.); c=mix(vec3(.80,.72,.62),vec3(.46,.50,.57),side); dens=(.22+.42*side+.16*smoothstep(.52,.56,m.b))*smoothstep(-1.,9.,y+(m.r-.5)*6.); float g=abs(gul-.5)/max(fwidth(gul),1e-5); ink=(1.-smoothstep(.6*K,2.*K,g))*step(.42,m.a)*smoothstep(2.,10.,y)*.8; ink=max(ink,1.-smoothstep(1.4*K,3.4*K,dC*px*.62));
   /* what runs down it, slowly */ float lx=x+1.2*sin(y*.55)+.5*sin(y*1.3)-.8, lw=.34+.05*(19.-y); float lv=smoothstep(lw,lw-.25,abs(lx)+(f.a-.5)*.5)*smoothstep(4.5,7.,y); float hot=.5+.5*sin(y*1.7+uTime*.8+m.r*6.); c=mix(c,mix(vec3(.90,.36,.16),vec3(.98,.76,.32),hot),lv); dens=mix(dens,.9,lv); ink=max(ink*(1.-lv),(1.-smoothstep(.8*K,2.2*K,abs(abs(lx)+(f.a-.5)*.5-lw)*px))*smoothstep(4.5,7.,y)*.8); }
  if(dF>0.){ dens=mix(dens*.35,.20+.22*smoothstep(.5,.55,m.b),.85)*smoothstep(-2.,6.,y+(m.r-.5)*5.); c=vec3(.58,.66,.68); ink=(1.-smoothstep(1.*K,2.6*K,dF*px))*.6; }
  float s=smoothstep(.0,.30,uSeen*1.5-.35-n.r*.6+.18*(1.-abs(x)/50.)); if(max(dens*s,ink*smoothstep(0.,.25,uSeen))<.02) discard; put(c,dens*s,ink*smoothstep(0.,.25,uSeen),m,0.); }`,
  });
