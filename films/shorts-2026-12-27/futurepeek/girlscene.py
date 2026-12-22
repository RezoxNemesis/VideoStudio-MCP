from bl import *;import girl as Gx,body as Bd,pickle,sys,time
from girl import REST,HD,IX,W,ORD,G,skin,compact,Shell,SK,RR,CC
rg=np.random.default_rng(3)
def knit(a,sc,st,d,vec):  # cable knit out of two waves
    x=a.n('ShaderNodeSeparateXYZ');a.l(vec,x.inputs[0]);u=a.math('MULTIPLY',x.outputs[0],sc);v=a.math('MULTIPLY',x.outputs[1],sc);k=a.math('ABSOLUTE',a.math('SINE',a.math('MULTIPLY',u,3.14159)));w=a.math('ABSOLUTE',a.math('SINE',a.math('ADD',a.math('MULTIPLY',v,3.14159),a.math('MULTIPLY',k,1.1))));h=a.math('MULTIPLY',a.math('POWER',k,.6),a.math('POWER',w,.5));a.bump(h,st,d);return h
def mats():
    m={}
    a=M('skin');r=a.n('ShaderNodeAttribute',attribute_name='rest').outputs['Vector'];c=a.n('ShaderNodeAttribute',attribute_name='col').outputs[0];n=a.noise(55,5,r,.6);n2=a.noise(420,3,r);n3=a.noise(1500,2,r)
    base=a.mix(1.,c,a.ramp(n,[(.3,(.88,.84,.82)),(.7,(1.08,1.06,1.05))]),'MULTIPLY');fr=a.ramp(a.noise(620,1,r),[(.66,(1,1,1)),(.74,(.80,.68,.60))]);base=a.mix(.35,base,fr,'MULTIPLY')
    a.set(Base_Color=base,Subsurface_Weight=.85,Subsurface_Radius=(1.,.36,.18),Subsurface_Scale=.009,Roughness=a.ramp(n2,[(.3,(.40,.40,.40)),(.7,(.56,.56,.56))]),Specular_IOR_Level=.42);a.bump(a.math('ADD',a.math('MULTIPLY',n2,.6),a.math('MULTIPLY',n3,.4)),.18,.0010);m['skin']=a.m
    a=M('eye');r=a.n('ShaderNodeAttribute',attribute_name='rest').outputs['Vector'];x=a.n('ShaderNodeSeparateXYZ');a.l(r,x.inputs[0]);rr=a.math('SQRT',a.math('ADD',a.math('POWER',x.outputs[0],2.),a.math('POWER',x.outputs[2],2.)));an=a.math('ARCTAN2',x.outputs[2],x.outputs[0]);st=a.n('ShaderNodeCombineXYZ');a.l(a.math('MULTIPLY',an,5.),st.inputs[0]);a.l(a.math('MULTIPLY',rr,.8),st.inputs[1]);sn=a.noise(4,3,st.outputs[0])
    iris=a.ramp(rr,[(.10,(.002,.002,.002)),(.125,(.10,.050,.020)),(.24,(.16,.085,.035)),(.29,(.018,.010,.006)),(.33,(.50,.45,.43))]);iris=a.mix(.6,iris,a.ramp(sn,[(.3,(.5,.5,.5)),(.7,(1.4,1.4,1.4))]),'MULTIPLY');a.set(Base_Color=iris,Roughness=.12,Coat_Weight=1.,Coat_Roughness=.02,Subsurface_Weight=.2,Subsurface_Scale=.003);m['eye']=a.m
    a=M('lash');a.set(Base_Color=(.012,.008,.007),Roughness=.5);tr=a.n('ShaderNodeBsdfTransparent');mx=a.n('ShaderNodeMixShader');uv=a.n('ShaderNodeAttribute',attribute_name='rest').outputs['Vector'];w=a.noise(900,0,uv);a.l(a.ramp(w,[(.46,(0,0,0)),(.52,(1,1,1))]),mx.inputs[0]);a.l(tr.outputs[0],mx.inputs[1]);a.l(a.b.outputs[0],mx.inputs[2]);a.l(mx.outputs[0],a.o.inputs[0]);m['lash']=a.m
    def wool(name,col,hi):
        a=M(name);r=a.n('ShaderNodeAttribute',attribute_name='rest').outputs['Vector'];n=a.noise(700,4,r,.7);n1=a.noise(14,4,r);n4=a.noise(2600,2,r);c=a.mix(n1,col,hi);c=a.mix(.5,c,a.ramp(n,[(.3,(.45,.45,.45)),(.72,(1.5,1.5,1.5))]),'MULTIPLY');a.set(Base_Color=c,Roughness=.92,Sheen_Weight=.55,Sheen_Roughness=.45,Sheen_Tint=(*hi,1),Specular_IOR_Level=.18);a.bump(a.math('ADD',a.math('MULTIPLY',n,.7),a.math('MULTIPLY',n4,.3)),.5,.0022);return a.m
    m['coat']=wool('coat',(.165,.0055,.0075),(.25,.010,.012));m['legs']=wool('legs',(.010,.010,.012),(.020,.020,.023))
    for nm,co in(('scarf',(.70,.66,.60)),('hat',(.72,.69,.64))):
        a=M(nm);uv=a.n('ShaderNodeUVMap',uv_map='uv');h=knit(a,1.55 if nm=='hat' else 1.25,.9,.0045,uv.outputs[0]);c=a.mix(1.,co,a.ramp(h,[(.0,(.38,.36,.34)),(.55,(1,1,1))]),'MULTIPLY');a.set(Base_Color=c,Roughness=.95,Sheen_Weight=.5,Subsurface_Weight=.15,Subsurface_Scale=.01,Specular_IOR_Level=.15);m[nm]=a.m
    a=M('leather');r=a.n('ShaderNodeAttribute',attribute_name='rest').outputs['Vector'];v=a.n('ShaderNodeTexVoronoi');v.inputs['Scale'].default_value=420;a.l(r,v.inputs['Vector']);a.set(Base_Color=(.010,.008,.008),Roughness=.34,Specular_IOR_Level=.5);a.bump(v.outputs[0],.22,.001);m['leather']=a.m
    a=M('hair');a.t.nodes.remove(a.b);h=a.n('ShaderNodeBsdfHairPrincipled');h.parametrization='MELANIN';
    for k,v in(('Melanin',.90),('Melanin Redness',.45),('Roughness',.28),('Radial Roughness',.35),('Random Color',.25),('Random Roughness',.2)):
        if k in h.inputs:h.inputs[k].default_value=v
    a.l(h.outputs[0],a.o.inputs[0]);m['hair']=a.m
    a=M('metal');a.set(Base_Color=(.60,.42,.20),Metallic=1.,Roughness=.25);m['metal']=a.m
    a=M('snowf');a.set(Base_Color=(.86,.88,.92),Roughness=.6,Subsurface_Weight=.5,Subsurface_Scale=.004);m['snowf']=a.m
    return m
