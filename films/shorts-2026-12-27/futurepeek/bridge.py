from bl import *;import sys,time
test=len(sys.argv)>1
s=reset(540 if test else 1440,960 if test else 2560,16 if test else 48);rg=np.random.default_rng(8)
class P:
    def __init__(s):s.V=[];s.F=[];s.n=0
    def add(s,V,F):s.V.append(np.asarray(V,float));s.F.append(np.asarray(F)+s.n);s.n+=len(V)
    def box(s,x0,x1,y0,y1,z0,z1):
        V=[[x,y,z] for z in(z0,z1) for y in(y0,y1) for x in(x0,x1)];s.add(V,[[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]])
    def prism(s,c,r,z0,z1,n=8,r1=None,rot=np.pi/8,ry=None):
        r1=r if r1 is None else r1;a=np.arange(n)/n*2*np.pi+rot;q=1 if ry is None else ry;V=np.concatenate([np.stack([c[0]+k*np.cos(a),c[1]+k*q*np.sin(a),np.full(n,z)],1) for k,z in((r,z0),(r1,z1))]);j=np.arange(n);s.add(V,np.stack([j,(j+1)%n,(j+1)%n+n,j+n],1))
        s.add([[c[0],c[1],z1]]+V[n:].tolist(),[[0,1+i,1+(i+1)%n,1+(i+1)%n] for i in range(n)])
    def beam(s,a,b,w,h):
        a,b=np.array(a,float),np.array(b,float);d=b-a;d/=np.linalg.norm(d);u=np.array([1.,0,0]) if abs(d[0])<.9 else np.array([0,1.,0]);u-=d*(u@d);u/=np.linalg.norm(u);v=np.cross(d,u);V=[p+u*w/2*i+v*h/2*j for p in(a,b) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))];s.add(V,[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]])
    def obj(s,name,mat,bev=0,smooth=False):
        o=mesh(name,np.concatenate(s.V),np.concatenate(s.F),mats=[mat],smooth=smooth)
        if bev:b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=2;b.limit_method='ANGLE'
        return o
def pos(a):return a.n('ShaderNodeNewGeometry').outputs['Position']
def snowcap(a,c,lo=.55,amt=1.):  # snow settles on whatever faces up
    g=a.n('ShaderNodeNewGeometry');x=a.n('ShaderNodeSeparateXYZ');a.l(g.outputs['Normal'],x.inputs[0]);n=a.noise(1.7,5,g.outputs['Position']);f=a.ramp(a.math('ADD',x.outputs[2],a.math('MULTIPLY',a.math('SUBTRACT',n,.5),.5)),[(lo,(0,0,0)),(lo+.16,(1,1,1))]);return a.mix(a.math('MULTIPLY',f,amt),c,(.78,.82,.90))
