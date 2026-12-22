from body import *;import ctypes
CL=ctypes.CDLL('./cloth.so');FP=ctypes.POINTER(ctypes.c_float);fp_=lambda a:a.ctypes.data_as(FP)
FPS=30;PERS=PER/120.
def compact(F):
    u,i=np.unique(F.ravel(),return_inverse=True);return u,i.reshape(F.shape)
def lap(X,F,n,k=.5,fix=None):
    E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]);E=E[E[:,0]!=E[:,1]];E=np.unique(np.sort(np.concatenate([E]),1),axis=0);deg=np.bincount(E.ravel(),minlength=len(X))[:,None];Y=X.copy()
    for _ in range(n):
        s=np.zeros_like(Y);np.add.at(s,E[:,0],Y[E[:,1]]);np.add.at(s,E[:,1],Y[E[:,0]]);Z=Y+(s/np.maximum(deg,1)-Y)*k
        if fix is not None:Z[fix]=Y[fix]
        Y=Z
    return Y
def vnorm(X,F):
    n=np.cross(X[F[:,2]]-X[F[:,0]],X[F[:,3]]-X[F[:,1]]);N_=np.zeros_like(X)
    for i in range(4):np.add.at(N_,F[:,i],n)
    return N_/np.maximum(np.linalg.norm(N_,axis=1,keepdims=True),1e-12)
class Shell:  # a garment grown from the body: smoothed, pushed out, moved by the same weights
    def __init__(s,F,off,n=6,fixb=False):
        s.u,s.F=compact(F);X=REST[s.u];nn=vnorm(X,s.F);X=lap(X,s.F,n,.5);X=lap(X+nn*(off if np.isscalar(off) else off(X)[:,None]),s.F,2,.4);s.X=X;w=W[s.u];s.w=lap(w,s.F,4,.5)
    def at(s,o,P):return skin(o,P,s.X,s.w)
ti=G['helper-tights'];cz=REST[ti].mean(1);ax=np.abs(cz[:,0])
hand=HD[IX['wrist.L']];arm=ax>.17
coat=Shell(ti[((cz[:,2]>.80)&(cz[:,2]<1.415)&~arm)|(arm&(ax<abs(hand[0])+.004)&(cz[:,2]>.9))],lambda X:np.where(np.abs(X[:,0])>.17,.017,.024+.010*np.clip((1.1-X[:,2])/.2,0,1)),14)
legs=Shell(ti[(cz[:,2]<.47)&~arm&(cz[:,2]>.02)],.006,1);full=Shell(ti,.004,1)
bo=G['body'];bz=REST[bo].mean(1)
hands=Shell(bo[(np.abs(bz[:,0])>abs(hand[0])-.018)&(bz[:,2]>.7)],.0028,1)
head=bo[(bz[:,2]>1.36)&(np.abs(bz[:,0])<.12)];hu,hF=compact(head)
def bootoff(X):return .013+.004*np.clip((X[:,2]-.1)/.2,0,1)
class Boots:  # a shaft up the calf and a shoe with a rounded toe, a flat sole and a small heel
    def __init__(b):
        Vs=[];Fs=[];Ws=[];n=0;E=np.eye(len(ORD));m=28;an=np.linspace(0,2*np.pi,m,endpoint=False);body=REST[np.unique(G['body'])]
        for sg,sd in((1,'L'),(-1,'R')):
            A=HD[IX['foot.'+sd]];K=HD[IX['lowerleg01.'+sd]];t=TL[IX['foot.'+sd]]-A;t[2]=0;t/=np.linalg.norm(t);l=np.array([-t[1],t[0],0.]);wl,wf=E[IX['lowerleg02.'+sd]],E[IX['foot.'+sd]]
            z=np.concatenate([[.352],np.linspace(.360,.045,16)]);R_=[];w=[]
            for k,zz in enumerate(z):
                c=A+(K-A)*(max(zz,.075)-A[2])/(K[2]-A[2]);q=body[(np.abs(body[:,2]-max(zz,.10))<.02)&(body[:,0]*sg>0)&(np.abs(body[:,0])<.3)];q=q-c;q=q[np.hypot(q[:,0],q[:,1])<.10];rx=np.percentile(np.abs(q@l),92)+.011;ry=np.percentile(np.abs(q@t),92)+.011;c=c+t*(np.median(q@t)*.5)
                if k==0:rx-=.006;ry-=.006
                rx,ry=min(rx,.062),min(ry,.066);R_.append(c+l*(rx*np.cos(an))[:,None]+t*(ry*np.sin(an))[:,None]+np.array([0,0,zz-c[2]]));u=np.clip((zz-.06)/.07,0,1);w.append(np.repeat((wl*u+wf*(1-u))[None],m,0))
            Vs.append(np.concatenate(R_));Ws.append(np.concatenate(w));Fs.append(gridf(len(z),m)+n);n+=len(z)*m
            u=np.concatenate([[0,.004],np.linspace(.02,.97,20),[.99,1.]]);f=-.060+.262*u;cap=np.sqrt(np.clip(1-np.clip((u-.72)/.281,0,1)**2.4,0,1))*np.sqrt(np.clip(1-np.clip((.10-u)/.101,0,1)**2.4,0,1));hw=np.interp(u,[0,.2,.45,.72,1],[.031,.032,.034,.043,.040])*np.maximum(cap,.03);ht=np.interp(u,[0,.15,.32,.5,.75,1],[.085,.100,.105,.078,.050,.040])*np.maximum(cap,.05)**.45;R_=[]
            for a,b_,h in zip(f,hw,ht):
                x=np.sign(np.cos(an))*np.abs(np.cos(an))**.8*b_;y=np.sin(an);zz=np.where(y>0,.018+(h-.018)*np.abs(y)**.85,.018*(1-np.abs(y)**.45));base=np.array([A[0],A[1],0])+t*a;R_.append(base+l*(x+sg*.004*np.clip(a/.1,0,1))[:,None]+np.stack([0*zz,0*zz,zz],1))
            Vs.append(np.concatenate(R_));Ws.append(np.repeat(wf[None],len(u)*m,0));Fs.append(gridf(len(u),m)+n);n+=len(u)*m
        b.X=np.concatenate(Vs);b.w=np.concatenate(Ws);b.F=np.concatenate(Fs)
    def at(b,o,P):return skin(o,P,b.X,b.w)
