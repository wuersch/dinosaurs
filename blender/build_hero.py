"""Regenerates the hero: mesh, rig, weights, ink strokes -> public/assets/hero.glb + blender/hero.blend
Run inside Blender:  ROOT='/path/to/repo'; exec(open(ROOT+'/blender/build_hero.py').read())
Or: blender -b --python blender/build_hero.py

Design space is (f, u, s) = forward, up, side, measured off docs/concept/hero.png
at 100 px = 1 unit, ground at y=570, f=0 at x=690.
"""
import bpy, bmesh, math, os, random
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = globals().get('ROOT') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
random.seed(7)
def B(f, u, s): return Vector((s, -f, u))       # design -> blender (glTF then faces +Z)
def D(v): return (-v.y, v.z, v.x)               # blender -> design

# own scene, so whatever the user has open is left alone
old = bpy.data.scenes.get('HeroBuild')
if old:
    for o in list(old.objects): bpy.data.objects.remove(o, do_unlink=True)
    scn = old
else:
    scn = bpy.data.scenes.new('HeroBuild')
if bpy.context.window: bpy.context.window.scene = scn
col = scn.collection
for d in (bpy.data.meshes, bpy.data.armatures, bpy.data.materials):
    for x in list(d):
        if x.users == 0 and x.name.startswith('hero_'): d.remove(x)

def mat(name, c):
    m = bpy.data.materials.get('hero_'+name) or bpy.data.materials.new('hero_'+name)
    m.diffuse_color = (*c, 1); return m
M = dict(body=mat('body', (.62,.36,.43)), ink=mat('ink', (.02,.02,.02)), eye=mat('eye', (.97,.96,.93)),
         pupil=mat('pupil', (.02,.02,.02)), nail=mat('nail', (.95,.92,.9)))

def obj(name, verts, faces, m):
    me = bpy.data.meshes.new('hero_'+name); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(name, me); col.objects.link(o); me.materials.append(M[m]); return o

# ---------------------------------------------------------------- body loft
# f, u, tangent angle (deg), radius in plane, radius sideways
RINGS = [(-2.30,.70,-12,.028,.028),(-2.15,.655,-10,.062,.058),(-1.88,.61,0,.105,.10),(-1.52,.655,14,.17,.16),
 (-1.15,.82,27,.28,.27),(-.85,1.01,24,.43,.43),(-.5,1.17,16,.61,.60),(-.1,1.28,8,.72,.71),(.3,1.35,18,.71,.70),
 (.62,1.55,42,.61,.58),(.83,1.95,66,.375,.38),(.955,2.35,77,.26,.27),(1.03,2.75,74,.222,.23),(1.16,3.09,62,.232,.235),
 (1.37,3.36,44,.285,.275),(1.60,3.53,14,.355,.33),(1.80,3.49,-14,.335,.31),(1.97,3.345,-20,.225,.245),
 (2.11,3.275,-8,.165,.20),(2.24,3.265,0,.155,.185),(2.33,3.262,0,.105,.13),(2.365,3.26,0,.035,.045)]
def catmull(rows, n):
    P = np.array(rows, float); P = np.vstack([2*P[0]-P[1], P, 2*P[-1]-P[-2]]); out = []
    for i in range(1, len(P)-2):
        for k in range(n):
            t = k/n; a,b,c,d = P[i-1:i+3]
            out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    out.append(P[-2]); return np.array(out)
R = catmull(RINGS, 4); SEG = 28
def loft(rows, place):
    vs, fs = [], []
    for r in rows: vs += [place(r, 2*math.pi*k/SEG) for k in range(SEG)]
    n = len(rows)
    for i in range(n-1):
        for k in range(SEG):
            a, b = i*SEG+k, i*SEG+(k+1)%SEG; fs.append((a, b, b+SEG, a+SEG))
    fs += [tuple(range(SEG))[::-1], tuple(range((n-1)*SEG, n*SEG))]
    return vs, fs
def place_body(r, a):
    f,u,ang,rn,rs = r; t = math.radians(ang)
    return B(f-math.sin(t)*rn*math.cos(a), u+math.cos(t)*rn*math.cos(a), rs*math.sin(a))
parts = [obj('p_body', *loft(R, place_body), 'body')]

