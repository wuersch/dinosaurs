"""Regenerates everybody except the hero: cavemen and the bone-headed friend -> public/assets/cast.glb + blender/cast.blend
Run: blender -b --python blender/build_cast.py
Design space (f, u, s) = forward, up, side, like build_hero.py. Colour is a point attribute `_tint`:
  r,g,b in 0..1 = fixed colour;  r = -1 hair, r = -2 hide (both coloured per person in the game), g = density of the wash.
"""
import bpy, bmesh, math, os, random
import numpy as np
from mathutils import Vector
ROOT = globals().get('ROOT') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
random.seed(4)
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
scn = bpy.context.scene; col = scn.collection
def B(f,u,s): return Vector((s,-f,u))
def D(v): return (-v.y, v.z, v.x)
SKIN=(.93,.72,.55); SKIN2=(.86,.56,.42); HAIR=(-1,.5,0); HIDE=(-2,.5,0); DARK=(.09,.07,.08); WHITE=(.97,.96,.92); BONE=(.93,.89,.78)
OCHRE=(.90,.72,.34); BELLY=(.96,.88,.64); SLATE=(.40,.54,.62); CLAW=(.86,.82,.72)
def obj(name, vs, fs):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in vs],[],fs); me.update()
    o=bpy.data.objects.new(name,me); col.objects.link(o)
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); return o
def ell(c,r,seg=18,rings=12,rot=(0,0,0)):
    from mathutils import Euler
    E=Euler(rot).to_matrix(); vs=[];fs=[]
    for i in range(rings+1):
        th=math.pi*i/rings
        for k in range(seg):
            ph=2*math.pi*k/seg; v=E@Vector((r[0]*math.sin(th)*math.cos(ph), r[1]*math.cos(th), r[2]*math.sin(th)*math.sin(ph)))
            vs.append(B(c[0]+v.x,c[1]+v.y,c[2]+v.z))
    for i in range(rings):
        for k in range(seg): fs.append((i*seg+k,(i+1)*seg+k,(i+1)*seg+(k+1)%seg,i*seg+(k+1)%seg))
    o=obj('p',vs,fs); weld(o); return o
def weld(o,d=1e-4):
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=d); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free()
def catmull(rows,n):
    P=np.array(rows,float); P=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); out=[]
    for i in range(1,len(P)-2):
        for k in range(n):
            t=k/n;a,b,c,d=P[i-1:i+3]; out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    out.append(P[-2]); return np.array(out)
def tube(path,n=4,seg=16,hem=None):
    """path rows: f,u,s,radius (,radius2)"""
    R=catmull([tuple(p) if len(p)==5 else (*p,p[3]) for p in path],n); vs=[];fs=[]; m=len(R)
    for i,r in enumerate(R):
        a=R[max(0,i-1)];b=R[min(m-1,i+1)]; T=B(*(b[:3]-a[:3])).normalized(); X=T.cross(Vector((1,0,0)));
        if X.length<.2: X=T.cross(Vector((0,1,0)))
        X.normalize(); Y=T.cross(X).normalized(); c=B(*r[:3])
        for k in range(seg):
            g=2*math.pi*k/seg; p=c+X*math.cos(g)*max(r[3],1e-3)+Y*math.sin(g)*max(r[4],1e-3)
            if hem and i==m-1: p.z+=hem*(1 if k%2 else -1)*random.uniform(.6,1.3)
            vs.append(p)
    for i in range(m-1):
        for k in range(seg): a,b=i*seg+k,i*seg+(k+1)%seg; fs.append((a,b,b+seg,a+seg))
    fs+=[tuple(range(seg))[::-1],tuple(range((m-1)*seg,m*seg))]; return obj('t',vs,fs)
def lock(c,tip,r,bend=(0,0,0)):
    mid=[(c[i]+tip[i])/2+bend[i] for i in range(3)]; return tube([(*c,r),(*mid,r*.8),(*tip,r*.08)],4,8)
