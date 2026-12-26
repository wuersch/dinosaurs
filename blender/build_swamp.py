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

# ================================================================= the crocodile mother: low, heavy, a great many teeth, and all of them worried
TB={'root':((0,0,0),(.2,0,0),None),'body':((-.1,.35,0),(-.1,.8,0),'root'),'head':((.35,.62,0),(.9,.7,0),'body'),'throat':((.70,.50,0),(1.6,.35,0),'head'),
    'eyes_L':((1.10,1.06,.43),(1.3,1.06,.43),'head'),'eyes_R':((1.10,1.06,-.43),(1.3,1.06,-.43),'head'),'lids':((1.09,1.07,0),(1.3,1.07,0),'head')}
for s,n in((1,'L'),(-1,'R')): TB['arm_'+n]=((.20,.72,s*.85),(.6,.15,s*1.2),'body')
croc=rig('Croc',TB); MUD=(.27,.39,.20); FERN=(.13,.22,.14); BELLY=(.91,.79,.52); GUM=(.74,.36,.30); TOOTH=(.97,.94,.82)
TAIL=[(-1.25,.58,.0,.50,.74),(-1.85,.48,.30,.42,.54),(-2.16,.40,.92,.34,.41),(-2.02,.34,1.58,.26,.31),(-1.45,.27,2.06,.20,.22),(-.80,.20,2.22,.14,.15),(-.28,.17,2.05,.09,.09),(-.12,.18,1.76,.03,.03)]
TOP=[(.55,.80,0,.42,.66),(1.0,.78,0,.31,.55),(1.5,.70,0,.225,.45),(1.95,.67,0,.20,.40),(2.28,.70,0,.215,.42),(2.50,.70,0,.17,.34),(2.60,.69,0,.04,.12)]
body=fuse([ell((-.60,.64,0),(1.25,.68,1.08),28,18),ell((.05,.68,0),(.78,.62,.98),26,16),ell((.62,.74,0),(.60,.50,.70),22,14),tube(TAIL,5,18),tube(TOP,4,22),ell((2.30,.84,0),(.27,.17,.34),18,11)]
  +[ell((2.40,.95,s*.17),(.13,.085,.115),12,8) for s in(1,-1)]+[ell((.90,1.00,s*.40),(.30,.23,.25)) for s in(1,-1)]+[ell((.80,.50,s*.52),(.44,.27,.20),16,10,(0,0,-.1)) for s in(1,-1)]
  +[ell((-1.05,.40,s*1.02),(.60,.42,.34),18,12,(0,0,.2)) for s in(1,-1)]+[ell((-.52+.12*math.cos(k*1.2),.07,s*(1.16+.15*k)),(.30,.07,.075)) for s in(1,-1) for k in range(3)],'cb',.046,6,.45)
def hide(f,u,s):
    c=mix(MUD,FERN,.75*ss(.75,1.15,u)); band=math.sin(f*6.2+1.0*math.sin(s*2.4)+s*1.1)
    if band>.55 and u>.40 and f<.35: c=mix(c,FERN,.9)
    b=ss(.46,.34,u)*ss(-1.6,-.8,f)*ss(.75,.55,f); c=mix(c,mix(BELLY,HAY,.7) if math.sin(f*17)>.45 else BELLY,b)
    if f>.85 and u<.585 and abs(s)<.40: c=GUM
    if f>.5 and u>.86 and math.sin(f*13)*math.sin(s*12+1.3)>.5: c=mix(c,FERN,.7)
    return c
HAY=(.74,.62,.38)
turn=lambda f,u,s:ss(.10,.62,f)*ss(.30,.52,u)
tint(body,hide); bind(body,croc,lambda f,u,s:{'head':turn(f,u,s),'body':1-turn(f,u,s)}); parts=[body]
from mathutils.bvhtree import BVHTree
bvh=BVHTree.FromObject(body,bpy.context.evaluated_depsgraph_get())
def on(f,s,top=3.0):
    h=bvh.ray_cast(B(f,top,s),Vector((0,0,-1))); return D(h[0]) if h[0] else None
# plates down the back: big, leaning, no two alike; two rows, then one down the tail
rnd=random.Random(3)
ridge=[(f,q*.27,.27*(1-.35*abs(f+.5))) for f in np.arange(-1.35,.30,.33) for q in(1,-1)]+[(*[float(np.interp(k,range(len(TAIL)),[t[i] for t in TAIL])) for i in(0,2)],.25-.028*k) for k in np.arange(.8,6.4,.52)]
for f,s_,r in ridge:
    p=on(f,s_); r*=rnd.uniform(.85,1.15)
    if p: w=tint(lock((p[0]+.05,p[1]-.06,p[2]),(p[0]-.12,p[1]+r*1.15,p[2]),r*.72),lambda f_,u,s__,p=p,r=r:mix(FERN,HAY,.65*ss(p[1]+r*.35,p[1]+r,u))); bind(w,croc,'body'); parts.append(w)
