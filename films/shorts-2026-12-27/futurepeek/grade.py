import os;os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import cv2,numpy as np
def ex(fn):
    im=cv2.imread(fn,cv2.IMREAD_UNCHANGED)
    if im is None:
        import bpy
        i=bpy.data.images.load(fn);w,h=i.size;a=np.empty(w*h*i.channels,np.float32);i.pixels.foreach_get(a);return a.reshape(h,w,i.channels)[::-1,:,:3].copy()
    return im[...,2::-1].astype(np.float32)
def fbm(h,w,s,seed,o=5,ax=(1,3)):
    g=np.random.default_rng(seed);r=np.zeros((h,w),np.float32);am=1
    for i in range(o):
        a=g.normal(0,1,(max(2,int(h/s*ax[1]*2**i))+3,max(2,int(w/s*ax[0]*2**i))+3)).astype(np.float32);r+=am*cv2.resize(a,(w,h),interpolation=cv2.INTER_CUBIC);am*=.55
    return r
def aces(x):return np.clip((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0,1)
def valley(k,exp=1.,t=0,seed=3,haze=30000.,sunx=.55,horiz=.42,fogH=160.,raw=False):
    im=ex(f'/home/claude/fp/plates/v{k}.exr');Z=ex(f'/home/claude/fp/plates/v{k}_z.exr');H,W=im.shape[:2]
    land=np.clip(Z[...,2],0,1);q=np.maximum(land,.02);d=np.where(land>.02,Z[...,0]/q*1e4,60000).astype(np.float32);z=np.where(land>.02,Z[...,1]/q*1e4,3000).astype(np.float32)
    n=fbm(H,W,H*.6,seed);yy,xx=np.mgrid[0:1:H*1j,0:1:W*1j].astype(np.float32);glow=np.exp(-((xx-sunx)**2*3+(yy-horiz)**2*9))
    air=(1-np.exp(-(d/haze)**1.25))*land;mist=np.clip((1-np.exp(-d/15000))*np.exp(-np.maximum(z-fogH-n*150,0)/170.),0,1)*land
    sk=np.array([.50,.56,.68],np.float32)*(1-glow[...,None]*.9)+np.array([1.35,.80,.44],np.float32)*glow[...,None]
    o=im*(1-air[...,None])+sk*air[...,None]*.85;o=o*(1-mist[...,None]*.72)+sk*1.12*mist[...,None]*.72
    # the far edge of the lake melts into the haze instead of ending in a dark band
    h0={'A':.434,'B':.403}[k[0]];low=1/(1+np.exp(-(yy-h0+.004)/.0022));near=sk*.96
    void=(1-land)*low;farw=np.clip((d-14000)/26000,0,1)*land;m=np.clip(void+farw*.92,0,1)[...,None];o=o*(1-m)+near*m
    o+=np.array([.9,.45,.18],np.float32)*(glow**2)[...,None]*.20
    o*=exp;return o if raw else aces(o)**(1/2.2)
if __name__=='__main__':
    a=[valley('At',1.0),valley('Bt',1.0),aces(ex('/home/claude/fp/plates/vAt.exr'))**(1/2.2)];cv2.imwrite('/home/claude/fp/test/v.jpg',(np.hstack(a)*255).astype(np.uint8)[...,::-1])