st=M('stone');br=st.n('ShaderNodeTexBrick');tc=st.n('ShaderNodeVectorMath',operation='MULTIPLY');q=pos(st);sx=st.n('ShaderNodeSeparateXYZ');st.l(q,sx.inputs[0]);cb=st.n('ShaderNodeCombineXYZ');st.l(st.math('ADD',sx.outputs[0],sx.outputs[1]),cb.inputs[0]);st.l(sx.outputs[2],cb.inputs[1]);st.l(cb.outputs[0],br.inputs['Vector'])
br.inputs['Scale'].default_value=1.;br.inputs['Brick Width'].default_value=1.1;br.inputs['Row Height'].default_value=.42;br.inputs['Mortar Size'].default_value=.018;br.inputs['Color1'].default_value=(.30,.27,.225,1);br.inputs['Color2'].default_value=(.21,.19,.165,1);br.inputs['Mortar'].default_value=(.09,.08,.075,1)
n=st.noise(.35,6,q);c=st.mix(.75,br.outputs[0],st.ramp(n,[(.3,(.45,.44,.45)),(.7,(1.25,1.22,1.15))]),'MULTIPLY');st.set(Base_Color=snowcap(st,c,.60),Roughness=.9);st.bump(st.noise(5,5,q),.5,.05)
sl=M('slate');sl.set(Base_Color=snowcap(sl,(.05,.055,.065),.36,.85),Roughness=.6)
bl_=M('blue');q=pos(bl_);bl_.set(Base_Color=snowcap(bl_,bl_.mix(bl_.noise(3,4,q),(.045,.17,.30),(.075,.24,.38)),.70),Roughness=.38,Coat_Weight=.2)
wh=M('white');wh.set(Base_Color=snowcap(wh,(.62,.63,.64),.7),Roughness=.42)
sn=M('snow');q=pos(sn);sx=sn.n('ShaderNodeSeparateXYZ');sn.l(q,sx.inputs[0]);nn=sn.noise(.9,6,q);sn.set(Base_Color=sn.ramp(nn,[(.25,(.66,.70,.78)),(.7,(.84,.86,.90))]),Roughness=.55,Subsurface_Weight=.35,Subsurface_Scale=.05,Specular_IOR_Level=.4);sn.bump(sn.math('ADD',sn.math('MULTIPLY',sn.noise(6,6,q),.7),sn.math('MULTIPLY',sn.noise(60,3,q),.3)),.55,.05)
wet=M('wet');q=pos(wet);n=wet.noise(1.2,6,q);wet.set(Base_Color=wet.ramp(n,[(.30,(.03,.033,.038)),(.52,(.52,.55,.60))]),Roughness=wet.ramp(n,[(.30,(.22,.22,.22)),(.5,(.65,.65,.65))]));wet.bump(wet.noise(25,4,q),.12,.006)
def emit(name,col,e):a=M(name);a.set(Base_Color=(0,0,0),Emission_Color=col,Emission_Strength=e);return a.m
warm=emit('warm',(1,.56,.22),14);win=emit('win',(1,.56,.22),1.5);dark=M('dark');dark.set(Base_Color=(.008,.010,.014),Roughness=.12)
stone,blue,white,roof,winp,drk,wrm=P(),P(),P(),P(),P(),P(),P()
def window(x0,x1,z0,z1,y,lit,face='y',s_=-1):  # pointed lancet set into the wall
    n=9;t=np.linspace(0,np.pi,n);w=(x1-x0)/2;c=(x0+x1)/2;sp=z1-w*1.5;V=[[x0,z0],[x1,z0]]+[[c+w*np.cos(a),sp+1.5*w*np.sin(a)**.8] for a in t]
    V=[[a,y,b] if face=='y' else [y,a,b] for a,b in V];m=[sum(v[k] for v in V)/len(V) for k in range(3)];(winp if lit else drk).add([m]+V,[[0,i,i%len(V)+1,i%len(V)+1] for i in range(1,len(V)+1)]);
    for a in(x0-.10,x1+.02):
        if face=='y':stone.box(a,a+.08,y-.12,y+.02,z0,sp)
        else:stone.box(y-.12 if s_<0 else y-.02,y+.02 if s_<0 else y+.12,a,a+.08,z0,sp)
    if face=='y':
        stone.box(x0-.2,x1+.2,y-.18,y+.02,z0-.18,z0);
        for k in np.linspace(x0,x1,4)[1:-1]:stone.box(k-.03,k+.03,y-.07,y,z0,z1-.3)
