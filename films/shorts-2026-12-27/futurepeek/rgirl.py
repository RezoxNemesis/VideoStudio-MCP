import sys,os,time;from girlscene import *;from body import TL
def bonesmesh():
    V=[];F=[];Bn=[];n=0;m=14;an=np.linspace(0,2*np.pi,m,endpoint=False)
    def loft(cs,rs,b):
        nonlocal n
        cs=np.array(cs,float);T=np.gradient(cs,axis=0);T/=np.linalg.norm(T,axis=1)[:,None]+1e-9;up=np.array([.13,.98,.1]);A=np.cross(T,up);A/=np.linalg.norm(A,axis=1)[:,None]+1e-9;B_=np.cross(T,A);rs=np.array(rs);rs=rs if rs.ndim==2 else np.stack([rs,rs],1)
        V.append((cs[:,None]+A[:,None]*(np.cos(an)[None]*rs[:,:1])[...,None]+B_[:,None]*(np.sin(an)[None]*rs[:,1:])[...,None]).reshape(-1,3));F.append(ringmesh(len(cs),m)+n);k=len(cs)*m;n+=k;Bn.extend([IX[b]]*k)
    def long(a,b,r,bn,e=1.9):
        u=np.array([0,.01,.03,.07,.12,.2,.5,.8,.88,.93,.97,.99,1]);k=np.array([.05,.7,1,.9,.6,.42,.36,.42,.6,.9,1,.7,.05]);loft(a+(b-a)*u[:,None],k*r*e/1.9,bn)
    j=lambda b:HD[IX[b]];e=lambda b:TL[IX[b]]
    for s,g in(('L',1),('R',-1)):
        long(j('upperleg01.'+s),j('lowerleg01.'+s)+[0,0,.012],.034,'upperleg02.'+s);long(j('lowerleg01.'+s)-[0,0,.012],j('foot.'+s),.030,'lowerleg02.'+s);long(j('lowerleg01.'+s)+[g*.022,.012,-.03],j('foot.'+s)+[g*.025,.01,0],.014,'lowerleg02.'+s)
        k=(e('foot.'+s)-j('foot.'+s));f0=j('foot.'+s)*[1,1,.5];d=k*[1,1,0];d=d/np.linalg.norm(d);l=np.array([-d[1],d[0],0]);loft([f0-d*.05,f0-d*.04,f0+d*.02,f0+d*.05],[.004,.022,.024,.006],'foot.'+s)
        for q in(-2,-1,0,1,2):long(f0+d*.035+l*q*.008,f0*[1,1,.35]+d*(.145-.008*abs(q))+l*q*.015,.0085,'foot.'+s);long(f0*[1,1,.35]+d*(.148-.008*abs(q))+l*q*.0155,f0*[1,1,.3]+d*(.185-.012*abs(q))+l*q*.016,.006,'foot.'+s)
        long(j('upperarm01.'+s),j('lowerarm01.'+s),.026,'upperarm02.'+s)
        for q in(-1,1):long(j('lowerarm01.'+s)+[0,q*.008,0],j('wrist.'+s)+[0,q*.012,0],.015,'lowerarm02.'+s)
        long(np.array([g*.012,j('spine01')[1]-.05,j('upperarm01.'+s)[2]+.025]),j('upperarm01.'+s)+[0,0,.022],.012,'clavicle.'+s)
        for fn in range(1,6):
            a=j('wrist.'+s)
            for jn in(1,2,3):
                nm=f'finger{fn}-{jn}.{s}';b=j(nm);long(a,b,.0065,'wrist.'+s if jn==1 else f'finger{fn}-{jn-1}.{s}');a=b
            long(a,e(nm),.005,nm)
        p=j('upperleg01.'+s);u=np.linspace(0,1,14)[:,None];loft((1-u)*np.array([g*.02,.05,p[2]+.05])+u*np.array([g*.125,-.03,p[2]+.13])+np.sin(u*np.pi)*[g*.03,.03,.03],np.stack([.004+.045*np.sin(np.linspace(0,np.pi,14))**.6,.010+0*u[:,0]],1),'root');loft((1-u)*np.array([g*.125,-.03,p[2]+.11])+u*np.array([g*.008,-.075,p[2]-.01]),.006+.014*np.sin(np.linspace(0,np.pi,14)),'root')
        for r in range(10):
            z=1.335-r*.030;w=[.055,.082,.100,.112,.120,.124,.124,.118,.108,.095][r];dp=[.07,.09,.105,.115,.12,.12,.118,.11,.09,.07][r];t=np.linspace(np.pi*.5,-np.pi*(.42 if r<7 else .25),18);cy=j('spine02')[1]-.045;b='spine01' if r<5 else 'spine02' if r<8 else 'spine03';loft(np.stack([g*(.010+w*np.cos(t)**1*1.0*(np.abs(np.cos(t))**-.35)),cy+dp*.82*np.sin(t),z-.055*(np.pi/2-t)/np.pi],1),np.full(18,.0058),b)
    z=np.linspace(.90,1.44,22)
    for k,zz in enumerate(z):
        y=np.interp(zz,[.90,1.0,1.15,1.30,1.44],[.045,.030,.045,.040,-.004]);b='root' if zz<.95 else 'spine05' if zz<1.0 else 'spine04' if zz<1.08 else 'spine03' if zz<1.16 else 'spine02' if zz<1.26 else 'spine01' if zz<1.37 else 'neck01';r=np.interp(zz,[.9,1.44],[.024,.015]);loft([[0,y,zz-.010],[0,y,zz-.009],[0,y,zz],[0,y,zz+.009],[0,y,zz+.010]],[.004,r,r*.86,r,.004],b);loft([[0,y+.01,zz],[0,y+.045,zz-.012]],[.006,.004],b)
    loft([[0,-.115,1.30],[0,-.118,1.29],[0,-.125,1.22],[0,-.125,1.155],[0,-.12,1.14]],np.array([[.004,.004],[.024,.007],[.015,.006],[.017,.006],[.003,.003]]),'spine02')
    # skull
    ez=HD[IX['eye.L']];U=np.linspace(0,np.pi,20);sk=[]
    c=np.array([0,-.020,ez[2]+.028]);loft([c+[0,0,.092*np.cos(t)] for t in U],np.stack([.070*np.sin(U)**.8+.001,.090*np.sin(U)**.8+.001],1),'head');loft([[0,-.088,ez[2]-.002],[0,-.094,ez[2]-.012],[0,-.094,ez[2]-.035],[0,-.090,ez[2]-.052],[0,-.085,ez[2]-.054]],np.array([[.040,.020],[.052,.022],[.036,.022],[.026,.018],[.018,.010]]),'head')
    t=np.linspace(-1,1,21);loft(np.stack([.050*np.sign(t)*np.abs(t)**.75,-.092+.078*np.abs(t)**1.7,ez[2]-.086+.050*np.abs(t)**4],1),np.stack([.006+0*t,.013+0*t],1),'jaw' if 'jaw' in IX else 'head')
    nV=sum(len(v) for v in V);
    for g in(1,-1):loft([ez*[g,1,1]+[0,-.010+.002*np.cos(t)*0,.0175*np.cos(t)] for t in U],np.stack([.0185*np.sin(U)+.0005,.0165*np.sin(U)+.0005],1),'head')
    loft([[0,-.112,ez[2]-.018],[0,-.116,ez[2]-.028],[0,-.114,ez[2]-.034]],np.array([[.001,.004],[.0075,.007],[.010,.006]]),'head')
    V=np.concatenate(V);F=np.concatenate(F);return V,F,np.array(Bn),(F.min(1)>=nV).astype(int)