def join(objs,name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    if len(objs)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; o.name=name; return o
def fuse(objs,name,vox=.02,smooth=4,ratio=.6):
    o=join(objs,name); bpy.context.view_layer.objects.active=o
    m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=vox; bpy.ops.object.modifier_apply(modifier='r')
    m=o.modifiers.new('s','SMOOTH'); m.factor=.5; m.iterations=smooth; bpy.ops.object.modifier_apply(modifier='s')
    m=o.modifiers.new('d','DECIMATE'); m.ratio=ratio; bpy.ops.object.modifier_apply(modifier='d'); return o
def tint(o,fn):
    a=o.data.attributes.get('_tint') or o.data.attributes.new('_tint','FLOAT_VECTOR','POINT')
    for v in o.data.vertices: a.data[v.index].vector=fn(*D(v.co)) if callable(fn) else fn
    return o
def rig(name,bones):
    ad=bpy.data.armatures.new(name); r=bpy.data.objects.new(name,ad); col.objects.link(r); bpy.context.view_layer.objects.active=r
    bpy.ops.object.select_all(action='DESELECT'); r.select_set(True); bpy.ops.object.mode_set(mode='EDIT')
    for n,(h,t,p) in bones.items():
        b=ad.edit_bones.new(n); b.head,b.tail=B(*h),B(*t); b.roll=0
        if p: b.parent=ad.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); return r
def bind(o,r,fn):
    """fn(f,u,s) -> {bone: weight}"""
    names=[b.name for b in r.data.bones]; gs={n:o.vertex_groups.new(name=n) for n in names}
    for v in o.data.vertices:
        w=fn(*D(v.co)) if callable(fn) else {fn:1}; w=dict(sorted(w.items(),key=lambda x:-x[1])[:4]); t=sum(w.values())
        for n,x in w.items():
            if x>1e-3: gs[n].add([v.index],x/t,'REPLACE')
    o.parent=r; m=o.modifiers.new('A','ARMATURE'); m.object=r; o.data.shade_smooth(); return o
def mix(a,b,t): return tuple(a[i]+(b[i]-a[i])*t for i in range(3))
def ss(a,b,x): t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t)

# ================================================================= caveman, about 1.5 high, a third of it head
CB={'root':((0,0,0),(.2,0,0),None),'hips':((0,.46,0),(0,.62,0),'root'),'chest':((0,.64,0),(0,.88,0),'hips'),'head':((.01,.92,0),(.01,1.3,0),'chest'),
    'brow_L':((.25,1.245,.10),(.33,1.245,.10),'head'),'brow_R':((.25,1.245,-.10),(.33,1.245,-.10),'head'),'eyes':((.20,1.165,0),(.30,1.165,0),'head'),'lids':((.215,1.165,0),(.30,1.165,0),'head'),'mouth':((.27,.965,0),(.33,.965,0),'head')}
for s,n in((1,'L'),(-1,'R')):
    CB['arm_'+n]=((0,.80,s*.23),(0,.60,s*.34),'chest'); CB['fore_'+n]=((0,.60,s*.34),(.03,.42,s*.40),'arm_'+n); CB['hand_'+n]=((.03,.42,s*.40),(.04,.33,s*.42),'fore_'+n)
    CB['thigh_'+n]=((0,.44,s*.13),(0,.25,s*.135),'hips'); CB['shin_'+n]=((0,.25,s*.135),(0,.07,s*.14),'thigh_'+n)
man=rig('Man',CB)
# --- skin: head fused with nose, ears, brow and jaw
head=fuse([ell((0,1.13,0),(.25,.27,.255)),ell((.05,.99,0),(.225,.17,.225)),ell((.315,1.075,0),(.115,.095,.10)),ell((.27,1.11,0),(.08,.10,.06)),ell((.185,1.235,0),(.10,.055,.19)),
  ell((-.01,1.09,.265),(.055,.085,.04)),ell((-.01,1.09,-.265),(.055,.085,.04)),ell((.20,1.02,.13),(.08,.07,.08)),ell((.20,1.02,-.13),(.08,.07,.08))],'Head',.019,4,.55)
def skin(f,u,s):
    red=max(ss(.13,.07,math.hypot(f-.36,u-1.07,s)),.8*ss(.10,.04,math.hypot(u-1.03,abs(s)-.17)) if f>.1 else 0,.8*ss(.24,.28,abs(s)))
    return tuple(SKIN[i]+(SKIN2[i]-SKIN[i])*red for i in range(3))
tint(head,skin); bind(head,man,'head')
torso=tube([(-.0,.30,0,.02),(0,.34,0,.20,.22),(.02,.46,0,.255,.265),(.035,.58,0,.265,.27),(.01,.72,0,.225,.265),(0,.82,0,.17,.23),(.0,.90,0,.11,.12),(0,.98,0,.09,.09)],5,28)
def cloth(f,u,s): # over one shoulder, with a wandering edge
    return HIDE if u<.735+.34*s+.02*math.sin(s*31+f*17) else skin(0,0,0)
