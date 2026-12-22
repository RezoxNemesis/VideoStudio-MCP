from lib import *;import sys
T=json.load(open('/home/claude/nl/timing.json'));S=T['starts'];D=T['total'];W=T['words'];N=int(D*SR)
def score(seed):
    b=Band(D,seed);n=b.note;var=seed%3
    # harmony, one chord a shot: D minor, sinking, then the light: Bb F C D(sus) for the two cells, and back to a question
    H=[(38,[50,57,62,65]),(36,[48,55,62,63]),(34,[46,53,62,65]),(31,[43,50,58,62]),(33,[45,52,57,61]),(34,[46,53,58,65]),(41,[53,57,60,67]),(36,[48,55,64,67]),(38,[50,57,62,64])]
    E=S[1:]+[D]
    for i,(r,ch) in enumerate(H):
        a,L=S[i],E[i]-S[i];n('bass',a,L*.98,r,.62 if i not in(5,) else .45);n('cello',a,L*.98,r+12,.55)
        for p in ch:n('slow',a+(.0 if i else 0),L*1.0,p,.42 if i<5 else .55);n('pad',a,L*1.02,p,.35)
        if i in(5,6,7):
            for p in ch[1:]:n('choir',a+(.75 if i==5 else 0),L-(.75 if i==5 else 0),p+(12 if var==1 else 0),.50)
    # the motif: four notes that climb and never land
    mot=[62,65,64,69];pn=lambda t0,step,ps,v=.6:[n('piano',t0+k*step,step*2.6,p,v*(1 if k%2==0 else .85)) for k,p in enumerate(ps)]
    pn(S[0]+.02,.42,[62,65,64,69,62,65,64,70,69,64],.62);pn(S[1]+.3,.62,[63,67,62,70,67,62],.42)
    # the cells divide: harp and marimba double their pace each time
    w=W['3'];c=[S[2],S[2]+w[2],S[2]+w[3],S[2]+w[7],S[3]];sc=[58,62,65,70,74,70,65,62]
    for q,(a,e,st) in enumerate(zip(c[:-1],c[1:],(.40,.20,.13,.10))):
        k=0
        while a+k*st<e-.02:n('harp',a+k*st,.8,sc[k%8]+(12 if q==3 and k%2 else 0),.40+.08*q);k+=1
    # the cutting: low strings hammer eighths, faster
    t=S[3];k=0
    while t<S[4]+3.2:
        st=.18;n('fast',t,.14,[43,43,50,43,46,43,50,49][k%8]+(0 if t<S[4] else 2),.62 if k%4==0 else .45);n('fast',t,.14,[55,55,62,55,58,55,62,61][k%8]+(0 if t<S[4] else 2),.42);t+=st;k+=1
    for i in(0,3,4):n('timp',S[i]+.0,1.6,38 if i!=4 else 33+12,.75)
    # two cells: everything falls away, one violin, then the choir opens
    g=S[5]+W['6'][3];pn(S[5]+.05,.5,[70,65],.35)
    for t0,d,p in((g,.9,74),(g+.9,1.0,77),(S[6],1.1,81),(S[6]+1.1,1.2,79),(S[6]+2.3,S[7]-S[6]-2.3,77),(S[7],1.6,76),(S[7]+1.6,S[8]-S[7]-1.6,79)):n('violin',t0,d*1.05,p,.52)
    for k in range(int((S[8]-S[6])/.24)):n('harp',S[6]+k*.24,1.2,[65,69,72,77,81,77,72,69][k%8] if S[6]+k*.24<S[7] else [64,67,72,76,79,76,72,67][k%8],.36)
    for p in(53,60):n('horn',S[6],S[7]-S[6],p,.42);
    for p in(48,55,64):n('horn',S[7],S[8]-S[7],p,.45)
    pn(S[8]+.1,.42,[62,65,64,69,62,65,64,70,69,64,62,57],.55)
    G_=dict(bass=(43,.9,0),cello=(42,.75,-.2),slow=(49,.75,0),pad=(89,.5,0),choir=(52,.62,0),piano=(0,.95,.05),harp=(46,.85,.25),fast=(48,.85,-.1),timp=(47,1.,0),violin=(40,.62,-.15),horn=(60,.6,.15));mix=np.zeros((N+3*SR,2))
    for k,(pr,g_,pan) in G_.items():
        x=b.render(k,pr);x*=g_;m=x.mean(1,keepdims=True);x=m+(x-m)*1.25;x[:,0]*=1-max(0,pan)*.5;x[:,1]*=1+min(0,pan)*.5
        if k in('slow','pad','choir','horn'):x=bp(x,110,5200)
        if k=='piano':x=bp(x,90,4200)
        mix+=x
    if var==2:  # a felt-tip piano an octave up, very quiet
        pass
    mix=hall(mix,3.4,.42,seed);mix[:3*SR]+=mix[N:N+3*SR];return mix[:N]
