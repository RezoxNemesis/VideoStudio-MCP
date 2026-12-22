import numpy as np,json,re,os
from scipy.spatial.transform import Rotation as R,Slerp
D='/home/claude/mh/makehuman/data/'
def load():
    if os.path.exists('data/base.npz'):
        z=np.load('data/base.npz',allow_pickle=True);return z['V'],z['G'].item()
    V=[];G={};g=''
    for l in open(D+'3dobjs/base.obj'):
        if l[:2]=='v ':V.append([float(x) for x in l.split()[1:4]])
        elif l[:2]=='g ':g=l.split()[1]
        elif l[:2]=='f ':
            q=[int(x.split('/')[0])-1 for x in l.split()[1:]];q=q if len(q)==4 else q+[q[-1]];G.setdefault(g,[]).append(q)
    V=np.array(V);G={k:np.array(v) for k,v in G.items() if not k.startswith('joint')};np.savez('data/base.npz',V=V,G=G);return V,G
def tgt(V,f,w):
    p=D+'targets/'+f+'.target'
    a=np.array([[float(x) for x in l.split()] for l in open(p) if l.strip() and l[0]!='#'])
    if a.ndim<2:print('EMPTY',f);return
    V[a[:,0].astype(int)]+=w*a[:,1:4]
V0,G=load();V=V0.copy();md='macrodetails/'
for f,w in((md+'caucasian-female-young',.62),(md+'asian-female-young',.38),(md+'universal-female-young-averagemuscle-averageweight',.55),(md+'universal-female-young-averagemuscle-minweight',.45),(md+'height/female-young-averagemuscle-averageweight-maxheight',.10),(md+'proportions/female-young-averagemuscle-averageweight-idealproportions',.7),
  ('expression/units/caucasian/mouth-corner-puller',.38),('expression/units/caucasian/eye-left-closure',.09),('expression/units/caucasian/eye-right-closure',.09),('expression/units/caucasian/eyebrows-left-inner-up',.10),('expression/units/caucasian/eyebrows-right-inner-up',.10)):tgt(V,f,w)
S_=json.load(open(D+'rigs/default.mhskel'));J={k:V[v].mean(0) for k,v in S_['joints'].items()}
def cv(a):a=np.asarray(a);return np.stack([a[...,0],-a[...,2],a[...,1]],-1)*.1
REST=cv(V);bones=S_['bones'];ORD=[]
def add(b):
    if b in ORD:return
    if bones[b]['parent']:add(bones[b]['parent'])
    ORD.append(b)
for b in bones:add(b)
IX={b:i for i,b in enumerate(ORD)};PA=[IX[bones[b]['parent']] if bones[b]['parent'] else -1 for b in ORD];HD=np.array([cv(J[bones[b]['head']]) for b in ORD]);TL=np.array([cv(J[bones[b]['tail']]) for b in ORD])
W=np.zeros((len(V),len(ORD)),np.float32)
for b,l in json.load(open(D+'rigs/default_weights.mhw'))['weights'].items():
    a=np.array(l);W[a[:,0].astype(int),IX[b]]=a[:,1]
W/=np.maximum(W.sum(1,keepdims=True),1e-6)
FL=REST[np.unique(G['body'])][:,2].min();REST[:,2]-=FL;HD[:,2]-=FL;TL[:,2]-=FL
# ---- captured walk
def bvh(fn):
    N=[];st=[];off=[];par=[];ch=[];L=open(fn).read().split('\n');i=0
    while not L[i].startswith('MOTION'):
        t=L[i].split()
        if t and t[0] in('ROOT','JOINT'):N.append(t[1]);par.append(st[-1] if st else -1);st.append(len(N)-1)
        elif t and t[0]=='End':N.append('end%d'%len(N));par.append(st[-1]);ch.append([]) if 0 else None;st.append(len(N)-1);
        elif t and t[0]=='OFFSET':off.append([float(x) for x in t[1:]])
        elif t and t[0]=='CHANNELS':ch.append((len(N)-1,t[2:]))
        elif t and t[0]=='}':st.pop()
        i+=1
    X=np.array([[float(x) for x in l.split()] for l in L[i+3:] if l.strip()]);n=len(X);loc=[R.identity(n)]*len(N);root=None;c=0
    for j,cs in ch:
        k=len(cs)
        if k==6:root=X[:,c:c+3]
        r=[(q[0],X[:,c+m]) for m,q in enumerate(cs) if 'rotation' in q];loc[j]=R.from_euler(''.join(a for a,_ in r).upper(),np.stack([b for _,b in r],1),degrees=True);c+=k
    gl=[];off=np.array(off)
    for j in range(len(N)):gl.append(loc[j] if par[j]<0 else gl[par[j]]*loc[j])
    return N,par,off,gl,root