tint(torso,cloth)
skirt=tint(tube([(.02,.60,0,.268,.276),(.015,.48,0,.285,.30),(.01,.36,0,.30,.325),(.01,.285,0,.305,.335)],4,30,hem=.028),HIDE)
bind(torso,man,lambda f,u,s:{'hips':1-ss(.5,.72,u),'chest':ss(.5,.72,u)*(1-ss(.88,.98,u)),'head':ss(.88,.98,u)}); 
bind(skirt,man,lambda f,u,s:{'hips':1-.45*ss(.42,.28,u),'thigh_L':.45*ss(.42,.28,u)*ss(-.15,.15,s),'thigh_R':.45*ss(.42,.28,u)*ss(.15,-.15,s)})
limbs=[]
for s,n in((1,'L'),(-1,'R')):
    a=tube([(0,.83,s*.18,.02),(0,.815,s*.215,.085),(0,.70,s*.285,.082),(0,.60,s*.34,.074),(.015,.50,s*.375,.078),(.03,.42,s*.40,.056),(.035,.39,s*.405,.03)],4,14)
    tint(a,skin(0,0,0)); bind(a,man,lambda f,u,s_,n=n:{'arm_'+n:1-ss(.66,.54,u),'fore_'+n:ss(.66,.54,u)}); limbs.append(a)
    h=fuse([ell((.04,.355,s*.415),(.066,.075,.05)),ell((.10,.375,s*.385),(.045,.026,.026)),ell((.06,.295,s*.43),(.028,.05,.024)),ell((.02,.29,s*.43),(.026,.052,.024)),ell((-.015,.30,s*.425),(.024,.045,.022))],'h',.013,3,.6)
    tint(h,skin(0,0,0)); bind(h,man,'hand_'+n); limbs.append(h)
    l=tube([(0,.50,s*.12,.03),(0,.44,s*.13,.105),(.01,.34,s*.135,.10),(.005,.25,s*.135,.082),(-.012,.17,s*.14,.085),(0,.09,s*.14,.064),(0,.05,s*.14,.05)],4,14)
    tint(l,skin(0,0,0)); bind(l,man,lambda f,u,s_,n=n:{'thigh_'+n:1-ss(.31,.19,u),'shin_'+n:ss(.31,.19,u)}); limbs.append(l)
    ft=fuse([ell((.045,.055,s*.145),(.14,.055,.075))]+[ell((.165-.012*abs(k-1),.045,s*(.105+.042*k)),(.034,.034,.024)) for k in range(4)],'f',.013,3,.6)
    for v in ft.data.vertices: v.co.z=max(v.co.z,.004)
    tint(ft,skin(0,0,0)); bind(ft,man,'shin_'+n); limbs.append(ft)
bodym=join([torso,skirt]+limbs+[head],'Man_Body')
# --- face
eyes=[];pup=[];lids=[]
for s in(1,-1):
    eyes.append(tint(ell((.222,1.165,s*.098),(.062,.068,.066),14,10),WHITE)); pup.append(tint(ell((.276,1.160,s*.092),(.014,.027,.025),10,8),DARK))
    l=ell((.219,1.169,s*.098),(.070,.076,.074),14,10); bm=bmesh.new(); bm.from_mesh(l.data); bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,1.196),plane_no=(0,0,-1),clear_outer=True); bm.to_mesh(l.data); bm.free(); lids.append(tint(l,SKIN2))
for o in eyes: bind(o,man,'head')
for o in pup: bind(o,man,'eyes')
for o in lids: bind(o,man,'lids')
m=tint(ell((.268,.965,0),(.022,.030,.075),14,10),(.45,.12,.12)); bind(m,man,'mouth')
face=join(eyes+pup+lids+[m],'Man_Face')
brows=[]
for s,n in((1,'L'),(-1,'R')):
    b=fuse([ell((.275,1.262+.012*math.cos(k*1.3),s*(.05+.034*k)),(.036,.030-.003*k,.030)) for k in range(4)],'b',.014,2,.6); tint(b,HAIR); bind(b,man,'brow_'+n); brows.append(b)
