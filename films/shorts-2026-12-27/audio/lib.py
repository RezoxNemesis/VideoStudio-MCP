import numpy as np,tinysoundfont as tsf,json,soundfile as sf
from scipy.signal import fftconvolve,butter,sosfilt,resample_poly
SR=48000;SF='/home/claude/gs/GeneralUser-GS.sf2'
def bp(x,lo,hi,o=2):
    if lo:x=sosfilt(butter(o,lo,'high',fs=SR,output='sos'),x,axis=0)
    if hi:x=sosfilt(butter(o,hi,'low',fs=SR,output='sos'),x,axis=0)
    return x
class Band:
    def __init__(s,dur,seed=0):s.n=int(dur*SR);s.dur=dur;s.tr={};s.rg=np.random.default_rng(seed)
    def note(s,inst,t,d,p,v=.7,exp=None):s.tr.setdefault(inst,[]).append((max(0,t+s.rg.normal(0,.006)),d,p,min(1,v*s.rg.uniform(.93,1.05))))
    def render(s,inst,prog,bank=0,tail=3,swell=False):
        y=tsf.Synth(samplerate=SR);i=y.sfload(SF);ch=9 if bank==128 else 0;y.program_select(ch,i,bank,prog,bank==128) if 0 else y.program_select(ch,i,bank,prog);ev=[]
        for t,d,p,v in s.tr.get(inst,[]):ev+=[(int(t*SR),1,p,v),(int((t+d)*SR),0,p,v)]
        ev.sort(key=lambda e:(e[0],e[1]));out=[];c=0;N=s.n+tail*SR
        def gen(k):
            while k>0:
                m=min(k,4096);out.append(np.frombuffer(bytes(y.generate(m)),np.float32).reshape(-1,2).copy());k-=m
        for t,on,p,v in ev:
            t=min(t,N)
            if t>c:gen(t-c);c=t
            y.noteon(ch,p,int(v*127)) if on else y.noteoff(ch,p)
        gen(N-c);return np.concatenate(out)[:N]
def hall(x,sec=2.8,wet=.3,seed=1,lo=180,hi=6500,pre=.018):
    g=np.random.default_rng(seed);n=int(sec*SR);t=np.arange(n)/SR;ir=g.normal(0,1,(n,2))*np.exp(-t*6.9/sec)[:,None];sh=ir.mean(1,keepdims=True);ir=ir*.6+sh*.55;ir=bp(ir,lo,hi);ir=np.concatenate([np.zeros((int(pre*SR),2)),ir]);ir/=np.sqrt((ir**2).sum(0).mean())
    w=np.stack([fftconvolve(x[:,c],ir[:,c]) for c in(0,1)],1)[:len(x)];return x*(1-wet*.35)+w*wet*.55
def env(n,a,d,p=2):t=np.arange(n)/SR;return np.clip(t/a,0,1)*np.exp(-np.maximum(t-a,0)/d)
def put(b,x,t,g=1,pan=0):
    i=int(t*SR);
    if x.ndim==1:x=np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)],1)*1.2
    if i<0:x=x[-i:];i=0
    j=min(len(b),i+len(x));b[i:j]+=x[:j-i]*g
G=np.random.default_rng(7)
def noise(d):return G.normal(0,1,int(d*SR))
def whoosh(d=.7,lo=250,hi=3200,peak=.6):
    n=int(d*SR);x=noise(d);t=np.linspace(0,1,n);y=np.zeros(n)
    for f,c in((lo,.2),(np.sqrt(lo*hi),.5),(hi,.8)):y+=bp(x,f*.6,f*1.6)*np.exp(-((t-peak*(.7+.6*c*.6))/.22)**2)
    return y*.5*np.sin(np.pi*np.clip(t,0,1))**.5
def boom(f=46,d=1.6,g=1):
    n=int(d*SR);t=np.arange(n)/SR;ph=2*np.pi*np.cumsum(f*(1+1.6*np.exp(-t*28)))/SR;return (np.sin(ph)*np.exp(-t*3.2)+.25*bp(noise(d),40,220)*np.exp(-t*9))*g
def riser(d,lo=200,hi=5000):
    n=int(d*SR);t=np.linspace(0,1,n);x=noise(d);y=sum(bp(x,f*.7,f*1.4)*np.clip(1-np.abs(t-c)*2.2,0,1) for f,c in zip(np.geomspace(lo,hi,6),np.linspace(.35,1,6)));return y*t**2.2*.5
def tick(f=2600,d=.03):n=int(d*SR);return bp(noise(d),f*.6,f*1.7)*np.exp(-np.arange(n)/SR*190)
def lufs(x):
    import subprocess,re,tempfile,os
    f=tempfile.mktemp('.wav');sf.write(f,x,SR,subtype='FLOAT');o=subprocess.run(['ffmpeg','-hide_banner','-i',f,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr;os.remove(f);return float(re.findall(r'I:\s+(-?[\d.]+)',o)[-1]),float(re.findall(r'Peak:\s+(-?[\d.]+)',o)[-1])
def voice(vo,N,lift=1.):
    v=np.zeros((N,2));act=np.zeros(N)
    for k,t in vo:
        a=np.fromfile(f'/home/claude/vo/raw/{k}.f32',np.float32).astype(float);a=resample_poly(a,2,1);n=int(.004*SR);a[:n]*=np.linspace(0,1,n);m=int(.05*SR);a[-m:]*=np.linspace(1,0,m);e=np.abs(a);r=np.sqrt((a[e>.02]**2).mean());a=bp(a,75,None);a=a+.16*bp(a,2600,7500)+.10*bp(a,120,260);a*=.115/r
        # even, close, present: gentle 2.5:1 above the average
        w=int(.03*SR);en=np.sqrt(np.convolve(a*a,np.ones(w)/w,'same')+1e-9);a*=np.where(en>.11,(en/.11)**-.45,1)
        i=int(t*SR);j=min(N,i+len(a));v[i:j]+=a[:j-i,None];act[i:j]=np.maximum(act[i:j],np.minimum(1,en[:j-i]/.03))
    w=int(.22*SR);act=np.convolve(act,np.ones(w)/w,'same');return v,np.clip(act*1.3,0,1)
def master(x,target=-14.):
    import subprocess
    for _ in range(3):
        l,_p=lufs(x);x=x*10**((target-l)/20)
        # look-ahead limiter at -1.5 dB
        c=10**(-1.7/20);pk=np.abs(x).max(1);w=int(.004*SR);from_=np.lib.stride_tricks.sliding_window_view(np.pad(pk,(w,w)),2*w+1).max(1);g=np.minimum(1,c/np.maximum(from_,1e-9));k=np.hanning(2*w+1);k/=k.sum();g=np.convolve(np.pad(g,(w,w),'edge'),k,'valid');x=x*g[:,None]
    return x
def report(m,name):
    s=[20*np.log10(np.sqrt((m[i:i+SR]**2).mean())+1e-9) for i in range(0,len(m)-SR,SR)];c=np.corrcoef(m[:,0],m[:,1])[0,1];print(name,'corr %.2f min %.0f max %.0f spread %.1f'%(c,min(s),max(s),np.std(s)),' '.join('%.0f'%v for v in s));return c,min(s),np.std(s)
