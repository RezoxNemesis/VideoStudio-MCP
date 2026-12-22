import sys,json,math,os,time,subprocess,numpy as np,cv2
from typ import *;import eng
from birdcam import SH as BC;import eagle,grade
T=json.load(open('timing.json'));S=T['starts'];D=T['total'];FPS=30;W_={k:[x[1] for x in v] for k,v in T['words'].items()}
RED=(.90,.05,.07);WHITE=(1,1,1);GREY=(.72,.74,.78)
c_={}
def cached(k,f):
    if k not in c_:c_[k]=f()
    return c_[k]
def plate(k):
    def f():
        fn=f'plates/g{k}.npy'
        if not os.path.exists(fn):np.save(fn,(np.clip(grade.valley(k),0,1)*65535).astype(np.uint16))
        return np.load(fn).astype(np.float32)/65535
    return cached('pl'+k,f)
def crop(im,W,H,cx,cy,z,blur=0):  # cx,cy: centre 0..1, z: zoom over cover
    h,w=im.shape[:2];s=max(W/w,H/h)*z;M=np.array([[s,0,W/2-cx*w*s],[0,s,H/2-cy*h*s]],np.float32);tx=np.clip(M[0,2],W-w*s,0);ty=np.clip(M[1,2],H-h*s,0);M[0,2],M[1,2]=tx,ty
    o=cv2.warpAffine(im,M,(W,H),flags=cv2.INTER_CUBIC if s>1 else cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE)
    if blur>.4:
        d=max(1,int(blur/3));q=cv2.resize(o,(W//d,H//d),interpolation=cv2.INTER_AREA) if d>1 else o;q=cv2.GaussianBlur(q,(0,0),blur/d);o=cv2.resize(q,(W,H),interpolation=cv2.INTER_CUBIC) if d>1 else q
    return o
def layer(bg,fn,W,H,gain=1.,sharp=.55,tone=None):
    g=cv2.imread(fn,-1)
    if g is None:raise SystemExit('missing '+fn)
    g=g[...,[2,1,0,3]].astype(np.float32)/255;a=g[...,3:];p=g[...,:3]*a;kk=g.shape[1]/1080;f=cv2.GaussianBlur(((a[...,0]>.03)&(a[...,0]<.97)).astype(np.float32),(0,0),5*kk);w_=np.clip((f-.20)/.25,0,1)
    if w_.max()>0:w_=cv2.GaussianBlur(cv2.dilate(w_,np.ones((5,5))),(0,0),3*kk)[...,None];q=cv2.GaussianBlur(np.concatenate([p,a],2),(0,0),5.5*kk);p=p*(1-w_)+q[...,:3]*w_;a=a*(1-w_)+q[...,3:]*w_
    p=cv2.resize(p,(W,H),interpolation=cv2.INTER_LANCZOS4 if W>g.shape[1] else cv2.INTER_AREA);a=np.clip(cv2.resize(a,(W,H),interpolation=cv2.INTER_CUBIC if W>g.shape[1] else cv2.INTER_AREA),0,1)[...,None]
    if W>g.shape[1]:p=p+sharp*(p-cv2.GaussianBlur(p,(0,0),1.5))
    return bg*(1-a)+np.clip(p,0,1)*gain,a[...,0]
def grain(im,n,k=.010):
    H,W=im.shape[:2];g=np.random.default_rng(n).normal(0,1,(H//2,W//2)).astype(np.float32);return im+cv2.resize(g,(W,H))[...,None]*k
def u8(x):return (np.clip(np.nan_to_num(x),0,1)*255+.5).astype(np.uint8)
def film(im,n,vig=.30,bloom=.10):
    H,W=im.shape[:2];s=cv2.resize(np.maximum(im-.72,0),(W//4,H//4),interpolation=cv2.INTER_AREA);im=im+cv2.resize(cv2.GaussianBlur(s,(0,0),W/90),(W,H))*bloom*6
    y,x=np.mgrid[-1:1:H*1j,-1:1:W*1j].astype(np.float32);return grain(im*(1-vig*np.clip(x*x*.55+y*y*.75-.25,0,1))[...,None],n)
def bird(k,i,W,H,n):
    f,N_=BC[k];p=f(i,N_);e=np.array(p['e']);ta=np.array(p['t']);d=ta-e;az=math.atan2(d[0],d[1]);el=math.atan2(d[2],math.hypot(d[0],d[1]));L=np.linalg.norm(d)
    if k=='B1':cx=.50+.16*(az-(-2.5))*0+.05*i/105;cy=.40-.02*i/105;z=1.75-.45*min(1,i/70);bl=26*(.75/L)+2.5
    elif k=='B2':cx=.5-.26*math.sin((az+2.2)*.8)+.0;cy=.42-el*.30;z=1.42;bl=5.5
    else:cx=.52+.05*i/57;cy=.55;z=1.12;bl=3.5*(1-i/70)
    bg=crop(plate('B' if k=='B2' else 'A'),W,H,cx,cy,z,bl*W/1440);im,a=layer(bg,f'bird/{k}_{i:04d}.png',W,H,1.06);return film(im,n),p
def bproj(p,V,W,H):
    e=np.array(p['e']);f=np.array(p['t'])-e;f/=np.linalg.norm(f);r=np.cross(f,[0,0,1.]);r/=np.linalg.norm(r);u=np.cross(r,f);d=V-e;z=d@f;h=math.tan(math.radians(p['f'])/2);return np.stack([(d@r)/z/h*H/2+W/2,H/2-(d@u)/z/h*H/2],-1),z
def wires(p,W,H,frac=1.):  # every feather as the outline it is stored as
    V,b=eagle.build(first=True,**p['pose']);P,z=bproj(p,V,W,H);n=0;fine=skia.Path();bold=skia.Path();tot=0
    for v,uv in zip(b.v,b.uv):
        L=len(v);u=uv.reshape(-1,2);e=np.where((np.abs(u[:,0]-u[0,0])<1e-9)&(np.arange(L)>0)&(u[:,1]<=u[0,1]+1e-9))[0];g=L if len(e)==0 else e[0]
        rows=np.unique(u[:min(g,L),0].round(6));a=len(rows);w=g//max(a,1)
        if a<3 or w<3 or g*(L//g)!=L or g>500:n+=L;continue
        Q=P[n:n+L].reshape(-1,a,w,2);big=a>=14;path=bold if big else fine;step=1;keep=np.arange(0,len(Q));keep=keep[(eagle.rn[keep%16000,0]<frac)|big]
        for q in Q[keep]:
            o=np.concatenate([q[:,0],q[::-1,-1]]);path.addPoly([skia.Point(float(x),float(y)) for x,y in o],True)
            if big:path.addPoly([skia.Point(float(x),float(y)) for x,y in q[:,w//2]],False)
        n+=L;tot+=len(Q)
    return fine,bold,tot
def rect(o,x0,y0,x1,y1,col,a=1,r=0):o.c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeLTRB(x0*o.k,y0*o.k,x1*o.k,y1*o.k),r*o.k,r*o.k),skia.Paint(AntiAlias=True,Color4f=skia.Color4f(*col,a)))
def glass(im,x0,y0,x1,y1,r,k,tint=.20,al=1.):  # a pane that really blurs what is behind it
    if al<=0:return im
    H,W=im.shape[:2];X0,Y0,X1,Y1=[int(round(v*k)) for v in(x0,y0,x1,y1)];X0c,Y0c,X1c,Y1c=max(0,X0),max(0,Y0),min(W,X1),min(H,Y1)
    if X1c<=X0c or Y1c<=Y0c:return im
    w,h=X1-X0,Y1-Y0;yy,xx=np.mgrid[Y0c-Y0:Y1c-Y0,X0c-X0:X1c-X0].astype(np.float32);R=r*k;qx=np.abs(xx-w/2)-w/2+R;qy=np.abs(yy-h/2)-h/2+R;d=np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-R;m=np.clip(.5-d,0,1)[...,None]*al
    f=im.astype(np.float32)/255;q=cv2.resize(f,(W//8,H//8),interpolation=cv2.INTER_AREA);q=cv2.GaussianBlur(q,(0,0),W/8/40);q=cv2.resize(q,(W,H),interpolation=cv2.INTER_CUBIC);ins=np.exp(-np.abs(d)/(16*k));sh=(ins*7*k).astype(np.float32)
    mx=np.clip(np.arange(X0c,X1c)[None].repeat(Y1c-Y0c,0)+np.sign(xx-w/2)*sh*3,0,W-1).astype(np.float32);my=np.clip(np.arange(Y0c,Y1c)[:,None].repeat(X1c-X0c,1)+np.sign(yy-h/2)*sh*3,0,H-1).astype(np.float32);b=cv2.remap(q,mx,my,cv2.INTER_LINEAR)
    edge=np.exp(-(d/(1.6*k))**2)*(.35+.65*np.clip(1-(xx/w*.4+yy/h),0,1));b=b*(1-tint)*.80+np.array([.05,.055,.065])*tint*1.+.05*(1-yy/h)[...,None]+edge[...,None]*.55
    s=im[Y0c:Y1c,X0c:X1c].astype(np.float32)/255;o=im.copy();o[Y0c:Y1c,X0c:X1c]=u8(s*(1-m)+b*m);return o
def snow(im,t,W,H,al=None,seed=0,n=1500,front=True,D=None):
    g=np.random.default_rng(seed);z=1.5+15*g.uniform(0,1,n)**.8;x0=g.uniform(-1,1,n);y0=g.uniform(0,1,n);sp=g.uniform(.75,1.25,n);hf=math.tan(math.radians(18));hh=z*hf;ww=hh*W/H*1.25
    y=((y0+t*sp*.95/(2*hh))%1)*2-1;x=((x0+t*(.42+.2*sp)/ww+.10*np.sin(t*1.3+y0*20)/z)+1)%2-1;px=(x*1.25+1)/2*W;py=(y*1.03+1)/2*H;r=np.maximum(.0036*g.uniform(.6,1.5,n)/hh*H/2,.7*W/1440);foc=np.abs(1/z-1/5.)*W*.017;R=np.sqrt(r*r+foc*foc);a=np.clip((r/R)**2,0,1)*.95
    m=(z<D) if front else (z>=D);tot=np.zeros((H,W),np.float32)
    for big in(False,True):  # sharp flakes, then the soft ones close to the lens
        l=np.zeros((H,W),np.float32);q=m&((R>5.5*W/1440)==big)
        for X,Y,rr,aa in zip(px[q],py[q],R[q],a[q]):
            aa=float(aa)*(.55 if big else 1);
            if aa<.012:continue
            v=float(min(1,l[min(H-1,max(0,int(Y))),min(W-1,max(0,int(X)))]+aa));cv2.circle(l,(int(X*64),int(Y*64)),int(max(rr*(1. if big else 1.15),.8)*64),v,-1,cv2.LINE_AA,6)
        tot+=cv2.GaussianBlur(l,(0,0),(6. if big else 1.15)*W/1440+.12)
    lay=np.clip(tot,0,1)[...,None]
    if al is not None and not front:lay=lay*(1-al[...,None])
    return im*(1-lay)+np.array([.90,.93,1.])*lay
CODE=[l.rstrip()[:62] for l in open('eagle.py') if l.strip() and not l.startswith('import')]
G0=S[3]+1.5
def girl(i,W,H,n,t):
    b=cached('br',lambda:cv2.imread('plates/bridge.png' if os.path.exists('plates/bridge.png') else 'test/br.png')[...,::-1].astype(np.float32)/255);u=i/160;bg=crop(b,W,H,.5,.5,1.0)
    full=i>=91;k=sm((i-91)/5) if full else 0
    if not full:
        l=bg.mean(2,keepdims=True);bg=l*np.array([.9,.95,1.05])*.20
    else:
        bg=bg*(.2+.95*k);bg=bg+np.array([.018,.024,.036])*k*(1-bg)
    if i>=44:
        dist=11.3-1.38*i/30+0
        if full:bg=snow(bg,t,W,H,None,1,1700,False,dist)
        im,a=layer(bg,f'girl/{i:04d}.png',W,H,1.14 if full else 1.28)
        if full:im=snow(im,t,W,H,None,1,1700,True,dist)
    else:im=bg
    z=1.0+.05*sm(u);M=np.array([[z,0,W/2*(1-z)],[0,z,H*.62*(1-z)]],np.float32);im=cv2.warpAffine(im.astype(np.float32),M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    if full:im=im*np.array([1.03,1.,.99]);im=np.clip(im,0,1.4);im=im*.92+.08*im**2*1.2
    return film(im,n,.28,.13 if full else .06)
def joints(i):
    import pickle,body as Bd
    if 'wk' not in c_:
        import pickle;c_['wk']=pickle.load(open('data/walk.pkl','rb'));c_['bd']=Bd
    f=c_['wk'][i];sh=4.05-c_['wk'][-1]['P'][0,1];B=['root','spine03','spine01','neck01','head']+[f'{b}.{s}' for s in 'LR' for b in('upperleg01','lowerleg01','foot','upperarm01','lowerarm01','wrist')];P=np.array([f['P'][Bd.IX[b]] for b in B])+np.array([-.33,sh,.045]);return P,[(0,1),(1,2),(2,3),(3,4),(0,5),(5,6),(6,7),(2,8),(8,9),(9,10),(0,11),(11,12),(12,13),(2,14),(14,15),(15,16)]
def frame(n,W=1440,H=2560):
    t=n/FPS;i=max(j for j in range(8) if S[j]<=t+1e-6);u=t-S[i];L=(S[i+1] if i<7 else D)-S[i];k=W/1440;w=W_[str(i+1)];end=seg(u,L-.22,L);wm='w'
    if i==0:
        im,p=bird('B1',min(104,int(round(u*30))),W,H,n);o=Ov(u8(im));o.scrim(.55)
        o.rise('Nobody filmed',720,1900,176,1,end,font='InterDisplay-Black',track=-.03);o.rise('this bird.',720,2085,176,1,end,font='InterDisplay-Black',track=-.03)
    elif i==1:
        j=min(185,int(round(u*30)));im,p=bird('B2',j,W,H,n);img=u8(im);x0=sm(seg(u,w[4]-.2,w[4]+1.1));cut=W*(1-x0);x1=sm(seg(u,L-1.45,L-.55));cut2=W*(1-x1)
        ov=Ov(img)
        if x0>0 and x1<1:
            ov.c.save();ov.c.clipRect(skia.Rect.MakeLTRB(cut,0,cut2,H));ov.c.drawRect(skia.Rect.MakeWH(W,H),skia.Paint(Color4f=skia.Color4f(.012,.013,.016,1)))
            for q,l in enumerate(CODE):  # the file that draws it, scrolling behind it
                y=2560+220-(u-1.0)*230-(-q)*0-(len(CODE)*0)+q*46-1900
                if -40<y<2600:ov.text(l,70,y,27,'Inter-Regular',a=.17,align='l',shadow=0)
            f,b,tot=wires(p,W,H,.55);ov.c.drawPath(f,skia.Paint(AntiAlias=True,Style=skia.Paint.kStroke_Style,StrokeWidth=1.0*k,Color4f=skia.Color4f(.86,.90,1,.34)));ov.c.drawPath(b,skia.Paint(AntiAlias=True,Style=skia.Paint.kStroke_Style,StrokeWidth=1.7*k,Color4f=skia.Color4f(1,1,1,.85)))
            ov.c.restore()
            if 0<x1<1:ov.c.drawRect(skia.Rect.MakeLTRB(cut2-3*k,0,cut2+3*k,H),skia.Paint(Color4f=skia.Color4f(*RED,1)))
            if x0<1:ov.c.drawRect(skia.Rect.MakeLTRB(cut-3*k,0,cut+3*k,H),skia.Paint(Color4f=skia.Color4f(*RED,1)))
        o=ov;o.scrim(.55);sw=seg(u,w[5]-.25,w[5])
        o.rise("It's code.",720,1990,230,seg(u,w[0],w[0]+.45),sw,font='InterDisplay-Black',track=-.035)
        o.rise('Claude Opus 5.6',720,1950,158,seg(u,w[7],w[7]+.45),end,font='InterDisplay-Black',track=-.03);o.rise('Released December 21, 2026',720,2050,64,seg(u,w[10],w[10]+.45),end,font='InterDisplay-Medium',col=GREY)
    elif i==2:
        a=w[6]-.12;c=w[10]-.12
        if u<c:
            o=Ov(np.full((H,W,3),246,np.uint8));o.c.drawRect(skia.Rect.MakeWH(W,H),skia.Paint(Color4f=skia.Color4f(.965,.965,.96,1)));wm='b';K=(.03,.03,.035);z=.02*u
            for r_,(l,y,t0) in enumerate((('NOT AN',700,.0),('IMAGE',960,.16),('MODEL',1220,.30),('NOT A',1560,a),('VIDEO',1820,a+.14),('MODEL',2080,a+.28))):
                o.rise(l,96,y,292,seg(u,t0,t0+.4),0,font='InterDisplay-Black',track=-.045,col=K,align='l',shadow=0)
            for y0,t0 in((930,w[3]+.12),(1790,w[8]+.12)):
                q=out(seg(u,t0,t0+.28),3)
                if q>0:o.c.save();o.c.translate(80*k,(y0+30)*k);o.c.rotate(-7);o.c.drawRect(skia.Rect.MakeXYWH(0,-26*k,1230*q*k,52*k),skia.Paint(AntiAlias=True,Color4f=skia.Color4f(*RED,1)));o.c.restore()
            q=out(seg(u,c-.22,c),2);
            if q>0:o.c.drawRect(skia.Rect.MakeLTRB(0,H*(1-q),W,H),skia.Paint(Color4f=skia.Color4f(*RED,1)))
        else:
            v=u-c;o=Ov(np.zeros((H,W,3),np.uint8));o.c.drawRect(skia.Rect.MakeWH(W,H),skia.Paint(Color4f=skia.Color4f(*RED,1)));dr=w[14]-.1-c
            o.rise('It writes',96,520,250,seg(v,-.05,.35),0,font='InterDisplay-Black',track=-.04,align='l',shadow=0);o.rise('software.',96,760,250,seg(v,.08,.5),0,font='InterDisplay-Black',track=-.04,align='l',shadow=0)
            x0,y0,x1,y1=80,900,1360,2160;rect(o,x0,y0,x1,y1,(.035,.012,.016),1,44)
            for q,cc in enumerate(((1,.35,.33),(1,.75,.3),(.4,.85,.45))):o.c.drawCircle((x0+56+q*44)*k,(y0+52)*k,12*k,skia.Paint(AntiAlias=True,Color4f=skia.Color4f(*cc,.9)))
            o.text('eagle.py',720,y0+64,34,'Inter-Medium',a=.6,shadow=0);ch=int(v*620);o.c.save();o.c.clipRect(skia.Rect.MakeLTRB(x0*k,(y0+96)*k,x1*k,(y1-10)*k));lines=CODE[28:];tot=0;ln=0
            for q,l in enumerate(lines):
                if tot>=ch:break
                tot+=len(l);ln=q
            sc=max(0,ln-23)*48
            tot=0;fade=1-.80*sm(seg(v,dr-.15,dr+.2))
            for q,l in enumerate(lines[:ln+1]):
                y=y0+150+q*48-sc;s_=l[:max(0,ch-tot)];tot+=len(l)
                if y>y0+60:o.text(s_,x0+48,y,31,'Inter-Regular',a=.92*fade,align='l',shadow=0,col=(1,.86,.84) if 'def ' in l else (1,1,1))
            o.c.restore()
            if v>dr:
                p=BC['B2'][0](52+int((v-dr)*24),186);p=dict(p);q=sm(seg(v,dr,dr+.75));f,b,_=wires(p,W,H,.5);o.c.save();o.c.clipRect(skia.Rect.MakeLTRB(x0*k,(y0+96)*k,x1*k,y1*k));o.c.translate(W/2,H/2+250*k);o.c.scale(.70,.70);o.c.translate(-W/2,-H/2)
                for path,wd,al in((f,1.1,.45),(b,2.,1.)):
                    pt=skia.Paint(AntiAlias=True,Style=skia.Paint.kStroke_Style,StrokeWidth=wd*k,Color4f=skia.Color4f(1,1,1,al));
                    if q<1:pt.setPathEffect(skia.TrimPathEffect.Make(0,max(.001,q),skia.TrimPathEffect.Mode.kNormal))
                    o.c.drawPath(path,pt)
                o.c.restore()
    elif i==3:
        g=u-1.5
        if g<0:
            im,p=bird('B3',min(56,int(round(u*30))),W,H,n);o=Ov(u8(im));o.scrim(.5);o.rise('The easy part.',720,1990,170,seg(u,w[3],w[3]+.4),seg(u,1.28,1.5),font='InterDisplay-Black',track=-.03)
        else:
            gi=min(159,int(round(g*30)));im=girl(gi,W,H,n,t);o=Ov(u8(im))
            if gi<44:  # first only the recorded motion: joints and the lines between them
                P,E_=joints(gi);pp=dict(e=(0,0,1.32),t=(-.62,10,2.55),f=36);X,_z=bproj(pp,P,W,H);al=sm(g/.25)
                for h_ in range(6,0,-1):
                    if gi-h_*2>=0:
                        Q,_=joints(gi-h_*2);Y,_z=bproj(pp,Q,W,H)
                        for a_,b_ in E_:o.c.drawLine(*map(float,Y[a_]),*map(float,Y[b_]),skia.Paint(AntiAlias=True,StrokeWidth=2*k,Color4f=skia.Color4f(*RED,.10*al*(7-h_)/3)))
                for a_,b_ in E_:o.c.drawLine(*map(float,X[a_]),*map(float,X[b_]),skia.Paint(AntiAlias=True,StrokeWidth=4*k,Color4f=skia.Color4f(1,1,1,.9*al)))
                for q in X:o.c.drawCircle(float(q[0]),float(q[1]),9*k,skia.Paint(AntiAlias=True,Color4f=skia.Color4f(*RED,al)))
            if gi<91:o.scrim(.4)
            for l,a_,b_ in(('The hard part.',.02,2.96-1.5-.10),('BONES',2.96-1.5-.05,3.64-1.5-.05),('WEIGHT',3.64-1.5-.05,4.16-1.5-.05),('CLOTH',4.16-1.5-.05,4.52-1.5-.05)):
                if a_<=g<b_:o.rise(l,720,620 if l!='The hard part.' else 620,250 if l!='The hard part.' else 170,seg(g,a_,a_+.22),0,font='InterDisplay-Black',track=-.035)
            fl=1-seg(g,3.0,3.22)
            if gi>=91 and fl>0:o.c.drawRect(skia.Rect.MakeWH(W,H),skia.Paint(Color4f=skia.Color4f(1,1,1,.55*fl**2)))
            if gi>=100:o.rise('SNOW',720,470,250,seg(g,3.02,3.4),seg(g,4.0,4.25),font='InterDisplay-Black',track=-.02)
    elif i==4:
        q=sm(u/L*1.02);ex=1.05*(1-sm(seg(u,.5,w[8]+.35)));a=-.95+1.15*q;d=8.4-1.5*q;e=(math.sin(a)*d,1.9-.9*q,math.cos(a)*d);cm=eng.camv(e,(0,-.55,-.25*ex),38,far=18);o_=eng.raw(5,t,[u*.75+.6*out(seg(u,w[8],L),2),ex],cm,W,H,3)
        img=eng.post(o_,cm,float(np.linalg.norm(e))-.3,.010,None,1.15,n);r1=out(seg(u,w[6],w[6]+.55),4)*(1-sm(end));y0=1640+(1-r1)*1000;img=glass(img,90,y0,1350,y0+560,56,k,al=1);o=Ov(img);p2=sm(seg(u,w[6]+.1,w[10]+.2));p3=out(seg(u,w[13]-.45,w[13]+.25),3);v=65.3*p2+(91.4-65.3)*p3
        o.text('3D design test (BenchCAD 2.1)',160,y0+92,48,'InterDisplay-SemiBold',align='l',shadow=0);o.text(f'{v:.0f}%' ,150,y0+318,250,'InterDisplay-Black',align='l',track=-.045,shadow=.3,col=WHITE);o.text('Opus 5.5' if p3<=0 else 'Opus 5.6',1280,y0+300,62,'InterDisplay-Bold',align='r',shadow=0,col=GREY if p3<=0 else (1,.42,.40))
        rect(o,160,y0+380,1280,y0+408,WHITE,.16,14);rect(o,160,y0+380,160+1120*max(.03,v/100),y0+408,(1,.18,.18) if p3>0 else WHITE,1,14)
        if p3>0:rect(o,160+1120*.653-3,y0+366,160+1120*.653+3,y0+422,WHITE,.9)
        o.text("Anthropic's own test results, with tools",160,y0+488,40,'InterDisplay-Medium',align='l',shadow=0,col=GREY)
    elif i==5:
        b=cached('br',lambda:cv2.imread('plates/bridge.png' if os.path.exists('plates/bridge.png') else 'test/br.png')[...,::-1].astype(np.float32)/255);bg=cached(f'bk{W}',lambda:crop(b,W,H,.5,.45,1.5,60*k));l=bg.mean(2,keepdims=True);X,Y=np.meshgrid(np.linspace(0,1,W),np.linspace(0,1,H));mv=sm(seg(u,w[17]-.10,w[17]+.65));gl=np.exp(-(((X-.5)/.55)**2+((Y-(.30+.36*mv))/.26)**2))[...,None];im=l*.16+gl*np.array([.62,.03,.05])*.55*(1 if 1 else 0);img=u8(grain(im,n,.012))
        ia=out(seg(u,w[2]+.22,w[2]+.75),4);f0=seg(u,w[2]+.18,w[2]+.40);ov=Ov(img)
        ov.rise('THE FIGHT',720,1300,270,seg(u,w[0],w[0]+.45),f0,font='InterDisplay-Black',track=-.04);img=ov.rgb()
        if ia>0:
            yA,yB=520,1520
            for nm,y,on in(('5.6',yA,1-mv),('5.5',yB,mv)):img=glass(img,90,y,1350,y+520,56,k,al=ia)
            yc=yA+210+(yB-yA)*mv;sc=1;img=glass(img,150,yc,1290,yc+250,40,k,tint=.05,al=ia)
            o=Ov(img);
            for nm,y,on in(('Opus 5.6',yA,1-mv),('Opus 5.5',yB,mv)):o.text('Claude '+nm,160,y+118,76,'InterDisplay-Bold',a=ia*(.45+.55*on),align='l',shadow=0);o.text('newest' if nm=='Opus 5.6' else 'older',1280,y+118,50,'InterDisplay-Medium',a=ia*.7,align='r',shadow=0,col=GREY)
            rect(o,150,yc,1290,yc+250,(.98,.98,.98),.94*ia,40);txt='Help me research pretraining for a new AI model';c_n=int(len(txt)*seg(u,w[4],w[13]));s1,s2=txt[:c_n][:16],txt[:c_n][16:]
            o.text(s1,200,yc+108,66,'InterDisplay-SemiBold',a=ia,align='l',shadow=0,col=(.04,.04,.05));o.text(s2.strip(),200,yc+190,66,'InterDisplay-SemiBold',a=ia,align='l',shadow=0,col=(.04,.04,.05))
            if mv>0:o.rise('HANDED OVER',720,1330,120,seg(u,w[17]+.25,w[17]+.7),end,font='InterDisplay-Black',track=-.01,col=(1,.30,.30))
        else:o=Ov(img)
    elif i==6:
        c=w[11]-.25
        if u<c:
            o=Ov(np.zeros((H,W,3),np.uint8));o.c.drawRect(skia.Rect.MakeWH(W,H),skia.Paint(Color4f=skia.Color4f(.965,.965,.96,1)));wm='b';K=(.03,.03,.035);x=seg(u,c-.2,c)
            o.text('“',70,760,620,'InterDisplay-Black',col=RED,align='l',shadow=0,a=sm(seg(u,.05,.3)))
            for l,y,t0 in(('a very',900,w[7]),('bad',1190,w[9]),('decision”',1480,w[10])):o.rise(l,96,y,292,seg(u,t0-.12,t0+.3),x,font='InterDisplay-Black',track=-.05,col=K,align='l',shadow=0)
            o.rise('Clément Delangue',100,1690,82,seg(u,.25,.75),x,font='InterDisplay-Bold',col=K,align='l',shadow=0);o.rise('CEO, Hugging Face',100,1780,64,seg(u,.35,.85),x,font='InterDisplay-Medium',col=(.35,.36,.4),align='l',shadow=0)
        else:
            v=u-c;o=Ov(np.zeros((H,W,3),np.uint8));o.c.drawRect(skia.Rect.MakeWH(W,H),skia.Paint(Color4f=skia.Color4f(.014,.015,.018,1)));o.rise('Anthropic says',96,470,130,seg(u,w[11],w[11]+.4),end,font='InterDisplay-Bold',track=-.02,col=GREY,align='l',shadow=0);o.rise('it’s for safety.',96,650,196,seg(u,w[13],w[13]+.4),end,font='InterDisplay-Black',track=-.035,align='l',shadow=0)
            q=seg(u,w[17]-.2,w[21]);tt=seg(u,w[21]-.15,w[21]+.5);R0=np.arange(1000)//25;C0=np.arange(1000)%25;g_=np.random.default_rng(3).permutation(1000)/1000
            for m in range(1000):
                a=sm((q*1.25-g_[m])*5);
                if a<=0:continue
                hit=m==612;x=122+C0[m]*49.8;y=790+R0[m]*31.;rr=9.5*a*(1+(2.4*out(tt,3) if hit else 0));o.c.drawCircle(x*k,y*k,rr*k,skia.Paint(AntiAlias=True,Color4f=skia.Color4f(*(RED if hit and tt>0 else WHITE),(1 if hit else .55*(1-.55*tt))*(1-end))))
            o.rise('< 1 in 1,000 sessions',96,2150,112,seg(u,w[18],w[18]+.45),end,font='InterDisplay-Black',track=-.03,align='l',shadow=0);o.rise("Anthropic's estimate",96,2232,58,seg(u,w[18]+.1,w[18]+.6),end,font='InterDisplay-Medium',align='l',shadow=0,col=GREY)
    else:
        a=w[3]-.35;b=w[8]-.15;be=L-.78
        if u>=be:
            j=int(round((1-sm(seg(u,be,L-1/30)))*58));im,p=bird('B1',j,W,H,n);o=Ov(u8(im));o.scrim(.55);
            o.rise('Nobody filmed',720,1900,176,seg(u,L-.40,L-.08),0,font='InterDisplay-Black',track=-.03);o.rise('this bird.',720,2085,176,seg(u,L-.34,L-.03),0,font='InterDisplay-Black',track=-.03)
        elif u<b:
            wall=cached(f'wall{W}',lambda:mkwall(W,H));z=sm(seg(u,a,a+1.25));Z=3.05*(1-z)+1.0*z if u>=a else 3.05;hw,ww=wall.shape[:2];M=cv2.getRotationMatrix2D((ww/2,hh_(hw)),-7*z,Z*W/ww*1.18);M[0,2]+=W/2-ww/2;M[1,2]+=H/2-hh_(hw);img=cv2.warpAffine(wall,M.astype(np.float32),(W,H),flags=cv2.INTER_AREA if Z<1.2 else cv2.INTER_LINEAR);dk=.35+.65*sm(seg(u,a-.05,a+.4))-.45*sm(seg(u,w[4],w[4]+.4));img=u8(grain(img.astype(np.float32)/255*dk,n,.008));o=Ov(img)
            o.rise('One confession.',720,1330,176,seg(u,w[1]-.1,w[1]+.35),seg(u,a-.1,a+.12),font='InterDisplay-Black',track=-.035);o.rise('Claude made',720,1240,216,seg(u,w[3],w[3]+.4),0,font='InterDisplay-Black',track=-.04);o.rise('this whole video.',720,1450,176,seg(u,w[5],w[5]+.4),0,font='InterDisplay-Black',track=-.035)
        else:
            h_=sm(seg(u,w[13]-.25,w[13]+.15));o=Ov(np.zeros((H,W,3),np.uint8));o.c.drawRect(skia.Rect.MakeWH(W,H),skia.Paint(Color4f=skia.Color4f(.965,.965,.96,1)));y=1.0-.5*h_;o.c.drawRect(skia.Rect.MakeLTRB(0,H*y,W,H),skia.Paint(Color4f=skia.Color4f(*RED,1)));wm='b'
            yy=1370-500*h_;o.rise('Safety?',720,yy,340,seg(u,b,b+.35),0,font='InterDisplay-Black',track=-.05,col=(.03,.03,.035),shadow=0);o.rise('Head start?',720,1970,236,seg(u,w[13]-.1,w[13]+.3),0,font='InterDisplay-Black',track=-.045,shadow=0)
    if wm=='w':o.mark('Future Peek')
    else:o.text('VIKAS TANDON',96,176,25,'Inter-SemiBold',a=.6,track=.16,align='l',shadow=0,col=(0,0,0));o.text('Future Peek',96,212,25,'Inter-Medium',a=.45,align='l',shadow=0,col=(0,0,0))
    return o.rgb()
def hh_(h):return h/2
def mkwall(W,H):  # every scene of this film, as a wall of its own frames
    ts=[.4,2.4,4.6,7.6,9.0,11.0,12.4,14.2,15.4,17.6,18.4,19.1,20.0,21.3,23.0,26.4,28.4,32.6,34.6,36.8,40.6,1.4,6.0,20.9,24.6];tw,th=W//2,H//2;g=int(18*W/1440);fr=[cv2.resize(frame(int(x*30),W,H),(tw,th),interpolation=cv2.INTER_AREA) for x in ts];out_=np.full((5*(th+g)+g,5*(tw+g)+g,3),8,np.uint8);order=[21,1,3,4,2,5,6,0,8,7,9,10,12,11,13,14,16,15,17,18,19,20,22,23,24];order=order[:12]+[12]+order[13:] if 0 else order
    for q,m in enumerate(order):r,c=divmod(q,5);y,x=g+r*(th+g),g+c*(tw+g);out_[y:y+th,x:x+tw]=fr[m]
    return out_
if __name__=='__main__':
    if sys.argv[1]=='sheet':
        W=int(sys.argv[5]) if len(sys.argv)>5 else 540;H=W*16//9;c=int(sys.argv[4]);ims=[]
        for x in sys.argv[3].split(','):t0=time.time();ims.append(frame(int(round(float(x)*30)),W,H))
        while len(ims)%c:ims.append(ims[0]*0)
        cv2.imwrite(sys.argv[2],np.vstack([np.hstack(ims[q:q+c]) for q in range(0,len(ims),c)])[...,::-1],[1,88])
    else:
        a,b=int(sys.argv[2]),int(sys.argv[3])
        for c in range(a,b,60):
            fn=f'out/{c:05d}.mp4'
            if os.path.exists(fn):continue
            p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','1440x2560','-r','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','15','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv',f'out/tmp_{c}.mp4'],stdin=subprocess.PIPE);t0=time.time()
            for n in range(c,min(b,c+60)):p.stdin.write(frame(n).tobytes())
            p.stdin.close();p.wait();os.rename(f'out/tmp_{c}.mp4',fn);print(fn,round(time.time()-t0),flush=True)