def tower(Y):
    X=-4.4;w,d=9.2,8.;x0,x1,y0,y1=X-w,X+w,Y-d,Y+d;H=33
    ax=5.4;ah=8.6  # the road arch, cut from side piers, a lintel and arch blocks
    for y in(y0,):
        stone.box(x0,X-ax,y0,y1,-2,H);stone.box(X+ax,x1,y0,y1,-2,H);stone.box(X-ax,X+ax,y0,y1,12.6,H)
        t=np.linspace(0,np.pi,25)
        for a,b in zip(t[:-1],t[1:]):
            xa,xb=X+ax*np.cos(a),X+ax*np.cos(b);za,zb=ah+(12.2-ah)*np.sin(a)**.75,ah+(12.2-ah)*np.sin(b)**.75;stone.add([[xa,y0,za],[xb,y0,zb],[xb,y0,12.6],[xa,y0,12.6],[xa,y1,za],[xb,y1,zb],[xb,y1,12.6],[xa,y1,12.6]],[[0,1,2,3],[0,4,5,1],[4,7,6,5]])
            for r_,o_ in((.30,.25),(.62,.12)):stone.beam([X+(ax+r_)*np.cos(a),y0-o_/2,ah+(12.2-ah+r_)*np.sin(a)**.75],[X+(ax+r_)*np.cos(b),y0-o_/2,ah+(12.2-ah+r_)*np.sin(b)**.75],.30,o_+.1)
    for z in(13.2,20.2,27.0,H-.5):stone.box(x0-.35,x1+.35,y0-.35,y1+.35,z,z+.5);stone.box(x0-.2,x1+.2,y0-.2,y1+.2,z-.25,z)
    for z0,z1,k in((14.6,18.9,3),(21.4,25.8,3),(28.2,31.6,3)):
        for i in range(k):
            for sgn in(-1,0,1):
                cx=X+sgn*4.7+(i-1)*1.15
                window(cx-.42,cx+.42,z0,z1 if i==1 else z1-.8,y0-.05,rg.random()<.62)
    for z0,z1 in((2.2,5.8),(7.4,11.2)):
        for sg in(-1,1):window(X+sg*7.2-.55,X+sg*7.2+.55,z0,z1,y0-.05,rg.random()<.8)
    for i in range(3):
        for z0,z1 in((14.6,18.9),(21.4,25.8)):window(Y-3.6+i*3.6-.6,Y-3.6+i*3.6+.6,z0,z1,x1+.05,rg.random()<.5,'x',1)
    for i in range(29):  # battlements
        if i%2==0:stone.box(x0+i*(2*w/29),x0+(i+1)*(2*w/29),y0-.35,y0+.15,H,H+1.0)
    for sx_ in(-1,1):
        for sy in(-1,1):
            c=(X+sx_*w,Y+sy*d);stone.prism(c,1.95,-2,H+5.5)
            for z in(7,13.2,20.2,27,H,H+5.2):stone.prism(c,2.25,z,z+.45)
            for k in range(8):
                a=k/8*2*np.pi;p=(c[0]+1.86*np.cos(a),c[1]+1.86*np.sin(a))
                if np.sin(a)<-.5 :
                    for z in(9,15.5,22.5,29.5,H+1.8):drk.box(p[0]-.22,p[0]+.22,p[1]-.06,p[1]+.05,z,z+2.4)
            roof.prism(c,2.1,H+5.6,H+14.,r1=.08);white.prism(c,.10,H+14,H+16.2,6,r1=.03);stone.prism(c,.32,H+13.7,H+14.2)
    rz=H+.4;V=[[x0+1.6,y0+1.,rz],[x1-1.6,y0+1,rz],[x1-1.6,y1-1,rz],[x0+1.6,y1-1,rz],[X-3.2,Y-.6,H+13],[X+3.2,Y-.6,H+13],[X+3.2,Y+.6,H+13],[X-3.2,Y+.6,H+13]];roof.add(V,[[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]])
    for g in(-1,0,1):  # dormers
        cx=X+g*4.2;stone.box(cx-1.1,cx+1.1,y0+.2,y0+3,H+.4,H+4.2);window(cx-.55,cx+.55,H+1.1,H+3.6,y0+.14,True);roof.add([[cx-1.4,y0,H+4.2],[cx+1.4,y0,H+4.2],[cx,y0,H+7.4],[cx-1.4,y0+3.4,H+4.2],[cx+1.4,y0+3.4,H+4.2],[cx,y0+3.4,H+7.4]],[[0,1,2,2],[1,4,5,2],[0,2,5,3]])