def restattr(o,X):
    a=o.data.attributes.new('rest','FLOAT_VECTOR','POINT');a.data.foreach_set('vector',np.asarray(X,np.float32).ravel())
def subs(o,l=1):q=o.modifiers.new('s','SUBSURF');q.levels=0;q.render_levels=l;return o
def ringmesh(a,b,wrap=True):
    i=np.arange(a-1)[:,None];j=np.arange(b if wrap else b-1)[None];q=lambda i,j:i*b+j%b;return np.stack([q(i,j)+0*i,q(i,j+1),q(i+1,j+1),q(i+1,j)],-1).reshape(-1,4)
HT=lambda o,P,X:np.einsum('ij,vj->vi',o[IX['head']],X-HD[IX['head']])+P[IX['head']]
class Girl:
    def __init__(s,only=None):
        s.m=mats();s.parts=[]
        def add(name,X0,F,at,mat,sub=1,uv=None,col=None):
            o=mesh(name,X0,F,uv=uv,col=col,mats=[s.m[mat]]);restattr(o,X0);
            if sub:subs(o,sub)
            s.parts.append((name,o,at));return o
        S=Gx
        # face: colour painted by place
        X=REST[S.hu];LM={k:HD[IX[k]] for k in IX if 'oris' in k};mc=np.mean([v for k,v in LM.items()],0) if LM else np.array([0,-.13,1.47])
        lipw=np.zeros(len(X));lips=[IX[k] for k in IX if 'oris' in k];lipw=W[S.hu][:,lips].sum(1)
        s.mc=mc;base=np.array([.72,.42,.30]);col=np.tile(base,(len(X),1))
        def blob(c,r,cc,a):
            nonlocal col
            d=np.exp(-(((X-np.array(c))/np.array(r))**2).sum(1))*a;col=col*(1-d[:,None])+np.array(cc)*d[:,None]
        ez=HD[IX['eye.L']][2];ey=HD[IX['eye.L']][1];front=X[:,1].min()
        for g in(1,-1):blob((g*.043,ey-.005,ez-.030),(.020,.05,.015),(.74,.27,.21),.50);blob((g*.030,ey-.02,ez-.002),(.017,.05,.009),(.50,.24,.18),.35)
        blob((0,front,ez-.032),(.011,.02,.011),(.74,.33,.25),.28)
        s.nose=(front,ez)
        for g in(1,-1):blob((g*.009,front,ez-.0665),(.013,.03,.0052),(.52,.13,.12),.85)
        blob((0,front,ez-.0665),(.014,.03,.0058),(.52,.13,.12),.8)
        s.col=col;s.hX=X
        o=add('face',X,S.hF,lambda o,P,i:skin(o,P,X,W[S.hu]),'skin',2,col=np.concatenate([col,np.ones((len(X),1))],1))
        for g in 'lr':
            u,F=compact(G[f'helper-{g}-eye']);E=REST[u];c=E.mean(0);rad=np.abs(E-c).max();oE=add('eye'+g,E,F,(lambda E:lambda o,P,i:HT(o,P,E))(E),'eye',2);oE.data.attributes['rest'].data.foreach_set('vector',((E-c)/rad).astype(np.float32).ravel())
            s.LS=getattr(s,'LS',[])
            for q in '12':
                k=np.unique(np.concatenate([f for n_,f in G.items() if n_==f'helper-{g}-eyelashes-{q}']));E2=REST[k];d=np.linalg.norm(E2-c,axis=1);xs=np.linspace(E2[:,0].min(),E2[:,0].max(),12);R0=[];T0=[]
                for a_,b_ in zip(xs[:-1],xs[1:]):
                    m_=(E2[:,0]>=a_-1e-4)&(E2[:,0]<=b_+1e-4)
                    if m_.sum()<2:continue
                    R0.append(E2[m_][np.argmin(d[m_])]);T0.append(E2[m_][np.argmax(d[m_])])
                R0,T0=np.array(R0),np.array(T0);nl=120 if q=='2' else 40;v=np.linspace(0,len(R0)-1.001,nl);iv=v.astype(int);fv_=(v-iv)[:,None];a0=R0[iv]*(1-fv_)+R0[iv+1]*fv_;b0=T0[iv]*(1-fv_)+T0[iv+1]*fv_;b0=a0+(b0-a0)*rg.uniform(.65,1.,(nl,1))*(1. if q=='2' else .6);s.LS.append(np.stack([a0,a0*.45+b0*.55-np.array([0,0,.0012]),b0],1))
        sh=lambda name,q,mat,sub=1:add(name,q.X,q.F,lambda o,P,i:q.at(o,P),mat,sub)
        sh('legs',S.legs,'legs');sh('hands',S.hands,'leather');sh('boots',S.boots,'leather');sh('coat',S.coat,'coat',2)
        FS=ringmesh(RR,CC);k=add('skirt',SK.reshape(-1,3),FS,lambda o,P,i:s.S[i]['skirt'],'coat',1);q=k.modifiers.new('t','SOLIDIFY');q.thickness=.006
        # belt and buckle
        def slab(z0,z1,off,mat,name):
            n=96;zz=np.array([z0,z0+.002,(z0+z1)/2,z1-.002,z1]);oo=np.array([-.004,off,off+.003,off,-.004]);V_=[]
            for z,d in zip(zz,oo):c,r=S.ringat(np.clip((z0+z1)/2,.86,1.35));V_.append(np.stack([c[0]+(r+d)*np.cos(S.tq),c[1]+(r+d)*np.sin(S.tq),np.full(n,z)],1))
            V_=np.concatenate(V_);w=np.repeat(S.hipw*0+np.eye(len(ORD))[IX['spine05']]*.6+np.eye(len(ORD))[IX['spine04']]*.4,len(V_),0);add(name,V_,ringmesh(5,n),lambda o,P,i:skin(o,P,V_,w),mat,1)
        slab(1.012,1.050,.019,'leather','belt')
        # double row of buttons
        c0=[];
        for z in(1.13,1.21,1.29):
            for g in(1,-1):
                f=S.coat.X;j=np.argmin((f[:,0]-g*.052)**2+(f[:,2]-z)**2+(f[:,1]>-.02)*9);c0.append((f[j]+np.array([0,-.002,0]),S.coat.w[j]))
        a=np.linspace(0,2*np.pi,17)[:-1]
        for bi,(p,w) in enumerate(c0):
            V_=np.concatenate([np.stack([p[0]+r*np.cos(a),np.full(16,p[1]-d),p[2]+r*np.sin(a)],1) for r,d in((.0125,-.004),(.0125,.004),(.0105,.0065),(.0085,.0050),(.0005,.0050))]);w=np.repeat(w[None],len(V_),0);add(f'btn{bi}',V_,ringmesh(5,16),(lambda V_,w:lambda o,P,i:skin(o,P,V_,w))(V_,w),'leather',0)
        # scarf: two fat loops of knit and a tail
        nk=HD[IX['neck01']];U,Vv=170,26;tt=np.linspace(0,1,U);ps=np.linspace(0,2*np.pi,Vv,endpoint=False)
        th=tt*2*np.pi*2.0+.5;rx=.094+.010*np.sin(th*1.0+1)+.012*tt;ry=.098+.012*tt;zc=nk[2]+.030-.050*tt+.016*np.sin(th+2.2)-.022*np.cos(th+np.pi/2)*0
        cen=np.stack([rx*np.cos(th),nk[1]-.026+ry*np.sin(th),zc-.028*np.clip(-np.sin(th),0,1)],1);T=np.gradient(cen,axis=0);T/=np.linalg.norm(T,axis=1)[:,None];up=np.array([0,0,1.]);sd=np.cross(T,up);sd/=np.linalg.norm(sd,axis=1)[:,None];uu=np.cross(sd,T)
        rad=1+.05*np.sin(th*3+1)+.07*np.sin(th*7.3);V_=cen[:,None]+(sd[:,None]*(np.cos(ps)*.030)[None,:,None]+uu[:,None]*(np.sin(ps)*.043)[None,:,None])*rad[:,None,None];V_=V_.reshape(-1,3);uv=np.stack(np.meshgrid(tt*150,np.linspace(0,28,Vv,endpoint=False),indexing='ij')[::-1],-1).reshape(-1,2)
        wn=np.zeros((1,len(ORD)));wn[0,IX['spine01']]=.55;wn[0,IX['neck01']]=.45;w=np.repeat(wn,len(V_),0);add('scarf',V_,ringmesh(U,Vv),lambda o,P,i:skin(o,P,V_,w),'scarf',1,uv=uv)
        # beanie on the skull: a dome with a turned-up brim
        hx=REST[S.hu];top=hx[:,2].max();c=np.array([0,-.018,ez+.034]);U,Vv=30,72;ph=np.linspace(0,2*np.pi,Vv,endpoint=False);el=np.linspace(-.06,np.pi/2,U)
        hb=hx[(hx[:,2]>ez+.030)];rx,ry=np.abs(hb[:,0]).max()+.016,(hb[:,1].max()-hb[:,1].min())/2+.017;c=np.array([0,(hb[:,1].max()+hb[:,1].min())/2,ez+.050]);rz=top-c[2]+.026;tilt=.16;root=0;Vd=[]
        for e in el:
            r=max(np.cos(e),.001)**.72;Vd.append(np.stack([rx*r*np.cos(ph),ry*r*np.sin(ph)+.010*np.sin(e)**2+0*ph,np.full(Vv,rz*np.sin(e)**.96 if e>0 else rz*np.sin(e))],1))
        Vd=np.array(Vd).reshape(-1,3);Rt=np.array([[1,0,0],[0,np.cos(tilt),-np.sin(tilt)],[0,np.sin(tilt),np.cos(tilt)]]);Vd=Vd@Rt.T+c;uv=np.stack(np.meshgrid(np.linspace(0,26,U),np.linspace(0,72,Vv,endpoint=False),indexing='ij')[::-1],-1).reshape(-1,2)
        add('hat',Vd,ringmesh(U,Vv),lambda o,P,i:HT(o,P,Vd),'hat',1,uv=uv)
        q=np.linspace(0,2*np.pi,15,endpoint=False);Vb=(np.stack([np.stack([(rx+.001+.0075*np.cos(b))*np.cos(ph),(ry+.001+.0075*np.cos(b))*np.sin(ph),np.full(Vv,.012+.027*np.sin(b))],1) for b in np.append(q,0)])).reshape(-1,3)@Rt.T+c;uv=np.stack(np.meshgrid(np.linspace(0,14,16),np.linspace(0,72,Vv,endpoint=False),indexing='ij')[::-1],-1).reshape(-1,2);add('brim',Vb,ringmesh(16,Vv),lambda o,P,i:HT(o,P,Vb),'hat',1,uv=uv)
        # hair: long strands from under the beanie, over the shoulders and down the back
        K=16;N_=4200;az=rg.uniform(-2.35,2.35,N_)+np.pi/2;s.K=K;s.N=N_;root=np.stack([(rx-.007)*np.cos(az),(ry-.007)*np.sin(az),np.full(N_,-.004)+rg.uniform(-.012,.012,N_)],1)@Rt.T+c
        side=np.sign(root[:,0]);L=rg.uniform(.24,.33,N_)*np.where(np.sin(az)<-.2,.92,1.);u=np.linspace(0,1,K);cl=rg.integers(0,70,N_);cp=rg.uniform(0,6.28,70);ca=rg.uniform(.5,1.,70)
        s.hroot=root;Z=root[:,None,2]-L[:,None]*u;ox=np.cos(az)[:,None];oy=np.sin(az)[:,None];sw=.5+.5*np.tanh((u*L[:,None]-.10)/.05)
        push=.004+.068*sw*np.clip(1-np.abs(oy)*.2,0,1);wv=.010*np.sin(u*9+cp[cl][:,None])*u*ca[cl][:,None];fro=np.where(np.sin(az)<-.05,1,0)[:,None]
        XX=root[:,None,0]+ox*push+wv+rg.normal(0,.0028,(N_,1))*u*3;YY=root[:,None,1]+oy*push*.75+.010*np.cos(u*8+cp[cl][:,None]*2)*u-fro*0.018*sw+rg.normal(0,.0028,(N_,1))*u*3
        s.HR=np.stack([XX,YY,Z],-1);s.hu=u
        cu=bpy.data.hair_curves.new('hair') if hasattr(bpy.data,'hair_curves') else None
        cu.add_curves([K]*N_);cu.attributes.new('radius','FLOAT','POINT');cu.attributes['radius'].data.foreach_set('value',np.tile(np.interp(u,[0,.7,1],[.00016,.00014,.00004]),N_).astype(np.float32));cu.materials.append(s.m['hair']);s.ho=bpy.data.objects.new('hair',cu);bpy.context.scene.collection.objects.link(s.ho);s.hc=cu
        # brows
        nb=150;t=rg.uniform(0,1,nb*2);g=np.repeat([1,-1],nb);bx=g*(.0145+.036*t);bzv=ez+.0175+.0075*np.sin(t*2.2)-.0035*t+rg.normal(0,.0012,nb*2);
        fv=hx;j=[np.argmin((fv[:,0]-a_)**2+(fv[:,2]-b_)**2+(fv[:,1]>-.06)*9) for a_,b_ in zip(bx,bzv)];by=fv[j,1]-.0002;d_=np.stack([g*(.5+.6*t),0*t-.10,.75-1.0*t],1);d_/=np.linalg.norm(d_,axis=1)[:,None];b0=np.stack([bx,by,bzv],1);uu=np.linspace(0,1,4)
        s.BR=b0[:,None]+d_[:,None]*(uu*.0075)[None,:,None];cb=bpy.data.hair_curves.new('brow');cb.add_curves([4]*(nb*2));cb.attributes.new('radius','FLOAT','POINT');cb.attributes['radius'].data.foreach_set('value',np.tile([.00016,.00015,.00010,.00003],nb*2).astype(np.float32));cb.materials.append(s.m['hair']);s.bo=bpy.data.objects.new('brow',cb);bpy.context.scene.collection.objects.link(s.bo);s.bc=cb;LL=np.concatenate(s.LS);cl_=bpy.data.hair_curves.new('lash');cl_.add_curves([3]*len(LL));cl_.attributes.new('radius','FLOAT','POINT');cl_.attributes['radius'].data.foreach_set('value',np.tile([.00020,.00014,.00003],len(LL)).astype(np.float32));lm=M('lashm');lm.set(Base_Color=(.006,.004,.004),Roughness=.5);cl_.materials.append(lm.m);s.lo=bpy.data.objects.new('lash',cl_);bpy.context.scene.collection.objects.link(s.lo);s.LL=LL;s.S=None;s.lag=None
    def pose(s,i):
        f=s.S[i];o,P=f['o'],f['P'];y0=0
        for name,ob,at in s.parts:
            X=at(o,P,i);ob.data.vertices.foreach_set('co',np.asarray(X,np.float32).ravel());ob.data.update()
        # hair swings a little behind the head
        def vel(j):
            j=max(1,min(j,len(s.S)-1));return s.S[j]['P'][IX['head']]-s.S[j-1]['P'][IX['head']]
        ac=sum((vel(i-k)-vel(i-k-3))*w for k,w in((1,.5),(3,.3),(6,.2)));H=HT(o,P,s.HR.reshape(-1,3)).reshape(s.HR.shape);up=s.hu[None,:,None]**1.6;H=H-up*ac*np.array([6,3.,2.])[None,None]*.6;H=H+up*np.array([.010*np.sin(i*.21),.012*np.sin(i*.17+1),0])
        s.hc.attributes['position'].data.foreach_set('vector',H.astype(np.float32).ravel());s.ho.data.update_tag();s.bc.attributes['position'].data.foreach_set('vector',HT(o,P,s.BR.reshape(-1,3)).astype(np.float32).ravel());s.bo.data.update_tag();s.lo.data.attributes['position'].data.foreach_set('vector',HT(o,P,s.LL.reshape(-1,3)).astype(np.float32).ravel());s.lo.data.update_tag()