LEGS = {'FL':(.47,.40),'FR':(.47,-.40),'HL':(-.62,.41),'HR':(-.62,-.41)}
def leg_rows(front):
    #        u    df   r_f   r_s
    return [(1.32,.0,.10,.08),(1.2,.0,.27,.20),(1.0,.0,.33,.26),(.8,.01,.30,.255),(.55,.01 if front else -.03,.245,.23),
            (.33,.0 if front else -.045,.222,.215),(.2,.01,.232,.225),(.1,.045,.268,.25),(.03,.06,.28,.26),(0,.06,.262,.245)]
for name,(lf,ls) in LEGS.items():
    front = name[0]=='F'; rows = catmull(leg_rows(front), 3); k = 1 if front else 1.1
    side = 1 if ls>0 else -1
    parts.append(obj('p_'+name, *loft(rows[::-1], lambda r,a: B(lf+r[1]+r[2]*k*math.cos(a), max(r[0],0), ls-side*.05*max(0,r[0]-.6)+r[3]*k*math.sin(a))), 'body'))
def ellipsoid(name, c, r, m='body', seg=20, rings=12, rot=None):
    vs, fs = [], []
    for i in range(rings+1):
        th = math.pi*i/rings
        for k in range(seg):
            ph = 2*math.pi*k/seg
            v = Vector((r[0]*math.sin(th)*math.cos(ph), r[1]*math.cos(th), r[2]*math.sin(th)*math.sin(ph)))
            if rot: v = rot(v)
            vs.append(B(c[0]+v.x, c[1]+v.y, c[2]+v.z))
    for i in range(rings):
        for k in range(seg): fs.append((i*seg+k, (i+1)*seg+k, (i+1)*seg+(k+1)%seg, i*seg+(k+1)%seg))
    return obj(name, vs, fs, m)
