import json
H=json.load(open('/home/claude/vo/heard.json'));pick={1:2,2:1,3:2,4:1,5:1,6:2,7:2,8:2};gap={1:.45,2:.40,3:.40,4:1.75,5:.50,6:.45,7:.55,8:1.15};t=0;st=[];wd={};vo=[]
for i in range(1,9):
    k=f'fp{i}_{pick[i]}';h=H[k];st.append(round(t*30)/30);t=st[-1];off=.12 if i>1 else .05;wd[str(i)]=[[w[0],round(w[1]+off,2)] for w in h['words']];vo.append([k,t+off]);t+=off+h['dur']+gap[i]
json.dump({'starts':st,'total':round(t*30)/30,'words':wd,'vo':vo},open('timing.json','w'));print([round(x,2) for x in st],round(t,2))
for k,v in wd.items():print(k,' '.join(f'{a}@{b}' for a,b in v))
