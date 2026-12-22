from bl import *;import eagle,sys,time
def mats():
    a=M('feather');c=a.n('ShaderNodeAttribute',attribute_name='col');uv=a.n('ShaderNodeUVMap',uv_map='uv');x=a.n('ShaderNodeSeparateXYZ');a.l(uv.outputs[0],x.inputs[0]);u,v=x.outputs[0],x.outputs[1]
    off=a.math('ABSOLUTE',a.math('SUBTRACT',v,.42));ph=a.math('SUBTRACT',a.math('MULTIPLY',u,190.),a.math('MULTIPLY',off,120.));wv=a.math('SINE',ph);nz=a.noise(38,3)
    edge=a.ramp(a.math('MAXIMUM',a.math('MULTIPLY',off,1.75),a.math('POWER',u,3.)),[(.55,(1,1,1)),(1,(1.9,1.75,1.55))]);sh=a.ramp(u,[(0,(.45,.45,.45)),(.45,(1,1,1))])
    base=a.mix(1.,c.outputs[0],edge,'MULTIPLY');base=a.mix(1.,base,sh,'MULTIPLY');base=a.mix(.55,base,a.ramp(a.math('ADD',a.math('MULTIPLY',wv,.10),nz),[(.3,(.55,.55,.55)),(.7,(1.3,1.28,1.25))]),'MULTIPLY')
    rach=a.ramp(off,[(.0,(.55,.42,.30)),(.022,(1,1,1))]);base=a.mix(.55,base,rach,'MULTIPLY')
    a.set(Base_Color=base,Roughness=.52,Sheen_Weight=.25,Sheen_Roughness=.4,Specular_IOR_Level=.38);a.bump(a.math('ADD',a.math('MULTIPLY',wv,.5),a.math('MULTIPLY',nz,.5)),.35,.0012)
    tr=a.n('ShaderNodeBsdfTranslucent');a.l(base,tr.inputs[0]);mx=a.n('ShaderNodeMixShader');mx.inputs[0].default_value=.22;a.l(a.b.outputs[0],mx.inputs[1]);a.l(tr.outputs[0],mx.inputs[2]);a.l(mx.outputs[0],a.o.inputs[0])
    b=M('skin');q=b.n('ShaderNodeAttribute',attribute_name='col');b.set(Base_Color=q.outputs[0],Roughness=.8)
    k=M('beak');q=k.n('ShaderNodeAttribute',attribute_name='col');nn=k.noise(42,6,None,.7);k.set(Base_Color=k.mix(.5,q.outputs[0],k.ramp(nn,[(.32,(.38,.27,.18)),(.55,(.95,.9,.85)),(.75,(1.15,1.12,1.0))]),'MULTIPLY'),Roughness=.42,Subsurface_Weight=.25,Subsurface_Scale=.01,Coat_Weight=.12,Coat_Roughness=.3).bump(nn,.45,.003)
    e=M('eye');uv=e.n('ShaderNodeUVMap',uv_map='uv');x=e.n('ShaderNodeSeparateXYZ');e.l(uv.outputs[0],x.inputs[0]);r=e.noise(24,2);iris=e.ramp(x.outputs[0],[(.125,(.002,.002,.002)),(.14,(.70,.36,.03)),(.26,(.95,.68,.16)),(.325,(.02,.012,.006))]);e.set(Base_Color=iris,Roughness=.12,Coat_Weight=1.,Coat_Roughness=.02,Emission_Color=iris,Emission_Strength=.12)
    return [a.m,b.m,k.m,e.m]
class Bird:
    def __init__(s):
        V,b=eagle.build(0);s.o=mesh('eagle',V,np.concatenate(b.f),np.concatenate(b.uv),np.concatenate(b.c),np.concatenate(b.m),mats())
    def pose(s,**k):
        V,_=eagle.build(first=False,**k);s.o.data.vertices.foreach_set('co',V.astype(np.float32).ravel());s.o.data.update()
def setup(w,h,spp,alpha=True):
    s=reset(w,h,spp,alpha);sky(s,7,205,.16,2.0,sun=.6);light(s,'SUN',(2.2,-3.2,1.1),(0,0,0),3.6,(1,.72,.45),1.5);light(s,'AREA',(-2.5,3.2,1.8),(0,.1,0),26,(.70,.82,1),2.5);return s
if __name__=='__main__':
    s=setup(540,960,10,False);B=Bird();C=cam(s,(0,3,0),(0,0,0),34)
    shots=[((.95,1.75,.12),(.05,.12,.03),30,.02),((.42,.86,.10),(.0,.38,.03),18,.0),((2.6,.35,.35),(0,-.02,.0),40,.25),((2.4,1.6,1.7),(0,-.05,0),40,.55),((.2,2.3,-1.0),(0,0,0),46,.75),((-1.8,2.2,.2),(0,0,.05),40,.12)]
    for i,(e,t,f,ph) in enumerate(shots[1:2]+shots[4:5]):
        B.pose(ph=ph);look(C,e,t);C.data.angle_y=math.radians(f);s.render.filepath=f'/home/claude/fp/test/b{i}.png';t0=time.time();bpy.ops.render.render(write_still=True);print('T',i,round(time.time()-t0,1))
