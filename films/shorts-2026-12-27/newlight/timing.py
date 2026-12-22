import json,sys
H=json.load(open('/home/claude/vo/heard.json'));pick=json.load(open('pick.json'))
gap=[.55,.45,.35,.95,.55,.75,.60,.65,.95];lead=.12;t=0;st=[];wd={};vo=[]
for i in range(1,10):
    k="nl5b_3" if i==5 else f"nl{i}_{pick[str(i)]}";h=H[k];st.append(round(t*30)/30);t=st[-1];off=lead if i>1 else .06
    ws=[w for w in h['words'] if w[0] not in('%',) and not w[0].startswith('%')];wd[str(i)]=[w[1]+off for w in ws]+[h['dur']+off]*8;vo.append([k,t+off]);t+=off+h['dur']+gap[i-1]
json.dump({'starts':st,'total':round(t*30)/30,'words':wd,'vo':vo},open('timing.json','w'));print(st,t)
