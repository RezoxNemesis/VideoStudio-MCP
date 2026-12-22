import sys,json,math,numpy as np,subprocess,os,time
from eng import *;from typ import *
T=json.load(open('/home/claude/nl/timing.json'));FPS=30
S=T['starts'];D=T['total'];W8=T['words']   # shot starts (s), word times
rng0=np.random.default_rng(5)
def lerp(a,b,t):return np.asarray(a,float)*(1-t)+np.asarray(b,float)*t
MOTE=rng0.uniform(-1,1,(900,3));MV=rng0.normal(0,1,(900,3));MS=rng0.uniform(.2,1,900)
def motes(t,box,size,col,c=(0,0,0),drift=.03):
    p=(MOTE+MV*drift*t/np.array(box)*1.0+1)%2-1;q=p*np.array(box)+np.array(c)
    d=np.zeros((900,7));d[:,:3]=q;d[:,3]=size*MS;d[:,4:]=np.array(col)*(MS**2)[:,None];return d
# ---------- helix
def axis(x):b=x*.35;return np.stack([x,np.sin(b)*.25,np.cos(b*.8)*.15],-1)
r=np.random.default_rng(9);NE=5200;EX=r.normal(0,.72,NE);EA=r.uniform(0,6.28,NE);EB=r.uniform(0,9,NE);EV=r.normal(0,1,(NE,3));ES=r.uniform(.35,1,NE)
def embers(clock,rate):
    life=3.2;age=(clock+EB*life/9)%life;k=axis(EX*1.0+.55);a=EA
    p=k+np.stack([0*a,np.cos(a),np.sin(a)],1)*.9;v=np.stack([EV[:,0]*.18,np.cos(a)*.35+EV[:,1]*.16+.12,np.sin(a)*.35+EV[:,2]*.16],1)
    p=p+v*(age**.8)[:,None]+.10*np.stack([np.sin(age*2.1+EB),np.cos(age*1.7+EB*2),np.sin(age*1.3+EB*3)],1)
    h=np.exp(-age*1.5);f=np.clip(age*6,0,1)*np.clip((life-age)/.9,0,1)*rate
    d=np.zeros((NE,7));d[:,:3]=p;d[:,3]=.011*ES*(1-.4*age/life);d[:,4:]=(np.array([[5.0,2.1,.6]])*h[:,None]+np.array([[.20,.21,.24]])*(1-h)[:,None])*(f*ES)[:,None]*(np.arange(NE)<3600)[:,None]*1.2;return d
def helix(t,ero,camk,phase):
    P=[phase,ero,.55,1.45,.35,.25];e=lerp((2.6,1.7,7.6),(1.5,.75,5.7),camk);ta=lerp((.42,-.42,0),(.50,-.30,0),camk)
    cam=camv(e,ta,lerp(44,42,camk),far=20,roll=1.02,fog0=7.4,fog=.22);return 0,P,cam,float(np.linalg.norm(e-ta))-.75,.016,np.vstack([embers(t+7,min(1,ero*1.6)),motes(t,(5,5,4),.012,(.10,.12,.15))])
def s1(t,L,o=None):
    if o is None:
        k=sm(t/L*.96);return helix(t,.36+.36*sm(t/L*1.02),k,.4+t*.16)
    p=out(seg(t,.0,.9),3);n=61 if t>.9 else int(round(61*p)) 
    if t<.05:n=61
    n=61;q=seg(t,L-.25,L)
    o.rise('61%',720,1840,470,1,q,font='InterDisplay-Black',track=-.045);o.rise('OF ITS OWN DNA',720,1955,92,1,q,font='InterDisplay-Bold',track=.01)
    w=W8['1'];o.rise('DELETED.',720,2065,92,seg(t,w[2],w[2]+.45) if t>w[2] else 0,q,font='InterDisplay-Bold',col=(1,.62,.22),track=.01)
# ---------- worm
def s2(t,L,o=None):
    if o is None:
        k=sm(t/L);e=lerp((3.3,.95,2.0),(1.0,3.6,3.9),k);ta=lerp((1.9,-.15,.25),(.1,-.1,.05),k)
        P=[1.0-t*2.0,.50-.05*k,1.35,3.3,0,1];cam=camv(e,ta,46,far=16,roll=1.05*k,fog0=5.4,fog=.30);return 1,P,cam,float(np.linalg.norm(e-ta))*.96,.020,motes(t,(4,1.4,4),.010,(.10,.12,.15),(0,1.1,0))
    q=seg(t,L-.25,L);o.rise('Auanema rhodense',720,1870,100,seg(t,.35,.95),q,font='InterDisplay-SemiBoldItalic')
    o.rise('A roundworm. Real species.',720,1950,52,seg(t,.55,1.15),q,font='InterDisplay-Medium',col=(.78,.82,.88))
