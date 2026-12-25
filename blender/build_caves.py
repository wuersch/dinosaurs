"""Regenerates the caves' creature: the old armoured one who cannot sleep in the dark -> public/assets/caves.glb + blender/caves.blend
Run: blender -b --python blender/build_caves.py
Same design space, helpers and `_tint` convention as build_cast.py; the helpers are read from there so that all stay alike.
"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
exec(open(ROOT+'/blender/build_cast.py').read().split('# ====')[0])
SAND=(.86,.74,.52); BUFF=(.95,.89,.74); SLATE=(.50,.55,.55); BONE=(.93,.89,.78); RUST=(.74,.47,.28); PALE=(.95,.94,.90)
def mix(a,b,t): return tuple(a[i]+(b[i]-a[i])*t for i in range(3))
def cut(o,co,no):
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no,clear_outer=True); bm.to_mesh(o.data); bm.free(); return o

# ================================================================= a boulder with a worried face. His tail comes round to the front: the club is his teddy
AB={'root':((0,0,0),(.2,0,0),None),'body':((0,.4,0),(0,.9,0),'root'),'head':((1.25,.62,0),(1.8,.62,0),'body'),'tail':((-.9,.5,.9),(.6,.3,1.5),'body'),
    'eyes':((1.86,.86,0),(2.0,.86,0),'head'),'lids':((1.80,.86,0),(2.0,.86,0),'head')}
for s,n in((1,'L'),(-1,'R')): AB['paw_'+n]=((1.0,.35,s*.62),(1.6,.08,s*.62),'body')
ank=rig('Anky',AB)
body=fuse([ell((-.25,.72,0),(1.62,.74,1.18),30,20),ell((.75,.62,0),(.72,.52,.82),24,14),ell((-1.25,.52,.30),(.75,.44,.70),20,12)]+[ell((-.75,.32,s*.98),(.62,.36,.34),16,10) for s in(1,-1)],'ab',.05,6,.35)
def hide(f,u,s):
    c=mix(SAND,BUFF,ss(.55,.18,u)); return mix(c,mix(SAND,RUST,.45),.7) if math.sin(f*4.3+1.1*math.sin(s*5))*math.sin(s*6.1+f)>.55 else c
tint(body,hide); bind(body,ank,'body'); parts=[body]
from mathutils.bvhtree import BVHTree
bvh=BVHTree.FromObject(body,bpy.context.evaluated_depsgraph_get())
def on(f,s,top=3.0):
    h=bvh.ray_cast(B(f,top,s),Vector((0,0,-1))); return D(h[0]) if h[0] else None
# plates in rows, like a badly laid roof
for i,f in enumerate(np.linspace(-1.55,.85,7)):
    n=5 if i%2 else 4
    for k in range(n):
        s=(k-(n-1)/2)*.46; p=on(f,s*(1-.10*abs(i-3)))
        if not p: continue
        r=.215-.02*abs(k-(n-1)/2)
        w=ell((p[0],p[1]-.03,p[2]),(r*1.18,.13+.05*(1-abs(s)),r),12,8,(0,0,.18)); tint(w,mix(SLATE,BONE,.12+.25*((i*3+k*5)%4)/3)); bind(w,ank,'body'); parts.append(w)
# blunt spikes along his sides
for s in(1,-1):
    for k in range(6):
        f=-1.45+.46*k; h=bvh.ray_cast(B(f,.60,s*3),B(0,0,-s))
        if h[0]:
            q=D(h[0]); w=tint(tube([(q[0],.60,q[2]-s*.08,.15,.12),(q[0]-.04,.62,q[2]+s*.14,.10,.08),(q[0]-.10,.66,q[2]+s*.34,.012)],3,9),mix(BONE,SLATE,.25)); bind(w,ank,'body'); parts.append(w)
for s,n in((1,'L'),(-1,'R')):
    a=fuse([tube([(.72,.52,s*.66,.24),(1.10,.24,s*.70,.21),(1.42,.14,s*.60,.17)],4,14),ell((1.50,.13,s*.58),(.24,.13,.20),14,9)],'paw',.03,4,.6); tint(a,SAND); bind(a,ank,'paw_'+n); parts.append(a)
    for k in range(3): t=tint(ell((1.71,.09,s*.58+(k-1)*.12),(.06,.06,.055),8,6),BONE); bind(t,ank,'paw_'+n); parts.append(t)
# the tail goes round the left side and ends beside his chin
t=tube([(-1.35,.46,.42,.34),(-1.45,.36,1.05,.26),(-.95,.28,1.62,.20),(-.15,.25,1.86,.16),(.70,.27,1.74,.14),(1.30,.30,1.42,.13)],8,16); tint(t,lambda f,u,s:mix(SAND,RUST,.35) if math.sin(math.atan2(s,f)*14)>.55 else SAND); bind(t,ank,'tail'); parts.append(t)
for c,r in(((1.62,.36,1.24),(.36,.32,.34)),((1.50,.36,1.60),(.27,.25,.24)),((1.86,.35,1.02),(.25,.24,.22))): w=tint(ell(c,r,16,11),mix(SLATE,BONE,.35)); bind(w,ank,'tail'); parts.append(w)
join(parts,'Anky_Body')
# head: broad, low, a beak, two little horns at the back
h=fuse([ell((1.62,.66,0),(.50,.36,.48),24,16),ell((2.02,.54,0),(.30,.23,.32),20,12),ell((1.70,.88,.24),(.20,.15,.17)),ell((1.70,.88,-.24),(.20,.15,.17)),ell((1.20,.62,0),(.36,.34,.42))],'ah',.03,6,.55)
tint(h,lambda f,u,s:mix(BUFF if u<.52 else SAND,BONE,ss(2.12,2.26,f))); bind(h,ank,'head'); hp=[h]; hv=BVHTree.FromObject(h,bpy.context.evaluated_depsgraph_get())
for s in(1,-1):
    w=tint(tube([(1.42,.88,s*.30,.11),(1.26,1.04,s*.44,.075),(1.10,1.14,s*.56,.012)],3,9),BONE); bind(w,ank,'head'); hp.append(w)
    w=tint(tube([(1.45,.55,s*.40,.10),(1.32,.50,s*.58,.07),(1.20,.48,s*.72,.010)],3,9),BONE); bind(w,ank,'head'); hp.append(w)
    w=tint(ell((2.29,.62,s*.09),(.02,.03,.03),8,6),DARK); bind(w,ank,'head'); hp.append(w)
for f,s,r in((1.45,0,.17),(1.66,0,.13),(1.52,.20,.10),(1.52,-.20,.10)):
    p=hv.ray_cast(B(f,2,s),Vector((0,0,-1)))
    if p[0]: q=D(p[0]); w=tint(ell((q[0],q[1]-.01,q[2]),(r,r*.5,r),10,7),mix(SLATE,BONE,.3)); bind(w,ank,'head'); hp.append(w)
def lip(s): # a mouth that wobbles
    u=.475+.035*math.cos(s*9)-.05*abs(s); q=hv.ray_cast(B(4,u,s*.30),B(-1,0,0)); return (D(q[0])[0]+.010 if q[0] else 2.2,u,s*.30)
w=tint(tube([(*lip(s),.022-.008*abs(s)) for s in np.linspace(-1,1,13)],2,7),DARK); bind(w,ank,'head'); hp.append(w); join(hp,'Anky_Head')
f=[]
for s in(1,-1):
    e=tint(ell((1.80,.90,s*.235),(.135,.150,.135),18,12),PALE); bind(e,ank,'head'); f.append(e)
    p=tint(ell((1.915,.90,s*.245),(.030,.052,.046),12,8),DARK); bind(p,ank,'eyes'); f.append(p)
    l=cut(ell((1.795,.91,s*.235),(.155,.170,.155),18,12),(0,0,.945),(0,0,-1)); tint(l,mix(SAND,RUST,.4)); bind(l,ank,'lids'); f.append(l)
    b=tint(tube([(1.86,1.055,s*.34,.012),(1.92,1.075,s*.25,.026),(1.90,1.13,s*.13,.012)],3,7),mix(DARK,RUST,.25)); bind(b,ank,'head'); f.append(b) # brows that ask whether anybody is there
join(f,'Anky_Face')

# ================================================================= the kitten: two teeth it still has to grow into
TAWNY=(.91,.68,.36); CREAM=(.98,.93,.82); STRIPE=(.55,.34,.20); NOSE=(.62,.30,.24)
KB={'root':((0,0,0),(.2,0,0),None),'body':((0,.34,0),(.2,.36,0),'root'),'head':((.34,.50,0),(.6,.55,0),'body'),'tail1':((-.40,.42,0),(-.62,.56,0),'body'),'tail2':((-.62,.56,0),(-.70,.86,0),'tail1'),
    'lids':((.60,.66,0),(.7,.66,0),'head'),'eyes':((.62,.65,0),(.7,.65,0),'head'),'ear_L':((.46,.86,.17),(.46,1.0,.2),'head'),'ear_R':((.46,.86,-.17),(.46,1.0,-.2),'head')}
for s,n in((1,'L'),(-1,'R')): KB['fore_'+n]=((.22,.30,s*.13),(.22,.0,s*.13),'body'); KB['hind_'+n]=((-.26,.30,s*.14),(-.26,.0,s*.14),'body')
kit=rig('Kitten',KB)
b=fuse([ell((-.02,.36,0),(.42,.215,.215),22,14),ell((.24,.40,0),(.20,.20,.19)),ell((-.27,.36,0),(.21,.215,.21))],'kb',.022,6,.6)
def fur(f,u,s):
    c=mix(CREAM,TAWNY,ss(.20,.32,u)); return STRIPE if u>.36 and math.sin(f*19+1.5*math.sin(s*9))>.72 else c
tint(b,fur); bind(b,kit,'body'); kp=[b]
for s,n in((1,'L'),(-1,'R')):
    for q,x in(('fore_',.22),('hind_',-.26)):
        l=fuse([tube([(x,.34,s*.13,.105),(x+.01,.16,s*.135,.075),(x+.02,.05,s*.135,.08)],3,12),ell((x+.055,.045,s*.135),(.105,.052,.085),12,8)],'l',.016,4,.7); tint(l,lambda f,u,s_:CREAM if u<.085 else TAWNY); bind(l,kit,q+n); kp.append(l)
        for k in(-1,0,1): t=tint(tube([(x+.135,.075,s*.135+k*.032,.006),(x+.162,.045,s*.135+k*.032,.006)],2,5),DARK); bind(t,kit,q+n); kp.append(t)
t=tube([(-.38,.42,0,.065),(-.56,.50,0,.055),(-.67,.66,0,.052),(-.66,.84,0,.060),(-.58,.95,0,.040)],6,12); tint(t,lambda f,u,s:STRIPE if u>.80 or math.sin(u*34)>.7 else TAWNY); bind(t,kit,lambda f,u,s:{'tail1':1-ss(.50,.64,u),'tail2':ss(.50,.64,u)}); kp.append(t); join(kp,'Kitten_Body')
h=fuse([ell((.44,.66,0),(.27,.255,.295),24,16),ell((.62,.575,.065),(.115,.085,.095)),ell((.62,.575,-.065),(.115,.085,.095)),ell((.40,.56,.17),(.14,.13,.12)),ell((.40,.56,-.17),(.14,.13,.12))],'kh',.02,6,.6)
def face(f,u,s):
    c=mix(CREAM,TAWNY,ss(.56,.64,u+.10*abs(s))); return STRIPE if (u>.80 and abs(math.sin(s*24))<.30 and f>.36) or (abs(s)>.22 and .60<u<.80 and math.sin(u*46)>.55) else c
tint(h,face); bind(h,kit,'head'); kh=[h]
for s,n in((1,'L'),(-1,'R')):
    e=tint(tube([(.44,.80,s*.17,.105,.05),(.44,.92,s*.215,.070,.034),(.44,1.03,s*.245,.012)],3,10),lambda f,u,s_:STRIPE if u>.96 else TAWNY); bind(e,kit,'ear_'+n); kh.append(e)
    w=tint(tube([(.665,.565,s*.082,.030),(.700,.46,s*.086,.026),(.695,.35,s*.080,.016),(.680,.285,s*.076,.004)],4,9),PALE); bind(w,kit,'head'); kh.append(w) # the teeth
    for k in range(1): w=tint(tube([(.66,.57,s*.12,.004),(.69,.575,s*.27,.001)],2,4),DARK); bind(w,kit,'head'); kh.append(w)
w=tint(ell((.735,.625,0),(.026,.026,.040),10,7),NOSE); bind(w,kit,'head'); kh.append(w)
w=tint(tube([(.70,.545,-.075,.007),(.735,.525,-.035,.009),(.732,.560,0,.008),(.735,.525,.035,.009),(.70,.545,.075,.007)],3,6),DARK); bind(w,kit,'head'); kh.append(w); join(kh,'Kitten_Head')
f=[]
for s in(1,-1):
    e=tint(ell((.615,.700,s*.135),(.080,.092,.080),16,11),(.74,.86,.60)); bind(e,kit,'head'); f.append(e)
    p=tint(ell((.672,.700,s*.150),(.030,.066,.046),12,8),DARK); bind(p,kit,'eyes'); f.append(p)
    p=tint(ell((.698,.728,s*.142),(.010,.017,.014),8,6),PALE); bind(p,kit,'eyes'); f.append(p)
    l=cut(ell((.612,.705,s*.135),(.092,.104,.092),16,11),(0,0,.725),(0,0,-1)); tint(l,TAWNY); bind(l,kit,'lids'); f.append(l)
join(f,'Kitten_Face')

# ================================================================= a bat, the right way up; the game hangs it
FUR=(.44,.36,.32); WING=(.62,.50,.42)
VB={'root':((0,0,0),(.1,0,0),None),'body':((0,.10,0),(0,.25,0),'root'),'head':((0,.34,0),(.1,.34,0),'body'),'lids':((.10,.41,0),(.2,.41,0),'head')}
for s,n in((1,'L'),(-1,'R')): VB['wing_'+n]=((0,.26,s*.07),(0,.26,s*.3),'body'); VB['tip_'+n]=((0,.30,s*.34),(0,.26,s*.6),'wing_'+n)
bat=rig('Bat',VB)
b=fuse([ell((0,.20,0),(.095,.14,.10),16,11),ell((.02,.38,0),(.115,.105,.12),16,11),ell((.115,.35,0),(.045,.036,.05))],'bb',.012,4,.7); tint(b,lambda f,u,s:mix(FUR,CREAM,.5*ss(.02,.09,f)*ss(.32,.2,u))); bind(b,bat,lambda f,u,s:{'head':ss(.27,.31,u),'body':1-ss(.27,.31,u)}); vp=[b]
for s,n in((1,'L'),(-1,'R')):
    e=tint(tube([(.01,.44,s*.07,.055,.028),(.0,.56,s*.125,.050,.022),(-.01,.68,s*.15,.006)],3,9),WING); bind(e,bat,'head'); vp.append(e)
    e=tint(ell((.105,.405,s*.055),(.030,.036,.032),12,8),PALE); bind(e,bat,'head'); vp.append(e); p=tint(ell((.130,.403,s*.058),(.012,.020,.017),8,6),DARK); bind(p,bat,'head'); vp.append(p)
    l=cut(ell((.104,.407,s*.055),(.035,.041,.037),12,8),(0,0,.415),(0,0,-1)); tint(l,FUR); bind(l,bat,'lids'); vp.append(l)
    w=tint(tube([(.135,.33,s*.018,.007),(.140,.300,s*.018,.002)],2,5),PALE); bind(w,bat,'head'); vp.append(w)
    w=tint(tube([(0,.08,s*.04,.018),(0,-.01,s*.04,.012)],2,6),DARK); bind(w,bat,'body'); vp.append(w)
    rows=[(.06,.30,.10),(.20,.35,.16),(.34,.37,.10),(.48,.33,.17),(.62,.26,.13),(.74,.17,.16)]; vs=[];fs=[]
    for z,t,d in rows: vs+=[B(-.01,t,s*z),B(-.02,(t+d)/2,s*z),B(-.01,d,s*z)]
    for i in range(5):
        for j in range(2): a=i*3+j; fs.append((a,a+1,a+4,a+3))
    w=obj('w',vs,fs); m=w.modifiers.new('s','SOLIDIFY'); m.thickness=.014; bpy.context.view_layer.objects.active=w; bpy.ops.object.modifier_apply(modifier='s'); tint(w,WING); bind(w,bat,lambda f,u,s_,n=n:{'wing_'+n:1-ss(.30,.38,abs(s_)),'tip_'+n:ss(.30,.38,abs(s_))}); vp.append(w)
    w=tint(tube([(0,.28,s*.05,.016),(0,.38,s*.34,.012),(0,.18,s*.74,.004)],4,6),FUR); bind(w,bat,lambda f,u,s_,n=n:{'wing_'+n:1-ss(.30,.38,abs(s_)),'tip_'+n:ss(.30,.38,abs(s_))}); vp.append(w)
join(vp,'Bat_Body')

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=ROOT+'/public/assets/caves.glb',export_format='GLB',use_selection=True,export_attributes=True,export_yup=True,export_animations=False,export_skins=True,export_materials='NONE',export_texcoords=False,export_influence_nb=4)
bpy.ops.wm.save_as_mainfile(filepath=ROOT+'/blender/caves.blend',compress=True)
for o in bpy.data.objects:
    if o.type=='MESH': print('CAVES',o.name,len(o.data.vertices),sum(len(p.vertices)-2 for p in o.data.polygons))
