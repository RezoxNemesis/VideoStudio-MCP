import numpy as np,math
def sm(x):x=min(1,max(0,x));return x*x*(3-2*x)
def lp(a,b,t):return tuple(np.array(a)*(1-t)+np.array(b)*t)
def B1(i,n=105):
    u=i/(n-1);k=1-(1-u)**2.6;k=k*k*(3-2*k)*.25+k*.75;a=.78-.16*k;d=.74*(3.35/.74)**k
    ta=lp((.030,.424,.040),(.0,.06,.07),sm(k*1.05));e=(ta[0]+math.sin(a+.12)*d,ta[1]+math.cos(a+.12)*d,ta[2]+.03+.16*k);f=15.5+(42-15.5)*k
    return dict(e=e,t=ta,f=f,pose=dict(ph=.93+.42*sm((u-.15)/.85)*1.0,amp=.55,fold0=.05,look=(-.10*(1-k)*1,-.03),bob=.010*math.sin(u*5),roll=.05*math.sin(u*2.2),tailfan=.42))
def B2(i,n=186):
    u=i/(n-1);a=1.15-2.05*sm(u);d=3.5+.25*math.sin(u*3.1);el=-.42+1.05*sm(u*1.0);ta=(0,-.03,.03);e=(math.sin(a)*math.cos(el)*d,math.cos(a)*math.cos(el)*d,math.sin(el)*d);ph=i/31.
    return dict(e=e,t=ta,f=39,pose=dict(ph=ph%1,amp=1.,fold0=.04,look=(.05*math.sin(u*6),-.02),bob=-.045*math.cos(2*math.pi*(ph-.12)),roll=.16*math.sin(u*4.2),tailfan=.40+.12*math.sin(u*7)))
def B3(i,n=57):
    u=i/(n-1);a=math.pi+.35-.25*u;d=2.3+9.5*u**1.7;el=.34-.05*u;ta=(.25*u,0,-.12*d/3+.25);e=(math.sin(a)*math.cos(el)*d,math.cos(a)*math.cos(el)*d,math.sin(el)*d);ph=.15+i/27.
    return dict(e=e,t=ta,f=40,pose=dict(ph=ph%1,amp=1.,fold0=.04,look=(0,0),bob=-.045*math.cos(2*math.pi*(ph-.12)),roll=-.22*sm(u),tailfan=.55))
SH={'B1':(B1,105),'B2':(B2,186),'B3':(B3,57)}
