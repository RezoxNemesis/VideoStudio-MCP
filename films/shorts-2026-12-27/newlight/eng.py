import ctypes,numpy as np,cv2,threading
cv2.setNumThreads(2)
L=ctypes.CDLL('/home/claude/nl/cell.so');F=ctypes.POINTER(ctypes.c_float)
def fp(a):return a.ctypes.data_as(F)
def raw(kind,t,P,cam,W,H,spp):
    P=np.asarray(P,np.float32);P=np.concatenate([P,np.zeros(max(0,600-len(P)),np.float32)]);cam=np.asarray(cam,np.float32)
    out=np.zeros((H,W,4),np.float32);step=32;q=list(range(0,H,step));lk=threading.Lock()
    L.setup(kind,ctypes.c_float(t),fp(P))
    def go():
        while 1:
            with lk:
                if not q:return
                y=q.pop()
            y1=min(H,y+step);b=out[y:y1]
            L.render(kind,ctypes.c_float(t),fp(P),fp(cam),W,H,y,y1,spp,ctypes.cast(b.ctypes.data,F))
    th=[threading.Thread(target=go) for _ in range(2)];[x.start() for x in th];[x.join() for x in th];return out
def camv(eye,ta,fov,far=20,roll=0,shell=0,shellk=1,shy=1,near=0.02,fog0=99,fog=0):
    return [*eye,*ta,fov,roll,far,shell,shellk,shy,near,fog0,fog]
def project(pts,cam,W,H):
    ro=np.array(cam[:3]);f=np.array(cam[3:6])-ro;f/=np.linalg.norm(f);up=np.array([np.sin(cam[7]),np.cos(cam[7]),0]);r=np.cross(f,up);r/=np.linalg.norm(r);u=np.cross(r,f)
    d=pts-ro;z=d@f;hf=np.tan(np.radians(cam[6])/2);x=(d@r)/np.maximum(z,1e-3)/hf*H/W;y=(d@u)/np.maximum(z,1e-3)/hf
    return (x+1)/2*W,(1-y)/2*H,z
def coc(z,focus,ap,H):return ap*np.abs(1/focus-1/np.maximum(z,.02))*H
def post(o,cam,focus,ap,dust=None,exp=1.0,seed=0,bloom=.09,vig=.35):
    H,W=o.shape[:2];img=o[...,:3].copy();dep=np.ascontiguousarray(o[...,3])
    # depth of field: four blur levels mixed by how far each point is from focus
    c=np.clip(coc(dep,focus,ap,H),0,H*.028);
    k=H/2560
    if ap>0:
        c=cv2.max(c,cv2.GaussianBlur(np.where(dep<focus,c,0).astype(np.float32),(0,0),9*k+.1))
        lv=[0,5*k,12*k,28*k,60*k];ims=[img]
        small=img
        for r in lv[1:]:
            s=1 if r<9*k else 2 if r<20*k else 4
            a=cv2.resize(np.minimum(img,9),(W//s,H//s),interpolation=cv2.INTER_AREA) if s>1 else img
            n=max(3,int(2*r/s)|1);y,x=np.mgrid[:n,:n]-n//2;ker=(x*x+y*y<=(n/2)**2).astype(np.float32);ker/=ker.sum()
            a=cv2.filter2D(a,-1,ker,borderType=cv2.BORDER_REFLECT);ims.append(cv2.resize(a,(W,H),interpolation=cv2.INTER_LINEAR) if s>1 else a)
        res=np.zeros_like(img)
        for i in range(5):
            lo=lv[i-1] if i else -1;hi=lv[i+1] if i<4 else 1e9
            w=np.where(c<=lv[i],np.clip((c-lo)/(lv[i]-lo+1e-6),0,1) if i else 1,np.clip((hi-c)/(hi-lv[i]),0,1) if i<4 else 1);res+=ims[i]*w[...,None].astype(np.float32)
        img=res
    if dust is not None and len(dust):
        pts,rad,col=dust[:,:3],dust[:,3],dust[:,4:7];x,y,z=project(pts,cam,W,H);hf=np.tan(np.radians(cam[6])/2)
        m=(z>.05);R=rad/np.maximum(z,.05)/hf*H/2;C=np.minimum(coc(z,focus,ap,H),H*.03);T=np.sqrt(R*R+C*C)+.7*k;g=np.clip((np.maximum(R,.6*k)/T)**2,0,1)
        D=np.stack([x,y,T,z,col[:,0]*g,col[:,1]*g,col[:,2]*g,z*0],1)[m].astype(np.float32);D=np.ascontiguousarray(D);img=np.ascontiguousarray(img)
        L.splat(W,H,len(D),fp(D),fp(dep),fp(img))
    img*=exp
    s=cv2.resize(np.maximum(img-0.8,0),(W//4,H//4),interpolation=cv2.INTER_AREA)
    b=sum(cv2.GaussianBlur(s,(0,0),r*k)*w for r,w in((4,1.),(14,.8),(44,.7)));img+=cv2.resize(b,(W,H))*bloom*2.2
    y,x=np.mgrid[-1:1:H*1j,-1:1:W*1j].astype(np.float32);img*=(1-vig*np.clip((x*x*.55+y*y*.75)-.25,0,1))[...,None]
    img=np.clip((img*(2.51*img+.03))/(img*(2.43*img+.59)+.14),0,1)**(1/2.2)
    g=np.random.default_rng(seed).normal(0,1,(H//2,W//2)).astype(np.float32);img+=cv2.resize(g,(W,H))[...,None]*.011*(1-.5*img)
    return (np.clip(np.nan_to_num(img),0,1)*255+.5).astype(np.uint8)