# ---------- embryo, grown by simulation
def grow(times,total,seed=3,hz=60):
    g=np.random.default_rng(seed);p=np.zeros((1,3));v=np.zeros((1,3));rr=np.array([.80]);fr=[];order=list(times);tgt=np.array([.80])
    for i in range(int(total*hz)+2):
        t=i/hz
        while order and t>=order[0][0]:
            _,n=order.pop(0);m=len(p);add=n-m;idx=np.argsort(np.linalg.norm(p-np.array([0,0,3.]),axis=1))[:add] if n-m<m else np.arange(m)
            for j in idx:
                ax=g.normal(size=3);ax-=p[j]*(ax@p[j])/max(p[j]@p[j],1e-3)*.8;ax/=np.linalg.norm(ax)
                if m==1:ax=np.array([.75,.62,.2]);ax/=np.linalg.norm(ax)
                r0=rr[j];p=np.vstack([p,p[j]-ax*.05]);p[j]+=ax*.05;v=np.vstack([v,v[j]]);rr=np.append(rr,r0);tgt=np.append(tgt,0)
            tgt[:]=.98*.92*len(p)**(-1/3)*(1.08 if len(p)<5 else 1.12)
        rr+=(tgt-rr)*(1-math.exp(-3.4/hz))
        d=p[:,None]-p[None];l=np.linalg.norm(d,axis=2)+np.eye(len(p))*99;w=(rr[:,None]+rr[None])*.80
        f=(d/l[...,None]*np.maximum(w-l,0)[...,None]).sum(1)*60-p*np.array([7,4.2,7])*1.0
        v=v*math.exp(-9/hz)+f/hz;p=p+v/hz*1.0;fr.append((p.copy(),rr.copy()))
    return fr
w3=W8['3'];L3=S[3]-S[2]
SIM3=grow([(0.0,2),(w3[2]-.05,4),(w3[3]-.05,8),(w3[7]-.1,12)],L3+1)
SIM6=grow([(0,2),(.3,4),(.7,8),(1.2,16),(1.8,30)],7,seed=8)[-1]
def cells(fr,gold,dim,t):
    p,r=fr;P=[len(p),0]+[0]*6
    for i in range(len(p)):
        b=1+.006*math.sin(t*2+i*1.7);P+=[*(p[i]*b),r[i]*b,gold.get(i,0),dim];
    return P
fz=np.argsort(-(SIM6[0]@np.array([.05,.18,1])));A6=fz[0];B6=min([i for i in fz[1:9]],key=lambda i:np.linalg.norm(SIM6[0][i]-SIM6[0][A6]));MID=(SIM6[0][A6]+SIM6[0][B6])/2
def s3(t,L,o=None):
    if o is None:
        k=sm(t/L);a=-.35+.55*k;d=6.3-1.75*k;e=(math.sin(a)*d,.5-.3*k,math.cos(a)*d);cam=camv(e,(0,-.12,0),36,far=14,shell=1.34,shy=1.30,shellk=1)
        return 2,cells(SIM3[min(int(t*60),len(SIM3)-1)],{},1,t),cam,d-.75,.018,motes(t,(2.4,3.2,2.4),.012,(.10,.12,.15))
    q=seg(t,L-.25,L);ts=[-1,.36,w3[2],w3[3],w3[7]];N=['1','2','4','8','12']
    for i,n in enumerate(N):
        on=ts[i];off=ts[i+1] if i<4 else 99
        if t>=on and t<off+.22:o.rise(n,720,2010,300,seg(t,on,on+.4) if on>0 else 1,max(seg(t,off,off+.22),q),font='InterDisplay-Black',track=-.04)
    o.text('CELL' if t<.42 else 'CELLS',720,2090,60,'InterDisplay-SemiBold',a=1-q,track=.22,col=(.78,.82,.88))
