"""Regenerates the swamp's creatures: the toad mother, the heron, the old turtle's head -> public/assets/swamp.glb + blender/swamp.blend
Run: blender -b --python blender/build_swamp.py
Same design space, helpers and `_tint` convention as build_cast.py; the helpers are read from there so that both stay alike.
"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
exec(open(ROOT+'/blender/build_cast.py').read().split('# ====')[0])
OLIVE=(.66,.68,.34); MOSS=(.44,.52,.28); CREAM=(.95,.91,.72); RUST=(.70,.45,.24); PALE=(.93,.94,.92); GREY=(.55,.67,.73); DARKBLUE=(.24,.33,.42); STRAW=(.93,.74,.32); SHELL=(.50,.50,.36); PINK=(.94,.72,.62)
def mix(a,b,t): return tuple(a[i]+(b[i]-a[i])*t for i in range(3))
def cut(o,co,no):
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no,clear_outer=True); bm.to_mesh(o.data); bm.free(); return o

# ================================================================= the toad mother: wider than she is high, and aware of it
TB={'root':((0,0,0),(.2,0,0),None),'body':((-.1,.35,0),(-.1,.8,0),'root'),'head':((.15,1.0,0),(.6,1.1,0),'body'),'throat':((.72,.80,0),(1.1,.72,0),'head'),
    'eyes':((.70,1.72,0),(.95,1.72,0),'head'),'lids':((.62,1.72,0),(.9,1.72,0),'head')}
for s,n in((1,'L'),(-1,'R')): TB['arm_'+n]=((.55,.72,s*.78),(.72,.1,s*.92),'body')
toad=rig('Toad',TB)
body=fuse([ell((-.28,.74,0),(1.08,.76,1.16),28,18),ell((.38,1.06,0),(.80,.52,1.02),28,18),ell((.62,1.02,0),(.66,.34,.92),24,14)]+[ell((.52,1.56,s*.56),(.31,.30,.30)) for s in(1,-1)]
  +[ell((-.52,.46,s*1.02),(.80,.48,.40),18,12,(0,0,.25)) for s in(1,-1)]+[ell((.10,.16,s*1.30),(.44,.15,.20)) for s in(1,-1)]+[ell((.42+.14*math.cos(k*1.2),.07,s*(1.18+.15*k)),(.24,.055,.06)) for s in(1,-1) for k in range(3)],'tb',.045,7,.30)
random.seed(8); warts=[(random.uniform(-1.05,.45),random.uniform(-1,1),random.uniform(.05,.11)) for _ in range(46)]
def hide(f,u,s):
    belly=ss(.52,.30,u-.25*ss(.2,1.1,f))*ss(-.1,.45,f); back=ss(1.05,1.55,u-.18*math.sin(f*4+s*3)); c=mix(mix(OLIVE,MOSS,.75*back),CREAM,belly)
    blot=math.sin(f*6.1+1.3*math.sin(s*4.3))*math.sin(s*5.2+f*2.1)
    if blot>.45 and u>.6: c=mix(c,MOSS,.8)
    return c
tint(body,hide); bind(body,toad,lambda f,u,s:{'head':ss(-.1,.45,f)*ss(.75,1.05,u),'body':1-ss(-.1,.45,f)*ss(.75,1.05,u)}); parts=[body]
from mathutils.bvhtree import BVHTree
bvh=BVHTree.FromObject(body,bpy.context.evaluated_depsgraph_get())
def on(f,s,top=3.0):
    h=bvh.ray_cast(B(f,top,s),Vector((0,0,-1))); return D(h[0]) if h[0] else None
for f,q,r in warts:
    p=on(f,q*1.05)
    if p and p[1]>.55: w=tint(ell((p[0],p[1]-r*.25,p[2]),(r,r*.62,r),10,7),mix(MOSS,RUST,.55)); bind(w,toad,'head' if f>.2 else 'body'); parts.append(w)
throat=tint(ell((.80,.76,0),(.50,.25,.74),24,14),lambda f,u,s:mix(CREAM,PINK,.35*ss(.9,.6,u))); bind(throat,toad,'throat'); parts.append(throat)
# a mouth as wide as she is, corners down: she has seen everything
def lip(s): # where the head's side is at that height
    u=.985-.10*abs(s)**2.2-.05*max(0,abs(s)-.8); h=bvh.ray_cast(B(3,u,s*.93),B(-1,0,0)); return (D(h[0])[0]+.012 if h[0] else .3,u,s*.93)
parts.append(tint(tube([(*lip(s),.030-.012*abs(s)) for s in np.linspace(-1,1,17)],2,7),DARK)); bind(parts[-1],toad,'head')
for s in(1,-1):
    n=tint(ell((1.255,1.13,s*.12),(.02,.025,.035),8,6),DARK); bind(n,toad,'head'); parts.append(n)
for s,n in((1,'L'),(-1,'R')):
    a=fuse([tube([(.42,.86,s*.74,.10),(.56,.70,s*.88,.20),(.72,.42,s*1.00,.155),(.80,.18,s*.94,.13),(.88,.07,s*.88,.09)],4,14)]+[ell((1.0+.05*math.cos(k*1.4),.05,s*(.72+.115*k)),(.15,.045,.045)) for k in range(4)],'arm',.026,4,.6)
    tint(a,lambda f,u,s_:mix(OLIVE,CREAM,ss(.95,1.05,f))); bind(a,toad,lambda f,u,s_,n=n:{'arm_'+n:ss(.95,.7,u),'body':1-ss(.95,.7,u)}); parts.append(a)
join(parts,'Toad_Body')
f=[]
for s in(1,-1):
    e=tint(ell((.62,1.66,s*.585),(.255,.250,.255),20,14),(.97,.88,.52)); bind(e,toad,'head'); f.append(e)
    p=tint(ell((.845,1.655,s*.625),(.035,.055,.125),14,9),DARK); bind(p,toad,'eyes'); f.append(p)
    l=cut(ell((.61,1.67,s*.585),(.285,.280,.285),20,14),(0,0,1.735),(0,0,-1)); tint(l,mix(OLIVE,MOSS,.5)); bind(l,toad,'lids'); f.append(l)
    for k in range(3): w=tint(ell((.60+.07*k,1.955-.025*k*k,s*(.50+.06*k)),(.035,.035,.035),7,5),RUST); bind(w,toad,'lids'); f.append(w)
join(f,'Toad_Face')
# her hat: a water lily on its pad, a little to one side
pad=[]; P0=(.10,1.70,.10)
v=[B(P0[0],P0[1],P0[2])]+[B(P0[0]+.52*math.cos(a)*(1+.03*math.sin(a*7)),P0[1]-.05-.07*math.sin(a*2)**2,P0[2]+.60*math.sin(a)) for a in np.linspace(.22,2*math.pi-.22,30)]
top=obj('pad',v+[x+Vector((0,0,-.035)) for x in v],[(0,i,i+1) for i in range(1,30)]+[(31,31+i+1,31+i) for i in range(1,30)]+[(i,31+i,32+i,i+1) for i in range(1,30)]); pad.append(tint(top,(.42,.62,.40)))
for ring_,(n,r,up,w) in enumerate(((8,.27,.10,.085),(7,.18,.20,.075),(5,.09,.25,.06))):
    for k in range(n):
        a=2*math.pi*(k+.5*(ring_%2))/n; c=(P0[0]+.06*math.cos(a),P0[1]+.03,P0[2]+.06*math.sin(a)); t=(P0[0]+r*math.cos(a),P0[1]+.03+up,P0[2]+r*math.sin(a)); pad.append(tint(tube([(*c,.03),((c[0]+t[0])/2,c[1]+up*.38,(c[2]+t[2])/2,w,w*.55),(*t,.008)],4,9),(.98,.96,.88)))
pad.append(tint(ell((P0[0],P0[1]+.12,P0[2]),(.06,.08,.06),10,8),STRAW))
for o in pad: bind(o,toad,'head')
join(pad,'Toad_Hat')

# ================================================================= the heron: all legs and disapproval
HB={'root':((0,0,0),(.2,0,0),None),'body':((0,.62,0),(.25,.66,0),'root'),'neck':((.20,.74,0),(.24,1.0,0),'body'),'head':((.20,1.17,0),(.4,1.17,0),'neck')}
for s,n in((1,'L'),(-1,'R')): HB['leg_'+n]=((0,.56,s*.06),(0,.28,s*.06),'body'); HB['shin_'+n]=((0,.28,s*.06),(0,0,s*.06),'leg_'+n); HB['wing_'+n]=((.05,.72,s*.10),(.05,.72,s*.5),'body')
her=rig('Heron',HB); parts=[]
b=tube([(-.52,.52,0,.008),(-.38,.56,0,.045,.07),(-.18,.62,0,.125,.115),(.02,.67,0,.155,.135),(.18,.72,0,.115,.10),(.26,.80,0,.05)],5,18); tint(b,lambda f,u,s:PALE if (u<.60 and f>-.2) or f>.2 else GREY); bind(b,her,'body'); parts.append(b)
k=tube([(.17,.71,0,.075),(.27,.80,0,.062),(.27,.92,0,.050),(.18,1.02,0,.046),(.16,1.12,0,.046),(.20,1.17,0,.050)],5,14); tint(k,lambda f,u,s:DARKBLUE if f>.05 and math.sin(u*48)>.75 and f>.2 else PALE); bind(k,her,lambda f,u,s:{'body':1-ss(.72,.84,u),'neck':ss(.72,.84,u)*(1-ss(1.08,1.16,u)),'head':ss(1.08,1.16,u)}); parts.append(k)
h=tube([(.10,1.175,0,.02),(.15,1.185,0,.056,.052),(.24,1.19,0,.062,.056),(.33,1.175,0,.036,.034),(.40,1.165,0,.02)],4,14); tint(h,PALE); bind(h,her,'head'); parts.append(h)
for q in(tint(tube([(.30,1.182,0,.030,.024),(.45,1.16,0,.022,.016),(.66,1.125,0,.004)],4,9),STRAW),tint(tube([(.26,1.235,0,.012,.022),(.14,1.235,0,.026,.038),(.00,1.185,0,.016),(-.17,1.09,0,.004)],4,8),DARKBLUE)): bind(q,her,'head'); parts.append(q)
for s in(1,-1):
    e=tint(ell((.265,1.200,s*.050),(.020,.022,.014),10,8),(.98,.86,.40)); bind(e,her,'head'); parts.append(e); p=tint(ell((.270,1.199,s*.062),(.010,.012,.006),8,6),DARK); bind(p,her,'head'); parts.append(p)
    w=tint(tube([(.225,1.228,s*.05,.007),(.27,1.226,s*.060,.010),(.31,1.205,s*.052,.005)],2,6),DARK); bind(w,her,'head'); parts.append(w) # one straight, unimpressed brow
for s,n in((1,'L'),(-1,'R')):
    l=tube([(0,.62,s*.06,.045),(0,.54,s*.06,.030),(-.02,.30,s*.06,.015),(-.03,.27,s*.06,.021),(-.02,.24,s*.06,.014),(0,.02,s*.06,.013)],3,8); tint(l,(.80,.66,.34)); bind(l,her,lambda f,u,s_,n=n:{'leg_'+n:ss(.24,.30,u),'shin_'+n:1-ss(.24,.30,u)}); parts.append(l)
    for a in(-.5,0,.5,math.pi): t=tint(tube([(0,.02,s*.06,.011),(.10*math.cos(a),.008,s*.06+.10*math.sin(a),.007)],2,6),(.80,.66,.34)); bind(t,her,'shin_'+n); parts.append(t)
    # wings are modelled spread; the game folds them
    rows=[(.10,.10,.24),(.35,.12,.30),(.62,.09,.30),(.88,-.02,.24),(1.06,-.14,.12),(1.16,-.24,.02)]; vs=[];fs=[]
    for z,f0,c in rows:
        for t in(0,.33,.66,1): vs.append(B(f0-c*t*1.35+.02,.72+.05*math.sin(z*2.2)-.03*t,s*z))
    for i in range(len(rows)-1):
        for j in range(3): a=i*4+j; fs.append((a,a+1,a+5,a+4))
    wing=obj('w',vs,fs); m=wing.modifiers.new('s','SOLIDIFY'); m.thickness=.02; bpy.context.view_layer.objects.active=wing; bpy.ops.object.modifier_apply(modifier='s'); tint(wing,lambda f,u,s_,rows=rows:DARKBLUE if f<np.interp(abs(s_),[r[0] for r in rows],[r[1]-r[2]*.72 for r in rows]) or abs(s_)>.92 else GREY); bind(wing,her,'wing_'+n); parts.append(wing)
join(parts,'Heron_Body')

# ================================================================= the old turtle: only neck and head, the rest everybody takes for an island
UB={'root':((0,0,0),(.2,0,0),None),'neck1':((0,-.4,0),(.25,.0,0),'root'),'neck2':((.32,.05,0),(.42,.5,0),'neck1'),'head':((.46,.72,0),(.8,.78,0),'neck2'),'lids':((.72,.93,0),(.9,.93,0),'head'),'eyes':((.72,.92,0),(.9,.92,0),'head')}
tur=rig('Turtle',UB)
n=fuse([tube([(-.35,-.55,0,.30),(.0,-.30,0,.27),(.26,.02,0,.225),(.36,.36,0,.195),(.42,.66,0,.20),(.52,.82,0,.24)],5,20),ell((.66,.88,0),(.36,.27,.30),22,14),ell((.92,.80,0),(.22,.18,.20)),ell((.60,1.06,0),(.24,.10,.25))],'n',.03,5,.6)
tint(n,lambda f,u,s:mix(mix(SHELL,CREAM,.55*ss(.05,-.15,(f-np.interp(u,[-.5,0,.4,.8],[-.3,.24,.37,.6]))*-1)),MOSS,.7 if math.sin(u*15+math.sin(s*9))*math.sin(s*11+f*6)>.35 else 0))
bind(n,tur,lambda f,u,s:{'neck1':1-ss(-.1,.25,u),'neck2':ss(-.1,.25,u)*(1-ss(.58,.78,u)),'head':ss(.58,.78,u)}); parts=[n]
for k in range(5): w=tint(tube([(np.interp(-.1+.16*k,[-.5,0,.4,.8],[-.1,.45,.55,.7])+.0,-.12+.15*k,s,.012) for s in(-.13,0,.13)],3,6),mix(SHELL,DARK,.75)); bind(w,tur,'neck2' if k>1 else 'neck1'); parts.append(w)
m=tint(tube([(.62,.75,-.275,.008),(.86,.76,-.215,.014),(1.09,.745,-.10,.014),(1.135,.725,0,.016),(1.09,.745,.10,.014),(.86,.76,.215,.014),(.62,.75,.275,.008)],4,7),DARK); bind(m,tur,'head'); parts.append(m)
for s in(1,-1):
    e=tint(ell((.80,.95,s*.205),(.095,.10,.075),14,10),PALE); bind(e,tur,'head'); parts.append(e); p=tint(ell((.845,.94,s*.262),(.034,.040,.022),10,8),DARK); bind(p,tur,'eyes'); parts.append(p)
    l=cut(ell((.795,.955,s*.200),(.110,.112,.090),14,10),(0,0,.975),(0,0,-1)); tint(l,mix(SHELL,OLIVE,.4)); bind(l,tur,'lids'); parts.append(l)
    for k in range(4): h=tint(tube([(.62+.07*k,1.09-.012*k,s*(.13+.02*k),.012),(.64+.085*k,1.02-.012*k,s*(.27),.004)],2,6),PALE); bind(h,tur,'head'); parts.append(h) # white eyebrows
for k in range(5): l=lock((.95-.03*abs(k-2),.68,(k-2)*.06),(.98-.04*abs(k-2),.38+.05*abs(k-2),(k-2)*.075),.035); tint(l,mix(MOSS,PALE,.35)); bind(l,tur,'head'); parts.append(l) # a beard of weed
join(parts,'Turtle_Body')

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=ROOT+'/public/assets/swamp.glb',export_format='GLB',use_selection=True,export_attributes=True,export_yup=True,export_animations=False,export_skins=True,export_materials='NONE',export_texcoords=False,export_influence_nb=4)
bpy.ops.wm.save_as_mainfile(filepath=ROOT+'/blender/swamp.blend',compress=True)
for o in bpy.data.objects:
    if o.type=='MESH': print('SWAMP',o.name,len(o.data.vertices),sum(len(p.vertices)-2 for p in o.data.polygons))