join(brows,'Man_Brow')
# --- hair pieces: the game picks per person
def mop(name,parts,vox=.02): o=fuse(parts,name,vox,3,.5); tint(o,HAIR); bind(o,man,'head'); return o
def ring(n,a0,a1,u,r,L,rad,drop):
    out=[]
    for k in range(n):
        a=a0+(a1-a0)*k/(n-1)+random.uniform(-.05,.05); c=(-.02-r*math.cos(a),u,r*math.sin(a)); l=L*random.uniform(.8,1.2)
        out.append(lock(c,(-.02-(r+.09)*math.cos(a),u-l*drop,(r+.09)*math.sin(a)),rad,(-.05*math.cos(a),.03,.05*math.sin(a))))
    return out
cap=lambda: ell((-.045,1.235,0),(.255,.215,.275))
mop('Man_HairMop',[cap()]+ring(13,-2.0,2.0,1.17,.23,.30,.075,1)+[lock((.10,1.40,s),(.27,1.33,s*1.5),.06,(.03,.05,0)) for s in(-.12,0,.11)])
mop('Man_HairKnot',[cap(),ell((-.03,1.50,0),(.085,.09,.085))]+[lock((-.03,1.56,0),(-.03+.13*math.cos(k*1.26),1.70,.13*math.sin(k*1.26)),.045) for k in range(5)]+ring(7,-1.3,1.3,1.12,.22,.12,.07,1))
mop('Man_HairSides',[ell((-.09,1.13,s*.19),(.13,.13,.095)) for s in(1,-1)]+[ell((-.19,1.10,0),(.09,.12,.17))]+ring(9,-1.7,1.7,1.10,.22,.10,.055,.4))
mop('Man_HairLong',[cap()]+ring(15,-1.75,1.75,1.14,.22,.55,.075,1)+[lock((.12,1.40,s*.06),(.17,1.28,s*.24),.055) for s in(-1,1)])
def beard(L,w): return [ell((.10,.93,0),(.165,.10,.20)),ell((.20,1.005,.095),(.075,.028,.075)),ell((.20,1.005,-.095),(.075,.028,.075))]+[lock((.16-.03*abs(k),.90,k*w),(.20-.05*abs(k),.90-L*(1-.16*abs(k)),k*w*1.15),.062) for k in range(-3,4)]
mop('Man_BeardLong',beard(.34,.055)); mop('Man_BeardShort',beard(.10,.060))
# chief's headdress: a jawbone he believes is a crown
crown=[tube([(-.02+.25*math.cos(a),1.36+.02*math.cos(a*3),.25*math.sin(a),.028) for a in np.linspace(0,2*math.pi,15)],2,8)]+[lock((-.02+.25*math.cos(a),1.37,.25*math.sin(a)),(-.02+.30*math.cos(a),1.37+(.20 if k%2 else .13),.30*math.sin(a)),.034) for k,a in enumerate(np.linspace(-2.1,2.1,8))]
c=fuse(crown,'Man_Crown',.017,2,.5); tint(c,BONE); bind(c,man,'head')

# ================================================================= the friend: small, solid, bone-headed, delighted, and an hour old
# everything below is laid out as for a grown one and then drawn in: short legs, stub of a tail, a head and eyes too big for the rest
def young(f,u,s):
    if f<-.3: f=-.3+(f+.3)*.70
    k=ss(.44,.62,f)*ss(1.04,1.20,u); f,u,s=f+(f-.52)*.30*k,u+(u-1.14)*.30*k,s*(1+.30*k)
    return f-.05*k,(u*.80 if u<.76 else u-.152),s*(1.06 if k<.01 else 1)
FS=[('hips',(-.05,.76)),('chest',(.24,.88)),('neck',(.44,1.06)),('head',(.55,1.26)),('head_end',(1.06,1.30))]; FT=[('tail1',(-.32,.74)),('tail2',(-.62,.72)),('tail3',(-.92,.72)),('tail_end',(-1.28,.78))]
FB={'root':((0,0,0),(.2,0,0),None)}
for i in range(4): FB[FS[i][0]]=((*FS[i][1],0),(*FS[i+1][1],0),'root' if i==0 else FS[i-1][0])
for i in range(3): FB[FT[i][0]]=((*FT[i][1],0),(*FT[i+1][1],0),'hips' if i==0 else FT[i-1][0])
FB['jaw']=((.66,1.24,0),(1.0,1.20,0),'head'); FB['eyes']=((.77,1.41,0),(.87,1.41,0),'head'); FB['lids']=((.77,1.41,0),(.87,1.43,0),'head')
for s,n in((1,'L'),(-1,'R')):
    FB['thigh_'+n]=((-.02,.72,s*.20),(.06,.42,s*.22),'hips'); FB['shin_'+n]=((.06,.42,s*.22),(-.03,.12,s*.22),'thigh_'+n); FB['foot_'+n]=((-.03,.12,s*.22),(.14,.03,s*.22),'shin_'+n); FB['arm_'+n]=((.32,.90,s*.17),(.46,.76,s*.20),'chest')