# ---------- chromosomes: 7 rods, 4 cuts each = 28
def s4(t,L,o=None):
    w=W8['4'];c0=.15;c1=w[3]-.05
    if o is None:
        k=sm(t/L);P=[7,.77]+[0]*6
        for i in range(7):
            tc=c0+(c1-c0)*i/6.6;u=t-tc;sep=out(u/1.0,3) if u>0 else 0;g=math.exp(-max(u,0)*3.2)*(1 if u>0 else 0)+ (seg(u,-.12,0) if u<0 else 0)
            fall=.95*sm(seg(u,.25,2.2));ash=seg(u,.45,2.0);P+=[sep*1.0,fall*.55,ash,1.42,i*1.7+t*.25,g*1.1,.07*math.sin(i*2.1+t*.4),.22*math.sin(i*1.9)]
        e=lerp((-1.7,1.5,7.6),(.5,-.1,9.6),k);cam=camv(e,(0,-.95,0),42,far=17,roll=-.10*(1-k));return 3,P,cam,float(np.linalg.norm(e))-.2,.014,motes(t,(3,5,3),.014,(.12,.12,.14),drift=.08)
    q=seg(t,L-.25,L);m=int(min(28,max(0,sum(4 for i in range(7) if t>=c0+(c1-c0)*i/6.6))))
    if t<w[3]+.1:o.rise(f'{m} cuts' if m else '0 cuts',720,2075,190,1 if t>.05 else 1,seg(t,w[3]-.12,w[3]+.1),font='InterDisplay-Black',track=-.03)
    else:o.rise('7  →  14',720,2075,210,seg(t,w[3]+.1,w[3]+.5),q,font='InterDisplay-Black',track=-.02)
# ---------- nucleus
g5=np.random.default_rng(12);DV=g5.normal(size=(34,3));DV[:,2]=np.abs(DV[:,2])*.7;DV/=np.linalg.norm(DV,axis=1)[:,None];DR=g5.uniform(.05,.105,34);DT=np.sort(g5.uniform(-1.2,3.2,34))
def s5(t,L,o=None):
    w=W8['5']
    if o is None:
        k=sm(t/L);P=[1.0-.10*sm(seg(t,1,L)),9.+1.2*k,0,34]+[0]*4
        for i in range(34):
            u=max(0,t-DT[i]);dd=.80+1.0*(1-math.exp(-u*.55));p=DV[i]*dd+np.array([0,-.02,0])*u;s=DR[i]*sm(u/.6+.0) if u>0 else .001;P+=[*p,max(s,.001),math.exp(-u*1.1)]
        a=-.5+.75*k;d=4.6-.5*k;e=(math.sin(a)*d,.55-.5*k,math.cos(a)*d);cam=camv(e,(0,-.10,0),40,far=11,shell=1.03,shellk=1.5);return 4,P,cam,d-.85,.020,motes(t,(2.4,3,2.4),.010,(.12,.13,.16))
    q=seg(t,L-.25,L);ta=w[12];pp=sm(seg(t,w[16],w[19]+.35))
    if t>ta:
        v=180-120*pp;o.rise(f'≈ {int(round(v))} MILLION',720,1975,176,seg(t,ta,ta+.45),q,font='InterDisplay-Black',track=-.035);o.rise('DNA letters',720,2060,64,seg(t,ta+.1,ta+.6),q,font='InterDisplay-Medium',col=(.78,.82,.88))
        x0,x1=250,1190;o.line(x0,2125,x1,2125,8,(1,1,1),.18*(1-q));o.line(x0,2125,x0+(x1-x0)*(1-pp*2/3)*out(seg(t,ta,ta+.6)),2125,8,(1,1,1),1-q)
    else:o.rise('Thrown out.',720,1975,130,seg(t,.5,.95),seg(t,ta-.22,ta),font='InterDisplay-Bold')
# ---------- the two that were never cut
def gcam(t,a,d,ta,fov=36):
    e=np.array(ta)+np.array([math.sin(a)*d,.10*d,math.cos(a)*d]);return e
def s6(t,L,o=None):
    w=W8['6'];g=sm(seg(t,w[3]-.10,w[3]+.7))
    if o is None:
        k=sm(t/L);ta=lerp((0,0,0),MID*.55,k);d=5.0-1.35*k;e=gcam(t,.45-.40*k,d,ta);dim=1-.62*sm(seg(t,.3,w[3]+.2))
        return 2,cells(SIM6,{A6:g,B6:g},dim,t),camv(e,ta,36,far=14,shell=1.42,shy=1.30),d-1.0,.020,motes(t,(2.4,3,2.4),.012,(.10,.10,.12))
    q=seg(t,L-.25,L);o.rise('2 CELLS',720,1990,210,seg(t,w[3],w[3]+.45),q,font='InterDisplay-Black',track=-.03,col=(1,.74,.34));o.rise('were never cut',720,2090,84,seg(t,w[5],w[5]+.45),q,font='InterDisplay-SemiBold')
def s7(t,L,o=None):
    if o is None:
        k=sm(t/L);ta=MID*.86;d=2.75-.45*k;e=gcam(t,-.42+.55*k,d,ta);return 2,cells(SIM6,{A6:1,B6:1},.34,t+3),camv(e,ta,40,far=14,shell=0),d-.32,.030,motes(t,(1.6,2.2,2.4),.010,(.30,.17,.06))
    w=W8['7'];q=seg(t,L-.25,L);o.rise('NOTHING DELETED',720,1930,122,seg(t,.05,.5),q,font='InterDisplay-Black',track=-.02,col=(1,.74,.34))
    o.rise('Thought to become eggs and sperm',720,2020,58,seg(t,w[5],w[5]+.5),q,font='InterDisplay-Medium',col=(.88,.90,.94))
