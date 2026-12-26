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

# ================================================================= a hill with plates on it, dead tired. His tail comes round to the front: the club is his teddy
AB={'root':((0,0,0),(.2,0,0),None),'body':((0,.4,0),(0,.9,0),'root'),'head':((1.45,.80,0),(2.0,.80,0),'body'),'tail':((-1.2,.6,.8),(.3,.3,1.6),'body'),
    'eyes_L':((2.20,.955,.295),(2.4,.955,.295),'head'),'eyes_R':((2.20,.955,-.295),(2.4,.955,-.295),'head'),'lids':((2.195,.96,0),(2.4,.96,0),'head')}
for s,n in((1,'L'),(-1,'R')): AB['paw_'+n]=((.95,.75,s*.92),(1.1,.10,s*1.0),'body')
ank=rig('Anky',AB); STONE=(.36,.39,.40); LICHEN=(.52,.50,.38); HIDE=(.47,.39,.31); DUST=(.66,.57,.45); TIP=(.97,.94,.84)
# steep and high: his back is level with a sauropod's shoulder
body=fuse([ell((-.25,.92,0),(1.62,.92,1.20),30,20),ell((-.15,1.22,0),(1.12,.72,.90),26,16),ell((.85,.80,0),(.75,.66,.92),24,16),ell((-1.30,.60,.25),(.70,.50,.72),20,12),tube([(1.0,.92,0,.56,.60),(1.45,.86,0,.42,.46),(1.85,.80,0,.33,.38)],4,18)]
  +[ell((-.95,.42,s*1.0),(.56,.46,.42),18,12) for s in(1,-1)]+[ell((-.62,.13,s*1.16),(.30,.14,.26),14,8) for s in(1,-1)],'ab',.055,6,.32)
def hide(f,u,s):
    c=mix(DUST,HIDE,ss(.10,.50,u)); return mix(c,LICHEN,.0) if u<.75 or f>1.1 else mix(STONE,LICHEN,.35+.3*math.sin(f*3.1+s*2))
tint(body,hide); bind(body,ank,'body'); parts=[body]
from mathutils.bvhtree import BVHTree
bvh=BVHTree.FromObject(body,bpy.context.evaluated_depsgraph_get())
def out(f,a): # where a line from his middle comes out, and which way the skin looks there
    d=(0,math.cos(a),math.sin(a)); h=bvh.ray_cast(B(f,.62+3*d[1],3*d[2]),B(0,-d[1],-d[2])); return (Vector(D(h[0])),Vector(D(h[1])).normalized()) if h[0] else (None,None)
# big uneven plates, five rows along him, and out of each a blunt cone with a pale tip. Smaller towards tail and neck
rnd=random.Random(4)
for j,a in enumerate((0,.62,-.62,1.16,-1.16)):
    for i in range(6 if j%5==0 else 5):
        f=(-1.42+.44*i) if j==0 else (-1.18+.46*i+(.10 if j>2 else 0)); p,n=out(f,a+rnd.uniform(-.05,.05))
        if p is None: continue
        big=(1-.42*abs((f+.2)/1.3)**1.6)*(1.0 if j<3 else .82)*rnd.uniform(.90,1.10)
        rot=Vector((0,1,0)).rotation_difference(n).to_euler(); w=ell(tuple(p+n*.02),(.33*big+.04,.13,.31*big+.03),11,7,rot); tint(w,mix(STONE,LICHEN,rnd.random()*.6)); bind(w,ank,'body'); parts.append(w)
        d=(n+Vector((-.32,.10,0))).normalized(); L=.46*big; r=.185*big; q=[p+d*(L*t) for t in(.05,.45,.82,1.0)]
        w=tube([(*q[0],r*1.15),(*q[1],r*.86),(*q[2],r*.52),(*q[3],r*.16)],2,9); tint(w,lambda f_,u,s_,p=p,L=L,c=mix(STONE,DARK,.12):mix(c,TIP,ss(.50,.78,(Vector((f_,u,s_))-p).length/L))); bind(w,ank,'body'); parts.append(w)