N,par,off,gl,root=bvh('data/walk.bvh');NI={n:i for i,n in enumerate(N)}
def cr(d):return np.array([d[0],-d[2],d[1]])
CH={'root':('Hips',None),'spine05':('Hips',None),'spine04':('LowerBack',None),'spine03':('LowerBack',None),'spine02':('Spine',None),'spine01':('Spine1',None),'neck01':('Neck',None),'neck02':('Neck',None),'neck03':('Neck1',None),'head':('Head',None)}
for s,q in(('L','Left'),('R','Right')):
    CH.update({f'clavicle.{s}':(q+'Shoulder','x'),f'shoulder01.{s}':(q+'Shoulder','x'),f'upperarm01.{s}':(q+'Arm',q+'ForeArm'),f'upperarm02.{s}':(q+'Arm',q+'ForeArm'),f'lowerarm01.{s}':(q+'ForeArm',q+'Hand'),f'lowerarm02.{s}':(q+'ForeArm',q+'Hand'),f'wrist.{s}':(q+'ForeArm',q+'Hand'),f'upperleg01.{s}':(q+'UpLeg',q+'Leg'),f'upperleg02.{s}':(q+'UpLeg',q+'Leg'),f'lowerleg01.{s}':(q+'Leg',q+'Foot'),f'lowerleg02.{s}':(q+'Leg',q+'Foot'),f'foot.{s}':(q+'Foot',q+'ToeBase')})