EYE = (1.845,3.545,.225); ER = .155
for s in (1,-1):
    parts.append(ellipsoid('p_brow', (EYE[0]-.03,EYE[1]+.045,s*(EYE[2]-.035)), (.185,.17,.15)))      # socket + brow bulge
    parts.append(ellipsoid('p_cheek', (1.83,3.27,s*.16), (.19,.125,.125)))
    parts.append(ellipsoid('p_nose', (2.235,3.375,s*.075), (.095,.080,.085)))
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join(); body = bpy.context.view_layer.objects.active; body.name = 'Body'
bm = bmesh.new(); bm.from_mesh(body.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(body.data); bm.free()
md = body.modifiers.new('r','REMESH'); md.mode='VOXEL'; md.voxel_size=.034; md.adaptivity=0
bpy.ops.object.modifier_apply(modifier='r')
md = body.modifiers.new('s','SMOOTH'); md.factor=.5; md.iterations=7
bpy.ops.object.modifier_apply(modifier='s')
md = body.modifiers.new('d','DECIMATE'); md.ratio=.62
bpy.ops.object.modifier_apply(modifier='d')
# melt the crease where the back runs into the neck
_adj=[[] for _ in body.data.vertices]
for e in body.data.edges: a,b=e.vertices; _adj[a].append(b); _adj[b].append(a)
_k=[max(0,1-math.hypot(-v.co.y-.44,v.co.z-2.06)/.48) for v in body.data.vertices]
for _ in range(45):
    _p=[v.co.copy() for v in body.data.vertices]
    for v in body.data.vertices:
        if _k[v.index]>0 and _adj[v.index]: v.co=_p[v.index].lerp(sum((_p[j] for j in _adj[v.index]),Vector())/len(_adj[v.index]),min(1,_k[v.index]*1.5)*.6)
for v in body.data.vertices:
    if v.co.z < .02: v.co.z = 0
body.data.materials.clear(); body.data.materials.append(M['body'])
body.data.shade_smooth(); body.data.update()
bvh = BVHTree.FromPolygons([v.co.copy() for v in body.data.vertices], [tuple(p.vertices) for p in body.data.polygons])

# ---------------------------------------------------------------- skeleton
SPINE = [('pelvis',(-.55,1.16)),('spine',(-.08,1.28)),('chest',(.38,1.40)),('neck1',(.70,1.70)),('neck2',(.86,2.03)),
 ('neck3',(.95,2.36)),('neck4',(1.02,2.68)),('neck5',(1.12,3.0)),('neck6',(1.28,3.26)),('head',(1.52,3.46)),('head_end',(2.25,3.28))]
TAIL = [('tail1',(-.80,1.03)),('tail2',(-1.10,.85)),('tail3',(-1.42,.69)),('tail4',(-1.74,.62)),('tail5',(-2.02,.625)),('tail_end',(-2.30,.70))]
LEGJ = lambda n: [(LEGS[n][0]+(0 if n[0]=='F' else -.0),1.02),(LEGS[n][0]+(.03 if n[0]=='H' else -.03),.56),(LEGS[n][0],.17),(LEGS[n][0]+.2,.05)]
ad = bpy.data.armatures.new('hero_rig'); rig = bpy.data.objects.new('Rig', ad); col.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
def bone(n, h, t, parent):
    b = ad.edit_bones.new(n); b.head, b.tail = B(*h), B(*t); b.roll = 0
    if parent: b.parent = ad.edit_bones[parent]
    return b
bone('root', (0,0,0), (.4,0,0), None)
for i in range(len(SPINE)-1):
    bone(SPINE[i][0], (*SPINE[i][1],0), (*SPINE[i+1][1],0), 'root' if i==0 else SPINE[i-1][0])
for i in range(len(TAIL)-1):
    bone(TAIL[i][0], (*TAIL[i][1],0), (*TAIL[i+1][1],0), 'pelvis' if i==0 else TAIL[i-1][0])
for n in LEGS:
    j = LEGJ(n); s = LEGS[n][1]
    for i,part in enumerate(('thigh','shin','foot')):
        bone(f'{part}_{n}', (*j[i],s), (*j[i+1],s), ('chest' if n[0]=='F' else 'pelvis') if i==0 else f'{("thigh","shin")[i-1]}_{n}')
for s,n in ((1,'L'),(-1,'R')):
    c = (EYE[0],EYE[1],s*EYE[2])
    for p in ('lid','bag','eye'): bone(f'{p}_{n}', c, (c[0]+.12,c[1],c[2]+s*.12), 'head')
bone('wig', (1.60,3.62,0), (1.60,3.95,0), 'head')
bpy.ops.object.mode_set(mode='OBJECT')

# ---------------------------------------------------------------- weights
def smooth(a,b,x): t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t)
chain = [(n,p) for n,p in TAIL[:-1]][::-1] + SPINE[:-1]
mids = []
pts = [TAIL[-1][1]] + [p for _,p in chain] + [SPINE[-1][1]]
names = [n for n,_ in chain]
# polyline tail tip -> nose; each vertex takes the two bones around its projection
# (tail bones own the segment towards the tip, spine bones the segment towards the nose)
segs = []
for i in range(len(TAIL)-1,0,-1): segs.append((TAIL[i][1],TAIL[i-1][1],TAIL[i-1][0]))
segs.append((TAIL[0][1],SPINE[0][1],'pelvis'))
for i in range(len(SPINE)-1): segs.append((SPINE[i][1],SPINE[i+1][1],SPINE[i][0]))
def spine_w(f,u):
    best=None
    for i,(a,b,n) in enumerate(segs):
        ax,ay=a; dx,dy=b[0]-ax,b[1]-ay; L=dx*dx+dy*dy; t=((f-ax)*dx+(u-ay)*dy)/L; tc=min(1,max(0,t))
        d=math.hypot(f-ax-dx*tc,u-ay-dy*tc)
        if best is None or d<best[0]: best=(d,i,tc)
    _,i,t=best; w={}
    j = i+1 if t>.5 else i-1; j=min(len(segs)-1,max(0,j)); k=abs(t-.5)
    w[segs[i][2]]=1-k; w[segs[j][2]]=w.get(segs[j][2],0)+k
    return w
ALL=[b.name for b in ad.bones]; IDX={n:i for i,n in enumerate(ALL)}
me=body.data; W=np.zeros((len(me.vertices),len(ALL)))
for v in me.vertices:
    f,u,s=D(v.co)
    w=spine_w(f,u); leg=0; ln=None
    for n,(lf,ls) in LEGS.items():
        if u<1.12 and s*ls>0:
            q=smooth(1.02,.60,u)*smooth(.46,.33,abs(f-lf))*smooth(.02,.16,abs(s))
            if q>leg: leg,ln=q,n
    for n,x in w.items(): W[v.index,IDX[n]]+=x*(1-leg)
    if ln:
        kn=smooth(.64,.46,u); an=smooth(.22,.12,u)
        W[v.index,IDX['thigh_'+ln]]+=leg*(1-kn); W[v.index,IDX['shin_'+ln]]+=leg*kn*(1-an); W[v.index,IDX['foot_'+ln]]+=leg*kn*an
