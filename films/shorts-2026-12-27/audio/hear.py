import sys,json,numpy as np,glob,os
from scipy.signal import resample_poly
from faster_whisper import WhisperModel
m=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=2)
R=json.load(open('heard.json')) if os.path.exists('heard.json') else {}
for f in sorted(glob.glob('raw/*.f32')):
    k=os.path.basename(f)[:-4]
    if k in R:continue
    a=np.fromfile(f,np.float32);b=resample_poly(a,2,3).astype(np.float32);b/=max(abs(b).max(),1e-6)/.8
    s,_=m.transcribe(b,language='en',word_timestamps=True,beam_size=5);W=[[w.word.strip(),round(w.start,2),round(w.end,2)] for x in s for w in x.words]
    R[k]={'dur':len(a)/24000,'words':W};print(k,round(len(a)/24000,2),' '.join(w[0] for w in W),flush=True)
json.dump(R,open('heard.json','w'))
