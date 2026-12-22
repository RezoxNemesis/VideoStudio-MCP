from lib import *
T=json.load(open('/home/claude/fp/timing.json'));S=T['starts'];D=T['total'];N=int(D*SR);W={k:[x[1] for x in v] for k,v in T['words'].items()}
E=S[1:]+[D];sn=S[3]+W['4'][19-1] if len(W['4'])>18 else S[3]+4.52
wt=[S[3]+2.96,S[3]+3.64,S[3]+4.16,S[3]+4.52]
def score(seed):
    b=Band(D,seed+20);n=b.note;var=seed%3
    # C minor, wide as a valley, then a pulse; the snow opens in E flat; the doubt goes back to C minor
    H=[(36,[48,55,63,67]),(32,[44,56,60,63]),(29,[41,53,56,60]),(31,[43,50,55,59]),(36,[48,55,60,63]),(29,[41,53,56,63]),(32,[44,51,56,60]),(31,[43,55,62,65])]
    for i,(r,ch) in enumerate(H):
        a,L=S[i],E[i]-S[i];L=L if i!=3 else wt[3]-a
        n('bass',a,L*.98,r,.60);n('cello',a,L*.98,r+12,.50)
        for p in ch:n('slow',a,L,p,.62 if i<2 else .36);n('pad',a,L*1.02,p,.35)
    # the eagle: horns carry the tune over the strings
    tune=[(0,1.0,67),(1.0,.75,72),(1.75,1.7,75),(3.47,1.1,74),(4.6,1.1,72),(5.7,1.3,68),(7.0,2.6,70)]
    for t,d,p in tune:n('horn',t,d*1.03,p-12*(var==1),.62);n('violin',t,d*1.03,p+(12 if t>3.4 else 0),.40)
    # pulse: eighths on low strings and a dry kick from the code line on, away in the quiet lines
    st=60/112/2;t=S[1];k=0
    while t<S[7]:
        i=max(j for j in range(8) if S[j]<=t+1e-6);r=H[i][0]+12
        if i==3 and wt[0]-.2<t:pass
        else:
            v=(.52 if i in(1,2,4) else .36);n('fast',t,st*.8,r+[0,0,7,0,12,0,7,3][k%8],v if k%2==0 else v*.75)
            if i in(2,4,6) and k%4==0:n('timp',t,.5,r,.40)
            if i in(2,4):n('harp',t,.5,H[i][1][k%4]+12,.34)
        t+=st;k+=1
    # bones, weight, cloth ... snow
    for t,p in zip([x-.07 for x in wt[:3]],(43,46,50)):
        for o in(0,12,19):n('horn',t,.42,p+o,.80);n('fast',t,.4,p+o,.75)
        n('timp',t,.9,31,.95)
    a=wt[3];L=S[4]-a
    for p in(39,46,51,55,58,63,67,70):n('slow',a,L*1.05,p,.78);
    for p in(63,67,70,75):n('choir',a,L*1.05,p,.62)
    for k,p in enumerate([75,79,82,87,82,79,75,70,75,79,82,87]):n('harp',a+k*.17,1.3,p,.50)
    n('timp',a,1.8,39,1.);n('violin',a,1.1,82,.5);n('violin',a+1.1,L-1.1,87,.5)
    # the fight and the confession: a lone piano
    for i in(5,6):
        for k in range(int((E[i]-S[i])/.8)):n('piano',S[i]+k*.8,1.8,[60,63,62,55][k%4]+(12 if var==2 else 0),.46)
    for k,p in enumerate([60,63,67,72,70,67,63,62]):n('piano',S[7]+k*.55,2.2,p,.56)
    G_=dict(bass=(43,.9,0),cello=(42,.75,-.2),slow=(49,.85,0),pad=(89,.45,0),choir=(52,.62,0),piano=(0,1.,.05),harp=(46,.75,.25),fast=(48,.85,-.1),timp=(47,1.,0),violin=(40,.55,-.15),horn=(60,.72,.15));mix=np.zeros((N+3*SR,2))
    for k,(pr,g_,pan) in G_.items():
        if k not in b.tr:continue
        x=b.render(k,pr)*g_;m=x.mean(1,keepdims=True);x=m+(x-m)*1.25;x[:,0]*=1-max(0,pan)*.5;x[:,1]*=1+min(0,pan)*.5
        if k in('slow','pad','choir','horn'):x=bp(x,110,5600)
        if k=='piano':x=bp(x,90,4200)
        mix+=x
    return hall(mix,3.0,.40,seed)[:N]
def wind(d):
    x=bp(noise(d),140,1100);t=np.arange(len(x))/SR;return x*(.55+.3*np.sin(t*1.3)+.15*np.sin(t*3.1+1))