E=np.array([tuple(e.vertices) for e in me.edges]); deg=np.zeros(len(W)); np.add.at(deg,E[:,0],1); np.add.at(deg,E[:,1],1)
for _ in range(9):
    A=np.zeros_like(W); np.add.at(A,E[:,0],W[E[:,1]]); np.add.at(A,E[:,1],W[E[:,0]]); W=.5*W+.5*A/np.maximum(deg,1)[:,None]
def assign(o, WW):
    gs=[o.vertex_groups.new(name=n) for n in ALL]
    for i,row in enumerate(WW):
        top=np.argsort(row)[-4:]; tot=row[top].sum()
        for g in top:
            if row[g]>1e-3: gs[g].add([i], float(row[g]/tot), 'REPLACE')
    o.parent=rig; m=o.modifiers.new('Armature','ARMATURE'); m.object=rig
assign(body,W)
faces=[tuple(p.vertices) for p in me.polygons]
def surf_w(p):
    loc,nrm,i,_=bvh.find_nearest(p); vs=faces[i]
    d=np.array([1/(1e-4+(me.vertices[j].co-loc).length) for j in vs]); d/=d.sum()
    return loc,nrm,(W[list(vs)]*d[:,None]).sum(0)
def rigid(o,b):
    WW=np.zeros((len(o.data.vertices),len(ALL))); WW[:,IDX[b]]=1; assign(o,WW)