pal=rig('Pal',{n:(young(*a),young(*b),p) if n!='root' else (a,b,p) for n,(a,b,p) in FB.items()})
rows=[(-1.30,.79,0,.012),(-1.12,.745,0,.055),(-.90,.72,0,.095),(-.62,.72,0,.155),(-.32,.74,0,.265,.25),(-.02,.78,0,.335,.31),(.22,.88,0,.30,.275),(.40,1.03,0,.20,.19),(.50,1.17,0,.17,.165),(.60,1.29,0,.205,.20),(.76,1.325,0,.19,.195),(.92,1.29,0,.135,.15),(1.03,1.275,0,.085,.105),(1.07,1.27,0,.02)]
body=fuse([tube(rows,4,24)]+[ell((.02,.66,s*.19),(.20,.22,.13)) for s in(1,-1)]+[ell((.74,1.36,s*.12),(.12,.12,.075)) for s in(1,-1)]+[ell((.98,1.345,s*.05),(.05,.035,.035)) for s in(1,-1)],'pb',.026,6,.6)
segs=[(FT[i+1][1],FT[i][1],FT[i][0]) for i in(2,1,0)]+[(FT[0][1],FS[0][1],'hips')]+[(FS[i][1],FS[i+1][1],FS[i][0]) for i in range(4)]
def pw(f,u,s):
    best=None
    for i,(a,b,n) in enumerate(segs):
        dx,dy=b[0]-a[0],b[1]-a[1];t=((f-a[0])*dx+(u-a[1])*dy)/(dx*dx+dy*dy);tc=min(1,max(0,t));d=math.hypot(f-a[0]-dx*tc,u-a[1]-dy*tc)
        if best is None or d<best[0]: best=(d,i,tc)
    _,i,t=best;j=min(len(segs)-1,max(0,i+1 if t>.5 else i-1));k=abs(t-.5);w={segs[i][2]:1-k};w[segs[j][2]]=w.get(segs[j][2],0)+k;return w
def hide2(f,u,s):
    axis=np.interp(f,[-1.3,-.6,0,.25,.45,.55,1.07],[.78,.70,.68,.80,.98,1.20,1.23]); under=ss(.02,-.05,(u-axis)+.05*math.sin(f*13))
    if f>.45 and f<.75 and u<1.2: under=1
    st=1 if (math.sin(f*21+.6*math.sin(s*9))>.55 and u>axis+.13 and f<.42) else 0    # dabs of blue along the back
    c=[OCHRE[i]+(BELLY[i]-OCHRE[i])*under for i in range(3)]; return tuple(c[i]*(1-.75*st)+SLATE[i]*.75*st for i in range(3))
tint(body,hide2); bind(body,pal,pw); parts=[body]
jaw=fuse([ell((.84,1.185,0),(.19,.055,.135))],'j',.02,2,.7); tint(jaw,BELLY); bind(jaw,pal,'jaw'); parts.append(jaw)
for s,n in((1,'L'),(-1,'R')):
    l=tube([(-.02,.80,s*.19,.04),(-.01,.70,s*.215,.165,.13),(.05,.52,s*.225,.135,.115),(.06,.40,s*.225,.088),(.01,.26,s*.22,.068),(-.03,.12,s*.22,.062),(-.03,.07,s*.22,.04)],4,16)
    tint(l,OCHRE); bind(l,pal,lambda f,u,s_,n=n:{'thigh_'+n:1-ss(.50,.36,u),'shin_'+n:ss(.50,.36,u)}); parts.append(l)
    ft=fuse([ell((.03,.06,s*.22),(.11,.06,.085))]+[ell((.14,.045,s*(.22+d)),(.075,.04,.036)) for d in(-.065,0,.065)],'f',.016,3,.6)
    for v in ft.data.vertices: v.co.z=max(v.co.z,.004)
    tint(ft,lambda f,u,s_:CLAW if f>.175 else OCHRE); bind(ft,pal,'foot_'+n); parts.append(ft)
    a=fuse([tube([(.28,.94,s*.17,.03),(.32,.90,s*.19,.062),(.40,.82,s*.215,.045),(.48,.78,s*.20,.036),(.51,.77,s*.195,.02)],4,10)]+[ell((.53,.765+d,s*.19),(.035,.016,.016)) for d in(-.022,.014)],'a',.014,2,.6)
    tint(a,OCHRE); bind(a,pal,'arm_'+n); parts.append(a)