if __name__=='__main__':
    s=reset(480,854,16,False);s.world.node_tree.nodes['Background'].inputs[0].default_value=(.16,.18,.22,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.8
    g=Girl();g.S=pickle.load(open('data/walk.pkl','rb'));i=60;g.pose(i);y=g.S[i]['P'][0,1]
    light(s,'AREA',(-2.2,y-2.4,2.6),(0,y,1.2),150,(1,.93,.84),1.2);light(s,'AREA',(2.2,y+1.8,2.4),(0,y,1.2),190,(.65,.80,1),1.);light(s,'AREA',(1.8,y-2.5,1.2),(0,y,1.2),25,(1,1,1),2)
    bpy.ops.mesh.primitive_plane_add(size=30);b=M('fl');b.set(Base_Color=(.12,.12,.13),Roughness=.6);bpy.context.object.data.materials.append(b.m)
    hz=1.52;V_=[((.0,y-4.4,1.15),(0,y,.86),26),((3.8,y-1.6,1.1),(0,y,.86),28),((0.12,y-.95,1.56),(0,y,1.49),26),((-.75,y-.60,1.55),(0,y-.03,1.48),26),((-1.6,y+3.6,1.3),(0,y,.9),28)]
    C=cam(s,*V_[0])
    for k,(e,t,f) in enumerate(V_):
        if len(sys.argv)>1 and str(k) not in sys.argv[1]:continue
        look(C,e,t);C.data.angle_y=math.radians(f);s.render.filepath=f'/home/claude/fp/test/g{k}.png';t0=time.time();bpy.ops.render.render(write_still=True);print('T',k,round(time.time()-t0,1))