# ---------------------------------------------------------------- eyes, lids, nails
def join(objs,name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    if len(objs)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; o.name=name; o.data.shade_smooth()
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
YAW=math.radians(55)      # eyes look outward this much from straight ahead
def eyeframe(s,az,el,r):
    """az around the eye's own vertical axis (0 = gaze), el up; returns design-space point"""
    a=YAW+az; return (EYE[0]+r*math.cos(el)*math.cos(a), EYE[1]+r*math.sin(el), s*(EYE[2]+r*math.cos(el)*math.sin(a)))
eyes=[];pupils=[];lids=[]
PAZ=-.10                 # pupils sit a little forward, so the far one still shows in three-quarter view
def cap(name,s,r,f_el0,f_el1,m,thick=.016,naz=20,nel=8,span=1.9):
    """spherical shell patch between two elevation curves, closed so an ink hull can wrap it"""
    vs=[];fs=[]
    for lay in (r,r-thick):
        for i in range(naz+1):
            az=-span+2*span*i/naz
            for k in range(nel+1):
                e0,e1=f_el0(az),f_el1(az); vs.append(B(*eyeframe(s,az,e0+(e1-e0)*k/nel,lay)))
    n=(naz+1)*(nel+1); q=lambda l,i,k:l*n+i*(nel+1)+k
    for l in (0,1):
        for i in range(naz):
            for k in range(nel): fs.append((q(l,i,k),q(l,i+1,k),q(l,i+1,k+1),q(l,i,k+1)))
    for i in range(naz):
        fs.append((q(0,i,0),q(0,i+1,0),q(1,i+1,0),q(1,i,0)))
        fs.append((q(0,i,nel),q(0,i+1,nel),q(1,i+1,nel),q(1,i,nel)))
    for k in range(nel):
        fs.append((q(0,0,k),q(0,0,k+1),q(1,0,k+1),q(1,0,k))); fs.append((q(0,naz,k),q(0,naz,k+1),q(1,naz,k+1),q(1,naz,k)))
    return obj(name,vs,fs,m)
LID_EDGE=lambda az: .19-.07*az*abs(az)-.05*az            # half closed, drooping to the outside corner
BAG_EDGE=lambda az: -.56+.10*az*az
for s,n in ((1,'L'),(-1,'R')):
    c=(EYE[0],EYE[1],s*EYE[2])
    e=ellipsoid('e'+n,c,(ER,ER,ER),'eye'); rigid(e,'head'); eyes.append(e)
    p=[]
    vs=[B(*eyeframe(s,PAZ,-.07,ER+.006))]; N=18
    for rr in (.5,1):
        for k in range(N):
            a=2*math.pi*k/N; vs.append(B(*eyeframe(s,PAZ+.37*rr*math.cos(a),-.07+.37*rr*math.sin(a),ER+.006)))
    fs=[(0,1+k,1+(k+1)%N) for k in range(N)]+[(1+k,1+N+k,1+N+(k+1)%N,1+(k+1)%N) for k in range(N)]
    p=obj('pu'+n,vs,fs,'pupil'); rigid(p,'eye_'+n); pupils.append(p)
    l=cap('l'+n,s,ER+.030,LID_EDGE,lambda az:1.5,'body'); rigid(l,'lid_'+n); lids.append(l)
    b=cap('b'+n,s,ER+.024,lambda az:-1.4,BAG_EDGE,'body'); rigid(b,'bag_'+n); lids.append(b)
eyes=join(eyes,'Eyes'); pupils=join(pupils,'Pupils'); lids=join(lids,'Lids')
nails=[]
for n,(lf,ls) in LEGS.items():
    k=1 if n[0]=='F' else 1.1
    for a in (-64,-38,-12,16):
        a=math.radians(a)*(1 if ls>0 else -1)*-1
        ca,sa=math.cos(a),math.sin(a); f0,s0=lf+.06+.262*k*ca, ls+.243*k*sa
        rot=lambda v,ca=ca,sa=sa: Vector((v.x*ca-v.z*sa, v.y, v.x*sa+v.z*ca))
        o=ellipsoid('n',(f0-.012*ca,.052,s0-.012*sa),(.030,.054,.045),'nail',12,8,rot); rigid(o,'foot_'+n); nails.append(o)
nails=join(nails,'Nails')

# ---------------------------------------------------------------- ink strokes: ribbons lying on the skin.
# position = centre line, attribute _side = half-width vector, so the shader can keep a minimum pixel width.
IV=[];IF=[];IS=[];IW=[];IN=[]
def add_ribbon(P,N,WT,width,taper=(.0,.0)):
    n=len(P); base=len(IV)
    for i in range(n):
        t=i/(n-1); T=(P[min(i+1,n-1)]-P[max(i-1,0)]).normalized(); sd=T.cross(N[i]).normalized()
        w=width*max(.12, min(1, (t/taper[0]) if taper[0] else 1, ((1-t)/taper[1]) if taper[1] else 1))*(1+.22*math.sin(t*7+base))
        for sg in (1,-1): IV.append(P[i]+N[i]*.007); IS.append(sd*sg*w); IW.append(WT[i]); IN.append(N[i])
    for i in range(n-1): a=base+2*i; IF.append((a,a+1,a+3,a+2))
def poly(ctrl,n):
    rows=[tuple(c)+(0,)*(5-len(c)) for c in ctrl]; r=catmull(rows,max(2,n//max(1,len(ctrl)-1))); return [B(*x[:3]) for x in r]
def skin(ctrl,width,taper=(.25,.35),n=12):
    P,N,WT=[],[],[]
    for p in poly(ctrl,n):
        l,nn,w=surf_w(p); P.append(l);N.append(nn);WT.append(w)
    add_ribbon(P,N,WT,width,taper)
def both(ctrl,width,**k):
    for s in (1,-1): skin([(c[0],c[1],c[2]*s) for c in ctrl],width,**k)
def eyeline(f,az0,az1,r,width,bonep,taper=(.2,.2),n=18):
    for s,nm in ((1,'L'),(-1,'R')):
        P,N,WT=[],[],[]; c=B(EYE[0],EYE[1],s*EYE[2])
        for i in range(n+1):
            az=az0+(az1-az0)*i/n; p=B(*eyeframe(s,az,f(az),r)); P.append(p); N.append((p-c).normalized())
            w=np.zeros(len(ALL)); w[IDX[bonep+'_'+nm if bonep!='head' else 'head']]=1; WT.append(w)
        add_ribbon(P,N,WT,width,taper)
eyeline(LID_EDGE,-1.10,1.20,ER+.031,.0150,'lid',(.45,.35))                       # heavy lid edge
eyeline(lambda az:.62-.14*az*az-.05*az,-.80,1.05,ER+.031,.0075,'lid',(.45,.35))       # crease on the lid
eyeline(lambda az:BAG_EDGE(az),-.95,.95,ER+.026,.0085,'bag')          # lower rim
eyeline(lambda az:-.80+.16*az*az,-.95,.85,ER+.026,.0095,'bag',(.35,.35)) # bag, twice
eyeline(lambda az:-1.08+.16*az*az,-.75,.65,ER+.026,.007,'bag',(.4,.4))
# mouth: long, flat, turned down at the corner; one line around the snout
mouth=[(1.76,3.115,.30),(1.81,3.165,.30),(1.90,3.205,.28),(2.02,3.205,.25),(2.16,3.18,.20),(2.30,3.185,.10),(2.36,3.19,0)]
skin(mouth+[(a,b,-c) for a,b,c in mouth[-2::-1]],.0125,taper=(.10,.10),n=48)
both([(1.735,3.15,.31),(1.75,3.105,.31),(1.785,3.075,.30)],.008)
both([(2.225,3.405,.15),(2.255,3.395,.15),(2.275,3.365,.14)],.016,taper=(.3,.3),n=6)    # nostril
# hatching where the drawing has it
def ticks(n,fn,width=.007):
    for i in range(n):
        t=(i+random.uniform(-.25,.25))/max(1,n-1); both(fn(min(1,max(0,t))),width*random.uniform(.7,1.25),n=5)
def nape(t):
    f,u=np.interp(t,[0,.5,1],[1.40,1.10,.98]),np.interp(t,[0,.5,1],[3.68,3.36,3.0]); L=random.uniform(.07,.13); return [(f,u,.12),(f+.05,u-L,.17)]
ticks(9,nape)
def shoulder(t): f=.36+.24*t; L=random.uniform(.08,.14); return [(f,2.03+.10*t,.2),(f+.045,2.03+.1*t-L,.28)]
ticks(3,shoulder,.006)
def throat(t): f=1.34+.24*t; u=2.93+.17*t; return [(f-.02,u+.10,.16),(f+.02,u-.0,.09)]
ticks(9,throat)
def throat2(t): f=1.24+.12*t; u=2.68+.25*t; return [(f-.05,u+.05,.17),(f+.02,u,.1)]
ticks(6,throat2)
def belly(t): f=-.28+.44*t; L=random.uniform(.12,.22); return [(f+.03,.66+L,.62),(f,.66,.50)]
ticks(10,belly)
def bellyx(t): f=-.24+.36*t; return [(f-.05,.74,.60),(f+.06,.68,.54)]
ticks(5,bellyx,.006)
def chesth(t): f=.98-.18*t; u=1.18-.2*t; return [(f-.13,u+.12,.38),(f,u-.02,.25)]
ticks(8,chesth)
def tailh(t): f=-1.62+.72*t; u=.55+.10*t; return [(f+.02,u+.13+.05*t,.18+.18*t),(f,u,.10+.2*t)]
ticks(11,tailh)
def rump(t): f=-1.0-.28*t; u=1.32-.22*t; return [(f,u,.12),(f+.03,u-.10,.22)]
ticks(4,rump)
# joints: the creases that say "elephant leg"
for lf in (.47,-.62):
    fr=lf>0
    both([(lf-.27,1.05,.62),(lf-.255,.88,.64),(lf-.25,.70,.6)],.0125,n=10)
    both([(lf+.27,1.02 if fr else 1.12,.60),(lf+.275,.88,.63),(lf+.25,.70,.6)],.011,n=10)
    both([(lf-.10,1.32,.72),(lf-.03,1.26,.72)],.007,n=5); both([(lf-.05,1.36,.72),(lf+.02,1.30,.72)],.007,n=5)
    both([(lf+.10,.38,.66),(lf+.20,.395,.60)],.0075,n=5); both([(lf+.08,.33,.66),(lf+.19,.335,.6)],.0075,n=5)
    both([(lf-.20,.36,.60),(lf-.10,.34,.66)],.0075,n=5); both([(lf-.18,.24,.60),(lf-.06,.225,.66)],.007,n=5)
for i in range(17):                                                   # from behind: a dashed line down the spine shows which way he goes
    t=i/16; f=np.interp(t,[0,.12,.3,.62,1],[.98,.80,.42,-.80,-2.0]); u=np.interp(t,[0,.12,.3,.62,1],[2.75,2.10,1.95,1.42,.75])
    if i%3!=2: skin([(f+.045,u,0),(f-.045,u-.01,0)],.0115*(1-.4*t),taper=(.4,.4),n=4)
both([(-.95,1.36,.16),(-1.08,1.14,.27),(-1.10,.92,.34)],.0115,n=8)     # where the tail root meets the rump
both([(-.98,.98,.22),(-.96,.80,.34),(-.90,.62,.46)],.011,n=8)           # seat of the thighs
for d in (0,.05): both([(-.92,.30-d,.34),(-.93,.30-d,.46)],.0075,n=5)   # heels
for i in range(16):                                                   # speckles down the neck and flank
    t=i/15; f=np.interp(t,[0,.4,1],[1.52,1.08,.95])+random.uniform(-.03,.03); u=np.interp(t,[0,.4,1],[3.18,2.7,1.35])
    both([(f,u,.3),(f+.012,u-.012,.3)],.009,taper=(0,0),n=2)
ink=obj('Ink',IV,IF,'ink')
at=ink.data.attributes.new('_side','FLOAT_VECTOR','POINT')
for i,v in enumerate(IS): at.data[i].vector=v
at=ink.data.attributes.new('_nrm','FLOAT_VECTOR','POINT')           # the skin's normal: ribbons have no width of their own to derive one from
for i,v in enumerate(IN): at.data[i].vector=v
assign(ink,np.array(IW))

# ---------------------------------------------------------------- the wig, cut to his own head: a mop, whiskers behind the eyes, a beard under the jaw.
# The same mesh, taken off, is the thing on the stand, on the rug and on the ground (src/game/props.ts takes it from here). Colours: `_tint`, as in build_cast.py.
FUR=(.42,.30,.24); FURD=(.30,.21,.18); mixc=lambda a,b,t:tuple(a[i]+(b[i]-a[i])*t for i in range(3)); BONEC=(.93,.89,.78)
hr=random.Random(5); wig=[]
def tubep(path,seg=9,n=4):
    """path rows: f,u,s,radius"""
    q=catmull(path,n); vs=[]; fs=[]; m=len(q)
    for i in range(m):
        T=(B(*q[min(m-1,i+1)][:3])-B(*q[max(0,i-1)][:3])).normalized(); X=T.cross(Vector((.31,.2,.93))).normalized(); Y=T.cross(X); c=B(*q[i][:3])
        for k in range(seg): a=2*math.pi*k/seg; vs.append(c+(X*math.cos(a)+Y*math.sin(a))*max(q[i][3],.002))
    for i in range(m-1):
        for k in range(seg): a,b=i*seg+k,i*seg+(k+1)%seg; fs.append((a,b,b+seg,a+seg))
    fs+=[tuple(range(seg))[::-1],tuple(range((m-1)*seg,m*seg))]; return obj('w',vs,fs,'ink')
def skull(az,el,r=1.0):
    """a point on the mop: az 0 = over his nose, el 90 = crown"""
    a,e=math.radians(az),math.radians(el); return (1.565+.445*r*math.cos(e)*math.cos(a),3.60+.395*r*math.sin(e),.445*r*math.cos(e)*math.sin(a))
def hairline(az):                                # high over the eyes, down behind them, low in the nape
    a=abs(az); return float(np.interp(a,[0,48,72,92,120,180],[33,33,18,-22,-38,-44]))
vs=[];fs=[];A=30;E=9
for lay in (1.0,.80):
    for i in range(A):
        az=-180+360*i/A
        for k in range(E+1): vs.append(B(*skull(az,hairline(az)+(90-hairline(az))*(k/E)**.9,lay*(1+.035*math.sin(i*2.1+k)))))
q=lambda l,i,k:l*A*(E+1)+(i%A)*(E+1)+k
for i in range(A):
    for k in range(E):
        for l in (0,1): fs.append((q(l,i,k),q(l,i+1,k),q(l,i+1,k+1),q(l,i,k+1)))
    fs.append((q(0,i,0),q(0,i+1,0),q(1,i+1,0),q(1,i,0)))
mop=[obj('m',vs,fs,'ink')]
locks=[]
for row,(n,up,out) in enumerate(((19,3,1.10),(15,30,1.09),(9,56,1.05))):       # three rows of locks, the lowest a ragged hem
    for i in range(n):
        az=-180+360*(i+.5*(row%2))/n+hr.uniform(-4,4); h0=hairline(az)+up*(1 if row else 1); front=abs(az)<64
        if h0>80: continue
        L=(hr.uniform(.05,.09) if front else hr.uniform(.20,.30))*(1 if row==0 else 1.0)+(.10 if row else 0); w=.105 if row else (.085 if front else .10)
        a=skull(az,min(84,h0+30),.98); b=skull(az,h0+6,out); az2=az+hr.uniform(-9,9); c=skull(az2,h0-(6 if row else 0),out+.10)
        tip=(c[0]+(.03 if front else 0),max(b[1]-L,skull(az,hairline(az))[1]-(.05 if front else .28)),c[2])
        locks.append(tubep([(*a,w*.7),(*b,w),((b[0]+c[0])/2,b[1]-L*.45,(b[2]+c[2])/2,w*.72),(*tip,.006)],8,3))
for s in (1,-1):                                 # whiskers: behind the eye, down to the jaw
    mop.append(tubep([(1.50,3.62,s*.40,.10),(1.52,3.42,s*.395,.095),(1.58,3.22,s*.365,.10),(1.68,3.08,s*.29,.10)],10,5))
mop.append(tubep([(1.66,3.08,.31,.09),(1.76,3.02,.20,.125),(1.80,2.99,0,.145),(1.76,3.02,-.20,.125),(1.66,3.08,-.31,.09)],12,5))
for k in range(9):                               # beard: thick points all along the jaw, the middle ones longest, well behind what he carries
    s=(k-4)*.082; L=.52-.95*abs(s)+hr.uniform(-.04,.04); r=.095
    locks.append(tubep([(1.80-.3*abs(s),3.06,s,r*.8),(1.80-.3*abs(s),2.98-L*.35,s*1.05,r),(1.72-.3*abs(s),2.98-L,s*.9+hr.uniform(-.03,.03),.006)],8,3))
for s in (1,-1):
    for k in range(3): locks.append(tubep([(1.52+.05*k,3.52-.15*k,s*.43,.06),(1.50+.05*k,3.36-.15*k,s*.465,.085),(1.47+.07*k,3.17-.13*k,s*.455,.006)],8,3))
bpy.ops.object.select_all(action='DESELECT')
for o in mop: o.select_set(True)
bpy.context.view_layer.objects.active=mop[0]; bpy.ops.object.join(); mop=mop[0]
for t,kw in (('REMESH',dict(mode='VOXEL',voxel_size=.021)),('SMOOTH',dict(factor=.5,iterations=2)),('DECIMATE',dict(ratio=.30))):
    md=mop.modifiers.new('x',t); [setattr(md,k,v) for k,v in kw.items()]; bpy.ops.object.modifier_apply(modifier='x')
def paint(o,fn):
    at=o.data.attributes.new('_tint','FLOAT_VECTOR','POINT')
    for v in o.data.vertices: at.data[v.index].vector=fn(*D(v.co))
def strands(f,u,s):
    a=math.atan2(s,f-1.56); return FURD if math.sin(a*15+3*math.sin(u*5)+(u*9 if u<3.1 else 0))>.35 else FUR
paint(mop,strands); wig.append(mop)
for i,o in enumerate(locks): c=mixc(FURD,FUR,(i*7%5)/4); paint(o,lambda f,u,s,c=c:c); wig.append(o)
bn=[tubep([(1.60,4.05,s0*.58,.03),(1.60,4.06,s0*.50,.062),(1.60,4.09,s0*.2,.046),(1.60,4.09,0,.044)],10,4) for s0 in (1,-1)]
bn+=[ellipsoid("kn",(1.60+d,4.05+e,s*.60),(.066,.062,.058),'ink',12,9) for s in (1,-1) for d,e in ((.045,.03),(-.045,-.02))]
for o in bn: paint(o,lambda f,u,s:BONEC); wig.append(o)
wig=join(wig,'Wig'); rigid(wig,'wig')

# ---------------------------------------------------------------- save + export
os.makedirs(ROOT+'/public/assets',exist_ok=True)
bpy.ops.object.select_all(action='DESELECT')
for o in (rig,body,lids,eyes,pupils,nails,ink,wig): o.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=ROOT+'/public/assets/hero.glb',export_format='GLB',use_selection=True,use_active_scene=True,export_attributes=True,
    export_yup=True,export_animations=False,export_skins=True,export_materials='EXPORT',export_texcoords=False,export_influence_nb=4)
bpy.data.libraries.write(ROOT+'/blender/hero.blend',{scn},compress=True)
result=dict(verts={o.name:len(o.data.vertices) for o in (body,lids,eyes,pupils,nails,ink,wig)},tris=sum(len(p.vertices)-2 for o in (body,lids,eyes,pupils,nails,ink) for p in o.data.polygons),
  bones=len(ad.bones),glb=os.path.getsize(ROOT+'/public/assets/hero.glb'),dims=[round(x,2) for x in body.dimensions])