# the lower jaw: heavy, jowled, nearly on the ground
jaw=fuse([tube([(.55,.42,0,.24,.60),(1.0,.34,0,.20,.55),(1.5,.31,0,.17,.43),(2.0,.32,0,.16,.37),(2.32,.35,0,.13,.30),(2.44,.38,0,.03,.10)],4,20)]+[ell((.85,.36,s*.42),(.36,.24,.20)) for s in(1,-1)],'j',.036,4,.5)
tint(jaw,lambda f,u,s:GUM if u>.455 and abs(s)<.36 and f>.8 else mix(BELLY,HAY,.7) if math.sin(f*15)>.6 else BELLY); bind(jaw,croc,'throat'); parts.append(jaw)
tongue=tint(ell((1.35,.46,0),(.70,.07,.24),16,8),(.86,.50,.42)); bind(tongue,croc,'throat'); parts.append(tongue)
# single teeth, crooked, over the lip: she could, and would not dream of it
def side(f): return float(np.interp(f,[.9,1.5,1.95,2.28,2.5],[.55,.45,.40,.40,.30]))
for s,row in((1,((1.12,.17),(1.42,.12),(1.80,.20),(2.20,.14),(2.42,.19))),(-1,((1.22,.13),(1.62,.20),(1.92,.12),(2.12,.18),(2.44,.13)))):
    for k,(f,L) in enumerate(row): w=tint(lock((f,.60,s*side(f)),(f+.05*(-1)**k,.60-L-.08,s*(side(f)+.05)),.062),TOOTH); bind(w,croc,'head'); parts.append(w)
for s,f,L in((1,2.02,.27),(-1,2.30,.24),(1,1.25,.20),(-1,1.05,.18)): w=tint(lock((f,.42,s*(side(f)-.01)),(f-.04,.44+L,s*(side(f)+.06)),.058),TOOTH); bind(w,croc,'throat'); parts.append(w)
for s in(1,-1):
    w=tint(tube([(.60,.38,s*.66,.010),(.66,.47,s*.715,.026),(.80,.545,s*.70,.026),(1.05,.57,s*.56,.022),(1.5,.525,s*.445,.020),(1.95,.52,s*.405,.020),(2.28,.545,s*.41,.018),(2.52,.60,s*.24,.012)],4,7),DARK); bind(w,croc,'head'); parts.append(w)
    n=tint(ell((2.485,.965,s*.18),(.055,.040,.060),9,7),DARK); bind(n,croc,'head'); parts.append(n)
for s,n in((1,'L'),(-1,'R')):
    fing=[(math.cos(a),math.sin(a)) for a in(-.35,.05,.45,.90)]
    a=fuse([tube([(.10,.78,s*.78,.26),(.02,.52,s*1.08,.28),(.08,.24,s*1.28,.23),(.55,.17,s*1.26,.20),(.92,.12,s*1.16,.15)],4,16)]+[tube([(.90,.10,s*1.15,.12),(.90+.24*c,.09,s*(1.15+.24*z),.085),(.90+.40*c,.06,s*(1.15+.40*z),.06)],3,10) for c,z in fing],'arm',.032,4,.5)
    tint(a,lambda f,u,s_:mix(MUD,FERN,.8 if math.sin(f*9+u*7)>.6 else .1)); bind(a,croc,lambda f,u,s_,n=n:{'arm_'+n:ss(.86,.60,u),'body':1-ss(.86,.60,u)}); parts.append(a)
    for c,z in fing: t=tint(lock((.90+.38*c,.08,s*(1.15+.38*z)),(.90+.56*c,.03,s*(1.15+.56*z)),.050),TOOTH); bind(t,croc,'arm_'+n); parts.append(t)
join(parts,'Croc_Body')
f=[]
for s in(1,-1):
    e=tint(ell((1.10,1.06,s*.43),(.195,.185,.185),18,12),(.95,.83,.46)); bind(e,croc,'head'); f.append(e)
    p=tint(ell((1.262,1.055,s*.485),(.045,.100,.055),12,8),DARK); bind(p,croc,'eyes_L' if s>0 else 'eyes_R'); f.append(p)
    l=cut(ell((1.09,1.07,s*.43),(.220,.212,.212),18,12),(0,0,1.13),(0,0,-1)); tint(l,mix(MUD,FERN,.5)); bind(l,croc,'lids'); f.append(l)
    # brows like two loaves, up in the middle: where are they
    b=tint(tube([(1.12,1.42,s*.15,.040),(1.12,1.40,s*.25,.080),(1.07,1.335,s*.44,.085),(.93,1.22,s*.64,.045)],3,10),(.25,.33,.16)); bind(b,croc,'head'); f.append(b)
    b=tint(tube([(1.29,.92,s*.36,.010),(1.27,.865,s*.48,.022),(1.13,.87,s*.61,.010)],3,7),(.25,.33,.16)); bind(b,croc,'head'); f.append(b)
join(f,'Croc_Face')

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