for f,a,r in((1.02,0,.27),(.95,.62,.24),(.95,-.62,.24),(1.36,0,.19),(1.33,.7,.16),(1.33,-.7,.16)): # and a few small ones over the neck
    p,n=out(f,a)
    if p is not None: w=ell(tuple(p+n*.01),(r,.10,r),11,7,Vector((0,1,0)).rotation_difference(n).to_euler()); tint(w,mix(STONE,LICHEN,.35)); bind(w,ank,'body'); parts.append(w)
# the edge of it all, rolled like a pie's
rim=[]
for k in range(25):
    a=2*math.pi*k/24+math.pi; c=math.cos(a); rim.append((-.28+1.52*c,.70+.30*ss(.45,1,c)-.06*ss(-.4,-1,c),1.27*math.sin(a)*(1-.10*c),.155+.02*math.sin(k*2.3)))
w=tube(rim,2,9); tint(w,lambda f,u,s:mix(LICHEN,HIDE,.5+.5*math.sin(math.atan2(s,f+.28)*11))); bind(w,ank,'body'); parts.append(w)
for s in(1,-1):
    for k in range(4):
        a=.75+.52*k; f,z=-.28+1.60*math.cos(a),s*1.36*math.sin(a); w=tube([(f,.72,z,.15),(f+.05*math.cos(a),.75,z+s*.20,.11),(f+.06*math.cos(a)-.06,.79,z+s*.36,.035)],2,8); tint(w,lambda f_,u,s_,z=z:mix(STONE,TIP,ss(.16,.30,abs(s_-z)))); bind(w,ank,'body'); parts.append(w)
# forelegs like barrels
for s,n in((1,'L'),(-1,'R')):
    a=fuse([tube([(.78,.90,s*.86,.34),(1.02,.55,s*1.00,.335),(1.16,.22,s*1.02,.31),(1.20,.05,s*1.02,.33)],4,16),ell((1.28,.13,s*1.02),(.36,.15,.35),16,9)],'paw',.045,4,.5); tint(a,lambda f,u,s_:mix(DUST,HIDE,ss(.05,.45,u))); bind(a,ank,'paw_'+n); parts.append(a)
    for k in range(3): t=tint(ell((1.60-.06*abs(k-1),.10,s*1.02+(k-1)*.22),(.10,.11,.105),9,6),TIP); bind(t,ank,'paw_'+n); parts.append(t)
    for k in range(3): t=tint(ell((-.36-.05*abs(k-1),.08,s*1.18+(k-1)*.16),(.08,.085,.075),8,5),TIP); bind(t,ank,'body'); parts.append(t)
# the tail goes round the left side; the club is his teddy
t=tube([(-1.55,.62,.35,.42),(-1.78,.46,1.05,.31),(-1.30,.34,1.72,.24),(-.35,.30,1.98,.20),(.65,.30,1.92,.17),(1.45,.33,1.72,.16)],7,14); tint(t,lambda f,u,s:mix(HIDE,STONE,.65) if math.sin(math.atan2(s,f)*15)>.35 else HIDE); bind(t,ank,'tail'); parts.append(t)
for c,r in(((1.90,.42,1.62),(.44,.40,.40)),((1.80,.36,2.0),(.30,.29,.28)),((2.14,.38,1.28),(.30,.30,.26))): w=tint(ell(c,r,16,11),lambda f,u,s:mix(STONE,LICHEN,.55*ss(.45,.8,u))); bind(w,ank,'tail'); parts.append(w)
join(parts,'Anky_Body')
# the head: small for all that, low, a beak, and brows like a roof
h=fuse([ell((1.92,.82,0),(.46,.35,.42),22,14),ell((2.30,.70,0),(.30,.25,.31),20,12),tube([(2.36,.78,0,.17,.21),(2.56,.70,0,.13,.17),(2.66,.55,0,.06,.09),(2.66,.47,0,.02,.03)],3,14)]
  +[ell((2.05,.63,s*.27),(.30,.21,.17)) for s in(1,-1)],'ah',.032,5,.5)