join(parts,'Pal_Body')
dome=fuse([ell((.615,1.50,0),(.205,.175,.185)),ell((.60,1.43,0),(.215,.10,.20))],'d',.02,4,.6); tint(dome,SLATE)
kn=[ell((.60+.225*math.cos(a),1.425,.21*math.sin(a)),(.036,.034,.036),8,6) for a in np.linspace(.75,2*math.pi-.75,11)]
for o in kn: tint(o,BONE)
for o in [dome]+kn: bind(o,pal,'head')
# he has kept the lid of his egg on
EGG=(.93,.83,.66); lid=ell((.580,1.545,.015),(.198,.158,.186),30,18); bm=bmesh.new(); bm.from_mesh(lid.data)
for v in bm.verts:
    f,u,s=D(v.co); a=math.atan2(s-.015,f-.575); edge=1.575+.034*(1 if math.sin(a*7+.6)>0 else -1)*abs(math.sin(a*7+.6))**.6
    if u<edge: v.co=B(f,edge+(u-edge)*.05,s)
bmesh.ops.delete(bm,geom=[p for p in bm.faces if all(D(v.co)[1]<1.553 for v in p.verts)],context='FACES'); bm.to_mesh(lid.data); bm.free()
spots=[(.62,1.70,.09),(.50,1.71,-.05),(.68,1.63,-.10),(.44,1.65,.08),(.57,1.64,.17),(.52,1.63,-.16)]
tint(lid,lambda f,u,s:mix(EGG,SLATE,.75) if any((f-a)**2+(u-b)**2+(s-c)**2<.0019 for a,b,c in spots) else EGG); bind(lid,pal,'head')
join([dome]+kn+[lid],'Pal_Dome')
f=[]
for s in(1,-1):
    e=tint(ell((.775,1.405,s*.150),(.082,.088,.066),16,10),WHITE); bind(e,pal,'head'); f.append(e)
    p=tint(ell((.822,1.405,s*.186),(.036,.047,.030),10,8),DARK); bind(p,pal,'eyes'); f.append(p)
    g=tint(ell((.842,1.425,s*.206),(.011,.013,.009),6,5),(1,1,1)); bind(g,pal,'eyes'); f.append(g)
    l=ell((.772,1.41,s*.148),(.094,.100,.080),16,10); bm=bmesh.new(); bm.from_mesh(l.data); bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,1.455),plane_no=(0,0,-1),clear_outer=True); bm.to_mesh(l.data); bm.free(); tint(l,OCHRE); bind(l,pal,'lids'); f.append(l)
    t=tint(ell((1.0,1.205,s*.032),(.018,.042,.028),8,6),WHITE); bind(t,pal,'head'); f.append(t)   # two teeth
join(f,'Pal_Face')
for n in('Pal_Body','Pal_Dome','Pal_Face'):
    for v in bpy.data.objects[n].data.vertices: v.co=B(*young(*D(v.co)))

os.makedirs(ROOT+'/public/assets',exist_ok=True); bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=ROOT+'/public/assets/cast.glb',export_format='GLB',use_selection=True,export_attributes=True,export_yup=True,export_animations=False,export_skins=True,export_materials='NONE',export_texcoords=False,export_influence_nb=4)
bpy.ops.wm.save_as_mainfile(filepath=ROOT+'/blender/cast.blend',compress=True)
for o in bpy.data.objects:
    if o.type=='MESH': print('CAST',o.name,len(o.data.vertices),sum(len(p.vertices)-2 for p in o.data.polygons))
print('CAST size',os.path.getsize(ROOT+'/public/assets/cast.glb'))
