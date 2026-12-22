import numpy as np,math
def N(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def sm(x):x=np.clip(x,0,1);return x*x*(3-2*x)
rg=np.random.default_rng(4)
class Bag:
    def __init__(s):s.v=[];s.f=[];s.uv=[];s.c=[];s.m=[];s.n=0;s.first=True
    def grid(s,V,U,C,mat):  # V (N,a,b,3) U (a,b,2) C (N,4)
        n,a,b,_=V.shape;s.v.append(V.reshape(-1,3))
        if s.first:
            i=np.arange(a-1)[:,None]*b+np.arange(b-1)[None];q=np.stack([i,i+1,i+b+1,i+b],-1).reshape(-1,4);s.f.append((q[None]+np.arange(n)[:,None,None]*a*b+s.n).reshape(-1,4))
            s.uv.append(np.broadcast_to(U,(n,a,b,2)).reshape(-1,2));s.c.append(np.broadcast_to(C[:,None,None],(n,a,b,4)).reshape(-1,4));s.m.append(np.full(n*len(q),mat))
        s.n+=n*a*b
def feathers(bag,base,d,nrm,L,Wd,col,mat=0,a=9,b=5,bend=.12,camber=.12,asym=.5,tip=.75,twist=0.,seed=0):
    n=len(base);u=np.linspace(0,1,a);w=np.linspace(0,1,b);d=N(d);side=N(np.cross(nrm,d));up=np.cross(d,side)
    L=np.broadcast_to(np.asarray(L,float),(n,));Wd=np.broadcast_to(np.asarray(Wd,float),(n,));bend=np.broadcast_to(np.asarray(bend,float),(n,));asym=np.broadcast_to(np.asarray(asym,float),(n,))
    prof=(np.clip(u*5.5,0,1)**.7*.92+.08)*np.sqrt(np.clip(1-np.clip((u-tip)/(1.0001-tip),0,1)**2.2,0,1));prof=np.maximum(prof,.03)
    x=(w[None]-asym[:,None])*Wd[:,None]                      # across, rachis at 0
    P=base[:,None,None]+d[:,None,None]*(L[:,None,None]*u[None,:,None])[...,None]
    P=P+side[:,None,None]*(x[:,None]*prof[None,:,None])[...,None]
    h=-bend[:,None,None]*L[:,None,None]*(u**2)[None,:,None]-camber*np.abs(x[:,None]*prof[None,:,None])*1.0
    P=P+up[:,None,None]*h[...,None]
    U=np.stack(np.meshgrid(u,w,indexing='ij'),-1);bag.grid(P,U,col,mat)
def rot(v,ax,ang):
    ax=N(np.asarray(ax,float));return v*math.cos(ang)+np.cross(ax,v)*math.sin(ang)+ax*(v@ax)[...,None]*(1-math.cos(ang))
RING=np.array([[-.40,.020,.018,.005],[-.34,.045,.036,.004],[-.25,.073,.062,.0],[-.12,.098,.092,-.004],[.02,.113,.114,-.012],[.14,.106,.112,-.012],[.23,.083,.090,-.002],[.30,.062,.068,.010],[.355,.052,.056,.022],[.40,.047,.050,.031],[.44,.037,.040,.034],[.465,.024,.028,.029]])
def surf(y,th):
    w=np.interp(y,RING[:,0],RING[:,1]);h=np.interp(y,RING[:,0],RING[:,2]);z=np.interp(y,RING[:,0],RING[:,3]);return np.stack([w*np.cos(th),y,z+h*np.sin(th)],-1)
# body feather roots, laid like tiles from the tail forward
B=[]
y=-.36
while y<.462:
    big=np.interp(y,[-.36,0,.2,.30,.40,.46],[.075,.075,.060,.034,.017,.0095]);w=np.interp(y,RING[:,0],RING[:,1]);k=max(8,int(2*math.pi*w/(big*np.interp(y,[.2,.32],[.30,.21]))));o=rg.uniform(0,1)
    for i in range(k):B.append((y+rg.normal(0,big*.05),(i+o)/k*2*math.pi+rg.normal(0,.05),big*rg.uniform(.85,1.15)))
    y+=big*np.interp(y,[.2,.32],[.21,.25])
B=np.array(B);rn=rg.uniform(0,1,(16000,3))
DARK=np.array([.030,.019,.012]);MID=np.array([.075,.046,.026]);WHITE=np.array([.80,.78,.73])
def wing(bag,side,ph,amp,fold0,seed):
    """ph: 0 top of stroke, .5 bottom."""
    c=math.cos(2*math.pi*ph);lag=lambda s:math.cos(2*math.pi*(ph-s));up_=max(0,math.sin(2*math.pi*(ph)))*0+ sm(np.array([(math.sin(2*math.pi*(ph+.02))*-1+.15)/1.0]))[0]
    fold=fold0+.62*up_*amp                                       # the wrist folds while the wing rises
    e1=.10+.62*amp*c;e2=.02+.70*amp*lag(.045)-.10*fold;e3=-.04+.72*amp*lag(.10)-.30*fold*amp
    def dr(sw,el):return np.array([math.cos(sw)*math.cos(el),math.sin(sw)*math.cos(el),math.sin(el)])
    h=dr(-.30-.55*fold,e1);fo=dr(.34+.45*fold,e2);ha=dr(-.10-1.05*fold,e3)
    S=np.array([.078,.150,.040]);El=S+h*.175;Wr=El+fo*.215;T=Wr+ha*.115
    pit=.10+.30*amp*math.sin(2*math.pi*ph)                       # leading edge down on the way down
    def nz(a):n=np.cross(a,np.array([0,-1.,0]));n=N(n);n=n*np.sign(n[2]+1e-6);return N(rot(n,a,-pit*.55))
    nh,nf,nt=nz(h),nz(fo),nz(ha);load=.10+.16*amp*max(0,math.sin(2*math.pi*ph))
    MX=np.array([side,1,1.])
    def F(base,d,nr,L,Wd,col,**k):
        if side<0:
            k['asym']=1-np.asarray(k.get('asym',.5))
        feathers(bag,base*MX,d*MX,nr*MX,L,Wd,col,**k)
    def colr(n,a,b,k=0):t=rn[seed+k:seed+k+n,0:1];return np.concatenate([a*(1-t)+b*t,rn[seed+k:seed+k+n,1:2]],1)
    back=lambda ax,nr:N(np.cross(ax,nr))*np.sign(np.cross(ax,nr)[1])*-1
    bh,bf,bt=back(h,nh),back(fo,nf),back(ha,nt)
    # primaries: a fan from the hand, outermost straight on, tips bent up by the load
    n=10;u=np.linspace(0,1,n);base=Wr+(T-Wr)*u[:,None]*.98;ang=np.interp(u,[0,.45,1],[1.30,.80,.16])*(1-.25*fold)+.12*fold
    d=ha*np.cos(ang)[:,None]+bt*np.sin(ang)[:,None];L=np.interp(u,[0,.3,.65,.85,1],[.30,.375,.455,.445,.40])
    F(base-nt*.004+nt*(u[:,None]*.010),d,np.broadcast_to(nt,(n,3)),L,np.interp(u,[0,1],[.066,.050]),colr(n,DARK*.55,DARK*.9),a=22,b=9,bend=-load*np.interp(u,[0,1],[.4,1.0]),asym=np.interp(u,[0,1],[.42,.30]),tip=.72,camber=.10)
    # secondaries and tertials
    n=15;u=np.linspace(0,1,n);base=El+(Wr-El)*u[:,None];d=N(bf*1.0+fo*np.interp(u,[0,1],[-.12,.30])[:,None]);F(base-nf*.004+nf*(u[:,None]*-.004),d,np.broadcast_to(nf,(n,3)),np.interp(u,[0,1],[.265,.285]),.060,colr(n,DARK*.7,MID*.8,10),a=16,b=7,bend=.10,asym=.42,tip=.80)
    n=8;u=np.linspace(-.1,1,n);base=S+(El-S)*u[:,None];d=N(bh+h*np.interp(u,[0,1],[-.35,.05])[:,None]);F(base-nh*.003,d,np.broadcast_to(nh,(n,3)),np.interp(u,[0,1],[.20,.26]),.066,colr(n,DARK*.8,MID,30),a=14,b=7,bend=.12,tip=.80)
    # coverts, above and below: rows that shorten toward the leading edge
    seg=[(S,El,h,nh,bh),(El,Wr,fo,nf,bf),(Wr,T,ha,nt,bt)];k=60
    for sgn in (1,-1):
        for row,(L0,W0,off,cnt) in enumerate([(.150,.046,.012,(9,13,8)),(.105,.040,.004,(10,15,9)),(.074,.032,-.006,(12,17,10)),(.055,.027,-.015,(13,19,11)),(.042,.023,-.024,(14,21,12)),(.034,.020,-.031,(15,23,13))]):
            for (a_,b_,ax,nr,bk),m,si in zip(seg,cnt,range(3)):
                u=(np.arange(m)+.5+.3*(rn[seed+k:seed+k+m,2]-.5))/m;hgt=np.interp(row,[0,1,2,3,4,5],[.006,.011,.016,.019,.017,.010])
                base=a_+(b_-a_)*u[:,None]-bk*(-off)*1.0+0*nr;base=a_+(b_-a_)*u[:,None]+bk*off+nr*hgt*sgn
                fan=np.interp(u,[0,1],[-.05,.10]) if si<2 else np.interp(u,[0,1],[.15,1.6]);d=N(bk+ax*fan[:,None]-nr*sgn*.10)
                F(base,d,np.broadcast_to(nr*sgn,(m,3)),L0*(.92+.2*rn[seed+k:seed+k+m,1]),W0,colr(m,DARK*(1.0 if sgn>0 else .8),MID*(1.35 if sgn>0 else .9),k),a=7,b=5,bend=.05,tip=.70);k+=m
    # leading edge: small tiles wrapped round the arm
    for (a_,b_,ax,nr,bk),m,rad in zip(seg,(26,34,22),(.021,.017,.012)):
        for q,al in enumerate(np.linspace(-2.2,2.2,9)):
            u=(np.arange(m)+rn[seed+k:seed+k+m,1]*.6)/m;o=-bk*math.cos(al)+nr*math.sin(al);base=a_+(b_-a_)*u[:,None]+bk*(-.030)+o*rad;d=N(ax*.35+bk*(.55+.5*abs(math.sin(al)))+nr*math.sin(al)*.30)
            F(base,np.broadcast_to(d,(m,3)),np.broadcast_to(o,(m,3)),.034,.020,colr(m,DARK*1.1,MID*1.5,k),a=5,b=3,bend=.10,tip=.6);k+=m
def build(ph,amp=1.,fold0=.06,look=(0,0),bob=0.,roll=0.,tailfan=.55,first=True):
    bag=Bag();bag.first=first
    y,th,L=B.T;p=surf(y,th);e=1e-3;ty=N(surf(y+e,th)-surf(y-e,th));tt=N(surf(y,th+e)-surf(y,th-e));nr=N(np.cross(tt,ty))
    c=np.stack([np.zeros_like(y),y,np.interp(y,RING[:,0],RING[:,3])],-1);nr*=np.sign(((p-c)*nr).sum(1))[:,None]
    white=sm((y-.262)/.035+(rn[:len(y),0]-.5)*.7);t=rn[:len(y),1:2];col=(DARK*1.0*(1-t)+MID*1.6*t)*(1-white[:,None])+WHITE*(.88+.12*t)*white[:,None]*(1-.62*np.exp(-((np.abs(p[:,0])-.036)**2/.012**2+(y-.420)**2/.017**2+(p[:,2]-.040)**2/.011**2)))[:,None];col=np.concatenate([col,rn[:len(y),2:3]],1)
    d=N(-ty+nr*.10);hd=sm((y-.27)/.10)[:,None]
    def head(v,isdir=False):
        o=np.array([0,.28,.01]);q=v if isdir else v-o;r=rot(rot(q,[0,0,1],look[0]),[1,0,0],look[1]);return r if isdir else r+o
    p2=p*(1-hd)+head(p)*hd;d2=N(d*(1-hd)+head(d,1)*hd);n2=N(nr*(1-hd)+head(nr,1)*hd)
    lng=y<.24
    jit=(rn[:len(y),0:3]-.5)*np.interp(y,[.2,.34],[.16,.30])[:,None];d2=N(d2+jit)
    for sel,a,b,wr,tp in ((lng,8,6,.52,.55),(~lng,6,4,.36,.45)):feathers(bag,p2[sel],d2[sel],n2[sel],L[sel]*1.15,L[sel]*wr,col[sel],a=a,b=b,bend=.08,tip=tp,camber=.25)
    # an inner body so no gap shows between feathers
    yy=np.linspace(-.39,.462,40);tt_=np.linspace(0,2*math.pi,33);G=surf(yy[:,None]*np.ones(33),np.ones((40,1))*tt_);cen=G.mean(1,keepdims=True);G=cen+(G-cen)*.955;hh=sm((yy-.27)/.10)[:,None,None];G=G*(1-hh)+head(G.reshape(-1,3)).reshape(G.shape)*hh
    U=np.zeros((40,33,2));
    for a_,b_,cc in ((0,31,DARK*.8),(30,40,WHITE*.8)):bag.grid(G[None,a_:b_],U[a_:b_],np.array([[*cc,.5]]),1)
    # beak: a loft that hooks
    s=np.linspace(0,1,16);cy=.452+.068*np.sin(s*1.62);cz=.030+.006*np.sin(s*3)-.052*s**3.0;rw=.0215*(1-s**1.7)+.0008;rh=.0245*(1-s**1.9)+.0012;a_=np.linspace(0,2*math.pi,21)
    K=np.stack([rw[:,None]*np.cos(a_),cy[:,None]-rh[:,None]*np.sin(a_)*(-.55*s[:,None]),cz[:,None]+rh[:,None]*np.sin(a_)*(1-.35*s[:,None])],-1);bag.grid(head(K.reshape(-1,3)).reshape(1,16,21,3),np.zeros((16,21,2)),np.array([[.86,.42,.035,.5]]),2)
    s=np.linspace(0,1,10);cy=.445+.046*s;K=np.stack([(.0175*(1-s**2)+.0006)[:,None]*np.cos(a_),cy[:,None]*np.ones(21),(.0145-.004*s)[:,None]+(.007*(1-s**2)+.0006)[:,None]*np.sin(a_)],-1);bag.grid(head(K.reshape(-1,3)).reshape(1,10,21,3),np.zeros((10,21,2)),np.array([[.74,.34,.03,.5]]),2)
    # eyes, with the heavy brow that makes an eagle look angry
    la=np.linspace(0,math.pi,14);lo=np.linspace(0,2*math.pi,21)
    for sd in(1,-1):
        ax=N(np.array([sd*.86,.50,.04]));t1=N(np.cross(ax,[0,0,1.]));t2=np.cross(t1,ax);o=np.array([sd*.0360,.4180,.0440])
        E_=o+.0102*(np.cos(la)[:,None,None]*ax+np.sin(la)[:,None,None]*(np.cos(lo)[None,:,None]*t1+np.sin(lo)[None,:,None]*t2));uv=np.stack([np.broadcast_to((la/math.pi)[:,None],(14,21)),np.broadcast_to(lo/6.283,(14,21))],-1);bag.grid(head(E_.reshape(-1,3)).reshape(1,14,21,3),uv,np.array([[1,1,1,.5]]),3)
        q=np.linspace(0,1,12);r_=np.linspace(-1,1,6);bx=sd*(.0405-.012*q)+0*q;by=.392+.056*q;bz=.0575-.008*q
        R=np.stack([bx[:,None]+sd*.0050*(1-r_**2)[None]*np.sin(q*math.pi)[:,None]**.5+sd*r_*0.0,by[:,None]+0*r_,bz[:,None]+.0062*r_*np.sin(q*math.pi)[:,None]**.5],-1)
        m=150;qq=rn[3000:3000+m,0];rr=rn[3000:3000+m,1]*2-1;bp=np.stack([sd*(.0400+.0040*np.sin(qq*3.1)-.0120*qq**2),.392+.056*qq,.0555+.0020*np.sin(qq*3.1)-.0100*qq**2+.0028*rr],-1);feathers(bag,head(bp+np.array([sd*.003,0,0])),head(np.tile([sd*.25,-1,.05],(m,1)),1),head(np.tile([sd*.55,0,.85],(m,1))+(rn[3200:3200+m]-.5)*.5,1),.015*(.7+.6*rn[3400:3400+m,0]),.0050,np.concatenate([np.tile(WHITE*.86,(m,1)),rn[3000:3000+m,2:3]],1),a=5,b=3,bend=.15,tip=.6)
    def tube(pts,rad,col,mat,sq=1.):
        pts=np.array(pts,float);t_=np.linspace(0,1,len(pts));q=np.linspace(0,1,22);C_=np.stack([np.interp(q,t_,pts[:,k]) for k in range(3)],1)
        for _ in range(4):C_[1:-1]=(C_[:-2]+2*C_[1:-1]+C_[2:])/4
        T=N(np.gradient(C_,axis=0));A=N(np.cross(T,[0,0,1.]));B_=np.cross(A,T);r_=np.interp(q,np.linspace(0,1,len(rad)),rad)[:,None];aa=np.linspace(0,2*math.pi,13);K=C_[:,None]+A[:,None]*(np.cos(aa)[None]*r_)[...,None]+B_[:,None]*(np.sin(aa)[None]*r_*sq)[...,None]
        bag.grid(head(K.reshape(-1,3)).reshape(1,22,13,3),np.zeros((22,13,2)),np.array([[*col,.5]]),mat)
    for sd in(1,-1):
        tube([[sd*.0205,.455,.0165],[sd*.0190,.466,.0162],[sd*.0168,.476,.0155],[sd*.0140,.485,.0145]],[.0007,.0009,.0008,.0002],(.020,.008,.004),1)   # the line of the bill
        tube([[sd*.0360,.395,.0500],[sd*.0415,.409,.0540],[sd*.0415,.424,.0535],[sd*.0345,.440,.0485],[sd*.0270,.452,.0430]],[.0010,.0048,.0056,.0044,.0010],WHITE*.62,1,.62)   # the brow shelf
        ax=N(np.array([sd*.86,.50,.04]));t1=N(np.cross(ax,[0,0,1.]));t2=np.cross(t1,ax);o=np.array([sd*.0360,.4180,.0440])+ax*.0062;a_=np.linspace(0,2*math.pi,25);b_=np.linspace(0,2*math.pi,9)
        K=o+(t1*np.cos(a_)[:,None]+t2*np.sin(a_)[:,None]*.86)[:,None]*(.0086+.0016*np.cos(b_))[None,:,None]+ax*(.0016*np.sin(b_))[None,:,None];bag.grid(head(K.reshape(-1,3)).reshape(1,25,9,3),np.zeros((25,9,2)),np.array([[.045,.032,.022,.5]]),1)
        no=np.stack([sd*(.0185)+0*a_[:14],.4665+.004*np.cos(np.linspace(0,6.283,14)),.0365+.0022*np.sin(np.linspace(0,6.283,14))],-1);ce=no.mean(0)+np.array([sd*.0016,0,0]);G3=np.stack([no,np.tile(ce,(14,1))],1);bag.grid(head(G3.reshape(-1,3)).reshape(1,14,2,3),np.zeros((14,2,2)),np.array([[.03,.012,.004,.5]]),1)
    # tail
    n=12;u=np.linspace(-1,1,n);an=u*tailfan;base=np.stack([u*.030,np.full(n,-.335),.004-.010*np.abs(u)],-1);d=np.stack([np.sin(an),-np.cos(an),-.06-.03*np.abs(u)],-1)
    feathers(bag,base,d,np.tile([0,0,1.],(n,1)),.285,.062,np.concatenate([np.tile(WHITE*.93,(n,1)),rn[40:40+n,:1]],1),a=16,b=7,bend=.04,tip=.84)
    # tucked feet under the tail coverts
    for sd in(1,-1):wing(bag,sd,ph,amp,fold0,4000 if sd>0 else 4700)
    V=np.concatenate(bag.v);cr,sr=math.cos(roll),math.sin(roll);V=np.stack([V[:,0]*cr+V[:,2]*sr,V[:,1],-V[:,0]*sr+V[:,2]*cr+bob],-1)
    return V,bag
if __name__=='__main__':
    V,b=build(0);print(len(V),sum(len(f) for f in b.f),np.isfinite(V).all())