tower(140.);tower(204.)
for x in(-10.6,1.8):  # the high walkways
    for z in(28.5,32.2):blue.box(x-1.6,x+1.6,148,196,z,z+.45)
    for y in np.arange(148,196,3.):
        for sx_ in(-1.55,1.55):white.beam([x+sx_,y,28.9],[x+sx_,y+3,32.2],.16,.16);white.beam([x+sx_,y+3,28.9],[x+sx_,y,32.2],.16,.16);blue.box(x+sx_-.1,x+sx_+.1,y-.1,y+.1,28.5,32.4)
# suspension chains on both sides, two chords laced together
def chain(X):
    y=np.linspace(-6,132.5,64);u=(y+6)/138.5;zt=1.6+19.8*u**1.9+1.7*np.sin(np.pi*u)**1.;zb=1.2+19.4*u**2.15
    for i in range(len(y)-1):
        for z,w in((zt,.42),(zb,.42)):blue.beam([X,y[i],z[i]],[X,y[i+1],z[i+1]],.55,w)
        if zt[i]-zb[i]>.35:white.beam([X,y[i],zb[i]],[X,y[i+1],zt[i+1]],.16,.14);white.beam([X,y[i],zt[i]],[X,y[i+1],zb[i+1]],.16,.14);blue.beam([X,y[i],zb[i]],[X,y[i],zt[i]],.18,.18)
    for i in range(2,len(y)-1,2):white.beam([X,y[i],0.9],[X,y[i],zb[i]],.13,.13)
chain(2.75);chain(-11.55)
# parapets: posts, rails, and pierced panels
def par(X,sd):
    for y in np.arange(-6,132,2.4):
        blue.box(X-.13,X+.13,y-.13,y+.13,0,1.28);white.prism((X,y),.10,1.28,1.42,8,r1=.05)
        for k in range(1,8):
            yy=y+.13+k*(2.14/8);white.box(X-.025,X+.025,yy-.025,yy+.025,.22,1.02)
        for k in range(4 if y<45 else 0):
            cy=y+.4+k*.535;a=np.linspace(0,2*np.pi,13)
            for p,q_ in zip(a[:-1],a[1:]):white.beam([X,cy+.2*np.cos(p),.62+.2*np.sin(p)],[X,cy+.2*np.cos(q_),.62+.2*np.sin(q_)],.035,.035)
    blue.box(X-.10,X+.10,-6,132,1.02,1.14);blue.box(X-.08,X+.08,-6,132,.10,.24)
par(1.95,1);par(-10.75,-1)
# lamps on the parapet
def lamp(X,Y_,on=True):
    blue.prism((X,Y_),.16,0,.5,8,r1=.10);blue.prism((X,Y_),.055,.5,3.3,8,r1=.045);blue.prism((X,Y_),.12,3.3,3.42,6,r1=.17);wrm.prism((X,Y_),.13,3.44,3.86,6,r1=.19);blue.prism((X,Y_),.25,3.88,4.12,6,r1=.04);l=light(s,'POINT',(X,Y_,3.65),(X,Y_,0),190,(1,.55,.24),.18)
for y in(7.6,20.6,33.6,46.6,60.,74,88,102,116):lamp(1.78,y);lamp(-10.5,y+4)
# ground: trodden snow on the walk, ruts in the road
def ground(x0,x1,y0,y1,nx,ny,f,mat,name):
    x=np.linspace(x0,x1,nx);y=np.linspace(y0,y1,ny);X_,Y_=np.meshgrid(x,y);Z=f(X_,Y_);i=np.arange(ny-1)[:,None]*nx+np.arange(nx-1)[None];mesh(name,np.stack([X_.ravel(),Y_.ravel(),Z.ravel()],-1),np.stack([i,i+1,i+nx+1,i+nx],-1).reshape(-1,4),mats=[mat])
g=rg.normal(0,1,(60,3))
def lump(X_,Y_,sc,a):
    z=0
    for k in range(14):z=z+np.sin(X_*g[k,0]*sc+Y_*g[k,1]*sc+g[k,2]*5)*a/ (1+.3*k)
    return z
