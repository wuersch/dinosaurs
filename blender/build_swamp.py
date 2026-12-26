"""Regenerates the swamp's creatures: the crocodile mother, the heron, the old turtle's head -> public/assets/swamp.glb + blender/swamp.blend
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

# ================================================================= the crocodile mother: a great many teeth, and all of them worried
TB={'root':((0,0,0),(.2,0,0),None),'body':((-.1,.35,0),(-.1,.8,0),'root'),'head':((.20,.95,0),(.7,1.0,0),'body'),'throat':((.55,.84,0),(1.6,.80,0),'head'),
    'eyes':((.72,1.56,0),(.95,1.56,0),'head'),'lids':((.62,1.56,0),(.9,1.56,0),'head')}
for s,n in((1,'L'),(-1,'R')): TB['arm_'+n]=((.40,.62,s*.70),(.62,.1,s*.92),'body')
croc=rig('Croc',TB); LEAF=(.47,.60,.34); FERN=(.33,.47,.31)
TAIL=[(-.95,.56,.0,.46,.62),(-1.45,.46,.22,.36,.46),(-1.80,.37,.72,.28,.34),(-1.84,.30,1.30,.21,.25),(-1.50,.23,1.82,.15,.17),(-.98,.17,2.12,.09,.10),(-.52,.14,2.20,.02,.02)]
body=fuse([ell((-.42,.62,0),(1.10,.62,.98),28,18),ell((.10,.72,0),(.62,.56,.80),24,16),tube(TAIL,5,18),ell((.52,1.10,0),(.62,.44,.66),24,16)]
  +[tube([(.55,1.08,0,.36,.60),(1.0,1.02,0,.27,.50),(1.5,.99,0,.20,.40),(1.95,1.01,0,.19,.37),(2.20,1.03,0,.13,.27),(2.28,1.03,0,.03,.08)],4,22)]
  +[ell((.62,1.44,s*.36),(.27,.25,.24)) for s in(1,-1)]+[ell((2.05,1.20,s*.15),(.12,.075,.085),12,8) for s in(1,-1)]
  +[ell((-.66,.36,s*.88),(.52,.36,.28),18,12,(0,0,.25)) for s in(1,-1)]+[ell((-.30+.14*math.cos(k*1.2),.06,s*(1.08+.13*k)),(.24,.055,.06)) for s in(1,-1) for k in range(3)],'cb',.042,6,.5)
def hide(f,u,s):
    belly=ss(.50,.28,u)*ss(-1.2,-.4,f); lip=ss(.98,.90,u-.02*math.sin(f*9))*ss(.55,.9,f); c=mix(mix(LEAF,FERN,.8*ss(.75,1.15,u-.12*math.sin(f*3.1))*ss(.7,.2,f)),CREAM,max(belly,.75*lip))
    band=math.sin(f*7.5+1.2*math.sin(s*2.6)+s*1.2)
    if band>.62 and u>.34 and f<.35: c=mix(c,FERN,.85)
    if f>.6 and u>1.1 and math.sin(f*14)*math.sin(s*13+1.3)>.55: c=mix(c,FERN,.6)
    return c
tint(body,hide); bind(body,croc,lambda f,u,s:{'head':ss(.05,.45,f)*ss(.62,.86,u),'body':1-ss(.05,.45,f)*ss(.62,.86,u)}); parts=[body]
from mathutils.bvhtree import BVHTree
bvh=BVHTree.FromObject(body,bpy.context.evaluated_depsgraph_get())
def on(f,s,top=3.0):
    h=bvh.ray_cast(B(f,top,s),Vector((0,0,-1))); return D(h[0]) if h[0] else None
# two rows of plates down the back, one row down the tail
ridge=[(f,q*.30,.15) for f in np.arange(-1.15,.12,.24) for q in(1,-1)]+[(*[float(np.interp(k,range(len(TAIL)),[t[i] for t in TAIL])) for i in(0,2)],.13-.012*k) for k in np.arange(1,5.4,.45)]
for f,s_,r in ridge:
    p=on(f,s_)
    if p: w=tint(lock((p[0],p[1]-.05,p[2]),(p[0]-.05,p[1]+r,p[2]),r*.72),mix(FERN,RUST,.35)); bind(w,croc,'body'); parts.append(w)
# the lower jaw goes down when she sings
jaw=fuse([tube([(.50,.80,0,.17,.50),(1.0,.77,0,.13,.44),(1.5,.76,0,.11,.35),(1.95,.78,0,.09,.31),(2.15,.80,0,.03,.12)],4,20)],'j',.03,4,.5)
tint(jaw,lambda f,u,s:mix(CREAM,PINK,.45*ss(.76,.86,u))); bind(jaw,croc,'throat'); parts.append(jaw)
# teeth outside, every one of them: she could, and would not dream of it
def lipside(f): return float(np.interp(f,[.9,1.5,1.95,2.15],[.50,.395,.365,.27]))
for k,f in enumerate(np.linspace(1.0,2.12,7)):
    for s in(1,-1): w=tint(lock((f,.93,s*lipside(f)),(f+.01,.74+.03*(k%2),s*(lipside(f)+.02)),.050),WHITE); bind(w,croc,'head'); parts.append(w)
for s in(1,-1):
    parts.append(tint(tube([(.62,.97,s*.60,.012),(.95,.895,s*.515,.020),(1.5,.90,s*.41,.020),(1.95,.92,s*.385,.018),(2.2,.945,s*.24,.014)],4,7),DARK)); bind(parts[-1],croc,'head')
    n=tint(ell((2.135,1.215,s*.15),(.03,.035,.035),8,6),DARK); bind(n,croc,'head'); parts.append(n)
for s,n in((1,'L'),(-1,'R')):
    a=fuse([tube([(.25,.74,s*.62,.10),(.38,.60,s*.78,.19),(.55,.36,s*.92,.145),(.64,.16,s*.90,.12),(.72,.07,s*.86,.09)],4,14)]+[ell((.86+.05*math.cos(k*1.4),.05,s*(.70+.115*k)),(.15,.045,.045)) for k in range(4)],'arm',.026,4,.6)
    tint(a,lambda f,u,s_:mix(LEAF,CREAM,ss(.82,.95,f))); bind(a,croc,lambda f,u,s_,n=n:{'arm_'+n:ss(.80,.58,u),'body':1-ss(.80,.58,u)}); parts.append(a)
join(parts,'Croc_Body')
f=[]
for s in(1,-1):
    e=tint(ell((.70,1.54,s*.37),(.215,.225,.205),20,14),(.97,.88,.52)); bind(e,croc,'head'); f.append(e)
    p=tint(ell((.895,1.545,s*.395),(.035,.115,.045),14,9),DARK); bind(p,croc,'eyes'); f.append(p)
    l=cut(ell((.69,1.55,s*.37),(.245,.255,.235),20,14),(0,0,1.61),(0,0,-1)); tint(l,mix(LEAF,FERN,.5)); bind(l,croc,'lids'); f.append(l)
    for k in range(3): w=tint(tube([(.86-.03*k,1.70-.02*k,s*(.36+.10*k),.020),(.97-.03*k,1.78-.01*k,s*(.40+.13*k),.005)],2,6),DARK); bind(w,croc,'lids'); f.append(w)
join(f,'Croc_Face')
# her hat: a water lily on its pad, a little to one side
pad=[]; P0=(.18,1.60,.06)
v=[B(P0[0],P0[1],P0[2])]+[B(P0[0]+.52*math.cos(a)*(1+.03*math.sin(a*7)),P0[1]-.05-.07*math.sin(a*2)**2,P0[2]+.60*math.sin(a)) for a in np.linspace(.22,2*math.pi-.22,30)]
top=obj('pad',v+[x+Vector((0,0,-.035)) for x in v],[(0,i,i+1) for i in range(1,30)]+[(31,31+i+1,31+i) for i in range(1,30)]+[(i,31+i,32+i,i+1) for i in range(1,30)]); pad.append(tint(top,(.42,.62,.40)))
for ring_,(n,r,up,w) in enumerate(((8,.27,.10,.085),(7,.18,.20,.075),(5,.09,.25,.06))):
    for k in range(n):
        a=2*math.pi*(k+.5*(ring_%2))/n; c=(P0[0]+.06*math.cos(a),P0[1]+.03,P0[2]+.06*math.sin(a)); t=(P0[0]+r*math.cos(a),P0[1]+.03+up,P0[2]+r*math.sin(a)); pad.append(tint(tube([(*c,.03),((c[0]+t[0])/2,c[1]+up*.38,(c[2]+t[2])/2,w,w*.55),(*t,.008)],4,9),(.98,.96,.88)))
pad.append(tint(ell((P0[0],P0[1]+.12,P0[2]),(.06,.08,.06),10,8),STRAW))
for o in pad: bind(o,croc,'head')
join(pad,'Croc_Hat')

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