def sfx():
    b=np.zeros((N+2*SR,2));cr=np.zeros(N)
    for a,e,k in((0,S[1]+.2,1.),(S[8],D,1.)):
        for t in np.cumsum(G.exponential(.045,int((e-a)/.045))):
            if t+a<e:put(b,tick(G.uniform(1400,5200),.02+G.uniform(0,.03)),t+a,.05*G.uniform(.2,1)*k,G.uniform(-.7,.7))
        x=bp(noise(e-a),90,700)*(.6+.4*np.sin(np.arange(int((e-a)*SR))/SR*3));m=int(.3*SR);x[:m]*=np.linspace(0,1,m) if a>0 else 1;x[-m:]*=np.linspace(1,0,m);put(b,x,a,.045)
    put(b,boom(44,1.8),0.0,.42);put(b,riser(1.0),S[8]-1.0,.10)
    for i in range(1,9):put(b,whoosh(.8,180,2200),S[i]-.42,.13 if i not in(5,) else .05,(-1)**i*.3)
    w=W['3']
    for t in(.05,w[2],w[3],w[7]):  # a soft wet parting
        n_=int(.42*SR);q=np.arange(n_)/SR;x=bp(noise(.42),120,900)*np.exp(-((q-.12)/.07)**2)+.5*np.sin(2*np.pi*np.cumsum(150-190*q)/SR)*np.exp(-((q-.10)/.06)**2);put(b,x,S[2]+t-.08,.30,0)
    c0=.15;c1=W['4'][3]-.05
    for i in range(7):  # shears: two blades of filtered noise and a low knock
        t=S[3]+c0+(c1-c0)*i/6.6
        for k in range(4):put(b,bp(noise(.05),2200,8500)*np.exp(-np.arange(int(.05*SR))/SR*70),t+k*.022,.13,(k-1.5)*.4)
        put(b,boom(70,.5),t,.20)
    put(b,boom(40,2.),S[3]+W['4'][3],.45)
    for t in np.sort(G.uniform(.1,3.4,16)):put(b,bp(noise(.09),300,1500)*np.hanning(int(.09*SR)),S[4]+t,.16,G.uniform(-.7,.7))
    g=S[5]+W['6'][3];put(b,riser(.9,300,6000),g-.9,.07);put(b,boom(52,2.4),g,.40)
    for k in range(26):put(b,bp(noise(.5),3500+k*150,9500)*np.exp(-np.arange(int(.5*SR))/SR*9),g+k*.05,.010,G.uniform(-.8,.8))
    put(b,boom(41,2.2),S[8],.45);b=hall(b,1.6,.28,5,120,8000);b[:2*SR]+=b[N:]*.5;return b[:N]
v,act=voice(T['vo'],N);best=None;fx=sfx()
for seed in(1,2,3):
    m=score(seed);r=np.sqrt((m**2).mean());m*=.062/r;c,lo,sp=report(m,f'NL take {seed}');q=sp+max(0,.5-c)*20+max(0,-46-lo)
    if best is None or q<best[0]:best=(q,seed,m)
print('kept',best[1]);m=best[2];duck=(1-.52*act)[:,None];x=v+m*duck*.68+fx*(1-.25*act)[:,None]
print('voice/music under speech dB',20*np.log10(np.sqrt((v[act>.6]**2).mean())/np.sqrt(((m*duck*.68)[act>.6]**2).mean())))
x=master(x);print('LUFS,peak',lufs(x));report(x,'mix');sf.write('nl_mix.wav',x,SR,subtype='PCM_24')