def main(a,b,tag='',W_=1080,spp=8):
    s=reset(W_,W_*16//9,spp,True);s.cycles.max_bounces=4;s.cycles.diffuse_bounces=1
    t=s.world.node_tree;bg=next(x for x in t.nodes if x.type=='BACKGROUND');g_=t.nodes.new('ShaderNodeTexCoord');x_=t.nodes.new('ShaderNodeSeparateXYZ');t.links.new(g_.outputs['Generated'],x_.inputs[0]);r_=t.nodes.new('ShaderNodeValToRGB');t.links.new(x_.outputs[2],r_.inputs[0]);e=r_.color_ramp.elements;e[0].position=.0;e[0].color=(.34,.30,.33,1);e[1].position=.75;e[1].color=(.075,.115,.22,1);q=e.new(.16);q.color=(.20,.24,.36,1);t.links.new(r_.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=1.25
    g=Girl();g.S=pickle.load(open('data/walk.pkl','rb'));sh=4.05-g.S[-1]['P'][0,1]
    for f in g.S:f['P']=f['P']+np.array([-.33,sh,.045]);f['skirt']=f['skirt']+np.array([-.33,sh,.045],np.float32)
    for y in(7.6,20.6):light(s,'POINT',(1.78,y,3.65),(0,0,0),230,(1,.55,.24),.18)
    light(s,'AREA',(-2.0,1.2,2.7),(-.4,5.2,1.45),150,(1,.78,.60),1.3);light(s,'AREA',(2.2,10,3.2),(-.4,5,1.2),150,(1,.62,.34),1.2);light(s,'AREA',(-3.2,8,3.0),(0,4,1.2),70,(.50,.68,1),1.6)
    bpy.ops.mesh.primitive_plane_add(size=60,location=(0,20,.055));fl=bpy.context.object;fl.is_shadow_catcher=True
    V,F,B,mi=bonesmesh();bm=M('bone');q=bm.n('ShaderNodeNewGeometry');n=bm.noise(60,4);bm.set(Base_Color=bm.ramp(n,[(.3,(.62,.56,.46)),(.7,(.84,.80,.72))]),Roughness=.5,Subsurface_Weight=.2,Subsurface_Scale=.01);bk=M('blk');bk.set(Base_Color=(.004,.004,.004),Roughness=1.)
    bo=mesh('bones',V,F,mats=[bm.m,bk.m],mat=mi)
    clay=M('clay');clay.set(Base_Color=(.40,.41,.43),Roughness=.62,Sheen_Weight=.2)
    fu=Gx.full;fo=mesh('body',fu.X,fu.F,mats=[clay.m]);subs(fo,1);hd=mesh('hd',g.hX,Gx.hF,mats=[clay.m]);subs(hd,1);hn=mesh('hn',Gx.hands.X,Gx.hands.F,mats=[clay.m]);subs(hn,1)
    C=cam(s,(0,0,1.32),(-.62,10,2.55),36,5.,4.);hairs=[g.ho,g.bo,g.lo];orig={o.name:o.data.materials[0] for _,o,_ in g.parts}
    for i in range(a,b):
        fn=f'girl/{tag}{i:04d}.png'
        if os.path.exists(fn):continue
        st=0 if i<64 else 1 if i<80 else 2 if i<91 else 3;t0=time.time();g.pose(i);f=g.S[i];o,P=f['o'],f['P']
        bo.data.vertices.foreach_set('co',(np.einsum('vij,vj->vi',o[B],V-HD[B])+P[B]).astype(np.float32).ravel());bo.data.update()
        fo.data.vertices.foreach_set('co',fu.at(o,P).astype(np.float32).ravel());fo.data.update();hd.data.vertices.foreach_set('co',skin(o,P,g.hX,W[Gx.hu]).astype(np.float32).ravel());hd.data.update();hn.data.vertices.foreach_set('co',Gx.hands.at(o,P).astype(np.float32).ravel());hn.data.update()
        bo.hide_render=st!=0
        for x in(fo,hd,hn):x.hide_render=st!=1
        for _,x,_ in g.parts:
            x.hide_render=st<2;x.data.materials[0]=orig[x.name] if st==3 else clay.m
        for x in hairs:x.hide_render=st!=3
        C.data.dof.focus_distance=max(1.,float(P[IX['head']][1])-.1);s.render.filepath=os.path.abspath('girl/tmp.png');bpy.ops.render.render(write_still=True);os.rename('girl/tmp.png',fn);print('F',i,round(time.time()-t0,1),flush=True)
if __name__=='__main__':
    if sys.argv[1]=='t':
        for i in(150,):main(i,i+1,'t',540,8)
    else:main(int(sys.argv[1]),int(sys.argv[2]))