M=np.array([[1,0,0],[0,0,-1],[0,1,0]],float)
def align(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
nF=len(root);GR=np.zeros((nF,len(ORD),3,3));mapped=np.zeros(len(ORD),bool)
# heading: the performer's own direction turned to -y
rt=root[:,[0,2]];hd=rt[-1]-rt[0];ang=np.arctan2(hd[0],hd[1]);RH=np.array([[np.cos(-ang),-np.sin(-ang),0],[np.sin(-ang),np.cos(-ang),0],[0,0,1]])
RH=np.array([[np.cos(ang),np.sin(ang),0],[-np.sin(ang),np.cos(ang),0],[0,0,1]]) if abs((np.array([[np.cos(-ang),-np.sin(-ang),0],[np.sin(-ang),np.cos(-ang),0],[0,0,1]])@cr([hd[0],0,hd[1]]))[0])>1e-6*np.linalg.norm(hd)+1e-3 else RH
for b,(j,c) in CH.items():
    g=np.einsum('ij,njk,kl->nil',M,gl[NI[j]].as_matrix(),M.T);A=np.eye(3)
    if c and c!='x':
        k=IX[b];lst=k
        nm=b.split('.')[0];s='.'+b.split('.')[1];e={'upperarm01':'upperarm02','lowerarm01':'lowerarm02','upperleg01':'upperleg02','lowerleg01':'lowerleg02','wrist':'lowerarm02'}.get(nm,nm);h={'upperarm02':'upperarm01','lowerarm02':'lowerarm01','upperleg02':'upperleg01','lowerleg02':'lowerleg01','wrist':'lowerarm01'}.get(nm,nm)
        A=align(TL[IX[e+s]]-HD[IX[h+s]],cr(off[NI[c]]))
        if nm=='foot':A=align(np.array([(TL[k]-HD[k])[0],(TL[k]-HD[k])[1],0.]),np.array([cr(off[NI[c]])[0],cr(off[NI[c]])[1],0.]))
    GR[:,IX[b]]=np.einsum('ij,njk,kl->nil',RH,g,A);mapped[IX[b]]=True
# one full cycle that closes on itself
q=GR[:,[IX[b] for b in('upperleg01.L','upperleg01.R','lowerleg01.L','lowerleg01.R','upperarm01.L','upperarm01.R')]].reshape(nF,-1)
best=min(((np.linalg.norm(q[a]-q[a+p])+np.linalg.norm(q[a+6]-q[a+6+p]),a,p) for a in range(5,60) for p in range(105,170) if a+p+14<nF));A0,PER=best[1],best[2];BL=14
def cyc():
    out=np.zeros((PER,len(ORD),3,3))
    for b in range(len(ORD)):
        if not mapped[b]:continue
        r=GR[A0:A0+PER,b].copy()
        for i in range(BL):  # the first frames come out of the frames after the end
            w=(i+.5)/BL;w=w*w*(3-2*w);x=R.from_matrix(np.stack([GR[A0+PER+i,b],GR[A0+i,b]]));r[i]=Slerp([0,1],x)([w]).as_matrix()[0]
        out[:,b]=r
    return out
CY=cyc();CURL=1.
def rotsat(ph):
    x=(ph%1)*PER;i=int(x)%PER;f=x-int(x);A,B=CY[i],CY[(i+1)%PER];C=A*(1-f)+B*f;o=np.zeros((len(ORD),3,3));P=np.zeros((len(ORD),3))
    for b in range(len(ORD)):
        if mapped[b]:u,_,v=np.linalg.svd(C[b]);o[b]=u@v
        else:o[b]=o[PA[b]] if PA[b]>=0 else np.eye(3)
    return o
def fk(ph,arm=.10,look=(0,0)):
    o=rotsat(ph)
    def sub(b,Q):
        for i in range(len(ORD)):
            j=i
            while j>=0 and j!=IX[b]:j=PA[j]
            if j==IX[b]:o[i]=Q@o[i]
    for s,g in(('L',1),('R',-1)):sub('upperarm01.'+s,R.from_euler('y',-g*arm).as_matrix())
    for s,g in(('L',1),('R',-1)):  # relaxed fingers: each joint a little more bent than the last
        ax0=HD[IX['finger5-1.'+s]]-HD[IX['finger2-1.'+s]];ax0/=np.linalg.norm(ax0);wr=o[IX['wrist.'+s]]
        for fn in(2,3,4,5):
            for jn,an in((1,.30+.06*fn),(2,.42+.04*fn),(3,.28)):sub(f'finger{fn}-{jn}.{s}',R.from_rotvec(wr@ax0*an*CURL*g).as_matrix())
    yaw,pit=look;Hm=R.from_euler('zx',[yaw,pit]).as_matrix()
    for b,w in(('neck01',.4),('head',.6)):
        k=IX[b];o[k]=o[k]
    hm=R.from_matrix(o[IX['head']]);tgt_=R.from_matrix(Hm);k=IX['head'];h=Slerp([0,1],R.concatenate([hm,tgt_]))([.8]).as_matrix()[0];Q=h@o[k].T;sub('head',Q);n=IX['neck02'];Q2=Slerp([0,1],R.concatenate([R.from_matrix(o[n]),R.from_matrix(h)]))([.45]).as_matrix()[0]@o[n].T;o[n]=Q2@o[n];o[IX['neck03']]=Q2@o[IX['neck03']]
    P=np.zeros((len(ORD),3));P[0]=HD[0]
    for b in range(1,len(ORD)):p=PA[b];P[b]=P[p]+o[p]@(HD[b]-HD[p])
    return o,P
def skin(o,P,X=None,w=None):
    X=REST if X is None else X;w=W if w is None else w;T=P-np.einsum('bij,bj->bi',o,HD);A=np.einsum('vb,bij->vij',w,o);return np.einsum('vij,vj->vi',A,X)+w@T
def sub_faces(g,cond):F=G[g];m=cond(REST[F].mean(1));return F[m]
if __name__=='__main__':
    print('height',REST[np.unique(G['body'])][:,2].max(),'cycle',A0,PER,PER/120,'close',best[0],len(ORD),mapped.sum())
    for k in G:print(k,len(G[k]),REST[np.unique(G[k])].min(0).round(2),REST[np.unique(G[k])].max(0).round(2))
    print({b:HD[IX[b]].round(3).tolist() for b in('root','head','neck01','upperleg01.L','lowerleg01.L','foot.L','upperarm01.L','lowerarm01.L','wrist.L','eye.L','eye.R')})