tint(h,lambda f,u,s:mix(mix(DUST,HIDE,ss(.50,.80,u)),mix(TIP,LICHEN,.35),.9*ss(2.40,2.50,f))); bind(h,ank,'head'); hp=[h]; hv=BVHTree.FromObject(h,bpy.context.evaluated_depsgraph_get())
for s in(1,-1):
    for (f,u,z,L,r) in((1.70,1.02,.30,.30,.13),(1.60,.72,.42,.26,.11)):
        w=tube([(f,u,s*z,r),(f-.45*L,u+(.6*L if u>.9 else 0),s*(z+.35*L),r*.75),(f-.85*L,u+(1.0*L if u>.9 else -.05),s*(z+.8*L),r*.25)],2,8); tint(w,lambda f_,u_,s_,f=f,L=L:mix(STONE,TIP,ss(f-.3*L,f-.7*L,f_))); bind(w,ank,'head'); hp.append(w)
    w=tint(tube([(2.27,1.045,s*.06,.040),(2.27,1.10,s*.18,.068),(2.17,1.16,s*.35,.072),(1.98,1.14,s*.47,.040)],3,9),mix(HIDE,STONE,.75)); bind(w,ank,'head'); hp.append(w)
    w=tint(ell((2.52,.755,s*.115),(.045,.035,.030),8,6),DARK); bind(w,ank,'head'); hp.append(w)
    for k in(0,1): w=tint(tube([(2.35-.02*k,.795-.05*k,s*(.20+.01*k),.008),(2.32-.03*k,.765-.055*k,s*(.33+.02*k),.016),(2.18-.02*k,.775-.05*k,s*(.44+.02*k),.006)],3,6),mix(HIDE,DARK,.6)); bind(w,ank,'head'); hp.append(w) # he has not slept for years
for f,z,r in((1.80,0,.19),(2.05,0,.14)):
    p=hv.ray_cast(B(f,2,z),Vector((0,0,-1)))
    if p[0]: q=D(p[0]); w=tint(ell((q[0],q[1]-.01,q[2]),(r,r*.55,r),10,7),mix(STONE,LICHEN,.4)); bind(w,ank,'head'); hp.append(w)
for s in(1,-1): # the mouth goes far back, and down at the corner
    side=[]
    for f_,u in((2.60,.560),(2.48,.590),(2.32,.580),(2.14,.555),(2.0,.500)):
        q=hv.ray_cast(B(f_,u,s*3),B(0,0,-s))
        if q[0]: side.append((f_,u,D(q[0])[2]+s*.008,.020))
    if len(side)>2: w=tint(tube(side,3,7),DARK); bind(w,ank,'head'); hp.append(w)
def lip(s):
    u=.585-.13*abs(s)**1.8; q=hv.ray_cast(B(4,u,s*.36),B(-1,0,0)); return (D(q[0])[0]+.012 if q[0] else 2.3,u,s*.36)
w=tint(tube([(*lip(s),.024-.008*abs(s)) for s in np.linspace(-1,1,13)],2,7),DARK); bind(w,ank,'head'); hp.append(w); join(hp,'Anky_Head')
f=[]
for s in(1,-1):
    e=tint(ell((2.20,.955,s*.295),(.155,.155,.150),16,11),PALE); bind(e,ank,'head'); f.append(e)
    p=tint(ell((2.325,.95,s*.335),(.036,.070,.054),12,8),DARK); bind(p,ank,'eyes_L' if s>0 else 'eyes_R'); f.append(p)
    l=cut(ell((2.195,.96,s*.295),(.176,.176,.172),16,11),(0,0,1.0),(0,0,-1)); tint(l,mix(HIDE,STONE,.35)); bind(l,ank,'lids'); f.append(l)
join(f,'Anky_Face')

# ================================================================= the kitten: two teeth it still has to grow into
TAWNY=(.62,.70,.80); CREAM=(1.0,.98,.94); STRIPE=(.20,.24,.34); NOSE=(.62,.30,.24)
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
    w=tint(tube([(.665,.565,s*.070,.036),(.700,.49,s*.072,.030),(.698,.42,s*.068,.018),(.688,.375,s*.064,.004)],4,9),PALE); bind(w,kit,'head'); kh.append(w) # the teeth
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