def gridf(a,b):
    i=np.arange(a-1)[:,None];j=np.arange(b)[None];return np.stack([i*b+j,i*b+(j+1)%b,(i+1)*b+(j+1)%b,(i+1)*b+j],-1).reshape(-1,4)
boots=Boots()
# ---- skirt of the coat: a ring grid from the waist to the calf
RR,CC=36,96;tz=np.linspace(1.045,.405,RR);tq=np.linspace(0,2*np.pi,CC,endpoint=False)
cb=coat.X[np.abs(coat.X[:,0])<.21]
def ringat(z):
    s=cb[np.abs(cb[:,2]-z)<.035];c=np.array([0,(s[:,1].min()+s[:,1].max())/2]);a=np.arctan2(s[:,1]-c[1],s[:,0]);r=np.hypot(s[:,0],s[:,1]-c[1]);o=np.zeros(CC)
    for i,t in enumerate(tq):
        d=np.abs((a-t+np.pi)%(2*np.pi)-np.pi);k=np.exp(-(d/.22)**2);o[i]=np.percentile(r[d<.35],85) if (d<.35).any() else .15
    o=np.real(np.fft.ifft(np.fft.fft(o)*(np.minimum(np.arange(CC),CC-np.arange(CC))<6)));return c,o
rz=[];
for i,z in enumerate(tz):
    c,r=ringat(max(z,.85));fl=np.clip((1.0-z)/.6,0,1);r=r+.010+.016*np.clip((1.03-z)/.10,0,1)+fl*.115*(1+.10*np.cos(tq*9)*fl);c1=c.copy();rz.append(np.stack([c1[0]+r*np.cos(tq),c1[1]+r*np.sin(tq),np.full(CC,z)],1))
SK=np.array(rz)
hipw=np.zeros((1,len(ORD)));hipw[0,IX['root']]=.55;hipw[0,IX['spine05']]=.45
def caps(o,P):
    T=lambda b,x:o[IX[b]]@(x-HD[IX[b]])+P[IX[b]];C_=[]
    for s in 'LR':
        a=HD[IX['upperleg01.'+s]];k=HD[IX['lowerleg01.'+s]];f_=HD[IX['foot.'+s]]
        C_+=[[*T('upperleg01.'+s,a+(k-a)*.05),*T('upperleg02.'+s,k),.102,.076],[*T('lowerleg01.'+s,k),*T('lowerleg02.'+s,k+(f_-k)*.9),.074,.064]]
    r=HD[IX['root']];C_.append([*T('root',r+np.array([-.055,-.03,-.03])),*T('root',r+np.array([.055,-.03,-.03])),.125,.125]);return np.array(C_,np.float32)
def widen():  # cut the coat to clear the legs it hangs over
    global SK
    C_=caps(np.tile(np.eye(3),(len(ORD),1,1)),HD);cy=SK[:,:,1].mean(1);o=SK.copy()
    for i in range(RR):
        d=np.stack([np.cos(tq),np.sin(tq),0*tq],1);c=np.array([0,cy[i],tz[i]]);rr=np.linalg.norm((SK[i]-c)[:,:2],axis=1)
        for _ in range(60):
            p=c+d*rr[:,None];bad=np.zeros(CC,bool)
            for a in C_:
                A,B=a[:3],a[3:6];t=np.clip(((p-A)@(B-A))/((B-A)@(B-A)),0,1);bad|=np.linalg.norm(p-A-t[:,None]*(B-A),axis=1)<(a[6]+(a[7]-a[6])*t+.014)
            if not bad.any():break
            rr[bad]+=.004
        f=np.fft.fft(rr);k=np.minimum(np.arange(CC),CC-np.arange(CC));rr=np.maximum(rr,np.real(np.fft.ifft(f*(k<10))));o[i]=c+d*rr[:,None]
    wv=(o[:,:,:2]-np.stack([0*cy,cy],1)[:,None]);rr=np.maximum.accumulate(np.linalg.norm(wv,axis=2)[3:],axis=0);u=wv[3:]/np.linalg.norm(wv[3:],axis=2,keepdims=True);o[3:,:,:2]=np.stack([0*cy,cy],1)[3:,None]+u*rr[...,None];SK=o