def s8(t,L,o=None):
    w=W8['8'];g=sm(seg(t,w[9]-.2,w[9]+.8))
    if o is None:
        k=sm(t/L);e=lerp((-.6,3.3,2.7),(.5,1.75,1.75),k);ta=lerp((-.4,-.1,0),(.15,-.12,.05),k);P=[2.2-t*.9,.45,1.35,3.3,g,1]
        return 1,P,camv(e,ta,46,far=16,roll=1.05,fog0=5,fog=.3),float(np.linalg.norm(e-ta))*.95,.020,motes(t,(4,1.4,4),.010,(.10,.12,.15),(0,1.1,0))
    q=seg(t,L-.25,L);h=w[9]
    o.rise('BODY',720,1890,72,seg(t,.1,.5),max(q,seg(t,h-.2,h)),font='InterDisplay-SemiBold',track=.1,col=(.78,.82,.88));o.rise('The short version',720,2010,132,seg(t,.2,.65),max(q,seg(t,h-.2,h)),font='InterDisplay-Black',track=-.03)
    if t>h:o.rise('NEXT GENERATION',720,1890,72,seg(t,h,h+.4),q,font='InterDisplay-SemiBold',track=.1,col=(1,.74,.34));o.rise('The whole book',720,2010,132,seg(t,h+.1,h+.55),q,font='InterDisplay-Black',track=-.03)
def s9(t,L,o=None):
    if o is None:
        k=sm(t/L);return helix(t-L,.72-.36*sm(seg(t,.3,L)),1-k,.4-(L-t)*.16)
    w=W8['9'];q=seg(t,L-.45,L-.1);o.rise('WHY?',720,1900,400,seg(t,.0,.45),seg(t,w[6]-.25,w[6]),font='InterDisplay-Black',track=-.04)
    o.rise('Still a mystery.',720,1930,140,seg(t,w[11]-.05,w[11]+.4),q,font='InterDisplay-Bold',track=-.02)
    o.rise('What would you delete?',720,2030,66,seg(t,w[13]+.1,w[13]+.55),q,font='InterDisplay-Medium',col=(.88,.90,.94))
SH=[s1,s2,s3,s4,s5,s6,s7,s8,s9]
def frame(n,W=1440,H=2560,spp=3):
    t=n/FPS;i=max(j for j in range(9) if S[j]<=t+1e-6);e=S[i+1] if i<8 else D;L=e-S[i];u=t-S[i];f=SH[i]
    kind,P,cam,foc,ap,dust=f(u,L);o=raw(kind,t,P,cam,W,H,spp);bad=int((~np.isfinite(o)).sum())
    im=post(o,cam,foc,ap,dust,exp=1.12,seed=n);ov=Ov(im)
    sc=min(1,u/.25+(i in(3,4,6,7,8,1,0)));ov.scrim(.62 if i in(0,8) else .5);f(u,L,ov)
    ov.mark('New Light');return ov.rgb(),bad
if __name__=='__main__':
    if sys.argv[1]=='sheet':
        ts=[float(x) for x in sys.argv[3].split(',')];ims=[]
        for x in ts:
            im,b=frame(int(round(x*FPS)),540,960,2);ims.append(im)
        c=int(sys.argv[4]) if len(sys.argv)>4 else 5
        while len(ims)%c:ims.append(ims[0]*0)
        cv2.imwrite(sys.argv[2],np.vstack([np.hstack(ims[i:i+c]) for i in range(0,len(ims),c)])[...,::-1],[1,88])
    elif sys.argv[1]=='one':cv2.imwrite(sys.argv[2],frame(int(float(sys.argv[3])*FPS))[0][...,::-1])
    else:
        a,b=int(sys.argv[2]),int(sys.argv[3]);N=60
        for c in range(a,b,N):
            fn=f'out/{c:05d}.mp4'
            if os.path.exists(fn):continue
            p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','1440x2560','-r','30','-i','-','-c:v','libx264','-preset','veryfast','-crf','15','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv',f'out/tmp_{c}.mp4'],stdin=subprocess.PIPE);t0=time.time()
            for n in range(c,min(b,c+N)):
                im,bad=frame(n);p.stdin.write(im.tobytes())
                if bad:print('NONFINITE',n,bad,flush=True)
            p.stdin.close();p.wait();os.rename(f'out/tmp_{c}.mp4',fn);print(fn,round(time.time()-t0),flush=True)