ft=[(rg.normal(-.1,.35),y+rg.uniform(-.15,.15),rg.uniform(-.2,.2)) for y in np.arange(-2,34,.36)]
def walk(X_,Y_):
    z=.055+lump(X_,Y_,2.6,.007)+lump(X_,Y_,9,.0025)+.05*np.exp(-((X_-1.72)/.22)**2)+.06*np.exp(-((X_+1.55)/.2)**2)
    for a,b,r in ft:
        u=(X_-a)*np.cos(r)+(Y_-b)*np.sin(r);v=-(X_-a)*np.sin(r)+(Y_-b)*np.cos(r);z-=.035*np.exp(-((u/.055)**4+(v/.14)**4))
        z+=.008*np.exp(-(((np.hypot(u/.055,v/.14)-1.25)/.22)**2))
    return z
ground(-1.7,1.9,-3,133,220,3600,walk,sn.m,'walk')
def road(X_,Y_):return -.10+.05*(1-np.clip(sum(np.exp(-((X_-c)/.32)**4) for c in(-2.9,-4.7,-7.2,-9.0)),0,1))+lump(X_,Y_,3,.004)
ground(-10.8,-1.72,-3,240,260,1400,road,wet.m,'road');stone.box(-1.85,-1.62,-3,133,-.12,.09)
bpy.ops.mesh.primitive_plane_add(size=3000,location=(0,0,-9));w=M('river');w.set(Base_Color=(.004,.008,.012),Roughness=.08);w.bump(w.noise(.35,5,pos(w)),.35,.4);bpy.context.object.data.materials.append(w.m)
# the far bank: blocks with rows of lit windows, soft in the distance
cityw=[]
for k in range(170):
    x=rg.uniform(-420,460);y=rg.uniform(330,620);wd=rg.uniform(14,34);h=rg.uniform(14,60)*(1.9 if rg.random()<.12 else 1);drk.box(x-wd/2,x+wd/2,y,y+20,-9,h)
    for z in np.arange(-3,h-3,3.6):
        for xx in np.arange(x-wd/2+1.2,x+wd/2-1.5,2.8):
            if rg.random()<.30:winp.box(xx,xx+1.5,y-.2,y-.1,z,z+1.9)
stone.obj('stone',st.m,.03 if not test else 0);blue.obj('blue',bl_.m);white.obj('white',wh.m);roof.obj('roof',sl.m);winp.obj('winp',win);drk.obj('drk',dark.m);wrm.obj('wrm',warm)
# sky at blue hour under snow cloud
t=s.world.node_tree;b=next(x for x in t.nodes if x.type=='BACKGROUND');g_=t.nodes.new('ShaderNodeTexCoord');x_=t.nodes.new('ShaderNodeSeparateXYZ');t.links.new(g_.outputs['Generated'],x_.inputs[0]);r_=t.nodes.new('ShaderNodeValToRGB');t.links.new(x_.outputs[2],r_.inputs[0]);e=r_.color_ramp.elements;e[0].position=.0;e[0].color=(.42,.34,.36,1);e[1].position=.75;e[1].color=(.055,.085,.17,1);q=e.new(.16);q.color=(.20,.24,.36,1);t.links.new(r_.outputs[0],b.inputs[0]);b.inputs[1].default_value=.95
light(s,'AREA',(-4.4,118,1),(-4.4,132,22),5200,(1,.60,.30),9);light(s,'AREA',(-4.4,184,1),(-4.4,196,22),4500,(1,.60,.30),9)
for x in(-13,4):light(s,'SPOT',(x,120,0),(-4.4,133,30),16000,(1,.72,.45),1)
C=cam(s,(0,0,1.32),(-.62,10,2.55),36,5.5,4.);s.render.image_settings.file_format='PNG'
s.render.filepath='/home/claude/fp/'+('test/br.png' if test else 'plates/bridge.png');t0=time.time();bpy.ops.render.render(write_still=True);print('T',round(time.time()-t0));bpy.ops.wm.save_as_mainfile(filepath='/home/claude/fp/data/bridge.blend')