def flap(g=1):n=int(.34*SR);t=np.arange(n)/SR;return bp(noise(.34),90,620)*np.exp(-((t-.13)/.065)**2)*g
def step():
    n=int(.26*SR);x=np.zeros(n)
    for _ in range(34):
        i=int(G.beta(1.6,3)*n*.8);m=min(n-i,int(.012*SR));x[i:i+m]+=bp(noise(.02),900,4800)[:m]*np.exp(-np.arange(m)/SR*320)*G.uniform(.3,1)
    return x+bp(noise(.26),80,300)*np.exp(-np.arange(n)/SR*28)*.7
def sfx():
    b=np.zeros((N+2*SR,2));x=wind(S[2]+.5);m=int(.6*SR);x[-m:]*=np.linspace(1,0,m);put(b,x,0,.10)
    for t in np.arange(S[1]+.35,S[2]-.2,31/30):put(b,flap(),t,.34,.1)
    put(b,boom(45,1.8),0,.4)
    for i in range(1,8):put(b,whoosh(.75,200,2800),S[i]-.40,.15,(-1)**i*.3)
    for t in np.sort(G.uniform(S[1]+1.4,S[2]-.3,60)):put(b,tick(G.uniform(2600,5200),.012),t,.05,G.uniform(-.6,.6))
    for t in np.arange(S[2]+2.5,S[3]-.3,.062):put(b,tick(G.uniform(1500,3000),.022),t+G.normal(0,.008),.10,G.uniform(-.4,.4))
    for j in(1,6):put(b,boom(60,.6),S[2]+W['3'][j],.32)
    for t in np.arange(S[3]+1.5,wt[3],.545):put(b,step(),t,.10)
    for t,g_ in zip(wt[:3],(.42,.42,.22)):put(b,boom(52,1.),t-.07,g_);put(b,whoosh(.35,400,5000,.7),t-.22,.18)
    put(b,riser(.8),wt[3]-.8,.09);put(b,boom(41,2.6),wt[3],.62);x=wind(S[4]-wt[3]+.5);m=int(.5*SR);x[-m:]*=np.linspace(1,0,m);put(b,x,wt[3],.055)
    for t in np.arange(wt[3]+.25,S[4],.545):put(b,step(),t,.20)
    put(b,riser(1.2,300,6000),S[4]+W['5'][13]-1.2,.08);put(b,boom(50,1.2),S[4]+W['5'][13],.42)
    put(b,boom(58,.9),S[5]+W['6'][2],.42);put(b,whoosh(.5,300,4200),S[5]+W['6'][16],.22,.5)
    for t in np.linspace(S[6]+W['7'][18],S[6]+W['7'][24],70):put(b,tick(3400,.010),t,.045,G.uniform(-.7,.7))
    put(b,boom(50,1.4),S[6]+W['7'][8],.38);put(b,boom(44,1.8),S[7]+W['8'][3],.5);put(b,whoosh(1.1,150,3600,.75),S[7]+W['8'][3]-.6,.2)
    put(b,whoosh(.9,200,4000,.8),D-1.0,.22);x=wind(1.2);x[:int(.8*SR)]*=np.linspace(0,1,int(.8*SR));put(b,x,D-1.2,.10)
    b=hall(b,1.5,.25,5,120,8000);b[:2*SR]+=b[N:]*.4;return b[:N]
if __name__=='__main__':
    v,act=voice(T['vo'],N);best=None;fx=sfx()
    for seed in(1,2,3):
        m=score(seed);m*=.062/np.sqrt((m**2).mean());c,lo,sp=report(m,f'FP take {seed}');q=sp+max(0,.5-c)*20+max(0,-46-lo)
        if best is None or q<best[0]:best=(q,seed,m)
    print('kept',best[1]);m=best[2];d=(1-.52*act)[:,None];x=v+m*d*.68+fx*(1-.25*act)[:,None];print('voice over music dB',20*np.log10(np.sqrt((v[act>.6]**2).mean())/np.sqrt(((m*d*.68)[act>.6]**2).mean())))
    # the word 'cloth' and its soft ending stand clear of the hits round it
    c=np.ones(N);i0,i1=int((wt[2]-.10)*SR),int((wt[2]+.36)*SR);c[i0:i1]=1;e=np.zeros(N);e[i0:i1]=1;kk=np.hanning(int(.05*SR));kk/=kk.sum();e=np.convolve(e,kk,'same')[:,None];vv=v+bp(v,2200,None)*1.1*e+v*.45*e;x=vv+(m*d*.68+fx*(1-.25*act)[:,None])*(1-.72*e)
    x=master(x);print('LUFS,peak',lufs(x));report(x,'mix');sf.write('fp_mix.wav',x,SR,subtype='PCM_24')
