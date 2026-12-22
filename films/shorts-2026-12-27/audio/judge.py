import numpy as np,json,glob,os
H=json.load(open('heard.json'));R={}
for f in sorted(glob.glob('raw/*.f32')):
    a=np.fromfile(f,np.float32);n=960;hop=240;F=[];E=[]
    for i in range(0,len(a)-n,hop):
        w=a[i:i+n]*np.hanning(n);e=np.sqrt((w*w).mean());s=np.fft.irfft(abs(np.fft.rfft(w,4096))**2)[:n];lo,hi=24000//260,24000//65;k=lo+np.argmax(s[lo:hi]);v=s[k]/max(s[0],1e-12);F.append(24000/k if v>.45 and e>.008 else 0);E.append(e)
    F=np.array(F);v=F>0;st=12*np.log2(np.where(v,F,1)/100);j=np.abs(np.diff(st))[(v[1:]&v[:-1])];R[os.path.basename(f)[:-4]]=(np.median(st[v]),np.percentile(st[v],95)-np.percentile(st[v],5),(j>4).sum()/(v.sum()*.01),np.median(st[v][-25:])-np.median(st[v]))
for p in('fp','nl'):
    m=np.median([r[0] for k,r in R.items() if k.startswith(p)]);print(p,'median st',round(m,1))
    for k,r in R.items():
        if k.startswith(p):print(k,'dur %.2f lvl %+.1f range %.1f jumps/s %.1f end %+.1f'%(H[k]['dur'],r[0]-m,*r[1:]))