def path(n,ph0=0.):  # the planted boot pulls the body along the ground
    pose=[];Y=np.zeros(n);Zz=np.zeros(n);prev=None
    for i in range(n):
        o,P=fk(ph0+i/FPS/PERS,look=LOOK(i));b=boots.at(o,P);L_=b[boots.X[:,0]>0];R_=b[boots.X[:,0]<0];lo=[L_[:,2].min(),R_[:,2].min()]
        k=0 if lo[0]<lo[1] else 1;q=(L_,R_)[k];w=np.exp(-(q[:,2]-lo[k])/.006);pt=[(np.exp(-(x[:,2]-x[:,2].min())/.006)[:,None]*x).sum(0)/np.exp(-(x[:,2]-x[:,2].min())/.006).sum() for x in(L_,R_)]
        if prev is not None:
            # speed of the standing boot, by the same points of leather
            p0=prev[k];pw=np.exp(-(p0[:,2]-p0[:,2].min())/.010);dy=((q[:,1]-p0[:,1])*pw).sum()/pw.sum();Y[i]=Y[i-1]-dy
        Zz[i]=min(lo);prev=(L_,R_);pose.append((o,P))
    v=np.diff(Y,prepend=Y[0]-(Y[1]-Y[0]));k=np.array([1,2,3,2,1.]);k/=k.sum();v=np.convolve(np.pad(v,2,'edge'),k,'valid');Y2=np.cumsum(v)-v[0];return pose,Y2+(Y-Y2).mean()*0,Zz
LOOK=lambda i:(0.05*np.sin(i*.03),.03)
def simulate(n,pre=45,ph0=.1):
    global LOOK
    widen()
    pose,Y,Zz=path(n+pre,ph0);X=None;out=[];Tq0=None;ex=[]
    for i,(o,P) in enumerate(pose):
        sh=np.array([0,Y[i],-Zz[i]]);P=P+sh;top=skin(o,P,SK[:2].reshape(-1,3),np.repeat(hipw,2*CC,0)).astype(np.float32);cp=caps(o,P)
        if i<30:  # the legs start straight inside the coat and ease into the stride, so nothing begins on the wrong side of the cloth
            Q=o[IX['root']];cr_=caps(np.tile(Q,(len(ORD),1,1)),(HD-HD[0])@Q.T+P[0]);u=i/30;u=u*u*(3-2*u);cp=(cr_*(1-u)+cp*u).astype(np.float32)
        if X is None:
            X=skin(o,P,SK.reshape(-1,3),np.repeat(hipw,RR*CC,0)).astype(np.float32);X=np.ascontiguousarray(X);Xp=X.copy();t0,c0=top,cp;rest=np.ascontiguousarray(SK.reshape(-1,3).astype(np.float32))
        CL.step(RR,CC,fp_(rest),fp_(X),fp_(Xp),fp_(t0),fp_(top),fp_(c0),fp_(cp),len(cp),8,ctypes.c_float(1/FPS),ctypes.c_float(1.1),ctypes.c_float(.9),ctypes.c_float(.55),ctypes.c_float(1.1),i);t0,c0=top,cp
        if i>=pre:out.append(dict(o=o,P=P,skirt=X.copy()))
    y0=out[0]['P'][0,1]
    return out
if __name__!='__main__':widen()
if __name__=='__main__':
    import time;t=time.time();S=simulate(160);print('sim',round(time.time()-t,1),'speed m/s',(S[-1]['P'][0,1]-S[0]['P'][0,1])/159*30)
    # does a planted boot slide?
    sl=[]
    for a,b in zip(S[:-1],S[1:]):
        A,B=boots.at(a['o'],a['P']),boots.at(b['o'],b['P'])
        for sd in(boots.X[:,0]>0,boots.X[:,0]<0):
            q=A[sd][:,2]<.004;q&=B[sd][:,2]<.004
            if q.sum()>3:sl.append(np.linalg.norm((B[sd]-A[sd])[q][:,:2],axis=1).mean()*1000)
    print('slide mm/frame: median %.1f 95%% %.1f'%(np.median(sl),np.percentile(sl,95)));import pickle;pickle.dump(S,open('data/walk.pkl','wb'));k=S[60]['skirt'];print(k.min(0),k.max(0),np.isfinite(k).all())
